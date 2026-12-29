import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

// 在獨立分頁用真實 Web Audio 測試選配曲目，無須音樂素材或網路。
export async function checkAudio(browser) {
  const source = await readFile('src/core/AudioEngine.js', 'utf8');
  const page = await browser.newPage();
  await page.context().setOffline(true);
  await page.setContent('<button>播放</button>');
  const results = await page.evaluate(async source => {
    window.__MAP_TRACK__ = './assets/test.mp3';
    let requests = 0;
    window.fetch = async () => {
      requests++;
      return new Response(new Uint8Array(8));
    };
    const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
    const { audio } = await import(url);
    URL.revokeObjectURL(url);
    const arrangements = [];
    for (const scene of ['map', 'playing', 'title']) {
      audio.setBgmScene(scene);
      for (const sea of [1, 2, 3]) {
        audio.setBgmSea(sea);
        const parts = [[], [], [], []];
        audio.scheduleBgmTone = (freq, when, duration, wave, gain) => {
          if (![freq, when, duration, gain].every(Number.isFinite) || freq <= 0 || gain <= 0 || duration <= 0) {
            throw Error('配樂排程數值異常');
          }
          parts[Math.floor(when / 64)].push([freq, when % 64, duration, wave, gain]);
        };
        for (let step = 0; step < 256; step++) audio.scheduleBgmStep(step, step);
        arrangements.push(new Set(parts.filter(p => p.length).map(p => JSON.stringify(p))).size);
      }
    }
    delete audio.scheduleBgmTone;
    audio.init();
    audio.setAudioPrefs({ classroomMode: true });
    if (audio.sfxDroneWhir() || audio.sfxRocketThrust()) throw Error('教室模式應關閉持續音效');
    audio.setBgmScene('map');
    const quiet = !requests && audio.bgmTimer === null;
    audio.setAudioPrefs({ classroomMode: false });
    await new Promise(resolve => setTimeout(resolve, 120));
    const fallback = requests === 1 && !audio.mapSource && audio.bgmTimer !== null;
    audio.mapBuffer = audio.ctx.createBuffer(1, 4410, 44100);
    audio.syncBgmTimer();
    const playing = audio.mapSource?.loop && audio.bgmTimer === null;
    audio.setBgmScene('playing');
    const stopped = !audio.mapSource && audio.bgmTimer !== null;
    audio.setAudioPrefs({ bgmEnabled: false });
    const motors = [audio.sfxDroneWhir(1.5), audio.sfxRocketThrust(2.0)];
    for (const stop of motors) {
      if (typeof stop !== 'function') throw Error('缺少推進聲停止函數');
      stop();
    }
    await audio.ctx.close();
    return { arrangements, quiet, fallback, playing, stopped };
  }, source);
  await page.close();
  assert.deepEqual(results, { arrangements: Array(9).fill(4), quiet: true, fallback: true, playing: true, stopped: true });
  console.log('三聖域、三場景各 256 步，教室靜音、音檔失敗回復及切換通過');
}
