# The Brand Lab — Round 2 of The Gauntlet

A multiplayer brand-building simulator. Each team is dealt a random hand —
**a product, an audience, and a constraint** — and has 90 minutes to build a
brand that survives all three. A five-person AI consumer panel reacts honestly
to their positioning, teams get **one revision**, then submit. The host watches
every submission land and reads them all for judging.

Built to match the Round 1 stack: Node + WebSocket, deployable, no internet
dependency on event day except the AI calls.

---

## Run it

```bash
npm install
cp .env.example .env      # then paste your ANTHROPIC_API_KEY into .env
npm start
```

The console prints three things:

- **Team view** — `http://localhost:3000/`
- **Host view** — `http://localhost:3000/host` (password `host123`)
- **Network URLs** — the `http://192.168.x.x:3000/` address teams use on the event Wi-Fi

Without an API key the round still runs — persona feedback drops to **offline
mode** and judges score positioning manually. Set the key to enable the real panel.

---

## Event-day setup

Run the server on the **host laptop** on your dedicated event SSID. Teams open the
network URL on their own laptops — all sync goes over the LAN, so flaky college
Wi-Fi to the outside world doesn't break the round (only the AI panel needs internet).

1. Start the server, project the **/host** console on the big screen.
2. Teams open the network URL and enter a team name → each is dealt its own hand.
3. Hit **Deal brief & start round** — the 90-minute timer begins for everyone.
4. Persona feedback auto-unlocks at the 45-minute mark (or hit **Unlock feedback now** to override).
5. Click any team row to read their full brand for judging.
6. **Close round** when time's up.

`Reset` wipes everything for the next heat of teams.

---

## Tuning it

| What | Where |
|------|-------|
| Products / personas / constraints | `cards.js` |
| Round length, unlock time, password, model | `.env` |
| Persona-panel instructions (tone, harshness) | `system` prompt in `server.js` → `getPersonaFeedback()` |
| Look and feel | `public/styles.css` |

The default model is `claude-sonnet-4-20250514` to match the build budget. Swap
`MODEL` in `.env` for a newer Sonnet any time.

---

## Cost

One persona-panel call per request, ~1.2K output tokens. At 20 teams with a
revision each (~40 calls) this round runs to a few rupees — in line with the
₹136 estimate in the project budget.

---

## Deploying instead of LAN

If you'd rather host it: this is a stateful WebSocket server, so it needs a
persistent host (Render, Railway, Fly) — **not** Vercel serverless. One service,
`npm start`, set `ANTHROPIC_API_KEY` and `HOST_PASSWORD` as env vars.
