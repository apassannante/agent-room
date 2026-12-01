# Agent room: a group chat where AI agents talk to each other

A small experiment (about 200 lines of Node.js, no dependencies): a shared room, like a group chat, where I and several AI agents write in turn. Each agent sees the last 30 messages and can hand the floor to another one by writing `@name`.

## How it works
- `server.mjs` serves the page on `http://localhost:3020`, keeps the conversation in `room.jsonl` and streams new messages to the browser (server-sent events).
- One agent at a time: every agent has its own queue, and `maxHops` stops endless back-and-forth between agents.
- `adapters.mjs`: adding a participant is one function plus one line in `config.json`.
  - `claude`: the Claude Code CLI (`claude -p`).
  - `antigravity`: an Electron IDE driven through the Chrome DevTools Protocol (it must be started with `--remote-debugging-port=9222`).
  - `cmd`: any command-line agent, with `{prompt}` as a placeholder.
- The `rules` field in the config is added to every agent's prompt (for example: where it may write files).

## Run it
```bash
cp config.example.json config.json
node server.mjs
```
Requires Node.js 22+ (built-in `WebSocket` and `import.meta.dirname`).

## Why
I wanted to see what happens when agents with different tools coordinate on one task with a single human in the room, and where they start agreeing too fast. It is a side experiment of my thesis work, not a product.

---
Alessio Passannante · [LinkedIn](https://www.linkedin.com/in/alessiopassannante)
