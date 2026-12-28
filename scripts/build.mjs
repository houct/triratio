import { readFile, writeFile, readdir, mkdir, copyFile, unlink } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { basename } from 'node:path';
import { gzipSync } from 'node:zlib';
import { build, transform } from 'esbuild';
import postcss from 'postcss';
import tailwindcss from 'tailwindcss';

const read = async path => (await readFile(path, 'utf8')).replaceAll('\r\n', '\n');
const source = await read('src/game.html');
const gameStyles = await read('src/styles/game.css');
const theme = await read('src/styles/theme.css');
if (!source.includes('<!-- game -->') || !source.includes('<!-- tailwind -->')) throw Error('找不到遊戲或 Tailwind 插入點');

// 在建置時只產生遊戲用到的樣式。動態切換的 class 請保留完整名稱。
const modules = (await readdir('src', { recursive: true })).filter(file => /\.[jt]sx?$/.test(file) && !file.startsWith('legacy')).sort();
const content = await Promise.all(modules.map(async file => ({ raw: await read('src/' + file), extension: 'jsx' })));
const styles = await postcss([
  tailwindcss({ content: [{ raw: source, extension: 'html' }, ...content] })
]).process('@tailwind base; @tailwind components; @tailwind utilities;', { from: undefined });
const target = ['es2020', 'safari14'];
const css = await transform(styles.css, { loader: 'css', minify: true, target, lineLimit: 1024 });
const options = {
  target,
  charset: 'utf8',
  bundle: true,
  minify: true,
  // 將 Three.js 的多行著色器字串保留為跳脫字元，避免編輯器清理行尾空白時改寫內容。
  supported: { 'template-literal': false },
  lineLimit: 1024,
  write: false,
  define: { __MAP_TRACK__: '""', 'process.env.NODE_ENV': '"production"' }
};

const bundle = await build({ ...options, entryPoints: ['src/main.jsx'], format: 'iife' });

const licenses = await Promise.all(['react', 'react-dom', 'scheduler', 'three', 'tailwindcss'].map(
  async name => name + '\n' + await read('node_modules/' + name + '/LICENSE')
));
const template = source
  .replace('<!DOCTYPE html>', '<!DOCTYPE html>\n<!-- 由 src/ 產生，請修改原始檔後執行 npm run build。 -->')
  .replace('<!-- styles -->', () => '<style>' + gameStyles + '</style>')
  .replace('<!-- tailwind -->', () => '<style>' + css.code + '</style>')
  .replace('<!-- theme -->', () => '<style>' + theme + '</style>')
  .replace('</body>', () => '<!--\n' + licenses.join('\n') + '\n-->\n</body>');

// 單檔可直接透過 file:// 執行。離線時採用系統字型，所有資源均內嵌。
const icon = await readFile('icon-180.png');
const html = template
  .replace(/  <!-- web-only -->[\s\S]*?<!-- \/web-only -->\n/, '')
  .replace('./icon-180.png', 'data:image/png;base64,' + icon.toString('base64'))
  .replace('<!-- game -->', () => '<script>' + bundle.outputFiles[0].text + '</script>');

if (process.argv.includes('--check')) {
  if (await read('index.html') !== html) throw Error('index.html 尚未同步，請執行 npm run build');
} else {
  await writeFile('index.html', html);
}
await mkdir('dist/standalone', { recursive: true });
await writeFile('dist/standalone/index.html', html);
console.log('單檔版 index.html', Buffer.byteLength(html), 'bytes / gzip', gzipSync(html).length);

// 網頁版的固定入口名稱方便檢查相依、快取和預載。所有路徑都相對於部署目錄。
const webDir = 'dist/web';
const music = await readFile('src/audio/map.mp3').catch(error => {
  if (error.code !== 'ENOENT') throw error;
});
const trackName = music?.length ? 'music-' + createHash('sha256').update(music).digest('hex').slice(0, 12) + '.mp3' : '';
const web = await build({
  ...options,
  define: { ...options.define, __MAP_TRACK__: JSON.stringify(trackName ? './assets/' + trackName : '') },
  entryPoints: {
    game: 'src/main.jsx',
    map: 'src/map/ThreeDIslandMap.jsx',
    sea1: 'src/levels/sea1/index.js',
    sea2: 'src/levels/sea2/index.js',
    sea3: 'src/levels/sea3/index.js',
    acute: 'src/shrines/AcuteCodex.jsx',
    angle: 'src/shrines/AngleDial.jsx',
    triangle: 'src/shrines/TriangleCodex.jsx',
    fireworks: 'src/map/Fireworks.js',
    certificate: 'src/components/SanctuaryCertificateModal.jsx'
  },
  format: 'esm', splitting: true, metafile: true, outdir: webDir,
  entryNames: 'assets/[name]-[hash]', chunkNames: 'assets/[name]-[hash]'
});
const outputs = web.metafile.outputs;
const entry = Object.keys(outputs).find(path => outputs[path].entryPoint === 'src/main.jsx');
const initial = new Set();
function includeStatic(path) {
  if (initial.has(path)) return;
  initial.add(path);
  for (const dep of outputs[path].imports) {
    if (dep.kind === 'import-statement') includeStatic(dep.path);
  }
}
includeStatic(entry);
const assetUrl = path => './assets/' + basename(path);
const preload = [...initial]
  .map(path => '<link rel="modulepreload" href="' + assetUrl(path) + '">').join('\n  ');
const webHtml = template
  .replace('<!-- preload -->', () => preload)
  .replace('<!-- game -->', () => '<script type="module" src="' + assetUrl(entry) + '" onerror="window.__bootFailed()"></script>');
const assetDir = webDir + '/assets';
await mkdir(assetDir, { recursive: true });
const files = new Map(web.outputFiles.map(file => [basename(file.path), file.contents]));
if (trackName) files.set(trackName, music);
await Promise.all([...files].map(([file, bytes]) => writeFile(assetDir + '/' + file, bytes)));
await copyFile('icon-180.png', webDir + '/icon-180.png');
await writeFile(webDir + '/index.html', webHtml);
for (const file of await readdir(assetDir)) {
  if (/^(?:[a-z0-9]+-[A-Z0-9]{8}\.js|music-[a-f0-9]{12}\.mp3)$/.test(file) && !files.has(file)) await unlink(assetDir + '/' + file);
}
const bootFiles = [Buffer.from(webHtml), ...[...initial].map(path => files.get(basename(path)))];
console.log('網頁版首屏 HTML + JS', bootFiles.reduce((size, bytes) => size + bytes.length, 0),
  'bytes / gzip', bootFiles.reduce((size, bytes) => size + gzipSync(bytes).length, 0));
