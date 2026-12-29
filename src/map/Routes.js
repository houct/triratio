import * as THREE from 'three';
import { HEX_NODES_3D, STAR_GATES_3D } from '../data/mapLayout.js';
import { mergeStaticParts } from './resources.js';

const createRoutes = ({ nodeObjects, scene, createEngravedTexture }) => {
  const levelNodes = HEX_NODES_3D.filter(n => n.kind === 'level');
  const routeCurves = [];
  const levelEdgeCurves = {};
  const gateObjects = {};
  const stairEdgeMaterials = [];

  const gateBridgeMat = new THREE.MeshStandardMaterial({
    color: 0x97c7eb, emissive: 0x528fc6, emissiveIntensity: 0.43, transparent: true, opacity: 0.49, depthWrite: false, roughness: 0.2, flatShading: true
  });

  for (let i = 0; i < levelNodes.length - 1; i++) {
    const nA = levelNodes[i];
    const nB = levelNodes[i + 1];
    const a = nodeObjects[nA.id];
    const b = nodeObjects[nB.id];
    if (!a || !b) continue;

    const p1 = new THREE.Vector3(nA.x, nA.y + a.surfaceY + 0.02, nA.z);
    const p2 = nB.id === 19
      ? new THREE.Vector3(nB.x + 1.14, nB.y + b.surfaceY + 0.18, nB.z + 2.27)
      : new THREE.Vector3(nB.x, nB.y + b.surfaceY + 0.02, nB.z);
    const isGateBridge = STAR_GATES_3D.some(g => g.fromId === nA.id && g.toId === nB.id);
    const mid = p1.clone().lerp(p2, 0.5);
    mid.y += isGateBridge ? (nB.id === 19 ? 2.25 : 1.05) : 0.14;
    const curve = new THREE.QuadraticBezierCurve3(p1, mid, p2);
    routeCurves.push(curve);
    levelEdgeCurves[`${nA.id}_${nB.id}`] = { curve, isGate: isGateBridge };

    if (isGateBridge) {
      const tubeGeo = new THREE.TubeGeometry(curve, 24, 0.075, 6, false);
      scene.add(new THREE.Mesh(tubeGeo, gateBridgeMat));

      const gateCfg = STAR_GATES_3D.find(g => g.fromId === nA.id && g.toId === nB.id);
      if (gateCfg) {
        const gatePos = curve.getPoint(0.5);
        const tangent = curve.getTangent(0.5).normalize();
        const gateGroup = new THREE.Group();
        gateGroup.position.copy(gatePos);
        gateGroup.lookAt(gatePos.clone().add(tangent));

        const postMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xe2e8f0, emissiveIntensity: 0.2, roughness: 0.4, flatShading: true });
        [-0.96, 0.96].forEach(px => {
          const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.85, 0.24), postMat);
          pillar.position.set(px, 0.15, 0);
          gateGroup.add(pillar);
        });

        const archMat = new THREE.MeshStandardMaterial({
          color: 0xf43f5e, emissive: 0xf43f5e, emissiveIntensity: 0.95, roughness: 0.25, flatShading: true
        });
        const archMesh = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.10, 6, 16), archMat);
        archMesh.position.y = 0.35;
        gateGroup.add(archMesh);

        const gateAuraMat = new THREE.MeshBasicMaterial({
          color: 0xfda4af, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false
        });
        const gateAura = new THREE.Mesh(new THREE.CircleGeometry(0.84, 16), gateAuraMat);
        gateAura.position.y = 0.35;
        gateAura.renderOrder = 2;
        gateGroup.add(gateAura);

        const gateTex = createEngravedTexture(`${gateCfg.reqStars}★`, '#fef08a');
        const gateSignMat = new THREE.SpriteMaterial({
          map: gateTex, transparent: true, depthWrite: false
        });
        const gateSign = new THREE.Sprite(gateSignMat);
        gateSign.scale.set(1.45, 0.72, 1);
        // 保留星數門檻的前景位置，避開遠景的關號。
        gateSign.renderOrder = 3;
        gateSign.position.set(0, 2.45, 0);
        gateGroup.add(gateSign);

        scene.add(gateGroup);
        gateObjects[gateCfg.id] = {
          cfg: gateCfg,
          gateSign,
          group: gateGroup,
          archMesh,
          archMat,
          auraMat: gateAuraMat,
          pulseTimer: 0
        };
      }
    } else {
      const dx = nB.x - nA.x;
      const dz = nB.z - nA.z;
      const horizDist = Math.hypot(dx, dz);
      const ux = dx / horizDist;
      const uz = dz / horizDist;
      const startDist = a.rad * 1.05;
      const endDist = horizDist - b.rad * 1.05;
      const span = Math.max(0.6, endDist - startDist);
      const numSteps = 6;
      const stepPitch = span / numSteps;
      const treadDepth = stepPitch * 0.72;
      const yaw = Math.atan2(dx, dz);
      const yStart = nA.y + a.surfaceY;
      const yEnd = nB.y + b.surfaceY;

      const edgeStepTopMat = new THREE.MeshStandardMaterial({
        color: 0x334155, emissive: 0x000000, emissiveIntensity: 0, roughness: 0.4, flatShading: true
      });
      const edgeStepRiserMat = new THREE.MeshStandardMaterial({
        color: 0x1e293b, roughness: 0.75, flatShading: true
      });
      stairEdgeMaterials.push({ toId: nB.id, topMat: edgeStepTopMat, riserMat: edgeStepRiserMat });

      const stepPoints = [];
      const stairs = new THREE.Group();
      const riserGeo = new THREE.BoxGeometry(0.76, 0.16, treadDepth * 0.92);
      const treadGeo = new THREE.BoxGeometry(0.82, 0.08, treadDepth);
      for (let s = 0; s < numSteps; s++) {
        const frac = (s + 0.5) / numSteps;
        const dAlong = startDist + span * frac;
        const sx = nA.x + ux * dAlong;
        const sz = nA.z + uz * dAlong;
        const sy = yStart + (yEnd - yStart) * frac;

        const riserMesh = new THREE.Mesh(riserGeo, edgeStepRiserMat);
        riserMesh.position.set(sx, sy - 0.10, sz);
        riserMesh.rotation.y = yaw;
        riserMesh.castShadow = true;
        riserMesh.receiveShadow = true;

        const treadMesh = new THREE.Mesh(treadGeo, edgeStepTopMat);
        treadMesh.position.set(sx, sy - 0.02, sz);
        treadMesh.rotation.y = yaw;
        treadMesh.castShadow = true;
        treadMesh.receiveShadow = true;
        stairs.add(riserMesh, treadMesh);
        stepPoints.push(new THREE.Vector3(sx, sy + 0.02, sz));
      }
      mergeStaticParts(stairs);
      scene.add(stairs);
      levelEdgeCurves[`${nA.id}_${nB.id}`].stepPoints = stepPoints;
    }
  }

  const flowOrbs = [];
  const orbGeo = new THREE.OctahedronGeometry(0.11, 0);
  const orbMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  for (let k = 0; k < 6; k++) {
    const orb = new THREE.Mesh(orbGeo, orbMat);
    scene.add(orb);
    flowOrbs.push({ mesh: orb, offset: k / 6 });
  }

  return {
    levelNodes, routeCurves, levelEdgeCurves, gateObjects,
    stairEdgeMaterials, flowOrbs
  };
};

export { createRoutes };
