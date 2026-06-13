// THE GAUNTLET — Round 2: The Brand Lab
// Single-process server: serves the client, syncs state over WebSocket,
// and proxies persona-feedback requests to the Anthropic API.
//
// Run on the host laptop. Teams connect over the local network.
//   npm install && npm start
// Then open the printed URLs.

require("dotenv").config();
const express = require("express");
const http = require("http");
const os = require("os");
const path = require("path");
const { WebSocketServer } = require("ws");
const { randomUUID } = require("crypto");
const { dealHand } = require("./cards");

const PORT = process.env.PORT || 3000;
const HOST_PASSWORD = process.env.HOST_PASSWORD || "host123";
const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY || "";
const MODEL = process.env.MODEL || "claude-sonnet-4-20250514";
const DEFAULT_DURATION_MIN = Number(process.env.ROUND_MINUTES || 90);
const FEEDBACK_UNLOCK_MIN = Number(process.env.FEEDBACK_UNLOCK_MINUTES || 45);
const MAX_REVISIONS = 1;

// ---------- In-memory state ----------
const state = {
  round: {
    started: false,
    startTime: null,
    durationMin: DEFAULT_DURATION_MIN,
    feedbackUnlockMin: FEEDBACK_UNLOCK_MIN,
    feedbackForced: false,
    closed: false
  },
  teams: {} // teamId -> team
};

function newTeam(name) {
  return {
    id: randomUUID().slice(0, 8),
    name,
    hand: dealHand(),
    submission: { brandName: "", tagline: "", positioning: "", voiceSample: "", logoName: "" },
    feedback: null,        // array of persona reactions
    revisionsUsed: 0,
    finalSubmitted: false,
    submittedAt: null,
    joinedAt: Date.now()
  };
}

function publicTeam(t) {
  return {
    id: t.id, name: t.name, hand: t.hand, submission: t.submission,
    feedback: t.feedback, revisionsUsed: t.revisionsUsed,
    finalSubmitted: t.finalSubmitted, submittedAt: t.submittedAt
  };
}

function feedbackUnlocked() {
  if (state.round.feedbackForced) return true;
  if (!state.round.started || !state.round.startTime) return false;
  const elapsedMin = (Date.now() - state.round.startTime) / 60000;
  return elapsedMin >= state.round.feedbackUnlockMin;
}

function roundSnapshot() {
  return {
    started: state.round.started,
    startTime: state.round.startTime,
    durationMin: state.round.durationMin,
    feedbackUnlockMin: state.round.feedbackUnlockMin,
    feedbackUnlocked: feedbackUnlocked(),
    closed: state.round.closed,
    serverNow: Date.now()
  };
}

// ---------- HTTP ----------
const app = express();
app.use(express.json({ limit: "2mb" }));
app.use(express.static(path.join(__dirname, "public")));
app.get("/host", (_req, res) => res.sendFile(path.join(__dirname, "public", "host.html")));
app.get("/health", (_req, res) => res.json({ ok: true, teams: Object.keys(state.teams).length }));

const server = http.createServer(app);
const wss = new WebSocketServer({ server });

// ---------- WebSocket plumbing ----------
const clients = new Set(); // { ws, role: 'team'|'host', teamId? }

function send(ws, type, payload) {
  if (ws.readyState === ws.OPEN) ws.send(JSON.stringify({ type, payload }));
}

function broadcastHosts(type, payload) {
  for (const c of clients) if (c.role === "host") send(c.ws, type, payload);
}

function pushHostState() {
  broadcastHosts("host:state", {
    round: roundSnapshot(),
    teams: Object.values(state.teams).map(publicTeam)
  });
}

function broadcastTeams(type, payload) {
  for (const c of clients) if (c.role === "team") send(c.ws, type, payload);
}

function pushRoundToTeams() {
  broadcastTeams("round:update", roundSnapshot());
}

