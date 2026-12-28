import * as THREE from 'three';
import { audio } from '../core/AudioEngine.js';

const createFireworks = ({ scene, castleEntry, lowPower }) => {
  // ===== 終章迪士尼星弧 × 3D 星空煙火粒子引擎（輕量 GPU Points ＋ 城堡外牆動態染色反光） =====
  const fireworkLight = new THREE.PointLight(0xfde047, 0, 52, 1.5);
  scene.add(fireworkLight);
  let fwLightIntensity = 0;
  const activeFireworks = [];

  // 迪士尼金色流星弧線（橫越新天鵝堡最高尖塔上方）
  const disneyArcTrail = [];
  const arcStarGeo = new THREE.OctahedronGeometry(0.18, 0);
  for (let k = 0; k < 14; k++) {
    const am = new THREE.MeshBasicMaterial({ color: k < 3 ? 0xffffff : 0xfde047, transparent: true, opacity: 0, depthWrite: false });
    const amesh = new THREE.Mesh(arcStarGeo, am);
    amesh.visible = false;
    amesh.renderOrder = 8;
    scene.add(amesh);
    disneyArcTrail.push({ mesh: amesh, mat: am });
  }
  let disneyArcCurve = null;
  if (castleEntry) {
    const cx = castleEntry.node.x, cy = castleEntry.node.y, cz = castleEntry.node.z;
    disneyArcCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(cx - 10.5, cy + 5.0, cz - 1.4),
      new THREE.Vector3(cx + 0.2, cy + 13.6, cz - 2.4),
      new THREE.Vector3(cx + 10.2, cy + 6.2, cz - 1.4)
    );
  }

  // 建立平滑發光圓點貼圖供煙火粒子使用
  const fwDotCanvas = document.createElement('canvas');
  fwDotCanvas.width = 32; fwDotCanvas.height = 32;
  const fwCtx = fwDotCanvas.getContext('2d');
  const fwGrad = fwCtx.createRadialGradient(16, 16, 0, 16, 16, 16);
  fwGrad.addColorStop(0, 'rgba(255,255,255,1)');
  fwGrad.addColorStop(0.35, 'rgba(255,255,255,0.85)');
  fwGrad.addColorStop(1, 'rgba(255,255,255,0)');
  fwCtx.fillStyle = fwGrad;
  fwCtx.fillRect(0, 0, 32, 32);
  const fwSpriteTex = new THREE.CanvasTexture(fwDotCanvas);

  const spawnFirework = (originPos, burstPos, primaryHex = 0xfde047, secondaryHex = 0xffffff, scale = 1.0, silentLaunch = false) => {
    const riseCount = 9;
    const risePos = new Float32Array(riseCount * 3);
    for (let i = 0; i < riseCount; i++) {
      risePos[i * 3] = originPos.x; risePos[i * 3 + 1] = originPos.y; risePos[i * 3 + 2] = originPos.z;
    }
    const riseGeo = new THREE.BufferGeometry();
    riseGeo.setAttribute('position', new THREE.BufferAttribute(risePos, 3));
    const riseMat = new THREE.PointsMaterial({
      color: primaryHex, map: fwSpriteTex, size: 0.65 * scale,
      transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false
    });
    const risePts = new THREE.Points(riseGeo, riseMat);
    risePts.renderOrder = 8;
    scene.add(risePts);

    if (!silentLaunch) audio.sfxFireworkLaunch();
    activeFireworks.push({
      stage: 'rising',
      age: 0,
      riseDur: 0.48 + Math.random() * 0.14,
      burstDur: 2.35 + scale * 0.45,
      origin: originPos.clone(),
      burst: burstPos.clone(),
      primaryHex,
      secondaryHex,
      scale,
      risePts, riseGeo, riseMat,
      burstPts: null, burstGeo: null, burstMat: null, velocities: null
    });
  };

  const updateFireworks = (dtStep) => {
    if (fwLightIntensity > 0.01) {
      fwLightIntensity *= Math.pow(0.18, dtStep);
      fireworkLight.intensity = fwLightIntensity;
    } else {
      fireworkLight.intensity = 0;
    }

    for (let i = activeFireworks.length - 1; i >= 0; i--) {
      const fw = activeFireworks[i];
      fw.age += dtStep;
      if (fw.stage === 'rising') {
        const u = Math.min(1, fw.age / fw.riseDur);
        const posAttr = fw.riseGeo.attributes.position;
        for (let k = 0; k < posAttr.count; k++) {
          const ku = Math.max(0, u - k * 0.045);
          const ease = 1 - Math.pow(1 - ku, 2);
          const px = fw.origin.x + (fw.burst.x - fw.origin.x) * ease;
          const py = fw.origin.y + (fw.burst.y - fw.origin.y) * ease + Math.sin(ku * Math.PI) * 0.9;
          const pz = fw.origin.z + (fw.burst.z - fw.origin.z) * ease;
          posAttr.setXYZ(k, px, py, pz);
        }
        posAttr.needsUpdate = true;

        if (u >= 1) {
          scene.remove(fw.risePts);
          fw.riseGeo.dispose(); fw.riseMat.dispose();
          fw.risePts = null;

          // 綻放：78 顆 3D 雙層球面垂柳粒子（外層主色菊花＋內層金色蕊心）
          const count = Math.round((lowPower ? 42 : 68) * fw.scale);
          const positions = new Float32Array(count * 3);
          const colors = new Float32Array(count * 3);
          const velocities = [];
          const c1 = new THREE.Color(fw.primaryHex);
          const c2 = new THREE.Color(fw.secondaryHex);
          for (let p = 0; p < count; p++) {
            const isInner = p < count * 0.34;
            const theta = Math.random() * Math.PI * 2;
            const phi = Math.acos(2 * Math.random() - 1);
            const speed = (isInner ? (2.1 + Math.random() * 1.4) : (4.2 + Math.random() * 2.1)) * fw.scale;
            velocities.push(new THREE.Vector3(
              Math.sin(phi) * Math.cos(theta) * speed,
              Math.cos(phi) * speed,
              Math.sin(phi) * Math.sin(theta) * speed
            ));
            positions[p * 3] = fw.burst.x;
            positions[p * 3 + 1] = fw.burst.y;
            positions[p * 3 + 2] = fw.burst.z;
            const col = isInner ? c2 : c1;
            colors[p * 3] = col.r; colors[p * 3 + 1] = col.g; colors[p * 3 + 2] = col.b;
          }
          const burstGeo = new THREE.BufferGeometry();
          burstGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
          burstGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
          const burstMat = new THREE.PointsMaterial({
            size: 0.72 * fw.scale, map: fwSpriteTex, vertexColors: true,
            transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false
          });
          const burstPts = new THREE.Points(burstGeo, burstMat);
          burstPts.renderOrder = 8;
          scene.add(burstPts);

          fw.stage = 'burst';
          fw.age = 0;
          fw.burstPts = burstPts; fw.burstGeo = burstGeo; fw.burstMat = burstMat;
          fw.velocities = velocities;

          // 動態城堡外牆染色反光 ＋ 遠距悶雷爆裂音效
          fireworkLight.position.copy(fw.burst);
          fireworkLight.color.setHex(fw.primaryHex);
          fwLightIntensity = Math.min(6.2, 3.8 * fw.scale);
          fireworkLight.intensity = fwLightIntensity;
          audio.sfxFireworkBurst(fw.scale);
        }
      } else {
        const u = Math.min(1, fw.age / fw.burstDur);
        const posAttr = fw.burstGeo.attributes.position;
        const drag = Math.pow(0.32, dtStep);
        for (let p = 0; p < posAttr.count; p++) {
          const v = fw.velocities[p];
          v.multiplyScalar(drag);
          v.y -= 1.55 * dtStep; // 優雅垂柳重力
          posAttr.setXYZ(
            p,
            posAttr.getX(p) + v.x * dtStep,
            posAttr.getY(p) + v.y * dtStep,
            posAttr.getZ(p) + v.z * dtStep
          );
        }
        posAttr.needsUpdate = true;
        const strobe = u > 0.55 ? (0.72 + 0.28 * Math.sin(fw.age * 28 + i * 3)) : 1;
        fw.burstMat.opacity = Math.max(0, (1 - Math.pow(u, 1.55)) * strobe);

        if (u >= 1) {
          scene.remove(fw.burstPts);
          fw.burstGeo.dispose(); fw.burstMat.dispose();
          activeFireworks.splice(i, 1);
        }
      }
    }
  };

  const clearFireworks = () => {
    while (activeFireworks.length > 0) {
      const fw = activeFireworks.pop();
      if (fw.risePts) { scene.remove(fw.risePts); fw.riseGeo.dispose(); fw.riseMat.dispose(); }
      if (fw.burstPts) { scene.remove(fw.burstPts); fw.burstGeo.dispose(); fw.burstMat.dispose(); }
    }
    disneyArcTrail.forEach(t => { t.mesh.visible = false; });
    fwLightIntensity = 0;
    fireworkLight.intensity = 0;
  };

  return {
    disneyArcTrail, disneyArcCurve, fwSpriteTex, spawnFirework,
    updateFireworks, clearFireworks
  };
};

export { createFireworks };
