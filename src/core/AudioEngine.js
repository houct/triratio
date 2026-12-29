const AUDIO_PREFS_KEY = 'trig_audio_prefs_v1';

const mapThemes = {
  // 第一聖域・月光花園（溫暖 C 大調五聲）
  1: {
    roots:  [130.81, 110.0, 87.31, 98.0,   87.31, 98.0, 164.81, 110.0],
    fifths: [196.0,  164.81, 130.81, 146.83, 130.81, 146.83, 246.94, 164.81],
    melody: [
      523.25, 0, 659.25, 587.33, 0, 440.0, 523.25, 0,
      392.0, 0, 523.25, 0, 587.33, 659.25, 0, 440.0,
      349.23, 0, 440.0, 523.25, 0, 659.25, 587.33, 0,
      392.0, 440.0, 0, 587.33, 523.25, 0, 392.0, 0,
      // B 段高音星鈴延伸
      659.25, 0, 783.99, 659.25, 0, 587.33, 523.25, 0,
      587.33, 0, 659.25, 783.99, 0, 880.0, 783.99, 0,
      659.25, 0, 523.25, 587.33, 0, 440.0, 392.0, 0,
      440.0, 0, 523.25, 0, 587.33, 0, 523.25, 0
    ]
  },
  // 第二聖域・星象迴廊（空靈 D Dorian 星空感）
  2: {
    roots:  [146.83, 130.81, 98.0, 110.0,  98.0, 110.0, 130.81, 146.83],
    fifths: [220.0,  196.0,  146.83, 164.81, 146.83, 164.81, 196.0, 220.0],
    melody: [
      587.33, 0, 659.25, 783.99, 0, 659.25, 523.25, 0,
      440.0, 0, 587.33, 0, 659.25, 783.99, 0, 587.33,
      392.0, 0, 493.88, 587.33, 0, 659.25, 587.33, 0,
      440.0, 523.25, 0, 587.33, 440.0, 0, 392.0, 0,
      // B 段星空泛音
      783.99, 0, 880.0, 783.99, 0, 659.25, 587.33, 0,
      659.25, 0, 783.99, 880.0, 0, 987.77, 880.0, 0,
      783.99, 0, 659.25, 587.33, 0, 523.25, 440.0, 0,
      523.25, 0, 587.33, 0, 659.25, 0, 587.33, 0
    ]
  },
  // 第三聖域・幻夜秘境（深邃神祕 A 小調水晶夜色）
  3: {
    roots:  [110.0, 87.31, 73.42, 82.41,   87.31, 98.0, 82.41, 110.0],
    fifths: [164.81, 130.81, 110.0, 123.47, 130.81, 146.83, 123.47, 164.81],
    melody: [
      440.0, 0, 523.25, 659.25, 0, 587.33, 523.25, 0,
      349.23, 0, 440.0, 0, 523.25, 659.25, 0, 440.0,
      329.63, 0, 392.0, 493.88, 0, 587.33, 523.25, 0,
      329.63, 440.0, 0, 493.88, 440.0, 0, 329.63, 0,
      // B 段幻夜高星光
      659.25, 0, 783.99, 659.25, 0, 523.25, 493.88, 0,
      523.25, 0, 659.25, 783.99, 0, 880.0, 783.99, 0,
      659.25, 0, 587.33, 523.25, 0, 493.88, 440.0, 0,
      392.0, 0, 440.0, 0, 523.25, 0, 440.0, 0
    ]
  }
};

const playThemes = {
  1: {
    bass: [110.0, 87.31, 130.81, 98.0,  87.31, 98.0, 110.0, 98.0],
    chords: [
      [220.0, 261.63, 329.63, 392.0], [174.61, 220.0, 261.63, 349.23],
      [261.63, 329.63, 392.0, 523.25], [196.0, 246.94, 293.66, 392.0],
      [174.61, 220.0, 261.63, 329.63], [196.0, 246.94, 293.66, 349.23],
      [220.0, 261.63, 329.63, 440.0], [196.0, 246.94, 293.66, 392.0]
    ]
  },
  2: {
    bass: [146.83, 123.47, 98.0, 110.0, 98.0, 110.0, 130.81, 110.0],
    chords: [
      [293.66, 349.23, 440.0, 523.25], [246.94, 293.66, 392.0, 493.88],
      [196.0, 246.94, 293.66, 392.0], [220.0, 261.63, 329.63, 440.0],
      [196.0, 246.94, 293.66, 349.23], [220.0, 293.66, 329.63, 440.0],
      [261.63, 329.63, 392.0, 523.25], [220.0, 261.63, 329.63, 392.0]
    ]
  },
  3: {
    bass: [110.0, 98.0, 87.31, 82.41,   87.31, 98.0, 82.41, 110.0],
    chords: [
      [220.0, 261.63, 329.63, 440.0], [196.0, 246.94, 293.66, 392.0],
      [174.61, 220.0, 261.63, 329.63], [164.81, 207.65, 246.94, 329.63],
      [174.61, 220.0, 261.63, 349.23], [196.0, 246.94, 293.66, 392.0],
      [164.81, 196.0, 246.94, 329.63], [220.0, 261.63, 329.63, 392.0]
    ]
  }
};

// 以同一組和弦發展四段樂句。-1 保留休止，讓答題提示有空間。
const patterns = [
  [[0, 1, 2, 3, 2, 1, 2, 3], [0, 2, 1, 3, 2, 3, 1, 2]],
  [[0, 2, -1, 1, 3, 2, -1, 1], [0, 3, 2, -1, 1, 2, 3, -1]],
  [[0, -1, 2, -1, 1, -1, 3, -1], [0, -1, 1, -1, 2, 1, -1, -1]],
  [[0, 1, 3, 2, -1, 1, 2, 1], [3, 2, 1, -1, 2, 1, 0, -1]]
];
const mapTrack = typeof __MAP_TRACK__ === 'string' ? __MAP_TRACK__ : '';

// 離開飛行畫面時讓持續音在 30 ms 內淡出，避免硬切爆音。短提示音維持原排程。
function motorRelease(ctx, endTime, gains, sources) {
  return () => {
    const t = ctx.currentTime;
    if (ctx.state === 'closed' || t >= endTime) return;
    for (const { gain } of gains) {
      if (gain.cancelAndHoldAtTime) gain.cancelAndHoldAtTime(t);
      else {
        const current = gain.value;
        gain.cancelScheduledValues(t);
        gain.setValueAtTime(current, t);
      }
      gain.linearRampToValueAtTime(0, t + 0.03);
    }
    sources.forEach(node => node.stop(Math.min(t + 0.04, endTime)));
  };
}