wss.on("connection", (ws) => {
  const client = { ws, role: null, teamId: null };
  clients.add(client);

  ws.on("message", async (raw) => {
    let msg;
    try { msg = JSON.parse(raw.toString()); } catch { return; }
    const { type, payload } = msg || {};

    try {
      switch (type) {
        // ----- TEAM -----
        case "team:join": {
          const name = String(payload?.name || "").trim().slice(0, 40);
          if (!name) return send(ws, "error", { message: "Enter a team name to join." });
          const team = newTeam(name);
          state.teams[team.id] = team;
          client.role = "team";
          client.teamId = team.id;
          send(ws, "team:joined", { team: publicTeam(team), round: roundSnapshot() });
          pushHostState();
          break;
        }

        case "team:resume": {
          const team = state.teams[payload?.teamId];
          if (!team) return send(ws, "team:expired", {});
          client.role = "team";
          client.teamId = team.id;
          send(ws, "team:joined", { team: publicTeam(team), round: roundSnapshot() });
          break;
        }

        case "team:save": {
          const team = state.teams[client.teamId];
          if (!team || team.finalSubmitted) return;
          const s = payload?.submission || {};
          team.submission = {
            brandName: String(s.brandName || "").slice(0, 60),
            tagline: String(s.tagline || "").slice(0, 120),
            positioning: String(s.positioning || "").slice(0, 1200),
            voiceSample: String(s.voiceSample || "").slice(0, 600),
            logoName: String(s.logoName || "").slice(0, 120)
          };
          pushHostState();
          break;
        }

        case "team:feedback": {
          const team = state.teams[client.teamId];
          if (!team) return;
          if (!feedbackUnlocked()) return send(ws, "error", { message: "Persona feedback unlocks later in the round." });
          if (team.feedback && team.revisionsUsed >= MAX_REVISIONS)
            return send(ws, "error", { message: "You've used your revision. This is your final feedback." });
          if (team.feedback) team.revisionsUsed += 1;

          const positioning = String(payload?.positioning || team.submission.positioning || "").trim();
          if (positioning.length < 20)
            return send(ws, "error", { message: "Write a fuller positioning statement before requesting feedback." });
          team.submission.positioning = positioning.slice(0, 1200);
          team.submission.brandName = String(payload?.brandName || team.submission.brandName || "").slice(0, 60);

          send(ws, "team:feedback-pending", {});
          const reactions = await getPersonaFeedback(team);
          team.feedback = reactions;
          send(ws, "team:feedback", {
            reactions,
            revisionsLeft: MAX_REVISIONS - team.revisionsUsed
          });
          pushHostState();
          break;
        }

        case "team:final-submit": {
          const team = state.teams[client.teamId];
          if (!team || team.finalSubmitted) return;
          const s = payload?.submission || {};
          team.submission = {
            brandName: String(s.brandName || "").slice(0, 60),
            tagline: String(s.tagline || "").slice(0, 120),
            positioning: String(s.positioning || "").slice(0, 1200),
            voiceSample: String(s.voiceSample || "").slice(0, 600),
            logoName: String(s.logoName || "").slice(0, 120)
          };
          team.finalSubmitted = true;
          team.submittedAt = Date.now();
          send(ws, "team:submitted", { team: publicTeam(team) });
          pushHostState();
          break;
        }

        // ----- HOST -----
        case "host:join": {
          if (String(payload?.password) !== HOST_PASSWORD)
            return send(ws, "error", { message: "Wrong host password." });
          client.role = "host";
          send(ws, "host:joined", {});
          pushHostState();
          break;
        }

        case "host:start": {
          if (client.role !== "host") return;
          state.round.started = true;
          state.round.startTime = Date.now();
          state.round.closed = false;
          if (payload?.durationMin) state.round.durationMin = Number(payload.durationMin);
          pushRoundToTeams();
          pushHostState();
          break;
        }

        case "host:force-feedback": {
          if (client.role !== "host") return;
          state.round.feedbackForced = true;
          pushRoundToTeams();
          pushHostState();
          break;
        }

        case "host:close": {
          if (client.role !== "host") return;
          state.round.closed = true;
          pushRoundToTeams();
          pushHostState();
          break;
        }

        case "host:reset": {
          if (client.role !== "host") return;
          state.teams = {};
          state.round = {
            started: false, startTime: null, durationMin: DEFAULT_DURATION_MIN,
            feedbackUnlockMin: FEEDBACK_UNLOCK_MIN, feedbackForced: false, closed: false
          };
          pushRoundToTeams();
          pushHostState();
          break;
        }

        default: break;
      }
    } catch (err) {
      console.error("handler error", err);
      send(ws, "error", { message: "Something went wrong on the server. Try again." });
    }
  });

  ws.on("close", () => clients.delete(client));
});

