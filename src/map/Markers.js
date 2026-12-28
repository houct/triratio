import * as THREE from 'three';

const createMarkers = (scene) => {
  const photonGroup = new THREE.Group();
  const photonCoreMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
  const photonCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 1), photonCoreMat);
  photonGroup.add(photonCore);

  const photonHaloMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8, transparent: true, opacity: 0.48, depthWrite: false
  });
  const photonHalo = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 10), photonHaloMat);
  photonGroup.add(photonHalo);

  const photonRingMat = new THREE.MeshBasicMaterial({
    color: 0xfde047, transparent: true, opacity: 0.85, depthWrite: false
  });
  const photonRing = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.032, 6, 18), photonRingMat);
  photonGroup.add(photonRing);

  photonGroup.visible = false;
  photonGroup.renderOrder = 6;
  scene.add(photonGroup);

  const photonTrail = [];
  const trailGeo = new THREE.SphereGeometry(0.14, 8, 8);
  for (let k = 0; k < 6; k++) {
    const tMat = new THREE.MeshBasicMaterial({
      color: k % 2 === 0 ? 0x7dd3fc : 0xfef08a,
      transparent: true,
      opacity: 0,
      depthWrite: false
    });
    const tMesh = new THREE.Mesh(trailGeo, tMat);
    tMesh.visible = false;
    tMesh.renderOrder = 5;
    scene.add(tMesh);
    photonTrail.push({ mesh: tMesh, mat: tMat });
  }
  const hidePhotonVisuals = () => {
    photonGroup.visible = false;
    photonTrail.forEach(tr => { tr.mesh.visible = false; });
  };

  const teleportBeamMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false
  });
  const teleportBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.42, 7.5, 12, 1, true),
    teleportBeamMat
  );
  teleportBeam.visible = false;
  teleportBeam.renderOrder = 4;
  scene.add(teleportBeam);

  const beaconGroup = new THREE.Group();
  const beaconPinMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 0.95, roughness: 0.2, metalness: 0.25, flatShading: true, transparent: true, opacity: 1
  });
  const beaconCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), beaconPinMat);
  beaconCrystal.scale.set(0.82, 1.48, 0.82);
  beaconCrystal.position.y = 0.36;
  beaconGroup.add(beaconCrystal);

  const beaconOrbitMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.92 });
  const beaconOrbitRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.36, 0.024, 6, 24),
    beaconOrbitMat
  );
  beaconOrbitRing.position.y = 0.36;
  beaconOrbitRing.rotation.x = Math.PI / 3;
  beaconOrbitRing.rotation.z = 0.25;
  beaconGroup.add(beaconOrbitRing);

  const beaconPulseMat = new THREE.MeshBasicMaterial({
    color: 0xfde047, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false
  });
  const beaconPulseRing = new THREE.Mesh(new THREE.RingGeometry(0.22, 0.36, 20), beaconPulseMat);
  beaconPulseRing.rotation.x = -Math.PI / 2;
  beaconPulseRing.position.y = 0.04;
  beaconPulseRing.renderOrder = 3;
  beaconGroup.add(beaconPulseRing);

  scene.add(beaconGroup);

  const tapRippleMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false
  });
  const tapRippleRing = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.62, 24), tapRippleMat);
  tapRippleRing.rotation.x = -Math.PI / 2;
  tapRippleRing.visible = false;
  tapRippleRing.renderOrder = 4;
  scene.add(tapRippleRing);

  return {
    photonGroup, photonCore, photonHaloMat, photonRingMat,
    photonRing, photonTrail, hidePhotonVisuals, teleportBeamMat,
    teleportBeam, beaconGroup, beaconPinMat, beaconCrystal,
    beaconOrbitMat, beaconOrbitRing, beaconPulseMat, beaconPulseRing,
    tapRippleMat, tapRippleRing
  };
};

export { createMarkers };
