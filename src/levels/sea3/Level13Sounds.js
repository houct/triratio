import { audio } from '../../core/AudioEngine.js';

export const playFirewallLock = () => {
  if (!audio.sfxEnabled || audio.classroomMode) return;
  if (audio?.ctx && audio.ctx.state === 'running') {
    try {
      const ctx = audio.ctx;
      const now = ctx.currentTime;
      // 低頻滑門合攏氣壓聲
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(58, now + 0.16);
      g.gain.setValueAtTime(0.085, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
      osc.connect(g); g.connect(audio.getSfxDest());
      osc.start(now); osc.stop(now + 0.18);
      // 末尾重金屬落鎖「咔嗒」
      const clickOsc = ctx.createOscillator();
      const clickG = ctx.createGain();
      clickOsc.type = 'square';
      clickOsc.frequency.setValueAtTime(520, now + 0.15);
      clickOsc.frequency.exponentialRampToValueAtTime(190, now + 0.2);
      clickG.gain.setValueAtTime(0.06, now + 0.15);
      clickG.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
      clickOsc.connect(clickG); clickG.connect(audio.getSfxDest());
      clickOsc.start(now + 0.15); clickOsc.stop(now + 0.22);
    } catch (_) {}
  }
};

export const playKeypadSlide = (retract = false) => {
  if (!audio.sfxEnabled || audio.classroomMode) return;
  if (audio?.ctx && audio.ctx.state === 'running') {
    try {
      const ctx = audio.ctx;
      const now = ctx.currentTime;
      // 滑蓋滑軌高通白噪音「唰」
      const bufLen = Math.floor(ctx.sampleRate * 0.12);
      const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufLen; i++) {
        const env = Math.sin((i / bufLen) * Math.PI);
        data[i] = (Math.random() * 2 - 1) * env * 0.65;
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(retract ? 2400 : 1500, now);
      filter.frequency.exponentialRampToValueAtTime(retract ? 1200 : 2800, now + 0.12);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.095, now);
      src.connect(filter); filter.connect(g); g.connect(audio.getSfxDest());
      src.start(now);
      // 滑蓋到位彈簧「喀」
      const snap = ctx.createOscillator();
      const snapG = ctx.createGain();
      snap.type = 'sine';
      snap.frequency.setValueAtTime(retract ? 620 : 900, now + 0.12);
      snap.frequency.exponentialRampToValueAtTime(retract ? 360 : 540, now + 0.165);
      snapG.gain.setValueAtTime(0.075, now + 0.12);
      snapG.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
      snap.connect(snapG); snapG.connect(audio.getSfxDest());
      snap.start(now + 0.12); snap.stop(now + 0.175);
    } catch (_) {}
  }
};

export const playToggleTone = (isTurningOn) => {
  if (audio.classroomMode) return;
  audio.play(isTurningOn ? 640 : 370, 'triangle', 0.065, 0.065);
};

export const playHatchOpen = () => {
  if (!audio.sfxEnabled || audio.classroomMode) return;
  if (audio?.ctx) {
    try {
      const ctx = audio.ctx;
      if (ctx.state === 'suspended') ctx.resume();
      const now = ctx.currentTime;
      // 1. 雙短高音解鎖「嗶嗶」
      [0, 0.085].forEach((offset, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(i === 0 ? 880 : 1175, now + offset);
        g.gain.setValueAtTime(0.11, now + offset);
        g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.08);
        osc.connect(g); g.connect(audio.getSfxDest());
        osc.start(now + offset); osc.stop(now + offset + 0.085);
      });
      // 2. 電影級高壓氣閘洩壓「嘶——」氣流白噪音（0.36s 對齊氣閘門滑開瞬間）
      const hissLen = Math.floor(ctx.sampleRate * 0.48);
      const hissBuf = ctx.createBuffer(1, hissLen, ctx.sampleRate);
      const hissData = hissBuf.getChannelData(0);
      for (let i = 0; i < hissLen; i++) {
        const t = i / hissLen;
        hissData[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, 1.5);
      }
      const hissSrc = ctx.createBufferSource();
      hissSrc.buffer = hissBuf;
      const hissFilter = ctx.createBiquadFilter();
      hissFilter.type = 'bandpass';
      hissFilter.frequency.setValueAtTime(3200, now + 0.36);
      hissFilter.frequency.exponentialRampToValueAtTime(1100, now + 0.84);
      hissFilter.Q.value = 1.2;
      const hissGain = ctx.createGain();
      hissGain.gain.setValueAtTime(0.18, now + 0.36);
      hissGain.gain.exponentialRampToValueAtTime(0.001, now + 0.84);
      hissSrc.connect(hissFilter); hissFilter.connect(hissGain); hissGain.connect(audio.getSfxDest());
      hissSrc.start(now + 0.36);
      // 3. 低頻重金屬滑軌慣性滑開聲（0.38s 對齊重門滑動）
      const slideOsc = ctx.createOscillator();
      const slideGain = ctx.createGain();
      slideOsc.type = 'sawtooth';
      slideOsc.frequency.setValueAtTime(135, now + 0.38);
      slideOsc.frequency.exponentialRampToValueAtTime(56, now + 0.96);
      slideGain.gain.setValueAtTime(0.06, now + 0.38);
      slideGain.gain.exponentialRampToValueAtTime(0.001, now + 0.98);
      slideOsc.connect(slideGain); slideGain.connect(audio.getSfxDest());
      slideOsc.start(now + 0.38); slideOsc.stop(now + 1.0);
      return;
    } catch (_) {}
  }
  audio.sfxBonus();
};

export const playWireSnip = () => {
  if (!audio.sfxEnabled || audio.classroomMode) return;
  if (audio?.ctx) {
    try {
      const ctx = audio.ctx;
      if (ctx.state === 'suspended') ctx.resume();
      const now = ctx.currentTime;
      const bufLen = Math.floor(ctx.sampleRate * 0.065);
      const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufLen; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufLen * 0.25));
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = 1800;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.24, now);
      src.connect(filter); filter.connect(g); g.connect(audio.getSfxDest());
      src.start(now);
    } catch (_) {}
  }
};

export const playChipLatch = () => {
  if (!audio.sfxEnabled || audio.classroomMode) return;
  if (audio?.ctx && audio.ctx.state === 'running') {
    try {
      const ctx = audio.ctx;
      const now = ctx.currentTime;
      // 晶片橫飛至插槽並於 0.36s 垂直重壓「咔噠！」鎖扣聲
      const snapOsc = ctx.createOscillator();
      const snapG = ctx.createGain();
      snapOsc.type = 'square';
      snapOsc.frequency.setValueAtTime(680, now + 0.36);
      snapOsc.frequency.exponentialRampToValueAtTime(180, now + 0.42);
      snapG.gain.setValueAtTime(0.09, now + 0.36);
      snapG.gain.exponentialRampToValueAtTime(0.001, now + 0.43);
      snapOsc.connect(snapG); snapG.connect(audio.getSfxDest());
      snapOsc.start(now + 0.36); snapOsc.stop(now + 0.44);
    } catch (_) {}
  }
};
