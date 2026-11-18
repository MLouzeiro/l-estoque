import { createServer } from 'http';
import { readFile } from 'fs/promises';
import { extname, join } from 'path';

const root = join(process.cwd(), 'mockup');
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };

createServer(async (req, res) => {
  try {
    const url = req.url === '/' ? '/index.html' : req.url.split('?')[0];
    const file = await readFile(join(root, url));
    res.writeHead(200, { 'Content-Type': types[extname(url)] || 'application/octet-stream' });
    res.end(file);
  } catch {
    res.writeHead(404); res.end('not found');
  }
}).listen(4173, '127.0.0.1', () => console.log('mockup server on 4173'));
