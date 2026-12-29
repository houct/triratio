import { useEffect, useRef } from 'react';
import { audio } from '../../core/AudioEngine.js';
import { judgeDrone, judgePolarAim } from './Level14Questions.js';

export const lv14FormatLive = (n) => {
  if (Math.abs(n) < 0.05) return '0';
  const r = Math.round(n * 10) / 10;
  return Number.isInteger(r) ? `${r}` : r.toFixed(1);
};

// 進場與出擊共用同一套生命週期。切題、重玩和離開時清掉尚未完成的動畫與結果回呼。
export function useFlightAnimations({ reduceMotion, setShipAnim, setDroneAnim, setEnemyAnim, setEnemyCloaked }) {
  const stopMotor = useRef(null);
  const animTimersRef = useRef([]);
  const shipRafRef = useRef(null);
  const droneRafRef = useRef(null);

  const ANGULAR_SPEED = 105; // 度 / 秒
  const LINEAR_SPEED = 2.2;  // 單位 / 秒

  const clearAllAnims = () => {
    stopMotor.current?.();
    stopMotor.current = null;
    animTimersRef.current.forEach(id => clearTimeout(id));
    animTimersRef.current = [];
    if (shipRafRef.current) { cancelAnimationFrame(shipRafRef.current); shipRafRef.current = null; }
    if (droneRafRef.current) { cancelAnimationFrame(droneRafRef.current); droneRafRef.current = null; }
  };
  const addAnimTimer = (fn, ms) => {
    const id = setTimeout(() => {
      animTimersRef.current = animTimersRef.current.filter(timer => timer !== id);
      fn();
    }, ms);
    animTimersRef.current.push(id);
  };

  useEffect(() => () => clearAllAnims(), []);

  // ===== 極轉直開場動畫：飛船 ① 等角速度轉向 θ (105°/s) → 停頓 (320ms) → ② 等線速度推進 r (2.2/s) =====
  const runShipIntro = (q) => {
    if (!q || q.mode !== 'polar2rect') return;
    if (shipRafRef.current) cancelAnimationFrame(shipRafRef.current);
    const TURN_MS = q.deg > 0 ? Math.max(240, (q.deg / ANGULAR_SPEED) * 1000) : 0;
    const PAUSE_MS = 320;
    const THRUST_MS = (q.r / LINEAR_SPEED) * 1000;
    const startAt = performance.now();
    let thrustSoundPlayed = false;

    setShipAnim({ stage: TURN_MS > 0 ? 'turning' : 'pause', deg: 0, r: 0 });
    const step = (now) => {
      const el = reduceMotion ? Infinity : now - startAt;
      if (el < TURN_MS) {
        const t = el / TURN_MS;
        setShipAnim({ stage: 'turning', deg: q.deg * t, r: 0 });
        shipRafRef.current = requestAnimationFrame(step);
      } else if (el < TURN_MS + PAUSE_MS) {
        setShipAnim({ stage: 'pause', deg: q.deg, r: 0 });
        shipRafRef.current = requestAnimationFrame(step);
      } else if (el < TURN_MS + PAUSE_MS + THRUST_MS) {
        if (!thrustSoundPlayed) {
          thrustSoundPlayed = true;
          stopMotor.current = audio.sfxRocketThrust(THRUST_MS / 1000);
        }
        const t = (el - TURN_MS - PAUSE_MS) / THRUST_MS;
        setShipAnim({ stage: 'thrusting', deg: q.deg, r: q.r * t });
        shipRafRef.current = requestAnimationFrame(step);
      } else {
        setShipAnim({ stage: 'parked', deg: q.deg, r: q.r });
        shipRafRef.current = null;
      }
    };
    shipRafRef.current = requestAnimationFrame(step);
  };

  // ===== 直轉極開場三幕劇：① 帝國戰艦畫面外迫近 → ② 軍機雷達高速貫穿掠過掃描 X → ③ 高速貫穿掠過掃描 Y =====
  const runEnemyScan = (q) => {
    if (!q || q.mode !== 'rect2polar') return;
    if (droneRafRef.current) cancelAnimationFrame(droneRafRef.current);
    setEnemyCloaked(false);

    const vr = q.r <= 4 ? 5.2 : 7.4;
    const angleRad = (q.deg * Math.PI) / 180;
    const startR = vr * 1.48;
    const sx = startR * Math.cos(angleRad);
    const sy = startR * Math.sin(angleRad);
    const tx = q.nx, ty = q.ny;
    const maxSweep = vr * 1.18; // 一路貫穿掃出畫面邊緣
    const dirX = tx >= 0 ? 1 : -1;
    const dirY = ty >= 0 ? 1 : -1;

    const APPROACH_MS = 760;
    const SCAN_X_MS = 540;
    const PAUSE_MS = 180;
    const SCAN_Y_MS = 540;

    const easeOut = (t) => 1 - Math.pow(1 - t, 3);
    const startAt = performance.now();
    let pingedX = false;
    let pingedY = false;

    if (!reduceMotion) audio.sfxBattleshipWarp();
    setEnemyAnim({ stage: 'approaching', x: sx, y: sy, scanX: 0, scanY: 0, pingX: false, pingY: false });

    const step = (now) => {
      const el = reduceMotion ? Infinity : now - startAt;
      if (el < APPROACH_MS) {
        const t = easeOut(el / APPROACH_MS);
        setEnemyAnim({
          stage: 'approaching',
          x: sx + (tx - sx) * t,
          y: sy + (ty - sy) * t,
          scanX: 0, scanY: 0, pingX: false, pingY: false
        });
        droneRafRef.current = requestAnimationFrame(step);
      } else if (el < APPROACH_MS + SCAN_X_MS) {
        const t = (el - APPROACH_MS) / SCAN_X_MS;
        const curScanX = dirX * maxSweep * t;
        const passed = Math.abs(curScanX) >= Math.abs(tx);
        if (passed && !pingedX) {
          pingedX = true;
          audio.sfxThrottleStep(8);
        }
        setEnemyAnim({
          stage: 'scanX',
          x: tx, y: ty,
          scanX: curScanX, scanY: 0,
          pingX: passed, pingY: false
        });
        droneRafRef.current = requestAnimationFrame(step);
      } else if (el < APPROACH_MS + SCAN_X_MS + PAUSE_MS) {
        setEnemyAnim({
          stage: 'pauseScan',
          x: tx, y: ty,
          scanX: dirX * maxSweep, scanY: 0,
          pingX: true, pingY: false
        });
        droneRafRef.current = requestAnimationFrame(step);
      } else if (el < APPROACH_MS + SCAN_X_MS + PAUSE_MS + SCAN_Y_MS) {
        const t = (el - APPROACH_MS - SCAN_X_MS - PAUSE_MS) / SCAN_Y_MS;
        const curScanY = dirY * maxSweep * t;
        const passed = Math.abs(curScanY) >= Math.abs(ty);
        if (passed && !pingedY) {
          pingedY = true;
          audio.sfxRadarScan();
        }
        setEnemyAnim({
          stage: 'scanY',
          x: tx, y: ty,
          scanX: dirX * maxSweep, scanY: curScanY,
          pingX: true, pingY: passed
        });
        droneRafRef.current = requestAnimationFrame(step);
      } else {
        setEnemyAnim({
          stage: 'locked',
          x: tx, y: ty,
          scanX: dirX * maxSweep, scanY: dirY * maxSweep,
          pingX: true, pingY: true
        });
        droneRafRef.current = null;
        if (q.stealth) {
          addAnimTimer(() => setEnemyCloaked(true), 680);
        }
      }
    };
    droneRafRef.current = requestAnimationFrame(step);
  };

  // ===== 極轉直：無人機等線速度 (2.2 單位/s) 兩段折線飛行 =====
  const launchDrone = (question, xStr, yStr, onResult) => {
    if (!question) return;
    if (droneRafRef.current) cancelAnimationFrame(droneRafRef.current);
    const result = judgeDrone(question, xStr, yStr);
    const { tx, ty } = result;

    const hasX = Math.abs(tx) > 0.01;
    const hasY = Math.abs(ty) > 0.01;
    const X_MS = hasX ? (Math.abs(tx) / LINEAR_SPEED) * 1000 : 0;
    const TURN_PAUSE_MS = (hasX && hasY) ? 300 : 0;
    const Y_MS = hasY ? (Math.abs(ty) / LINEAR_SPEED) * 1000 : 0;

    if (!reduceMotion) stopMotor.current = audio.sfxDroneWhir((hasX ? X_MS : Y_MS) / 1000);

    const startAt = performance.now();
    let turnedBeeped = false;
    let yWhirPlayed = false;

    const step = (now) => {
      const el = reduceMotion ? Infinity : now - startAt;
      if (el < X_MS) {
        const t = el / X_MS;
        const cx = tx * t;
        setDroneAnim({ x: cx, y: 0, trail: [[0, 0], [cx, 0]], label: `(${lv14FormatLive(cx)}, 0)`, active: true, done: false });
        droneRafRef.current = requestAnimationFrame(step);
      } else if (el < X_MS + TURN_PAUSE_MS) {
        if (!turnedBeeped) { turnedBeeped = true; audio.sfxClick(); }
        setDroneAnim({ x: tx, y: 0, trail: [[0, 0], [tx, 0]], label: `(${xStr}, 0)`, active: true, done: false });
        droneRafRef.current = requestAnimationFrame(step);
      } else if (el < X_MS + TURN_PAUSE_MS + Y_MS) {
        if (hasX && !yWhirPlayed) { yWhirPlayed = true; stopMotor.current = audio.sfxDroneWhir(Y_MS / 1000); }
        const t = (el - X_MS - TURN_PAUSE_MS) / Y_MS;
        const cy = ty * t;
        const tr = hasX ? [[0, 0], [tx, 0], [tx, cy]] : [[0, 0], [0, cy]];
        setDroneAnim({ x: tx, y: cy, trail: tr, label: `(${xStr}, ${lv14FormatLive(cy)})`, active: true, done: false });
        droneRafRef.current = requestAnimationFrame(step);
      } else {
        const tr = hasX && hasY ? [[0, 0], [tx, 0], [tx, ty]] : [[0, 0], [tx, ty]];
        setDroneAnim({ x: tx, y: ty, trail: tr, label: `(${xStr}, ${yStr})`, active: true, done: true });
        droneRafRef.current = null;
        addAnimTimer(() => onResult(result), 160);
      }
    };
    droneRafRef.current = requestAnimationFrame(step);
  };

  // ===== 直轉極：按下「⚡ 開火」才轉砲 ① 等角速度轉向 aimDeg → 蓄力 → ② 轟出飛彈等線速度推進 aimR =====
  const fire = (question, aimDeg, aimR, onResult) => {
    setEnemyCloaked(false);
    const TURN_MS = aimDeg > 0 ? Math.max(220, (aimDeg / ANGULAR_SPEED) * 1000) : 0;
    const PAUSE_MS = 220;
    const THRUST_MS = (aimR / LINEAR_SPEED) * 1000;
    const startAt = performance.now();
    let thrustPlayed = false;

    const result = judgePolarAim(question, aimDeg, aimR);

    const step = (now) => {
      const el = reduceMotion ? Infinity : now - startAt;
      if (el < TURN_MS) {
        const t = el / TURN_MS;
        setShipAnim({ stage: 'turning', deg: aimDeg * t, r: 0 });
        shipRafRef.current = requestAnimationFrame(step);
      } else if (el < TURN_MS + PAUSE_MS) {
        setShipAnim({ stage: 'pause', deg: aimDeg, r: 0 });
        shipRafRef.current = requestAnimationFrame(step);
      } else if (el < TURN_MS + PAUSE_MS + THRUST_MS) {
        if (!thrustPlayed) {
          thrustPlayed = true;
          audio.sfxRailgunFire();
        }
        const t = (el - TURN_MS - PAUSE_MS) / THRUST_MS;
        setShipAnim({ stage: 'thrusting', deg: aimDeg, r: aimR * t });
        shipRafRef.current = requestAnimationFrame(step);
      } else {
        setShipAnim({ stage: 'parked', deg: aimDeg, r: aimR });
        shipRafRef.current = null;
        addAnimTimer(() => onResult(result), 140);
      }
    };
    shipRafRef.current = requestAnimationFrame(step);
  };

  return { clearAllAnims, addAnimTimer, runShipIntro, runEnemyScan, launchDrone, fire };
}
