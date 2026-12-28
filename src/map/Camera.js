import * as THREE from 'three';
import { SEA_CAMERA_CENTERS_3D } from '../data/mapLayout.js';

const createCameraViews = ({ defaultTarget, getPortraitZoomFactor }) => {
  const computeAxisOverviewPos = () => {
    const dist = 62.6;
    const pitchRad = (10.2 * Math.PI) / 180;
    const yawOffset = (-6.7 * Math.PI) / 180;
    const horiz = dist * Math.cos(pitchRad);
    return new THREE.Vector3(
      defaultTarget.x + horiz * Math.sin(yawOffset),
      defaultTarget.y + dist * Math.sin(pitchRad),
      defaultTarget.z + horiz * Math.cos(yawOffset)
    );
  };

  const SEA_CAMERA_PRESETS_3D = {
    1: { target: new THREE.Vector3(-0.4, 2, 15.59), pos: new THREE.Vector3(-12.73, 5.43, 49.69) },
    2: { target: new THREE.Vector3(0.6, 6.6, -3.78), pos: new THREE.Vector3(-15.16, 10.02, 28.85) },
    3: { target: new THREE.Vector3(0.6, 11.4, -25.18), pos: new THREE.Vector3(-14.13, 14.82, 7.92) }
  };

  const computeSeaView = (seaId) => {
    const preset = SEA_CAMERA_PRESETS_3D[seaId];
    if (preset) {
      return {
        target: preset.target.clone(),
        pos: preset.pos.clone()
      };
    }
    const seaCenter = SEA_CAMERA_CENTERS_3D[seaId] || SEA_CAMERA_CENTERS_3D[1];
    const zFactor = getPortraitZoomFactor();
    return {
      target: new THREE.Vector3(seaCenter.x, seaCenter.y + 0.2, seaCenter.z),
      pos: new THREE.Vector3(
        seaCenter.x + 1.6 * zFactor,
        seaCenter.y + 12.8 * zFactor,
        seaCenter.z + 23.5 * zFactor
      )
    };
  };

  return { computeAxisOverviewPos, computeSeaView };
};

export { createCameraViews };
