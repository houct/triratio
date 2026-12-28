import * as THREE from 'three';
import { BufferGeometryUtils } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// 同一台座內的靜態零件共用繪製指令，保留各台座的點選範圍與獨立動畫。
const mergeStaticParts = (group, animated) => {
  const batches = new Map();
  for (const mesh of group.children) {
    if (mesh.isGroup) mergeStaticParts(mesh, animated);
    if (!mesh.isMesh || mesh.children.length || !mesh.visible || animated?.has(mesh) ||
        Array.isArray(mesh.material) || mesh.material.transparent) continue;
    const key = [mesh.material.id, mesh.castShadow, mesh.receiveShadow, mesh.renderOrder, !!mesh.geometry.index].join('/');
    if (!batches.has(key)) batches.set(key, []);
    batches.get(key).push(mesh);
  }
  for (const parts of batches.values()) {
    if (parts.length < 2) continue;
    const geometry = BufferGeometryUtils.mergeBufferGeometries(parts.map(mesh => {
      mesh.updateMatrix();
      return mesh.geometry.clone().applyMatrix4(mesh.matrix);
    }));
    if (!geometry) continue;
    const first = parts[0];
    const combined = new THREE.Mesh(geometry, first.material);
    combined.castShadow = first.castShadow;
    combined.receiveShadow = first.receiveShadow;
    combined.renderOrder = first.renderOrder;
    group.remove(...parts);
    group.add(combined);
  }
};

// renderer.dispose() 不會代為釋放場景內共用的幾何、材質與貼圖。
const disposeMapScene = (scene, renderer, extraResources) => {
  const resources = new Set(extraResources);
  scene.traverse(obj => {
    if (obj.geometry) resources.add(obj.geometry);
    if (obj.shadow?.map) resources.add(obj.shadow.map);
    if (!obj.material) return;
    for (const mat of Array.isArray(obj.material) ? obj.material : [obj.material]) {
      if (resources.has(mat)) continue;
      resources.add(mat);
      for (const value of Object.values(mat)) {
        if (value?.isTexture) resources.add(value);
      }
    }
  });
  resources.forEach(resource => resource.dispose());
  renderer.dispose();
  renderer.forceContextLoss();
};

export { disposeMapScene, mergeStaticParts };
