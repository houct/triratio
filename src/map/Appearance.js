const createAppearance = ({ nodeObjects, gateObjects, stairEdgeMaterials }) => {
  const nodes = Object.values(nodeObjects);
  const gates = Object.values(gateObjects);
  // 每次 React 更新才檢查關卡進度，不在每幀重算解鎖條件與所有材質。
  let appearance = null;
  const syncMapAppearance = (cb) => {
    if (cb === appearance) return;
    const prev = appearance;
    appearance = cb;
    if (prev && prev.userProgress === cb.userProgress && prev.getLevelLockStatus === cb.getLevelLockStatus &&
        prev.debugShowLockedColors === cb.debugShowLockedColors) return;
    gates.forEach(gEntry => {
      const isOpen = cb.gameMode === 'free' || cb.adventureTotalStars >= gEntry.cfg.reqStars;
      gEntry.archMat.color.setHex(isOpen ? 0x10b981 : 0xf43f5e);
      gEntry.archMat.emissive.setHex(isOpen ? 0x10b981 : 0xf43f5e);
      if (gEntry.auraMat) gEntry.auraMat.color.setHex(isOpen ? 0x6ee7b7 : 0xfda4af);
    });
    stairEdgeMaterials.forEach(seg => {
      const lit = cb.getLevelLockStatus(seg.toId).unlocked || cb.debugShowLockedColors;
      if (lit) {
        seg.topMat.color.setHex(0xf5deaf);
        seg.topMat.emissive.setHex(0xffc15c);
        seg.topMat.emissiveIntensity = 0.18;
        seg.riserMat.color.setHex(0x695877);
      } else {
        seg.topMat.color.setHex(0x334155);
        seg.topMat.emissive.setHex(0x000000);
        seg.topMat.emissiveIntensity = 0;
        seg.riserMat.color.setHex(0x1e293b);
      }
    });

    nodes.forEach(entry => {
      if (entry.node.kind === 'level') {
        const unlocked = cb.getLevelLockStatus(entry.node.id).unlocked;
        const earned = cb.gameMode === 'adventure'
          ? ((cb.userProgress.stars && cb.userProgress.stars[entry.node.id]) || 0)
          : ((cb.userProgress.freeStars && cb.userProgress.freeStars[entry.node.id]) || 0);

        if (entry.starLamps && entry.starLamps.length > 0) {
          entry.starLamps.forEach((lamp, sIdx) => {
            if (earned >= sIdx + 1) {
              lamp.mat.color.setHex(0xfde047);
              lamp.mat.emissive.setHex(0xf59e0b);
              lamp.mat.emissiveIntensity = 1.15;
            } else if (unlocked) {
              lamp.mat.color.setHex(0x475569);
              lamp.mat.emissive.setHex(0x1e293b);
              lamp.mat.emissiveIntensity = 0.25;
            } else {
              lamp.mat.color.setHex(0x1e293b);
              lamp.mat.emissive.setHex(0x000000);
              lamp.mat.emissiveIntensity = 0;
            }
          });
        }

        const showFullColor = unlocked || cb.debugShowLockedColors;
        if (showFullColor) {
          entry.bodyMat.color.setHex(entry.node.baseColor);
          entry.trimMat.color.setHex(earned >= 3 ? 0xffd882 : entry.node.trimColor);
          entry.mineral.emissive.setHex(earned ? entry.node.trimColor : 0);
          entry.mineral.emissiveIntensity = earned >= 3 ? .46 : .17;
          entry.trimMat.emissive.setHex(0x000000);
          entry.trimMat.emissiveIntensity = 0;
          entry.topMesh.material.color.setHex(entry.node.color);
          if (entry.plaqueMat) entry.plaqueMat.opacity = 1.0;
          entry.propMats.forEach(m => {
            if (m.userData.isGlow) {
              if (m.color) m.color.setHex(m.userData.origColor);
              if (m.emissive) {
                m.emissive.setHex(m.userData.origEmissive);
                m.emissiveIntensity = m.userData.origIntensity;
              }
            } else if (m.color && m.userData.origColor !== undefined) {
              m.color.setHex(m.userData.origColor);
            }
          });
        } else {
          entry.bodyMat.color.setHex(0x283653);
          entry.mineral.emissive.setHex(0);
          entry.trimMat.color.setHex(0x627698);
          entry.trimMat.emissive.setHex(0x000000);
          entry.trimMat.emissiveIntensity = 0;
          entry.topMesh.material.color.setHex(0x445272);
          if (entry.plaqueMat) entry.plaqueMat.opacity = 0.79;
          entry.propMats.forEach(m => {
            if (m.userData.keepColor) return;
            if (m.userData.isGlow) {
              if (m.color) m.color.setHex(0x475569);
              if (m.emissive) {
                m.emissive.setHex(0x000000);
                m.emissiveIntensity = 0;
              }
            } else if (m.color) {
              m.color.setHex(0x64748b);
            }
          });
        }
      }
    });
  };

  return { nodes, gates, syncMapAppearance };
};

export { createAppearance };
