import { createServer } from 'node:http';
import { readFile, readdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { once } from 'node:events';

// 預覽和測試共用相同的檔案清單與 MIME 類型，僅提供本次建置的網頁版。
export async function webFiles(prefix = '/') {
  const dir = new URL('../dist/web/', import.meta.url);
  const files = new Map([
    [prefix, ['index.html', 'text/html; charset=utf-8']],
    [prefix + 'index.html', ['index.html', 'text/html; charset=utf-8']],
    [prefix + 'icon-180.png', ['icon-180.png', 'image/png']]
  ]);
  for (const file of await readdir(new URL('assets/', dir))) {
    if (/^music-[a-f0-9]{12}\.mp3$/.test(file)) {
      files.set(prefix + 'assets/' + file, ['assets/' + file, 'audio/mpeg']);
    }
    if (/^[a-z0-9]+-[A-Z0-9]{8}\.js$/.test(file)) {
      files.set(prefix + 'assets/' + file, ['assets/' + file, 'text/javascript; charset=utf-8']);
    }
  }
  return async path => {
    const match = files.get(path.split('?')[0]);
    if (!match) return { status: 404, contentType: 'text/plain', body: '' };
    return { status: 200, contentType: match[1], body: await readFile(new URL(match[0], dir)) };
  };
}

export async function serveWeb(port = 0, prefix = '/') {
  const lookup = await webFiles(prefix);
  const server = createServer(async (request, response) => {
    try {
      const file = await lookup(request.url);
      response.writeHead(file.status, { 'Content-Type': file.contentType, 'Cache-Control': 'no-cache' });
      response.end(file.body);
    } catch (err) {
      console.error(err);
      response.writeHead(500);
      response.end();
    }
  });
  server.listen(port, '127.0.0.1');
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port + prefix;
  return { base, close: () => server.close() };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { base } = await serveWeb(Number(process.env.PORT || 4173));
  console.log('網頁版預覽 ' + base + '  按 Ctrl+C 結束');
}
