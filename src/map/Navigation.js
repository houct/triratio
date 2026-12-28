import * as THREE from 'three';
import { STAR_GATES_3D } from '../data/mapLayout.js';

const createNavigation = ({ nodeObjects, levelNodes, levelEdgeCurves }) => {
  const getPlatformStandPos = (nodeId) => {
    const entry = nodeObjects[nodeId] || nodeObjects[1];
    if (entry.node.id === 19) {
      return new THREE.Vector3(
        entry.node.x + 0.18,
        entry.node.y + entry.surfaceY + 0.02,
        entry.node.z + 2.18
      );
    }
    const rad = entry.node.r || 1.55;
    const sides = entry.node.sides || 6;
    const apothem = rad * Math.cos(Math.PI / sides);
    const standDist = Math.min(apothem * 0.78, Math.max(1.06, apothem * 0.75));
    return new THREE.Vector3(
      entry.node.x + 0.63 * standDist,
      entry.node.y + entry.surfaceY + 0.02,
      entry.node.z + 0.78 * standDist
    );
  };

  const getPlatformCenterPos = (nodeId) => {
    const entry = nodeObjects[nodeId] || nodeObjects[1];
    return new THREE.Vector3(
      entry.node.x,
      entry.node.y + entry.surfaceY + 0.02,
      entry.node.z
    );
  };

  const buildHolyRailNodes = () => {
    const rail = [];
    levelNodes.forEach((ln, idx) => {
      const entry = nodeObjects[ln.id];
      const stand = getPlatformStandPos(ln.id);
      const centerPt = new THREE.Vector3(ln.x, ln.y + entry.surfaceY + 0.02, ln.z);
      rail.push({ pos: stand, levelId: ln.id, isStand: true, isStair: false });
      rail.push({ pos: centerPt, levelId: ln.id, isStand: false, isStair: false });

      if (idx < levelNodes.length - 1) {
        const nxt = levelNodes[idx + 1];
        const edgeInfo = levelEdgeCurves[`${ln.id}_${nxt.id}`];
        if (edgeInfo && !edgeInfo.isGate && edgeInfo.stepPoints) {
          edgeInfo.stepPoints.forEach((sp) => {
            rail.push({ pos: sp.clone(), levelId: ln.id, isStand: false, isStair: true });
          });
        }
      }
    });
    return rail;
  };

  const holyRailNodes = buildHolyRailNodes();

  const findNearestRailIndex = (pos, preferStandLevelId = null) => {
    if (typeof preferStandLevelId === 'number') {
      const standIdx = holyRailNodes.findIndex(r => r.isStand && r.levelId === preferStandLevelId);
      if (standIdx >= 0) return standIdx;
    }
    let bestIdx = 0;
    let minD = Infinity;
    holyRailNodes.forEach((r, idx) => {
      const d = r.pos.distanceTo(pos);
      if (d < minD) {
        minD = d;
        bestIdx = idx;
      }
    });
    return bestIdx;
  };

  const buildRailSegment = (startPos, toId, preferStandLevelId = null, endAtStand = true) => {
    if (typeof toId !== 'number') return [{ pos: getPlatformStandPos(toId), isStair: false }];
    const startIdx = findNearestRailIndex(startPos, preferStandLevelId);
    const centerIdx = holyRailNodes.findIndex(r => !r.isStand && !r.isStair && r.levelId === toId);
    const endIdx = (!endAtStand && centerIdx >= 0)
      ? centerIdx
      : findNearestRailIndex(getPlatformStandPos(toId), toId);

    if (startIdx === endIdx) {
      return [{ pos: holyRailNodes[endIdx].pos.clone(), isStair: Boolean(holyRailNodes[endIdx].isStair) }];
    }

    const rawPts = [];
    const dir = startIdx < endIdx ? 1 : -1;
    for (let i = startIdx + dir; dir > 0 ? i <= endIdx : i >= endIdx; i += dir) {
      const node = holyRailNodes[i];
      if (node.isStand && (!endAtStand || node.levelId !== toId)) continue;
      if (!node.isStand && !node.isStair && endAtStand) continue;
      rawPts.push({ pos: node.pos.clone(), isStair: Boolean(node.isStair), levelId: node.levelId });
    }

    const fallbackPos = endAtStand ? getPlatformStandPos(toId) : getPlatformCenterPos(toId);
    if (rawPts.length === 0) return [{ pos: fallbackPos, isStair: false }];

    // 若平台上（定位點 ↔ 樓梯端點）連線太靠近中央建築，沿平台外緣補一個繞行點
    const pts = [];
    let prevPos = startPos.clone();
    rawPts.forEach((wp) => {
      if (!wp.isStair) {
        const entry = nodeObjects[wp.levelId];
        if (entry && entry.node.id !== 19) {
          const cx = entry.node.x;
          const cz = entry.node.z;
          const rad = entry.node.r || 1.55;
          const apothem = rad * Math.cos(Math.PI / (entry.node.sides || 6));
          const safeR = Math.min(apothem * 0.76, Math.max(0.88, apothem * 0.65));
          const ax = prevPos.x - cx;
          const az = prevPos.z - cz;
          const bx = wp.pos.x - cx;
          const bz = wp.pos.z - cz;
          const dx = bx - ax;
          const dz = bz - az;
          const lenSq = dx * dx + dz * dz;
          if (lenSq > 0.04) {
            const t = Math.max(0, Math.min(1, -(ax * dx + az * dz) / lenSq));
            const closestX = ax + t * dx;
            const closestZ = az + t * dz;
            const closestD = Math.hypot(closestX, closestZ);
            if (closestD < safeR * 0.85) {
              let dirX = closestX;
              let dirZ = closestZ;
              let dirLen = closestD;
              if (dirLen < 0.05) {
                dirX = -dz;
                dirZ = dx;
                dirLen = Math.hypot(dirX, dirZ) || 1;
              }
              const bypassY = (prevPos.y + wp.pos.y) * 0.5;
              pts.push({
                pos: new THREE.Vector3(cx + (dirX / dirLen) * safeR, bypassY, cz + (dirZ / dirLen) * safeR),
                isStair: false
              });
            }
          }
        }
      }
      pts.push({ pos: wp.pos, isStair: wp.isStair });
      prevPos = wp.pos;
    });
    return pts;
  };

  const buildTransitionQueue = (fromId, toId, currentPos, isCurrentlyIdle) => {
    if (typeof fromId === 'number' && typeof toId === 'number' && fromId === toId) {
      return [{
        type: 'walk',
        waypoints: [{ pos: getPlatformStandPos(toId), isStair: false }]
      }];
    }

    if (typeof fromId === 'number' && typeof toId === 'number' && Math.abs(toId - fromId) === 1) {
      const lo = Math.min(fromId, toId);
      const hi = Math.max(fromId, toId);
      const edge = levelEdgeCurves[`${lo}_${hi}`];

      if (edge?.isGate) {
        const gateCfg = STAR_GATES_3D.find(g => g.fromId === lo && g.toId === hi);
        return [{
          type: 'photon',
          curve: edge.curve,
          reverse: toId < fromId,
          gateId: gateCfg ? gateCfg.id : null,
          endStandPos: getPlatformStandPos(toId),
          isExpress: false
        }];
      }

      return [{
        type: 'walk',
        waypoints: buildRailSegment(currentPos, toId, isCurrentlyIdle ? fromId : null, true)
      }];
    }

    return [{
      type: 'teleport',
      targetPos: getPlatformStandPos(toId)
    }];
  };

  return { getPlatformStandPos, holyRailNodes, findNearestRailIndex, buildTransitionQueue };
};

export { createNavigation };
