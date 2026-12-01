// Stanza condivisa tipo gruppo WhatsApp. Avvio: node server.mjs  ->  http://localhost:3020
import http from 'node:http';
import fs from 'node:fs';
import { adapters } from './adapters.mjs';

const dir = import.meta.dirname;
const cfg = JSON.parse(fs.readFileSync(`${dir}/config.json`, 'utf8'));
const agents = cfg.agents.filter(a => a.enabled !== false);
const LOG = `${dir}/room.jsonl`;
const log = fs.existsSync(LOG) ? fs.readFileSync(LOG, 'utf8').split('\n').filter(Boolean).map(JSON.parse) : [];
const clients = new Set();
const queues = {}; // un agente alla volta (Antigravity ha un solo input)

const push = o => { for (const c of clients) c.write(`data: ${JSON.stringify(o)}\n\n`); };

function post(from, text) {
  const m = { id: log.length + 1, t: new Date().toISOString(), from, text };
  log.push(m);
  fs.appendFileSync(LOG, JSON.stringify(m) + '\n');
  push(m);
  return m;
}

function prompt(a) {
  const others = [cfg.me, ...agents.filter(x => x !== a).map(x => x.name)].join(', ');
  const hist = log.slice(-30).map(m => `[${m.from}] ${m.text}`).join('\n');
  return `Sei "${a.name}" in una chat di gruppo con: ${others}. Rispondi in italiano, stile chat. ${cfg.rules ?? 'Non usare tool e non modificare file.'} ` +
    `Per passare la parola a qualcuno scrivi @nome (solo se serve davvero una sua risposta). Conversazione:\n${hist}\n\nScrivi ora il tuo messaggio come ${a.name}, senza ripetere il prefisso [${a.name}].`;
}

function ask(a, hops) {
  queues[a.name] = (queues[a.name] ?? Promise.resolve()).then(async () => {
    push({ typing: a.name, on: true });
    try {
      const adapter = adapters[a.type];
      const reply = (await adapter(a, prompt(a))).replace(new RegExp(`^\\[${a.name}\\]\\s*`, 'i'), '');
      route(post(a.name, reply), hops + 1);
    } catch (e) {
      post('sistema', `${a.name} non risponde: ${e.message}`);
    } finally { push({ typing: a.name, on: false }); }
  });
}

function route(m, hops) {
  const named = agents.filter(a => a.name !== m.from && new RegExp(`@${a.name}\\b`, 'i').test(m.text));
  const targets = named.length ? named : m.from === cfg.me ? agents : [];
  if (targets.length && hops > cfg.maxHops) return void post('sistema', `Stop: raggiunto il limite di ${cfg.maxHops} passaggi tra agenti.`);
  targets.forEach(a => ask(a, hops));
}

http.createServer((req, res) => {
  if (req.url === '/events') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' });
    res.write(`data: ${JSON.stringify({ init: log, agents: agents.map(({ name, color }) => ({ name, color })), me: cfg.me })}\n\n`);
    clients.add(res);
    return void req.on('close', () => clients.delete(res));
  }
  if (req.method === 'POST' && req.url === '/send') {
    let b = '';
    req.on('data', d => b += d);
    req.on('end', () => {
      const body = JSON.parse(b || '{}');
      const text = String(body.text ?? '').trim();
      // from opzionale: permette a una sessione esterna (es. Claude Code) di parlare in stanza col proprio nome
      const from = /^[\w-]{1,30}$/.test(body.from ?? '') ? body.from : cfg.me;
      if (text) route(post(from, text), 0);
      res.writeHead(204).end();
    });
    return;
  }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(fs.readFileSync(`${dir}/index.html`));
}).listen(cfg.port, () => console.log(`Stanza su http://localhost:${cfg.port} — agenti: ${agents.map(a => a.name).join(', ')}`));
