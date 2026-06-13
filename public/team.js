// THE BRAND LAB — team client
(() => {
  const $ = (id) => document.getElementById(id);
  const wsUrl = (location.protocol === "https:" ? "wss://" : "ws://") + location.host;

  let ws, team = null, round = null, timerInt = null;
  let finalSubmitted = false, hasFeedback = false, revisionsLeft = 1;
  const STORE = "brandlab_team_id";

  // ---------- websocket ----------
  function connect() {
    ws = new WebSocket(wsUrl);
    ws.onopen = () => {
      const saved = localStorage.getItem(STORE);
      if (saved) ws.send(msg("team:resume", { teamId: saved }));
    };
    ws.onmessage = (e) => handle(JSON.parse(e.data));
    ws.onclose = () => { setTimeout(connect, 1500); };
  }
  const msg = (type, payload) => JSON.stringify({ type, payload });
  const send = (type, payload) => ws && ws.readyState === 1 && ws.send(msg(type, payload));

  function handle({ type, payload }) {
    switch (type) {
      case "team:joined":
        team = payload.team; round = payload.round;
        localStorage.setItem(STORE, team.id);
        enterApp(); break;
      case "team:expired":
        localStorage.removeItem(STORE); break;
      case "round:update":
        round = payload; applyRound(); break;
      case "team:feedback-pending":
        $("fbReady").classList.add("hidden");
        $("fbPending").classList.remove("hidden"); break;
      case "team:feedback":
        hasFeedback = true; revisionsLeft = payload.revisionsLeft;
        renderFeedback(payload.reactions); break;
      case "team:submitted":
        finalSubmitted = true; showDone(); break;
      case "error":
        toast(payload.message, true);
        $("fbPending").classList.add("hidden");
        if (!hasFeedback) $("fbReady").classList.remove("hidden");
        break;
    }
  }

  // ---------- join ----------
  $("joinBtn").onclick = () => {
    const name = $("teamName").value.trim();
    if (!name) return toast("Enter a team name.", true);
    send("team:join", { name });
  };
  $("teamName").addEventListener("keydown", (e) => { if (e.key === "Enter") $("joinBtn").click(); });

  function enterApp() {
    $("gate").classList.add("hidden");
    $("app").classList.remove("hidden");
    $("teamPill").textContent = team.name;
    // restore any saved submission
    const s = team.submission || {};
    $("brandName").value = s.brandName || "";
    $("tagline").value = s.tagline || "";
    $("positioning").value = s.positioning || "";
    $("voiceSample").value = s.voiceSample || "";
    if (s.logoName) $("logoLabel").textContent = s.logoName;
    countWords();
    if (team.feedback) { hasFeedback = true; renderFeedback(team.feedback); }
    if (team.finalSubmitted) { finalSubmitted = true; showDone(); }
    applyRound();
  }

  // ---------- round / timer ----------
  function applyRound() {
    if (!round) return;
    const started = round.started && round.startTime;
    $("waiting").classList.toggle("hidden", !!started);
    $("briefArea").classList.toggle("hidden", !started);
    if (started) {
      renderHand();
      $("durLabel").textContent = round.durationMin + " minutes";
      const unlockRemain = round.durationMin - round.feedbackUnlockMin;
      $("unlockAt").textContent = fmt(unlockRemain * 60);
      startTimer();
      updateFeedbackGate();
    }
  }

  function startTimer() {
    clearInterval(timerInt);
    const tick = () => {
      const elapsed = (round.serverNow ? (Date.now() - (round.startTime + (Date.now() - round.serverNow))) : (Date.now() - round.startTime)) / 1000;
      const remain = Math.max(0, round.durationMin * 60 - elapsed);
      const t = $("timer");
      t.textContent = fmt(remain);
      t.classList.remove("idle");
      t.classList.toggle("warn", remain <= 600 && remain > 0);
      updateFeedbackGate(remain);
      if (remain <= 0) { clearInterval(timerInt); t.textContent = "00:00"; }
    };
    tick(); timerInt = setInterval(tick, 1000);
  }

  function updateFeedbackGate(remainSecs) {
    if (finalSubmitted) return;
    const unlocked = round.feedbackUnlocked ||
      (remainSecs != null && remainSecs <= (round.durationMin - round.feedbackUnlockMin) * 60);
    $("fbLocked").classList.toggle("hidden", unlocked);
    if (!hasFeedback) $("fbReady").classList.toggle("hidden", !unlocked);
  }

  // ---------- hand ----------
  function renderHand() {
    if ($("hand").dataset.done) return;
    const h = team.hand;
    const card = (cls, type, c) =>
      `<div class="card ${cls}">
        <div class="ctype"><span class="dot"></span>${type}</div>
        <div class="cname">${esc(c.name)}</div>
        <p class="cnote">${esc(c.note)}</p>
      </div>`;
    $("hand").innerHTML =
      card("product", "Product", h.product) +
      card("persona", "Audience", h.persona) +
      card("constraint", "Constraint", h.constraint);
    $("hand").dataset.done = "1";
  }

  // ---------- autosave ----------
  let saveT;
  function autosave() {
    clearTimeout(saveT);
    saveT = setTimeout(() => {
      send("team:save", { submission: collect() });
    }, 500);
  }
  ["brandName", "tagline", "positioning", "voiceSample"].forEach((id) =>
    $(id).addEventListener("input", () => { if (id === "positioning") countWords(); autosave(); }));

  $("logo").addEventListener("change", (e) => {
    const f = e.target.files[0];
    $("logoLabel").textContent = f ? f.name : "No file chosen";
    autosave();
  });

  function collect() {
    return {
      brandName: $("brandName").value,
      tagline: $("tagline").value,
      positioning: $("positioning").value,
      voiceSample: $("voiceSample").value,
      logoName: $("logo").files[0] ? $("logo").files[0].name : (team.submission?.logoName || "")
    };
  }

  function countWords() {
    const w = $("positioning").value.trim().split(/\s+/).filter(Boolean).length;
    const el = $("posCount");
    el.textContent = w + " / 100 words";
    el.style.color = w > 100 ? "var(--constraint)" : "var(--ink-soft)";
  }

  // ---------- feedback ----------
  $("fbBtn").onclick = () => {
    const positioning = $("positioning").value.trim();
    if (positioning.length < 20) return toast("Write a fuller positioning statement first.", true);
    send("team:feedback", { positioning, brandName: $("brandName").value });
  };

  function renderFeedback(reactions) {
    $("fbPending").classList.add("hidden");
    $("fbReady").classList.add("hidden");
    const box = $("fbResults");
    box.classList.remove("hidden");
    box.innerHTML = reactions.map((r) => {
      const initials = (r.name || "?").split(/\s+/).map(x => x[0]).join("").slice(0, 2).toUpperCase();
      const v = (r.verdict || "maybe").toLowerCase();
      const meta = [r.age ? r.age : null, r.city && r.city !== "—" ? r.city : null, r.occupation].filter(Boolean).join(" · ");
      return `<div class="reaction">
        <div class="avatar">${esc(initials)}</div>
        <div>
          <div class="who"><b>${esc(r.name)}</b><span>${esc(meta)}</span>
            <span class="verdict ${v}">${esc(v)}</span></div>
          <p>${esc(r.reaction)}</p>
        </div>
      </div>`;
    }).join("");

    const rev = $("revPill");
    if (revisionsLeft > 0) {
      box.insertAdjacentHTML("beforeend",
        `<div style="margin-top:16px" class="btnrow">
          <button id="reviseBtn" class="btn ghost">Revise &amp; test again (1 left)</button>
          <span class="muted mono" style="font-size:12px">Edit your positioning above first</span>
        </div>`);
      $("reviseBtn").onclick = () => {
        send("team:feedback", { positioning: $("positioning").value.trim(), brandName: $("brandName").value });
        box.classList.add("hidden");
      };
      rev.textContent = revisionsLeft + " revision left";
    } else {
      rev.textContent = "final read";
      rev.classList.add("warn");
    }
  }

  // ---------- submit ----------
  $("submitBtn").onclick = () => {
    if (!confirm("Submit your final brand? You can't edit after this.")) return;
    send("team:final-submit", { submission: collect() });
  };

  function showDone() {
    ["briefArea"].forEach(() => {});
    document.querySelectorAll("#briefArea input, #briefArea textarea, #fbBtn, #submitBtn")
      .forEach(el => el.disabled = true);
    $("doneState").classList.remove("hidden");
    $("doneState").scrollIntoView({ behavior: "smooth" });
  }

  // ---------- util ----------
  function fmt(s) {
    s = Math.max(0, Math.floor(s));
    const m = Math.floor(s / 60), ss = s % 60;
    return String(m).padStart(2, "0") + ":" + String(ss).padStart(2, "0");
  }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }
  let toastT;
  function toast(text, err) {
    const el = $("toast"); el.textContent = text;
    el.classList.toggle("err", !!err); el.classList.add("show");
    clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove("show"), 3200);
  }

  connect();
})();
