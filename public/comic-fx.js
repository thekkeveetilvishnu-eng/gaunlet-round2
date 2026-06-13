/* THE BRAND LAB — comic FX engine. Pure vanilla, zero dependencies.
   Everything degrades safely: if this script never runs, the app stays fully
   usable and visible (the .fx-on body class gates all the cosmetic hiding). */
(() => {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = window.matchMedia("(hover:hover) and (pointer:fine)").matches;
  const body = document.body;
  body.classList.add("fx-on");

  // ---------- loader ----------
  const loader = document.getElementById("loader");
  const fill = document.getElementById("loadFill");
  const statusEl = document.getElementById("loadStatus");
  const statuses = ["SUITING UP…", "SHUFFLING THE DECK…", "INKING THE PANELS…", "DEALING THE HAND…", "READY!"];
  if (loader && fill) {
    let p = 0, si = 0;
    const iv = setInterval(() => {
      p = Math.min(100, p + Math.random() * 18 + 6);
      fill.style.width = p + "%";
      const idx = Math.min(statuses.length - 1, Math.floor(p / 100 * statuses.length));
      if (idx > si) { si = idx; if (statusEl) statusEl.textContent = statuses[si]; }
      if (p >= 100) { clearInterval(iv); if (statusEl) statusEl.textContent = statuses[statuses.length - 1]; setTimeout(() => loader.classList.add("done"), 350); }
    }, 90);
    setTimeout(() => loader.classList.add("done"), 4000); // hard safety
  }

  // ---------- scroll reveals ----------
  const reveals = document.querySelectorAll(".reveal");
  if (reveals.length) {
    if (reduce || !("IntersectionObserver" in window)) {
      reveals.forEach(el => el.classList.add("in"));
    } else {
      const io = new IntersectionObserver((entries) => {
        entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
      }, { threshold: 0.12 });
      reveals.forEach(el => io.observe(el));
      setTimeout(() => reveals.forEach(el => el.classList.add("in")), 2500); // safety
    }
  }

  if (!fine || reduce) return; // skip cursor/trail/tilt on touch or reduced-motion

  // ---------- custom cursor ----------
  const dot = document.querySelector(".cursor-dot");
  const ring = document.querySelector(".cursor-ring");
  const label = document.getElementById("cursorLabel");
  let mx = innerWidth / 2, my = innerHeight / 2, rxv = mx, ryv = my;
  if (dot && ring) {
    addEventListener("pointermove", (e) => {
      mx = e.clientX; my = e.clientY;
      dot.style.transform = `translate(${mx}px,${my}px) translate(-50%,-50%)`;
      if (label) { label.style.left = mx + "px"; label.style.top = my + "px"; }
    });
    (function ringLoop() {
      rxv += (mx - rxv) * 0.2; ryv += (my - ryv) * 0.2;
      ring.style.transform = `translate(${rxv}px,${ryv}px) translate(-50%,-50%)`;
      requestAnimationFrame(ringLoop);
    })();
    const bind = () => document.querySelectorAll("a,button,.btn,.card,.hoverable,input,textarea,label.fake").forEach(el => {
      if (el.dataset.fxBound) return; el.dataset.fxBound = "1";
      el.addEventListener("pointerenter", () => {
        ring.classList.add("hovering");
        if (label && el.dataset.label) { label.textContent = el.dataset.label; label.style.opacity = 1; }
      });
      el.addEventListener("pointerleave", () => { ring.classList.remove("hovering"); if (label) label.style.opacity = 0; });
    });
    bind();
    new MutationObserver(bind).observe(body, { childList: true, subtree: true });
  }

  // ---------- web trail ----------
  const trailC = document.getElementById("webTrail");
  if (trailC) {
    const tx = trailC.getContext("2d");
    const size = () => { trailC.width = innerWidth; trailC.height = innerHeight; };
    size(); addEventListener("resize", size);
    const trail = [];
    addEventListener("pointermove", (e) => { trail.unshift({ x: e.clientX, y: e.clientY }); if (trail.length > 24) trail.pop(); });
    (function loop() {
      tx.clearRect(0, 0, trailC.width, trailC.height);
      for (let i = 1; i < trail.length; i++) {
        const f = 1 - i / trail.length;
        tx.strokeStyle = `rgba(224,32,47,${f * 0.5})`; tx.lineWidth = f * 3;
        tx.beginPath(); tx.moveTo(trail[i - 1].x, trail[i - 1].y); tx.lineTo(trail[i].x, trail[i].y); tx.stroke();
        if (i % 5 === 0) {
          tx.strokeStyle = `rgba(21,21,28,${f * 0.3})`; tx.lineWidth = 1;
          const dx = trail[i].x - trail[i - 1].x, dy = trail[i].y - trail[i - 1].y, L = Math.hypot(dx, dy) || 1;
          const nx = -dy / L * 7 * f, ny = dx / L * 7 * f;
          tx.beginPath(); tx.moveTo(trail[i].x - nx, trail[i].y - ny); tx.lineTo(trail[i].x + nx, trail[i].y + ny); tx.stroke();
        }
      }
      requestAnimationFrame(loop);
    })();
  }

  // ---------- click burst + web splat ----------
  const WORDS = ["POW!", "THWIP!", "BAM!", "ZAP!", "BOOM!", "SNIKT!", "KAPOW!", "WHAM!"];
  function burst(x, y) {
    const el = document.createElement("div"); el.className = "burst";
    el.style.left = x + "px"; el.style.top = y + "px";
    const word = WORDS[Math.floor(Math.random() * WORDS.length)];
    const col = Math.random() < 0.5 ? "#E0202F" : "#2342D6";
    el.innerHTML = `<svg viewBox="0 0 100 100"><polygon points="50,2 58,30 88,12 70,38 98,46 70,56 86,84 56,68 50,98 42,68 14,86 30,56 2,48 30,40 12,12 42,30" fill="${col}" stroke="#15151C" stroke-width="3"/></svg><b>${word}</b>`;
    body.appendChild(el);
    el.animate([{ transform: "scale(0) rotate(-20deg)" }, { transform: "scale(1) rotate(6deg)" }], { duration: 240, easing: "cubic-bezier(.2,1.4,.4,1)" });
    setTimeout(() => { el.animate([{ opacity: 1, transform: "scale(1) rotate(6deg)" }, { opacity: 0, transform: "scale(0) rotate(6deg)" }], { duration: 280, fill: "forwards" }); setTimeout(() => el.remove(), 280); }, 520);
  }
  function splat(x, y) {
    const el = document.createElement("div"); el.className = "websplat";
    el.style.left = x + "px"; el.style.top = y + "px";
    let spokes = "", rings = "";
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; spokes += `<line x1="60" y1="60" x2="${60 + Math.cos(a) * 56}" y2="${60 + Math.sin(a) * 56}"/>`; }
    for (let r = 14; r <= 52; r += 13) { let d = ""; for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI * 2; d += (i === 0 ? "M" : "L") + (60 + Math.cos(a) * r) + "," + (60 + Math.sin(a) * r); } rings += `<path d="${d}Z" fill="none"/>`; }
    el.innerHTML = `<svg width="120" height="120" viewBox="0 0 120 120" stroke="#15151C" stroke-width="1.6" opacity=".7">${spokes}${rings}</svg>`;
    body.appendChild(el);
    el.animate([{ transform: "translate(-50%,-50%) scale(.2)", opacity: 1 }, { transform: "translate(-50%,-50%) scale(1)", opacity: 1 }], { duration: 280, easing: "cubic-bezier(.2,1.4,.4,1)" });
    setTimeout(() => { el.animate([{ opacity: 0.8 }, { opacity: 0, transform: "translate(-50%,-50%) scale(1.15)" }], { duration: 500, fill: "forwards" }); setTimeout(() => el.remove(), 500); }, 380);
  }
  addEventListener("pointerdown", (e) => {
    if (e.target.closest("input,textarea")) return; // don't fire over text fields
    burst(e.clientX, e.clientY); splat(e.clientX, e.clientY);
  });

  // ---------- magnetic buttons ----------
  document.querySelectorAll(".btn").forEach((btn) => {
    btn.addEventListener("pointermove", (e) => {
      const r = btn.getBoundingClientRect();
      btn.style.setProperty("--tx", (e.clientX - r.left - r.width / 2) * 0.25 + "px");
      btn.style.setProperty("--ty", (e.clientY - r.top - r.height / 2) * 0.25 + "px");
      btn.style.translate = "var(--tx) var(--ty)";
    });
    btn.addEventListener("pointerleave", () => { btn.style.translate = "0 0"; });
  });

  // ---------- card tilt (dealt hand) ----------
  function bindTilt() {
    document.querySelectorAll(".card").forEach((c) => {
      if (c.dataset.tilt) return; c.dataset.tilt = "1";
      c.addEventListener("pointermove", (e) => {
        const r = c.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
        c.style.setProperty("--mx", px * 100 + "%"); c.style.setProperty("--my", py * 100 + "%");
        c.style.transform = `perspective(900px) rotateY(${(px - .5) * 12}deg) rotateX(${(.5 - py) * 12}deg)`;
      });
      c.addEventListener("pointerleave", () => { c.style.transform = ""; });
    });
  }
  bindTilt();
  new MutationObserver(bindTilt).observe(body, { childList: true, subtree: true });
})();
