import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { audio } from '../core/AudioEngine.js';
import { STAR_GATES_3D } from '../data/mapLayout.js';
import { PUZZLE_PIECES_META } from '../data/puzzles.js';
import { createAppearance } from './Appearance.js';
import { createBuildings } from './Buildings.js';
import { createCameraViews } from './Camera.js';
import { createCelebration } from './Celebration.js';
import { createCharacter } from './Character.js';
import { createEnvironment } from './Environment.js';
import { createLoader } from '../core/moduleLoader.js';
import { createMarkers } from './Markers.js';
import { createNavigation } from './Navigation.js';
import { disposeMapScene } from './resources.js';
import { createRoutes } from './Routes.js';
import { createStarDisk } from './StarDisk.js';

const finale = createLoader(() => import('./Fireworks.js').then(m => m.createFireworks));
export const preloadFireworks = finale.preload;

let hasShownArrival = false;
const mountMapScene = ({
  mountRef,
  onWebGLUnavailable,
  focusedNodeIdRef,
  setFocusedNodeId,
  callbacksRef,
  pendingWalkRef,
  initialViewSnapshot,
  lastMainLevelRef,
  setLastMainLevelId,
  setActiveSea,
  sceneCtrlRef,
  diskInspectRef,
  setInspectedPieceId,
  setChapterCaption,
  setDiskInspectMode,
  setPuzzleCutsceneUI,
  activeSeaRef,
  mapCtrlRef,
  inspectedPieceRef,
  guidePinRef,
  shrinePinRef,
  shrine2PinRef,
  chapterTimerRef
}) => {
  const container = mountRef.current;
  if (!container) return;
  const motionRoot = container.closest('[data-motion]');
  const motionReduced = () => motionRoot?.dataset.motion === 'reduced';

  let width = container.clientWidth || 380;
  let height = container.clientHeight || 640;

  // CSS 尺寸與點選座標固定，只調整 WebGL 的實際繪圖像素。
  const lowPower = navigator.connection?.saveData || navigator.hardwareConcurrency <= 4 || navigator.deviceMemory <= 4;
  let pixelCap = lowPower ? 1.25 : 2;
  const targetRatio = () => Math.min(window.devicePixelRatio || 1, pixelCap,
    Math.max(1, Math.sqrt((lowPower ? 900000 : 2500000) / (width * height))));
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x091926, 0.0115);

  const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 220);
  let renderer = null;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: lowPower ? 'low-power' : 'high-performance' });
  } catch (err1) {
    try {
      renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true });
    } catch (err2) {
      console.warn('無法啟動 WebGL，改用關卡清單。', err2);
      onWebGLUnavailable();
      return;
    }
  }
  renderer.setPixelRatio(targetRatio());
  renderer.setSize(width, height);
  renderer.shadowMap.enabled = !lowPower;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);
  renderer.domElement.addEventListener('webglcontextlost', onWebGLUnavailable);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.maxPolarAngle = Math.PI * 0.47;
  controls.minPolarAngle = 0.12;
  controls.minDistance = 4.5;
  controls.maxDistance = 115;

  let userInteracting = false;
  let isTransitioning = false;
  let zoomStartDist = 0;
  const onControlsStart = () => {
    userInteracting = true;
    isTransitioning = false;
    if (camGlide) camGlide = null;
    zoomStartDist = camera.position.distanceTo(controls.target);
    if (cameraMode === 'closeupIda' || cameraMode === 'glide') cameraMode = 'idle';
  };
  const onControlsChange = () => {
    if (userInteracting && focusedNodeIdRef.current !== null) {
      const curDist = camera.position.distanceTo(controls.target);
      if (Math.abs(curDist - zoomStartDist) > 0.35) {
        setFocusedNodeId(null);
      }
    }
  };
  const onWheel = () => {
    if (focusedNodeIdRef.current !== null) {
      setFocusedNodeId(null);
    }
  };
  controls.addEventListener('start', onControlsStart);
  controls.addEventListener('change', onControlsChange);
  renderer.domElement.addEventListener('wheel', onWheel, { passive: true });

  const defaultTarget = new THREE.Vector3(-0.17, 4.53, 2.15);
  const cameraTargetPos = new THREE.Vector3();
  const controlsTargetPos = new THREE.Vector3();

  const { dirLight, hemiLight, starMat, sparklePoints, cloudGroups } = createEnvironment(scene);

  const { animatedObjects, islandMeshes, nodeObjects, createEngravedTexture } = createBuildings(scene);

  const {
    levelNodes, routeCurves, levelEdgeCurves, gateObjects,
    stairEdgeMaterials, flowOrbs
  } = createRoutes({ nodeObjects, scene, createEngravedTexture });

  const {
    ensurePieceTextures, castleEntry, starDiskGroup, starDiskWedges,
    starDiskInteractMeshes, starDiskCenterWorld, diskBeamMesh, diskBeamMat,
    diskShockRing, diskShockMat, sanctumBridgeSteps, sanctumBridgeCurve,
    flyingPieceGroup, flyingPieceMat, flyingHaloMat, flyingHalo,
    flyingTrail, applySanctumBridgeProgress, syncStarDiskVisuals
  } = createStarDisk({ nodeObjects, scene });
  let diskInspectPrevCam = null;
  let diskInspectPrevTarget = null;
  let diskShockTimer = 0;

  let fireworks = null;
  let loadingFinale = false;
  let disposed = false;

  let puzzleCinematic = null;

  const {
    idaGroup, idaInteractMeshes, lanternGlowMat, leftLeg,
    rightLeg, hatPivot, lanternPivot, idaBaseRingMat,
    idaBaseRing, dizzyGroup, eurekaGroup, curiousGroup,
    sineGroup, sineOrbs, shockGroup, quadrantGroup,
    overloadGroup, overloadSymbols, IDA_EMOTE_DUR, drawNextIdaEmote,
    hideAllEmoteProps
  } = createCharacter(scene);
  let lastIdaTapTime = 0;
  let idaTapTimestamps = [];
  let idaEmote = { type: null, elapsed: 0, duration: 0 };

  const {
    photonGroup, photonCore, photonHaloMat, photonRingMat,
    photonRing, photonTrail, hidePhotonVisuals, teleportBeamMat,
    teleportBeam, beaconGroup, beaconPinMat, beaconCrystal,
    beaconOrbitMat, beaconOrbitRing, beaconPulseMat, beaconPulseRing,
    tapRippleMat, tapRippleRing
  } = createMarkers(scene);
  let tapRippleTimer = 0;

  let markerState = {
    visScale: 1.0,
    settlePopTimer: 0,
    lastTargetNodeId: callbacksRef.current.currentTargetNodeId
  };

  const { getPlatformStandPos, holyRailNodes, findNearestRailIndex, buildTransitionQueue } = createNavigation({ nodeObjects, levelNodes, levelEdgeCurves });

  const startNodeId = pendingWalkRef.current?.fromId ?? callbacksRef.current.currentTargetNodeId;
  const initStand = getPlatformStandPos(startNodeId);
  idaGroup.position.copy(initStand);

  const initTargetEntry = nodeObjects[callbacksRef.current.currentTargetNodeId] || nodeObjects[1];
  beaconGroup.position.set(
    initTargetEntry.node.x,
    initTargetEntry.node.y + initTargetEntry.surfaceY + initTargetEntry.propTopY + 0.42,
    initTargetEntry.node.z
  );

  const getPortraitZoomFactor = () => {
    const aspect = width / height;
    return aspect < 0.78 ? Math.min(1.36, 0.78 / Math.max(0.54, aspect)) : 1.0;
  };

  const { computeAxisOverviewPos, computeSeaView } = createCameraViews({ defaultTarget, getPortraitZoomFactor });

  let fogDensityTarget = 0.0115;
  let cameraMode = 'idle';
  let flightAnim = null;
  // 幀率無關阻尼換算（60Hz / 120Hz / 144Hz 運鏡速度 100% 一致）
  const damp60 = (alpha60, dt) => 1 - Math.exp(Math.log(1 - alpha60) * (dt * 60));
  // 地圖下方視角按鈕專用 S 曲線運鏡（easeInOutCubic：緩慢起步 → 中段巡航 → 溫柔煞停）
  let camGlide = null;
  const startCameraGlide = (endCam, endTgt) => {
    const startCam = camera.position.clone();
    const startTgt = controls.target.clone();
    const dist = Math.max(startCam.distanceTo(endCam), startTgt.distanceTo(endTgt));
    if (motionReduced() || dist < 0.08) {
      camera.position.copy(endCam);
      controls.target.copy(endTgt);
      camGlide = null;
      cameraMode = 'idle';
      isTransitioning = false;
      return;
    }
    const duration = Math.min(1.12, Math.max(0.72, 0.62 + dist * 0.011));
    camGlide = {
      active: true,
      elapsed: 0,
      duration,
      lift: Math.min(3.8, dist * .085),
      startCam,
      startTgt,
      endCam: endCam.clone(),
      endTgt: endTgt.clone()
    };
    cameraMode = 'glide';
    isTransitioning = true;
  };

  if (initialViewSnapshot && initialViewSnapshot.camPos && initialViewSnapshot.targetPos) {
    camera.position.set(initialViewSnapshot.camPos.x, initialViewSnapshot.camPos.y, initialViewSnapshot.camPos.z);
    controls.target.set(initialViewSnapshot.targetPos.x, initialViewSnapshot.targetPos.y, initialViewSnapshot.targetPos.z);
    controls.update();
    cameraTargetPos.copy(camera.position);
    controlsTargetPos.copy(controls.target);
  } else {
    const overviewPos = computeAxisOverviewPos();
    const startPos = new THREE.Vector3(overviewPos.x + 18, overviewPos.y + 26, overviewPos.z + 38);
    const midPos = new THREE.Vector3(overviewPos.x + 6, overviewPos.y + 11, overviewPos.z + 16);

    const returning = hasShownArrival;
    hasShownArrival = true;
    if (returning) {
      startPos.lerp(overviewPos, .74);
      midPos.lerp(overviewPos, .74);
    }
    const camCurve = new THREE.CatmullRomCurve3([startPos, midPos, overviewPos]);
    const targetCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(defaultTarget.x, defaultTarget.y + 5.5, defaultTarget.z),
      defaultTarget.clone()
    ]);

    camera.position.copy(startPos);
    controls.target.copy(targetCurve.getPoint(0));
    controls.update();
    cameraTargetPos.copy(overviewPos);
    controlsTargetPos.copy(defaultTarget);
    scene.fog.density = 0.025;
    fogDensityTarget = 0.0115;
    renderer.domElement.style.transition = 'none';
    renderer.domElement.style.filter = 'blur(6px)';
    controls.enabled = false;
    flightAnim = { active: true, elapsed: 0, frameCount: 0, startDelay: returning ? 0 : 0.16, blurTriggered: false, duration: returning ? 1.05 : 2.65, camCurve, targetCurve, isExit: false };
  }

  const raycaster = new THREE.Raycaster();
  const mouse = new THREE.Vector2();
  let pointerDownPos = { x: 0, y: 0 };
  let celebrateSpinTimer = 0;

  const beginNextSegment = (walkStateObj) => {
    const seg = walkStateObj.segQueue.shift();
    if (!seg) {
      walkStateObj.mode = 'idle';
      walkStateObj.waypoints = [];
      walkStateObj.settledNodeId = walkStateObj.lastTargetId;
      hidePhotonVisuals();
      teleportBeam.visible = false;
      idaGroup.visible = true;
      idaGroup.scale.set(1, 1, 1);
      if (walkStateObj.openDrawerOnArriveId !== undefined && walkStateObj.openDrawerOnArriveId !== null && walkStateObj.openDrawerOnArriveId === walkStateObj.settledNodeId) {
        const arrivedId = walkStateObj.openDrawerOnArriveId;
        walkStateObj.openDrawerOnArriveId = null;
        audio.sfxSelect();
        setFocusedNodeId(arrivedId);
        if (typeof arrivedId === 'number') {
          lastMainLevelRef.current = arrivedId;
          setLastMainLevelId(arrivedId);
        }
      }
      return;
    }

    if (seg.type === 'walk') {
      walkStateObj.mode = 'walk';
      walkStateObj.waypoints = seg.waypoints;
      walkStateObj.curIdx = 0;
      walkStateObj.segProgress = 0;
      walkStateObj.segStart.copy(idaGroup.position);
      walkStateObj.totalSteps = seg.waypoints.length;
      walkStateObj.completedSteps = 0;
      walkStateObj.stairStepCount = 0;
      hidePhotonVisuals();
      teleportBeam.visible = false;
      idaGroup.visible = true;
      cameraMode = 'followWalker';
    } else if (seg.type === 'photon') {
      walkStateObj.mode = 'photonOut';
      walkStateObj.photonTimer = 0;
      walkStateObj.photonSeg = seg;
      walkStateObj.photonStartPos.copy(idaGroup.position);
      walkStateObj.gatePulsed = false;
      walkStateObj.cinematicFocusCleared = false;
      teleportBeam.visible = false;
      idaGroup.visible = true;
      if (seg.isCinematic) {
        cameraMode = 'gateCinematic';
        userInteracting = false;
        controls.enabled = false;
        renderer.domElement.style.transition = 'filter 0.6s ease-out';
        renderer.domElement.style.filter = 'blur(1.8px)';
      } else {
        cameraMode = 'followWalker';
      }
      audio.sfxTeleportOut();
    } else if (seg.type === 'teleport') {
      walkStateObj.mode = 'teleportOut';
      walkStateObj.teleportTimer = 0;
      walkStateObj.teleportTargetPos = seg.targetPos.clone();
      hidePhotonVisuals();
      idaGroup.visible = true;
      teleportBeam.visible = true;
      teleportBeam.position.set(idaGroup.position.x, idaGroup.position.y + 3.4, idaGroup.position.z);
      teleportBeamMat.opacity = 0.85;
      cameraMode = 'focusTarget';
      audio.sfxTeleportOut();
    }
  };

  const startWalkerTransition = (fromLvl, toLvl, walkStateObj) => {
    if (walkStateObj.mode !== 'idle' && walkStateObj.lastTargetId === toLvl) {
      cameraMode = 'focusTarget';
      return;
    }
    walkStateObj.lastTargetId = toLvl;
    if (fromLvl === toLvl && walkStateObj.mode === 'idle') {
      walkStateObj.mode = 'idle';
      walkStateObj.settledNodeId = toLvl;
      cameraMode = 'focusTarget';
      return;
    }

    const currentVisualPos = walkStateObj.mode === 'photonFly'
      ? photonGroup.position.clone()
      : idaGroup.position.clone();

    let effectiveFrom = fromLvl;
    if (walkStateObj.mode !== 'idle' && typeof toLvl === 'number') {
      const nearRailIdx = findNearestRailIndex(currentVisualPos, null);
      effectiveFrom = holyRailNodes[nearRailIdx]?.levelId ?? fromLvl;
    }

    idaGroup.position.copy(currentVisualPos);
    idaGroup.visible = true;
    idaGroup.scale.set(1, 1, 1);
    idaEmote = { type: null, elapsed: 0, duration: 0 };
    hideAllEmoteProps();
    hatPivot.position.y = 0.95;
    hatPivot.rotation.set(0, 0, 0);
    lanternPivot.position.set(0.25, 0.56, 0.14);
    lanternPivot.rotation.set(0, 0, 0);
    hidePhotonVisuals();
    teleportBeam.visible = false;

    const isIdleNow = walkStateObj.mode === 'idle';
    walkStateObj.segQueue = buildTransitionQueue(effectiveFrom, toLvl, currentVisualPos, isIdleNow);
    beginNextSegment(walkStateObj);
  };

  let walkState = {
    mode: 'idle',
    segQueue: [],
    waypoints: [],
    curIdx: 0,
    segProgress: 0,
    segStart: initStand.clone(),
    totalSteps: 0,
    completedSteps: 0,
    stairStepCount: 0,
    photonTimer: 0,
    photonSeg: null,
    photonStartPos: initStand.clone(),
    gatePulsed: false,
    teleportTimer: 0,
    teleportTargetPos: initStand.clone(),
    settledNodeId: startNodeId,
    lastTargetId: startNodeId,
    openDrawerOnArriveId: null
  };

  const handleSelectNode = (nodeId) => {
    const cb = callbacksRef.current;
    const entry = nodeObjects[nodeId];
    if (!entry) return;

    // 雲端聖堡（id: 19）專屬邏輯：休閒模式僅聚焦欣賞；闖關模式未滿 6 片進星盤鑑賞；滿 6 片首次點擊直接從 Lv.18 踏橋登堡看結局，之後點擊展開三選一金色抽屜
    if (entry.node.id === 19) {
      if (cb.gameMode !== 'adventure') {
        audio.sfxClick();
        setActiveSea(4);
        userInteracting = false;
        const seaView = computeSeaView(4);
        cameraTargetPos.copy(seaView.pos);
        controlsTargetPos.copy(seaView.target);
        cameraMode = 'focusTarget';
        isTransitioning = true;
        return;
      }
      const collected = cb.userProgress?.collectedPuzzles || [];
      const watchedFinale = Boolean(cb.userProgress?.seenStoryFlags?.finaleWatched);
      audio.sfxSelect();
      if (collected.length < 6) {
        sceneCtrlRef.current?.focusCastleDisk?.();
      } else if (!watchedFinale) {
        sceneCtrlRef.current?.playFinaleFireworks?.({
          onStart: () => cb.onMarkStoryFlag?.('finaleWatched'),
          onOpenCertificate: () => { if (cb.onOpenCertificate) cb.onOpenCertificate(); }
        });
      } else {
        // 結局後再次點擊聖堡：同步將小人安靜移至聖堡前庭，展開三選一金色抽屜（可直接戳小人或重溫結局）
        const stand = getPlatformStandPos(19);
        idaGroup.position.copy(stand);
        idaGroup.rotation.set(0, 0, 0);
        idaGroup.scale.set(1, 1, 1);
        idaGroup.visible = true;
        if (leftLeg) leftLeg.rotation.x = 0;
        if (rightLeg) rightLeg.rotation.x = 0;
        walkState.mode = 'idle';
        walkState.segQueue = [];
        walkState.openDrawerOnArriveId = null;
        walkState.settledNodeId = 19;
        walkState.lastTargetId = 19;
        teleportBeam.visible = false;
        hidePhotonVisuals();
        lastMainLevelRef.current = 19;
        setLastMainLevelId(19);
        setFocusedNodeId(19);
        setActiveSea(4);
        userInteracting = false;
        const seaView = computeSeaView(4);
        cameraTargetPos.copy(seaView.pos);
        controlsTargetPos.copy(seaView.target);
        cameraMode = 'focusTarget';
        isTransitioning = true;
      }
      return;
    }

    if (entry.node.kind === 'shrine') {
      audio.sfxSelect();
    } else {
      const lockStatus = cb.getLevelLockStatus(nodeId);
      if (!lockStatus.unlocked) {
        audio.sfxError();
        cb.onLockedAttempt(lockStatus.reason);
      } else {
        audio.sfxSelect();
      }
    }

    setFocusedNodeId(nodeId);
    setActiveSea(entry.node.sea);
    if (typeof nodeId === 'number') {
      lastMainLevelRef.current = nodeId;
      setLastMainLevelId(nodeId);
    }
    userInteracting = false;

    tapRippleRing.position.set(entry.node.x, entry.node.y + entry.surfaceY + 0.04, entry.node.z);
    tapRippleRing.scale.set(0.6, 0.6, 1);
    tapRippleMat.opacity = 0.95;
    tapRippleRing.visible = true;
    tapRippleTimer = 0.45;

    const fromNode = walkState.settledNodeId || cb.currentTargetNodeId;
    startWalkerTransition(fromNode, nodeId, walkState);

    const zFactor = getPortraitZoomFactor();
    cameraTargetPos.set(
      entry.node.x + 2.8 * zFactor,
      entry.node.y + 7.6 * zFactor,
      entry.node.z + 10.6 * zFactor
    );
    controlsTargetPos.set(
      entry.node.x,
      entry.node.y + 0.8,
      entry.node.z + 1.0
    );
    isTransitioning = true;
  };

  // 觸控與拖曳期間不需要游標提示，滑鼠移動最多每幀做一次射線檢測。
  let hoverPoint = null;
  const onPointerMove = (e) => {
    hoverPoint = e.pointerType === 'touch' || e.buttons ? null : e;
  };
  const updateHover = (e) => {
    const rect = renderer.domElement.getBoundingClientRect();
    mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(mouse, camera);
    const hits = raycaster.intersectObjects([...idaInteractMeshes, ...starDiskInteractMeshes.filter(m => m.visible), ...islandMeshes]);
    renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
  };

  const onPointerDown = (e) => {
    hoverPoint = null;
    audio.init();
    pointerDownPos = { x: e.clientX, y: e.clientY };
  };

  const onPointerUp = (e) => {
    if (puzzleCinematic && puzzleCinematic.active) return;
    const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
    if (dist > 7) return;
    const rect = renderer.domElement.getBoundingClientRect();
    mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(mouse, camera);

    // 優先偵測雲端聖堡 6 瓣星盤點擊（遠景點擊進特寫；特寫下點擊拼塊複習劇情）
    const visibleDiskMeshes = starDiskInteractMeshes.filter(m => m.visible);
    const diskHits = raycaster.intersectObjects(visibleDiskMeshes);
    if (diskHits.length > 0) {
      if (!diskInspectRef.current) {
        audio.sfxSelect();
        sceneCtrlRef.current?.focusCastleDisk?.();
      } else {
        let hitPieceId = null;
        const pieceHit = diskHits.find(h => h.object.userData?.puzzlePieceId);
        if (pieceHit) {
          hitPieceId = pieceHit.object.userData.puzzlePieceId;
        } else {
          // 點到空底盤時，依相對圓心夾角反推所屬 60° 扇區（1..6 順時針從正上方開始）
          const pt = diskHits[0].point;
          const dx = pt.x - starDiskCenterWorld.x;
          const dy = pt.y - starDiskCenterWorld.y;
          const angFromUpCW = (Math.atan2(dx, dy) + Math.PI * 2) % (Math.PI * 2);
          const idx = Math.floor(((angFromUpCW + Math.PI / 6) % (Math.PI * 2)) / (Math.PI / 3));
          hitPieceId = (idx % 6) + 1;
        }
        const collected = callbacksRef.current.userProgress?.collectedPuzzles || [];
        if (collected.includes(hitPieceId)) audio.sfxSelect();
        else audio.sfxClick();
        setInspectedPieceId(hitPieceId);
      }
      return;
    }

    // 特寫模式下點擊空白處平滑返回地圖
    if (diskInspectRef.current) {
      audio.sfxClick();
      sceneCtrlRef.current?.exitDiskInspect?.();
      return;
    }

    const idaHits = raycaster.intersectObjects(idaInteractMeshes);
    if (idaHits.length > 0) {
      if (walkState.mode === 'idle') {
        // 過載彩蛋演出期間鎖定，避免被下一點切斷
        if (idaEmote.type === 'overloadChaos') return;
        const nowMs = performance.now();
        if (nowMs - lastIdaTapTime < 120) return;
        lastIdaTapTime = nowMs;
        // 1.6 秒滑動時間窗：只有在 1.6s 內連點滿 5 次才觸發過載彩蛋
        idaTapTimestamps = idaTapTimestamps.filter(ts => nowMs - ts <= 1600);
        idaTapTimestamps.push(nowMs);

        // 切動作前復位關節，避免前一個動作殘影
        hideAllEmoteProps();
        idaGroup.rotation.set(0, 0, 0);
        idaGroup.scale.set(1, 1, 1);
        hatPivot.position.y = 0.95;
        hatPivot.rotation.set(0, 0, 0);
        lanternPivot.position.set(0.25, 0.56, 0.14);
        lanternPivot.rotation.set(0, 0, 0);

        if (idaTapTimestamps.length >= 5) {
          idaTapTimestamps = [];
          audio.sfxIdaOverload();
          idaEmote = { type: 'overloadChaos', elapsed: 0, duration: 2.50 };
        } else {
          audio.sfxIdaChirp();
          const picked = drawNextIdaEmote();
          idaEmote = { type: picked, elapsed: 0, duration: IDA_EMOTE_DUR[picked] };
        }

        setFocusedNodeId(null);
        const heroPos = idaGroup.position;
        const camDistToTarget = camera.position.distanceTo(controls.target);
        const targetDistToHero = controls.target.distanceTo(new THREE.Vector3(heroPos.x, heroPos.y + 0.85, heroPos.z));
        // 智慧中庸特寫：若已在近中距離（<= 10.2）看小人，不搶走玩家已轉好的視角
        if (camDistToTarget > 10.2 || targetDistToHero > 2.6) {
          userInteracting = false;
          const closeupZoom = 1 + (getPortraitZoomFactor() - 1) * 0.55;
          controlsTargetPos.set(heroPos.x, heroPos.y + 0.85, heroPos.z);
          cameraTargetPos.set(
            heroPos.x + 1.65 * closeupZoom,
            heroPos.y + 3.85 * closeupZoom,
            heroPos.z + 7.2 * closeupZoom
          );
          cameraMode = 'closeupIda';
          isTransitioning = true;
        }
      } else {
        audio.sfxIdaChirp();
        lanternGlowMat.emissiveIntensity = 2.8;
        userInteracting = false;
        cameraMode = 'followWalker';
      }
      return;
    }
    const hits = raycaster.intersectObjects(islandMeshes);
    if (hits.length > 0) handleSelectNode(hits[0].object.userData.nodeId, { allowDirectEnter: true });
  };

  renderer.domElement.addEventListener('pointermove', onPointerMove);
  renderer.domElement.addEventListener('pointerdown', onPointerDown);
  renderer.domElement.addEventListener('pointerup', onPointerUp);

  const sceneTimers = new Set();
  const scheduleInScene = (callback, ms) => {
    const timer = setTimeout(() => {
      sceneTimers.delete(timer);
      callback();
    }, ms);
    sceneTimers.add(timer);
  };

  sceneCtrlRef.current = {
    selectNode: handleSelectNode,
    focusHero: () => {
      const heroPos = walkState.mode === 'photonFly' ? photonGroup.position : idaGroup.position;
      const targetId = walkState.settledNodeId || walkState.lastTargetId || callbacksRef.current.currentTargetNodeId;
      const targetEntry = nodeObjects[targetId];
      if (targetEntry) setActiveSea(targetEntry.node.sea);
      setFocusedNodeId(null);
      userInteracting = false;
      const zFactor = getPortraitZoomFactor();
      cameraTargetPos.set(
        heroPos.x + 2.8 * zFactor,
        heroPos.y + 7.6 * zFactor,
        heroPos.z + 10.6 * zFactor
      );
      controlsTargetPos.set(
        heroPos.x,
        heroPos.y + 0.8,
        heroPos.z + 1.0
      );
      startCameraGlide(cameraTargetPos, controlsTargetPos);
    },
    walkAndOpenNode: (fromId, toId) => {
      const destEntry = nodeObjects[toId];
      if (!destEntry) return;
      setFocusedNodeId(null);
      setActiveSea(destEntry.node.sea);
      lastMainLevelRef.current = toId;
      setLastMainLevelId(toId);
      userInteracting = false;
      const effectiveFrom = nodeObjects[fromId] ? fromId : (walkState.settledNodeId || callbacksRef.current.currentTargetNodeId);
      if (effectiveFrom === toId && walkState.mode === 'idle') {
        audio.sfxSelect();
        setFocusedNodeId(toId);
      } else {
        walkState.openDrawerOnArriveId = toId;
        startWalkerTransition(effectiveFrom, toId, walkState);
      }
      const zFactor = getPortraitZoomFactor();
      cameraTargetPos.set(
        destEntry.node.x + 2.8 * zFactor,
        destEntry.node.y + 7.6 * zFactor,
        destEntry.node.z + 10.6 * zFactor
      );
      controlsTargetPos.set(
        destEntry.node.x,
        destEntry.node.y + 0.8,
        destEntry.node.z + 1.0
      );
      isTransitioning = true;
    },
    playGateCinematic: (gateId) => {
      const gateCfg = STAR_GATES_3D.find(g => g.id === gateId);
      if (!gateCfg) return;
      const lo = gateCfg.fromId;
      const hi = gateCfg.toId;
      const edge = levelEdgeCurves[`${lo}_${hi}`];
      const fromEntry = nodeObjects[lo];
      const toEntry = nodeObjects[hi];
      if (!edge || !fromEntry || !toEntry) return;
      setFocusedNodeId(null);
      setActiveSea(toEntry.node.sea);
      lastMainLevelRef.current = hi;
      setLastMainLevelId(hi);
      userInteracting = false;
      flightAnim = null;
      const startStand = getPlatformStandPos(lo);
      idaGroup.position.copy(startStand);
      idaGroup.visible = true;
      idaGroup.scale.set(1, 1, 1);
      idaEmote = { type: null, elapsed: 0, duration: 0 };
      hideAllEmoteProps();
      hidePhotonVisuals();
      teleportBeam.visible = false;
      // 鏡頭預先定位至起點側面低角，避免瞬間拉扯
      const zFactor = getPortraitZoomFactor();
      controls.target.set(startStand.x, startStand.y + 0.9, startStand.z);
      camera.position.set(startStand.x - 5.2 * zFactor, startStand.y + 4.4 * zFactor, startStand.z + 9.2 * zFactor);
      walkState.settledNodeId = lo;
      walkState.lastTargetId = hi;
      walkState.openDrawerOnArriveId = null;
      walkState.segQueue = [{
        type: 'photon',
        curve: edge.curve,
        reverse: false,
        gateId: gateCfg.id,
        endStandPos: getPlatformStandPos(hi),
        isExpress: false,
        isCinematic: true
      }];
      beginNextSegment(walkState);
    },
    focusCastleDisk: () => {
      if (!castleEntry) return;
      if (!diskInspectRef.current) {
        diskInspectPrevCam = camera.position.clone();
        diskInspectPrevTarget = controls.target.clone();
      }
      setFocusedNodeId(null);
      setChapterCaption(null);
      setActiveSea(4);
      setDiskInspectMode(true);
      setInspectedPieceId(null);
      userInteracting = false;
      flightAnim = null;
      renderer.domElement.style.transition = 'none';
      renderer.domElement.style.filter = 'none';
      walkState.mode = 'idle';
      walkState.segQueue = [];
      walkState.openDrawerOnArriveId = null;
      teleportBeam.visible = false;
      hidePhotonVisuals();
      idaGroup.visible = true;
      idaGroup.scale.set(1, 1, 1);
      fogDensityTarget = 0.0085;
      const zFactor = getPortraitZoomFactor();
      // 略微將目標點下移，讓星盤穩穩呈現在螢幕中上方，為下方紀事卡留出完整視野
      controlsTargetPos.set(starDiskCenterWorld.x, starDiskCenterWorld.y - 0.55, starDiskCenterWorld.z);
      cameraTargetPos.set(
        starDiskCenterWorld.x + 0.35 * zFactor,
        starDiskCenterWorld.y + 0.35 * zFactor,
        starDiskCenterWorld.z + 8.6 * zFactor
      );
      cameraMode = 'focusTarget';
      isTransitioning = true;
    },
    exitDiskInspect: () => {
      setDiskInspectMode(false);
      setInspectedPieceId(null);
      fogDensityTarget = 0.0115;
      userInteracting = false;
      if (diskInspectPrevCam && diskInspectPrevTarget) {
        cameraTargetPos.copy(diskInspectPrevCam);
        controlsTargetPos.copy(diskInspectPrevTarget);
      } else {
        const seaView = computeSeaView(4);
        cameraTargetPos.copy(seaView.pos);
        controlsTargetPos.copy(seaView.target);
      }
      cameraMode = 'focusTarget';
      isTransitioning = true;
    },
    playPuzzleCinematic: (pieceId, opts = {}) => {
      const meta = PUZZLE_PIECES_META.find(p => p.id === pieceId);
      const wedge = starDiskWedges[pieceId];
      if (!meta || !wedge || !castleEntry) return;
      const originEntry = nodeObjects[meta.originNodeId] || nodeObjects[1];
      const startPos = new THREE.Vector3(
        originEntry.node.x,
        originEntry.node.y + originEntry.surfaceY + 1.45,
        originEntry.node.z
      );
      const hoverPos = new THREE.Vector3(startPos.x, startPos.y + 1.25, startPos.z);
      const alignPos = new THREE.Vector3(
        starDiskCenterWorld.x,
        starDiskCenterWorld.y,
        starDiskCenterWorld.z + 1.25
      );
      const midPos = new THREE.Vector3(
        (hoverPos.x + alignPos.x) / 2 - 2.4,
        Math.max(hoverPos.y, alignPos.y) + 5.6,
        (hoverPos.z + alignPos.z) / 2 + 2.6
      );
      const flyCurve = new THREE.QuadraticBezierCurve3(hoverPos, midPos, alignPos);

      const baseCollected = Array.isArray(opts.baseCollected)
        ? opts.baseCollected
        : (callbacksRef.current.userProgress?.collectedPuzzles || []);
      const preList = baseCollected.filter(id => id !== pieceId);
      const postList = Array.from(new Set([...preList, pieceId]));
      const triggerBridge = Boolean(opts.forceBridge) || pieceId === 6 || postList.length >= 6;

      setFocusedNodeId(null);
      setChapterCaption(null);
      userInteracting = false;
      controls.enabled = false;
      flightAnim = null;
      renderer.domElement.style.transition = 'none';
      renderer.domElement.style.filter = 'none';
      walkState.mode = 'idle';
      walkState.segQueue = [];
      walkState.openDrawerOnArriveId = null;
      teleportBeam.visible = false;
      hidePhotonVisuals();
      idaGroup.visible = true;
      idaGroup.scale.set(1, 1, 1);
      fogDensityTarget = 0.0085;

      const pbr = ensurePieceTextures(wedge);
      flyingPieceMat.map = pbr.map;
      flyingPieceMat.bumpMap = pbr.bumpMap;
      flyingPieceMat.emissive.setHex(meta.emissiveHex);
      flyingPieceMat.needsUpdate = true;
      flyingHaloMat.color.setHex(meta.colorHex);
      flyingPieceGroup.position.copy(startPos);
      flyingPieceGroup.rotation.set(0, 0, wedge.midAng);
      flyingPieceGroup.scale.setScalar(0.01);
      flyingPieceGroup.visible = true;
      flyingTrail.forEach(tr => { tr.mesh.visible = false; tr.mat.color.setHex(meta.colorHex); });
      if (diskBeamMesh) { diskBeamMesh.visible = false; diskBeamMat.opacity = 0; }
      syncStarDiskVisuals(preList, preList.length >= 6 && !triggerBridge ? 1 : 0);

      const prevCamPos = camera.position.clone();
      const prevTargetPos = controls.target.clone();
      const zFactor = getPortraitZoomFactor();
      controls.target.set(startPos.x, startPos.y + 0.4, startPos.z);
      camera.position.set(startPos.x + 2.4 * zFactor, startPos.y + 3.4 * zFactor, startPos.z + 8.6 * zFactor);

      puzzleCinematic = {
        active: true,
        pieceId,
        meta,
        wedge,
        startPos,
        hoverPos,
        alignPos,
        flyCurve,
        elapsed: 0,
        duration: triggerBridge ? 11.8 : 7.8,
        triggerBridge,
        isFinaleFlow: false,
        preList,
        postList,
        spinY: 0,
        alignStartSpinY: null,
        alignTargetSpinY: 0,
        recoilTimer: 0,
        diskBaseZ: starDiskGroup.position.z,
        socketed: false,
        bridgeStarted: false,
        walkStarted: false,
        arcStarted: false,
        fanfareStarted: false,
        finaleReady: false,
        firedVolleys: {},
        ambientFwTimer: 0,
        uiStage: 1,
        prevCamPos,
        prevTargetPos,
        onDone: opts.onDone || null,
        onOpenCertificate: opts.onOpenCertificate || null
      };
      cameraMode = 'puzzleCinematic';
      isTransitioning = false;
      audio.setModalDucking(true);
      audio.sfxPuzzleAwaken(pieceId);
      if (callbacksRef.current.onPuzzleCinematicChange) callbacksRef.current.onPuzzleCinematicChange(true);
      setPuzzleCutsceneUI({
        pieceId,
        name: meta.name,
        era: meta.era,
        accentCls: meta.accentCls,
        ruleVia: meta.ruleVia,
        text: meta.line1,
        stage: 1,
        countText: null,
        isFinaleInteractive: false
      });
    },
    // 獨立結局演出（點擊雲端聖堡或 Debug 一鍵測試）：強制小人傳送至 Lv.18 橋頭踏橋登堡 → 迪士尼星弧 → 三樂章煙火秀 → 領取證書
    playFinaleFireworks: async (opts = {}) => {
      if (!castleEntry || !sanctumBridgeCurve || loadingFinale) return;
      if (!fireworks) {
        loadingFinale = true;
        try {
          const create = await finale.load();
          if (disposed) return;
          fireworks = create({ scene, castleEntry, lowPower });
        } catch (error) {
          if (!disposed) callbacksRef.current.onLockedAttempt?.('煙火載入失敗，請檢查連線並重新載入。');
          return;
        } finally {
          loadingFinale = false;
        }
      }
      opts.onStart?.();
      const postList = [1, 2, 3, 4, 5, 6];
      setFocusedNodeId(null);
      setChapterCaption(null);
      userInteracting = false;
      controls.enabled = false;
      flightAnim = null;
      renderer.domElement.style.transition = 'none';
      renderer.domElement.style.filter = 'none';
      walkState.mode = 'idle';
      walkState.segQueue = [];
      walkState.openDrawerOnArriveId = null;
      teleportBeam.visible = false;
      hidePhotonVisuals();
      idaGroup.visible = true;
      idaGroup.scale.set(1, 1, 1);
      fireworks.clearFireworks();
      syncStarDiskVisuals(postList, 1);

      const prevCamPos = camera.position.clone();
      const prevTargetPos = controls.target.clone();
      const bridgeStart = sanctumBridgeCurve.getPoint(0);
      const zFactor = getPortraitZoomFactor();
      controls.target.set(bridgeStart.x, bridgeStart.y + 0.9, bridgeStart.z);
      camera.position.set(bridgeStart.x + 5.5 * zFactor, bridgeStart.y + 4.4 * zFactor, bridgeStart.z + 10.5 * zFactor);

      puzzleCinematic = {
        active: true,
        pieceId: 6,
        meta: PUZZLE_PIECES_META[5],
        wedge: starDiskWedges[6],
        startPos: bridgeStart.clone(),
        hoverPos: bridgeStart.clone(),
        alignPos: starDiskCenterWorld.clone(),
        flyCurve: sanctumBridgeCurve,
        elapsed: 11.4, // 直接切入 Shot 6：阿爾法踏橋登堡
        duration: 9999,
        triggerBridge: true,
        isFinaleFlow: true,
        preList: postList,
        postList,
        spinY: 0,
        alignStartSpinY: null,
        alignTargetSpinY: 0,
        recoilTimer: 0,
        diskBaseZ: starDiskGroup.position.z,
        socketed: true,
        bridgeStarted: true,
        walkStarted: false,
        arcStarted: false,
        fanfareStarted: false,
        finaleReady: false,
        firedVolleys: {},
        ambientFwTimer: 0,
        uiStage: 4,
        prevCamPos,
        prevTargetPos,
        onDone: opts.onDone || null,
        onOpenCertificate: opts.onOpenCertificate || null
      };
      cameraMode = 'puzzleCinematic';
      isTransitioning = false;
      audio.setModalDucking(true);
      if (callbacksRef.current.onPuzzleCinematicChange) callbacksRef.current.onPuzzleCinematicChange(true);
    },
    // 煙火沉浸留白期：玩家輕點夜空自由加碼放一發煙火
    launchInteractiveFirework: (normX = 0.5, normY = 0.35) => {
      if (!puzzleCinematic || !puzzleCinematic.active || !puzzleCinematic.finaleReady || !castleEntry) return;
      const cx = castleEntry.node.x, cy = castleEntry.node.y, cz = castleEntry.node.z;
      const spreadX = (normX - 0.5) * 18;
      const burstY = cy + 6.8 + (1 - Math.min(0.75, Math.max(0.08, normY))) * 7.8;
      const palette = [
        [0x34d399, 0xfef08a],
        [0x38bdf8, 0xffffff],
        [0xc084fc, 0xfde047],
        [0xfb7185, 0xfef3c7],
        [0xfde047, 0xffffff]
      ];
      const pick = palette[Math.floor(Math.random() * palette.length)];
      fireworks.spawnFirework(
        new THREE.Vector3(cx + spreadX * 0.55, cy + 2.0, cz - 2.6),
        new THREE.Vector3(cx + spreadX, burstY, cz - 2.2 - Math.random() * 2.2),
        pick[0], pick[1], 1.05 + Math.random() * 0.25, false
      );
    },
    skipPuzzleCinematic: (openCert = false) => {
      if (!puzzleCinematic || !puzzleCinematic.active) return;
      const pc = puzzleCinematic;
      pc.active = false;
      puzzleCinematic = null;
      flyingPieceGroup.visible = false;
      flyingTrail.forEach(tr => { tr.mesh.visible = false; });
      fireworks?.clearFireworks();
      if (diskBeamMesh) { diskBeamMesh.visible = false; diskBeamMat.opacity = 0; }
      syncStarDiskVisuals(pc.postList, pc.triggerBridge ? 1 : (pc.postList.length >= 6 ? 1 : 0));
      if (pc.isFinaleFlow) {
        const stand = getPlatformStandPos(19);
        idaGroup.position.copy(stand);
        idaGroup.rotation.y = 0;
        if (leftLeg) leftLeg.rotation.x = 0;
        if (rightLeg) rightLeg.rotation.x = 0;
        walkState.mode = 'idle';
        walkState.segQueue = [];
        walkState.settledNodeId = 19;
        walkState.lastTargetId = 19;
      }
      controls.enabled = true;
      fogDensityTarget = 0.0115;
      renderer.domElement.style.transition = 'none';
      renderer.domElement.style.filter = 'none';
      if (pc.triggerBridge) {
        // 第 6 片開橋或煙火結局結束後，皆將鏡頭留在雲端聖堡前庭視角
        const seaView = computeSeaView(4);
        cameraTargetPos.copy(seaView.pos);
        controlsTargetPos.copy(seaView.target);
        setActiveSea(4);
      } else {
        cameraTargetPos.copy(pc.prevCamPos);
        controlsTargetPos.copy(pc.prevTargetPos);
      }
      cameraMode = 'focusTarget';
      isTransitioning = true;
      audio.setModalDucking(false);
      setPuzzleCutsceneUI(null);
      if (callbacksRef.current.onPuzzleCinematicChange) callbacksRef.current.onPuzzleCinematicChange(false);
      if (pc.onDone) pc.onDone();
      if ((openCert || pc.isFinaleFlow) && pc.onOpenCertificate) pc.onOpenCertificate();
    },
    focusCastleEpilogue: () => {
      const castleEntry = nodeObjects[19];
      if (!castleEntry) return;
      setFocusedNodeId(null);
      setActiveSea(3);
      userInteracting = false;
      const zFactor = getPortraitZoomFactor();
      controlsTargetPos.set(castleEntry.node.x, castleEntry.node.y + 2.8, castleEntry.node.z);
      cameraTargetPos.set(
        castleEntry.node.x - 3.6 * zFactor,
        castleEntry.node.y + 6.2 * zFactor,
        castleEntry.node.z + 15.8 * zFactor
      );
      cameraMode = 'focusTarget';
      isTransitioning = true;
      renderer.domElement.style.transition = 'filter 0.6s ease-out';
      renderer.domElement.style.filter = 'blur(2.4px)';
      scheduleInScene(() => {
        renderer.domElement.style.transition = 'filter 1.35s ease-out';
        renderer.domElement.style.filter = 'blur(0px)';
        scheduleInScene(() => {
          if (renderer.domElement.style.filter === 'blur(0px)') {
            renderer.domElement.style.transition = 'none';
            renderer.domElement.style.filter = 'none';
          }
        }, 1400);
      }, 1500);
    },
    focusSea: (seaId) => {
      setFocusedNodeId(null);
      setActiveSea(seaId);
      userInteracting = false;

      if (seaId === 'all') {
        controlsTargetPos.copy(defaultTarget);
        cameraTargetPos.copy(computeAxisOverviewPos());
      } else {
        const seaView = computeSeaView(seaId);
        controlsTargetPos.copy(seaView.target);
        cameraTargetPos.copy(seaView.pos);
      }
      startCameraGlide(cameraTargetPos, controlsTargetPos);
    },
    flyOutToClouds: () => {
      userInteracting = false;
      controls.enabled = false;
      const curCam = camera.position.clone();
      const curTgt = controls.target.clone();
      const exitEnd = new THREE.Vector3(curCam.x + 16, curCam.y + 24, curCam.z + 34);
      const exitMid = new THREE.Vector3(curCam.x + 6, curCam.y + 10, curCam.z + 15);
      const camCurve = new THREE.CatmullRomCurve3([curCam, exitMid, exitEnd]);
      const targetCurve = new THREE.CatmullRomCurve3([
        curTgt,
        new THREE.Vector3(curTgt.x, curTgt.y + 5.5, curTgt.z)
      ]);
      fogDensityTarget = 0.032;
      renderer.domElement.style.transition = 'filter 0.75s ease-in';
      renderer.domElement.style.filter = 'blur(7px)';
      flightAnim = { active: true, elapsed: 0, frameCount: 0, duration: 0.85, camCurve, targetCurve, isExit: true };
    },
    triggerCelebration: (lvlId) => {
      celebrateSpinTimer = 1.85;
      const targetEntry = nodeObjects[lvlId] || nodeObjects[callbacksRef.current.currentTargetNodeId] || nodeObjects[1];
      if (!targetEntry) return;
      const groundY = targetEntry.node.y + targetEntry.surfaceY + 0.15;
      const apexBaseY = targetEntry.node.y + targetEntry.surfaceY + targetEntry.propTopY + 2.5;
      [
        { delay: 0, sx: -0.3, sz: 0.3, dx: 0.0, dy: 0.0, dz: 0.0 },
        { delay: 320, sx: 0.4, sz: 0.2, dx: -0.95, dy: 0.75, dz: 0.35 },
        { delay: 650, sx: -0.2, sz: -0.3, dx: 0.95, dy: 0.95, dz: -0.35 }
      ].forEach((b) => {
        scheduleInScene(() => {
          const startPos = new THREE.Vector3(targetEntry.node.x + b.sx, groundY, targetEntry.node.z + b.sz);
          const apexPos = new THREE.Vector3(targetEntry.node.x + b.dx, apexBaseY + b.dy, targetEntry.node.z + b.dz);
          launchFireworkRocket(startPos, apexPos);
        }, b.delay);
      });
    },
    getSnapshot: () => ({
      camPos: { x: camera.position.x, y: camera.position.y, z: camera.position.z },
      targetPos: { x: controls.target.x, y: controls.target.y, z: controls.target.z },
      focusedNodeId: focusedNodeIdRef.current,
      activeSea: activeSeaRef.current,
      lastMainLevelId: lastMainLevelRef.current,
      shipNodeId: callbacksRef.current.currentTargetNodeId
    }),
    getCameraDebugInfo: () => {
      const dist = camera.position.distanceTo(controls.target);
      const polarRad = typeof controls.getPolarAngle === 'function' ? controls.getPolarAngle() : 0;
      const azimRad = typeof controls.getAzimuthalAngle === 'function' ? controls.getAzimuthalAngle() : 0;
      const r2 = (n) => Math.round(n * 100) / 100;
      const r3 = (n) => Math.round(n * 1000) / 1000;
      return {
        camPos: { x: r2(camera.position.x), y: r2(camera.position.y), z: r2(camera.position.z) },
        targetPos: { x: r2(controls.target.x), y: r2(controls.target.y), z: r2(controls.target.z) },
        distance: r2(dist),
        polarRad: r3(polarRad),
        polarDeg: r2(THREE.MathUtils.radToDeg(polarRad)),
        azimuthRad: r3(azimRad),
        azimuthDeg: r2(THREE.MathUtils.radToDeg(azimRad)),
        fov: camera.fov,
        activeSea: activeSeaRef.current,
        focusedNodeId: focusedNodeIdRef.current,
        shipNodeId: callbacksRef.current.currentTargetNodeId
      };
    },
    applyCameraDebugView: (view) => {
      if (!view || !view.camPos || !view.targetPos) return;
      isTransitioning = false;
      camera.position.set(view.camPos.x, view.camPos.y, view.camPos.z);
      controls.target.set(view.targetPos.x, view.targetPos.y, view.targetPos.z);
      cameraTargetPos.copy(camera.position);
      controlsTargetPos.copy(controls.target);
      if (typeof view.fov === 'number' && view.fov > 10 && view.fov < 120 && camera.fov !== view.fov) {
        camera.fov = view.fov;
        camera.updateProjectionMatrix();
      }
      controls.update();
    }
  };
  if (mapCtrlRef) mapCtrlRef.current = sceneCtrlRef.current;

  const { rocketGeo, sparkGeo, launchFireworkRocket, updateCelebration } = createCelebration(scene);

  const handleResize = () => {
    if (!container) return;
    const nw = container.clientWidth, nh = container.clientHeight;
    if (nw === 0 || nh === 0 || (nw === width && nh === height)) return;
    width = nw;
    height = nh;
    camera.aspect = nw / nh;
    camera.updateProjectionMatrix();
    if (renderer.getPixelRatio() !== targetRatio()) renderer.setPixelRatio(targetRatio());
    renderer.setSize(nw, nh);
  };
  let orientTimer = null;
  const handleOrient = () => {
    clearTimeout(orientTimer);
    orientTimer = setTimeout(handleResize, 180);
  };
  const resizeObs = new ResizeObserver(handleResize);
  resizeObs.observe(container);
  window.addEventListener('resize', handleResize);
  window.addEventListener('orientationchange', handleOrient);

  const seaFogColors = [new THREE.Color(0x25445d), new THREE.Color(0x263969), new THREE.Color(0x402a5b)];
  const seaSkyColors = [new THREE.Color(0xbfe7e7), new THREE.Color(0xc2dcfc), new THREE.Color(0xe5ccfa)];
  let rafId = null;
  let lastFrame = 0, t = 0, frameSum = 0, frames = 0;
  const unitScale = new THREE.Vector3(1, 1, 1);
  const lanternRest = new THREE.Vector3(0.25, 0.56, 0.14);
  // 忽略初次編譯與切換分頁造成的停頓。連續取樣 40 幀才降低一級。
  const sampleFrame = seconds => {
    if (renderer.getPixelRatio() <= 1 || t < 1 || seconds > 0.25) return;
    frameSum += seconds;
    if (++frames < 40) return;
    if (frameSum / frames > 0.038) {
      pixelCap = Math.max(1, renderer.getPixelRatio() - 0.25);
      renderer.setPixelRatio(targetRatio());
    }
    frameSum = 0;
    frames = 0;
  };

  const pinPosition = new THREE.Vector3();
  const lastPin = new WeakMap();
  const projectPin = (pin, entry, isLevel = false) => {
    if (!pin || !entry) return;
    const { node, rad, surfaceY } = entry;
    const y = isLevel ? -1.02 : surfaceY * 0.72;
    const z = isLevel ? rad * Math.cos(Math.PI / node.sides) + 0.08 : 0.35;
    const p = pinPosition.set(node.x, node.y + y, node.z + z).project(camera);
    const visible = p.z >= -1 && p.z <= 1 && Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1;
    // 相機停下後不再逐幀寫入相同的引導樣式。
    const sx = Math.round((p.x * 0.5 + 0.5) * width * 10) / 10;
    const sy = Math.round((-p.y * 0.5 + 0.5) * height * 10) / 10;
    const prev = lastPin.get(pin);
    if (prev && prev.visible === visible && (!visible ||
        (prev.sx === sx && prev.sy === sy && prev.width === width && prev.height === height))) return;
    lastPin.set(pin, { visible, sx, sy, width, height });
    pin.style.visibility = visible ? 'visible' : 'hidden';
    pin.style.opacity = visible ? '1' : '0';
    if (visible) {
      if (isLevel) {
        // 只偏移提示文字，手指仍對準第一關銘牌。
        const half = Math.min(width / 2, 128);
        pin.style.setProperty('--guide-x', (Math.min(width - half, Math.max(half, sx)) - sx).toFixed(1) + 'px');
        pin.style.setProperty('--guide-y', sy > height - 145 ? '-68px' : '34px');
      }
      pin.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0)`;
    }
  };

  const { nodes, gates, syncMapAppearance } = createAppearance({ nodeObjects, gateObjects, stairEdgeMaterials });

  const windows = castleEntry?.propMats.filter(m => m.userData.tier != null) || [];
  const darkPane = new THREE.Color(0x131a33);
  const litPane = new THREE.Color(0xffd47b);
  let twilight = 0;
  const animate = (now = performance.now()) => {
    // WebGL 可能已中斷，但瀏覽器還沒送出 webglcontextlost 事件。
    if (disposed || document.hidden || renderer.getContext().isContextLost()) return;
    rafId = requestAnimationFrame(animate);
    const reduced = motionReduced();
    const elapsed = lastFrame ? (now - lastFrame) / 1000 : 0;
    lastFrame = now;
    sampleFrame(elapsed);
    const dt = Math.min(0.05, Math.max(0.001, elapsed));
    t += dt;

    const finaleLive = !!puzzleCinematic?.isFinaleFlow;
    if (container.hasAttribute('data-night') !== finaleLive) container.toggleAttribute('data-night', finaleLive);
    if (finaleLive || twilight > 0) {
      twilight = THREE.MathUtils.clamp(twilight + (finaleLive ? .38 : -.85) * dt, 0, 1);
      dirLight.intensity = .96 - .51 * twilight;
      hemiLight.intensity = .86 - .29 * twilight;
      for (const material of windows) {
        const light = THREE.MathUtils.smoothstep(twilight, .2 + material.userData.tier * .23, .5 + material.userData.tier * .23);
        material.color.lerpColors(darkPane,litPane,light);
      }
    }
    updateCelebration(dt);

    if (!reduced) animatedObjects.forEach(item => {
      if (item.type === 'spinZ') item.mesh.rotation.z = t * item.speed;
      else if (item.type === 'spinY') item.mesh.rotation.y = t * item.speed;
      else if (item.type === 'floatObj') {
        item.mesh.position.y = item.baseY + Math.sin(t * 2.2) * 0.12;
        item.mesh.rotation.y = t * 0.9;
      } else if (item.type === 'bannerWave') {
        item.mesh.rotation.y = Math.sin(t * 2.8 + item.phase) * 0.24;
        item.mesh.rotation.z = Math.cos(t * 3.6 + item.phase) * 0.06;
      }
    });

    nodes.forEach((entry) => {
      const hoverOffset = reduced ? 0 : Math.sin(t * 1.4 + entry.phaseOffset) * 0.055;
      entry.group.position.y = entry.baseY + hoverOffset;
    });

    starMat.opacity = reduced ? .65 : 0.65 + Math.sin(t * 1.8) * 0.25;
    sparklePoints.rotation.y = reduced ? 0 : t * 0.025;
    cloudGroups.forEach(c => {
      c.group.position.x = c.baseX + (reduced ? 0 : Math.sin(t * c.speed + c.phase) * 1.4);
    });

    if (tapRippleTimer > 0) {
      tapRippleTimer = Math.max(0, tapRippleTimer - dt);
      const rp = 1 - tapRippleTimer / 0.45;
      const sc = 0.6 + rp * 2.4;
      tapRippleRing.scale.set(sc, sc, 1);
      tapRippleMat.opacity = (1 - rp) * 0.9;
      if (tapRippleTimer <= 0) tapRippleRing.visible = false;
    }

    if (!reduced && routeCurves.length > 0) {
      const totalSegs = routeCurves.length;
      flowOrbs.forEach(item => {
        const globalProg = (t * 0.08 + item.offset) % 1;
        const scaled = globalProg * totalSegs;
        const segIdx = Math.min(totalSegs - 1, Math.floor(scaled));
        const localT = scaled - segIdx;
        routeCurves[segIdx].getPoint(localT, item.mesh.position);
        item.mesh.rotation.y = t * 2.5;
      });
    }

    const cb = callbacksRef.current;
    const isPuzzleCinematicActive = Boolean(puzzleCinematic && puzzleCinematic.active);
    const isGateCinematicActive = cameraMode === 'gateCinematic' || Boolean(walkState.photonSeg?.isCinematic);
    if (!isPuzzleCinematicActive && !pendingWalkRef.current && !isGateCinematicActive && cb.currentTargetNodeId !== walkState.lastTargetId) {
      const fromNode = walkState.settledNodeId || walkState.lastTargetId;
      const toNode = cb.currentTargetNodeId;
      userInteracting = false;
      startWalkerTransition(fromNode, toNode, walkState);
      const destEntry = nodeObjects[toNode];
      if (destEntry) {
        const zFactor = getPortraitZoomFactor();
        cameraTargetPos.set(
          destEntry.node.x + 2.8 * zFactor,
          destEntry.node.y + 7.6 * zFactor,
          destEntry.node.z + 10.6 * zFactor
        );
        controlsTargetPos.set(
          destEntry.node.x,
          destEntry.node.y + 0.8,
          destEntry.node.z + 1.0
        );
      }
      isTransitioning = true;
    }

    if (isPuzzleCinematicActive) {
      // 拼圖 / 煙火結局過場期間由 puzzleCinematic 接管小人位置與姿態，避免 walkState 觸發傳送光束或拉扯位置
    } else if (walkState.mode === 'teleportOut') {
      walkState.teleportTimer += dt;
      const p = Math.min(1, walkState.teleportTimer / 0.34);
      idaGroup.scale.set(1 - p * 0.78, 1 + p * 0.85, 1 - p * 0.78);
      idaGroup.position.y += dt * 2.4;
      idaGroup.rotation.y += dt * 10;
      teleportBeamMat.opacity = (1 - p) * 0.85;

      if (p >= 1) {
        walkState.mode = 'teleportIn';
        walkState.teleportTimer = 0;
        const dest = walkState.teleportTargetPos;
        idaGroup.position.set(dest.x, dest.y + 3.8, dest.z);
        idaGroup.scale.set(0.35, 1.5, 0.35);
        teleportBeam.position.set(dest.x, dest.y + 3.4, dest.z);
        teleportBeamMat.opacity = 0.9;
        audio.sfxTeleportIn();
      }
    } else if (walkState.mode === 'teleportIn') {
      walkState.teleportTimer += dt;
      const p = Math.min(1, walkState.teleportTimer / 0.56);
      const easeOut = 1 - Math.pow(1 - p, 3);
      const dest = walkState.teleportTargetPos;
      idaGroup.position.set(dest.x, dest.y + (1 - easeOut) * 3.8, dest.z);
      const sXZ = 0.35 + easeOut * 0.65;
      const sY = 1.5 - easeOut * 0.5;
      idaGroup.scale.set(sXZ, sY, sXZ);
      idaGroup.rotation.y = (1 - easeOut) * Math.PI * 2;
      teleportBeamMat.opacity = (1 - p) * 0.85;

      if (p >= 1) {
        idaGroup.position.copy(dest);
        idaGroup.scale.set(1, 1, 1);
        idaGroup.rotation.set(0, 0, 0);
        teleportBeam.visible = false;
        beginNextSegment(walkState);
      }
    } else if (walkState.mode === 'photonOut') {
      walkState.photonTimer += dt;
      const seg = walkState.photonSeg;
      const p = Math.min(1, walkState.photonTimer / 0.28);
      const easeIn = p * p;
      const startU = seg.reverse ? 1 : 0;
      const entryPt = seg.curve.getPoint(startU);

      idaGroup.position.lerpVectors(walkState.photonStartPos, entryPt, easeIn);
      idaGroup.position.y += Math.sin(p * Math.PI) * 0.10;
      idaGroup.scale.setScalar(Math.max(0.15, 1 - easeIn * 0.85));
      idaGroup.rotation.y += dt * 3.5;

      photonGroup.visible = true;
      photonCore.scale.setScalar(1);
      photonHaloMat.opacity = 0.48 * Math.min(1, p * 1.4);
      photonRingMat.opacity = 0.85 * Math.min(1, p * 1.4);
      photonGroup.position.copy(idaGroup.position);
      photonGroup.position.y += 0.35 * (1 - p);
      photonGroup.scale.setScalar(0.28 + p * 0.72);
      photonCore.rotation.y = t * 3.2;
      photonRing.rotation.x = t * 2.4;

      if (p >= 1) {
        idaGroup.visible = false;
        walkState.mode = 'photonFly';
        walkState.photonTimer = 0;
      }
    } else if (walkState.mode === 'photonFly') {
      walkState.photonTimer += dt;
      const seg = walkState.photonSeg;
      const flyDur = seg.isCinematic ? 3.1 : 1.1;
      const p = Math.min(1, walkState.photonTimer / flyDur);
      const easeP = 0.5 - 0.5 * Math.cos(Math.PI * p);
      const u = seg.reverse ? 1 - easeP : easeP;
      const pos = seg.curve.getPoint(u);

      if (seg.isCinematic && !walkState.cinematicFocusCleared && p >= 0.52) {
        walkState.cinematicFocusCleared = true;
        renderer.domElement.style.transition = 'filter 1.25s ease-out';
        renderer.domElement.style.filter = 'blur(0px)';
      }

      photonGroup.visible = true;
      photonCore.scale.setScalar(1);
      photonHaloMat.opacity = 0.48;
      photonRingMat.opacity = 0.85;
      photonGroup.position.copy(pos);
      photonGroup.scale.setScalar(1.0 + Math.sin(t * 4.5) * 0.04);
      photonCore.rotation.y = t * 3.2;
      photonRing.rotation.x = t * 2.4;
      photonRing.rotation.y = t * 1.8;

      photonTrail.forEach((tr, k) => {
        const trailP = p - (k + 1) * 0.026;
        if (trailP > 0) {
          const tEase = 0.5 - 0.5 * Math.cos(Math.PI * trailP);
          const tU = seg.reverse ? 1 - tEase : tEase;
          tr.mesh.visible = true;
          tr.mesh.position.copy(seg.curve.getPoint(tU));
          tr.mesh.scale.setScalar(0.95 - k * 0.12);
          const tailFade = 1 - Math.max(0, (p - 0.86) / 0.14);
          tr.mat.opacity = (1 - k / 6) * 0.72 * tailFade;
        } else {
          tr.mesh.visible = false;
        }
      });

      if (seg.gateId && !walkState.gatePulsed && p >= 0.46 && gateObjects[seg.gateId]) {
        walkState.gatePulsed = true;
        gateObjects[seg.gateId].pulseTimer = 0.48;
        audio.sfxBonus();
      }

      if (p >= 1) {
        const endU = seg.reverse ? 0 : 1;
        const exitPt = seg.curve.getPoint(endU);
        walkState.photonStartPos.copy(exitPt);
        walkState.photonTargetPos = seg.endStandPos ? seg.endStandPos.clone() : exitPt.clone();
        idaGroup.position.copy(exitPt);
        idaGroup.scale.setScalar(0.2);
        idaGroup.visible = true;
        walkState.mode = 'photonIn';
        walkState.photonTimer = 0;
        audio.sfxTeleportIn();
      }
    } else if (walkState.mode === 'photonIn') {
      walkState.photonTimer += dt;
      const p = Math.min(1, walkState.photonTimer / 0.32);
      const easeOut = 1 - Math.pow(1 - p, 3);
      idaGroup.position.lerpVectors(walkState.photonStartPos, walkState.photonTargetPos, easeOut);
      idaGroup.scale.setScalar(0.2 + easeOut * 0.8);
      idaGroup.rotation.y = (1 - easeOut) * Math.PI * 0.6;

      photonGroup.position.copy(idaGroup.position);
      photonGroup.position.y += 0.25 * (1 - p);
      photonGroup.scale.setScalar(1 + p * 0.55);
      photonCore.scale.setScalar(Math.max(0.01, 1 - p));
      photonHaloMat.opacity = 0.48 * (1 - p);
      photonRingMat.opacity = 0.85 * (1 - p);
      photonTrail.forEach(tr => {
        tr.mat.opacity *= 0.80;
        if (tr.mat.opacity < 0.03) tr.mesh.visible = false;
      });

      if (p >= 1) {
        idaGroup.position.copy(walkState.photonTargetPos);
        idaGroup.scale.set(1, 1, 1);
        idaGroup.rotation.set(0, 0, 0);
        photonCore.scale.setScalar(1);
        photonHaloMat.opacity = 0.48;
        photonRingMat.opacity = 0.85;
        hidePhotonVisuals();
        const wasCinematic = Boolean(walkState.photonSeg?.isCinematic);
        walkState.photonSeg = null;
        if (wasCinematic) {
          controls.enabled = true;
          renderer.domElement.style.transition = 'none';
          renderer.domElement.style.filter = 'none';
          cameraMode = 'focusTarget';
          isTransitioning = true;
          const destEntry = nodeObjects[walkState.lastTargetId] || nodeObjects[cb.currentTargetNodeId];
          if (destEntry) {
            const zF = getPortraitZoomFactor();
            controlsTargetPos.set(destEntry.node.x, destEntry.node.y + 0.8, destEntry.node.z + 1.0);
            cameraTargetPos.set(destEntry.node.x + 2.8 * zF, destEntry.node.y + 7.6 * zF, destEntry.node.z + 10.6 * zF);
          }
        }
        beginNextSegment(walkState);
      }
    } else if (walkState.mode === 'walk' && walkState.waypoints.length > 0 && walkState.curIdx < walkState.waypoints.length) {
      const currentWp = walkState.waypoints[walkState.curIdx];
      const targetPt = currentWp && currentWp.pos ? currentWp.pos : currentWp;
      if (!targetPt) {
        walkState.waypoints = [];
        beginNextSegment(walkState);
      } else {
      const segDist = Math.max(0.22, walkState.segStart.distanceTo(targetPt));

      const overallFrac = (walkState.completedSteps + walkState.segProgress) / Math.max(1, walkState.totalSteps);
      const easeEnvelope = 0.62 + 0.38 * Math.sin(overallFrac * Math.PI);
      const baseSpeed = 2.25;
      walkState.segProgress += (baseSpeed * easeEnvelope * dt) / segDist;

      if (walkState.segProgress >= 1) {
        if (currentWp.isStair) {
          const isAscending = targetPt.y >= walkState.segStart.y;
          audio.sfxStep(walkState.stairStepCount, isAscending, camera.position.distanceTo(idaGroup.position));
          walkState.stairStepCount += 1;
        }
        idaGroup.position.copy(targetPt);
        walkState.segStart.copy(targetPt);
        walkState.curIdx += 1;
        walkState.completedSteps += 1;
        walkState.segProgress = 0;
        if (walkState.curIdx >= walkState.waypoints.length) {
          walkState.waypoints = [];
          beginNextSegment(walkState);
        }
      } else {
        const smoothSeg = walkState.segProgress * walkState.segProgress * (3 - 2 * walkState.segProgress);
        idaGroup.position.lerpVectors(walkState.segStart, targetPt, smoothSeg);

        const moveDx = targetPt.x - walkState.segStart.x;
        const moveDz = targetPt.z - walkState.segStart.z;
        if (Math.hypot(moveDx, moveDz) > 0.01) {
          const faceYaw = Math.atan2(moveDx, moveDz);
          let diff = faceYaw - idaGroup.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          idaGroup.rotation.y += diff * 0.14;
        }

        const stepVisualPhase = currentWp && currentWp.isStair
          ? (walkState.stairStepCount + walkState.segProgress) * Math.PI
          : t * 6.2;
        const gentleLift = Math.abs(Math.sin(stepVisualPhase)) * (currentWp && currentWp.isStair ? 0.055 : 0.032);
        idaGroup.position.y += gentleLift;
        idaGroup.rotation.x = 0.065;
        idaGroup.rotation.z = Math.sin(stepVisualPhase) * 0.045;
        hatPivot.rotation.z = Math.sin(stepVisualPhase - 0.4) * 0.04;
        leftLeg.rotation.x = Math.sin(stepVisualPhase) * 0.25;
        rightLeg.rotation.x = -Math.sin(stepVisualPhase) * 0.25;
      }
      }
    } else {
      const standPos = getPlatformStandPos(cb.currentTargetNodeId);
      idaGroup.scale.lerp(unitScale, 0.2);
      idaGroup.position.lerp(standPos, 0.14);
      idaGroup.rotation.x *= 0.84;
      idaGroup.rotation.z *= 0.84;
      const breath = reduced ? 0 : Math.sin(t * 2.05);
      hatPivot.position.y += (.95 + breath * .016 - hatPivot.position.y) * damp60(.22,dt);
      hatPivot.rotation.x *= 0.82;
      hatPivot.rotation.y *= 0.82;
      hatPivot.rotation.z *= 0.86;
      lanternPivot.position.lerp(lanternRest, 0.18);
      lanternPivot.rotation.x *= 0.82;
      lanternPivot.rotation.z *= 0.82;
      lanternGlowMat.emissiveIntensity += (1.35 - lanternGlowMat.emissiveIntensity) * 0.12;
      idaBaseRing.scale.lerp(unitScale, 0.16);
      leftLeg.rotation.x *= 0.84;
      rightLeg.rotation.x *= 0.84;

      if (celebrateSpinTimer > 0) {
        celebrateSpinTimer -= dt;
        idaEmote.type = null;
        hideAllEmoteProps();
        idaGroup.rotation.y += dt * 8.5;
        idaGroup.position.y += Math.abs(Math.sin(celebrateSpinTimer * 8)) * 0.16;
      } else if (idaEmote.type) {
        idaEmote.elapsed += dt;
        const e = idaEmote.elapsed;
        const p = Math.min(1, e / Math.max(0.01, idaEmote.duration));
        const fade = p > 0.82 ? Math.max(0, (1 - p) / 0.18) : 1;

        if (idaEmote.type === 'coterminalDizzy') {
          // 1) 多圈同界角轉到頭暈：720° 高速旋轉 → 晃腦冒出金色螺旋星環
          if (p < 0.42) {
            const u = p / 0.42;
            idaGroup.rotation.y = u * Math.PI * 4;
            idaGroup.position.y = standPos.y + Math.sin(u * Math.PI) * 0.14;
            dizzyGroup.visible = false;
          } else {
            const u = (p - 0.42) / 0.58;
            idaGroup.rotation.y *= 0.85;
            idaGroup.rotation.z = Math.sin(u * Math.PI * 5) * 0.22 * fade;
            hatPivot.rotation.z = Math.sin(u * Math.PI * 5 - 0.5) * 0.20 * fade;
            dizzyGroup.visible = true;
            dizzyGroup.rotation.y = e * 4.8;
            dizzyGroup.scale.setScalar(Math.min(1, u * 4) * fade);
          }
        } else if (idaEmote.type === 'eurekaTriangle') {
          // 2) 靈光一閃：開心跳起＋頭頂彈出旋轉金色直角三角形
          if (p < 0.12) {
            idaGroup.scale.set(1.12, 0.86, 1.12);
          } else if (p < 0.48) {
            const u = (p - 0.12) / 0.36;
            idaGroup.position.y = standPos.y + Math.sin(u * Math.PI) * 0.34;
            idaGroup.scale.set(0.94, 1.10, 0.94);
            leftLeg.rotation.x = Math.sin(u * Math.PI * 2) * 0.42;
            rightLeg.rotation.x = -Math.sin(u * Math.PI * 2) * 0.42;
            lanternGlowMat.emissiveIntensity = 2.8;
          }
          eurekaGroup.visible = p >= 0.14;
          if (eurekaGroup.visible) {
            const pop = Math.min(1, (p - 0.14) / 0.14);
            eurekaGroup.scale.setScalar((0.3 + 0.85 * pop) * fade);
            eurekaGroup.position.y = 1.72 + Math.sin(e * 5) * 0.05;
            eurekaGroup.rotation.y = e * 3.4;
          }
        } else if (idaEmote.type === 'curiousAngle') {
          // 3) 歪頭測量：左歪 → 右歪 → 雙點頭 ＋ 側邊金色量角器 θ?
          if (p < 0.36) {
            idaGroup.rotation.z = 0.24;
            hatPivot.rotation.z = 0.16;
          } else if (p < 0.70) {
            idaGroup.rotation.z = -0.22;
            hatPivot.rotation.z = -0.15;
          } else {
            const u = (p - 0.70) / 0.30;
            idaGroup.rotation.z = 0;
            idaGroup.rotation.x = Math.abs(Math.sin(u * Math.PI * 2)) * 0.24;
          }
          curiousGroup.visible = true;
          curiousGroup.scale.setScalar(Math.min(1, p * 5) * fade);
          curiousGroup.position.y = 1.48 + Math.sin(e * 4.5) * 0.04;
          curiousGroup.rotation.z = Math.sin(e * 3) * 0.12;
        } else if (idaEmote.type === 'sineWaveDance') {
          // 4) 正弦光波踏舞：節奏左右搖擺＋雙腿小碎步＋身前 9 顆青藍正弦光波
          idaGroup.rotation.z = Math.sin(e * 8.5) * 0.14 * fade;
          hatPivot.rotation.z = Math.sin(e * 8.5 - 0.6) * 0.16 * fade;
          idaGroup.position.y = standPos.y + Math.abs(Math.sin(e * 8.5)) * 0.07 * fade;
          leftLeg.rotation.x = Math.sin(e * 12) * 0.42 * fade;
          rightLeg.rotation.x = -Math.sin(e * 12) * 0.42 * fade;
          lanternPivot.position.set(0.26 + Math.sin(e * 8.5) * 0.06, 0.64 + Math.cos(e * 8.5) * 0.08, 0.22);
          sineGroup.visible = true;
          sineGroup.scale.setScalar(Math.min(1, p * 4.5) * fade);
          sineOrbs.forEach((orb, idx) => {
            orb.position.y = 0.68 + Math.sin(e * 7.2 + idx * 0.72) * 0.13;
          });
        } else if (idaEmote.type === 'hatPop') {
          // 5) 受驚 90° 垂直飛帽：縮身一驚 → 象牙尖帽垂直飛起旋轉一圈接住 ＋ 90°! 光標
          if (p < 0.14) {
            idaGroup.scale.set(1.14, 0.82, 1.14);
          } else if (p < 0.78) {
            const u = (p - 0.14) / 0.64;
            hatPivot.position.y = 0.95 + Math.sin(u * Math.PI) * 0.72;
            hatPivot.rotation.z = u * Math.PI * 2;
            idaGroup.rotation.x = -Math.sin(u * Math.PI) * 0.18;
          } else {
            const u = (p - 0.78) / 0.22;
            hatPivot.rotation.z = Math.sin(u * Math.PI * 3) * 0.18 * (1 - u);
          }
          shockGroup.visible = p >= 0.10 && p < 0.85;
          if (shockGroup.visible) {
            shockGroup.scale.setScalar(Math.min(1, (p - 0.10) * 8) * fade);
            shockGroup.position.y = Math.sin(e * 10) * 0.03;
          }
        } else if (idaEmote.type === 'quadrantCheer') {
          // 6) 舉燈打氣：高舉提燈左右搖晃＋燈光爆亮＋腳底展開四象限十字星芒
          idaGroup.scale.set(0.95, 1.06, 0.95);
          idaGroup.position.y = standPos.y + Math.sin(p * Math.PI) * 0.08;
          lanternPivot.position.set(0.14 + Math.sin(e * 9) * 0.06, 1.48, 0.14);
          lanternPivot.rotation.z = Math.sin(e * 9) * 0.25;
          lanternGlowMat.emissiveIntensity = 2.9;
          quadrantGroup.visible = true;
          const sc = Math.min(1, p * 4.5) * fade;
          quadrantGroup.scale.set(sc, 1, sc);
          quadrantGroup.rotation.y = e * 0.8;
          const ringSc = 1 + Math.sin(p * Math.PI) * 0.55;
          idaBaseRing.scale.set(ringSc, ringSc, 1);
        } else if (idaEmote.type === 'overloadChaos') {
          // 7) 隱藏五連戳過載彩蛋：1440° 超高速陀螺旋轉 → 尖帽沖天翻滾＋數學符號大噴發 → 落頭回彈
          if (p < 0.26) {
            const u = p / 0.26;
            idaGroup.rotation.y = u * Math.PI * 8;
            idaGroup.scale.set(1 + Math.sin(u * Math.PI) * 0.12, 1 - Math.sin(u * Math.PI) * 0.14, 1 + Math.sin(u * Math.PI) * 0.12);
            idaGroup.position.y = standPos.y + Math.sin(u * Math.PI) * 0.12;
            lanternGlowMat.emissiveIntensity = 3.4;
            const ringSc = 1 + u * 0.95;
            idaBaseRing.scale.set(ringSc, ringSc, 1);
          } else if (p < 0.78) {
            const u = (p - 0.26) / 0.52;
            idaGroup.rotation.y *= 0.82;
            idaGroup.rotation.z = Math.sin(u * Math.PI * 6) * 0.28 * (1 - u * 0.25);
            hatPivot.position.y = 0.95 + Math.sin(u * Math.PI) * 1.35;
            hatPivot.rotation.z = u * Math.PI * 4;
            hatPivot.rotation.x = Math.sin(u * Math.PI) * 0.6;
            lanternGlowMat.emissiveIntensity = 2.8;
            dizzyGroup.visible = true;
            dizzyGroup.rotation.y = e * 7.2;
            dizzyGroup.scale.setScalar(1.22 * (u > 0.85 ? (1 - u) / 0.15 : Math.min(1, u * 5)));
            overloadGroup.visible = true;
            const symFade = u > 0.78 ? Math.max(0, (1 - u) / 0.22) : Math.min(1, u * 6);
            overloadSymbols.forEach((item, idx) => {
              const spinA = item.ang + e * 2.2 + idx * 0.2;
              const expand = 0.35 + Math.sin(u * Math.PI * 0.85) * item.rad;
              item.sprite.position.set(
                Math.cos(spinA) * expand,
                item.yBase + u * 0.42 + Math.sin(e * 6 + idx) * 0.06,
                Math.sin(spinA) * expand
              );
              item.sprite.material.opacity = symFade;
            });
          } else {
            const u = (p - 0.78) / 0.22;
            dizzyGroup.visible = false;
            overloadGroup.visible = false;
            hatPivot.position.y = 0.95;
            hatPivot.rotation.set(0, 0, Math.sin(u * Math.PI * 3) * 0.15 * (1 - u));
            // 尖帽落頭壓扁回彈
            const bounce = Math.sin(u * Math.PI);
            idaGroup.scale.set(1 + bounce * 0.16, 1 - bounce * 0.16, 1 + bounce * 0.16);
          }
        }

        if (idaEmote.elapsed >= idaEmote.duration) {
          idaEmote = { type: null, elapsed: 0, duration: 0 };
          hideAllEmoteProps();
        }
      } else {
        let diff = 0 - idaGroup.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        idaGroup.rotation.y += diff * 0.10;
      }
    }

    // 同步聖堡 6 瓣星盤與聖域之橋狀態（非過場期間）
    if (!puzzleCinematic || !puzzleCinematic.active) {
      const curCollected = cb.userProgress?.collectedPuzzles || [];
      const diskKey = curCollected.join(',');
      if (starDiskGroup.userData.lastKey !== diskKey) {
        starDiskGroup.userData.lastKey = diskKey;
        syncStarDiskVisuals(curCollected);
      }
      // 特寫鑑賞模式下：被點選的已解鎖拼塊微微向前浮出並增亮
      const selId = diskInspectRef.current ? inspectedPieceRef.current : null;
      const isFullSet = curCollected.length >= 6;
      PUZZLE_PIECES_META.forEach((meta) => {
        const w = starDiskWedges[meta.id];
        if (!w || !w.mesh.visible) return;
        const isPicked = selId === meta.id;
        const targetZ = isPicked ? 0.22 : 0.06;
        w.mesh.position.z += (targetZ - w.mesh.position.z) * Math.min(1, dt * 10);
        const baseEm = isFullSet ? 0.68 : 0.42;
        const targetEm = selId ? (isPicked ? 0.92 : baseEm * 0.62) : baseEm;
        w.mat.emissiveIntensity += (targetEm - w.mat.emissiveIntensity) * Math.min(1, dt * 8);
      });
    }

    if (diskShockTimer > 0 && diskShockRing && diskShockMat) {
      diskShockTimer = Math.max(0, diskShockTimer - dt);
      const sp = 1 - diskShockTimer / 0.85;
      diskShockRing.visible = diskShockTimer > 0;
      diskShockRing.scale.setScalar(1 + sp * 1.9);
      diskShockMat.opacity = (1 - sp) * 0.88;
    }

    if (puzzleCinematic && puzzleCinematic.active) {
      const pc = puzzleCinematic;
      const stepDt = Math.min(0.05, dt);
      pc.elapsed += stepDt;
      const e = pc.elapsed;
      const zFactor = getPortraitZoomFactor();
      const smoothstep = (x) => {
        const c = Math.max(0, Math.min(1, x));
        return c * c * (3 - 2 * c);
      };
      const targetZAng = pc.wedge.midAng;

      if (e < 1.8) {
        // Shot 1：碎片從關卡柱緩慢升起至 hoverPos，連續加速旋轉（與 Shot 2 零斷點銜接）
        const u = smoothstep(e / 1.8);
        const pos = pc.startPos.clone().lerp(pc.hoverPos, u);
        const spinRate = 1.4 + u * 1.8;
        pc.spinY += stepDt * spinRate;

        flyingPieceGroup.position.copy(pos);
        flyingPieceGroup.scale.setScalar(0.14 + 0.58 * u);
        flyingPieceGroup.rotation.set(0, pc.spinY, targetZAng + Math.sin(e * 2.0) * 0.14 * (1 - u * 0.3));
        flyingHalo.rotation.z = -e * 1.6;
        flyingHaloMat.opacity = 0.20 + 0.35 * u;

        controlsTargetPos.copy(pos);
        cameraTargetPos.set(
          pos.x + (2.4 - u * 0.8) * zFactor,
          pos.y + (3.0 - u * 0.5) * zFactor,
          pos.z + (8.4 - u * 1.2) * zFactor
        );
        camera.position.lerp(cameraTargetPos, damp60(0.08, dt));
        controls.target.lerp(controlsTargetPos, damp60(0.10, dt));
      } else if (e < 4.35) {
        // Shot 2：從 hoverPos 無縫起飛，沿高空貝茲弧線跟拍至凹槽正前方 alignPos，末段平滑轉正展開為 1:1
        const rawU = (e - 1.8) / 2.55;
        const u = smoothstep(rawU);
        const pos = pc.flyCurve.getPoint(u);
        flyingPieceGroup.position.copy(pos);

        // 前 68% 連續旋轉飛行，後 32% 平滑減速轉正至正面朝底柱（rotation.y = 2π 整數倍）
        if (rawU < 0.68) {
          const spinRate = 3.2 - rawU * 0.8;
          pc.spinY += stepDt * spinRate;
          flyingPieceGroup.rotation.set(0, pc.spinY, targetZAng + Math.sin(e * 2.6) * 0.12);
          flyingPieceGroup.scale.setScalar(0.72);
        } else {
          if (pc.alignStartSpinY === null) {
            pc.alignStartSpinY = pc.spinY;
            pc.alignTargetSpinY = Math.ceil(pc.spinY / (Math.PI * 2)) * (Math.PI * 2);
          }
          const au = smoothstep((rawU - 0.68) / 0.32);
          const curY = pc.alignStartSpinY + (pc.alignTargetSpinY - pc.alignStartSpinY) * au;
          flyingPieceGroup.rotation.set(0, curY, targetZAng + Math.sin(e * 2.6) * 0.12 * (1 - au));
          flyingPieceGroup.scale.setScalar(0.72 + 0.28 * au);
        }

        flyingHalo.rotation.z = -e * 2.6;
        flyingHaloMat.opacity = 0.50 * (1 - Math.max(0, rawU - 0.72) / 0.28);

        flyingTrail.forEach((tr, idx) => {
          const tu = Math.max(0, u - (idx + 1) * 0.032);
          const tp = pc.flyCurve.getPoint(tu);
          tr.mesh.visible = rawU > 0.03 && rawU < 0.94;
          tr.mesh.position.copy(tp);
          tr.mesh.scale.setScalar(Math.max(0.2, 1 - idx * 0.11));
          tr.mat.opacity = Math.max(0, (1 - idx / flyingTrail.length) * 0.72 * (1 - Math.max(0, rawU - 0.75) / 0.20));
        });

        const camBlend = smoothstep((rawU - 0.48) / 0.52);
        const trackCam = new THREE.Vector3(
          pos.x + 2.4 * zFactor,
          pos.y + 2.6 * zFactor,
          pos.z + 9.4 * zFactor
        );
        const frontDiskCam = new THREE.Vector3(
          starDiskCenterWorld.x + 0.9 * zFactor,
          starDiskCenterWorld.y + 0.8 * zFactor,
          starDiskCenterWorld.z + 8.4 * zFactor
        );
        cameraTargetPos.lerpVectors(trackCam, frontDiskCam, camBlend);
        controlsTargetPos.lerpVectors(pos, starDiskCenterWorld, camBlend * 0.92);
        camera.position.lerp(cameraTargetPos, damp60(0.075, dt));
        controls.target.lerp(controlsTargetPos, damp60(0.11, dt));
      } else if (e < 4.78) {
        // Shot 2.5：凹槽正前方 1:1 精準對位懸停＋微微後拉蓄力（讓玩家清楚看見輪廓完全吻合）
        const u = smoothstep((e - 4.35) / 0.43);
        const pullBack = Math.sin(u * Math.PI) * 0.14;
        flyingPieceGroup.position.set(
          starDiskCenterWorld.x,
          starDiskCenterWorld.y,
          starDiskCenterWorld.z + 1.25 + pullBack
        );
        flyingPieceGroup.rotation.set(0, 0, targetZAng);
        flyingPieceGroup.scale.setScalar(1.0);
        flyingHaloMat.opacity = 0;
        flyingTrail.forEach(tr => { tr.mesh.visible = false; });

        // 略帶側面 15° 景深角，更能看清「懸空 → 推壓進凹槽」的立體厚度！
        controlsTargetPos.set(starDiskCenterWorld.x, starDiskCenterWorld.y, starDiskCenterWorld.z);
        cameraTargetPos.set(
          starDiskCenterWorld.x + 1.35 * zFactor,
          starDiskCenterWorld.y + 0.75 * zFactor,
          starDiskCenterWorld.z + 7.9 * zFactor
        );
        camera.position.lerp(cameraTargetPos, damp60(0.09, dt));
        controls.target.lerp(controlsTargetPos, damp60(0.12, dt));
      } else if (e < 5.12) {
        // Shot 3a：沿 Z 軸三次加速直線推壓鑲入凹槽底部（+1.25 → +0.06）
        const rawU = (e - 4.78) / 0.34;
        const pushU = rawU * rawU * rawU;
        const curZ = starDiskCenterWorld.z + 1.25 * (1 - pushU) + 0.06 * pushU;
        flyingPieceGroup.position.set(starDiskCenterWorld.x, starDiskCenterWorld.y, curZ);
        flyingPieceGroup.rotation.set(0, 0, targetZAng);
        flyingPieceGroup.scale.setScalar(1.0);

        controlsTargetPos.set(starDiskCenterWorld.x, starDiskCenterWorld.y, starDiskCenterWorld.z);
        cameraTargetPos.set(
          starDiskCenterWorld.x + 1.15 * zFactor,
          starDiskCenterWorld.y + 0.7 * zFactor,
          starDiskCenterWorld.z + 7.6 * zFactor
        );
        camera.position.lerp(cameraTargetPos, damp60(0.10, dt));
        controls.target.lerp(controlsTargetPos, damp60(0.12, dt));
      } else {
        // Shot 3b：觸底咔嚓無縫交棒＋星盤壓縮微震回彈＋發光高脈衝
        if (!pc.socketed) {
          pc.socketed = true;
          pc.recoilTimer = 0.34;
          flyingPieceGroup.visible = false;
          flyingTrail.forEach(tr => { tr.mesh.visible = false; });
          syncStarDiskVisuals(pc.postList, pc.triggerBridge ? 0 : (pc.postList.length >= 6 ? 1 : 0));
          diskShockTimer = 0.85;
          audio.sfxPuzzleSocket(pc.pieceId, pc.triggerBridge);
          setPuzzleCutsceneUI({
            pieceId: pc.pieceId,
            name: pc.meta.name,
            era: pc.meta.era,
            accentCls: pc.meta.accentCls,
            ruleVia: pc.meta.ruleVia,
            text: pc.meta.line2,
            stage: 2,
            countText: `❖ 失落星盤 · ${pc.postList.length} / 6`
          });
        }

        // 星盤觸底咔嚓內縮回彈＋該片高光閃脈
        if (pc.recoilTimer > 0) {
          pc.recoilTimer = Math.max(0, pc.recoilTimer - stepDt);
          const rp = 1 - pc.recoilTimer / 0.34;
          const bounce = Math.sin(rp * Math.PI) * (1 - rp * 0.45);
          starDiskGroup.position.z = pc.diskBaseZ - bounce * 0.10;
          if (pc.wedge?.mat) {
            pc.wedge.mat.emissiveIntensity = (pc.postList.length >= 6 ? 0.95 : 0.58) + (1 - rp) * 1.85;
          }
        } else {
          starDiskGroup.position.z = pc.diskBaseZ;
        }

        if (!pc.triggerBridge) {
          // 一般碎片（#1~#5）：底柱正面共鳴緩慢微推定格
          const u = smoothstep((e - 5.12) / 2.68);
          controlsTargetPos.set(starDiskCenterWorld.x, starDiskCenterWorld.y + 0.15, starDiskCenterWorld.z);
          cameraTargetPos.set(
            starDiskCenterWorld.x + (1.15 - u * 1.65) * zFactor,
            starDiskCenterWorld.y + (0.7 + u * 0.5) * zFactor,
            starDiskCenterWorld.z + (7.6 + u * 1.8) * zFactor
          );
          camera.position.lerp(cameraTargetPos, damp60(0.065, dt));
          controls.target.lerp(controlsTargetPos, damp60(0.085, dt));
        } else if (e < 7.9) {
          // Shot 4（第 6 片專屬）：360° 六瓣星盤滿盤覺醒＋直衝天際聖金光柱
          const u = smoothstep((e - 5.12) / 2.78);
          if (diskBeamMesh && diskBeamMat) {
            diskBeamMesh.visible = true;
            diskBeamMat.opacity = Math.sin(Math.min(1, u) * Math.PI) * 0.42 + 0.16 * u;
            diskBeamMesh.rotation.y = e * 0.8;
          }
          controlsTargetPos.set(starDiskCenterWorld.x, starDiskCenterWorld.y + 1.8 * u, starDiskCenterWorld.z);
          cameraTargetPos.set(
            starDiskCenterWorld.x + (1.0 - u * 2.4) * zFactor,
            starDiskCenterWorld.y + (0.8 + u * 4.2) * zFactor,
            starDiskCenterWorld.z + (7.8 + u * 5.2) * zFactor
          );
          camera.position.lerp(cameraTargetPos, damp60(0.065, dt));
          controls.target.lerp(controlsTargetPos, damp60(0.08, dt));
        } else if (!pc.isFinaleFlow || e < 11.4) {
          // Shot 5（第 6 片專屬）：大遠景搖臂俯瞰，聖域之橋 13 階一階階浮升點亮，邀請玩家點擊雲端聖堡登頂
          if (!pc.bridgeStarted) {
            pc.bridgeStarted = true;
            audio.sfxBridgeRise();
            setPuzzleCutsceneUI({
              pieceId: pc.pieceId,
              name: '聖域之橋甦醒',
              era: 'Ω · 360° 星盤歸一',
              accentCls: 'text-amber-200',
              ruleVia: 'via-amber-300/95',
              text: '聖域之橋已為你鋪展——點擊雲端聖堡 Ω，踏上終章旅程！',
              stage: 3,
              countText: '❖ 失落星盤 · 6 / 6 圓滿',
              isFinaleInteractive: false
            });
          }
          const bu = smoothstep((e - 7.9) / 3.4);
          applySanctumBridgeProgress(bu);
          if (diskBeamMesh && diskBeamMat) {
            diskBeamMesh.visible = bu < 0.95;
            diskBeamMat.opacity = Math.max(0, (1 - bu) * 0.32);
          }
          const bridgeMid = sanctumBridgeCurve ? sanctumBridgeCurve.getPoint(0.5) : starDiskCenterWorld;
          controlsTargetPos.set(bridgeMid.x - 0.8, bridgeMid.y + 0.6, bridgeMid.z - 0.8);
          cameraTargetPos.set(
            bridgeMid.x + (5.2 - bu * 2.2) * zFactor,
            bridgeMid.y + (7.8 + bu * 2.6) * zFactor,
            bridgeMid.z + (15.5 + bu * 2.5) * zFactor
          );
          camera.position.lerp(cameraTargetPos, damp60(0.055, dt));
          controls.target.lerp(controlsTargetPos, damp60(0.075, dt));
        } else if (e < 15.6) {
          // Shot 6（終章）：阿爾法自 Lv.18 橋頭踏過 13 階發光聖域之橋，最後平滑站至王者階梯前正中央（零穿模）
          if (!pc.walkStarted) {
            pc.walkStarted = true;
            applySanctumBridgeProgress(1);
            if (diskBeamMesh) diskBeamMesh.visible = false;
            setPuzzleCutsceneUI({
              pieceId: pc.pieceId,
              name: '踏橋登堡',
              era: 'α ➔ Ω · 終章朝聖',
              accentCls: 'text-amber-200',
              ruleVia: 'via-amber-300/95',
              text: '從微光之角 α 啟程，你已以邊、角與弦，抵達雲端聖堡 Ω。',
              stage: 4,
              countText: '❖ 雲端聖堡 · 終章',
              isFinaleInteractive: false
            });
          }
          const wu = smoothstep((e - 11.4) / 4.2);
          if (sanctumBridgeCurve) {
            const standPos = getPlatformStandPos(19);
            let pos, lookYaw;
            if (wu < 0.88) {
              const bu = wu / 0.88;
              pos = sanctumBridgeCurve.getPoint(bu);
              const tan = sanctumBridgeCurve.getTangent(bu).normalize();
              lookYaw = Math.atan2(tan.x, tan.z);
            } else {
              const su = (wu - 0.88) / 0.12;
              const pEnd = sanctumBridgeCurve.getPoint(1);
              pos = new THREE.Vector3().lerpVectors(pEnd, standPos, su);
              lookYaw = Math.atan2(standPos.x - pEnd.x, standPos.z - pEnd.z) * (1 - su) + Math.PI * su;
            }
            const hop = Math.abs(Math.sin(wu * 14 * Math.PI)) * 0.22;
            idaGroup.position.set(pos.x, pos.y + 0.08 + hop, pos.z);
            idaGroup.rotation.y = lookYaw;
            const stride = Math.sin(wu * 14 * Math.PI * 2);
            if (leftLeg) leftLeg.rotation.x = stride * 0.48;
            if (rightLeg) rightLeg.rotation.x = -stride * 0.48;

            const activeStepIdx = Math.floor(Math.min(0.99, wu / 0.88) * sanctumBridgeSteps.length);
            sanctumBridgeSteps.forEach((st, idx) => {
              st.mat.emissiveIntensity = idx === activeStepIdx ? 1.75 : (idx < activeStepIdx ? 0.78 : 0.48);
            });

            controlsTargetPos.set(pos.x, pos.y + 1.15, pos.z);
            cameraTargetPos.set(
              pos.x + (6.4 - wu * 2.2) * zFactor,
              pos.y + (3.6 + wu * 1.4) * zFactor,
              pos.z + (9.4 + wu * 1.8) * zFactor
            );
            camera.position.lerp(cameraTargetPos, damp60(0.075, dt));
            controls.target.lerp(controlsTargetPos, damp60(0.095, dt));
          }
        } else {
          // Shot 7 & 8（迪士尼星弧 → 三樂章 3D 光影煙火秀 → 沉浸留白餘韻＋點擊夜空自由放煙火）
          const fe = e - 15.6;
          const { disneyArcTrail, disneyArcCurve, spawnFirework, updateFireworks } = fireworks;
          updateFireworks(stepDt);
          fogDensityTarget = 0.0065;

          // 小人穩立於聖堡正中央前庭、面朝城堡抬頭歡呼看煙火（同步鎖定 settledNodeId = 19 防收尾溜滑梯）
          walkState.mode = 'idle';
          walkState.segQueue = [];
          walkState.settledNodeId = 19;
          walkState.lastTargetId = 19;
          const standPos = getPlatformStandPos(19);
          const cheerHop = fe < 1.2 ? Math.abs(Math.sin(fe * 5.2)) * 0.16 : 0;
          idaGroup.position.set(standPos.x, standPos.y + 0.06 + cheerHop, standPos.z);
          idaGroup.rotation.y = Math.PI;
          if (leftLeg) leftLeg.rotation.x = 0;
          if (rightLeg) rightLeg.rotation.x = 0;

          // 迪士尼片頭仰角構圖：從小人背後大遠景緩慢仰望整座雲端新天鵝堡
          if (castleEntry) {
            const cx = castleEntry.node.x, cy = castleEntry.node.y, cz = castleEntry.node.z;
            const drift = Math.sin(fe * 0.25) * 1.1;
            controlsTargetPos.set(cx, cy + 5.2, cz);
            cameraTargetPos.set(
              cx + drift * zFactor,
              cy + 5.8 * zFactor,
              cz + 22.8 * zFactor
            );
            camera.position.lerp(cameraTargetPos, damp60(0.042, dt));
            controls.target.lerp(controlsTargetPos, damp60(0.06, dt));

            // 0.3s ~ 1.65s：迪士尼招牌金色流星弧線橫越最高尖塔
            if (fe >= 0.3 && fe <= 1.75 && disneyArcCurve) {
              if (!pc.arcStarted) {
                pc.arcStarted = true;
                audio.sfxDisneyArc();
              }
              const au = Math.min(1, (fe - 0.3) / 1.35);
              disneyArcTrail.forEach((tr, idx) => {
                const tu = Math.max(0, au - idx * 0.028);
                const pt = disneyArcCurve.getPoint(tu);
                tr.mesh.visible = au > 0.02 && au < 0.99;
                tr.mesh.position.copy(pt);
                tr.mesh.scale.setScalar(Math.max(0.22, 1.15 - idx * 0.075));
                tr.mat.opacity = Math.max(0, (1 - idx / disneyArcTrail.length) * (1 - Math.max(0, au - 0.8) / 0.2));
              });
              if (au >= 0.5 && !pc.firedVolleys.arcTip) {
                pc.firedVolleys.arcTip = true;
                const tip = disneyArcCurve.getPoint(0.5);
                spawnFirework(tip.clone().add(new THREE.Vector3(0, -1.2, 0)), tip, 0xfde047, 0xffffff, 0.85, true);
              }
            } else {
              disneyArcTrail.forEach(tr => { tr.mesh.visible = false; });
            }

            // 1.4s：奏響 10 秒溫暖宏大終章凱旋交響和弦
            if (fe >= 1.4 && !pc.fanfareStarted) {
              pc.fanfareStarted = true;
              audio.sfxFinaleFanfare();
            }

            // 三樂章 3D 光影煙火編排（呼應三大聖域色 → 對稱雙發 → 帝王金壓軸大齊放）
            const schedule = [
              { key: 'm1a', at: 1.6,  ox: -5.5, bx: -6.8, by: 10.6, bz: -2.2, c1: 0x34d399, c2: 0xfef08a, sc: 1.05 }, // 第一聖域 翡翠青
              { key: 'm1b', at: 2.8,  ox: 5.5,  bx: 6.8,  by: 11.4, bz: -2.2, c1: 0x38bdf8, c2: 0xffffff, sc: 1.10 }, // 第二聖域 星夜藍
              { key: 'm1c', at: 4.0,  ox: 0.0,  bx: 0.2,  by: 13.0, bz: -3.2, c1: 0xc084fc, c2: 0xfde047, sc: 1.18 }, // 第三聖域 幻夜紫
              { key: 'm2a', at: 5.5,  ox: -6.5, bx: -8.2, by: 11.8, bz: -2.5, c1: 0xfb7185, c2: 0xfef3c7, sc: 1.12 }, // 第二樂章 左玫瑰金
              { key: 'm2b', at: 5.65, ox: 6.5,  bx: 8.2,  by: 11.8, bz: -2.5, c1: 0x7dd3fc, c2: 0xfef08a, sc: 1.12 }, // 第二樂章 右冰藍
              { key: 'm3a', at: 7.3,  ox: -4.2, bx: -5.4, by: 12.6, bz: -3.0, c1: 0xfde047, c2: 0xffffff, sc: 1.32 }, // 壓軸 黃金垂柳左
              { key: 'm3b', at: 7.55, ox: 4.2,  bx: 5.4,  by: 12.6, bz: -3.0, c1: 0xfde047, c2: 0xffffff, sc: 1.32 }, // 壓軸 黃金垂柳右
              { key: 'm3c', at: 7.9,  ox: 0.0,  bx: 0.0,  by: 14.2, bz: -3.8, c1: 0xfbbf24, c2: 0xfffbeb, sc: 1.48 }  // 壓軸 中央最大帝王金
            ];
            schedule.forEach(s => {
              if (fe >= s.at && !pc.firedVolleys[s.key]) {
                pc.firedVolleys[s.key] = true;
                spawnFirework(
                  new THREE.Vector3(cx + s.ox, cy + 2.2, cz + s.bz),
                  new THREE.Vector3(cx + s.bx, cy + s.by, cz + s.bz),
                  s.c1, s.c2, s.sc, false
                );
              }
            });

            // 9.4s 後進入留白沉浸餘韻：顯示「領取聖域通關證書」按鈕，背景持續柔和放遠景煙火，且點夜空可自由放煙火！
            if (fe >= 9.4 && !pc.finaleReady) {
              pc.finaleReady = true;
              setPuzzleCutsceneUI({
                pieceId: pc.pieceId,
                name: '雲端聖堡圓滿達成',
                era: 'Ω · SANCTUARY COMPLETE',
                accentCls: 'text-amber-200',
                ruleVia: 'via-amber-300/95',
                text: '星辰與幾何為你綻放——輕點夜空可自由施放煙火，隨時領取榮譽證書。',
                stage: 5,
                countText: '❖ 失落星盤 · 6 / 6 圓滿',
                isFinaleInteractive: true
              });
            }
            if (pc.finaleReady) {
              pc.ambientFwTimer += stepDt;
              if (pc.ambientFwTimer >= 2.35) {
                pc.ambientFwTimer = 0;
                const rx = (Math.random() - 0.5) * 15;
                const ry = 9.5 + Math.random() * 4.5;
                const pal = [[0xfde047, 0xffffff], [0x34d399, 0xfef08a], [0x38bdf8, 0xffffff], [0xc084fc, 0xfef3c7], [0xfb7185, 0xfef08a]];
                const pick = pal[Math.floor(Math.random() * pal.length)];
                spawnFirework(
                  new THREE.Vector3(cx + rx * 0.6, cy + 2.0, cz - 3.0),
                  new THREE.Vector3(cx + rx, cy + ry, cz - 3.0),
                  pick[0], pick[1], 0.95 + Math.random() * 0.25, true
                );
              }
            }
          }
        }
      }

      if (e >= pc.duration) {
        pc.active = false;
        puzzleCinematic = null;
        starDiskGroup.position.z = pc.diskBaseZ;
        flyingPieceGroup.visible = false;
        flyingTrail.forEach(tr => { tr.mesh.visible = false; });
        if (diskBeamMesh) { diskBeamMesh.visible = false; diskBeamMat.opacity = 0; }
        syncStarDiskVisuals(pc.postList, pc.triggerBridge ? 1 : (pc.postList.length >= 6 ? 1 : 0));
        starDiskGroup.userData.lastKey = pc.postList.join(',');
        controls.enabled = true;
        fogDensityTarget = 0.0115;
        if (pc.triggerBridge && !pc.isFinaleFlow) {
          // 無縫保留 Shot 5 俯瞰聖域之橋與雲端聖堡的黃金大遠景，零跳動交回控制權
          cameraTargetPos.copy(camera.position);
          controlsTargetPos.copy(controls.target);
          setActiveSea(4);
          cameraMode = 'free';
          isTransitioning = false;
        } else {
          cameraTargetPos.copy(pc.prevCamPos);
          controlsTargetPos.copy(pc.prevTargetPos);
          cameraMode = 'focusTarget';
          isTransitioning = true;
        }
        audio.setModalDucking(false);
        setPuzzleCutsceneUI(null);
        if (callbacksRef.current.onPuzzleCinematicChange) callbacksRef.current.onPuzzleCinematicChange(false);
        if (pc.onDone) pc.onDone();
      }
    } else if (flightAnim && flightAnim.active) {
      flightAnim.frameCount += 1;
      const stepDt = flightAnim.frameCount > 1 ? Math.min(0.033, dt) : 0;
      if (flightAnim.startDelay > 0) {
        flightAnim.startDelay = Math.max(0, flightAnim.startDelay - stepDt);
      } else {
        if (!flightAnim.isExit && !flightAnim.blurTriggered) {
          flightAnim.blurTriggered = true;
          renderer.domElement.style.transition = 'filter 1.35s ease-out';
          renderer.domElement.style.filter = 'blur(0px)';
        }
        flightAnim.elapsed += stepDt;
      }
      const rawP = reduced ? 1 : Math.min(1, flightAnim.elapsed / flightAnim.duration);
      const p = flightAnim.isExit ? rawP * rawP : 1 - Math.pow(1 - rawP, 3);
      camera.position.copy(flightAnim.camCurve.getPoint(p));
      controls.target.copy(flightAnim.targetCurve.getPoint(p));
      if (rawP >= 1) {
        flightAnim.active = false;
        if (!flightAnim.isExit) {
          renderer.domElement.style.transition = 'none';
          renderer.domElement.style.filter = 'none';
          controls.enabled = true;
        }
      }
    } else if (!userInteracting) {
      const zFactor = getPortraitZoomFactor();
      if (cameraMode === 'gateCinematic') {
        const activePos = walkState.mode === 'photonFly' ? photonGroup.position : idaGroup.position;
        const seg = walkState.photonSeg;
        const rawP = seg ? Math.min(1, walkState.photonTimer / (seg.isCinematic ? 3.1 : 1.1)) : 0.5;
        const sweepAng = (rawP - 0.35) * 0.68;
        const distH = (9.6 - Math.sin(rawP * Math.PI) * 1.8) * zFactor;
        const camH = (3.4 + rawP * 4.2) * zFactor;
        controlsTargetPos.set(activePos.x, activePos.y + 0.75, activePos.z);
        cameraTargetPos.set(
          activePos.x + Math.sin(sweepAng) * distH - 2.2 * (1 - rawP),
          activePos.y + camH,
          activePos.z + Math.cos(sweepAng) * distH
        );
        camera.position.lerp(cameraTargetPos, damp60(0.085, dt));
        controls.target.lerp(controlsTargetPos, damp60(0.12, dt));
      } else if (cameraMode === 'followWalker') {
        const isMovingNow = walkState.mode === 'walk' || walkState.mode === 'photonOut' || walkState.mode === 'photonFly' || walkState.mode === 'photonIn';
        if (isMovingNow) {
          const activePos = walkState.mode === 'photonFly' ? photonGroup.position : idaGroup.position;
          const destEntry = nodeObjects[cb.currentTargetNodeId] || nodeObjects[1];
          let blendToCenter = 0;
          if (walkState.segQueue.length === 0) {
            if (walkState.mode === 'walk') {
              const overallFrac = (walkState.completedSteps + walkState.segProgress) / Math.max(1, walkState.totalSteps);
              blendToCenter = overallFrac > 0.75 ? (overallFrac - 0.75) / 0.25 : 0;
            } else if (walkState.mode === 'photonIn') {
              blendToCenter = Math.min(1, walkState.photonTimer / 0.26);
            }
          }
          const focusX = activePos.x * (1 - blendToCenter) + destEntry.node.x * blendToCenter;
          const focusY = (activePos.y + 0.55) * (1 - blendToCenter) + (destEntry.node.y + 0.8) * blendToCenter;
          const focusZ = activePos.z * (1 - blendToCenter) + (destEntry.node.z + 1.0) * blendToCenter;

          controlsTargetPos.set(focusX, focusY, focusZ);
          cameraTargetPos.set(
            focusX + 2.8 * zFactor,
            focusY + 6.9 * zFactor,
            focusZ + 9.6 * zFactor
          );
          camera.position.lerp(cameraTargetPos, damp60(0.12, dt));
          controls.target.lerp(controlsTargetPos, damp60(0.16, dt));
        } else {
          const destEntry = nodeObjects[cb.currentTargetNodeId] || nodeObjects[1];
          controlsTargetPos.set(destEntry.node.x, destEntry.node.y + 0.8, destEntry.node.z + 1.0);
          cameraTargetPos.set(
            destEntry.node.x + 2.8 * zFactor,
            destEntry.node.y + 7.6 * zFactor,
            destEntry.node.z + 10.6 * zFactor
          );
          camera.position.lerp(cameraTargetPos, damp60(0.09, dt));
          controls.target.lerp(controlsTargetPos, damp60(0.12, dt));
          if (camera.position.distanceTo(cameraTargetPos) < 0.05 && controls.target.distanceTo(controlsTargetPos) < 0.04) {
            cameraMode = 'idle';
            isTransitioning = false;
          }
        }
      } else if (cameraMode === 'closeupIda') {
        camera.position.lerp(cameraTargetPos, damp60(0.15, dt));
        controls.target.lerp(controlsTargetPos, damp60(0.18, dt));
        if (camera.position.distanceTo(cameraTargetPos) < 0.04 && controls.target.distanceTo(controlsTargetPos) < 0.03) {
          cameraMode = 'idle';
          isTransitioning = false;
        }
      } else if (cameraMode === 'glide' && camGlide && camGlide.active) {
        camGlide.elapsed += dt;
        const u = Math.min(1, camGlide.elapsed / camGlide.duration);
        const ease = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
        camera.position.lerpVectors(camGlide.startCam, camGlide.endCam, ease);
        camera.position.y += Math.sin(Math.PI * ease) * camGlide.lift;
        controls.target.lerpVectors(camGlide.startTgt, camGlide.endTgt, ease);
        if (u >= 1) {
          camera.position.copy(camGlide.endCam);
          controls.target.copy(camGlide.endTgt);
          camGlide = null;
          cameraMode = 'idle';
          isTransitioning = false;
        }
      } else if (cameraMode === 'focusTarget' || isTransitioning) {
        if (camGlide) camGlide = null;
        camera.position.lerp(cameraTargetPos, damp60(0.068, dt));
        controls.target.lerp(controlsTargetPos, damp60(0.09, dt));
        if (camera.position.distanceTo(cameraTargetPos) < 0.05 && controls.target.distanceTo(controlsTargetPos) < 0.04) {
          cameraMode = 'idle';
          isTransitioning = false;
        }
      }
    }

    if (!idaEmote.type) {
      const idleGlow = 1.2 + Math.sin(t * 3.4) * 0.35;
      if (lanternGlowMat.emissiveIntensity > idleGlow + 0.15) {
        lanternGlowMat.emissiveIntensity += (idleGlow - lanternGlowMat.emissiveIntensity) * 0.12;
      } else {
        lanternGlowMat.emissiveIntensity = idleGlow;
      }
      lanternPivot.rotation.z = reduced ? 0 : Math.sin(t * 2.2) * 0.13;

      const ringPulse = reduced ? .24 : (t * 0.72) % 1;
      idaBaseRing.scale.setScalar(0.85 + ringPulse * 0.65);
      idaBaseRingMat.opacity = (1 - ringPulse) * 0.72;
    } else {
      idaBaseRingMat.opacity = 0.72;
    }

    const camDist = camera.position.distanceTo(controls.target);
    scene.fog.density += (fogDensityTarget - scene.fog.density) * Math.min(1, dt * 2.8);

    const seaBlend = Math.min(2, Math.max(0, (controls.target.y - 1.8) / 4.1));
    if (seaBlend <= 1) {
      scene.fog.color.lerpColors(seaFogColors[0], seaFogColors[1], seaBlend);
      hemiLight.color.lerpColors(seaSkyColors[0], seaSkyColors[1], seaBlend);
    } else {
      scene.fog.color.lerpColors(seaFogColors[1], seaFogColors[2], seaBlend - 1);
      hemiLight.color.lerpColors(seaSkyColors[1], seaSkyColors[2], seaBlend - 1);
    }

    const targetEntry = nodeObjects[cb.currentTargetNodeId] || nodeObjects[1];
    const isWalkerSettled = walkState.mode === 'idle';

    if (!isWalkerSettled) {
      markerState.wasMoving = true;
      markerState.settlePopTimer = 0;
    } else if (markerState.wasMoving || markerState.lastTargetNodeId !== cb.currentTargetNodeId) {
      markerState.wasMoving = false;
      markerState.settlePopTimer = 0.65;
      markerState.lastTargetNodeId = cb.currentTargetNodeId;
    }

    if (markerState.settlePopTimer > 0) {
      markerState.settlePopTimer = Math.max(0, markerState.settlePopTimer - dt);
    }

    if (!targetEntry || !isWalkerSettled) {
      beaconGroup.visible = false;
    } else {
      beaconGroup.visible = true;
      const beaconDistScale = Math.min(2.2, Math.max(0.95, camDist / 20));
      const popFrac = markerState.settlePopTimer > 0 ? 1 - markerState.settlePopTimer / 0.65 : 1;
      const easeOut = 1 - Math.pow(1 - popFrac, 3);
      const dropOffset = (1 - easeOut) * 1.35;
      const arriveScale = 0.55 + easeOut * 0.45;
      const clearanceY = 0.42 + (beaconDistScale - 1) * 0.22;
      const finalScale = beaconDistScale * arriveScale;

      beaconPinMat.opacity = Math.min(1, easeOut * 1.15);
      beaconOrbitMat.opacity = 0.92 * Math.min(1, easeOut * 1.15);

      beaconGroup.scale.setScalar(finalScale);
      beaconGroup.position.set(
        targetEntry.group.position.x,
        targetEntry.group.position.y + targetEntry.surfaceY + targetEntry.propTopY + clearanceY + dropOffset + Math.sin(t * 2.8) * 0.10 * easeOut,
        targetEntry.group.position.z
      );
      beaconCrystal.rotation.y = t * 1.4;
      beaconOrbitRing.rotation.y = -t * 1.8;
      beaconOrbitRing.rotation.z = 0.25 + Math.sin(t * 1.6) * 0.15;

      beaconPulseRing.position.y = 0.04 - dropOffset / Math.max(0.1, finalScale);
      if (markerState.settlePopTimer > 0) {
        const ringFrac = Math.max(0, (popFrac - 0.35) / 0.65);
        const ringSc = 0.5 + ringFrac * 2.2;
        beaconPulseRing.scale.set(ringSc, ringSc, 1);
        beaconPulseMat.opacity = ringFrac > 0 ? (1 - ringFrac) * 0.85 : 0;
      } else {
        const pulseCycle = (t * 0.9) % 1;
        const pulseScale = 0.75 + pulseCycle * 1.8;
        beaconPulseRing.scale.set(pulseScale, pulseScale, 1);
        beaconPulseMat.opacity = (1 - pulseCycle) * 0.55;
      }
    }

    syncMapAppearance(cb);
    gates.forEach(gEntry => {
      if (gEntry.pulseTimer > 0) {
        gEntry.pulseTimer = Math.max(0, gEntry.pulseTimer - dt);
        const pulse = Math.sin((1 - gEntry.pulseTimer / 0.48) * Math.PI);
        if (gEntry.archMesh) gEntry.archMesh.scale.setScalar(1 + pulse * 0.16);
        gEntry.archMat.emissiveIntensity = 0.95 + pulse * 1.4;
        if (gEntry.auraMat) gEntry.auraMat.opacity = 0.22 + pulse * 0.55;
      } else {
        if (gEntry.archMesh) gEntry.archMesh.scale.setScalar(1);
        gEntry.archMat.emissiveIntensity = 0.95;
        if (gEntry.auraMat) gEntry.auraMat.opacity = 0.22;
      }
    });

    controls.update();
    // 手機直向邊緣只偏移星數標籤，星門、碰撞與光橋的位置不變。
    for (const { gateSign } of gates) {
      const view = gateSign.getWorldPosition(pinPosition).applyMatrix4(camera.matrixWorldInverse);
      if (view.z >= -camera.near) continue;
      const scale = camera.projectionMatrix.elements[0] / -view.z;
      const x = view.x * scale;
      const half = gateSign.scale.x * scale / 2;
      const inset = Math.max(0, 1 - half - 4 / width);
      gateSign.center.x = 0.5 + THREE.MathUtils.clamp((x - THREE.MathUtils.clamp(x, -inset, inset)) / (2 * half), -0.5, 0.5);
    }
    projectPin(guidePinRef.current, nodeObjects[1], true);
    projectPin(shrinePinRef.current, nodeObjects.shrine_1);
    projectPin(shrine2PinRef.current, nodeObjects.shrine_2);
    renderer.render(scene, camera);
    if (hoverPoint) {
      updateHover(hoverPoint);
      hoverPoint = null;
    }
  };

  const onVisibility = () => {
    cancelAnimationFrame(rafId);
    lastFrame = 0;
    if (!document.hidden) rafId = requestAnimationFrame(animate);
  };
  document.addEventListener('visibilitychange', onVisibility);
  animate();

  return () => {
    document.removeEventListener('visibilitychange', onVisibility);
    disposed = true;
    container.removeAttribute("data-night");
    sceneTimers.forEach(clearTimeout);
    cancelAnimationFrame(rafId);
    if (mapCtrlRef?.current === sceneCtrlRef.current) mapCtrlRef.current = null;
    sceneCtrlRef.current = null;
    resizeObs.disconnect();
    clearTimeout(orientTimer);
    window.removeEventListener('resize', handleResize);
    window.removeEventListener('orientationchange', handleOrient);
    renderer.domElement.removeEventListener('pointermove', onPointerMove);
    renderer.domElement.removeEventListener('pointerdown', onPointerDown);
    renderer.domElement.removeEventListener('pointerup', onPointerUp);
    renderer.domElement.removeEventListener('wheel', onWheel);
    renderer.domElement.removeEventListener('webglcontextlost', onWebGLUnavailable);
    controls.removeEventListener('start', onControlsStart);
    controls.removeEventListener('change', onControlsChange);
    if (chapterTimerRef.current) clearTimeout(chapterTimerRef.current);
    controls.dispose();
    disposeMapScene(scene, renderer, [rocketGeo, sparkGeo, fireworks?.fwSpriteTex].filter(Boolean));
    if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
  };
};

export { mountMapScene };
