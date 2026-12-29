import * as THREE from 'three';
import { HEX_NODES_3D } from '../data/mapLayout.js';
import { mergeStaticParts } from './resources.js';

const createBuildings = (scene) => {
  const BASE_RADIUS = 1.62;
  const animatedObjects = [];

  const makeMat = (hex, options = {}) => {
    const mat = new THREE.MeshStandardMaterial({
      color: hex,
      roughness: options.roughness ?? 0.42,
      metalness: options.metalness ?? 0.1,
      emissive: options.emissive ?? 0x000000,
      emissiveIntensity: options.emissiveIntensity ?? 0,
      side: options.side ?? THREE.FrontSide,
      flatShading: true
    });
    mat.userData = {
      isGlow: Boolean(options.emissive),
      origColor: hex,
      origEmissive: options.emissive ?? 0x000000,
      origIntensity: options.emissiveIntensity ?? 0
    };
    return mat;
  };

  const decorateNode = (propsGroup, node) => {
    const mats = [];
    const track = (m) => { mats.push(m); return m; };

    // 共用建築語彙材質與純黑窗洞工具（全聖域共用，未解鎖時窗洞維持深邃純黑）
    const accentMat = track(makeMat(node.color, { emissive: node.color, emissiveIntensity: 0.34 }));
    const whiteMat = track(makeMat(0xf4e9d4, { roughness: 0.48 }));
    const darkStoneMat = track(makeMat(0x1e293b, { roughness: 0.58 }));
    const slateTrimMat = track(makeMat(0x334155, { roughness: 0.52 }));
    const goldMat = track(makeMat(0xfbbf24, { emissive: 0xd97706, emissiveIntensity: 0.42, metalness: 0.35 }));
    const cobaltMat = track(makeMat(0x38bdf8, { emissive: 0x0284c7, emissiveIntensity: 0.55 }));
    const crimsonMat = track(makeMat(0xf43f5e, { emissive: 0xbe123c, emissiveIntensity: 0.55 }));
    const emeraldGlowMat = track(makeMat(0x34d399, { emissive: 0x059669, emissiveIntensity: 0.52 }));
    const royalVioletMat = track(makeMat(0xa855f7, { emissive: 0x7e22ce, emissiveIntensity: 0.55 }));
    const darkWinMat = track(new THREE.MeshBasicMaterial({ color: 0x000000, fog: false }));
    darkWinMat.userData = { keepColor: true };

    // 共用三層窗戶材質，終章從前庭往塔尖依序亮燈。
    const towerLights = node.id === 19 ? [0,1,2].map(tier => {
      const pane = track(new THREE.MeshBasicMaterial({ color:0x131a33, fog:false }));
      pane.userData = { keepColor:true, tier };
      return pane;
    }) : null;
    const paneFor = y => towerLights ? towerLights[y < 1.5 ? 0 : y < 2.35 ? 1 : 2] : darkWinMat;
    const addDarkWindow = (wx, wy, wz, w = 0.14, h = 0.32, rotY = 0) => {
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), paneFor(wy));
      pane.position.set(wx, wy, wz);
      pane.rotation.y = rotY;
      propsGroup.add(pane);
    };

    const addArchWindow = (wx, wy, wz, w = 0.16, h = 0.36, rotY = 0) => {
      const r = w * 0.5;
      const straightH = Math.max(0.04, h - r);
      const shape = new THREE.Shape();
      shape.moveTo(-r, -h * 0.5);
      shape.lineTo(r, -h * 0.5);
      shape.lineTo(r, -h * 0.5 + straightH);
      shape.absarc(0, -h * 0.5 + straightH, r, 0, Math.PI, false);
      shape.closePath();
      const pane = new THREE.Mesh(new THREE.ShapeGeometry(shape, 10), paneFor(wy));
      pane.position.set(wx, wy, wz);
      pane.rotation.y = rotY;
      propsGroup.add(pane);
    };

    // 1. 三大聖域中心知識聖所（差異化拔高地標：銳角圓亭 / 廣義角雙軸渾天儀 / 解三角形紫晶尖塔）
    if (node.kind === 'shrine') {
      const gemMat = track(makeMat(node.color, { emissive: node.color, emissiveIntensity: 0.92 }));

      if (node.id === 'shrine_1') {
        // 第一聖所｜銳角聖典：古典大理石六柱穹頂涼亭 ＋ 懸浮金色直角聖徽
        const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.08, 1.18, 0.24, 5), darkStoneMat);
        plinth.position.y = 0.12;
        plinth.rotation.y = Math.PI / 5;
        plinth.castShadow = true;
        propsGroup.add(plinth);

        const step = new THREE.Mesh(new THREE.CylinderGeometry(0.96, 1.04, 0.14, 10), whiteMat);
        step.position.y = 0.31;
        propsGroup.add(step);

        const ringBase = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.055, 6, 20), goldMat);
        ringBase.rotation.x = Math.PI / 2;
        ringBase.position.y = 0.39;
        propsGroup.add(ringBase);

        for (let k = 0; k < 6; k++) {
          const ang = (k * Math.PI * 2) / 6;
          const col = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.105, 1.42, 6), whiteMat);
          col.position.set(Math.cos(ang) * 0.78, 1.09, Math.sin(ang) * 0.78);
          col.castShadow = true;
          propsGroup.add(col);
        }

        const cornice = new THREE.Mesh(new THREE.CylinderGeometry(0.96, 0.90, 0.18, 12), whiteMat);
        cornice.position.y = 1.86;
        cornice.castShadow = true;
        propsGroup.add(cornice);

        const dome = new THREE.Mesh(new THREE.SphereGeometry(0.76, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), whiteMat);
        dome.position.y = 1.94;
        dome.castShadow = true;
        propsGroup.add(dome);

        const domeRim = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.05, 6, 18), goldMat);
        domeRim.rotation.x = Math.PI / 2;
        domeRim.position.y = 1.96;
        propsGroup.add(domeRim);

        const spire = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.48, 4), goldMat);
        spire.position.y = 2.86;
        spire.rotation.y = Math.PI / 4;
        propsGroup.add(spire);

        const halo = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.07, 6, 18), goldMat);
        halo.position.y = 1.12;
        propsGroup.add(halo);
        animatedObjects.push({ mesh: halo, type: 'spinY', speed: 1.0 });

        const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), gemMat);
        core.position.y = 1.12;
        propsGroup.add(core);
        animatedObjects.push({ mesh: core, type: 'floatObj', baseY: 1.12 });
      } else if (node.id === 'shrine_2') {
        // 第二聖所｜廣義角聖典：雙層六角觀星台 ＋ 交錯雙軸黃金渾天儀
        const baseHex = new THREE.Mesh(new THREE.CylinderGeometry(0.98, 1.14, 0.42, 6), darkStoneMat);
        baseHex.position.y = 0.21;
        baseHex.rotation.y = Math.PI / 6;
        baseHex.castShadow = true;
        propsGroup.add(baseHex);

        const midTower = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.80, 1.06, 6), whiteMat);
        midTower.position.y = 0.95;
        midTower.rotation.y = Math.PI / 6;
        midTower.castShadow = true;
        propsGroup.add(midTower);
        addArchWindow(0, 0.96, 0.68, 0.22, 0.48);

        const deck = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.74, 0.16, 6), goldMat);
        deck.position.y = 1.54;
        deck.rotation.y = Math.PI / 6;
        propsGroup.add(deck);

        const outerRing = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.055, 6, 22), goldMat);
        outerRing.position.y = 2.38;
        outerRing.rotation.x = Math.PI / 2.6;
        propsGroup.add(outerRing);
        animatedObjects.push({ mesh: outerRing, type: 'spinY', speed: 1.05 });

        const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.045, 6, 18), gemMat);
        innerRing.position.y = 2.38;
        innerRing.rotation.x = -Math.PI / 3;
        innerRing.rotation.z = Math.PI / 5;
        propsGroup.add(innerRing);
        animatedObjects.push({ mesh: innerRing, type: 'spinZ', speed: -1.35 });

        const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), gemMat);
        core.position.y = 2.38;
        propsGroup.add(core);
        animatedObjects.push({ mesh: core, type: 'floatObj', baseY: 2.38 });
      } else {
        // 第三聖所｜解三角形聖典：八角紫晶尖塔聖殿 ＋ 三拱柱外接圓金環
        const octBase = new THREE.Mesh(new THREE.CylinderGeometry(1.04, 1.18, 0.34, 8), darkStoneMat);
        octBase.position.y = 0.17;
        octBase.castShadow = true;
        propsGroup.add(octBase);

        const centralSpire = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.56, 1.58, 8), whiteMat);
        centralSpire.position.y = 1.12;
        centralSpire.castShadow = true;
        propsGroup.add(centralSpire);
        addArchWindow(0, 1.02, 0.48, 0.2, 0.46);

        for (let k = 0; k < 3; k++) {
          const ang = (k * Math.PI * 2) / 3 + Math.PI / 6;
          const buttress = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 1.48, 6), whiteMat);
          buttress.position.set(Math.cos(ang) * 0.78, 1.04, Math.sin(ang) * 0.78);
          buttress.castShadow = true;
          propsGroup.add(buttress);
          const cap = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.38, 6), goldMat);
          cap.position.set(Math.cos(ang) * 0.78, 1.96, Math.sin(ang) * 0.78);
          propsGroup.add(cap);
        }

        const roofCone = new THREE.Mesh(new THREE.ConeGeometry(0.54, 0.92, 8), slateTrimMat);
        roofCone.position.y = 2.34;
        roofCone.castShadow = true;
        propsGroup.add(roofCone);

        const circumRing = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.045, 6, 22), goldMat);
        circumRing.position.y = 2.15;
        circumRing.rotation.x = Math.PI / 2.2;
        propsGroup.add(circumRing);
        animatedObjects.push({ mesh: circumRing, type: 'spinY', speed: 1.1 });

        const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.30, 0), gemMat);
        core.scale.set(0.85, 1.45, 0.85);
        core.position.y = 3.04;
        propsGroup.add(core);
        animatedObjects.push({ mesh: core, type: 'floatObj', baseY: 3.04 });
      }
      return mats;
    }

    // 2. 預留台座（未來擴充遺跡；Lv.19 王座維持雄偉金色大教堂外觀）
    if (node.isPlaceholder && node.id !== 19) {
      const stoneMat = track(makeMat(0x64748b));
      const slateMat = track(makeMat(0x94a3b8));
      const ringMat = track(makeMat(0x38bdf8, { emissive: 0x0284c7, emissiveIntensity: 0.55 }));

      const step1 = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.86, 0.18, node.sides), stoneMat);
      step1.position.y = 0.09;
      propsGroup.add(step1);

      const step2 = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.62, 0.22, node.sides), slateMat);
      step2.position.y = 0.29;
      propsGroup.add(step2);

      const holoRing = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.03, 6, 18), ringMat);
      holoRing.rotation.x = Math.PI / 2;
      holoRing.position.y = 0.72;
      propsGroup.add(holoRing);
      animatedObjects.push({ mesh: holoRing, type: 'spinY', speed: 0.85 });
      return mats;
    }

    // 小地景共用既有材質，靜態零件由 mergeStaticParts 在建圖時合併。
    const detail = (geometry, material, x, y, z, parent = propsGroup) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(x, y, z);
      parent.add(mesh);
      return mesh;
    };
    const block = (mat, x, y, z, w, h, d, parent) =>
      detail(new THREE.BoxGeometry(w, h, d), mat, x, y, z, parent);
    const beam = (mat, x1, y1, x2, y2, z, width = .1) => {
      const mesh = block(mat, (x1+x2)/2, (y1+y2)/2, z, Math.hypot(x2-x1,y2-y1), width, width);
      mesh.rotation.z = Math.atan2(y2-y1, x2-x1);
    };

    // ==================== 第一聖域（Lv.1~6）：拔高古典幾何大理石神殿風 ====================
    if (node.id === 1) {
      // Lv.1 三邊神之眼：雙階大理石神龕 ＋ 拔高三角尖塔 ＋ 懸浮黃金神之眼
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.24, 1.02), darkStoneMat);
      plinth.position.set(-0.1, 0.12, -0.18);
      plinth.castShadow = true;
      propsGroup.add(plinth);

      const baseL = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.24, 0.82), whiteMat);
      baseL.position.set(-0.1, 0.36, -0.18);
      baseL.castShadow = true;
      propsGroup.add(baseL);

      const rampTower = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.74, 1.62, 3), accentMat);
      rampTower.position.set(-0.12, 1.28, -0.2);
      rampTower.rotation.y = Math.PI / 6;
      rampTower.castShadow = true;
      propsGroup.add(rampTower);
      addArchWindow(-0.12, 0.78, 0.14, 0.18, 0.38);

      const eyeRing = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.06, 6, 16), goldMat);
      eyeRing.position.set(-0.12, 2.4, -0.2);
      eyeRing.scale.y = .74;
      for (let i=0; i<3; i++) block(whiteMat,-.1,.05+i*.08,.68-i*.13,.56,.1,.18).castShadow = true;
      propsGroup.add(eyeRing);
      animatedObjects.push({ mesh: eyeRing, type: 'spinY', speed: 1.1 });

      const eyeGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.23, 0), darkStoneMat);
      eyeGem.position.set(-0.12, 2.4, -0.2);
      propsGroup.add(eyeGem);
      animatedObjects.push({ mesh: eyeGem, type: 'floatObj', baseY: 2.4 });
    } else if (node.id === 2) {
      // Lv.2 比值之密碼：石基雙子比例高柱 ＋ 斜向發光比值過樑
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.22, 0.76), darkStoneMat);
      plinth.position.set(-0.04, 0.11, -0.2);
      plinth.castShadow = true;
      propsGroup.add(plinth);

      const tallCol = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.82, 0.42), whiteMat);
      tallCol.position.set(-0.38, 1.13, -0.2);
      tallCol.castShadow = true;
      propsGroup.add(tallCol);
      addArchWindow(-0.38, 0.86, 0.02, 0.14, 0.36);
      addDarkWindow(-0.38, 1.48, 0.02, 0.13, 0.26);

      const tallCap = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.12, 0.50), goldMat);
      tallCap.position.set(-0.38, 2.08, -0.2);
      propsGroup.add(tallCap);

      const shortCol = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.24, 0.42), whiteMat);
      shortCol.position.set(0.34, 0.84, -0.2);
      shortCol.castShadow = true;
      propsGroup.add(shortCol);
      addArchWindow(0.34, 0.74, 0.02, 0.14, 0.32);

      const shortCap = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.12, 0.50), goldMat);
      shortCap.position.set(0.34, 1.50, -0.2);
      propsGroup.add(shortCap);

      const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.18, 0.44), accentMat);
      lintel.position.set(-0.02, 1.78, -0.2);
      lintel.rotation.z = -0.34;
      lintel.castShadow = true;
      propsGroup.add(lintel);
      // 外側短柱配合雙塔斜樑，讓高度比例從遠景也能看見。
      for (const s of [-1,1]) {
        block(whiteMat,s*.73,.45,-.18,.22,.9,.38).castShadow = true;
        block(goldMat,s*.73,.95,-.18,.28,.1,.44).castShadow = true;
      }
      beam(accentMat,-.39,1.88,.34,1.34,.07,.11);
    } else if (node.id === 3) {
      // Lv.3 未知邊獵人：三階畢氏錯落高塔 ＋ 懸浮目標金晶
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.96, 0.2, 5), darkStoneMat);
      plinth.position.set(-0.06, 0.1, -0.18);
      plinth.rotation.y = Math.PI / 5;
      propsGroup.add(plinth);

      [
        { x: -0.40, z: -0.16, h: 0.82, m: whiteMat, hasWin: false },
        { x: 0.34,  z: -0.26, h: 1.32, m: whiteMat, hasWin: true },
        { x: -0.04, z: 0.02,  h: 1.94, m: accentMat, hasWin: true }
      ].forEach(b => {
        const blk = new THREE.Mesh(new THREE.BoxGeometry(0.48, b.h, 0.48), b.m);
        blk.position.set(b.x, 0.2 + b.h / 2, b.z - 0.18);
        blk.castShadow = true;
        propsGroup.add(blk);
        const trim = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.09, 0.54), goldMat);
        trim.position.set(b.x, 0.2 + b.h + 0.04, b.z - 0.18);
        propsGroup.add(trim);
        if (b.hasWin) addArchWindow(b.x, 0.2 + b.h * 0.58, b.z - 0.18 + 0.245, 0.14, 0.34);
      });

      // 迷霧洞窟在塔身前形成深色拱口。
      block(slateTrimMat,-.04,.5,.25,1.04,.63,.42);
      detail(new THREE.TorusGeometry(.4,.115,5,12,Math.PI), whiteMat,-.04,.79,.43).castShadow = true;
      for (const s of [-1,1]) block(whiteMat,-.04+s*.4,.48,.43,.22,.64,.2).castShadow = true;
      addArchWindow(-.04,.56,.47,.51,.53);
      const targetGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), goldMat);
      targetGem.position.set(-0.04, 2.52, -0.16);
      propsGroup.add(targetGem);
      animatedObjects.push({ mesh: targetGem, type: 'floatObj', baseY: 2.52 });
    } else if (node.id === 4) {
      // Lv.4 黃金神殿：雙層階梯金字塔，屋頂沿用聖域色，細節採共用建築材質
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.22, 1.36), darkStoneMat);
      plinth.position.set(-0.08, 0.11, -0.18);
      plinth.castShadow = true;
      propsGroup.add(plinth);

      const pyrLow = new THREE.Mesh(new THREE.CylinderGeometry(.54,1.06,1.04,4), whiteMat);
      pyrLow.position.set(-0.14, 0.74, -0.18);
      pyrLow.rotation.y = Math.PI / 4;
      pyrLow.castShadow = true;
      propsGroup.add(pyrLow);
      addArchWindow(-.14, .56, .58, .24, .49);
      for (let i=0; i<3; i++) block(whiteMat,-.14,.055+i*.106,.87-i*.13,.47,.11,.19).castShadow = true;

      const midBand = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.12, 0.88), goldMat);
      midBand.position.set(-0.14, 1.24, -0.18);
      propsGroup.add(midBand);

      const pyrTop = new THREE.Mesh(new THREE.ConeGeometry(0.66, 1.18, 4), accentMat);
      pyrTop.position.set(-0.14, 1.88, -0.18);
      pyrTop.rotation.y = Math.PI / 4;
      pyrTop.castShadow = true;
      propsGroup.add(pyrTop);

      const apexGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.20, 0), goldMat);
      apexGem.position.set(-0.14, 2.72, -0.18);
      propsGroup.add(apexGem);
      animatedObjects.push({ mesh: apexGem, type: 'floatObj', baseY: 2.72 });

      const obelisk = new THREE.Mesh(new THREE.ConeGeometry(0.20, 1.48, 4), goldMat);
      obelisk.position.set(0.62, 0.96, -0.34);
      obelisk.rotation.y = Math.PI / 4;
      obelisk.castShadow = true;
      propsGroup.add(obelisk);
    } else if (node.id === 5) {
      // Lv.5 三大關係試煉：雙層五柱星芒高廊 ＋ 懸浮三聯金環
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.96, 1.06, 0.22, 5), darkStoneMat);
      plinth.position.set(-0.04, 0.11, -0.16);
      plinth.rotation.y = Math.PI / 5;
      propsGroup.add(plinth);

      const dais = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.92, 0.16, 5), whiteMat);
      dais.position.set(-0.04, 0.30, -0.16);
      dais.rotation.y = Math.PI / 5;
      propsGroup.add(dais);

      for (let k = 0; k < 5; k++) {
        const ang = (k * Math.PI * 2) / 5 - Math.PI / 2;
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.117, 0.14, 1.48, 6), whiteMat);
        pillar.position.set(-0.04 + Math.cos(ang) * 0.66, 1.12, Math.sin(ang) * 0.66 - 0.16);
        pillar.castShadow = true;
        propsGroup.add(pillar);
      }

      const crownRing = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.095, 6, 18), accentMat);
      crownRing.rotation.x = Math.PI / 2;
      crownRing.position.set(-0.04, 1.90, -0.16);
      propsGroup.add(crownRing);

      detail(new THREE.CylinderGeometry(.66,.83,.15,5), whiteMat,-.04,1.97,-.16).castShadow = true;
      const orbitRing = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.055, 6, 16), goldMat);
      orbitRing.position.set(-0.04, 2.34, -0.16);
      orbitRing.rotation.x = Math.PI / 3;
      propsGroup.add(orbitRing);
      animatedObjects.push({ mesh: orbitRing, type: 'spinY', speed: 1.2 });

      const coreGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), goldMat);
      coreGem.position.set(-0.04, 2.34, -0.16);
      propsGroup.add(coreGem);
      animatedObjects.push({ mesh: coreGem, type: 'floatObj', baseY: 2.34 });
    } else if (node.id === 6) {
      // 凱旋高台：中空的凱旋門與三角楣，和第 3 關的實心塔群區隔。
      block(darkStoneMat,0,.12,-.16,1.96,.24,1.04).castShadow = true;
      for (const s of [-1,1]) {
        block(whiteMat,s*.64,1,-.16,.4,1.58,.6).castShadow = true;
        block(goldMat,s*.64,1.77,-.16,.5,.14,.68);
        addDarkWindow(s*.64,.92,.15,.135,.54);
        beam(accentMat,s*.97,1.9,0,2.43,.09,.18);
      }
      detail(new THREE.TorusGeometry(.49,.122,6,12,Math.PI), whiteMat,0,1.1,-.05).castShadow = true;
      block(whiteMat,0,1.89,-.16,2.04,.18,.74).castShadow = true;
      const triRing = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.035, 6, 16), goldMat);
      triRing.position.set(0, 2.78, -.16);
      propsGroup.add(triRing);
      animatedObjects.push({ mesh: triRing, type: 'spinY', speed: 1.25 });

      const triGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), goldMat);
      triGem.position.set(0, 2.78, -.16);
      propsGroup.add(triGem);
      animatedObjects.push({ mesh: triGem, type: 'floatObj', baseY: 2.78 });

    // ==================== 第二聖域（Lv.7~12）：拔高星象天文迴廊與渾天儀風 ====================
    } else if (node.id === 7) {
      // Lv.7 廣義角舵手：六角天文石塔 ＋ 傾斜雙環渾天儀 ＋ 黃金日晷長針
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.88, 0.24, 6), darkStoneMat);
      plinth.position.set(-0.08, 0.12, -0.18);
      propsGroup.add(plinth);

      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.56, 1.02, 6), whiteMat);
      ped.position.set(-0.08, 0.75, -0.18);
      ped.castShadow = true;
      propsGroup.add(ped);
      addArchWindow(-0.08, 0.72, 0.28, 0.16, 0.36);

      const armillary = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.086, 6, 20), accentMat);
      armillary.position.set(-0.08, 1.78, -0.18);
      armillary.rotation.x = Math.PI / 3;
      propsGroup.add(armillary);
      animatedObjects.push({ mesh: armillary, type: 'spinY', speed: 1.15 });

      const innerArc = new THREE.Mesh(new THREE.TorusGeometry(0.63, 0.065, 6, 18), goldMat);
      innerArc.position.set(-0.08, 1.78, -0.18);
      innerArc.rotation.y = Math.PI / 4;
      propsGroup.add(innerArc);
      animatedObjects.push({ mesh: innerArc, type: 'spinZ', speed: -1.1 });

      const needle = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.56, 4), goldMat);
      needle.position.set(-0.08, 1.88, -0.18);
      needle.rotation.z = -0.32;
      propsGroup.add(needle);
    } else if (node.id === 8) {
      // Lv.8 同界角星座一筆連：星壇高晶柱塔 ＋ 三顆錯層繞行發光星辰
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.96, 0.24, 6), darkStoneMat);
      plinth.position.set(-0.08, 0.12, -0.18);
      plinth.castShadow = true;
      propsGroup.add(plinth);

      const dais = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.76, 0.24, 6), whiteMat);
      dais.position.set(-0.08, 0.36, -0.18);
      propsGroup.add(dais);

      const corePillar = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.38, 1.78, 6), accentMat);
      corePillar.position.set(-0.08, 1.37, -0.18);
      corePillar.castShadow = true;
      propsGroup.add(corePillar);

      const tipCap = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.44, 6), goldMat);
      tipCap.position.set(-0.08, 2.48, -0.18);
      propsGroup.add(tipCap);

      const bubblePivot = new THREE.Group();
      bubblePivot.position.set(-0.08, 1.58, -0.18);
      [0, 1, 2].forEach(k => {
        const ang = (k * Math.PI * 2) / 3;
        const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.255, 0), k === 0 ? goldMat : whiteMat);
        orb.position.set(Math.cos(ang) * .89, (k - 1) * .45, Math.sin(ang) * .89);
        bubblePivot.add(orb);
      });
      propsGroup.add(bubblePivot);
      animatedObjects.push({ mesh: bubblePivot, type: 'spinY', speed: .92 });
    } else if (node.id === 9) {
      // Lv.9 坐標網格建築師：十字坐標軸石基 ＋ 拔高動徑尖塔 ＋ 軌道公轉金星
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.16, 0.30), darkStoneMat);
      plinth.position.set(-0.06, 0.08, -0.18);
      propsGroup.add(plinth);
      const plinthZ = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.16, 1.40), darkStoneMat);
      plinthZ.position.set(-0.06, 0.08, -0.18);
      propsGroup.add(plinthZ);

      const axisX = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.10, 0.20), whiteMat);
      axisX.position.set(-0.06, 0.21, -0.18);
      propsGroup.add(axisX);
      const axisZ = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.10, 1.32), whiteMat);
      axisZ.position.set(-0.06, 0.21, -0.18);
      propsGroup.add(axisZ);

      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.42, 1.92, 6), accentMat);
      spire.position.set(-0.06, 1.22, -0.18);
      spire.castShadow = true;
      propsGroup.add(spire);
      addArchWindow(-0.06, 1.02, 0.16, 0.15, 0.34);

      beam(whiteMat,-.88,.3,.76,.3,.18,.14);
      beam(whiteMat,-.88,.3,-.88,1.49,.18,.14);
      beam(goldMat,-.88,1.49,.76,.3,.18,.12);
      const orbitRing = new THREE.Mesh(new THREE.TorusGeometry(.71, .05, 6, 20), whiteMat);
      orbitRing.rotation.x = Math.PI / 2;
      orbitRing.position.set(-0.06, 1.82, -0.18);
      propsGroup.add(orbitRing);

      const orbitPivot = new THREE.Group();
      orbitPivot.position.set(-0.06, 1.82, -0.18);
      const sat = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), goldMat);
      sat.position.set(.71, 0, 0);
      orbitPivot.add(sat);
      propsGroup.add(orbitPivot);
      animatedObjects.push({ mesh: orbitPivot, type: 'spinY', speed: 1.6 });
    } else if (node.id === 10) {
      // Lv.10 星象羅盤師：四象限分色十字星盤 ＋ 六角導航塔 ＋ 旋轉指北金針
      const compassBase = new THREE.Mesh(new THREE.CylinderGeometry(0.96, 1.04, 0.20, 8), darkStoneMat);
      compassBase.position.set(-0.06, 0.10, -0.18);
      compassBase.castShadow = true;
      propsGroup.add(compassBase);

      const qColors = [cobaltMat, emeraldGlowMat, royalVioletMat, goldMat];
      [[0.34, -0.34], [-0.34, -0.34], [-0.34, 0.34], [0.34, 0.34]].forEach(([qx, qz], qi) => {
        const tile = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.08, 0.52), qColors[qi]);
        tile.position.set(-0.06 + qx, 0.24, -0.18 + qz);
        propsGroup.add(tile);
      });

      const navTower = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.46, 1.52, 6), whiteMat);
      navTower.position.set(-0.06, 1.04, -0.18);
      navTower.castShadow = true;
      propsGroup.add(navTower);
      addArchWindow(-0.06, 1.02, 0.22, 0.16, 0.38);

      const ringDeck = new THREE.Mesh(new THREE.CylinderGeometry(0.50, 0.40, 0.14, 6), slateTrimMat);
      ringDeck.position.set(-0.06, 1.86, -0.18);
      propsGroup.add(ringDeck);

      const compassPivot = new THREE.Group();
      compassPivot.position.set(-0.06, 2.22, -0.18);
      const northCone = new THREE.Mesh(new THREE.ConeGeometry(0.2, .88, 4), crimsonMat);
      northCone.rotation.z = -Math.PI / 2;
      northCone.position.x = .44;
      detail(new THREE.TorusGeometry(.97,.062,6,20),goldMat,-.06,2.19,-.18).rotation.x = Math.PI/2;
      const southCone = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.72, 4), cobaltMat);
      southCone.rotation.z = Math.PI / 2;
      southCone.position.x = -.44;
      const hub = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), goldMat);
      compassPivot.add(northCone, southCone, hub);
      propsGroup.add(compassPivot);
      animatedObjects.push({ mesh: compassPivot, type: 'spinY', speed: 1.25 });
    } else if (node.id === 11) {
      // Lv.11 正負傳送帶：四象限紅藍高柱陣 ＋ 中央懸浮雙環星印
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 1.02, 0.22, 6), darkStoneMat);
      plinth.position.set(-0.04, 0.11, -0.18);
      propsGroup.add(plinth);

      [
        { x: -0.48, z: -0.44, mat: crimsonMat },
        { x: 0.44,  z: 0.16,  mat: crimsonMat },
        { x: 0.44,  z: -0.44, mat: cobaltMat },
        { x: -0.48, z: 0.16,  mat: cobaltMat }
      ].forEach(p => {
        const col = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.52, 0.28), p.mat);
        col.position.set(p.x, 0.98, p.z - 0.04);
        col.castShadow = true;
        propsGroup.add(col);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.20, 0.30, 4), goldMat);
        cap.position.set(p.x, 1.88, p.z - 0.04);
        cap.rotation.y = Math.PI / 4;
        propsGroup.add(cap);
      });

      // 正負號同時提供形狀與顏色兩種線索。
      for (const s of [-1,1]) block(whiteMat,s*.46-.02,1.18,.29,.48,.12,.085);
      block(whiteMat,-.48,1.18,.29,.12,.48,.085);
      const sealRing = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.04, 6, 18), goldMat);
      sealRing.position.set(-0.02, 2.12, -0.18);
      propsGroup.add(sealRing);
      animatedObjects.push({ mesh: sealRing, type: 'spinY', speed: 1.3 });

      const seal = new THREE.Mesh(new THREE.OctahedronGeometry(0.30, 0), whiteMat);
      seal.position.set(-0.02, 2.12, -0.18);
      propsGroup.add(seal);
      animatedObjects.push({ mesh: seal, type: 'floatObj', baseY: 2.12 });
    } else if (node.id === 12) {
      // Lv.12 廣轉銳密碼輪（第二聖域壓軸）：高聳六角星軌鐘樓 ＋ 雙層交錯黃金密碼環
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.92, 0.28, 6), darkStoneMat);
      plinth.position.set(-0.08, 0.14, -0.18);
      plinth.castShadow = true;
      propsGroup.add(plinth);

      const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.56, 2.08, 6), whiteMat);
      tower.position.set(-0.08, 1.32, -0.18);
      tower.castShadow = true;
      propsGroup.add(tower);
      addArchWindow(-0.08, 0.96, 0.28, 0.18, 0.42);
      addArchWindow(-0.08, 1.72, 0.24, 0.16, 0.36);

      const spireRoof = new THREE.Mesh(new THREE.ConeGeometry(0.48, 0.78, 6), slateTrimMat);
      spireRoof.position.set(-0.08, 2.74, -0.18);
      spireRoof.castShadow = true;
      propsGroup.add(spireRoof);

      const dial = detail(new THREE.TorusGeometry(.62,.096,6,16),goldMat,-.08,1.5,.33);
      for (let k=0; k<8; k++) {
        const a=k*Math.PI/4;
        block(goldMat,dial.position.x+.7*Math.cos(a),dial.position.y+.7*Math.sin(a),.33,.26,.18,.19).rotation.z = a;
      }
      const outerRing = new THREE.Mesh(new THREE.TorusGeometry(.94, .067, 6, 20), accentMat);
      outerRing.position.set(-0.08, 1.72, -0.18);
      outerRing.rotation.x = Math.PI / 2.3;
      propsGroup.add(outerRing);
      animatedObjects.push({ mesh: outerRing, type: 'spinY', speed: 1.2 });

      const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.048, 6, 18), goldMat);
      innerRing.position.set(-0.08, 1.72, -0.18);
      innerRing.rotation.y = Math.PI / 3;
      propsGroup.add(innerRing);
      animatedObjects.push({ mesh: innerRing, type: 'spinZ', speed: -1.4 });

    // ==================== 第三聖域（Lv.13~18）：六座專屬物理玩具地標與暗夜燈塔 ====================
    } else if (node.id === 13) {
      // 第 13 關以晶片、針腳及三盞解碼燈對應機關。
      detail(new THREE.CylinderGeometry(.94,1.05,.28,8),darkStoneMat,0,.14,-.18);
      block(slateTrimMat,0,.49,-.18,1.65,.38,.8);
      block(darkStoneMat,0,1.32,-.18,1.2,1.48,.55);
      block(accentMat,0,1.39,.11,.89,.89,.08);
      block(slateTrimMat,0,1.39,.16,.64,.64,.08);
      for (const s of [-1,1]) {
        for (let i=0; i<3; i++) block(goldMat,s*.74,.95+i*.4,-.18,.32,.14,.21);
      }
      for (let i=-1; i<=1; i++) block(whiteMat,i*.22,.5,.24,.12,.12,.06);
      const coreCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), goldMat);
      coreCrystal.position.set(-0.06, 2.34, -0.18);
      propsGroup.add(coreCrystal);
      animatedObjects.push({ mesh: coreCrystal, type: 'floatObj', baseY: 2.34 });
    } else if (node.id === 14) {
      // Lv.14 極坐標定位儀：同心圓發光雷達台 ＋ 深藍測控塔 ＋ 旋轉掃描雷達碟盤
      const radarPlinth = new THREE.Mesh(new THREE.CylinderGeometry(0.98, 1.06, 0.20, 8), darkStoneMat);
      radarPlinth.position.set(-0.06, 0.10, -0.18);
      radarPlinth.castShadow = true;
      propsGroup.add(radarPlinth);

      [0.86, 0.56].forEach((rr) => {
        const rRing = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.032, 6, 22), accentMat);
        rRing.rotation.x = Math.PI / 2;
        rRing.position.set(-0.06, 0.22, -0.18);
        propsGroup.add(rRing);
      });

      const radarMast = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.38, 1.28, 8), whiteMat);
      radarMast.position.set(-0.06, 0.84, -0.18);
      radarMast.castShadow = true;
      propsGroup.add(radarMast);
      addArchWindow(-0.06, 0.78, 0.24, 0.14, 0.32);

      const dishPivot = new THREE.Group();
      dishPivot.position.set(-0.06, 1.72, -0.18);
      const dish = new THREE.Mesh(new THREE.CylinderGeometry(.76,.18,.32,12,1,true), cobaltMat);
      dish.material.side = THREE.DoubleSide;
      dish.rotation.x = Math.PI / 3.2;
      dish.castShadow = true;
      dishPivot.add(dish);
      const dishRim = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.063, 6, 20), accentMat);
      dishRim.rotation.x = Math.PI / 2 + Math.PI / 3.2;
      dishRim.position.set(0, 0.12, 0.16);
      dishPivot.add(dishRim);
      const emitter = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.62, 6), goldMat);
      emitter.rotation.x = Math.PI / 3.2;
      emitter.position.set(0, .26, .34);
      detail(new THREE.OctahedronGeometry(.145),goldMat,0,.43,.62,dishPivot);
      dishPivot.add(emitter);
      propsGroup.add(dishPivot);
      animatedObjects.push({ mesh: dishPivot, type: 'spinY', speed: 0.95 });
    } else if (node.id === 15) {
      // Lv.15 金色圓規鉸鏈：大理石雙階基座 ＋ 巨型開合金色圓規拱門 ＋ 底與垂高
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.94, 1.04, 0.22, 8), darkStoneMat);
      plinth.position.set(-0.06, 0.11, -0.18);
      propsGroup.add(plinth);

      const dais = new THREE.Mesh(new THREE.CylinderGeometry(0.80, 0.88, 0.14, 8), whiteMat);
      dais.position.set(-0.06, 0.29, -0.18);
      propsGroup.add(dais);

      // 左右金色圓規機械臂
      [-1, 1].forEach((dir) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.08, 0.16), goldMat);
        leg.position.set(-0.06 + dir * 0.34, 1.28, -0.18);
        leg.rotation.z = dir * 0.30;
        leg.castShadow = true;
        propsGroup.add(leg);
      });

      // 頂端圓規鉸鏈圓環
      const hinge = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.065, 8, 18), goldMat);
      hinge.position.set(-0.06, 2.34, -0.18);
      propsGroup.add(hinge);

      // 中央液態金光量杯晶柱
      // 圓規下方標出底與垂高，保留三角形的負空間。
      block(whiteMat,-.06,.49,-.18,1.35,.15,.26);
      block(accentMat,-.06,1.32,-.18,.1,1.72,.11);
      block(accentMat,.06,.79,-.18,.24,.09,.11);
      block(accentMat,.18,.68,-.18,.09,.26,.11);
      const areaGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.20, 0), goldMat);
      areaGem.position.set(-0.06, 2.86, -0.18);
      propsGroup.add(areaGem);
      animatedObjects.push({ mesh: areaGem, type: 'floatObj', baseY: 2.86 });
    } else if (node.id === 16) {
      // Lv.16 外接圓共鳴豎琴：星夜音箱台座 ＋ 巨型直立黃金外接圓豎琴 ＋ 發光琴弦
      const soundBox = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 1.00, 0.34, 8), darkStoneMat);
      soundBox.position.set(-0.06, 0.17, -0.18);
      soundBox.castShadow = true;
      propsGroup.add(soundBox);

      const harpPedestal = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.22, 0.44), whiteMat);
      harpPedestal.position.set(-0.06, 0.45, -0.18);
      propsGroup.add(harpPedestal);

      const circumHarp = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.08, 8, 24), goldMat);
      circumHarp.position.set(-0.06, 1.48, -0.18);
      circumHarp.castShadow = true;
      propsGroup.add(circumHarp);

      [-0.48, -0.16, 0.16, 0.48].forEach((sx) => {
        const h = 2 * Math.sqrt(Math.max(0.1, 0.88 * 0.88 - sx * sx));
        const str = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, h, 5), accentMat);
        str.position.set(-0.06 + sx, 1.48, -0.18);
        propsGroup.add(str);
      });

      // 通過圓心的弦及兩端固定鉚釘。
      beam(whiteMat,-.81,.95,.69,2.01,-.11,.082);
      for (const s of [-1,1]) detail(new THREE.OctahedronGeometry(.135),accentMat,-.06+s*.75,1.48+s*.53,-.11);
      const noteGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), accentMat);
      noteGem.position.set(-0.06, 2.72, -0.18);
      propsGroup.add(noteGem);
      animatedObjects.push({ mesh: noteGem, type: 'floatObj', baseY: 2.72 });
    } else if (node.id === 17) {
      // Lv.17 三邊液壓連桿：暗石機械台 ＋ 三角結構主塔 ＋ 藍金紅三色面積能量板
      const mechBase = new THREE.Mesh(new THREE.CylinderGeometry(0.94, 1.04, 0.24, 8), darkStoneMat);
      mechBase.position.set(-0.06, 0.12, -0.18);
      mechBase.castShadow = true;
      propsGroup.add(mechBase);

      // 連桿三條邊與三個鉸鏈，讓「兩邊夾角」即使在遠景仍有輪廓。
      const vertices = [[-.91,.57],[.84,.57],[.33,2.29]];
      const links = [goldMat, cobaltMat, crimsonMat];
      vertices.forEach(([x,y],k) => {
        const [bx,by] = vertices[(k+1)%3];
        beam(links[k], x, y, bx, by, -.18, .215);
        const joint = detail(new THREE.CylinderGeometry(.215,.215,.34,8),whiteMat,x,y,-.18);
        joint.rotation.x = Math.PI/2;
        detail(new THREE.OctahedronGeometry(.128),goldMat,x,y,.02);
        if (k < 2) block(darkStoneMat,x*.94,.36,-.18,.31,.35,.36);
      });
    } else if (node.id === 18) {
      // Lv.18 暗夜燈塔測繪師（第三聖域壓軸）：高聳礁岩燈塔 ＋ 觀景台 ＋ 360° 旋轉探照光錐
      const cliffBase = new THREE.Mesh(new THREE.CylinderGeometry(0.96, 1.12, 0.36, 8), darkStoneMat);
      cliffBase.position.set(-0.08, 0.18, -0.20);
      cliffBase.castShadow = true;
      propsGroup.add(cliffBase);

      const towerLow = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.58, 0.88, 10), whiteMat);
      towerLow.position.set(-0.08, 0.80, -0.20);
      towerLow.castShadow = true;
      propsGroup.add(towerLow);
      addArchWindow(-0.08, 0.72, 0.34, 0.20, 0.42);

      const stripeBand = new THREE.Mesh(new THREE.CylinderGeometry(0.41, 0.46, 0.52, 10), crimsonMat);
      stripeBand.position.set(-0.08, 1.50, -0.20);
      stripeBand.castShadow = true;
      propsGroup.add(stripeBand);

      const towerTop = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.41, 0.58, 10), whiteMat);
      towerTop.position.set(-0.08, 2.05, -0.20);
      towerTop.castShadow = true;
      propsGroup.add(towerTop);
      addDarkWindow(-0.08, 2.02, 0.19, 0.13, 0.24);

      const gallery = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.42, 0.16, 10), slateTrimMat);
      gallery.position.set(-0.08, 2.40, -0.20);
      propsGroup.add(gallery);

      const lanternRoom = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.32, 0.42, 10), goldMat);
      lanternRoom.position.set(-0.08, 2.69, -0.20);
      propsGroup.add(lanternRoom);

      const roofCap = new THREE.Mesh(new THREE.ConeGeometry(0.40, 0.48, 10), slateTrimMat);
      roofCap.position.set(-0.08, 3.12, -0.20);
      roofCap.castShadow = true;
      propsGroup.add(roofCap);

      // 旋轉探照燈雙向半透明光錐
      for (let i=0; i<6; i++) {
        const a = i*Math.PI/3;
        block(slateTrimMat,-.08+.32*Math.sin(a),2.7,-.2+.32*Math.cos(a),.064,.48,.064).castShadow = true;
      }
      detail(new THREE.TorusGeometry(.5,.04,5,12),slateTrimMat,-.08,2.52,-.2).rotation.x = Math.PI/2;
      const beamMat = track(new THREE.MeshBasicMaterial({
        color: 0xfef08a, transparent: true, opacity: 0.36, side: THREE.DoubleSide, depthWrite: false
      }));
      beamMat.userData = { keepColor: true };
      const beamPivot = new THREE.Group();
      beamPivot.position.set(-0.08, 2.68, -0.20);
      [-1, 1].forEach((dir) => {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.33, 1.84, 10, 1, true), beamMat);
        cone.rotation.z = dir * (Math.PI / 2);
        cone.position.x = dir * 0.96;
        beamPivot.add(cone);
      });
      propsGroup.add(beamPivot);
      animatedObjects.push({ mesh: beamPivot, type: 'spinY', speed: 0.9 });
    } else if (node.id === 19) {
      // Lv.19 聖域王座：德國新天鵝堡風格（移除圓盤台座、直接紮根山頂 ＋ 純黑深邃窗洞 ＋ 無穿模星環 ＋ 擴大佔地）
      const ivoryMat = track(makeMat(0xe8e1cc, { roughness: 0.72 }));
      const sandstoneMat = track(makeMat(0xcab398, { roughness: 0.75 }));
      const terracottaMat = track(makeMat(0xa04d4c, { roughness: 0.76 }));
      const slateRoofMat = track(makeMat(0x324875, { roughness: 0.68 }));
      const slateWallMat = track(makeMat(0x475569, { roughness: 0.74 }));
      const deepRockMat = track(makeMat(0x1e293b, { roughness: 0.8 }));

      const createGableRoof = (width, depth, height, mat) => {
        const shape = new THREE.Shape();
        shape.moveTo(-depth / 2, 0);
        shape.lineTo(depth / 2, 0);
        shape.lineTo(0, height);
        shape.closePath();
        const geo = new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: false });
        geo.translate(0, 0, -width / 2);
        const mesh = new THREE.Mesh(geo, mat);
        mesh.rotation.y = Math.PI / 2;
        mesh.castShadow = true;
        return mesh;
      };

      // 1. 前方 5 級王者大階梯（直接從地面升起至紅磚門樓，前緣留 α 站位）
      for (let s = 0; s < 5; s++) {
        const stepW = 1.32 + s * 0.12;
        const stepH = 0.09;
        const stepY = (4 - s) * stepH + stepH / 2;
        const stepZ = 0.72 + s * 0.16;
        const stepMesh = new THREE.Mesh(new THREE.BoxGeometry(stepW, stepH, 0.22), s % 2 === 0 ? sandstoneMat : slateWallMat);
        stepMesh.position.set(0, stepY, stepZ);
        stepMesh.castShadow = true;
        propsGroup.add(stepMesh);
      }
      [-0.86, 0.86].forEach((bx) => {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.32, 0.84), slateWallMat);
        rail.position.set(bx, 0.16, 1.04);
        rail.castShadow = true;
        propsGroup.add(rail);
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.44, 0.22), deepRockMat);
        post.position.set(bx, 0.22, 1.44);
        propsGroup.add(post);
        const cap = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), goldMat);
        cap.position.set(bx, 0.5, 1.44);
        propsGroup.add(cap);
      });

      // 2. 前方「赤陶紅磚門樓 (Torbau)」直接紮根地面 ＋ 雙側紅磚圓角塔 ＋ 純黑深門洞
      const gateBody = new THREE.Mesh(new THREE.BoxGeometry(1.66, 1.54, 0.76), terracottaMat);
      gateBody.position.set(0, 0.77, 0.34);
      gateBody.castShadow = true;
      propsGroup.add(gateBody);

      const gateBaseBand = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.24, 0.82), deepRockMat);
      gateBaseBand.position.set(0, 0.12, 0.34);
      propsGroup.add(gateBaseBand);

      const gateTrim = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.1, 0.82), sandstoneMat);
      gateTrim.position.set(0, 1.56, 0.34);
      propsGroup.add(gateTrim);

      const gateRoof = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.36, 0.64), slateRoofMat);
      gateRoof.position.set(0, 1.76, 0.32);
      gateRoof.castShadow = true;
      propsGroup.add(gateRoof);

      const archShape = new THREE.Shape();
      archShape.moveTo(-0.36, 0);
      archShape.lineTo(0.36, 0);
      archShape.lineTo(0.36, 0.56);
      archShape.absarc(0, 0.56, 0.36, 0, Math.PI, false);
      archShape.closePath();
      const portalRecess = new THREE.Mesh(new THREE.ShapeGeometry(archShape), darkWinMat);
      portalRecess.position.set(0, 0.22, 0.735);
      propsGroup.add(portalRecess);

      const archRing = new THREE.Mesh(new THREE.RingGeometry(0.36, 0.47, 16, 1, 0, Math.PI), sandstoneMat);
      archRing.position.set(0, 0.78, 0.736);
      propsGroup.add(archRing);

      [-0.42, 0.42].forEach((gx) => {
        const gp = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.62, 8), sandstoneMat);
        gp.position.set(gx, 0.5, 0.73);
        propsGroup.add(gp);
      });

      [-0.42, 0, 0.42].forEach((wx) => addDarkWindow(wx, 1.38, 0.732, 0.12, 0.24));

      [-0.96, 0.96].forEach((tx) => {
        const fTurret = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 1.84, 10), terracottaMat);
        fTurret.position.set(tx, 0.92, 0.42);
        fTurret.castShadow = true;
        propsGroup.add(fTurret);

        const fCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.28, 0.1, 10), sandstoneMat);
        fCollar.position.set(tx, 1.86, 0.42);
        propsGroup.add(fCollar);

        const fRoof = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.76, 10), slateRoofMat);
        fRoof.position.set(tx, 2.28, 0.42);
        fRoof.castShadow = true;
        propsGroup.add(fRoof);

        addDarkWindow(tx, 1.36, 0.708, 0.1, 0.24);
      });

      // 3. 左翼（不對稱外擴）：暖沙石騎士翼樓（人字斜屋頂）＋ 左側高聳方形鐘塔
      const leftWing = new THREE.Mesh(new THREE.BoxGeometry(1.48, 1.46, 0.84), sandstoneMat);
      leftWing.position.set(-1.52, 0.73, -0.18);
      leftWing.castShadow = true;
      propsGroup.add(leftWing);

      const leftWingPlinth = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.26, 0.9), deepRockMat);
      leftWingPlinth.position.set(-1.52, 0.13, -0.18);
      propsGroup.add(leftWingPlinth);

      const leftWingRoof = createGableRoof(1.54, 0.9, 0.54, slateRoofMat);
      leftWingRoof.position.set(-1.52, 1.46, -0.18);
      propsGroup.add(leftWingRoof);
      [-1.78, -1.32].forEach((wx) => addDarkWindow(wx, 1.02, 0.252, 0.13, 0.28));

      const watchTower = new THREE.Mesh(new THREE.BoxGeometry(0.76, 2.78, 0.76), sandstoneMat);
      watchTower.position.set(-2.32, 1.39, -0.52);
      watchTower.castShadow = true;
      propsGroup.add(watchTower);

      const watchBase = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.34, 0.84), deepRockMat);
      watchBase.position.set(-2.32, 0.17, -0.52);
      propsGroup.add(watchBase);

      const watchGallery = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.22, 0.88), slateWallMat);
      watchGallery.position.set(-2.32, 2.86, -0.52);
      propsGroup.add(watchGallery);

      const watchRoof = new THREE.Mesh(new THREE.ConeGeometry(0.7, 1.16, 4), slateRoofMat);
      watchRoof.position.set(-2.32, 3.55, -0.52);
      watchRoof.rotation.y = Math.PI / 4;
      watchRoof.castShadow = true;
      propsGroup.add(watchRoof);

      const watchFinial = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), goldMat);
      watchFinial.position.set(-2.32, 4.2, -0.52);
      propsGroup.add(watchFinial);
      [1.18, 1.86].forEach((wy) => addDarkWindow(-2.32, wy, -0.128, 0.14, 0.28));
      addArchWindow(-2.32, 2.42, -0.128, 0.15, 0.32);

      // 4. 中後核心：擴大版象牙白大宮殿 (Palas) ＋ 水平人字斜屋頂 ＋ 兩排純黑貼牆窗
      const palasPlinth = new THREE.Mesh(new THREE.BoxGeometry(2.88, 0.38, 1.34), deepRockMat);
      palasPlinth.position.set(-0.14, 0.19, -1.04);
      palasPlinth.castShadow = true;
      propsGroup.add(palasPlinth);

      const palasBody = new THREE.Mesh(new THREE.BoxGeometry(2.76, 2.28, 1.24), ivoryMat);
      palasBody.position.set(-0.14, 1.52, -1.04);
      palasBody.castShadow = true;
      propsGroup.add(palasBody);

      const palasBand = new THREE.Mesh(new THREE.BoxGeometry(2.82, 0.12, 1.3), sandstoneMat);
      palasBand.position.set(-0.14, 1.64, -1.04);
      propsGroup.add(palasBand);

      const palasRoof = createGableRoof(2.84, 1.32, 0.86, slateRoofMat);
      palasRoof.position.set(-0.14, 2.66, -1.04);
      propsGroup.add(palasRoof);

      [-1.02, -0.46, 0.12, 0.7].forEach((wx) => {
        addDarkWindow(wx, 1.22, -0.408, 0.14, 0.32);
        addArchWindow(wx, 2.08, -0.408, 0.16, 0.38);
      });

      // 5. 新天鵝堡靈魂：超高瘦主圓塔
      const mainTurret = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.46, 4.18, 12), ivoryMat);
      mainTurret.position.set(-1.14, 2.09, -0.84);
      mainTurret.castShadow = true;
      propsGroup.add(mainTurret);

      const mainTurretBase = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.54, 0.36, 12), deepRockMat);
      mainTurretBase.position.set(-1.14, 0.18, -0.84);
      propsGroup.add(mainTurretBase);

      const turretBalcony = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.42, 0.16, 12), sandstoneMat);
      turretBalcony.position.set(-1.14, 4.24, -0.84);
      propsGroup.add(turretBalcony);

      const turretLantern = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.34, 0.5, 10), slateWallMat);
      turretLantern.position.set(-1.14, 4.56, -0.84);
      propsGroup.add(turretLantern);

      const mainSpire = new THREE.Mesh(new THREE.ConeGeometry(.54, 1.52, 12), slateRoofMat);
      mainSpire.position.set(-1.14, 5.56, -0.84);
      mainSpire.castShadow = true;
      propsGroup.add(mainSpire);
      addDarkWindow(-1.14, 1.92, -0.385, 0.11, 0.26);
      addArchWindow(-1.14, 2.78, -.385, .12, .28);

      // 6. 右翼（不對稱外擴群塔）：暖沙石側廳 ＋ 前矮後高雙圓塔 ＋ 後側八角塔
      const eastHall = new THREE.Mesh(new THREE.BoxGeometry(1.42, 1.44, 1.06), sandstoneMat);
      eastHall.position.set(1.48, 0.72, -0.34);
      eastHall.castShadow = true;
      propsGroup.add(eastHall);

      const eastHallPlinth = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.26, 1.12), deepRockMat);
      eastHallPlinth.position.set(1.48, 0.13, -0.34);
      propsGroup.add(eastHallPlinth);

      const eastHallRoof = createGableRoof(1.48, 1.12, 0.56, slateRoofMat);
      eastHallRoof.position.set(1.48, 1.44, -0.34);
      propsGroup.add(eastHallRoof);
      [1.22, 1.72].forEach((wx) => addDarkWindow(wx, 0.98, 0.202, 0.14, 0.3));

      const rightFrontTower = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.38, 2.02, 10), ivoryMat);
      rightFrontTower.position.set(2.26, 1.01, -0.14);
      rightFrontTower.castShadow = true;
      propsGroup.add(rightFrontTower);
      const rightFrontRoof = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.94, 10), slateRoofMat);
      rightFrontRoof.position.set(2.26, 2.48, -0.14);
      rightFrontRoof.castShadow = true;
      propsGroup.add(rightFrontRoof);
      addDarkWindow(2.26, 1.38, 0.25, 0.11, 0.26);

      const rightTallTower = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 2.86, 10), sandstoneMat);
      rightTallTower.position.set(1.92, 1.43, -0.96);
      rightTallTower.castShadow = true;
      propsGroup.add(rightTallTower);
      const rightTallTrim = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.38, 0.12, 10), goldMat);
      rightTallTrim.position.set(1.92, 2.9, -0.96);
      propsGroup.add(rightTallTrim);
      const rightTallRoof = new THREE.Mesh(new THREE.ConeGeometry(0.46, 1.18, 10), slateRoofMat);
      rightTallRoof.position.set(1.92, 3.55, -0.96);
      rightTallRoof.castShadow = true;
      propsGroup.add(rightTallRoof);
      const rightTallFinial = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), goldMat);
      rightTallFinial.position.set(1.92, 4.2, -0.96);
      propsGroup.add(rightTallFinial);
      addDarkWindow(1.92, 1.68, -0.535, 0.12, 0.26);
      addArchWindow(1.92, 2.38, -0.535, 0.13, 0.28);

      const rearOctTower = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.52, 2.98, 8), ivoryMat);
      rearOctTower.position.set(0.68, 1.49, -1.48);
      rearOctTower.castShadow = true;
      propsGroup.add(rearOctTower);
      const rearOctRoof = new THREE.Mesh(new THREE.ConeGeometry(0.56, 1.28, 8), slateRoofMat);
      rearOctRoof.position.set(0.68, 3.62, -1.48);
      rearOctRoof.castShadow = true;
      propsGroup.add(rearOctRoof);
      const antiqueBrassMat = track(makeMat(0xd9a95f, { roughness: 0.4, metalness: 0.34, emissive: 0xc17b26, emissiveIntensity: 0.25 }));
      const antiqueSlateRingMat = track(makeMat(0x4e5d73, { roughness: 0.5, metalness: 0.4 }));
      const deepSapphireGem = track(makeMat(0x61a7dc, { emissive: 0x277ac4, emissiveIntensity: 0.42, roughness: 0.3 }));
      const deepAmethystGem = track(makeMat(0xbc85d6, { emissive: 0x8944b9, emissiveIntensity: 0.48, roughness: 0.3 }));

      const rearOctFinial = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), antiqueBrassMat);
      rearOctFinial.position.set(0.68, 4.32, -1.48);
      propsGroup.add(rearOctFinial);

      // 寶頂飄揚旗幟（左鐘塔、右高塔、後八角塔）
      const crimsonFlagMat = track(makeMat(0xcd4758, { roughness: 0.72, side: THREE.DoubleSide }));
      const royalBlueFlagMat = track(makeMat(0x376bac, { roughness: 0.72, side: THREE.DoubleSide }));
      const addFinialBanner = (fx, fy, fz, flagMat, phase = 0) => {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.56, 6), antiqueBrassMat);
        pole.position.set(fx, fy + 0.28, fz);
        propsGroup.add(pole);

        const poleTip = new THREE.Mesh(new THREE.OctahedronGeometry(0.045, 0), antiqueBrassMat);
        poleTip.position.set(fx, fy + 0.58, fz);
        propsGroup.add(poleTip);

        const flagShape = new THREE.Shape();
        flagShape.moveTo(0, 0);
        flagShape.lineTo(0.44, -0.05);
        flagShape.lineTo(0.35, -0.09);
        flagShape.lineTo(0.44, -0.14);
        flagShape.lineTo(0, -0.17);
        flagShape.closePath();

        const flagPivot = new THREE.Group();
        flagPivot.position.set(fx, fy + 0.54, fz);
        const flagMesh = new THREE.Mesh(new THREE.ShapeGeometry(flagShape), flagMat);
        flagMesh.castShadow = true;
        flagPivot.add(flagMesh);
        propsGroup.add(flagPivot);
        animatedObjects.push({ mesh: flagPivot, type: 'bannerWave', phase });
      };
      addFinialBanner(-2.32, 4.24, -0.52, royalBlueFlagMat, 0);
      addFinialBanner(1.92, 4.24, -0.96, crimsonFlagMat, 1.6);
      addFinialBanner(0.68, 4.36, -1.48, royalBlueFlagMat, 3.1);

      // 7. 城堡前方兩旁大幅差異化魔法高塔（古銅黃銅＋深邃寶石基調，完全不穿模）
      // 左前方｜渾天觀星亭塔（4 柱鏤空觀星亭 ＋ 古銅雙環渾天儀 ＋ 深幽藍星晶）
      const lx = -2.62, lz = 1.72;
      const lBase = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.34, 8), deepRockMat);
      lBase.position.set(lx, 0.17, lz);
      lBase.castShadow = true;
      propsGroup.add(lBase);

      const lBody = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.29, 1.56, 8), sandstoneMat);
      lBody.position.set(lx, 1.12, lz);
      lBody.castShadow = true;
      propsGroup.add(lBody);

      const lDeck = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.28, 0.14, 8), slateWallMat);
      lDeck.position.set(lx, 1.96, lz);
      propsGroup.add(lDeck);

      addDarkWindow(lx, 1.16, lz + 0.265, 0.11, 0.26);

      for (let k = 0; k < 4; k++) {
        const ang = (k * Math.PI) / 2 + Math.PI / 4;
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.62, 6), antiqueBrassMat);
        col.position.set(lx + Math.cos(ang) * 0.22, 2.34, lz + Math.sin(ang) * 0.22);
        propsGroup.add(col);
      }
      const lPavilionCap = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.34, 0.1, 8), antiqueBrassMat);
      lPavilionCap.position.set(lx, 2.68, lz);
      propsGroup.add(lPavilionCap);

      const lRingOuter = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.028, 6, 22), antiqueBrassMat);
      lRingOuter.position.set(lx, 3.16, lz);
      lRingOuter.rotation.x = Math.PI / 2.6;
      propsGroup.add(lRingOuter);
      animatedObjects.push({ mesh: lRingOuter, type: 'spinY', speed: 1.15 });

      const lRingInner = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.024, 6, 18), antiqueSlateRingMat);
      lRingInner.position.set(lx, 3.16, lz);
      lRingInner.rotation.x = -Math.PI / 2.8;
      lRingInner.rotation.z = Math.PI / 5;
      propsGroup.add(lRingInner);
      animatedObjects.push({ mesh: lRingInner, type: 'spinY', speed: -1.5 });

      const lOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.17, 0), deepSapphireGem);
      lOrb.position.set(lx, 3.16, lz);
      propsGroup.add(lOrb);
      animatedObjects.push({ mesh: lOrb, type: 'floatObj', baseY: 3.16 });

      // 右前方｜奧術方尖碑（纖細四方錐體 ＋ 側翼石墩 ＋ 3 顆星點水平公轉 ＋ 長紫晶，無圓環）
      const rx = 2.58, rz = 1.84;
      const rBase = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.34, 0.56), deepRockMat);
      rBase.position.set(rx, 0.17, rz);
      rBase.castShadow = true;
      propsGroup.add(rBase);

      [-0.32, 0.32].forEach((bx) => {
        const wing = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.68, 0.28), slateWallMat);
        wing.position.set(rx + bx, 0.48, rz);
        wing.castShadow = true;
        propsGroup.add(wing);
      });

      const rObelisk = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.26, 1.98, 4), ivoryMat);
      rObelisk.position.set(rx, 1.32, rz);
      rObelisk.rotation.y = Math.PI / 4;
      rObelisk.castShadow = true;
      propsGroup.add(rObelisk);

      const rTipCap = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.32, 4), antiqueBrassMat);
      rTipCap.position.set(rx, 2.46, rz);
      rTipCap.rotation.y = Math.PI / 4;
      propsGroup.add(rTipCap);

      addDarkWindow(rx, 1.32, rz + 0.16, 0.08, 0.28);

      const rOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), deepAmethystGem);
      rOrb.scale.set(0.85, 1.85, 0.85);
      rOrb.position.set(rx, 2.94, rz);
      propsGroup.add(rOrb);
      animatedObjects.push({ mesh: rOrb, type: 'floatObj', baseY: 2.94 });

      const rStarOrbit = new THREE.Group();
      rStarOrbit.position.set(rx, 2.94, rz);
      [0, 1, 2].forEach((k) => {
        const ang = (k * Math.PI * 2) / 3;
        const bead = new THREE.Mesh(new THREE.OctahedronGeometry(0.065, 0), antiqueBrassMat);
        bead.position.set(Math.cos(ang) * 0.38, 0, Math.sin(ang) * 0.38);
        rStarOrbit.add(bead);
      });
      propsGroup.add(rStarOrbit);
      animatedObjects.push({ mesh: rStarOrbit, type: 'spinY', speed: 1.65 });

      // 右前緣石製光纜錨墩（穩固接住 18→19 光纜末端，零穿模）
      const anchorBase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.22, 8), deepRockMat);
      anchorBase.position.set(1.36, 0.11, 2.72);
      anchorBase.castShadow = true;
      propsGroup.add(anchorBase);
      const anchorCap = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.08, 8), antiqueBrassMat);
      anchorCap.position.set(1.36, 0.24, 2.72);
      propsGroup.add(anchorCap);

      // 屋脊、老虎窗與鐘面。燈光沿用原來三層窗格的夜間點亮時序。
      block(antiqueBrassMat, -.14, 3.51, -1.04, 2.86,.065,.09);
      block(sandstoneMat, -.14,2.63,-1.04,2.88,.13,1.33);
      for (const x of [-.23,.63]) {
        block(ivoryMat,x,2.9,-.49,.39,.46,.43).castShadow = true;
        detail(new THREE.ConeGeometry(.39,.35,4),slateRoofMat,x,3.28,-.49).rotation.y = Math.PI/4;
        addArchWindow(x,2.92,-.266,.18,.31);
      }
      // 主尖塔的雙層檐口、燈室及星鐘。
      for (const [y,r] of [[4.31,.48],[4.8,.54],[5.25,.4]]) {
        detail(new THREE.CylinderGeometry(r,r*.95,.067,12),antiqueBrassMat,-1.14,y,-.84);
      }
      for (let j=0; j<8; j++) {
        const a = j*Math.PI/4;
        addArchWindow(-1.14+.34*Math.sin(a),4.56,-.84+.34*Math.cos(a),.127,.31,a);
      }
      detail(new THREE.TorusGeometry(.29,.046,5,16),antiqueBrassMat,-1.14,3.81,-.394);
      detail(new THREE.CircleGeometry(.286,16),paneFor(3.81),-1.14,3.81,-.403);
      beam(antiqueBrassMat,-1.14,3.81,-1.14,4.02,-.37,.04);
      beam(antiqueBrassMat,-1.14,3.81,-1,3.87,-.37,.042);
      // 門樓垛口與兩側彩旗。中線保留給主角進出。
      for (const x of [-.54,-.27,0,.27,.54]) block(sandstoneMat,x,2,.6,.17,.21,.17);
      for (const s of [-1,1]) {
        block(antiqueBrassMat,s*1.49,1.455,.23,1.46,.075,.11);
        block(antiqueBrassMat,s*.57,.43,1.54,.075,.48,.075);
        detail(new THREE.OctahedronGeometry(.101),goldMat,s*.57,.71,1.54);
        const flag = s < 0 ? royalBlueFlagMat : crimsonFlagMat;
        block(flag,s*1.51,.99,.276,.21,.7,.055);
        block(antiqueBrassMat,s*1.51,1.34,.28,.29,.06,.065);
        block(antiqueBrassMat,s*1.51,1.02,.317,.105,.105,.025).rotation.z = Math.PI/4;
      }
      for (let j=0; j<5; j++) block(whiteMat,0,.026,1.64+j*.32,1.04,.05,.274);

      // 8. 主塔尖端懸浮王冠星鑽（黃銅與紫晶）
      const crownPivot = new THREE.Group();
      crownPivot.position.set(-1.14, 6.62, -0.84);
      const crown = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), antiqueBrassMat);
      crownPivot.add(crown);
      [0, 1, 2, 3, 4].forEach(k => {
        const ang = (k * Math.PI * 2) / 5;
        const sat = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), deepAmethystGem);
        sat.position.set(Math.cos(ang) * 0.56, 0, Math.sin(ang) * 0.56);
        crownPivot.add(sat);
      });
      propsGroup.add(crownPivot);
      animatedObjects.push({ mesh: crownPivot, type: 'floatObj', baseY: 6.62 });
      animatedObjects.push({ mesh: crownPivot, type: 'spinY', speed: 0.85 });

      // 整體等比例微縮 0.88 倍，與緊緻台座比例更協調
      const castleGroup = new THREE.Group();
      while (propsGroup.children.length > 0) {
        castleGroup.add(propsGroup.children[0]);
      }
      castleGroup.scale.set(0.88, 0.88, 0.88);
      propsGroup.add(castleGroup);
    }
    return mats;
  };

  // 4. 方案 Y｜極克制「單一大塊面」跳格地景（徹底移除瑣碎小物件，僅少數關鍵關卡與聖所點綴 1 組大塊面幾何地景）
  const addRuinsDecor = (ruinsGroup, node, rad) => {
    if (node.id === 19) return [];
    const mats = [];
    const track = (m) => { mats.push(m); return m; };
    const apothem = rad * Math.cos(Math.PI / (node.sides || 6));
    const ringR = apothem * 0.78;

    // 三座知識聖所：極簡一圈外圍弧形石階，凸顯聖所尊榮感
    if (node.kind === 'shrine') {
      const stepMat = track(makeMat(node.sea === 1 ? 0x94a3b8 : node.sea === 2 ? 0x475569 : 0x334155, { roughness: 0.78 }));
      const outerArc = new THREE.Mesh(
        new THREE.CylinderGeometry(apothem * 0.92, apothem * 0.96, 0.07, node.sides * 2, 1, false, Math.PI * 0.65, Math.PI * 1.15),
        stepMat
      );
      outerArc.position.y = 0.035;
      ruinsGroup.add(outerArc);
      return mats;
    }

    if (node.id === 1) {
      // Lv.1 月光花園起點：2 棵極簡低面數幾何柏樹
      const trunkMat = track(makeMat(0x475569, { roughness: 0.85 }));
      const foliageMat = track(makeMat(0x059669, { roughness: 0.7 }));
      [
        { x: -ringR * 0.76, z: -ringR * 0.18, h: 0.60, r: 0.17 },
        { x: -ringR * 0.54, z: -ringR * 0.56, h: 0.42, r: 0.13 }
      ].forEach((tr) => {
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.048, 0.14, 6), trunkMat);
        trunk.position.set(tr.x, 0.07, tr.z);
        ruinsGroup.add(trunk);
        const cone = new THREE.Mesh(new THREE.ConeGeometry(tr.r, tr.h, 7), foliageMat);
        cone.position.set(tr.x, 0.14 + tr.h / 2, tr.z);
        cone.castShadow = true;
        ruinsGroup.add(cone);
      });
    } else if (node.id === 4) {
      // Lv.4 黃金神殿：1 段極簡白大理石 L 形低矮殘垣
      const wallMat = track(makeMat(0xe2e8f0, { roughness: 0.72 }));
      const capMat = track(makeMat(node.trimColor, { metalness: 0.3 }));
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.34, 0.16), wallMat);
      wall.position.set(ringR * 0.56, 0.17, -ringR * 0.46);
      wall.rotation.y = -0.45;
      wall.castShadow = true;
      ruinsGroup.add(wall);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.20), capMat);
      cap.position.set(ringR * 0.48, 0.38, -ringR * 0.50);
      cap.rotation.y = -0.45;
      ruinsGroup.add(cap);
    } else if (node.id === 7) {
      // Lv.7 星象迴廊起點：1 道極簡斜插發光星軌弧環
      const stoneMat = track(makeMat(0xcbd5e1, { roughness: 0.72 }));
      const glowMat = track(makeMat(node.color, { emissive: node.color, emissiveIntensity: 0.5 }));
      const arc = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.055, 6, 16, Math.PI * 0.62), stoneMat);
      arc.position.set(-ringR * 0.56, 0.16, -ringR * 0.14);
      arc.rotation.set(0, 0.72, -0.22);
      arc.castShadow = true;
      ruinsGroup.add(arc);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.026, 5, 16, Math.PI * 0.52), glowMat);
      rim.position.copy(arc.position);
      rim.rotation.copy(arc.rotation);
      ruinsGroup.add(rim);
    } else if (node.id === 11) {
      // Lv.11 正負傳送帶：1 座極簡黃銅天文望遠鏡
      const tripodMat = track(makeMat(0x475569, { roughness: 0.78 }));
      const brassMat = track(makeMat(0xfbbf24, { emissive: 0xd97706, emissiveIntensity: 0.38, metalness: 0.35 }));
      const tx = -ringR * 0.70, tz = -ringR * 0.16;
      const tripod = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.19, 0.36, 3), tripodMat);
      tripod.position.set(tx, 0.18, tz);
      ruinsGroup.add(tripod);
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.088, 0.54, 8), brassMat);
      tube.position.set(tx + 0.04, 0.45, tz - 0.04);
      tube.rotation.set(Math.PI / 3.4, 0, -0.35);
      tube.castShadow = true;
      ruinsGroup.add(tube);
    } else if (node.id === 14) {
      // Lv.14 極坐標定位儀：1 簇雙支夜光紫藍水晶
      const c1Mat = track(makeMat(0xc084fc, { emissive: 0x9333ea, emissiveIntensity: 0.72, roughness: 0.28 }));
      const c2Mat = track(makeMat(0x38bdf8, { emissive: 0x0284c7, emissiveIntensity: 0.65, roughness: 0.28 }));
      const c1 = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), c1Mat);
      c1.scale.set(0.85, 2.5, 0.85);
      c1.position.set(-ringR * 0.72, 0.28, -ringR * 0.18);
      c1.rotation.z = -0.18;
      ruinsGroup.add(c1);
      const c2 = new THREE.Mesh(new THREE.OctahedronGeometry(0.10, 0), c2Mat);
      c2.scale.set(0.85, 2.0, 0.85);
      c2.position.set(-ringR * 0.56, 0.18, -ringR * 0.36);
      c2.rotation.z = 0.22;
      ruinsGroup.add(c2);
    } else if (node.id === 18) {
      // Lv.18 暗夜燈塔測繪師：2 塊大氣深色海岸礁岩
      const rockDark = track(makeMat(0x1e293b, { roughness: 0.86 }));
      const rockMid = track(makeMat(0x334155, { roughness: 0.82 }));
      [
        { x: -ringR * 0.72, z: -ringR * 0.12, r: 0.28, m: rockDark },
        { x: ringR * 0.64,  z: -ringR * 0.38, r: 0.24, m: rockMid }
      ].forEach((rk) => {
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(rk.r, 0), rk.m);
        rock.scale.set(1.3, 0.64, 1.05);
        rock.position.set(rk.x, rk.r * 0.44, rk.z);
        rock.castShadow = true;
        ruinsGroup.add(rock);
      });
    }

    return mats;
  };

  const islandMeshes = [];
  const nodeObjects = {};

  const createEngravedTexture = (mainText, colorHex = '#f8fafc', isSubtle = false, fontSize = 92, fontFamily = '"Fredoka", "Noto Sans TC", sans-serif', shadowColor = 'rgba(4, 7, 20, 0.65)', shadowOffsetY = 5) => {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 256, 128);

    ctx.font = `900 ${fontSize}px ${fontFamily}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (/^\d+$/.test(mainText)) {
      ctx.fillStyle = 'rgba(8,15,36,0.9)';
      ctx.strokeStyle = '#b3cfee';
      ctx.lineWidth = 3;
      ctx.beginPath();
      [[23,62],[53,6],[203,6],[233,62],[203,117],[53,117]].forEach(([x,y])=>ctx.lineTo(x,y));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = shadowColor;
    ctx.fillText(mainText, 128, 58 + shadowOffsetY);

    ctx.fillStyle = colorHex;
    ctx.globalAlpha = isSubtle ? 0.55 : 0.96;
    ctx.fillText(mainText, 128, 58);

    ctx.fillRect(82, 112, 92, 5);

    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    return tex;
  };

  HEX_NODES_3D.forEach((node, idx) => {
    const group = new THREE.Group();
    const rad = BASE_RADIUS * node.radScale;
    const pillarH = node.pillarH;

    group.position.set(node.x, node.y, node.z);

    const bodyGeo = new THREE.CylinderGeometry(rad, rad * 0.91, pillarH, node.sides);
    const bodyMat = new THREE.MeshStandardMaterial({
      color: node.baseColor, roughness: 0.62, flatShading: true
    });
    const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
    bodyMesh.position.y = -pillarH / 2;
    bodyMesh.rotation.y = node.rot;
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    group.add(bodyMesh);

    const isFinalBoss = node.id === 19;
    const engraveText = node.kind === 'shrine'
      ? (node.id === 'shrine_1' ? '❖ I' : node.id === 'shrine_2' ? '❖ II' : '❖ III')
      : isFinalBoss ? 'Ω' : String(node.id).padStart(2, '0');
    const isShrineNode = node.kind === 'shrine';
    const apothem = rad * Math.cos(Math.PI / node.sides);
    let plaqueMat = null;
    if (isShrineNode) {
      // 聖所專屬：無框亮金立體浮雕字（保留大理石純淨柱面，直接鑲嵌放大版立體金屬字）
      const cvs = document.createElement('canvas');
      cvs.width = 512;
      cvs.height = 256;
      const ctx = cvs.getContext('2d');
      ctx.clearRect(0, 0, 512, 256);

      ctx.font = '900 136px "Georgia", "Noto Sans TC", serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      // 1) 右下微立體投影（增加貼合柱面的凸起厚度感）
      ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
      ctx.fillText(engraveText, 260, 122);

      // 2) 深古銅立體描邊（在淺大理石上拉出銳利輪廓）
      ctx.lineJoin = 'round';
      ctx.lineWidth = 7;
      ctx.strokeStyle = 'rgba(120, 53, 15, 0.82)';
      ctx.strokeText(engraveText, 256, 116);

      // 3) 暖亮金漸層金屬字面
      const txtGrad = ctx.createLinearGradient(0, 48, 0, 184);
      txtGrad.addColorStop(0, '#fffbeb');
      txtGrad.addColorStop(0.28, '#fde047');
      txtGrad.addColorStop(0.62, '#d97706');
      txtGrad.addColorStop(0.88, '#f59e0b');
      txtGrad.addColorStop(1, '#fef08a');
      ctx.fillStyle = txtGrad;
      ctx.fillText(engraveText, 256, 116);

      // 4) 下方極細漸層金底線（與其他關卡銘牌語彙統一）
      const lineGrad = ctx.createLinearGradient(140, 0, 372, 0);
      lineGrad.addColorStop(0, 'rgba(217, 119, 6, 0)');
      lineGrad.addColorStop(0.25, '#b45309');
      lineGrad.addColorStop(0.5, '#fde047');
      lineGrad.addColorStop(0.75, '#b45309');
      lineGrad.addColorStop(1, 'rgba(217, 119, 6, 0)');
      ctx.fillStyle = lineGrad;
      ctx.fillRect(140, 206, 232, 7);

      const metalTex = new THREE.CanvasTexture(cvs);
      metalTex.needsUpdate = true;

      plaqueMat = new THREE.MeshStandardMaterial({
        map: metalTex,
        transparent: true,
        depthWrite: false,
        metalness: 0.68,
        roughness: 0.24,
        emissiveMap: metalTex,
        emissive: 0xfde68a,
        emissiveIntensity: 0.16,
        side: THREE.FrontSide
      });
      const plaqueFace = new THREE.Mesh(
        new THREE.PlaneGeometry(1.94, 0.97),
        plaqueMat
      );
      plaqueFace.position.set(0, -0.66, apothem + 0.04);
      group.add(plaqueFace);
    } else {
      const plaqueTex = createEngravedTexture(
        engraveText,
        isFinalBoss ? '#fde047' : '#f8fafc',
        Boolean(node.isPlaceholder) && !isFinalBoss,
        isFinalBoss ? 116 : 100,
        isFinalBoss ? '"Georgia", "Times New Roman", serif' : '"Fredoka", "Noto Sans TC", sans-serif'
      );
      plaqueMat = new THREE.MeshBasicMaterial({
        map: plaqueTex, transparent: true, depthWrite: false, side: THREE.FrontSide
      });
      const plaqueMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(isFinalBoss ? 2.46 : 1.54, isFinalBoss ? 1.23 : 0.77),
        plaqueMat
      );
      plaqueMesh.position.set(0, isFinalBoss ? -0.84 : -0.58, apothem + 0.03);
      // 在半透明光橋之後畫關號。只有銘牌輪廓內的橋光變淡，仍由實體地形遮擋。
      if (!isFinalBoss) plaqueMesh.renderOrder = 1;
      group.add(plaqueMesh);
    }

    const tipH = rad * 1.15;
    const tipGeo = new THREE.CylinderGeometry(rad * 0.91, rad * 0.12, tipH, node.sides);
    const tipMat = new THREE.MeshStandardMaterial({
      color: 0x273659, roughness: 0.85, flatShading: true
    });
    const tipMesh = new THREE.Mesh(tipGeo, tipMat);
    tipMesh.rotation.y = node.rot;
    tipMesh.position.y = -pillarH - tipH / 2;
    group.add(tipMesh);

    const trimH = 0.18;
    const trimGeo = new THREE.CylinderGeometry(rad * 1.055, rad * 0.99, trimH, node.sides);
    const trimMat = new THREE.MeshStandardMaterial({
      color: node.trimColor, roughness: 0.4, flatShading: true
    });
    const trimMesh = new THREE.Mesh(trimGeo, trimMat);
    trimMesh.position.y = trimH / 2;
    trimMesh.rotation.y = node.rot;
    trimMesh.castShadow = true;
    trimMesh.receiveShadow = true;
    group.add(trimMesh);

    const topH = 0.18;
    const topGeo = new THREE.CylinderGeometry(rad * 0.99, rad * 1.03, topH, node.sides);
    const topMat = new THREE.MeshStandardMaterial({
      color: node.color, roughness: 0.48, flatShading: true
    });
    const topMesh = new THREE.Mesh(topGeo, topMat);
    topMesh.position.y = trimH + topH / 2;
    topMesh.rotation.y = node.rot;
    topMesh.castShadow = true;
    topMesh.receiveShadow = true;
    group.add(topMesh);

    const surfaceY = trimH + topH;
    // 以同材質合併台座鑲邊和底部晶簇，不為每一顆水晶增加繪製呼叫。
    const jewels = new THREE.Group();
    const mineral = makeMat([0, 0x6bd3bb, 0x7bb2ee, 0xb69afa, 0xf1c16b][node.sea] || 0x88b2df,
      { roughness:0.32, metalness:0.18 });
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(rad*.932,rad*.92,.09,node.sides,true).toNonIndexed(),mineral);
    belt.position.y = -pillarH + .18;
    belt.rotation.y = node.rot;
    jewels.add(belt);
    const cut = new THREE.OctahedronGeometry(1);
    for (let j=0;j<6;j++) {
      const a = Math.PI*j/3 + node.rot;
      const shard = new THREE.Mesh(cut,mineral);
      const length = rad * (.26 + .13 * ((idx+j)%3));
      shard.position.set(Math.cos(a)*rad*.56,-pillarH-tipH*.39,Math.sin(a)*rad*.56);
      shard.scale.set(.18,length,.18);
      shard.rotation.y = a;
      jewels.add(shard);
    }
    mergeStaticParts(jewels);
    group.add(jewels);
    const props = new THREE.Group();
    props.position.y = surfaceY;
    const coreProps = new THREE.Group();
    const coreScale = node.id === 19
      ? 0.95
      : node.kind === 'shrine'
      ? 0.64
      : node.id === 18
      ? 0.61
      : 0.68;
    coreProps.scale.setScalar(coreScale);
    const coreMats = decorateNode(coreProps, node);
    props.add(coreProps);

    const ruinsProps = new THREE.Group();
    const ruinsMats = addRuinsDecor(ruinsProps, node, rad);
    props.add(ruinsProps);
    const propMats = [...coreMats, ...ruinsMats];
    group.add(props);

    group.updateMatrixWorld(true);
    const propBox = new THREE.Box3().setFromObject(props);
    const propTopY = (!propBox.isEmpty() && isFinite(propBox.max.y))
      ? Math.max(0, propBox.max.y - (node.y + surfaceY))
      : 0.8;

    // 還原原本精巧三鑽（半徑 0.115、無暗槽底座）
    const starLamps = [];
    if (node.kind === 'level' && !node.isPlaceholder) {
      [-0.36, 0, 0.36].forEach((ang) => {
        const lampMat = new THREE.MeshStandardMaterial({
          color: 0x334155,
          emissive: 0x000000,
          emissiveIntensity: 0,
          roughness: 0.25,
          flatShading: true
        });
        const lampGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.115, 0), lampMat);
        lampGem.scale.set(1.0, 1.35, 1.0);
        const rimR = rad * 0.88;
        lampGem.position.set(
          Math.sin(ang) * rimR,
          surfaceY + 0.11,
          Math.cos(ang) * rimR
        );
        group.add(lampGem);
        starLamps.push({ mesh: lampGem, mat: lampMat });
      });
    }

    mergeStaticParts(props, new Set(animatedObjects.map(item => item.mesh)));
    // 所有台柱（包含雲端聖堡 id: 19）皆納入可點擊射線檢測
    group.traverse((child) => {
      if (child.isMesh) {
        child.userData.nodeId = node.id;
        islandMeshes.push(child);
      }
    });

    scene.add(group);
    nodeObjects[node.id] = {
      node, group, rad, mineral, bodyMat, trimMat, topMesh, propMats, plaqueMat, starLamps,
      surfaceY, baseY: node.y, propTopY,
      focusPoint: new THREE.Vector3(node.x, node.y + 0.6, node.z),
      phaseOffset: idx * 0.65
    };
  });

  return { animatedObjects, islandMeshes, nodeObjects, createEngravedTexture };
};

export { createBuildings };
