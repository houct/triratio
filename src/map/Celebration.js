import * as THREE from 'three';
import { audio } from '../core/AudioEngine.js';

const createCelebration = (scene) => {
  const fireworkRockets = [];
  const fireworkSparks = [];
  const rocketGeo = new THREE.SphereGeometry(0.11, 8, 8);
  const sparkGeo = new THREE.OctahedronGeometry(0.11, 0);
  const sparkPalette = [0xfde047, 0x38bdf8, 0x34d399, 0xf472b6, 0xfb923c];

  const launchFireworkRocket = (startPos, apexPos) => {
    const mat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const mesh = new THREE.Mesh(rocketGeo, mat);
    mesh.position.copy(startPos);
    mesh.renderOrder = 7;
    scene.add(mesh);
    fireworkRockets.push({
      mesh,
      mat,
      startPos: startPos.clone(),
      apexPos: apexPos.clone(),
      life: 0,
      maxLife: 0.42,
      emberTimer: 0
    });
    audio.sfxFireworkLaunch();
  };

  const spawnFireworkBurst = (originPos) => {
    audio.sfxFireworkBurst();
    for (let i = 0; i < 28; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const speed = 2.8 + Math.random() * 2.5;
      const mat = new THREE.MeshBasicMaterial({
        color: sparkPalette[Math.floor(Math.random() * sparkPalette.length)],
        transparent: true,
        opacity: 1
      });
      const mesh = new THREE.Mesh(sparkGeo, mat);
      mesh.position.copy(originPos);
      mesh.renderOrder = 7;
      scene.add(mesh);
      fireworkSparks.push({
        mesh,
        mat,
        vx: Math.sin(phi) * Math.cos(theta) * speed,
        vy: Math.cos(phi) * speed * 0.85 + 1.4,
        vz: Math.sin(phi) * Math.sin(theta) * speed,
        life: 0,
        maxLife: 1.05 + Math.random() * 0.35
      });
    }
  };

  const updateCelebration = (dt) => {
    for (let i = fireworkRockets.length - 1; i >= 0; i--) {
      const rk = fireworkRockets[i];
      rk.life += dt;
      const p = Math.min(1, rk.life / rk.maxLife);
      const easeOut = 1 - Math.pow(1 - p, 2);
      rk.mesh.position.lerpVectors(rk.startPos, rk.apexPos, easeOut);
      rk.emberTimer += dt;
      if (rk.emberTimer >= 0.032) {
        rk.emberTimer = 0;
        const eMat = new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.85 });
        const eMesh = new THREE.Mesh(sparkGeo, eMat);
        eMesh.position.copy(rk.mesh.position);
        eMesh.scale.setScalar(0.55);
        eMesh.renderOrder = 6;
        scene.add(eMesh);
        fireworkSparks.push({
          mesh: eMesh,
          mat: eMat,
          vx: (Math.random() - 0.5) * 0.4,
          vy: -0.6,
          vz: (Math.random() - 0.5) * 0.4,
          life: 0,
          maxLife: 0.28
        });
      }
      if (p >= 1) {
        const burstPos = rk.apexPos.clone();
        scene.remove(rk.mesh);
        rk.mat.dispose();
        fireworkRockets.splice(i, 1);
        spawnFireworkBurst(burstPos);
      }
    }

    for (let i = fireworkSparks.length - 1; i >= 0; i--) {
      const sp = fireworkSparks[i];
      sp.life += dt;
      if (sp.life >= sp.maxLife) {
        scene.remove(sp.mesh);
        sp.mat.dispose();
        fireworkSparks.splice(i, 1);
        continue;
      }
      sp.vy -= 4.2 * dt;
      sp.mesh.position.x += sp.vx * dt;
      sp.mesh.position.y += sp.vy * dt;
      sp.mesh.position.z += sp.vz * dt;
      sp.mesh.rotation.x += dt * 5;
      sp.mesh.rotation.y += dt * 6;
      const prog = sp.life / sp.maxLife;
      sp.mat.opacity = Math.max(0, 1 - Math.pow(prog, 1.6));
      sp.mesh.scale.setScalar(Math.max(0.05, 1 - prog * 0.65));
    }
  };

  return { rocketGeo, sparkGeo, launchFireworkRocket, updateCelebration };
};

export { createCelebration };
