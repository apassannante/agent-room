// Ogni adapter: async (agent, prompt) => stringa di risposta. Aggiungere un partecipante = una funzione qui + una riga in config.json.
import { spawn } from 'node:child_process';

const TIMEOUT = 300_000;

function run(cmd, args, stdin, shell) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { shell, cwd: import.meta.dirname });
    let out = '', err = '';
    const to = setTimeout(() => { p.kill(); reject(new Error('timeout')); }, TIMEOUT);
    p.stdout.on('data', d => out += d);
    p.stderr.on('data', d => err += d);
    p.on('error', reject);
    p.on('close', code => {
      clearTimeout(to);
      // shortcut: stderr di claude -p contiene rumore da hook, lo ignoro se c'e' stdout
      out.trim() ? resolve(out.trim()) : reject(new Error(err.trim().slice(0, 300) || `exit ${code}`));
    });
    if (stdin != null) p.stdin.end(stdin);
  });
}

const claude = (_a, prompt) => run('claude', ['-p'], prompt, true);

const cmd = (a, prompt) => run(a.command[0], a.command.slice(1).map(x => x.replace('{prompt}', prompt)), null, false);

// Antigravity: Electron, pilotato via Chrome DevTools Protocol. Va lanciato con --remote-debugging-port=9222.
async function antigravity(a, prompt) {
  const t = (await (await fetch(`${a.cdp}/json`)).json()).find(x => x.type === 'page');
  if (!t) throw new Error('Antigravity: nessuna finestra su CDP');
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('CDP non raggiungibile')); });
  let id = 0;
  const send = (m, p) => new Promise(r => {
    const i = ++id;
    const h = e => { const d = JSON.parse(e.data); if (d.id === i) { ws.removeEventListener('message', h); r(d.result); } };
    ws.addEventListener('message', h);
    ws.send(JSON.stringify({ id: i, method: m, params: p }));
  });
  const ev = async x => (await send('Runtime.evaluate', { returnByValue: true, expression: x })).result.value;
  const panel = () => ev(`document.querySelector('.antigravity-agent-side-panel')?.innerText ?? ''`);
  try {
    const msg = prompt.replace(/\s*\n\s*/g, ' // '); // Enter invia: tengo tutto su una riga
    if (!(await ev(`(()=>{const e=document.querySelector('[aria-label="Message input"]');if(!e)return false;e.focus();return true})()`)))
      throw new Error('Antigravity: pannello agente non aperto');
    await send('Input.insertText', { text: msg });
    for (const type of ['keyDown', 'keyUp'])
      await send('Input.dispatchKeyEvent', { type, key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: type === 'keyDown' ? '\r' : undefined });
    // aspetto che il pannello smetta di cambiare per ~6s
    let last = '', stable = 0, reply = '';
    for (let i = 0; i < (a.maxTicks ?? 120); i++) {
      await new Promise(r => setTimeout(r, 1500));
      const txt = await panel();
      txt === last ? stable++ : (stable = 0, last = txt);
      const at = txt.lastIndexOf(msg.slice(-60));
      if (at >= 0) {
        reply = txt.slice(at + msg.slice(-60).length).split(/\nAsk anything/)[0]
          .split('\n').filter(l => l.trim() && !/^(\d{1,2}:\d{2}\s?(AM|PM)?|Thought for \d+s|Ran|Exploring|Searched|Searching|web|for|\d+ (commands?|pages?|files?))$/i.test(l.trim())).join('\n').trim();
      }
      if (stable >= (a.stableTicks ?? 4) && reply) return reply;
    }
    throw new Error('Antigravity: nessuna risposta in tempo');
  } finally { ws.close(); }
}

export const adapters = { claude, cmd, antigravity };