class AudioEngine {
  constructor() {
    this.ctx = null;
    this.stepNoiseBuf = null;
    this.sfxGain = null;
    this.bgmGain = null;
    this.bgmFilter = null;
    this.bgmScene = 'title';
    this.mapSource = null;
    this.mapBuffer = null;
    this.requestedTrack = false;
    this.isDucked = false;
    this.bgmTimer = null;
    this.nextNoteTime = 0;
    this.bgmStep = 0;

    const saved = this.loadPrefs();
    this.bgmEnabled = saved.bgmEnabled;
    this.bgmVolume = saved.bgmVolume;
    this.sfxEnabled = saved.sfxEnabled;
    this.sfxVolume = saved.sfxVolume;
    this.classroomMode = saved.classroomMode;
    this.lastCue = new Map();

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (!this.ctx) return;
        this.syncBgmTimer();
        if (document.hidden) {
          if (this.ctx.state === 'running') this.ctx.suspend().catch(() => {});
        } else if (this.bgmEnabled || this.sfxEnabled) {
          this.ctx.resume().then(() => {
            if (this.ctx) this.nextNoteTime = this.ctx.currentTime + 0.08;
          }).catch(() => {});
        }
      });
    }
  }

  get enabled() {
    return this.sfxEnabled;
  }

  loadPrefs() {
    const defaults = { classroomMode: false, bgmEnabled: true, bgmVolume: 0.7, sfxEnabled: true, sfxVolume: 0.85 };
    try {
      const raw = window.localStorage.getItem(AUDIO_PREFS_KEY);
      if (!raw) return defaults;
      const p = JSON.parse(raw);
      return {
        bgmEnabled: typeof p.bgmEnabled === 'boolean' ? p.bgmEnabled : defaults.bgmEnabled,
        bgmVolume: typeof p.bgmVolume === 'number' ? Math.min(1, Math.max(0, p.bgmVolume)) : defaults.bgmVolume,
        classroomMode: p.classroomMode === true,
        sfxEnabled: typeof p.sfxEnabled === 'boolean' ? p.sfxEnabled : defaults.sfxEnabled,
        sfxVolume: typeof p.sfxVolume === 'number' ? Math.min(1, Math.max(0, p.sfxVolume)) : defaults.sfxVolume
      };
    } catch (e) {
      return defaults;
    }
  }

  savePrefs() {
    try {
      window.localStorage.setItem(AUDIO_PREFS_KEY, JSON.stringify(this.getPrefs()));
    } catch (e) {}
  }

  getPrefs() {
    return {
      bgmEnabled: this.bgmEnabled,
      bgmVolume: this.bgmVolume,
      classroomMode: this.classroomMode,
      sfxEnabled: this.sfxEnabled,
      sfxVolume: this.sfxVolume
    };
  }

  getSfxDest() {
    return this.sfxGain || (this.ctx ? this.ctx.destination : null);
  }

  syncGains(rampSec = 0.12) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.sfxGain) {
      const targetSfx = this.sfxEnabled ? this.sfxVolume * (this.classroomMode ? 0.58 : 1.35) : 0;
      this.sfxGain.gain.cancelScheduledValues(now);
      this.sfxGain.gain.setValueAtTime(this.sfxGain.gain.value, now);
      this.sfxGain.gain.linearRampToValueAtTime(targetSfx, now + rampSec);
    }
    if (this.bgmGain && this.bgmFilter) {
      const duckMult = this.isDucked ? 0.58 : 1.0;
      const targetBgm = this.bgmEnabled && !this.classroomMode ? this.bgmVolume * 0.13 * duckMult : 0;
      const targetFreq = this.isDucked ? 640 : (this.bgmScene === 'playing' ? 1550 : 1120);
      this.bgmGain.gain.cancelScheduledValues(now);
      this.bgmGain.gain.setValueAtTime(this.bgmGain.gain.value, now);
      this.bgmGain.gain.linearRampToValueAtTime(targetBgm, now + rampSec);
      this.bgmFilter.frequency.cancelScheduledValues(now);
      this.bgmFilter.frequency.setValueAtTime(this.bgmFilter.frequency.value, now);
      this.bgmFilter.frequency.linearRampToValueAtTime(targetFreq, now + rampSec);
    }
  }

  setAudioPrefs(patch) {
    if (typeof patch.classroomMode === 'boolean') this.classroomMode = patch.classroomMode;
    if (typeof patch.bgmEnabled === 'boolean') this.bgmEnabled = patch.bgmEnabled;
    if (typeof patch.bgmVolume === 'number') this.bgmVolume = Math.min(1, Math.max(0, patch.bgmVolume));
    if (typeof patch.sfxEnabled === 'boolean') this.sfxEnabled = patch.sfxEnabled;
    if (typeof patch.sfxVolume === 'number') this.sfxVolume = Math.min(1, Math.max(0, patch.sfxVolume));
    this.savePrefs();
    this.syncGains(0.08);
    this.syncBgmTimer();
  }

  setBgmScene(scene) {
    if (this.bgmScene === scene) return;
    this.bgmScene = scene;
    this.bgmStep = 0;
    if (this.ctx) {
      this.nextNoteTime = this.ctx.currentTime + 0.08;
      this.fadeToNewPhrase();
      this.syncGains(0.45);
      this.syncBgmTimer();
    }
  }

  setBgmSea(seaId = 1) {
    const clamped = seaId === 2 ? 2 : seaId >= 3 ? 3 : 1;
    if (this.bgmSea === clamped) return;
    this.bgmSea = clamped;
    if (this.ctx && !this.mapSource) {
      this.fadeToNewPhrase();
      this.bgmStep -= this.bgmStep % 8;
      this.nextNoteTime = this.ctx.currentTime + 0.08;
    }
  }

  setModalDucking(ducked) {
    if (this.isDucked === ducked) return;
    this.isDucked = ducked;
    this.syncGains(0.28);
  }

  // 合成 1.35 秒立體聲神殿空間殘響（零外部音檔，賦予空靈大廳質感）
  createReverbImpulse(durSec = 1.35, decay = 2.6) {
    const rate = this.ctx.sampleRate;
    const len = Math.floor(rate * durSec);
    const buf = this.ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const env = Math.pow(1 - i / len, decay);
        const white = (Math.random() * 2 - 1);
        lp = lp * 0.72 + white * 0.28; // 溫暖低通高頻吸收
        data[i] = lp * env;
      }
    }
    return buf;
  }

  init() {
    try {
      if (!this.ctx) {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        if (!this.bgmSea) this.bgmSea = 1;

        // 1) 主母線動態防破音壓縮器（避免煙火＋連擊＋BGM 疊加爆音）
        this.masterComp = this.ctx.createDynamicsCompressor();
        this.masterComp.threshold.setValueAtTime(-12, this.ctx.currentTime);
        this.masterComp.knee.setValueAtTime(18, this.ctx.currentTime);
        this.masterComp.ratio.setValueAtTime(4, this.ctx.currentTime);
        this.masterComp.attack.setValueAtTime(0.005, this.ctx.currentTime);
        this.masterComp.release.setValueAtTime(0.16, this.ctx.currentTime);
        this.masterComp.connect(this.ctx.destination);

        // 2) 立體神殿空間殘響總線
        this.reverbNode = this.ctx.createConvolver();
        this.reverbNode.buffer = this.createReverbImpulse(1.35, 2.7);
        this.reverbNode.connect(this.masterComp);

        // 3) SFX 總線（乾聲 ＋ 7% 極細微空間尾韻，保持俐落不扭曲滑音）
        this.sfxGain = this.ctx.createGain();
        this.sfxGain.gain.value = 0;
        this.sfxGain.connect(this.masterComp);
        this.reverbSfxSend = this.ctx.createGain();
        this.reverbSfxSend.gain.setValueAtTime(0.07, this.ctx.currentTime);
        this.sfxGain.connect(this.reverbSfxSend);
        this.reverbSfxSend.connect(this.reverbNode);

        // 4) BGM 總線（溫暖濾波 ＋ 28% 神殿殘響濕聲）
        this.bgmFilter = this.ctx.createBiquadFilter();
        this.bgmFilter.type = 'lowpass';
        this.bgmFilter.frequency.setValueAtTime(1180, this.ctx.currentTime);
        this.bgmFilter.Q.setValueAtTime(0.7, this.ctx.currentTime);

        this.bgmGain = this.ctx.createGain();
        this.bgmGain.gain.setValueAtTime(0, this.ctx.currentTime);
        this.bgmFilter.connect(this.bgmGain);
        this.fadeToNewPhrase();
        this.bgmGain.connect(this.masterComp);
        this.reverbBgmSend = this.ctx.createGain();
        this.reverbBgmSend.gain.setValueAtTime(0.28, this.ctx.currentTime);
        this.bgmGain.connect(this.reverbBgmSend);
        this.reverbBgmSend.connect(this.reverbNode);
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().then(() => {
          if (this.ctx) this.nextNoteTime = Math.max(this.nextNoteTime, this.ctx.currentTime + 0.05);
        }).catch(() => {});
      }
      if (this.ctx && !this.stepNoiseBuf) {
        const len = Math.floor(this.ctx.sampleRate * 0.04);
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) {
          data[i] = Math.random() * 2 - 1;
        }
        this.stepNoiseBuf = buf;
      }
      this.syncGains(0.4);
      this.syncBgmTimer();
    } catch (e) {}
  }

  scheduleBgmTone(freq, startTime, dur, type = 'sine', peakVol = 0.25, attack = 0.04) {
    if (!this.ctx || !this.bgmFilter || !freq) return;
    try {
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, startTime);
      env.gain.setValueAtTime(0.0001, startTime);
      env.gain.linearRampToValueAtTime(peakVol, startTime + Math.min(attack, dur * 0.35));
      env.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);
      osc.connect(env);
      env.connect(this.phraseGain);
      osc.start(startTime);
      osc.stop(startTime + dur + 0.03);
    } catch (e) {}
  }

  // 極輕柔軟木魚／高帽節拍點綴（關卡挑戰專注律動）
  scheduleBgmPerc(t, accent = false) {
    if (!this.ctx || !this.bgmFilter || !this.stepNoiseBuf) return;
    try {
      const src = this.ctx.createBufferSource();
      src.buffer = this.stepNoiseBuf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(accent ? 2600 : 1850, t);
      bp.Q.value = 2.4;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(accent ? 0.032 : 0.018, t + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.032);
      src.connect(bp); bp.connect(g); g.connect(this.phraseGain);
      src.start(t); src.stop(t + 0.036);
    } catch (e) {}
  }

  scheduleBgmStep(step, t) {
    const sea = this.bgmSea || 1;
    const s64 = step % 64;
    const chordIdx = Math.floor(s64 / 8);
    const beat = s64 % 8;
    const section = Math.floor(step / 64) % 4;
    const sparse = section === 2;

    if (this.bgmScene !== 'playing') {
      // 三座聖域各有主題。首頁降低密度，地圖依序是主奏、應答、間奏與回歸。
      const title = this.bgmScene === 'title';
      const th = mapThemes[sea];
      const root = th.roots[chordIdx], fifth = th.fifths[chordIdx];
      if (!beat) {
        this.scheduleBgmTone(root, t, 3.3, 'sine', title ? 0.19 : 0.24, 0.45);
        this.scheduleBgmTone(fifth, t, 3.1, 'triangle', sparse ? 0.065 : 0.10, 0.55);
      }
      if ((section === 1 || sparse) && (beat === 1 || beat === 5)) {
        this.scheduleBgmTone((beat === 1 ? fifth : root) * 2, t, 1.5, 'sine', 0.072, 0.16);
      }
      const note = th.melody[s64];
      if (!note || (sparse && beat % 4) || (title && beat % 2)) return;
      const soft = sparse || title;
      this.scheduleBgmTone(sparse ? note / 2 : note, t, soft ? 1.7 : 1.05,
        section === 1 && !title ? 'triangle' : 'sine', soft ? 0.10 : 0.13, soft ? 0.13 : 0.025);
      if (!soft && !beat && (sea >= 2 || section === 3)) {
        this.scheduleBgmTone(note * 2, t + 0.04, 0.65, 'sine', 0.03, 0.02);
      }
      if (section === 3 && beat === 2) {
        this.scheduleBgmTone(note / 2, t + 0.12, 1.2, 'sine', 0.055, 0.09);
      }
      return;
    }

    const pt = playThemes[sea];
    if (!beat || (beat === 4 && !sparse)) {
      this.scheduleBgmTone(pt.bass[chordIdx], t, sparse ? 1.3 : 0.52, 'triangle', 0.18, 0.035);
    }
    if (!sparse && beat % 2 === 0) this.scheduleBgmPerc(t, !beat);
    const degree = patterns[section][s64 < 32 ? 0 : 1][beat];
    if (degree < 0) return;
    const note = pt.chords[chordIdx][degree];
    this.scheduleBgmTone(note, t, sparse ? 0.62 : 0.28, sea === 3 ? 'triangle' : 'sine', 0.11, 0.018);
    if (!sparse && (!beat || (section !== 1 && (beat === 3 || beat === 6)))) {
      this.scheduleBgmTone(note * 2, t, 0.34, 'sine', 0.05, 0.015);
    }
  }

  fadeToNewPhrase() {
    const now = this.ctx.currentTime;
    if (this.phraseGain) {
      const old = this.phraseGain.gain;
      old.cancelScheduledValues(now);
      old.setValueAtTime(old.value, now);
      old.linearRampToValueAtTime(0, now + 0.34);
    }
    if (this.mapSource) {
      this.mapSource.stop(now + 0.36);
      this.mapSource = null;
    }
    this.phraseGain = this.ctx.createGain();
    this.phraseGain.gain.setValueAtTime(0, now);
    this.phraseGain.gain.linearRampToValueAtTime(1, now + 0.42);
    this.phraseGain.connect(this.bgmFilter);
  }

  // 僅網頁版選配。下載、解碼期間照常合成，失敗時不反覆連線。
  async prepareMapTrack() {
    if (this.requestedTrack) return;
    this.requestedTrack = true;
    try {
      const response = await fetch(mapTrack);
      if (!response.ok) return;
      const buffer = await this.ctx.decodeAudioData(await response.arrayBuffer());
      if (buffer?.duration > 0) {
        this.mapBuffer = buffer;
        this.syncBgmTimer();
      }
    } catch { /* 繼續播放合成配樂 */ }
  }

  syncBgmTimer() {
    if (!this.ctx || this.classroomMode || !this.bgmEnabled || this.bgmVolume <= 0 || document.hidden) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
      return;
    }
    if (mapTrack && this.bgmScene === 'map' && !navigator.connection?.saveData) {
      if (this.mapSource) return;
      if (this.mapBuffer) {
        const source = this.ctx.createBufferSource();
        source.buffer = this.mapBuffer;
        source.loop = true;
        this.fadeToNewPhrase();
        source.connect(this.phraseGain);
        source.start();
        this.mapSource = source;
        clearInterval(this.bgmTimer);
        this.bgmTimer = null;
        return;
      }
      this.prepareMapTrack();
    }
    if (this.bgmTimer !== null) return;
    this.nextNoteTime = this.ctx.currentTime + 0.06;
    this.bgmTimer = setInterval(() => {
      if (this.ctx.state !== 'running') return;
      const lookahead = 0.18;
      const stepDur = this.bgmScene === 'playing' ? 0.275 : 0.42;
      if (this.nextNoteTime < this.ctx.currentTime) {
        this.nextNoteTime = this.ctx.currentTime + 0.05;
      }
      while (this.nextNoteTime < this.ctx.currentTime + lookahead) {
        this.scheduleBgmStep(this.bgmStep, this.nextNoteTime);
        this.nextNoteTime += stepDur;
        this.bgmStep = (this.bgmStep + 1) % 256;
      }
    }, 80);
  }

  play(freq, type, dur, vol=0.1) {
    if (!this.ctx || !this.sfxEnabled) return;
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator(); const gain = this.ctx.createGain();
      osc.type = type; osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0, t); gain.gain.linearRampToValueAtTime(vol, t + dur*0.1); gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(gain); gain.connect(this.getSfxDest());
      osc.start(t); osc.stop(t + dur);
    } catch (e) {}
  }
  // ===== 溫潤觸覺基礎 UI 音效（去刺耳鋸齒與方波，採濾波木質／星鈴音色） =====
  // 依音訊時間限制拖曳或同一幀中重複觸發的提示。
  allowCue(key, interval) {
    if (!this.ctx || !this.sfxEnabled) return false;
    const now = this.ctx.currentTime;
    if (now - (this.lastCue.get(key) ?? -Infinity) < interval) return false;
    this.lastCue.set(key, now);
    return true;
  }

  sfxClick() {
    if (!this.ctx || !this.sfxEnabled) return;
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(920, t);
      osc.frequency.exponentialRampToValueAtTime(580, t + 0.042);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.065, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.048);
      osc.connect(g); g.connect(this.getSfxDest());
      osc.start(t); osc.stop(t + 0.052);
    } catch (e) {}
  }
  sfxSelect() {
    if (!this.ctx || !this.sfxEnabled) return;
    try {
      const t = this.ctx.currentTime;
      [1046.5, 1567.98].forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        const st = t + idx * 0.025;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, st);
        g.gain.setValueAtTime(0.001, st);
        g.gain.linearRampToValueAtTime(idx === 0 ? 0.055 : 0.032, st + 0.01);
        g.gain.exponentialRampToValueAtTime(0.001, st + 0.14);
        osc.connect(g); g.connect(this.getSfxDest());
        osc.start(st); osc.stop(st + 0.15);
      });
    } catch (e) {}
  }
  sfxMatch() {
    if (!this.ctx || !this.sfxEnabled) return;
    try {
      const t = this.ctx.currentTime;
      [783.99, 1046.5].forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        const st = t + idx * 0.075;
        osc.type = idx === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(f, st);
        g.gain.setValueAtTime(0.001, st);
        g.gain.linearRampToValueAtTime(0.09, st + 0.012);
        g.gain.exponentialRampToValueAtTime(0.001, st + 0.22);
        osc.connect(g); g.connect(this.getSfxDest());
        osc.start(st); osc.stop(st + 0.24);
      });
    } catch (e) {}
  }
  sfxHint() { this.play(587.33, 'sine', 0.26, 0.075); }
  sfxError() {
    // 同步呼叫的 recordWrong 若已播放扣心提示，就略過一般答錯提示。
    Promise.resolve().then(() => this.playErrorCue());
  }

  playErrorCue() {
    if (!this.allowCue('mistake', 0.09)) return;
    try {
      const t = this.ctx.currentTime;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.setValueAtTime(620, t);
      lp.connect(this.getSfxDest());
      [245, 175].forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        const st = t + idx * 0.085;
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, st);
        osc.frequency.exponentialRampToValueAtTime(f * 0.86, st + 0.13);
        g.gain.setValueAtTime(0.001, st);
        g.gain.linearRampToValueAtTime(0.11, st + 0.012);
        g.gain.exponentialRampToValueAtTime(0.001, st + 0.15);
        osc.connect(g); g.connect(lp);
        osc.start(st); osc.stop(st + 0.16);
      });
    } catch (e) {}
  }
  sfxLoseLife() {
    if (!this.allowCue('mistake', 0.09)) return;
    try {
      const t = this.ctx.currentTime;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.setValueAtTime(720, t);
      lp.connect(this.getSfxDest());
      [329.63, 246.94, 164.81].forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        const st = t + idx * 0.085;
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, st);
        g.gain.setValueAtTime(0.001, st);
        g.gain.linearRampToValueAtTime(0.135, st + 0.012);
        g.gain.exponentialRampToValueAtTime(0.001, st + (idx === 2 ? 0.26 : 0.13));
        osc.connect(g); g.connect(lp);
        osc.start(st); osc.stop(st + (idx === 2 ? 0.28 : 0.14));
      });
    } catch (e) {}
  }
  sfxHealCharge(step = 0) {
    const notes = [523.25, 587.33, 659.25, 783.99, 880];
    const freq = notes[Math.min(notes.length - 1, Math.max(0, step))];
    this.play(freq, 'sine', 0.16, 0.052);
  }
  sfxHealLife() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      setTimeout(() => this.play(f, 'triangle', 0.2, 0.1), idx * 65);
    });
  }
  sfxBonus() {
    if (!this.allowCue('bonus', 0.12)) return;
    try {
      const t = this.ctx.currentTime;
      [1046.5, 1318.51, 1567.98].forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        const st = t + idx * 0.055;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, st);
        g.gain.setValueAtTime(0.001, st);
        g.gain.linearRampToValueAtTime(idx === 2 ? 0.105 : 0.085, st + 0.012);
        g.gain.exponentialRampToValueAtTime(0.001, st + (idx === 2 ? 0.34 : 0.2));
        osc.connect(g); g.connect(this.getSfxDest());
        osc.start(st); osc.stop(st + (idx === 2 ? 0.36 : 0.22));
      });
    } catch (e) {}
  }
  sfxTimeUp() { this.play(164.81, 'triangle', 0.45, 0.16); }
  sfxTick() {
    if (!this.allowCue('tick', 0.05)) return;
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1280, t);
      osc.frequency.exponentialRampToValueAtTime(740, t + 0.02);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.055, t + 0.003);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.024);
      osc.connect(g); g.connect(this.getSfxDest());
      osc.start(t); osc.stop(t + 0.028);
    } catch (e) {}
  }
  sfxStep(stepIdx = 0, isAscending = true, distance = 15) {
    if (this.classroomMode || !this.ctx || !this.sfxEnabled) return;
    try {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      if (!this.stepNoiseBuf) this.init();
      if (!this.stepNoiseBuf) return;

      const t = this.ctx.currentTime;
      const proximity = Math.min(1, 15 / Math.max(1, distance));
      const isRightFoot = stepIdx % 2 === 1;
      const humanize = 0.96 + Math.random() * 0.08;
      const dirShift = isAscending ? (stepIdx % 5) * 0.02 : -(stepIdx % 5) * 0.015;
      const freqMult = (isRightFoot ? 1.06 : 1.0) * humanize + dirShift;

      const triggerImpact = (startTime, centerFreq, qVal, dur, peakGain) => {
        const src = this.ctx.createBufferSource();
        src.buffer = this.stepNoiseBuf;

        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(centerFreq, startTime);
        bp.Q.setValueAtTime(qVal, startTime);

        const hp = this.ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.setValueAtTime(420, startTime);

        const env = this.ctx.createGain();
        env.gain.setValueAtTime(0.0001, startTime);
        env.gain.linearRampToValueAtTime(peakGain * proximity, startTime + 0.0012);
        env.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);

        src.connect(bp);
        bp.connect(hp);
        hp.connect(env);
        env.connect(this.getSfxDest());

        src.start(startTime);
        src.stop(startTime + dur + 0.005);
      };

      triggerImpact(t, 3400 * freqMult, 3.8, 0.009, 0.52);
      const clackDelay = (0.048 + Math.random() * 0.006);
      triggerImpact(t + clackDelay, 1320 * freqMult, 2.8, 0.015, 0.35);
      triggerImpact(t + 0.036, 2600 * freqMult, 2.2, 0.014, 0.092);
    } catch (e) {}
  }
  sfxTeleportOut() {
    if (this.classroomMode || !this.ctx || !this.sfxEnabled) return;
    try {
      const t = this.ctx.currentTime;
      [523.25, 783.99].forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = idx === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(freq, t);
        osc.frequency.exponentialRampToValueAtTime(freq * 2.0, t + 0.32);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(idx === 0 ? 0.07 : 0.04, t + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
        osc.connect(gain);
        gain.connect(this.getSfxDest());
        osc.start(t);
        osc.stop(t + 0.35);
      });
    } catch (e) {}
  }
  sfxTeleportIn() {
    if (this.classroomMode || !this.ctx || !this.sfxEnabled) return;
    try {
      const t = this.ctx.currentTime;
      const sweep = this.ctx.createOscillator();
      const sweepGain = this.ctx.createGain();
      sweep.type = 'sine';
      sweep.frequency.setValueAtTime(1174.66, t);
      sweep.frequency.exponentialRampToValueAtTime(587.33, t + 0.35);
      sweepGain.gain.setValueAtTime(0.001, t);
      sweepGain.gain.linearRampToValueAtTime(0.055, t + 0.04);
      sweepGain.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
      sweep.connect(sweepGain);
      sweepGain.connect(this.getSfxDest());
      sweep.start(t);
      sweep.stop(t + 0.4);

      [1046.5, 1318.5, 1568.0].forEach((freq, idx) => {
        const delay = 0.16 + idx * 0.055;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t + delay);
        gain.gain.setValueAtTime(0.001, t + delay);
        gain.gain.linearRampToValueAtTime(0.05, t + delay + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, t + delay + 0.36);
        osc.connect(gain);
        gain.connect(this.getSfxDest());
        osc.start(t + delay);
        osc.stop(t + delay + 0.38);
      });
    } catch (e) {}
  }

  sfxBubblePop(stepIdx = 0) {
    if (!this.ctx || !this.sfxEnabled) return;
    try {
      const t = this.ctx.currentTime;
      const baseFreqs = [523.25, 659.25, 783.99];
      const f0 = baseFreqs[Math.min(2, Math.max(0, stepIdx))];
      const f1 = stepIdx >= 2 ? 1046.5 : f0 * 1.48;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f0 * 0.72, t);
      osc.frequency.exponentialRampToValueAtTime(f1, t + 0.09);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.22, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
      osc.connect(gain);
      gain.connect(this.getSfxDest());
      osc.start(t);
      osc.stop(t + 0.14);
    } catch (e) {}
  }

  sfxWaveClear() {
    if (!this.ctx || !this.sfxEnabled) return;
    try {
      const t = this.ctx.currentTime;
      const notes = [1046.5, 1318.5, 1568.0, 2093.0];
      notes.forEach((freq, i) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        const st = t + i * 0.055;
        osc.frequency.setValueAtTime(freq, st);
        gain.gain.setValueAtTime(0.001, st);
        gain.gain.linearRampToValueAtTime(0.14, st + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, st + 0.28);
        osc.connect(gain);
        gain.connect(this.getSfxDest());
        osc.start(st);
        osc.stop(st + 0.3);
      });
    } catch (e) {}
  }

  sfxSwipeSort(isFever = false, combo = 0) {
    if (!this.ctx || !this.sfxEnabled) return;
    try {
      const t = this.ctx.currentTime;
      const pitchLift = Math.min(8, combo) * 28;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = isFever ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(520 + pitchLift, t);
      osc.frequency.exponentialRampToValueAtTime(isFever ? 1180 + pitchLift : 880 + pitchLift, t + 0.08);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(isFever ? 0.2 : 0.16, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      osc.connect(gain);
      gain.connect(this.getSfxDest());
      osc.start(t);
      osc.stop(t + 0.13);
    } catch (e) {}
  }

  sfxFeverStart() {
    if (this.classroomMode || !this.ctx || !this.sfxEnabled) return;
    try {
      const t = this.ctx.currentTime;
      [659.25, 880, 1046.5, 1318.5].forEach((freq, i) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        const st = t + i * 0.045;
        osc.frequency.setValueAtTime(freq, st);
        gain.gain.setValueAtTime(0.001, st);
        gain.gain.linearRampToValueAtTime(0.16, st + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.001, st + 0.22);
        osc.connect(gain);
        gain.connect(this.getSfxDest());
        osc.start(st);
        osc.stop(st + 0.24);
      });
    } catch (e) {}
  }

  sfxChapterChime(seaId = 1) {
    if (this.classroomMode || !this.ctx || !this.sfxEnabled) return;
    try {
      const t = this.ctx.currentTime;
      // 連切聖域時先將上一組風鈴 80ms 平滑淡出，避免多組重疊打架
      if (this._chimeBusGain) {
        try {
          this._chimeBusGain.gain.cancelScheduledValues(t);
          this._chimeBusGain.gain.setValueAtTime(Math.max(0.0005, this._chimeBusGain.gain.value), t);
          this._chimeBusGain.gain.exponentialRampToValueAtTime(0.0003, t + 0.08);
        } catch (e) {}
      }

      // 低存在感環境總線（峰值 0.40、隨文字 0→2.75s 淡入淡出）＋ 950Hz 低通柔化
      const bus = this.ctx.createGain();
      bus.gain.setValueAtTime(0.001, t);
      bus.gain.linearRampToValueAtTime(0.40, t + 0.48);
      bus.gain.setValueAtTime(0.40, t + 1.50);
      bus.gain.exponentialRampToValueAtTime(0.0005, t + 2.72);

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(950, t);
      lp.Q.setValueAtTime(0.55, t);

      bus.connect(lp);
      lp.connect(this.getSfxDest());
      this._chimeBusGain = bus;

      // 3 顆稀疏柔碰（遠方微風點綴，不搶戲）
      const motifs = {
        1: [
          { delay: 0.05, freq: 523.25, dur: 1.45, vol: 0.036 }, // C5 月光花園
          { delay: 0.42, freq: 659.25, dur: 1.55, vol: 0.034 }, // E5
          { delay: 0.92, freq: 587.33, dur: 1.65, vol: 0.026 }  // D5
        ],
        2: [
          { delay: 0.05, freq: 440.00, dur: 1.45, vol: 0.036 }, // A4 星象迴廊
          { delay: 0.44, freq: 587.33, dur: 1.55, vol: 0.034 }, // D5
          { delay: 0.95, freq: 659.25, dur: 1.65, vol: 0.026 }  // E5
        ],
        3: [
          { delay: 0.05, freq: 392.00, dur: 1.50, vol: 0.036 }, // G4 幻夜秘境
          { delay: 0.45, freq: 493.88, dur: 1.60, vol: 0.034 }, // B4
          { delay: 0.96, freq: 587.33, dur: 1.65, vol: 0.026 }  // D5
        ],
        4: [
          { delay: 0.05, freq: 392.00, dur: 1.50, vol: 0.036 }, // G4 雲端聖堡
          { delay: 0.40, freq: 587.33, dur: 1.60, vol: 0.036 }, // D5
          { delay: 0.88, freq: 783.99, dur: 1.70, vol: 0.028 }  // G5
        ]
      };
      const notes = motifs[seaId] || motifs[1];
      notes.forEach((n) => {
        const st = t + n.delay;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(n.freq, st);
        gain.gain.setValueAtTime(0.0004, st);
        gain.gain.linearRampToValueAtTime(n.vol, st + 0.085);
        gain.gain.exponentialRampToValueAtTime(0.0004, st + n.dur);
        osc.connect(gain);
        gain.connect(bus);
        osc.start(st);
        osc.stop(st + n.dur + 0.05);

        const sub = this.ctx.createOscillator();
        const subGain = this.ctx.createGain();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(n.freq * 0.5, st);
        subGain.gain.setValueAtTime(0.0002, st);
        subGain.gain.linearRampToValueAtTime(n.vol * 0.22, st + 0.11);
        subGain.gain.exponentialRampToValueAtTime(0.0002, st + n.dur * 0.85);
        sub.connect(subGain);
        subGain.connect(bus);
        sub.start(st);
        sub.stop(st + n.dur * 0.88);
      });
    } catch (e) {}
  }

  sfxPuzzleAwaken(pieceId = 1) {
    if (this.classroomMode || !this.ctx || !this.sfxEnabled) return;
    try {
      const t = this.ctx.currentTime;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1400, t);
      lp.connect(this.getSfxDest());

      const base = 392 + (pieceId - 1) * 28;
      [1, 1.25, 1.5, 2].forEach((ratio, idx) => {
        const st = t + idx * 0.16;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(base * ratio, st);
        g.gain.setValueAtTime(0.0005, st);
        g.gain.linearRampToValueAtTime(0.042 - idx * 0.006, st + 0.08);
        g.gain.exponentialRampToValueAtTime(0.0004, st + 1.5);
        osc.connect(g);
        g.connect(lp);
        osc.start(st);
        osc.stop(st + 1.55);
      });
    } catch (e) {}
  }

  sfxPuzzleSocket(pieceId = 1, isFinal = false) {
    if (this.classroomMode || !this.ctx || !this.sfxEnabled) return;
    try {
      const t = this.ctx.currentTime;
      // 1) 厚實溫潤石碑契合低鳴
      const thud = this.ctx.createOscillator();
      const thudGain = this.ctx.createGain();
      thud.type = 'triangle';
      thud.frequency.setValueAtTime(155, t);
      thud.frequency.exponentialRampToValueAtTime(58, t + 0.34);
      thudGain.gain.setValueAtTime(0.001, t);
      thudGain.gain.linearRampToValueAtTime(0.14, t + 0.015);
      thudGain.gain.exponentialRampToValueAtTime(0.0008, t + 0.42);
      thud.connect(thudGain);
      thudGain.connect(this.getSfxDest());
      thud.start(t);
      thud.stop(t + 0.45);

      // 2) 星盤金屬共鳴和弦（第 6 片奏莊嚴滿盤大和弦）
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(isFinal ? 1650 : 1250, t);
      lp.connect(this.getSfxDest());

      const chord = isFinal
        ? [261.63, 392.00, 523.25, 659.25, 783.99, 1046.50]
        : [329.63, 493.88, 659.25, 783.99];
      chord.forEach((freq, idx) => {
        const st = t + 0.04 + idx * 0.055;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, st);
        g.gain.setValueAtTime(0.0005, st);
        g.gain.linearRampToValueAtTime(isFinal ? 0.045 : 0.036, st + 0.05);
        g.gain.exponentialRampToValueAtTime(0.0004, st + (isFinal ? 2.4 : 1.75));
        osc.connect(g);
        g.connect(lp);
        osc.start(st);
        osc.stop(st + (isFinal ? 2.5 : 1.8));
      });
    } catch (e) {}
  }

  sfxBridgeRise() {
    if (this.classroomMode || !this.ctx || !this.sfxEnabled) return;
    try {
      const t = this.ctx.currentTime;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1500, t);
      lp.connect(this.getSfxDest());

      // 13 階星光之橋逐階上升五聲聖光琶音
      const scale = [261.63, 293.66, 329.63, 392.00, 440.00, 523.25, 587.33, 659.25, 783.99, 880.00, 1046.50, 1174.66, 1318.51];
      scale.forEach((freq, idx) => {
        const st = t + idx * 0.165;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, st);
        g.gain.setValueAtTime(0.0004, st);
        g.gain.linearRampToValueAtTime(0.036, st + 0.045);
        g.gain.exponentialRampToValueAtTime(0.0004, st + 1.35);
        osc.connect(g);
        g.connect(lp);
        osc.start(st);
        osc.stop(st + 1.4);
      });
    } catch (e) {}
  }

  // ===== 終章迪士尼星弧 × 3D 星空煙火 × 凱旋交響專屬音效 =====
  sfxDisneyArc() {
    if (this.classroomMode || !this.ctx || !this.sfxEnabled) return;
    try {
      const t = this.ctx.currentTime;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(2400, t);
      lp.connect(this.getSfxDest());
      // 橫越塔尖的魔幻豎琴滑音
      const notes = [523.25, 587.33, 659.25, 783.99, 880.00, 1046.50, 1174.66, 1318.51, 1567.98, 2093.00];
      notes.forEach((f, i) => {
        const st = t + i * 0.085;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, st);
        g.gain.setValueAtTime(0.0005, st);
        g.gain.linearRampToValueAtTime(i === notes.length - 1 ? 0.095 : 0.045, st + 0.025);
        g.gain.exponentialRampToValueAtTime(0.0004, st + (i === notes.length - 1 ? 1.8 : 0.65));
        osc.connect(g); g.connect(lp);
        osc.start(st); osc.stop(st + (i === notes.length - 1 ? 1.9 : 0.7));
      });
    } catch (e) {}
  }

  sfxFireworkLaunch() {
    if (this.classroomMode || !this.allowCue('launch', 0.14)) return;
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      const base = 360 + Math.random() * 140;
      osc.frequency.setValueAtTime(base, t);
      osc.frequency.exponentialRampToValueAtTime(base * 2.4, t + 0.48);
      g.gain.setValueAtTime(0.0005, t);
      g.gain.linearRampToValueAtTime(0.032, t + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0004, t + 0.52);
      osc.connect(g); g.connect(this.getSfxDest());
      osc.start(t); osc.stop(t + 0.54);
    } catch (e) {}
  }

  sfxFireworkBurst(size = 1) {
    if (this.classroomMode || !this.allowCue('burst', 0.12)) return;
    try {
      const t = this.ctx.currentTime;
      const s = Math.max(0.7, Math.min(1.6, size));
      // 1) 遠距深沉低頻悶雷「轟──」
      const sub = this.ctx.createOscillator();
      const sg = this.ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(118 + Math.random() * 26, t);
      sub.frequency.exponentialRampToValueAtTime(32, t + 0.42 * s);
      sg.gain.setValueAtTime(0.001, t);
      sg.gain.linearRampToValueAtTime(0.12 * s, t + 0.015);
      sg.gain.exponentialRampToValueAtTime(0.0008, t + 0.46 * s);
      sub.connect(sg); sg.connect(this.getSfxDest());
      sub.start(t); sub.stop(t + 0.48 * s);

      // 2) 綻放空氣衝擊＋細碎星雨劈啪白噪音
      const dur = 0.72 * s;
      const bufLen = Math.floor(this.ctx.sampleRate * dur);
      const buf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufLen; i++) {
        const p = i / bufLen;
        const crackle = (p > 0.25 && Math.random() < 0.06) ? 1.8 : 1.0;
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - p, 1.8) * crackle;
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(920, t);
      bp.frequency.exponentialRampToValueAtTime(320, t + dur);
      bp.Q.value = 0.75;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.095 * s, t);
      ng.gain.exponentialRampToValueAtTime(0.0006, t + dur);
      src.connect(bp); bp.connect(ng); ng.connect(this.getSfxDest());
      src.start(t); src.stop(t + dur + 0.02);

      // 3) 輕微閃耀鐘琴星芒餘音
      const chime = this.ctx.createOscillator();
      const cg = this.ctx.createGain();
      chime.type = 'sine';
      const chimeFreqs = [1046.5, 1318.5, 1568.0, 1760.0, 2093.0];
      chime.frequency.setValueAtTime(chimeFreqs[Math.floor(Math.random() * chimeFreqs.length)], t + 0.05);
      cg.gain.setValueAtTime(0.0005, t + 0.05);
      cg.gain.linearRampToValueAtTime(0.03 * s, t + 0.09);
      cg.gain.exponentialRampToValueAtTime(0.0004, t + 0.65);
      chime.connect(cg); cg.connect(this.getSfxDest());
      chime.start(t + 0.05); chime.stop(t + 0.68);
    } catch (e) {}
  }

  sfxFinaleFanfare() {
    if (this.classroomMode || !this.ctx || !this.sfxEnabled) return;
    try {
      const t = this.ctx.currentTime;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1650, t);
      lp.connect(this.getSfxDest());
      // 溫暖宏大的 4 段交響和弦進行（Fmaj7 → G6 → Am9 → Cmaj9）
      const chords = [
        { at: 0.0, dur: 2.4, notes: [174.61, 220.00, 261.63, 329.63, 523.25] },
        { at: 2.3, dur: 2.4, notes: [196.00, 246.94, 293.66, 392.00, 587.33] },
        { at: 4.6, dur: 2.4, notes: [220.00, 261.63, 329.63, 493.88, 659.25] },
        { at: 6.9, dur: 3.6, notes: [130.81, 261.63, 329.63, 392.00, 523.25, 783.99, 1046.50] }
      ];
      chords.forEach((ch) => {
        ch.notes.forEach((freq, idx) => {
          const st = t + ch.at + idx * 0.035;
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = idx < 2 ? 'triangle' : 'sine';
          osc.frequency.setValueAtTime(freq, st);
          g.gain.setValueAtTime(0.0004, st);
          g.gain.linearRampToValueAtTime(idx === 0 ? 0.055 : 0.034, st + 0.35);
          g.gain.setValueAtTime(idx === 0 ? 0.048 : 0.028, st + ch.dur * 0.65);
          g.gain.exponentialRampToValueAtTime(0.0004, st + ch.dur);
          osc.connect(g); g.connect(lp);
          osc.start(st); osc.stop(st + ch.dur + 0.05);
        });
      });
    } catch (e) {}
  }

  sfxIdaChirp() {
    if (this.classroomMode || !this.ctx || !this.sfxEnabled) return;
    try {
      const t = this.ctx.currentTime;
      const pitchVar = 0.94 + Math.random() * 0.14;
      const chirps = [
        { delay: 0,    f0: 540 * pitchVar,  f1: 820 * pitchVar,  dur: 0.075, type: 'sine',     vol: 0.14 },
        { delay: 0.06, f0: 880 * pitchVar,  f1: 1320 * pitchVar, dur: 0.095, type: 'sine',     vol: 0.15 },
        { delay: 0.13, f0: 1568 * pitchVar, f1: 1760 * pitchVar, dur: 0.11,  type: 'triangle', vol: 0.09 }
      ];
      chirps.forEach((c) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const st = t + c.delay;
        osc.type = c.type;
        osc.frequency.setValueAtTime(c.f0, st);
        osc.frequency.exponentialRampToValueAtTime(c.f1, st + c.dur * 0.85);
        gain.gain.setValueAtTime(0.001, st);
        gain.gain.linearRampToValueAtTime(c.vol, st + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, st + c.dur);
        osc.connect(gain);
        gain.connect(this.getSfxDest());
        osc.start(st);
        osc.stop(st + c.dur + 0.01);
      });
    } catch (e) {}
  }

  sfxIdaOverload() {
    if (this.classroomMode || !this.ctx || !this.sfxEnabled) return;
    try {
      const t = this.ctx.currentTime;
      // 1) 超高速旋轉＋飛帽上行滑音
      const whoosh = this.ctx.createOscillator();
      const wGain = this.ctx.createGain();
      whoosh.type = 'triangle';
      whoosh.frequency.setValueAtTime(340, t);
      whoosh.frequency.exponentialRampToValueAtTime(1680, t + 0.58);
      wGain.gain.setValueAtTime(0.001, t);
      wGain.gain.linearRampToValueAtTime(0.14, t + 0.08);
      wGain.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
      whoosh.connect(wGain);
      wGain.connect(this.getSfxDest());
      whoosh.start(t);
      whoosh.stop(t + 0.68);

      // 2) 數學符號噴發叮噹星芒聲
      [0.58, 0.72, 0.86, 1.00, 1.16].forEach((d, idx) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        const st = t + d;
        const freqs = [1175, 1397, 1568, 1760, 2093];
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freqs[idx], st);
        osc.frequency.exponentialRampToValueAtTime(freqs[idx] * 1.15, st + 0.14);
        g.gain.setValueAtTime(0.001, st);
        g.gain.linearRampToValueAtTime(0.11, st + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, st + 0.18);
        osc.connect(g);
        g.connect(this.getSfxDest());
        osc.start(st);
        osc.stop(st + 0.20);
      });

      // 3) 尾段尖帽落頭「波」一聲
      const pop = this.ctx.createOscillator();
      const pGain = this.ctx.createGain();
      const pt = t + 1.92;
      pop.type = 'sine';
      pop.frequency.setValueAtTime(420, pt);
      pop.frequency.exponentialRampToValueAtTime(190, pt + 0.12);
      pGain.gain.setValueAtTime(0.001, pt);
      pGain.gain.linearRampToValueAtTime(0.16, pt + 0.01);
      pGain.gain.exponentialRampToValueAtTime(0.001, pt + 0.15);
      pop.connect(pGain);
      pGain.connect(this.getSfxDest());
      pop.start(pt);
      pop.stop(pt + 0.16);
    } catch (e) {}
  }

  // ===== Lv.14 極坐標對接站專屬科幻音效套件 =====
  // 1) 油門／滾輪依檔位變頻的清脆機械棘輪聲
  sfxThrottleStep(level = 0) {
    if (!this.sfxEnabled) return;
    this.init();
    if (!this.allowCue('throttle', 0.05)) return;
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const freq = 340 + Math.max(0, Math.min(12, level)) * 55;
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.28, t + 0.045);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
      osc.connect(g); g.connect(this.getSfxDest());
      osc.start(t); osc.stop(t + 0.06);
    } catch (e) {}
  }

  // 2) 火箭／飛彈點火推進（濾波氣流噴射白噪音 ＋ 電漿升頻嗡鳴）
  sfxRocketThrust(durSec = 0.85) {
    if (this.classroomMode || !this.sfxEnabled) return;
    this.init();
    try {
      const t = this.ctx.currentTime;
      const dur = Math.max(0.28, Math.min(2.2, durSec));
      const bufLen = Math.floor(this.ctx.sampleRate * dur);
      const buf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufLen; i++) data[i] = (Math.random() * 2 - 1);
      const noise = this.ctx.createBufferSource();
      noise.buffer = buf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = 1.6;
      filter.frequency.setValueAtTime(190, t);
      filter.frequency.exponentialRampToValueAtTime(780, t + dur * 0.7);
      filter.frequency.exponentialRampToValueAtTime(320, t + dur);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.001, t);
      ng.gain.linearRampToValueAtTime(0.14, t + 0.08);
      ng.gain.setValueAtTime(0.12, t + dur * 0.72);
      ng.gain.exponentialRampToValueAtTime(0.001, t + dur);
      noise.connect(filter); filter.connect(ng); ng.connect(this.getSfxDest());
      noise.start(t); noise.stop(t + dur + 0.02);

      // 電漿引擎低頻推力嗡鳴
      const osc = this.ctx.createOscillator();
      const og = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(95, t);
      osc.frequency.exponentialRampToValueAtTime(210, t + dur * 0.75);
      og.gain.setValueAtTime(0.001, t);
      og.gain.linearRampToValueAtTime(0.045, t + 0.06);
      og.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(og); og.connect(this.getSfxDest());
      osc.start(t); osc.stop(t + dur + 0.02);
      return motorRelease(this.ctx, t + dur + 0.02, [ng, og], [noise, osc]);
    } catch (e) {}
  }

  // 3) 四軸無人機旋翼輕快推進聲
  sfxDroneWhir(durSec = 0.65) {
    if (this.classroomMode || !this.sfxEnabled) return;
    this.init();
    try {
      const t = this.ctx.currentTime;
      const dur = Math.max(0.25, Math.min(1.6, durSec));
      const osc = this.ctx.createOscillator();
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(165, t);
      osc.frequency.linearRampToValueAtTime(215, t + dur * 0.5);
      osc.frequency.linearRampToValueAtTime(175, t + dur);
      lfo.frequency.value = 26;
      lfoGain.gain.value = 18;
      lfo.connect(lfoGain); lfoGain.connect(osc.frequency);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.075, t + 0.06);
      g.gain.setValueAtTime(0.065, t + dur * 0.78);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(g); g.connect(this.getSfxDest());
      osc.start(t); lfo.start(t);
      osc.stop(t + dur + 0.02); lfo.stop(t + dur + 0.02);
      return motorRelease(this.ctx, t + dur + 0.02, [g], [osc, lfo]);
    } catch (e) {}
  }

  // 4) 正交雷射掃描鎖定雙音「嗶─嗶！」
  sfxRadarScan() {
    if (this.classroomMode || !this.sfxEnabled) return;
    this.init();
    try {
      const t = this.ctx.currentTime;
      [880, 1320].forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        const st = t + idx * 0.095;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, st);
        g.gain.setValueAtTime(0.001, st);
        g.gain.linearRampToValueAtTime(0.11, st + 0.01);
        g.gain.exponentialRampToValueAtTime(0.001, st + 0.11);
        osc.connect(g); g.connect(this.getSfxDest());
        osc.start(st); osc.stop(st + 0.12);
      });
    } catch (e) {}
  }

  // 5) 無人機對接咬合「喀噠」＋明亮勝利和弦
  sfxDockSuccess() {
    if (!this.sfxEnabled) return;
    this.init();
    try {
      const t = this.ctx.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        const st = t + i * 0.055;
        osc.type = i === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(f, st);
        g.gain.setValueAtTime(0.001, st);
        g.gain.linearRampToValueAtTime(0.13, st + 0.012);
        g.gain.exponentialRampToValueAtTime(0.001, st + 0.32);
        osc.connect(g); g.connect(this.getSfxDest());
        osc.start(st); osc.stop(st + 0.34);
      });
    } catch (e) {}
  }

  // 6) 極光飛彈命中敵方要塞重低音爆破 ＋ 結晶勝利餘韻
  sfxLaserHit() {
    if (!this.sfxEnabled) return;
    this.init();
    try {
      const t = this.ctx.currentTime;
      // 重低音衝擊下掃
      const sub = this.ctx.createOscillator();
      const sg = this.ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(185, t);
      sub.frequency.exponentialRampToValueAtTime(38, t + 0.36);
      sg.gain.setValueAtTime(0.24, t);
      sg.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
      sub.connect(sg); sg.connect(this.getSfxDest());
      sub.start(t); sub.stop(t + 0.4);

      // 爆破白噪音
      const bufLen = Math.floor(this.ctx.sampleRate * 0.32);
      const buf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufLen; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufLen * 0.35));
      const noise = this.ctx.createBufferSource();
      noise.buffer = buf;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1400, t);
      lp.frequency.exponentialRampToValueAtTime(180, t + 0.3);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.18, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
      noise.connect(lp); lp.connect(ng); ng.connect(this.getSfxDest());
      noise.start(t); noise.stop(t + 0.33);

      // 結晶勝利音
      [659.25, 880, 1318.5].forEach((f, i) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        const st = t + 0.14 + i * 0.06;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, st);
        g.gain.setValueAtTime(0.001, st);
        g.gain.linearRampToValueAtTime(0.11, st + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, st + 0.34);
        osc.connect(g); g.connect(this.getSfxDest());
        osc.start(st); osc.stop(st + 0.36);
      });
    } catch (e) {}
  }

  // 7) 飛彈飛過頭／撲空啞火空爆警示
  sfxMissBoom() {
    if (this.classroomMode || !this.sfxEnabled) return;
    this.init();
    if (!this.allowCue('mistake', 0.09)) return;
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(210, t);
      osc.frequency.exponentialRampToValueAtTime(72, t + 0.24);
      g.gain.setValueAtTime(0.12, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
      osc.connect(g); g.connect(this.getSfxDest());
      osc.start(t); osc.stop(t + 0.28);
    } catch (e) {}
  }

  // 8) 帝國主力戰艦畫面外迫近入侵（低沉威壓次低音引擎降頻轟鳴）
  sfxBattleshipWarp() {
    if (this.classroomMode || !this.sfxEnabled) return;
    this.init();
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const sub = this.ctx.createOscillator();
      const lp = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      sub.type = 'sine';
      osc.frequency.setValueAtTime(132, t);
      osc.frequency.exponentialRampToValueAtTime(58, t + 0.68);
      sub.frequency.setValueAtTime(66, t);
      sub.frequency.exponentialRampToValueAtTime(36, t + 0.68);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(360, t);
      lp.frequency.exponentialRampToValueAtTime(130, t + 0.68);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.14, t + 0.1);
      g.gain.setValueAtTime(0.12, t + 0.45);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.72);
      osc.connect(lp); sub.connect(lp); lp.connect(g); g.connect(this.getSfxDest());
      osc.start(t); sub.start(t);
      osc.stop(t + 0.74); sub.stop(t + 0.74);
    } catch (e) {}
  }

  // 9) 重裝軌道離子主砲開火（清脆爆發電磁離子出膛脈衝）
  sfxRailgunFire() {
    if (this.classroomMode || !this.sfxEnabled) return;
    this.init();
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(1480, t);
      osc.frequency.exponentialRampToValueAtTime(190, t + 0.22);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.16, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      osc.connect(g); g.connect(this.getSfxDest());
      osc.start(t); osc.stop(t + 0.26);

      const snap = this.ctx.createOscillator();
      const sg = this.ctx.createGain();
      snap.type = 'triangle';
      snap.frequency.setValueAtTime(320, t);
      snap.frequency.exponentialRampToValueAtTime(75, t + 0.14);
      sg.gain.setValueAtTime(0.2, t);
      sg.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      snap.connect(sg); sg.connect(this.getSfxDest());
      snap.start(t); snap.stop(t + 0.16);
    } catch (e) {}
  }
}
const audio = new AudioEngine();

export { audio };
