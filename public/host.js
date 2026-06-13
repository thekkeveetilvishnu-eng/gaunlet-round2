// THE BRAND LAB — host console
(() => {
  const $ = (id) => document.getElementById(id);
  const wsUrl = (location.protocol === "https:" ? "wss://" : "ws://") + location.host;
  let ws, round = null, teams = [], timerInt = null, drawerId = null;

  function connect() {
    ws = new WebSocket(wsUrl);
    ws.onmessage = (e) => handle(JSON.parse(e.data));
    ws.onclose = () => setTimeout(connect, 1500);
  }
  const send = (type, payload) => ws && ws.readyState === 1 && ws.send(JSON.stringify({ type, payload }));

  function handle({ type, payload }) {
    if (type === "host:joined") { $("gate").classList.add("hidden"); $("console").classList.remove("hidden"); }
    else if (type === "host:state") { round = payload.round; teams = payload.teams; render(); }
    else if (type === "error") toast(payload.message, true);
  }

  $("hostJoin").onclick = () => send("host:join", { password: $("pw").value });
  $("pw").addEventListener("keydown", e => { if (e.key === "Enter") $("hostJoin").click(); });

  $("startBtn").onclick = () => {
    if (round && round.started && !confirm("Round already running. Restart the timer for everyone?")) return;
    send("host:start", { durationMin: Number($("dur").value) || 90 });
  };
  $("forceBtn").onclick = () => send("host:force-feedback", {});
  $("closeBtn").onclick = () => { if (confirm("Close the round? Teams can no longer submit.")) send("host:close", {}); };
  $("resetBtn").onclick = () => { if (confirm("Wipe ALL teams and reset Round 2? This cannot be undone.")) send("host:reset", {}); };

  function render() {
    // status + counts
    const sp = $("statusPill");
    if (round.closed) { sp.textContent = "round closed"; sp.className = "pill warn"; }
    else if (round.started) { sp.textContent = "live"; sp.className = "pill live"; }
    else { sp.textContent = "not started"; sp.className = "pill"; }

    $("teamCount").textContent = teams.length + (teams.length === 1 ? " team in lab" : " teams in lab");
    const submitted = teams.filter(t => t.finalSubmitted).length;
    $("subCount").textContent = submitted + " of " + teams.length + " submitted";

    startTimer();

    // table
    $("empty").classList.toggle("hidden", teams.length > 0);
    const sorted = [...teams].sort((a, b) => Number(b.finalSubmitted) - Number(a.finalSubmitted) || a.name.localeCompare(b.name));
    $("rows").innerHTML = sorted.map(t => {
      const tested = t.feedback ? `tested (${t.revisionsUsed} rev)` : "—";
      const status = t.finalSubmitted
        ? `<span class="pill done">submitted</span>`
        : `<span class="pill">in progress</span>`;
      const time = t.submittedAt ? new Date(t.submittedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—";
      return `<div class="trow" data-id="${t.id}" style="cursor:pointer">
        <div class="tname">${esc(t.name)}</div>
        <div class="brandcell">${esc(t.submission.brandName || "—")}<small>${esc(t.submission.tagline || "")}</small></div>
        <div class="dim">${tested}</div>
        <div>${status}</div>
        <div class="dim">${time}</div>
      </div>`;
    }).join("");

    $("rows").querySelectorAll(".trow").forEach(r =>
      r.onclick = () => openDrawer(r.dataset.id));

    if (drawerId) openDrawer(drawerId, true); // refresh open drawer
  }

  function startTimer() {
    clearInterval(timerInt);
    const t = $("timer");
    if (!round.started || !round.startTime) { t.textContent = "--:--"; t.className = "timer idle"; return; }
    const drift = Date.now() - (round.serverNow || Date.now());
    const tick = () => {
      const elapsed = (Date.now() - drift - round.startTime) / 1000;
      const remain = Math.max(0, round.durationMin * 60 - elapsed);
      t.textContent = fmt(remain);
      t.className = "timer" + (remain <= 600 && remain > 0 ? " warn" : "");
      if (remain <= 0) clearInterval(timerInt);
    };
    tick(); timerInt = setInterval(tick, 1000);
  }

  // ---------- drawer ----------
  function openDrawer(id, keep) {
    const t = teams.find(x => x.id === id);
    if (!t) return;
    drawerId = id;
    const h = t.hand, s = t.submission;
    const cardLine = (label, c, color) =>
      `<div style="display:flex;gap:8px;align-items:baseline;margin:4px 0">
        <span class="mono" style="font-size:10px;letter-spacing:.12em;text-transform:uppercase;color:${color};min-width:78px">${label}</span>
        <span style="font-size:14px"><b>${esc(c.name)}</b></span></div>`;
    const fb = t.feedback ? t.feedback.map(r =>
      `<div class="reaction"><div class="avatar">${esc((r.name||"?").split(/\s+/).map(x=>x[0]).join("").slice(0,2).toUpperCase())}</div>
        <div><div class="who"><b>${esc(r.name)}</b> <span class="verdict ${(r.verdict||"maybe").toLowerCase()}">${esc(r.verdict||"maybe")}</span></div>
        <p>${esc(r.reaction)}</p></div></div>`).join("") : `<p class="muted">Not tested yet.</p>`;

    $("drawerBody").innerHTML = `
      <h2 style="font-family:var(--display);margin:0 0 2px">${esc(t.name)}</h2>
      <p class="muted mono" style="font-size:12px;margin:0 0 16px">${t.finalSubmitted ? "FINAL SUBMISSION" : "IN PROGRESS — not yet final"}</p>

      <div class="panel" style="padding:16px;margin-bottom:14px">
        <div class="eyebrow" style="margin-bottom:6px">Dealt hand</div>
        ${cardLine("Product", h.product, "var(--product)")}
        ${cardLine("Audience", h.persona, "var(--persona)")}
        ${cardLine("Constraint", h.constraint, "var(--constraint)")}
      </div>

      <div class="panel" style="padding:16px;margin-bottom:14px">
        <div class="eyebrow">Brand name</div>
        <p style="font-family:var(--display);font-size:20px;margin:4px 0 14px">${esc(s.brandName || "—")}</p>
        <div class="eyebrow">Tagline</div>
        <p style="margin:4px 0 14px">${esc(s.tagline || "—")}</p>
        <div class="eyebrow">Positioning</div>
        <p style="margin:4px 0 14px;white-space:pre-wrap">${esc(s.positioning || "—")}</p>
        <div class="eyebrow">Brand voice sample</div>
        <p style="margin:4px 0 14px;white-space:pre-wrap">${esc(s.voiceSample || "—")}</p>
        <div class="eyebrow">Logo file</div>
        <p class="mono" style="font-size:13px;margin:4px 0 0">${esc(s.logoName || "none uploaded")}</p>
      </div>

      <div class="panel" style="padding:16px">
        <div class="eyebrow" style="margin-bottom:8px">Panel feedback (${t.revisionsUsed} revision used)</div>
        ${fb}
      </div>`;
    $("drawer").classList.remove("hidden");
  }
  window.__closeDrawer = () => { drawerId = null; $("drawer").classList.add("hidden"); };
  $("drawer").addEventListener("click", e => { if (e.target === $("drawer")) window.__closeDrawer(); });

  // ---------- util ----------
  function fmt(s) { s = Math.max(0, Math.floor(s)); return String(Math.floor(s/60)).padStart(2,"0")+":"+String(s%60).padStart(2,"0"); }
  function esc(s){return String(s==null?"":s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));}
  let toastT; function toast(text,err){const el=$("toast");el.textContent=text;el.classList.toggle("err",!!err);el.classList.add("show");clearTimeout(toastT);toastT=setTimeout(()=>el.classList.remove("show"),3200);}

  connect();
})();
