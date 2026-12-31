import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { join } from 'node:path';
import { validate } from './validate.js';

const file = name => readFileSync(join(import.meta.dirname, name));
const assets = new Map([
  ['/', ['text/html', file('index.html')]],
  ['/style.css', ['text/css', file('style.css')]],
  ['/app.js', ['text/javascript', file('app.js')]],
  ['/validate.js', ['text/javascript', file('validate.js')]]
]);

export function createApp(path) {
  const db = new DatabaseSync(path);
  db.exec(file('schema.sql').toString());
  const insert = db.prepare('INSERT INTO items (name, quantity) VALUES (?, ?) RETURNING *');
  const recent = db.prepare('SELECT * FROM items ORDER BY id DESC LIMIT 5');

  const server = createServer(async (req, res) => {
    const json = (status, data) => {
      res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(data));
    };
    try {
      const route = req.url.split('?')[0];
      if (req.method === 'GET' && assets.has(route)) {
        const [type, content] = assets.get(route);
        res.writeHead(200, { 'Content-Type': type + '; charset=utf-8' });
        return res.end(content);
      }
      if (route !== '/api/items') return json(404, { error: 'Page not found.' });
      if (req.method === 'GET') return json(200, recent.all());
      if (req.method !== 'POST') return json(405, { error: 'Use GET or POST.' });
      if (req.headers['content-type']?.split(';')[0].trim() !== 'application/json') {
        return json(415, { error: 'Send JSON.' });
      }

      let size = 0;
      const chunks = [];
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 16384) return json(413, { error: 'Item too large. Shorten the name.' });
        chunks.push(chunk);
      }
      let item;
      try {
        item = JSON.parse(Buffer.concat(chunks).toString());
      } catch {
        return json(400, { error: 'Invalid JSON.' });
      }
      const errors = validate(item);
      if (Object.keys(errors).length) return json(400, { errors });
      json(201, insert.get(item.name.trim(), item.quantity));
    } catch (error) {
      console.error(error);
      if (!res.headersSent) json(500, { error: 'Database unavailable. Try again.' });
    }
  });
  server.on('close', () => db.close());
  return server;
}

if (import.meta.main) {
  createApp(join(import.meta.dirname, 'stock.sqlite')).listen(3100, '127.0.0.1', () => {
    console.log('StockLite running at http://127.0.0.1:3100');
  });
}
