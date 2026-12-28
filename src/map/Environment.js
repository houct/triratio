import * as THREE from 'three';

const createEnvironment = (scene) => {
  const hemiLight = new THREE.HemisphereLight(0xbae6fd, 0x43567c, 0.86);
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight(0xffdea5, 0.96);
  dirLight.position.set(18, 38, 22);
  dirLight.castShadow = true;
  Object.assign(dirLight.shadow.camera, { left:-19, right:19, top:30, bottom:-30, far:115 });
  dirLight.shadow.camera.updateProjectionMatrix();
  dirLight.shadow.normalBias = 0.024;
  dirLight.shadow.bias = -0.00032;
  dirLight.shadow.mapSize.set(1024, 1024);
  scene.add(dirLight);

  const rimLight = new THREE.DirectionalLight(0x829ee8, 0.52);
  rimLight.position.set(-20, 14, -26);
  scene.add(rimLight);

  const starGeo = new THREE.BufferGeometry();
  const starCount = 420;
  const starPositions = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    starPositions[i * 3] = (Math.random() - 0.5) * 140;
    starPositions[i * 3 + 1] = Math.random() * 55 - 10;
    starPositions[i * 3 + 2] = (Math.random() - 0.5) * 140 - 10;
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  const starMat = new THREE.PointsMaterial({ color: 0xfef9c3, size: 0.21, transparent: true, opacity: 0.8 });
  scene.add(new THREE.Points(starGeo, starMat));

  const sparkleGeo = new THREE.BufferGeometry();
  const sparkleCount = 140;
  const sparklePositions = new Float32Array(sparkleCount * 3);
  for (let i = 0; i < sparkleCount; i++) {
    sparklePositions[i * 3] = (Math.random() - 0.5) * 42;
    sparklePositions[i * 3 + 1] = Math.random() * 20 - 1;
    sparklePositions[i * 3 + 2] = (Math.random() - 0.5) * 62 - 6;
  }
  sparkleGeo.setAttribute('position', new THREE.BufferAttribute(sparklePositions, 3));
  const sparkleMat = new THREE.PointsMaterial({ color: 0x7dd3fc, size: 0.22, transparent: true, opacity: 0.65 });
  const sparklePoints = new THREE.Points(sparkleGeo, sparkleMat);
  scene.add(sparklePoints);

  const cloudGroups = [];
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe, transparent: true, opacity: 0.22, roughness: 0.9, flatShading: true
  });
  [
    { x: -11.5, y: 1.8, z: 10.5, s: 1.2 },
    { x: 10.8,  y: 4.6, z: 4.5,  s: 1.35 },
    { x: -12.0, y: 7.4, z: -11.5, s: 1.25 },
    { x: 11.4,  y: 10.6, z: -18.5, s: 1.4 }
  ].forEach((cfg, cIdx) => {
    const cg = new THREE.Group();
    cg.position.set(cfg.x, cfg.y, cfg.z);
    [
      { dx: 0, dy: 0, dz: 0, r: 1.15 },
      { dx: 0.95, dy: -0.15, dz: 0.2, r: 0.85 },
      { dx: -0.9, dy: -0.2, dz: -0.15, r: 0.8 }
    ].forEach(puff => {
      const m = new THREE.Mesh(new THREE.DodecahedronGeometry(puff.r * cfg.s, 0), cloudMat);
      m.position.set(puff.dx * cfg.s, puff.dy * cfg.s, puff.dz * cfg.s);
      m.scale.set(1.3, 0.55, 1.0);
      cg.add(m);
    });
    scene.add(cg);
    cloudGroups.push({ group: cg, baseX: cfg.x, speed: 0.22 + cIdx * 0.04, phase: cIdx * 1.7 });
  });

  const abyssPlane = new THREE.Mesh(
    new THREE.CircleGeometry(75, 32),
    new THREE.MeshBasicMaterial({ color: 0x0c1735, transparent: true, opacity: 0.36 })
  );
  abyssPlane.rotation.x = -Math.PI / 2;
  abyssPlane.position.set(0, -6.5, -8);
  scene.add(abyssPlane);

  return { dirLight, hemiLight, starMat, sparklePoints, cloudGroups };
};

export { createEnvironment };
