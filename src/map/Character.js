import * as THREE from 'three';

const createCharacter = (scene) => {
  // 7. 打造《紀念碑谷》星夜領航員小人偶
  const idaGroup = new THREE.Group();
  idaGroup.renderOrder = 5;
  const idaInteractMeshes = [];
  const regIdaPart = (mesh) => {
    mesh.userData = { isIda: true };
    mesh.renderOrder = 5;
    idaInteractMeshes.push(mesh);
    return mesh;
  };

  const hatIvoryMat = new THREE.MeshStandardMaterial({
    color: 0xfefce8, emissive: 0xfef08a, emissiveIntensity: 0.16, roughness: 0.35, flatShading: true
  });
  const cloakIndigoMat = new THREE.MeshStandardMaterial({
    color: 0x312e81, emissive: 0x4338ca, emissiveIntensity: 0.28, roughness: 0.48, flatShading: true
  });
  const innerRobeMat = new THREE.MeshStandardMaterial({
    color: 0xf472b6, emissive: 0xdb2777, emissiveIntensity: 0.22, roughness: 0.45, flatShading: true
  });
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24, emissive: 0xd97706, emissiveIntensity: 0.55, roughness: 0.25, metalness: 0.35, flatShading: true
  });
  const darkLimbMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a, roughness: 0.8, flatShading: true
  });
  const lanternGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 1.35, roughness: 0.2, flatShading: true
  });

  const leftLeg = regIdaPart(new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.26, 6), darkLimbMat));
  leftLeg.position.set(-0.075, 0.13, 0);
  idaGroup.add(leftLeg);

  const rightLeg = regIdaPart(new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.26, 6), darkLimbMat));
  rightLeg.position.set(0.075, 0.13, 0);
  idaGroup.add(rightLeg);

  const innerRobe = regIdaPart(new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.54, 12), innerRobeMat));
  innerRobe.position.set(0, 0.47, 0);
  idaGroup.add(innerRobe);

  const cloakMesh = regIdaPart(new THREE.Mesh(new THREE.ConeGeometry(0.29, 0.60, 12), cloakIndigoMat));
  cloakMesh.position.set(0, 0.53, 0);
  cloakMesh.castShadow = true;
  idaGroup.add(cloakMesh);

  const hemRing = regIdaPart(new THREE.Mesh(new THREE.TorusGeometry(0.285, 0.018, 6, 16), goldTrimMat));
  hemRing.rotation.x = Math.PI / 2;
  hemRing.position.set(0, 0.24, 0);
  idaGroup.add(hemRing);

  const collarRing = regIdaPart(new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.026, 6, 14), goldTrimMat));
  collarRing.rotation.x = Math.PI / 2;
  collarRing.position.set(0, 0.77, 0);
  idaGroup.add(collarRing);

  const headMesh = regIdaPart(new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), hatIvoryMat));
  headMesh.position.set(0, 0.87, 0);
  headMesh.castShadow = true;
  idaGroup.add(headMesh);

  const hatPivot = new THREE.Group();
  hatPivot.position.set(0, 0.95, 0);
  const hatBrim = regIdaPart(new THREE.Mesh(new THREE.TorusGeometry(0.172, 0.018, 6, 14), goldTrimMat));
  hatBrim.rotation.x = Math.PI / 2;
  hatBrim.position.set(0, 0.01, 0);
  hatPivot.add(hatBrim);

  const hatCone = regIdaPart(new THREE.Mesh(new THREE.ConeGeometry(0.175, 0.66, 12), hatIvoryMat));
  hatCone.position.set(0, 0.34, 0);
  hatCone.castShadow = true;
  hatPivot.add(hatCone);
  idaGroup.add(hatPivot);

  const lanternPivot = new THREE.Group();
  lanternPivot.position.set(0.25, 0.56, 0.14);
  const lanternOrb = regIdaPart(new THREE.Mesh(new THREE.OctahedronGeometry(0.088, 0), lanternGlowMat));
  lanternOrb.position.set(0, -0.06, 0);
  lanternPivot.add(lanternOrb);
  const cage = new THREE.Mesh(new THREE.TorusGeometry(.11,.012,5,12),goldTrimMat);
  cage.position.y = -.06;
  lanternPivot.add(cage);
  idaGroup.add(lanternPivot);
  const contact = new THREE.Mesh(new THREE.CircleGeometry(.34,20),
    new THREE.MeshBasicMaterial({color:0x142346,opacity:.28,depthWrite:false,transparent:true}));
  contact.rotation.x = -Math.PI/2;
  contact.position.y = .016;
  contact.scale.y = .78;
  idaGroup.add(contact);

  const idaBaseRingMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false
  });
  const idaBaseRing = new THREE.Mesh(new THREE.RingGeometry(0.24, 0.36, 16), idaBaseRingMat);
  idaBaseRing.rotation.x = -Math.PI / 2;
  idaBaseRing.position.y = 0.03;
  idaBaseRing.renderOrder = 3;
  idaGroup.add(idaBaseRing);

  // 7b. 小人偶「6 種三角比 × 情緒」互動專屬 3D 光影配件（平常隱藏，點擊隨機觸發時浮現）
  const makeEmoteTextSprite = (text, fillColor = '#fef08a', strokeColor = '#1e1b4b') => {
    const cvs = document.createElement('canvas');
    cvs.width = 160;
    cvs.height = 80;
    const ctx = cvs.getContext('2d');
    ctx.clearRect(0, 0, 160, 80);
    ctx.font = '900 44px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 8;
    ctx.strokeStyle = strokeColor;
    ctx.strokeText(text, 80, 42);
    ctx.fillStyle = fillColor;
    ctx.fillText(text, 80, 42);
    const tex = new THREE.CanvasTexture(cvs);
    const spMat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
    const sp = new THREE.Sprite(spMat);
    sp.scale.set(0.56, 0.28, 1);
    sp.renderOrder = 7;
    return sp;
  };

  // 1) 暈眩・多圈同界角螺旋＋雙金星
  const dizzyGroup = new THREE.Group();
  dizzyGroup.position.set(0, 1.72, 0);
  const dizzyPts = [];
  for (let i = 0; i <= 44; i++) {
    const a = (i / 44) * Math.PI * 4;
    const rad = 0.05 + (i / 44) * 0.26;
    dizzyPts.push(new THREE.Vector3(Math.cos(a) * rad, (i / 44) * 0.06, Math.sin(a) * rad));
  }
  const dizzySpiral = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(dizzyPts),
    new THREE.LineBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.95 })
  );
  dizzyGroup.add(dizzySpiral);
  const dizzyStarGeo = new THREE.OctahedronGeometry(0.055, 0);
  const dizzyStarMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const dizzyStar1 = new THREE.Mesh(dizzyStarGeo, dizzyStarMat);
  dizzyStar1.position.set(0.30, 0.06, 0);
  const dizzyStar2 = new THREE.Mesh(dizzyStarGeo, dizzyStarMat);
  dizzyStar2.position.set(-0.24, 0.04, 0.14);
  dizzyGroup.add(dizzyStar1, dizzyStar2);
  dizzyGroup.visible = false;
  idaGroup.add(dizzyGroup);

  // 2) 靈光一閃・立體金色直角三角形（含直角記號）
  const eurekaGroup = new THREE.Group();
  eurekaGroup.position.set(0, 1.76, 0);
  const triShape = new THREE.Shape();
  triShape.moveTo(-0.18, -0.13);
  triShape.lineTo(0.18, -0.13);
  triShape.lineTo(-0.18, 0.15);
  triShape.closePath();
  const eurekaFill = new THREE.Mesh(
    new THREE.ShapeGeometry(triShape),
    new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false })
  );
  const eurekaEdge = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-0.18, -0.13, 0.005),
      new THREE.Vector3(0.18, -0.13, 0.005),
      new THREE.Vector3(-0.18, 0.15, 0.005)
    ]),
    new THREE.LineBasicMaterial({ color: 0xfef9c3 })
  );
  const eurekaSq = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-0.11, -0.13, 0.008),
      new THREE.Vector3(-0.11, -0.06, 0.008),
      new THREE.Vector3(-0.18, -0.06, 0.008)
    ]),
    new THREE.LineBasicMaterial({ color: 0xffffff })
  );
  eurekaGroup.add(eurekaFill, eurekaEdge, eurekaSq);
  eurekaGroup.visible = false;
  idaGroup.add(eurekaGroup);

  // 3) 好奇歪頭・量角器弧線 ＋ θ? 符號
  const curiousGroup = new THREE.Group();
  curiousGroup.position.set(0.32, 1.48, 0.10);
  const protArc = new THREE.Mesh(
    new THREE.RingGeometry(0.13, 0.21, 16, 1, 0, Math.PI),
    new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.78, side: THREE.DoubleSide, depthWrite: false })
  );
  const protBase = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-0.21, 0, 0), new THREE.Vector3(0.21, 0, 0)]),
    new THREE.LineBasicMaterial({ color: 0xfef08a })
  );
  const curiousSprite = makeEmoteTextSprite('θ?', '#fde047', '#312e81');
  curiousSprite.position.set(0.02, 0.18, 0.05);
  curiousGroup.add(protArc, protBase, curiousSprite);
  curiousGroup.visible = false;
  idaGroup.add(curiousGroup);

  // 4) 開心踏舞・身前發光青藍正弦光波（9 顆光球）
  const sineGroup = new THREE.Group();
  const sineOrbs = [];
  const sineOrbGeo = new THREE.SphereGeometry(0.036, 8, 8);
  const sineOrbMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.92 });
  for (let i = 0; i < 9; i++) {
    const sOrb = new THREE.Mesh(sineOrbGeo, sineOrbMat);
    sOrb.position.set(-0.36 + i * 0.09, 0.68, 0.38);
    sineGroup.add(sOrb);
    sineOrbs.push(sOrb);
  }
  sineGroup.visible = false;
  idaGroup.add(sineGroup);

  // 5) 受驚 90° 飛帽・90°! 驚嘆光標
  const shockGroup = new THREE.Group();
  const shockSprite = makeEmoteTextSprite('90°!', '#fb7185', '#1e1b4b');
  shockSprite.position.set(0.34, 1.62, 0.10);
  shockGroup.add(shockSprite);
  shockGroup.visible = false;
  idaGroup.add(shockGroup);

  // 6) 舉燈打氣・腳底四象限座標十字星芒
  const quadrantGroup = new THREE.Group();
  quadrantGroup.position.set(0, 0.04, 0);
  const qAxisMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85, depthWrite: false });
  const qAxisX = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.015, 0.032), qAxisMat);
  const qAxisZ = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.015, 1.16), qAxisMat);
  quadrantGroup.add(qAxisX, qAxisZ);
  const qDotGeo = new THREE.OctahedronGeometry(0.05, 0);
  const qDotMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
  [[0.34, 0.34], [-0.34, 0.34], [-0.34, -0.34], [0.34, -0.34]].forEach(([qx, qz]) => {
    const qDot = new THREE.Mesh(qDotGeo, qDotMat);
    qDot.position.set(qx, 0.06, qz);
    quadrantGroup.add(qDot);
  });
  quadrantGroup.visible = false;
  idaGroup.add(quadrantGroup);

  // 7) 隱藏五連戳過載彩蛋・5 枚三角比數學梗噴發符號
  const overloadGroup = new THREE.Group();
  const overloadSymbols = [
    { text: '∞!', color: '#fde047', ang: 0, rad: 0.56, yBase: 1.56 },
    { text: 'tan90°', color: '#fb7185', ang: Math.PI * 0.4, rad: 0.62, yBase: 1.66 },
    { text: '360°×n', color: '#38bdf8', ang: Math.PI * 0.8, rad: 0.60, yBase: 1.50 },
    { text: 'π', color: '#c084fc', ang: Math.PI * 1.25, rad: 0.52, yBase: 1.72 },
    { text: '?°', color: '#34d399', ang: Math.PI * 1.65, rad: 0.55, yBase: 1.58 }
  ].map((cfg) => {
    const sp = makeEmoteTextSprite(cfg.text, cfg.color, '#1e1b4b');
    sp.scale.set(cfg.text.length > 3 ? 0.72 : 0.52, 0.28, 1);
    overloadGroup.add(sp);
    return { sprite: sp, ...cfg };
  });
  overloadGroup.visible = false;
  idaGroup.add(overloadGroup);

  const IDA_EMOTE_DUR = {
    coterminalDizzy: 1.65,
    eurekaTriangle: 1.45,
    curiousAngle: 1.55,
    sineWaveDance: 1.65,
    hatPop: 1.30,
    quadrantCheer: 1.50
  };
  const IDA_EMOTE_KEYS = Object.keys(IDA_EMOTE_DUR);
  let lastIdaEmote = null;
  let idaEmoteBag = [];
  const drawNextIdaEmote = () => {
    if (idaEmoteBag.length === 0) {
      const nextBag = [...IDA_EMOTE_KEYS];
      for (let i = nextBag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [nextBag[i], nextBag[j]] = [nextBag[j], nextBag[i]];
      }
      if (lastIdaEmote && nextBag.length > 1 && nextBag[nextBag.length - 1] === lastIdaEmote) {
        const swapIdx = Math.floor(Math.random() * (nextBag.length - 1));
        [nextBag[nextBag.length - 1], nextBag[swapIdx]] = [nextBag[swapIdx], nextBag[nextBag.length - 1]];
      }
      idaEmoteBag = nextBag;
    }
    const picked = idaEmoteBag.pop() || IDA_EMOTE_KEYS[0];
    lastIdaEmote = picked;
    return picked;
  };

  const hideAllEmoteProps = () => {
    dizzyGroup.visible = false;
    eurekaGroup.visible = false;
    curiousGroup.visible = false;
    sineGroup.visible = false;
    shockGroup.visible = false;
    quadrantGroup.visible = false;
    overloadGroup.visible = false;
  };

  scene.add(idaGroup);

  return {
    idaGroup, idaInteractMeshes, lanternGlowMat, leftLeg,
    rightLeg, hatPivot, lanternPivot, idaBaseRingMat,
    idaBaseRing, dizzyGroup, eurekaGroup, curiousGroup,
    sineGroup, sineOrbs, shockGroup, quadrantGroup,
    overloadGroup, overloadSymbols, IDA_EMOTE_DUR, drawNextIdaEmote,
    hideAllEmoteProps
  };
};

export { createCharacter };
