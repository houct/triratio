import * as THREE from 'three';
import { PUZZLE_PIECES_META } from '../data/puzzles.js';

const createStarDisk = ({ nodeObjects, scene }) => {
  // 6b. 雲端聖堡（id: 19）底柱「圓內接正六邊形 × 6 塊凹凸卡榫正三角形拼圖」＋ PBR 真實凹凸陰刻 ＋ 聖域之橋
  // 解法 2：古典神殿「淺半圓暗榫」邊（深度僅 0.062，嚴格對稱互鎖、完全不侵佔內部正三角形框與聖徽空間）
  const traceJigsawEdge = (shape, ax, ay, bx, by, tabSign) => {
    const dx = bx - ax, dy = by - ay;
    const len = Math.hypot(dx, dy);
    const ux = dx / len, uy = dy / len;
    const nx = -uy * tabSign, ny = ux * tabSign;
    const P = (t, n) => [ax + ux * (len * t) + nx * (len * n), ay + uy * (len * t) + ny * (len * n)];
    const [p1x, p1y] = P(0.41, 0.0);
    const [c1x, c1y] = P(0.43, 0.062);
    const [c2x, c2y] = P(0.57, 0.062);
    const [p2x, p2y] = P(0.59, 0.0);
    shape.lineTo(p1x, p1y);
    shape.bezierCurveTo(c1x, c1y, c2x, c2y, p2x, p2y);
    shape.lineTo(bx, by);
  };

  // 單片標準朝上正三角形拼圖（圓心在 (0,0)，外底邊筆直於上方；右斜邊向外凸、左斜邊向內凹，6 片每 60° 旋轉嚴絲合縫密接為圓內接正六邊形）
  const createJigsawTriangleGeo = (R = 1.60, depth = 0.10, bevel = 0.014) => {
    const rx = R * Math.sin(Math.PI / 6);
    const ry = R * Math.cos(Math.PI / 6);
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    traceJigsawEdge(shape, 0, 0, rx, ry, -1);   // 右斜邊：向外凸出卡榫（Tab）
    shape.lineTo(-rx, ry);                      // 外邊：圓內接正六邊形直邊
    traceJigsawEdge(shape, -rx, ry, 0, 0, +1);  // 左斜邊：向內凹入卡槽（Blank）
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelThickness: bevel * 1.4,
      bevelSize: bevel,
      bevelSegments: 2,
      curveSegments: 16
    });
    geo.translate(0, 0, -depth / 2);

    // 原地正規化正面 UV（x ∈ [-1.05, 1.05] → u ∈ [0,1]，y ∈ [-0.08, 1.52] → v ∈ [0,1]）
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      uv.setXY(i, (x + 1.05) / 2.10, (y + 0.08) / 1.60);
    }
    uv.needsUpdate = true;
    return geo;
  };

  // PBR 三紋理程序化生成器（Color 古銅寶石金屬拉絲 ＋ Bump 真實凹凸陰刻 ＋ Emissive 溝芯流金微光）
  const createPuzzlePBRMaps = (pieceId, meta) => {
    const W = 512, H = 512;
    const toX = (x) => ((x + 1.05) / 2.10) * W;
    const toY = (y) => (1 - (y + 0.08) / 1.60) * H;
    const cx = toX(0);
    const cy = toY(0.88); // 正三角形重心（內切圓中心）

    // 繪製精細天文製圖級圖騰路徑（共用同一套向量，同步輸出到 Color / Bump 貼圖）
    const drawMotif = (ctx, style) => {
      const { mainW, subW, mainCol, subCol, dotCol, fillCol } = style;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // 內縮正三角形細金框（精準落在淺暗榫內側，完整零裁切）
      const pO = [toX(0), toY(0.24)];
      const pR = [toX(0.60), toY(1.28)];
      const pL = [toX(-0.60), toY(1.28)];
      ctx.beginPath();
      ctx.moveTo(pO[0], pO[1]);
      ctx.lineTo(pR[0], pR[1]);
      ctx.lineTo(pL[0], pL[1]);
      ctx.closePath();
      ctx.strokeStyle = subCol;
      ctx.lineWidth = subW;
      ctx.stroke();

      // 外緣細天文刻度（沿正六邊形直邊）
      for (let k = -3; k <= 3; k++) {
        const tx = toX(k * 0.16);
        ctx.beginPath();
        ctx.moveTo(tx, toY(1.28));
        ctx.lineTo(tx, toY(k === 0 ? 1.20 : 1.24));
        ctx.strokeStyle = k === 0 ? mainCol : subCol;
        ctx.lineWidth = k === 0 ? mainW * 0.85 : subW;
        ctx.stroke();
      }

      // 中央聖徽維持 100% 原尺寸正置於正三角形重心
      ctx.strokeStyle = mainCol;
      ctx.fillStyle = fillCol || 'transparent';

      if (pieceId === 1) {
        // #1 石碑殘片（Lv.1~3）：神之眼 × 黃金直角三角形
        ctx.beginPath();
        ctx.moveTo(cx - 56, cy + 44);
        ctx.lineTo(cx + 58, cy + 44);
        ctx.lineTo(cx + 58, cy - 52);
        ctx.closePath();
        if (fillCol) ctx.fill();
        ctx.lineWidth = mainW;
        ctx.stroke();
        // 直角記號
        ctx.beginPath();
        ctx.moveTo(cx + 38, cy + 44);
        ctx.lineTo(cx + 38, cy + 24);
        ctx.lineTo(cx + 58, cy + 24);
        ctx.lineWidth = subW * 1.2;
        ctx.stroke();
        // 斜邊上方「神之眼」弧紋
        ctx.beginPath();
        ctx.moveTo(cx - 48, cy - 16);
        ctx.quadraticCurveTo(cx - 6, cy - 58, cx + 32, cy - 24);
        ctx.quadraticCurveTo(cx - 8, cy + 6, cx - 48, cy - 16);
        ctx.lineWidth = mainW * 0.85;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx - 8, cy - 21, 9, 0, Math.PI * 2);
        ctx.fillStyle = dotCol;
        ctx.fill();
        // 三邊比值星點
        [[cx + 2, cy + 58], [cx + 72, cy - 4], [cx - 10, cy + 2]].forEach(([px, py]) => {
          ctx.beginPath(); ctx.arc(px, py, 3.8, 0, Math.PI * 2); ctx.fill();
        });
      } else if (pieceId === 2) {
        // #2 日影銘片（Lv.4~6）：太陽金字塔 × 雙三角交錯 × 三環關係
        ctx.beginPath();
        ctx.arc(cx, cy - 42, 13, 0, Math.PI * 2);
        ctx.lineWidth = mainW * 0.85;
        ctx.stroke();
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * 20, cy - 42 + Math.sin(a) * 20);
          ctx.lineTo(cx + Math.cos(a) * 32, cy - 42 + Math.sin(a) * 32);
          ctx.lineWidth = subW;
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.moveTo(cx, cy - 24);
        ctx.lineTo(cx - 56, cy + 44);
        ctx.lineTo(cx + 56, cy + 44);
        ctx.closePath();
        if (fillCol) ctx.fill();
        ctx.lineWidth = mainW;
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx, cy - 24); ctx.lineTo(cx, cy + 44);
        ctx.strokeStyle = subCol; ctx.lineWidth = subW; ctx.stroke();
        ctx.strokeStyle = mainCol;
        [-22, 0, 22].forEach((dx) => {
          ctx.beginPath(); ctx.arc(cx + dx, cy + 60, 10.5, 0, Math.PI * 2);
          ctx.lineWidth = subW * 1.15; ctx.stroke();
        });
      } else if (pieceId === 3) {
        // #3 星軌殘片（Lv.7~9）：多圈同界阿基米德螺旋 × 十字坐標網格
        ctx.strokeStyle = subCol;
        ctx.lineWidth = subW;
        ctx.beginPath();
        ctx.moveTo(cx - 66, cy); ctx.lineTo(cx + 66, cy);
        ctx.moveTo(cx, cy - 58); ctx.lineTo(cx, cy + 58);
        ctx.stroke();
        ctx.beginPath();
        for (let i = 0; i <= 72; i++) {
          const t = i / 72;
          const ang = t * Math.PI * 4.4;
          const rad = 6 + t * 48;
          const px = cx + Math.cos(ang) * rad;
          const py = cy - Math.sin(ang) * rad;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.strokeStyle = mainCol;
        ctx.lineWidth = mainW;
        ctx.stroke();
        ctx.fillStyle = dotCol;
        [[cx + 58, cy], [cx - 58, cy], [cx, cy - 52], [cx, cy + 52]].forEach(([px, py]) => {
          ctx.beginPath(); ctx.arc(px, py, 4.2, 0, Math.PI * 2); ctx.fill();
        });
      } else if (pieceId === 4) {
        // #4 弓弦銘片（Lv.10~12）：古印度弓弦 jyā × 四象對稱羅盤
        ctx.beginPath();
        ctx.arc(cx, cy, 52, 0, Math.PI * 2);
        ctx.strokeStyle = subCol; ctx.lineWidth = subW * 1.1; ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx - 64, cy); ctx.lineTo(cx + 64, cy);
        ctx.moveTo(cx, cy - 60); ctx.lineTo(cx, cy + 60);
        ctx.lineWidth = subW; ctx.stroke();
        ctx.strokeStyle = mainCol; ctx.lineWidth = mainW;
        ctx.beginPath(); ctx.arc(cx, cy, 52, -Math.PI * 0.42, Math.PI * 0.42); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx + 35, cy - 38); ctx.lineTo(cx + 35, cy + 38); ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx, cy); ctx.lineTo(cx + 35, cy - 38);
        ctx.moveTo(cx, cy); ctx.lineTo(cx - 35, cy - 38);
        ctx.lineWidth = mainW * 0.78; ctx.stroke();
        ctx.fillStyle = dotCol;
        [[cx + 35, cy - 38], [cx - 35, cy - 38]].forEach(([px, py]) => {
          ctx.beginPath(); ctx.arc(px, py, 5, 0, Math.PI * 2); ctx.fill();
        });
      } else if (pieceId === 5) {
        // #5 極光殘片（Lv.13~15）：同心極坐標雷達 × 夾角光扇面積
        [20, 38, 56].forEach((r) => {
          ctx.beginPath();
          ctx.arc(cx, cy + 32, r, -Math.PI * 0.88, -Math.PI * 0.12);
          ctx.strokeStyle = subCol; ctx.lineWidth = subW; ctx.stroke();
        });
        ctx.beginPath();
        ctx.moveTo(cx, cy + 32);
        ctx.lineTo(cx - 46, cy - 22);
        ctx.lineTo(cx + 50, cy - 14);
        ctx.closePath();
        if (fillCol) ctx.fill();
        ctx.strokeStyle = mainCol; ctx.lineWidth = mainW; ctx.stroke();
        ctx.fillStyle = dotCol;
        const sx = cx + 50, sy = cy - 14;
        ctx.beginPath();
        ctx.moveTo(sx, sy - 13); ctx.lineTo(sx + 4, sy - 4); ctx.lineTo(sx + 13, sy);
        ctx.lineTo(sx + 4, sy + 4); ctx.lineTo(sx, sy + 13); ctx.lineTo(sx - 4, sy + 4);
        ctx.lineTo(sx - 13, sy); ctx.lineTo(sx - 4, sy - 4); ctx.closePath();
        ctx.fill();
      } else {
        // #6 測海終片（Lv.16~18）：外接星圓 2R × 內接三角形 × 燈塔與海波
        ctx.beginPath();
        ctx.arc(cx, cy - 10, 46, 0, Math.PI * 2);
        ctx.strokeStyle = mainCol; ctx.lineWidth = mainW * 0.85; ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx, cy - 56);
        ctx.lineTo(cx - 40, cy + 14);
        ctx.lineTo(cx + 40, cy + 14);
        ctx.closePath();
        if (fillCol) ctx.fill();
        ctx.lineWidth = mainW; ctx.stroke();
        ctx.fillStyle = dotCol;
        ctx.beginPath(); ctx.arc(cx, cy - 56, 6, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = subCol; ctx.lineWidth = subW * 1.1;
        [36, 52].forEach((dy) => {
          ctx.beginPath();
          ctx.moveTo(cx - 48, cy + dy);
          ctx.quadraticCurveTo(cx - 24, cy + dy - 8, cx, cy + dy);
          ctx.quadraticCurveTo(cx + 24, cy + dy + 8, cx + 48, cy + dy);
          ctx.stroke();
        });
      }
    };

    // 1) Color Map（還原上一版鮮明高飽和 6 色寶石底 ＋ 微金屬拉絲 ＋ 精緻陰刻溝槽）
    const palettes = {
      1: ['#10b981', '#6ee7b7', '#047857'], // 翡翠綠
      2: ['#f59e0b', '#fde68a', '#b45309'], // 暖琥珀金
      3: ['#0ea5e9', '#7dd3fc', '#0369a1'], // 星海天藍
      4: ['#6366f1', '#a5b4fc', '#4338ca'], // 璀璨靛藍
      5: ['#a855f7', '#e9d5ff', '#7e22ce'], // 秘境亮紫
      6: ['#eab308', '#fef08a', '#a16207']  // 聖域純金
    };
    const [cTop, cMid, cBot] = palettes[pieceId] || palettes[1];
    const colCvs = document.createElement('canvas');
    colCvs.width = W; colCvs.height = H;
    const cctx = colCvs.getContext('2d');
    const bg = cctx.createRadialGradient(cx, cy - 28, 16, cx, cy, 295);
    bg.addColorStop(0, cMid);
    bg.addColorStop(0.55, cTop);
    bg.addColorStop(1, cBot);
    cctx.fillStyle = bg;
    cctx.fillRect(0, 0, W, H);
    // 細微金屬放射拉絲質感
    cctx.save();
    cctx.globalAlpha = 0.12;
    cctx.strokeStyle = '#ffffff';
    cctx.lineWidth = 1.2;
    for (let a = 0; a < 36; a++) {
      const ang = (a / 36) * Math.PI * 2;
      cctx.beginPath();
      cctx.moveTo(cx, cy);
      cctx.lineTo(cx + Math.cos(ang) * 320, cy + Math.sin(ang) * 320);
      cctx.stroke();
    }
    cctx.restore();
    // 陰刻溝槽三層畫法：亮白金受光翻邊 → 深暗陰刻溝底 → 溫潤亮金細線
    cctx.save();
    cctx.translate(2, 2.5);
    drawMotif(cctx, { mainW: 4.2, subW: 2.2, mainCol: 'rgba(255, 255, 255, 0.72)', subCol: 'rgba(255, 255, 255, 0.42)', dotCol: 'rgba(255, 255, 255, 0.75)' });
    cctx.restore();
    cctx.save();
    cctx.translate(-1.2, -1.2);
    drawMotif(cctx, { mainW: 5.0, subW: 2.6, mainCol: 'rgba(15, 23, 42, 0.72)', subCol: 'rgba(15, 23, 42, 0.48)', dotCol: 'rgba(15, 23, 42, 0.72)' });
    cctx.restore();
    drawMotif(cctx, { mainW: 2.5, subW: 1.4, mainCol: '#fffbeb', subCol: 'rgba(255, 251, 235, 0.72)', dotCol: '#ffffff', fillCol: 'rgba(255, 255, 255, 0.14)' });

    // 2) Bump Map（真實 3D 凹凸高度圖：中灰平面 #969696、外緣亮翻邊 #dcdcdc、溝槽深挖純黑 #101010）
    const bumpCvs = document.createElement('canvas');
    bumpCvs.width = W; bumpCvs.height = H;
    const bctx = bumpCvs.getContext('2d');
    bctx.fillStyle = '#969696';
    bctx.fillRect(0, 0, W, H);
    drawMotif(bctx, { mainW: 8.5, subW: 4.5, mainCol: '#dcdcdc', subCol: '#c0c0c0', dotCol: '#dcdcdc' });
    drawMotif(bctx, { mainW: 4.2, subW: 2.2, mainCol: '#101010', subCol: '#242424', dotCol: '#101010' });

    const map = new THREE.CanvasTexture(colCvs);
    const bumpMap = new THREE.CanvasTexture(bumpCvs);
    map.needsUpdate = true;
    bumpMap.needsUpdate = true;
    return { map, bumpMap };
  };

  // 未取得的拼圖不需預先畫出兩張 512×512 貼圖，飛行演出和星盤共用同一份。
  const ensurePieceTextures = ({ mat, meta }) => {
    if (!mat.map) {
      Object.assign(mat, createPuzzlePBRMaps(meta.id, meta));
      mat.needsUpdate = true;
    }
    return mat;
  };

  // 乾淨深黑曜石空底盤貼圖（平滑無凸塊，只刻極淡正六邊形與 6 條放射定位細線）
  const createEmptyDiskPlateTexture = () => {
    const cvs = document.createElement('canvas');
    cvs.width = 512; cvs.height = 512;
    const ctx = cvs.getContext('2d');
    const cx = 256, cy = 256;
    const bg = ctx.createRadialGradient(cx, cy, 18, cx, cy, 256);
    bg.addColorStop(0, '#141a2e');
    bg.addColorStop(0.75, '#0b1020');
    bg.addColorStop(1, '#060913');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 512);

    // 內接正六邊形淡金定位外框與 6 條中心放射細線
    const hexR = 226;
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.24)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI / 2 - i * (Math.PI / 3) + Math.PI / 6;
      const px = cx + Math.cos(a) * hexR;
      const py = cy + Math.sin(a) * hexR;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([7, 7]);
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI / 2 - i * (Math.PI / 3) + Math.PI / 6;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a) * hexR, cy + Math.sin(a) * hexR);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    const tex = new THREE.CanvasTexture(cvs);
    tex.needsUpdate = true;
    return tex;
  };

  const jigsawPieceGeo = createJigsawTriangleGeo(1.585, 0.10, 0.013);

  const castleEntry = nodeObjects[19];
  const lv18Entry = nodeObjects[18];
  const starDiskGroup = new THREE.Group();
  const starDiskWedges = {};
  const starDiskInteractMeshes = [];
  let starDiskCenterWorld = new THREE.Vector3(0.8, 14.0, -39.0);
  let diskCoreMat = null;
  let diskBeamMesh = null;
  let diskBeamMat = null;
  let diskShockRing = null;
  let diskShockMat = null;

  if (castleEntry) {
    const cApothem = castleEntry.rad * Math.cos(Math.PI / castleEntry.node.sides);
    starDiskGroup.position.set(0, -3.55, cApothem + 0.16);
    castleEntry.group.add(starDiskGroup);
    starDiskCenterWorld.set(castleEntry.node.x, castleEntry.node.y - 3.55, castleEntry.node.z + cApothem + 0.16);

    // 深黑曜石平滑空底盤（0/6 時乾淨平坦無凸塊，僅淡金六邊形定位線）
    const diskBack = new THREE.Mesh(
      new THREE.CylinderGeometry(1.74, 1.80, 0.12, 32),
      new THREE.MeshStandardMaterial({ color: 0x0b1020, roughness: 0.72, metalness: 0.22 })
    );
    diskBack.rotation.x = Math.PI / 2;
    diskBack.position.z = -0.06;
    starDiskGroup.add(diskBack);

    const emptyPlateTex = createEmptyDiskPlateTexture();
    const emptyPlate = new THREE.Mesh(
      new THREE.CircleGeometry(1.68, 36),
      new THREE.MeshStandardMaterial({ map: emptyPlateTex, roughness: 0.78, metalness: 0.18 })
    );
    emptyPlate.position.z = 0.006;
    emptyPlate.userData.isStarDiskPlate = true;
    starDiskGroup.add(emptyPlate);
    starDiskInteractMeshes.push(emptyPlate);

    const outerGoldRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.70, 0.085, 8, 36),
      new THREE.MeshStandardMaterial({ color: 0xf7c954, metalness: 0.88, roughness: 0.20, emissive: 0x92400e, emissiveIntensity: 0.18 })
    );
    outerGoldRing.position.z = 0.04;
    starDiskGroup.add(outerGoldRing);

    // 中央極小星芒釘（6 塊正三角形尖端在圓心優雅會合，不留大空洞）
    diskCoreMat = new THREE.MeshStandardMaterial({
      color: 0xfde047, metalness: 0.85, roughness: 0.16, emissive: 0xf59e0b, emissiveIntensity: 0.4
    });
    const diskCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), diskCoreMat);
    diskCore.scale.set(1, 1, 0.55);
    diskCore.position.z = 0.15;
    starDiskGroup.add(diskCore);

    // 6 塊鮮明高飽和 6 色凹凸卡榫正三角形拼圖（順時針每 60° 密接互鎖，構成圓內接正六邊形）
    PUZZLE_PIECES_META.forEach((meta, idx) => {
      const rotZ = -idx * (Math.PI / 3);

      // 解鎖後的鮮明寶石色 PBR 凹凸陰刻拼圖（與深黑空底盤形成強烈對比）
      const pieceMat = new THREE.MeshStandardMaterial({
        bumpScale: 0.085,
        emissive: meta.emissiveHex,
        emissiveIntensity: 0.42,
        metalness: 0.30,
        roughness: 0.28
      });
      const pieceMesh = new THREE.Mesh(jigsawPieceGeo, pieceMat);
      pieceMesh.position.z = 0.06;
      pieceMesh.rotation.z = rotZ;
      pieceMesh.visible = false;
      pieceMesh.userData.puzzlePieceId = meta.id;
      starDiskGroup.add(pieceMesh);
      starDiskInteractMeshes.push(pieceMesh);

      const centroidAng = Math.PI / 2 + rotZ;
      starDiskWedges[meta.id] = {
        meta,
        mesh: pieceMesh,
        mat: pieceMat,
        midAng: rotZ,
        worldPos: new THREE.Vector3(
          starDiskCenterWorld.x + Math.cos(centroidAng) * 0.90,
          starDiskCenterWorld.y + Math.sin(centroidAng) * 0.90,
          starDiskCenterWorld.z + 0.08
        )
      };
    });

    // 鑲嵌爆光環
    diskShockMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false
    });
    diskShockRing = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.65, 32), diskShockMat);
    diskShockRing.position.z = 0.22;
    diskShockRing.visible = false;
    starDiskGroup.add(diskShockRing);

    // 第 6 片滿盤覺醒直衝天際聖金光柱
    diskBeamMat = new THREE.MeshBasicMaterial({
      color: 0xfde047, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false
    });
    diskBeamMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 1.65, 22, 18, 1, true), diskBeamMat);
    diskBeamMesh.position.set(castleEntry.node.x, castleEntry.node.y + 8.5, castleEntry.node.z);
    diskBeamMesh.visible = false;
    diskBeamMesh.renderOrder = 4;
    scene.add(diskBeamMesh);
  }

  // Lv.18 → 雲端聖堡「聖域之橋」（13 階弧形浮空星光階梯 ＋ 雙側星軌弧線）
  const sanctumBridgeGroup = new THREE.Group();
  const sanctumBridgeSteps = [];
  const sanctumBridgeRails = [];
  let sanctumBridgeCurve = null;
  if (lv18Entry && castleEntry) {
    // 起點外移至 Lv.18 八角台柱左後安全外緣，徹底避開燈塔與礁岩建物零穿模
    const pStart = new THREE.Vector3(lv18Entry.node.x - 1.18, lv18Entry.node.y + lv18Entry.surfaceY + 0.05, lv18Entry.node.z - 1.38);
    const pEnd = new THREE.Vector3(castleEntry.node.x + 1.1, castleEntry.node.y + castleEntry.surfaceY - 0.08, castleEntry.node.z + 2.35);
    const pMid = new THREE.Vector3(
      (pStart.x + pEnd.x) / 2 - 1.4,
      (pStart.y + pEnd.y) / 2 + 0.75,
      (pStart.z + pEnd.z) / 2 + 0.8
    );
    sanctumBridgeCurve = new THREE.QuadraticBezierCurve3(pStart, pMid, pEnd);

    const stepCount = 13;
    const stepGeo = new THREE.BoxGeometry(1.48, 0.16, 0.68);
    const trimGeo = new THREE.BoxGeometry(1.56, 0.05, 0.74);
    for (let i = 0; i < stepCount; i++) {
      const u = (i + 0.5) / stepCount;
      const pt = sanctumBridgeCurve.getPoint(u);
      const tan = sanctumBridgeCurve.getTangent(u).normalize();
      const sg = new THREE.Group();
      sg.position.copy(pt);
      sg.lookAt(pt.clone().add(tan));

      const stMat = new THREE.MeshStandardMaterial({
        color: 0xfef3c7,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.48,
        roughness: 0.25,
        metalness: 0.45,
        transparent: true,
        opacity: 0
      });
      const slab = new THREE.Mesh(stepGeo, stMat);
      const rimMat = new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0 });
      const rim = new THREE.Mesh(trimGeo, rimMat);
      rim.position.y = -0.07;
      sg.add(slab, rim);
      sg.visible = false;
      sanctumBridgeGroup.add(sg);
      sanctumBridgeSteps.push({ group: sg, basePos: pt.clone(), mat: stMat, rimMat, index: i });
    }

    // 雙側金色星軌護欄弧線
    [-0.86, 0.86].forEach((sideOffset) => {
      const railPts = [];
      for (let k = 0; k <= 28; k++) {
        const u = k / 28;
        const pt = sanctumBridgeCurve.getPoint(u);
        const tan = sanctumBridgeCurve.getTangent(u).normalize();
        const side = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
        railPts.push(pt.clone().addScaledVector(side, sideOffset).add(new THREE.Vector3(0, 0.24, 0)));
      }
      const railCurve = new THREE.CatmullRomCurve3(railPts);
      const railMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0 });
      const railMesh = new THREE.Mesh(new THREE.TubeGeometry(railCurve, 28, 0.045, 6, false), railMat);
      railMesh.visible = false;
      sanctumBridgeGroup.add(railMesh);
      sanctumBridgeRails.push({ mesh: railMesh, mat: railMat });
    });

    scene.add(sanctumBridgeGroup);
  }

  // 3D 飛行發光拼圖物件（共用完全相同的凹凸卡榫正三角形幾何與鮮明寶石 PBR 凹凸陰刻材質）＋ 8 顆拖尾星塵
  const flyingPieceGroup = new THREE.Group();
  const flyingPieceMat = new THREE.MeshStandardMaterial({
    bumpScale: 0.085,
    emissive: 0x059669,
    emissiveIntensity: 0.55,
    metalness: 0.30,
    roughness: 0.26
  });
  const flyingPieceMesh = new THREE.Mesh(jigsawPieceGeo, flyingPieceMat);
  flyingPieceGroup.add(flyingPieceMesh);
  const flyingHaloMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false
  });
  const flyingHalo = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.52, 24), flyingHaloMat);
  flyingHalo.position.set(0, 0.88, -0.02);
  flyingPieceGroup.add(flyingHalo);
  flyingPieceGroup.visible = false;
  flyingPieceGroup.renderOrder = 7;
  scene.add(flyingPieceGroup);

  const flyingTrail = [];
  const fTrailGeo = new THREE.OctahedronGeometry(0.14, 0);
  for (let k = 0; k < 8; k++) {
    const fm = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0, depthWrite: false });
    const fmesh = new THREE.Mesh(fTrailGeo, fm);
    fmesh.visible = false;
    fmesh.renderOrder = 6;
    scene.add(fmesh);
    flyingTrail.push({ mesh: fmesh, mat: fm });
  }

  const applySanctumBridgeProgress = (prog) => {
    const p = Math.max(0, Math.min(1, prog));
    const n = sanctumBridgeSteps.length;
    sanctumBridgeSteps.forEach((st, idx) => {
      const local = Math.max(0, Math.min(1, (p * n - idx) * 1.4));
      st.group.visible = local > 0.01;
      if (st.group.visible) {
        const ease = 1 - Math.pow(1 - local, 3);
        st.group.position.set(st.basePos.x, st.basePos.y - (1 - ease) * 1.6, st.basePos.z);
        st.group.scale.setScalar(0.5 + 0.5 * ease);
        st.mat.opacity = ease;
        st.rimMat.opacity = ease * 0.92;
        st.mat.emissiveIntensity = 0.48 + (1 - ease) * 1.4;
      }
    });
    sanctumBridgeRails.forEach((rl) => {
      rl.mesh.visible = p > 0.15;
      if (rl.mesh.visible) rl.mat.opacity = Math.min(0.82, Math.max(0, (p - 0.15) / 0.75) * 0.82);
    });
  };

  const syncStarDiskVisuals = (collectedList = [], forceBridgeProg = null) => {
    const set = new Set(collectedList || []);
    PUZZLE_PIECES_META.forEach((meta) => {
      const w = starDiskWedges[meta.id];
      if (!w) return;
      const unlocked = set.has(meta.id);
      w.mesh.visible = unlocked;
      if (unlocked) {
        ensurePieceTextures(w);
        w.mat.emissiveIntensity = set.size >= 6 ? 0.68 : 0.42;
      }
    });
    if (diskCoreMat) {
      diskCoreMat.emissiveIntensity = set.size >= 6 ? 1.55 : 0.35 + set.size * 0.14;
    }
    if (forceBridgeProg !== null) {
      applySanctumBridgeProgress(forceBridgeProg);
    } else {
      applySanctumBridgeProgress(set.size >= 6 ? 1 : 0);
    }
  };

  return {
    ensurePieceTextures, castleEntry, starDiskGroup, starDiskWedges,
    starDiskInteractMeshes, starDiskCenterWorld, diskBeamMesh, diskBeamMat,
    diskShockRing, diskShockMat, sanctumBridgeSteps, sanctumBridgeCurve,
    flyingPieceGroup, flyingPieceMat, flyingHaloMat, flyingHalo,
    flyingTrail, applySanctumBridgeProgress, syncStarDiskVisuals
  };
};

export { createStarDisk };