// ---------- Anthropic persona feedback ----------
async function getPersonaFeedback(team) {
  const { product, persona, constraint } = team.hand;
  const positioning = team.submission.positioning;
  const brandName = team.submission.brandName || "(unnamed)";

  // Fallback if no API key configured — keeps the event running.
  if (!ANTHROPIC_API_KEY) {
    return offlineFeedback(team);
  }

  const system =
    "You are running a brutally honest consumer focus group for a brand-strategy contest. " +
    "Invent 5 distinct, realistic Indian consumers relevant to the product and target audience below. " +
    "Each reacts to the brand's positioning statement IN THEIR OWN VOICE: specific, skeptical where warranted, " +
    "never generic praise. Mention what would actually make them buy or walk away. Keep each reaction 2-3 sentences. " +
    "Return ONLY valid JSON, no prose, no markdown fences. Schema: " +
    '{"reactions":[{"name":string,"age":number,"city":string,"occupation":string,"verdict":"buy"|"maybe"|"pass","reaction":string}]}';

  const user =
    `PRODUCT: ${product.name} — ${product.note}\n` +
    `PRIMARY TARGET PERSONA: ${persona.name} — ${persona.note}\n` +
    `CONSTRAINT: ${constraint.name} — ${constraint.note}\n` +
    `BRAND NAME: ${brandName}\n` +
    `POSITIONING STATEMENT:\n"""${positioning}"""\n\n` +
    `Make persona #1 match the primary target persona closely. The other 4 are adjacent real buyers. Return the JSON.`;

  try {
    const resp = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01"
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 1200,
        system,
        messages: [{ role: "user", content: user }]
      })
    });

    if (!resp.ok) {
      console.error("Anthropic error", resp.status, await resp.text());
      return offlineFeedback(team);
    }
    const data = await resp.json();
    const text = (data.content || []).filter(b => b.type === "text").map(b => b.text).join("");
    const json = JSON.parse(stripFences(text));
    const reactions = Array.isArray(json.reactions) ? json.reactions.slice(0, 5) : [];
    if (!reactions.length) return offlineFeedback(team);
    return reactions;
  } catch (err) {
    console.error("feedback parse/call failed", err);
    return offlineFeedback(team);
  }
}

function stripFences(s) {
  return String(s).replace(/```json/gi, "").replace(/```/g, "").trim();
}

// Deterministic offline panel so a dead API never blocks a live round.
function offlineFeedback(team) {
  const { persona } = team.hand;
  return [
    { name: "Focus group (offline mode)", age: 0, city: "—", occupation: "panel",
      verdict: "maybe",
      reaction: "AI feedback is unavailable right now, so judges should score this round manually. The positioning is on file with the host. Check that ANTHROPIC_API_KEY is set in the server's .env." },
    { name: persona.name, age: 0, city: "—", occupation: "target persona",
      verdict: "maybe",
      reaction: "Reread your positioning as this exact person: " + persona.note + " Does the first line tell them why this is for them?" }
  ];
}

// ---------- boot ----------
server.listen(PORT, () => {
  const ips = [];
  for (const list of Object.values(os.networkInterfaces())) {
    for (const i of list || []) if (i.family === "IPv4" && !i.internal) ips.push(i.address);
  }
  console.log("\n  THE BRAND LAB  —  Round 2 server is live\n");
  console.log(`  Team view : http://localhost:${PORT}/`);
  console.log(`  Host view : http://localhost:${PORT}/host   (password: ${HOST_PASSWORD})`);
  if (ips.length) {
    console.log("\n  On the event network, teams open:");
    ips.forEach(ip => console.log(`    http://${ip}:${PORT}/`));
  }
  console.log(`\n  AI persona feedback: ${ANTHROPIC_API_KEY ? "ENABLED (" + MODEL + ")" : "OFFLINE — set ANTHROPIC_API_KEY in .env"}\n`);
});
