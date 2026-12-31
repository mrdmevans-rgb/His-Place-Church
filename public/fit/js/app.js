/* Renewed Strength: main app. Vanilla JS. Data is saved on the device and synced to the person's account. */
(() => {
  "use strict";
  // Every piece has to be here before the app starts. index.html asks for a missing one again, then offers a Try again button.
  if (window.RS_MISS && window.RS_MISS().length) return;
  window.RS_ON = true;
  const APP = "Renewed Strength";
  const KEY = "renewed.v1";
  const API = (window.RS_CONFIG && window.RS_CONFIG.api) || "api/";
  const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const app = document.getElementById("app");
  const tabs = document.getElementById("tabs");

  // ---------- State ----------
  const blank = () => ({ profile: null, plan: null, sessions: [], weights: [], activities: [], steps: [], wins: [], measures: [], health: [], breaks: [], comeback: null, habit: null, habitsDone: [], accepted: null, active: null, settings: { theme: "dark", faith: true }, community: { token: null, user: null, group: null } });
  let S;
  try { S = Object.assign(blank(), JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) { S = blank(); }
  // save(false) stores without counting as a change, used when sync writes its own bookkeeping.
  // Each synced setting (profile, plan, and so on) keeps its own last changed time, so a save on one device
  // can't undo a different change made on another. Times are nudged toward the server clock.
  const STAMPED = ["profile", "plan", "accepted", "settings", "habit", "habitsDone", "comeback", "foods", "mealsets", "exNotes", "myWorkouts", "shop", "mile", "bal"];
  let lastSaved = {};
  const snap = () => { const o = {}; STAMPED.forEach(k => { o[k] = JSON.stringify(S[k] === undefined ? null : S[k]); }); return o; };
  lastSaved = snap();
  // Each entry somebody changes gets its own time too, so an old copy on another device can't undo the edit.
  const ROWS = { sessions: "id", activities: "id", wins: "id", measures: "id", health: "id", breaks: "id", moves: "id", meals: "id", checks: "id", weights: "date", steps: "date", sleep: "date" };
  let lastRows = {};
  const rowSnap = mark => { const all = {}; Object.keys(ROWS).forEach(k => { const m = new Map(), old = lastRows[k]; (S[k] || []).forEach(x => { if (!x || x[ROWS[k]] == null) return; let j = JSON.stringify(x); if (mark && old && old.has(x[ROWS[k]]) && old.get(x[ROWS[k]]) !== j) { x._u = Date.now() + (S.skew || 0); j = JSON.stringify(x); } m.set(x[ROWS[k]], j); }); all[k] = m; }); lastRows = all; };
  rowSnap();
  // Whose data is on this device. It stays put after they sign out, so the next person's account never mixes with it.
  if (S.community && S.community.user && S.community.user.id && !S.owner) S.owner = S.community.user.id;
  const save = (touch = true) => {
    rowSnap(touch);
    if (touch) {
      S.changedAt = Date.now(); S.dirty = 1;
      const now = snap(); S.keyAt = Object.assign({}, S.keyAt || {});
      STAMPED.forEach(k => { if (lastSaved[k] !== undefined && lastSaved[k] !== now[k]) S.keyAt[k] = Date.now() + (S.skew || 0); });
      lastSaved = now;
    } else lastSaved = snap();
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast("Couldn't save on this device. Storage may be full or blocked."); }
    if (touch) schedulePush();
  };

  // ---------- Helpers ----------
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const todayISO = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
  const fmtDate = iso => new Date(iso + (iso.length === 10 ? "T12:00:00" : "")).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
  const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  const weekStart = (d = new Date()) => { const x = new Date(d); x.setHours(0, 0, 0, 0); const day = (x.getDay() + 6) % 7; x.setDate(x.getDate() - day); return x; };
  const inThisWeek = iso => new Date(iso + "T12:00:00") >= weekStart();
  const ago = ts => { const s = Math.floor(Date.now() / 1000 - ts); if (s < 60) return "just now"; if (s < 3600) return Math.floor(s / 60) + "m ago"; if (s < 86400) return Math.floor(s / 3600) + "h ago"; return Math.floor(s / 86400) + "d ago"; };
  const thumb = id => `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;
  const thumbHQ = id => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
  const yt = id => `https://www.youtube.com/watch?v=${id}`;
  const ytSearch = name => `https://www.youtube.com/results?search_query=${encodeURIComponent(name + " proper form physical therapist")}`;
  const colorFor = s => ["#9be15d", "#3ec7e0", "#ff4f5e", "#ffc542", "#a98bff", "#ff8ad8"][[...String(s)].reduce((a, c) => a + c.charCodeAt(0), 0) % 6];

  const I = {
    moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/></svg>',
    dots: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2.2"/><circle cx="12" cy="12" r="2.2"/><circle cx="19" cy="12" r="2.2"/></svg>',
    camera: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
    scan: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 8V5h3M17 5h3v3M20 16v3h-3M7 19H4v-3"/><path d="M8 9v6M11 9v6M14 9v6M17 9v6"/></svg>',
    book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5M8 7h7M8 11h7"/></svg>',
    fork: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M17 21V3c-2 1-3 4-3 8h3"/></svg>',
    shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 3l8 3v6c0 4.6-3.4 8.4-8 9-4.6-.6-8-4.4-8-9V6z"/><path d="M9 12l2 2 4-4"/></svg>',
    today: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/></svg>',
    plan: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="17" rx="3"/><path d="M3 9h18M8 2v4M16 2v4"/></svg>',
    log: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19V5M4 19h16M8 15l4-4 3 3 5-6"/></svg>',
    lib: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 9l5 3-5 3z" fill="currentColor"/></svg>',
    group: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5"/><circle cx="17" cy="9" r="2.5"/><path d="M16.5 14.6c2.6.2 4.4 2 5 4.9"/></svg>',
    gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M15 5l-7 7 7 7"/></svg>',
    play: '<svg viewBox="0 0 24 24"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg>',
    walk: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="13" cy="4.5" r="2"/><path d="M10 21l2.5-6 2.5 2.5V21M8 11l3-3.5 3.5 1L16.5 12l2.5 1M12.5 15l-1-5"/></svg>',
    up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 17l6-6 4 4 7-7M15 8h6v6"/></svg>',
    shuffle: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/></svg>',
    coach: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4h6v3H9z"/><path d="M15 5h2a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2"/><path d="M9 12l2 2 4-4M9 17h6"/></svg>',
    bolt: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M13 2L4 14h7l-1 8 9-12h-7z"/></svg>',
    dumbbell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/></svg>',
    star: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.8l2.8 5.8 6.3.8-4.6 4.4 1.2 6.3L12 17l-5.7 3.1 1.2-6.3L2.9 9.4l6.3-.8z"/></svg>',
    flame: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2c1 3.5 5.5 6 5.5 11a5.5 5.5 0 0 1-11 0c0-2.4 1.2-4 2.6-5.3.2 1.8 1 3 2.2 3.4C11 8.5 11.5 5 12 2z"/></svg>',
    down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7l6 6 4-4 6 6M20 10v5h-5"/></svg>',
    heart: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 20.5s-8-4.7-8-10.6A4.4 4.4 0 0 1 12 7.3a4.4 4.4 0 0 1 8 2.6c0 5.9-8 10.6-8 10.6z"/></svg>',
    bell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4"/></svg>',
    chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><path d="M4 5h16v11H9l-5 4z"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7.5 7.5L12 3l4.5 4.5"/><path d="M8 10H6a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2h-2"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>',
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V5.5A1.5 1.5 0 0 0 14.5 4h-9A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H8"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M6 6l12 12M18 6L6 18"/></svg>'
  };

  let toastTimer;
  function toast(msg) {
    let t = $(".toast"); if (!t) { t = document.createElement("div"); t.className = "toast"; t.setAttribute("role", "status"); document.body.appendChild(t); }
    t.textContent = msg; t.classList.remove("hidden"); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.add("hidden"), 3200);
  }

  function modal(html, onMount) {
    const bg = document.createElement("div"); bg.className = "modal-bg";
    bg.innerHTML = `<div class="modal" role="dialog" aria-modal="true"><div class="row between" style="margin-bottom:8px"><span></span><button class="iconbtn" data-close aria-label="Close">${I.close}</button></div>${html}</div>`;
    const close = () => { bg.remove(); document.body.style.overflow = $(".modal-bg") ? "hidden" : ""; };
    bg.addEventListener("click", e => { if (e.target === bg || e.target.closest("[data-close]")) close(); });
    document.body.appendChild(bg); document.body.style.overflow = "hidden";
    if (onMount) onMount(bg, close);
    return close;
  }

  // A short devotional for every day of the year, from js/devotions.js.
  function dailyDevo(d = new Date()) {
    if (typeof DAILY === "undefined") return null;
    const i = Math.round((Date.UTC(2024, d.getMonth(), d.getDate()) - Date.UTC(2024, 0, 1)) / 864e5);
    const r = DAILY[i]; return r ? { title: r[0], ref: r[1], text: r[2], body: r[3], step: r[4], key: String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0") } : null;
  }
  function dailyCard(x, label = "Today's devotional", link = true) {
    if (!x || !S.settings.faith) return "";
    return `<div class="card verse daily"><div class="vlabel">${esc(label)}</div><h3>${esc(x.title)}</h3>
      <p class="vtext">${esc(x.text)}</p><p class="vref">${esc(x.ref)} (KJV)</p>
      <p class="small vnote">${esc(x.body)}</p>
      <div class="dstep"><b>Today's step</b><span>${esc(x.step)}</span></div>
      <div class="row between dfoot">${link ? `<a class="dmore small" href="#/devotions">More devotionals</a>` : "<span></span>"}<button class="btn small dshare" data-dshare="${x.key}">${I.share} Share</button></div></div>`;
  }

  function verseCard(v, label = "Today's encouragement") {
    if (!v || !S.settings.faith) return "";
    return `<div class="card verse"><div class="vlabel">${esc(label)}</div>
      <p class="vtext">${esc(v.text)}</p>
      <p class="vref">${esc(v.ref)} (KJV)</p>
      <p class="small vnote">${esc(v.note)}</p></div>`;
  }

  // ---------- Profile math ----------
  const P = () => S.profile || {};
  // Two answers that call for a doctor before any workout at all: chest pain, and passing out or losing balance from dizziness.
  const RED = [1, 2];
  const redFlags = p => p && !p.cleared ? RED.map(i => SCREEN[i]).filter(q => (p.screening || []).includes(q)) : [];
  function setScreening(p, list) { const had = p.screening || []; if (list.some(q => !had.includes(q)) || !list.length) delete p.cleared; p.screening = list; }
  const screenBoxes = list => SCREEN.map((q, i) => `<label class="check"><input type="checkbox" name="scr" value="${i}" ${(list || []).includes(q) ? "checked" : ""}><span>${esc(q)}</span></label>`).join("");
  const screenRead = root => $$("input[name=scr]:checked", root).map(x => SCREEN[x.value]);
  function healthCheckModal(done) {
    modal(`<h2>Your health check</h2><p class="small muted">Keep this current. If something changes with your health, check it here and your plan goes easier. If something no longer applies, uncheck it.</p>${screenBoxes(P().screening)}<button class="btn primary block" id="hcs" style="margin-top:12px">Save</button>`, (bg, close) => {
      $("#hcs", bg).onclick = () => { setScreening(P(), screenRead(bg)); dropUntouched(); save(); close(); toast("Saved. Your plan matches it."); if (done) done(); else render(); };
    });
  }
  // A workout nobody has started gets rebuilt when their answers change.
  const dropUntouched = () => { if (S.active && !S.active.items.some(it => it.skip || it.sets.some(x => x.done))) S.active = null; };
  function clearedBy() {
    if (!confirm("Has a doctor or nurse told you it's okay for you to exercise?")) return false;
    P().cleared = todayISO(); save(); toast("Good. Thanks for getting that checked."); return true;
  }
  function holdPage() {
    const red = redFlags(P());
    app.innerHTML = `${header("See your doctor first", "Before you work out", { back: "#/today", noLog: true })}
      <div class="banner stop"><b>If it's happening right now, call 911.</b> That means chest pain, pressure, or tightness, trouble breathing, or you just passed out.</div>
      <div class="card"><p style="margin-top:0">On your health check, you told us:</p><ul>${red.map(q => `<li><b>${esc(q)}</b></li>`).join("")}</ul>
        <p>That can be a sign of something with your heart, so please talk with a doctor before any workout, even an easy one. Call their office and tell them what you're feeling. They'd much rather hear from you now.</p>
        <p class="small muted" style="margin-bottom:0">Your plan will be right here when you're ready. Until then, you can still log your food, read the devotional, and lean on a partner.</p></div>
      <button class="btn primary block" id="hpok">My doctor has cleared me</button>
      <button class="btn block" id="hpfix" style="margin-top:10px">Change my answers</button>
      <a class="btn ghost block" href="#/today" style="margin-top:10px">Not yet</a>`;
    $("#hpok").onclick = () => { if (clearedBy()) render(); };
    $("#hpfix").onclick = () => healthCheckModal();
  }
  function screeningFlags(p) { return (p.screening || []).filter(Boolean); }
  function currentWeight() { const w = [...S.weights].sort((a, b) => a.date < b.date ? -1 : 1).pop(); return w ? w.lb : Number(P().weightLb) || null; }
  function strengthCount() { return S.sessions.filter(s => s.type === "strength").length; }
  const liftDays = () => S.sessions.filter(x => x.type === "strength").map(x => x.date);
  const weekOn = iso => Planner.weekNumber(S.plan, new Date(iso + "T12:00:00"), liftDays());
  function week() { return S.plan ? weekOn(todayISO()) : 1; }
  function labelsList() { return Planner.labels(P()); }
  // Whatever comes after the most recent strength workout, so a missed day never throws off the rotation.
  function nextLabel() {
    const L = labelsList();
    const last = S.sessions.filter(s => s.type === "strength" && !s.custom).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0).pop();
    return last && L.includes(last.label) ? L[(L.indexOf(last.label) + 1) % L.length] : L[0];
  }
  // "Workout A" for plan workouts, or the name they gave one they built.
  const wName = x => x.custom ? x.label : "Workout " + x.label;
  const PAT = { squat: ["Legs", "#9be15d"], lunge: ["Legs", "#9be15d"], calves: ["Legs", "#9be15d"], hinge: ["Hips and glutes", "#ffc542"], push: ["Push", "#ff6b6b"], shoulders: ["Shoulders", "#ff9f5a"],
    arms: ["Arms", "#ff8ad8"], pull: ["Pull", "#3ec7e0"], pullup: ["Pull up", "#3ec7e0"], core: ["Core", "#a98bff"], carry: ["Carry", "#a98bff"], cardio: ["Cardio", "#ff5c8a"], mobility: ["Stretch", "#5ee0c0"], skill: ["Skill", "#5ee0c0"] };
  const pat = ex => PAT[ex.pattern] || ["Move", "#a1a1a8"];
  const chip = ex => `<span class="chip" style="--pc:${pat(ex)[1]}">${esc(pat(ex)[0])}</span>`;
  const LVL = ["", "Beginner", "Building", "Progressing", "Advanced"];
  const PUSH_OPTS = [["ease", "Ease in. Slow and gentle, no rush to move up."], ["steady", "Steady. The standard pace, stepping up as you get stronger."], ["all", "All in. Move up faster, extra sets, and advanced moves once you're ready."]];
  const isoOf = d => new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  const repsTxt = it => it.time ? it.time : /\d$/.test(String(it.reps)) ? it.reps + " reps" : it.reps;
  const PARTS = [["knees", "Knees"], ["hips", "Hips"], ["back", "Low back"], ["shoulders", "Shoulders"], ["wrists", "Wrists or hands"], ["balance", "Balance"], ["floor", "Getting on the floor"], ["seated", "I need to stay seated"]];
  const partName = k => (PARTS.find(x => x[0] === k) || [k, k])[1];
  const PHASES = [["Learn the moves", "Weeks 1 to 4", "Light or no weight, 2 to 3 sets. You're teaching your body the patterns and letting joints and tendons adapt. Leave every session feeling like you could have done a little more."],
    ["Build the base", "Weeks 5 to 8", "Exercises step up a level where it's safe for you. Start adding small amounts of weight when the last 2 reps still feel controlled."],
    ["Progress steadily", "Week 9 and up", "More challenging versions unlock. Keep adding weight or reps slowly. When you finish every set with room to spare two sessions in a row, add 2.5 to 5 lb."]];
  const greet = () => { const h = new Date().getHours(); return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening"; };

  function phaseBar() {
    const wk = week(), ph = Planner.phaseFor(wk);
    const fill = i => i + 1 < ph ? 100 : i + 1 > ph ? 0 : ph === 3 ? 100 : Math.round((((wk - 1) % 4) + 1) / 4 * 100);
    return `<div class="phasebar"><div class="row between small"><b>Week ${wk}: ${PHASES[ph - 1][0]}</b><span class="muted">Phase ${ph} of 3</span></div>
      <div class="segs">${PHASES.map((x, i) => `<i><b style="width:${fill(i)}%"></b></i>`).join("")}</div></div>`;
  }

  // Moving a workout day for one week, when life happens. The regular schedule stays the same.
  const FULLDAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const movesList = () => (S.moves || []).filter(m => m && m.id && !(S.deleted || []).includes(m.id));
  function plannedOn(iso) {
    const ms = movesList();
    if (ms.some(m => m.to === iso)) return true;
    if (ms.some(m => m.from === iso)) return false;
    return (P().dayList || []).includes(new Date(iso + "T12:00:00").getDay());
  }
  const dayName = iso => FULLDAY[new Date(iso + "T12:00:00").getDay()];
  function shiftDay(from) {
    const t = todayISO(), end = plusDays(isoOf(weekStart()), 6), mv = movesList().find(m => m.to === from);
    const opts = []; for (let d = t; d <= end; d = plusDays(d, 1)) if (d !== from && !plannedOn(d) && !S.sessions.some(x => x.date === d)) opts.push(d);
    const label = d => d === t ? "Today" : d === plusDays(t, 1) ? "Tomorrow" : dayName(d);
    modal(`<h2>Move ${from === t ? "today's" : dayName(from) + "'s"} workout</h2>
      <p class="small muted">Life happens. Pick another day this week, and your plan, your week tracker, and your reminders will follow it. Your regular days stay the same next week.</p>
      ${opts.length ? `<div id="mvopts" style="display:grid;gap:8px">${opts.map(d => `<button class="btn block" data-mv="${d}">${label(d)}, ${esc(fmtDate(d).replace(/^\w+, /, ""))}</button>`).join("")}</div>`
        : `<div class="banner info small">There aren't any open days left this week. You can still work out any day you're able, and it'll count. If you need a few days off, take a break instead so your streak stays safe.</div>`}
      ${mv ? `<button class="btn block" id="mvback" style="margin-top:10px">Put it back on ${dayName(mv.from)}</button>` : ""}
      <button class="btn ghost block" data-close style="margin-top:8px">Never mind</button>`, (bg, close) => {
      const done = msg => { save(); close(); toast(msg); render(); };
      const drop = id => { S.moves = movesList().filter(m => m.id !== id); S.deleted = [...(S.deleted || []), id]; };
      $$("[data-mv]", bg).forEach(b => b.onclick = () => {
        const to = b.dataset.mv, origin = mv ? mv.from : from;
        if (mv) drop(mv.id);
        S.moves = movesList().filter(m => m.from >= plusDays(t, -30));
        if (origin !== to) S.moves.push({ id: uid(), from: origin, to });
        done(origin === to ? `Back on ${dayName(to)}.` : `Moved to ${to === t ? "today" : to === plusDays(t, 1) ? "tomorrow" : dayName(to)}. You've got this.`);
      });
      if ($("#mvback", bg)) $("#mvback", bg).onclick = () => { drop(mv.id); done(`Back on ${dayName(mv.from)}.`); };
    });
  }

  // Monday to Sunday: what's done, what's missed, and what's coming, with the workout letter on each planned day.
  // Which of the days left this week are for a strength workout. When somebody has more exercise days than workouts, the
  // workouts spread out so muscles get a day off in between, and the days around them are for walking.
  function liftSet() {
    const t = todayISO(), end = plusDays(isoOf(weekStart()), 6), left = Math.max(0, (S.plan ? S.plan.strengthDays : 3) - weekStats().workouts), did = liftDays().filter(d => d <= t).sort().pop();
    const cand = []; for (let d = t; d <= end; d = plusDays(d, 1)) if (plannedOn(d) && !(d === t && did === t)) cand.push(d);
    if (cand.length <= left) return new Set(cand);
    if (!left) return new Set();
    const day = d => Math.round(Date.parse(d + "T12:00:00Z") / 864e5); let best = [], top = -1;
    const walk = (from, got) => {
      if (got.length === left) { const all = (did ? [did] : []).concat(got).map(day), gap = all.slice(1).reduce((n, x, i) => n + Math.min(2, x - all[i]), 0); if (gap > top) { top = gap; best = got; } return; }
      for (let i = from; i < cand.length; i++) walk(i + 1, got.concat(cand[i]));
    };
    walk(0, []); return new Set(best);
  }
  // Has a plan and hasn't done a workout yet. Any day is a good day for the first one.
  const firstUp = () => !!S.plan && !S.sessions.length;

  function weekDays() {
    const p = P(), ws = weekStart(), today = todayISO(), L = labelsList();
    const lifts = liftSet(), born = S.plan && S.plan.startDate, fresh = firstUp(); let li = L.indexOf(nextLabel());
    const doneToday = S.sessions.some(s => s.date === today) || S.activities.some(a => a.date === today);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(ws); d.setDate(d.getDate() + i);
      const iso = isoOf(d), dow = d.getDay(), planned = plannedOn(iso);
      const ss = S.sessions.filter(s => s.date === iso && s.type === "strength"), acts = S.activities.filter(a => a.date === iso);
      let state, tag = "";
      if (ss.length) { state = "done"; tag = ss.map(s => s.custom ? "mine" : s.label).join(" "); }
      else if (acts.length) { state = "done"; tag = "Move"; }
      else if (iso < today) { state = planned ? "missed" : "rest"; }
      else if (planned && !(iso === today && doneToday)) { if (lifts.has(iso)) { tag = L[li % L.length]; li++; } else tag = "Move"; state = "up"; }
      else state = "rest";
      // Nothing was planned before they signed up, and a brand new person has nothing to rest from yet.
      if (fresh && !ss.length && !acts.length && (born && iso < born || state === "rest" && iso === today)) { state = "rest"; tag = "none"; }
      return { iso, dow, state, tag, today: iso === today, past: iso <= today };
    });
  }
  function tracker() {
    return `<div class="week">${weekDays().map(x => {
      const inner = x.state === "done" ? I.check : x.state === "up" && x.tag !== "Move" ? esc(x.tag) : x.state === "up" ? I.walk : "";
      const below = x.state === "done" ? (x.tag === "Move" ? "Moved" : "Did " + x.tag) : x.state === "missed" ? "Open" : x.state === "rest" ? x.tag === "none" ? "" : "Rest" : x.tag === "Move" ? "Walk" : "Train";
      return `<button class="wd ${x.state}${x.today ? " today" : ""}" data-day="${x.iso}" ${x.past || x.state === "up" ? "" : "disabled"} aria-label="${DAYS[x.dow]}, ${x.state === "missed" ? "planned workout not logged. Tap to log it or move it" : below || "nothing planned"}${!x.past && x.state === "up" ? ". Tap to move it" : ""}">
        <span class="dn">${x.today ? "Today" : DAYS[x.dow]}</span><i>${inner}</i><span class="dt">${below}</span></button>`; }).join("")}</div>`;
  }
  function bindTracker() {
    $$(".wd[data-day]").forEach(b => b.onclick = () => {
      if (b.classList.contains("done")) return go("#/log");
      if (b.dataset.day > todayISO()) return shiftDay(b.dataset.day);
      quickLog(b.dataset.day);
    });
  }

  // Suggest stepping up when the last 3 workouts since the last change all felt easy and pain free.
  function readyForMore() {
    const t = Planner.tune(P()), n = strengthCount();
    if (t.program) return null;
    if (S.settings.nudgeOff && n - S.settings.nudgeOff < 6) return null;
    const recent = S.sessions.filter(s => s.type === "strength").slice(t.at || 0).slice(-3);
    if (week() >= 3 && t.boost < 2 && recent.length === 3 && recent.every(s => s.effort && s.effort <= 6 && !s.pain && s.feel !== "Rough")) return "step";
    if (week() >= 6 && !t.mix && n >= 10) return "mix";
    return null;
  }
  function readyBanner() {
    const r = readyForMore(); if (!r) return "";
    return r === "step" ? `<div class="card ready"><div class="ready-ic">${I.up}</div><div class="grow"><h3>Ready for a little more?</h3><p class="small">Your last 3 workouts felt manageable and pain free. Stepping up swaps in the next version of each exercise.</p>
        <div class="row wrap"><button class="btn small primary" data-ready="boost">Step it up</button><button class="btn small ghost" data-ready="mix">Just mix it up</button><button class="btn small ghost" data-ready="off">Not yet</button></div></div></div>`
      : `<div class="card ready"><div class="ready-ic">${I.shuffle}</div><div class="grow"><h3>Want some fresh exercises?</h3><p class="small">You've been at it a while. Mix it up keeps the same muscles working with different moves at your level.</p>
        <div class="row wrap"><button class="btn small primary" data-ready="mix">Mix it up</button><button class="btn small ghost" data-ready="off">I like it as is</button></div></div></div>`;
  }
  function bindReady() {
    $$("[data-ready]").forEach(b => b.onclick = () => {
      const k = b.dataset.ready;
      if (k === "off") { S.settings.nudgeOff = strengthCount(); save(); return render(); }
      if (k === "boost" && Planner.cautious(P()) && !confirm("With your age, weight, or health answers, it's smart to check with your doctor before you push harder. Have they said it's okay?")) return;
      tuneSet(t => { if (k === "boost") { t.boost = Math.min(2, t.boost + 1); t.at = strengthCount(); } else t.mix += 1; });
      toast(k === "boost" ? "Stepped up. Go easy on the first session with the new moves." : "Mixed it up. Take a look at your new exercises.");
      go("#/plan");
    });
  }

  // Change plan settings. A workout that's started but has nothing checked off gets rebuilt to match.
  function tuneSet(fn) {
    const p = P(); p.tune = Planner.tune(p); p.tune.swap = Object.assign({}, p.tune.swap); p.tune.avoid = [...p.tune.avoid]; p.tune.noFit = Object.assign({}, p.tune.noFit); p.tune.noGear = [...p.tune.noGear]; p.tune.once = Object.assign({}, p.tune.once);
    fn(p.tune);
    if (S.active && !S.active.custom && !S.active.items.some(it => it.skip || it.sets.some(s => s.done))) S.active = null;
    save();
  }

  function confetti() {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const box = document.createElement("div"); box.className = "confetti"; box.setAttribute("aria-hidden", "true");
    const cols = ["#9be15d", "#3ec7e0", "#ff4f5e", "#ffc542", "#a98bff", "#ff8ad8"];
    box.innerHTML = Array.from({ length: 80 }, (_, i) => `<i style="left:${(Math.random() * 100).toFixed(1)}%;background:${cols[i % 6]};animation-delay:${(Math.random() * 0.5).toFixed(2)}s;animation-duration:${(2.2 + Math.random() * 1.6).toFixed(2)}s;--dx:${Math.round(Math.random() * 200 - 100)}px;--r:${Math.round(Math.random() * 900)}deg"></i>`).join("");
    document.body.appendChild(box); setTimeout(() => box.remove(), 4500);
  }

  // ---------- Coach ----------
  // A trainer's voice on the Today screen. It reads where someone is and says the one thing that helps most right now.
  const TIPS = [
    "Drink a glass of water before you start. Most of us walk around a little dry, and it makes workouts feel harder than they are.",
    "Write down the weight you used. Next time, you'll know exactly where to start instead of guessing.",
    "Sleep is when your muscles rebuild. Seven or more hours does more for your progress than any extra set.",
    "Protein at every meal helps you keep muscle while the scale comes down. Eggs, chicken, Greek yogurt, beans, and fish all count.",
    "Slow down the lowering part of each rep. Three seconds down builds strength and protects your joints.",
    "Park farther away, take the stairs when you can, pace while you're on the phone. Small movement all day adds up fast.",
    "If a move hurts in a joint, don't push through it. Tap Swap and pick something gentler.",
    "Consistency beats intensity. Three steady workouts a week for a year will change your life.",
    "Soreness a day or two after a new workout is normal. A short walk the next day actually helps it fade faster.",
    "Lay out your workout clothes the night before. Removing one decision makes it a lot easier to start.",
    "The scale bounces around with water and salt. Watch the trend over weeks, not the number on any one morning.",
    "Breathe out on the hard part of every rep. Holding your breath spikes your blood pressure.",
    "Tell someone your plan for the week. People who say it out loud are far more likely to follow through.",
    "On a low energy day, do the warm up and one exercise. Most days you'll keep going once you start.",
    "Good form first, then more weight. Clean reps build strength, and sloppy reps build injuries.",
    "Celebrate non scale wins: climbing stairs easier, clothes fitting looser, getting off the floor without help.",
    "Eat slowly. It takes about 20 minutes for your stomach to tell your brain it's full.",
    "A 10 minute walk after meals helps your body handle blood sugar. It's one of the easiest wins there is.",
    "Your body is a temple, not a project. Take care of it out of gratitude, not guilt.",
    "Missed a day? Don't try to make it up by doubling the next one. Just pick up where the plan says."
  ];
  const daysAgo = iso => Math.round((new Date(todayISO() + "T12:00:00") - new Date(iso + "T12:00:00")) / 864e5);
  function coachFacts(extra) {
    const p = P(), st = weekStats(), dates = [...S.sessions, ...S.activities].map(x => x.date).sort(), last = dates[dates.length - 1];
    return Object.assign({ name: (p.name || "").trim().split(/\s+/)[0], why: p.why || "", lost: lostLb() || 0, streak: streakWeeks(), total: strengthCount(), done: st.workouts, goal: st.tW,
      next: nextLabel(), mins: S.plan ? S.plan.minutes : 30, gap: last ? daysAgo(last) : 0, faith: S.settings.faith !== false, wins: winsList().length }, extra || {});
  }
  // The scale hasn't hit a new low in 3 weeks, for someone who's been weighing in for at least a month and recently.
  function plateauNow() {
    if (S.settings.keep) return false;
    const w = S.weights.filter(x => x && x.lb).sort((a, b) => a.date < b.date ? -1 : 1);
    if (w.length < 3 || daysAgo(w[0].date) < 28 || daysAgo(w[w.length - 1].date) > 10 || w.filter(x => daysAgo(x.date) <= 21).length < 2) return false;
    let low = w[0]; w.forEach(x => { if (x.lb < low.lb - 0.2) low = x; });
    return daysAgo(low.date) >= 21;
  }
  // The date of the latest strength workout if it felt very hard or rough (pain gets its own advice).
  function hardDay() {
    const s = S.sessions.filter(x => x.type === "strength").slice(-1)[0];
    return s && !s.pain && (s.effort >= 9 || s.feel === "Rough") ? s.date : null;
  }
  // Within a few days of a 30, 60, 90 day (and so on) mark since the plan started.
  function daysInMark() {
    if (!S.plan || !strengthCount()) return 0;
    const d = daysAgo(S.plan.startDate);
    return Coach.DAYS_IN.find(n => d >= n && d - n <= 3) || 0;
  }
  function coachSays() {
    const p = P(), st = weekStats(), wk = week(), n = strengthCount();
    const dates = [...S.sessions, ...S.activities].map(x => x.date).sort();
    const last = dates[dates.length - 1], gap = last ? daysAgo(last) : null, doneToday = last === todayISO();
    const y = new Date(); y.setDate(y.getDate() - 1); const yIso = isoOf(y);
    const missedY = plannedOn(yIso) && !dates.includes(yIso) && S.plan.startDate <= yIso;
    const name = p.name ? ", " + p.name : "";
    const cf = coachFacts(), seed = Faith.dayIndex(), mark = daysInMark();
    if (mark && n) { const [t, m] = Coach.daysIn(Object.assign({}, cf, { n: mark, days: daysAgo(S.plan.startDate) }), seed); return { t, m }; }
    if (!n && !S.activities.length) return { t: "Let's get your first one in", m: "The first workout is the hardest one to start. Every move has a video and simple cues. You don't have to be good at it yet. You just have to show up." };
    if (gap >= 7) return { t: "Welcome back" + name, m: `It's been ${gap} days, and that's okay. No lectures here. The best workout is the one you do today, so start small and you're back.`, short: true, why: true };
    if (gap >= 3 && !doneToday) return { t: "Time to get moving again", m: `${gap} days since your last workout. Momentum fades fast and comes back fast too. Ten minutes today restarts it.`, short: true, why: true };
    if (hardDay() === yIso && !doneToday) { const [t, m] = Coach.tough(cf, seed); return { t, m }; }
    if (plateauNow() && !doneToday) { const [t, m] = Coach.plateau(cf, seed); return { t, m, why: true }; }
    if (missedY && !doneToday) return { t: "Yesterday slipped by", m: "One missed day is a blip, not a pattern. Don't try to make it up. Just do today's and keep the rhythm going.", short: true, why: true };
    if (st.workouts >= st.tW && st.tW) return { t: "Weekly goal: done", m: doneToday ? "You hit your goal this week. Anything else is a bonus. Rest is part of the plan, so enjoy it." : "You've done everything the plan asked this week. An easy walk is a nice bonus, but you've earned some rest." };
    if (st.tW - st.workouts === 1 && !doneToday) return { t: "One more and the week is yours", m: `You're ${st.workouts} for ${st.tW} this week. One more workout and you've kept every promise you made yourself.` };
    if ((wk === 5 || wk === 9) && Planner.phaseFor(wk) !== Planner.phaseFor(wk - 1)) return { t: "New phase unlocked", m: `Week ${wk} starts ${PHASES[Planner.phaseFor(wk) - 1][0].toLowerCase()}. Some exercises step up a level. Watch the new demos and go a little lighter on the first try.` };
    if (doneToday) return { t: "That's how it's done" + name, m: TIPS[(Faith.dayIndex() + 7) % TIPS.length] };
    return { t: "Coach's tip", m: TIPS[Faith.dayIndex() % TIPS.length] };
  }
  function coachCard() {
    const c = coachSays(), p = P();
    return `<div class="card coach"><div class="coach-ic">${I.coach}</div><div class="grow"><div class="vlabel">Your coach</div><h3>${esc(c.t)}</h3><p class="small">${esc(c.m)}</p>
      ${c.why && p.why ? `<p class="small whyline"><b>Remember your why:</b> ${esc(p.why)}</p>` : ""}
      ${c.short ? `<button class="btn small primary" data-short>${I.bolt} Do the 10 minute version</button>` : ""}</div></div>`;
  }

  // A short list on Today that walks people through what the coach needs to reach them. It goes away once it's all done.
  function setupItems() {
    const kind = devKind(), installed = matchMedia("(display-mode: standalone)").matches || !!navigator.standalone, acct = !!S.community.token;
    const pushOn = !!S.settings.pushOn && "Notification" in window && Notification.permission === "granted";
    const list = [];
    if (kind !== "desktop") list.push({ k: "install", done: installed, t: "Put the app on your home screen", d: "It opens like a regular app, stays signed in, and works without a signal.", href: "#/install", b: "Show me how" });
    if (acct) list.push({ k: "remind", done: pushOn, t: "Turn on reminders", d: kind === "ios" && !installed ? "On iPhone, put the app on your home screen first. Then open it from there and turn these on." : "So your coach can cheer you on, nudge you on workout days, and celebrate your milestones.", href: "#/settings/remind", b: "Turn them on", wait: kind === "ios" && !installed });
    if (acct && S.community.hasEmail !== undefined) list.push({ k: "email", done: !!S.community.hasEmail, t: "Add your email", d: "So you can always get back in if you forget your password.", href: "#/account", b: "Add email" });
    list.push({ k: "why", done: !!(P().why || "").trim(), t: "Write down your why", d: "The reason you started. Your coach brings it up on the hard days.", href: "#/settings/why", b: "Write it" });
    return list;
  }
  function setupCard() {
    if (!S.profile || S.settings.setupHide) return "";
    const list = setupItems(), left = list.filter(x => !x.done);
    if (!left.length) return "";
    const done = list.length - left.length;
    return `<div class="card setup"><div class="row between"><div class="vlabel">Get set up</div><span class="tiny muted">${done} of ${list.length} done</span></div>
      <h3>A few minutes now makes the rest easier</h3>
      <ul class="setlist">${list.map(x => `<li class="${x.done ? "done" : ""}"><span class="sdot">${x.done ? I.check : ""}</span><div class="grow"><b>${esc(x.t)}</b>${x.done ? "" : `<p class="small muted">${esc(x.d)}</p>${x.wait ? "" : `<a class="btn small primary" href="${x.href}">${esc(x.b)}</a>`}`}</div></li>`).join("")}</ul>
      <button class="btn small ghost" id="setupHide" style="margin-top:4px">Hide this list</button></div>`;
  }

  function whyCard() {
    const p = P();
    if (p.why || S.settings.whyLater || strengthCount() < 1) return "";
    return `<div class="card"><h3>What's your why?</h3><p class="small muted">Trainers ask this first because it's what carries you on the hard days. Playing with your grandkids, being around for your family, honoring God with your body. Write it in your own words.</p>
      <textarea id="whyIn" maxlength="200" placeholder="I want to..."></textarea><div class="row" style="margin-top:10px"><button class="btn primary grow" id="whySave">Save my why</button><button class="btn ghost" id="whyLater">Later</button></div></div>`;
  }

  // Monday check in: look back at last week, then commit to this week's days.
  function lastWeek() {
    const s = new Date(weekStart()); s.setDate(s.getDate() - 7); const a = isoOf(s), b = isoOf(weekStart());
    const ss = S.sessions.filter(x => x.date >= a && x.date < b && x.type === "strength"), acts = S.activities.filter(x => x.date >= a && x.date < b);
    return { done: ss.length, moves: acts.length, mins: ss.reduce((m, x) => m + (x.minutes || 0), 0) + acts.reduce((m, x) => m + (x.minutes || 0), 0) };
  }
  function checkinCard() {
    const thisWeek = isoOf(weekStart());
    if (S.settings.checkinWeek === thisWeek || !S.plan || S.plan.startDate >= thisWeek || (!S.sessions.length && !S.activities.length)) return "";
    const lw = lastWeek(), goal = S.plan.strengthDays, p = P();
    const line = lw.done >= goal ? `You did ${lw.done} of ${goal} workouts last week. That's a full week. Well done.` : lw.done ? `You did ${lw.done} of ${goal} workouts last week. Progress, not perfection.` : "Last week didn't go to plan. That happens to everyone. This is a new one.";
    const approvedUser = S.community.token && S.community.user && (S.community.user.status === "approved" || S.community.user.admin);
    return `<div class="card checkin"><div class="vlabel">Weekly check in</div><h3>New week, fresh start</h3><p class="small">${line}${lw.mins ? ` ${lw.mins} active minutes in all.` : ""}</p>
      <p class="lbl">This week I commit to working out on</p>
      <div class="daypick">${[1, 2, 3, 4, 5, 6, 0].map(d => `<button class="${(p.dayList || []).includes(d) ? "on" : ""}" data-cd="${d}">${DAYS[d]}</button>`).join("")}</div>
      ${approvedUser ? `<label class="check"><input type="checkbox" id="ciShare" checked><span>Let my accountability partners know</span></label>` : ""}
      <button class="btn primary block" id="ciGo" style="margin-top:8px">I'm in</button></div>`;
  }
  function bindCoach() {
    $$("[data-short]").forEach(b => b.onclick = () => { startSession(S.active && !S.active.custom && liveNow() ? S.active.label : nextLabel(), 10); go("#/workout"); });
    if ($("#whySave")) $("#whySave").onclick = () => { const v = $("#whyIn").value.trim(); if (!v) return toast("Write a few words first."); P().why = v; save(); toast("Saved. We'll remind you of it on the hard days."); render(); };
    if ($("#whyLater")) $("#whyLater").onclick = () => { S.settings.whyLater = true; save(); render(); };
    $$("[data-cd]").forEach(b => b.onclick = () => b.classList.toggle("on"));
    if ($("#ciGo")) $("#ciGo").onclick = () => {
      const days = $$("[data-cd].on").map(b => Number(b.dataset.cd));
      if (days.length < 2) return toast("Pick at least 2 days. Even 2 short sessions make a real difference.");
      const p = P(); p.dayList = days; p.days = days.length;
      S.plan = Object.assign(Planner.build(p, S.plan.startDate), { startDate: S.plan.startDate, ...(S.plan.asOf ? { asOf: S.plan.asOf } : {}) });
      S.settings.checkinWeek = isoOf(weekStart()); save();
      const names = [1, 2, 3, 4, 5, 6, 0].filter(d => days.includes(d)).map(d => ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][d]);
      const list = names.length > 1 ? names.slice(0, -1).join(", ") + " and " + names[names.length - 1] : names[0];
      if ($("#ciShare") && $("#ciShare").checked) api("share_milestone", { kind: "note", body: `This week I'm committing to ${list}. Hold me to it.` }).then(r => r.partners && toast("Your partners know. Now go get it.")).catch(() => {});
      toast("Committed. " + list + "."); render();
    };
  }

  // ---------- Badges ----------
  const BADGES = [
    ...[1, 5, 10, 25, 50, 100, 200, 365].map(n => ({ id: "w" + n, kind: "w", n, t: n === 1 ? "First workout" : `${n} workouts`, d: n === 1 ? "You started. That's the hardest part." : `${n} strength workouts logged.` })),
    ...[1, 4, 12, 26, 52].map(n => ({ id: "p" + n, kind: "p", n, t: n === 1 ? "First full week" : `${n} full weeks`, d: n === 1 ? "Every planned workout in one week." : `${n} weeks where you hit your goal.` })),
    ...[2, 4, 8, 12, 26, 52].map(n => ({ id: "s" + n, kind: "s", n, t: `${n} week streak`, d: `Active ${n} weeks in a row.` })),
    ...[1, 5, 10, 25, 50].map(n => ({ id: "v" + n, kind: "v", n, t: n === 1 ? "First win" : `${n} wins`, d: n === 1 ? "Your first win beyond the scale." : `${n} wins beyond the scale logged.` })),
    ...[10, 25, 50, 75, 100, 150, 200, 250, 300].map(n => ({ id: "l" + n, kind: "l", n, t: `${n} pounds down`, d: `${n} pounds lost since you started tracking.` })),
    ...[5, 10, 15, 20, 25, 30, 40, 50].map(n => ({ id: "c" + n, kind: "c", n, t: `${n}% lighter`,
      d: n === 5 ? "You've lost 5% of your starting weight. That's often when doctors start seeing better blood pressure and blood sugar."
        : n === 10 ? "You've lost 10% of your starting weight. A loss this size is tied to real health gains, like an easier load on your heart and joints."
        : `You've lost ${n}% of the weight you started with.` }))
  ];
  const pctLost = () => { const s = P().startLb, l = lostLb(); return s && l > 0 ? Math.floor(l / s * 1000) / 10 : 0; };
  // Pounds lost, in things people have actually lifted.
  function weighsLike(lb) {
    if (!(lb >= 4)) return "";
    if (lb >= 80) { const x = lb / 40, near = x - Math.floor(x) >= 0.75, n = near ? Math.ceil(x) : Math.floor(x), w = ["", "", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"][n] || String(n); return `${near ? "almost " : ""}${w} big 40 pound bags of dog food`; }
    const list = [[50, "a 50 pound bag of cement"], [40, "a big bag of dog food"], [22, "a car tire"], [16, "a heavy bowling ball"], [10, "a sack of potatoes"], [8, "a gallon of milk"], [4, "a bag of sugar"]];
    return list.find(([w]) => lb >= w)[1];
  }
  const BADGE_LOOK = { w: ["#9be15d", "dumbbell"], p: ["#ffc542", "star"], s: ["#ff8a3d", "flame"], l: ["#3ec7e0", "down"], v: ["#a98bff", "heart"], c: ["#5ee0c0", "heart"] };
  function fullWeeks() {
    const goal = S.plan ? S.plan.strengthDays : 3, m = {};
    S.sessions.filter(s => s.type === "strength").forEach(s => { const k = isoOf(weekStart(new Date(s.date + "T12:00:00"))); m[k] = (m[k] || 0) + 1; });
    return Object.values(m).filter(c => c >= goal).length;
  }
  function badgeProgress() { return { w: strengthCount(), p: fullWeeks(), s: streakWeeks(), l: lostLb() || 0, v: winsList().length, c: pctLost() }; }
  function newBadges() {
    const have = new Set(S.badges || []), pr = badgeProgress();
    const thin = tooThin(currentWeight());
    return BADGES.filter(b => pr[b.kind] >= b.n && !have.has(b.id) && !(thin && (b.kind === "l" || b.kind === "c")));
  }
  // Weight badges have to match a weight they really logged, so a typo that gets fixed doesn't leave a pile behind.
  function trimBadges() {
    const st = Number(P().startLb), low = Math.min(...S.weights.filter(x => x && x.lb).map(x => x.lb)); if (!st || !isFinite(low)) return;
    const most = st - low, pct = most / st * 100, by = Object.fromEntries(BADGES.map(b => [b.id, b]));
    S.badges = (S.badges || []).filter(id => { const b = by[id]; return !b || (b.kind !== "l" && b.kind !== "c") || (b.kind === "l" ? most : pct) >= b.n - 0.05; });
  }
  const medal = (b, locked) => `<div class="medal${locked ? " locked" : ""}" style="--mc:${BADGE_LOOK[b.kind][0]}">${I[BADGE_LOOK[b.kind][1]]}</div>`;
  function celebrateBadges() {
    const fresh = newBadges(); if (!fresh.length) return;
    S.badges = [...new Set([...(S.badges || []), ...fresh.map(b => b.id)])]; save();
    const top = fresh[fresh.length - 1], approvedUser = S.community.token && S.community.user && (S.community.user.status === "approved" || S.community.user.admin);
    confetti();
    modal(`<div class="badgehero shine">${medal(top)}</div><h2 style="text-align:center">${esc(top.t)}</h2><p class="muted" style="text-align:center">${esc(top.d)}</p><p class="small" style="text-align:center">${esc(Coach.badge(top, coachFacts(), Date.now() / 6e4 | 0))}</p>
      ${(() => { const b = fresh.slice().reverse().find(x => daveClip(BADGE_CLIP[x.id])); return b ? daveCard(BADGE_CLIP[b.id]) : ""; })()}
      ${fresh.length > 1 ? `<p class="small" style="text-align:center">Plus ${fresh.length - 1} more: ${fresh.slice(0, -1).map(b => esc(b.t)).join(", ")}.</p>` : ""}
      ${verseCard(Faith.random("finish"), "Well done")}
      <button class="btn block" id="bpic">${I.up} Make a picture to share</button>
      ${approvedUser ? `<button class="btn block" id="bshare" style="margin-top:8px">Share it with my partners and groups</button>` : ""}
      <button class="btn primary block" data-close style="margin-top:8px">Keep going</button>`, (bg, close) => {
      $("#bpic", bg).onclick = () => { close(); shareCard(badgeCard(top)); };
      if ($("#bshare", bg)) $("#bshare", bg).onclick = async () => { try { await api("share_milestone", { body: `Just earned a badge: ${top.t}.`, groups: true }); toast("Shared. Let them celebrate with you."); close(); } catch (e) { toast(e.message); } };
    });
  }
  function badgeShelf() {
    const pr = badgeProgress(), have = new Set(S.badges || []);
    const kinds = [["w", "Workouts"], ["p", "Full weeks"], ["s", "Streaks"], ["v", "Wins"], ["l", "Weight"], ["c", "Share of starting weight"]];
    return kinds.map(([k, label]) => {
      const list = BADGES.filter(b => b.kind === k); const next = list.find(b => !have.has(b.id) && pr[k] < b.n);
      if ((k === "l" || k === "c") && !P().startLb) return "";
      return `<div class="shelf"><div class="row between"><b class="small">${label}</b>${next ? `<span class="tiny muted">Next: ${esc(next.t)}, ${Math.max(0, Math.ceil(next.n - pr[k]))} to go</span>` : `<span class="tiny" style="color:var(--green)">All earned</span>`}</div>
        <div class="medals">${list.map(b => `<div class="mwrap" title="${esc(b.t)}" ${have.has(b.id) ? `data-sharebadge="${b.id}" role="button" tabindex="0" aria-label="Share ${esc(b.t)}"` : ""}>${medal(b, !have.has(b.id))}<span>${esc(b.t.replace(" workouts", "").replace(" pounds down", " lb").replace(" week streak", " wk").replace(" full weeks", " wk").replace(" wins", "").replace("First win", "1"))}</span></div>`).join("")}</div></div>`;
    }).join("");
  }

  // ---------- What partners see ----------
  // Walking days before the next strength workout, so a workout reminder doesn't go out on one. Days after it could
  // still turn into workout days if that one gets missed, so those keep their reminder.
  function walkDays() { const next = [...liftSet()].sort()[0]; return next ? weekDays().filter(x => x.state === "up" && x.iso < next).map(x => x.iso) : []; }
  function statsForServer() {
    if (!S.profile || !S.plan) return null;
    const st = weekStats(), dates = [...S.sessions, ...S.activities].map(x => x.date).sort();
    return { week: isoOf(weekStart()), done: st.workouts, goal: st.tW, moves: S.activities.filter(a => inThisWeek(a.date)).length, last: dates[dates.length - 1] || null,
      streak: streakWeeks(), lost: lostLb() || 0, days: P().dayList || [], off: movesList().filter(m => m.from >= todayISO()).map(m => m.from).concat(walkDays()), on: movesList().filter(m => m.to >= todayISO()).map(m => m.to), next: nextLabel(), mins: S.plan.minutes, name: P().name || "",
      total: strengthCount(), wins: winsList().length, why: P().why || "", start: S.plan.startDate, hard: hardDay(), faith: S.settings.faith === false ? 0 : 1,
      plateau: plateauNow() ? 1 : 0, ready: readyForMore() === "step" ? 1 : 0, pause: (lastBreak() || {}).until || null,
      vc: S.sessions.filter(x => x.voice && daysAgo(x.date) <= 30).length, vo: S.settings.voice ? 1 : 0, tired: S.sessions.filter(x => daysAgo(x.date) <= 30 && (x.skipped || []).some(k => k.why === "tired")).length };
  }

  function thumbStack(ids) { return `<div class="tstack">${ids.slice(0, 3).map(id => `<img loading="lazy" src="${thumb(EX[id].videos[0].id)}" alt="">`).join("")}</div>`; }

  function weekStats() {
    const ss = S.sessions.filter(s => inThisWeek(s.date));
    const acts = S.activities.filter(a => inThisWeek(a.date));
    const workouts = ss.filter(s => s.type === "strength").length;
    const minutes = ss.reduce((a, s) => a + (s.minutes || 0), 0) + acts.reduce((a, x) => a + (x.minutes || 0), 0);
    const days = new Set([...ss.map(s => s.date), ...acts.map(a => a.date)]).size;
    const plan = S.plan || { strengthDays: 3, moveDays: 0, minutes: 30 };
    // Walk days count toward the minutes goal at the walk's length, not a full workout's.
    const walk = plan.moveDays && S.profile ? Planner.walkMinutes(P(), week()) : plan.minutes;
    return { workouts, minutes, days, tW: plan.strengthDays, tM: plan.strengthDays * plan.minutes + plan.moveDays * walk, tD: plan.strengthDays + plan.moveDays };
  }

  // A week on a break is skipped, not counted and not held against you. One other empty week is forgiven too,
  // as long as you were active the week before it, because one bad week shouldn't erase months of work.
  function streakWeeks() {
    let n = 0, grace = false; const ws = weekStart(), all = [...S.sessions, ...S.activities], br = breaksList();
    const span = i => { const a = new Date(ws); a.setDate(a.getDate() - 7 * i); const z = new Date(a); z.setDate(z.getDate() + 7); return [a, z]; };
    const active = i => { const [a, z] = span(i); return all.some(s => { const d = new Date(s.date + "T12:00:00"); return d >= a && d < z; }); };
    const onBreak = i => { const [a, z] = span(i), lo = isoOf(a), hi = isoOf(new Date(z - 864e5)); return br.some(b => b.from <= hi && b.until >= lo); };
    for (let i = 0; i < 104; i++) {
      if (active(i)) n++;
      else if (i === 0 || onBreak(i)) continue;
      else if (!grace && active(i + 1)) grace = true;
      else break;
    }
    return n;
  }
  // ---------- A tough moment with food: ten minutes, one thing at a time ----------
  let urgeEnd = 0;
  const URGE_VERSES = [
    { ref: "1 Corinthians 10:13", text: "There hath no temptation taken you but such as is common to man: but God is faithful, who will not suffer you to be tempted above that ye are able; but will with the temptation also make a way to escape, that ye may be able to bear it." },
    { ref: "Psalm 46:1", text: "God is our refuge and strength, a very present help in trouble." },
    { ref: "2 Corinthians 12:9", text: "And he said unto me, My grace is sufficient for thee: for my strength is made perfect in weakness." },
    { ref: "Isaiah 41:10", text: "Fear thou not; for I am with thee: be not dismayed; for I am thy God: I will strengthen thee; yea, I will help thee; yea, I will uphold thee with the right hand of my righteousness." }
  ];
  const URGE_DO = ["Leave the kitchen. A different room helps.", "Drink a tall glass of water, slowly.", "Step outside for a few minutes.", "Brush your teeth.", "Put on a song you love.", "Keep your hands busy. Dishes, laundry, anything."];
  function urgeHelp() {
    const faith = S.settings.faith !== false, seed = Math.floor(Date.now() / 6e5), v = URGE_VERSES[seed % URGE_VERSES.length], why = String(P().why || "").trim(), won = S.settings.urgeWon || 0;
    if (!urgeEnd || Date.now() - urgeEnd > 18e5) urgeEnd = Date.now() + 6e5;
    modal(`<div id="ug"></div>`, (bg, close) => {
      const box = $("#ug", bg), RC = 2 * Math.PI * 44; let tick = null, shown = "", phase = "";
      const over = () => {
        clearInterval(tick);
        box.innerHTML = `<h2>Ten minutes. You did it.</h2><p>How is it now?</p><button class="btn primary block" id="ugwon">It passed</button><button class="btn block" id="ugmore" style="margin-top:8px">Still there. Give me ten more</button><button class="btn ghost block" id="ugate" style="margin-top:8px">I ate something</button>`;
        $("#ugwon", box).onclick = () => { urgeEnd = 0; S.settings.urgeWon = won + 1; save(); close(); confetti(); buzz([40, 80, 120]); toast(won ? `That's ${won + 1} you've ridden out. Every one makes the next one easier to face.` : "You rode it out. Remember this feeling."); };
        $("#ugmore", box).onclick = () => { urgeEnd = Date.now() + 6e5; draw(); };
        $("#ugate", box).onclick = () => { urgeEnd = 0; close(); roughDay(); };
      };
      const draw = () => {
        box.innerHTML = `<h2>Just ten minutes</h2><p class="small">You don't have to win the whole day. A craving usually builds, then lets go. Let's get through this one together.</p>
          <div class="ugring"><svg viewBox="0 0 100 100" aria-hidden="true"><circle class="ttrk" cx="50" cy="50" r="44"/><circle class="tarc" cx="50" cy="50" r="44" stroke-dasharray="${RC.toFixed(1)}" transform="rotate(-90 50 50)"/></svg><div><b id="ugt" role="timer"></b><span id="ugb"></span></div></div>
          ${why ? `<p class="small whyline" style="text-align:center"><b>Your why:</b> ${esc(why)}</p>` : ""}
          <div id="ugp"></div><a class="btn block" id="ugsms" href="sms:?&body=${encodeURIComponent("I'm having a tough moment with food. Can you talk for a few minutes?")}">Text somebody I trust</a>
          ${faith ? `<div class="quote small" style="margin-top:12px"><i>${esc(v.text)}</i><div class="tiny muted" style="margin-top:4px">${esc(v.ref)}</div></div>
          <p class="small" style="font-style:italic">Lord, You see me right now. This feels bigger than me, but it isn't bigger than You. Hold me steady for the next few minutes. Amen.</p>` : ""}
          <p class="lbl">Try one of these</p>${URGE_DO.map((_, i) => URGE_DO[(seed + i) % URGE_DO.length]).slice(0, 3).map(x => `<label class="check"><input type="checkbox"><span>${x}</span></label>`).join("")}
          <details class="tips"><summary>What if I'm really hungry?</summary><div class="in small"><p>Then eat. Have a real meal or a snack with some protein, sit down, and enjoy it. That isn't giving in.</p><p><b>If you have diabetes</b> and feel shaky, sweaty, or confused, don't wait this out. Check your sugar and treat it the way your doctor showed you.</p><p>If eating often feels out of your control, talk to your doctor or a counselor. It's common, and it's treatable.</p></div></details>
          <button class="btn primary block" id="ugearly" style="margin-top:12px">It already passed</button><button class="btn ghost block" id="ugate2" style="margin-top:8px">I already ate, and I feel bad about it</button>`;
        $("#ugearly", box).onclick = over; $("#ugate2", box).onclick = () => { urgeEnd = 0; close(); roughDay(); };
        shown = phase = ""; const arc = $(".tarc", box), T = $("#ugt", box), B = $("#ugb", box);
        const beat = () => {
          if (!bg.isConnected) return clearInterval(tick);
          const ms = urgeEnd - Date.now(); if (ms <= 0) { buzz([200, 100, 200]); return over(); }
          const s = Math.ceil(ms / 1000), tx = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`, ph = (6e5 - ms) % 1e4 < 4000 ? "Breathe in" : "Breathe out";
          arc.style.strokeDashoffset = (RC * (1 - Math.min(1, ms / 6e5))).toFixed(1);
          if (tx !== shown) T.textContent = shown = tx; if (ph !== phase) { B.textContent = phase = ph; $(".ugring", box).classList.toggle("in", ph === "Breathe in"); }
        };
        beat(); clearInterval(tick); tick = setInterval(beat, 250);
        if (S.community.token && isApproved() && navigator.onLine) loadPartners().then(d => {
          const el = $("#ugp", box), L = (d.partners || []).filter(x => x.status === "active").slice(0, 3); if (!el || !L.length) return;
          el.innerHTML = L.map(x => `<button class="btn primary block" data-ugp="${x.id}" style="margin-bottom:8px">Ask ${esc(x.user.display)} ${faith ? "to pray for me" : "for a hand"}</button>`).join("");
          $$("[data-ugp]", el).forEach(b => b.onclick = async () => { b.disabled = true; try { await api("partner_send", { id: Number(b.dataset.ugp), kind: "note", body: faith ? "I'm having a tough moment with food right now. Would you pray for me?" : "I'm having a tough moment with food right now. Could you check in with me?" }); b.textContent = "Sent. You're not alone in this."; } catch (e) { b.disabled = false; toast(e.message); } });
        }).catch(() => {});
      };
      if (urgeEnd <= Date.now()) over(); else draw();
    });
  }

  // ---------- Keeping it off ----------
  // A range to stay in instead of a number to chase. Two weigh-ins in a row outside it bring a gentle heads-up, so water weight doesn't.
  const keepNow = () => { const k = S.settings.keep; return k && k.lb && k.lo < k.hi ? k : null; };
  function keepRange(lb) { const pad = Math.max(3, Math.round(lb * 0.03)), h = Number(P().heightIn) || 0, floor = h ? Math.ceil(18.5 * h * h / 703) : 0; return { lo: Math.max(Math.min(floor, lb - 1), lb - pad), hi: lb + pad }; }
  function keepState() {
    const k = keepNow(); if (!k) return null;
    const w = S.weights.filter(x => x && x.lb && x.date >= k.since).sort((a, b) => a.date < b.date ? -1 : 1), a = w[w.length - 1], b = w[w.length - 2];
    if (!a) return { k, s: "none" };
    const side = x => x.lb > k.hi ? "high" : x.lb < k.lo ? "low" : "in", now = side(a), two = b && side(b) === now && daysAgo(b.date) <= 45;
    return { k, a, s: now === "in" ? "in" : two ? now : now + "1", late: daysAgo(a.date) > 10 };
  }
  const atGoal = () => { const { start, goal } = journeyNums(), c = currentWeight(); return !keepNow() && goal && c && start - goal >= 5 && c <= goal && !tooThin(c) && S.settings.keepNo !== goal; };
  function keepCard() {
    if (atGoal()) return `<div class="card win"><div class="bigcheck">${I.star}</div><h2>You made it to your goal</h2><p class="small">${journeyNums().goal} pounds. Think about everything it took to get here. Now comes the part nobody talks about enough: keeping it off. Let's make a plan for that too.</p>
      <button class="btn primary block" id="keepgo">Help me keep it off</button><button class="btn ghost block" id="keepno" style="margin-top:8px">I'm still going</button></div>`;
    const x = keepState(); if (!x || !["high", "low"].includes(x.s) || S.settings.keepSeen === x.a.date) return "";
    return x.s === "high" ? `<div class="card"><div class="vlabel">Keeping it off</div><h3>A small heads-up</h3><p class="small">Your last two weigh-ins were above your range of ${x.k.lo} to ${x.k.hi}. You haven't blown anything. Catching it now, while it's a few pounds, is exactly how people keep it off.</p>
      <p class="lbl">Pick one thing for this week</p><div class="lmgrid"><a class="lmi" href="#/foodlog">${I.fork}<b>Log my food</b><span>One week is plenty</span></a><button class="lmi" id="keepwalk">${I.walk}<b>Add a walk</b><span>Start with one today</span></button><a class="lmi" href="#/partners">${I.group}<b>Tell a partner</b><span>Don't carry it alone</span></a><button class="lmi" id="keepedit">${I.gear}<b>Change my range</b><span>If life has changed</span></button></div>
      <button class="btn ghost block" id="keepok" style="margin-top:10px">Got it</button></div>`
      : `<div class="card"><div class="vlabel">Keeping it off</div><h3>You're under your range</h3><p class="small">Your last two weigh-ins were below ${x.k.lo}. If you're not trying to lose more, eat a little more at each meal and keep lifting so you hold on to muscle. If it's dropping and you don't know why, call your doctor.</p><div class="row"><button class="btn grow" id="keepedit">Change my range</button><button class="btn ghost grow" id="keepok">Got it</button></div></div>`;
  }
  function bindKeep() {
    if ($("#keepgo")) $("#keepgo").onclick = () => keepModal(journeyNums().goal);
    if ($("#keepno")) $("#keepno").onclick = () => { S.settings.keepNo = journeyNums().goal; save(); render(); toast("You can set a new goal weight in Settings, under Update my info."); };
    if ($("#keepok")) $("#keepok").onclick = () => { S.settings.keepSeen = keepState().a.date; save(); render(); };
    if ($("#keepwalk")) $("#keepwalk").onclick = () => logActivity();
    $$("#keepedit, #keepset").forEach(b => b.onclick = () => keepModal((keepNow() || {}).lb || currentWeight()));
  }
  function keepModal(lb) {
    lb = Math.round(Number(lb) || 0); if (!lb) return logWeight();
    const k = keepNow(), q = k || keepRange(lb), h = Number(P().heightIn) || 0, thin = h && lb * 703 / (h * h) < 18.5;
    modal(`<h2>Keeping it off</h2><p class="small">Instead of chasing a number, you'll stay inside a range. Everybody's weight moves around a few pounds from water, salt, and sleep, so one odd weigh-in won't set anything off.</p>
      <div class="twocol"><label class="field"><span>Low end (lb)</span><input type="number" id="klo" inputmode="numeric" min="70" max="1200" value="${q.lo}"></label><label class="field"><span>High end (lb)</span><input type="number" id="khi" inputmode="numeric" min="70" max="1200" value="${q.hi}"></label></div>
      ${thin ? `<div class="banner warn small">That weight is on the low side for your height. Check with your doctor about what's healthy for you.</div>` : ""}
      <p class="lbl">What helps people hold steady</p><ul class="small" style="padding-left:20px;margin:0"><li>Weighing in once a week, same day, same time</li><li>Keeping up your strength workouts so you hold on to muscle</li><li>Walking most days</li><li>Having somebody who'll ask how it's going</li></ul>
      ${(S.settings.macGoal || {}).cal ? `<p class="small" style="margin:12px 0 0">Your calorie goal was probably set for losing. <button class="linkbtn small" id="kcal">See what holds you steady</button></p>` : ""}
      <button class="btn primary block" id="ksave" style="margin-top:14px">${k ? "Save my range" : "Start holding steady"}</button>${k ? `<button class="btn ghost block" id="kstop" style="margin-top:8px">Go back to losing weight</button>` : ""}`, (bg, close) => {
      const put = () => { const lo = Math.round(Number($("#klo", bg).value)), hi = Math.round(Number($("#khi", bg).value)); if (!(lo >= 70 && hi <= 1200 && hi - lo >= 2)) { toast("The high end needs to be at least 2 pounds over the low end."); return false; }
        S.settings.keep = { lb: Math.round((lo + hi) / 2), lo, hi, since: k ? k.since : S.weights.map(x => x.date).sort().pop() || todayISO() }; delete S.settings.keepSeen; save(); return true; };
      $("#ksave", bg).onclick = () => { if (!put()) return; close(); if (!k) confetti(); render(); toast(k ? "Range saved." : "You're in keeping it off mode. We'll watch the range so you don't have to."); };
      if ($("#kcal", bg)) $("#kcal", bg).onclick = () => { if (!put()) return; close(); render(); foodSettings(true); };
      if ($("#kstop", bg)) $("#kstop", bg).onclick = () => { delete S.settings.keep; S.settings.keepNo = journeyNums().goal; save(); close(); render(); toast("Okay. Back to working toward your goal."); };
    });
  }
  function keepRow() {
    const x = keepState(); if (!x) return lostLb() >= 5 ? `<button class="linkbtn small" id="keepset" style="margin-top:8px">Happy where you are? Switch to keeping it off</button>` : "";
    const msg = { none: "Log your weight to see where you are.", in: "You're right in your range. That's a win.", high1: "A little over this time. It could just be water. See what next week says.", low1: "A little under this time. See what next week says.", high: "Above your range two times in a row. Pick one small change this week.", low: "Below your range two times in a row. Eat a little more, and call your doctor if you don't know why." }[x.s];
    return `<div class="keeprow"><div class="row between"><b class="small">Keeping it off: ${x.k.lo} to ${x.k.hi} lb</b><button class="linkbtn small" id="keepset">Change</button></div><p class="small muted" style="margin:2px 0 0">${msg}${x.late ? " It's been a while since you weighed in." : ""}</p></div>`;
  }

  // ---------- Rough day with food: grace, one next step, and prayer if you want it. Nothing is logged. ----------
  const ROUGH = [
    ["One meal doesn't undo your progress", "You didn't ruin anything. One meal, or even one whole day, is a tiny slice of the weeks you've put in. What counts most is what you do next, and you get to choose that right now."],
    ["This is a bump, not the end of the road", "Everybody who's lost weight and kept it off has had days like this. They aren't the folks who never slipped. They're the ones who didn't quit after they did."],
    ["Talk to yourself like you'd talk to a friend", "If a friend told you they'd had a rough day with food, you wouldn't call them a failure. You'd tell them it's okay and help them get back on track. You deserve that same kindness."]
  ];
  const ROUGH_VERSES = [
    { ref: "Romans 8:1", text: "There is therefore now no condemnation to them which are in Christ Jesus, who walk not after the flesh, but after the Spirit." },
    { ref: "Psalm 103:14", text: "For he knoweth our frame; he remembereth that we are dust." },
    { ref: "Lamentations 3:22-23", text: "It is of the LORD's mercies that we are not consumed, because his compassions fail not. They are new every morning: great is thy faithfulness." },
    { ref: "Micah 7:8", text: "When I fall, I shall arise; when I sit in darkness, the LORD shall be a light unto me." }
  ];
  const ROUGH_NEXT = [["water", "Drink a big glass of water", "Good start. Thirst can feel a lot like hunger."], ["walk", "Take a 10 minute walk", "A walk clears your head as much as anything. Log it when you're back."],
    ["meal", "Plan a good next meal", "Smart. Decide now, while you're thinking clearly, and it's easier later."], ["bed", "Get to bed on time tonight", "Tired people get hungrier. A good night's sleep is a real reset."],
    ["tell", "Tell someone I trust", "Saying it out loud takes the shame out of it. That takes courage."]];
  function roughDay() {
    const seed = Math.floor(Date.now() / 864e5), [h, b] = ROUGH[seed % ROUGH.length], v = ROUGH_VERSES[seed % ROUGH_VERSES.length], faith = S.settings.faith !== false;
    modal(`<h2>${esc(h)}</h2><p>${esc(b)}</p>${daveCard("rough_day")}
      ${faith ? `<div class="quote small"><i>${esc(v.text)}</i><div class="tiny muted" style="margin-top:4px">${esc(v.ref)}</div></div>` : ""}
      <h3 style="margin-top:16px">Pick one thing to do next</h3><div class="row wrap" style="gap:6px">${ROUGH_NEXT.map(([k, l]) => `<button class="btn small ghost" data-rn="${k}">${l}</button>`).join("")}</div>
      ${S.community.token && isApproved() ? `<details class="tips" style="margin-top:14px"><summary>Want someone to pray with you?</summary><div class="in">
        <p class="small muted">This posts in the forum's Prayer section with your display name, so others can pray for you and encourage you.</p>
        <textarea id="rpray" maxlength="1000" placeholder="I had a hard day with food and could use prayer to get back on track."></textarea>
        <button class="btn block" id="rpgo" style="margin-top:8px">Post my prayer request</button></div></details>` : ""}
      <details class="tips" style="margin-top:10px"><summary>Why does this happen?</summary><div class="in small"><ul>
        <li>Stress, grief, and loneliness make food feel like comfort. That's human, not weakness.</li>
        <li>Skipping meals or eating too little sets up a big hunger later. Regular meals help.</li>
        <li>Being tired makes cravings louder. So does keeping trigger foods within reach.</li>
        <li>If it happens a lot or feels out of your control, talk to your doctor or a counselor. Binge eating is common and it's treatable. There's no shame in getting help.</li></ul></div></details>
      <p class="tiny muted" style="margin-top:10px">None of this gets logged. It's just for you.</p>`, (bg, close) => {
      $$("[data-rn]", bg).forEach(x => x.onclick = () => { const n = ROUGH_NEXT.find(r => r[0] === x.dataset.rn); close(); toast(n[2]); if (n[0] === "walk") setTimeout(() => logActivity(), 300); });
      if ($("#rpgo", bg)) $("#rpgo", bg).onclick = async () => {
        const body = $("#rpray", bg).value.trim() || "I had a hard day with food and could use prayer to get back on track.";
        try { await api("forum_post", { category: "prayer", title: "Prayer for a fresh start", body }); close(); toast("Posted. You're not carrying this alone."); } catch (e) { toast(e.message); }
      };
    });
  }

  // ---------- Calendar: the server builds a standard calendar file the phone offers to add ----------
  function calendarModal() {
    const days = (P().dayList || []).slice().sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
    if (!days.length) return toast("Pick your workout days in Settings first.");
    const hr = (S.settings.push && S.settings.push.hour) || 8;
    modal(`<h2>Add to my calendar</h2><p class="small muted">Your workout days are ${days.map(d => DAYS[d]).join(", ")}. Pick a time and your phone will ask to add them.</p>
      <label class="field"><span>Time</span><select id="calt">${Array.from({ length: 34 }, (_, i) => { const h = 5 + Math.floor(i / 2), m = i % 2 ? 30 : 0; return `<option value="${h}:${m}" ${h === hr && !m ? "selected" : ""}>${h % 12 || 12}:${m ? "30" : "00"} ${h < 12 ? "AM" : "PM"}</option>`; }).join("")}</select></label>
      <button class="btn primary block" id="calgo">Add to my calendar</button>
      <p class="tiny muted" style="margin-top:10px">If you change your workout days later, delete the old events from your calendar and add them again here.</p>`, (bg, close) => {
      $("#calgo", bg).onclick = () => {
        const [h, m] = $("#calt", bg).value.split(":").map(Number);
        const d = new Date(); for (let i = 0; i < 7 && !days.includes(d.getDay()); i++) d.setDate(d.getDate() + 1);
        const url = `${API}?a=calendar&d=${days.join(",")}&h=${h}&m=${m}&min=${(S.plan && S.plan.minutes) || 30}&s=${isoOf(d).replace(/-/g, "")}`;
        const w = window.open(url, "_blank"); if (!w) location.href = url;
        close(); toast("Your phone should ask to add the events.");
      };
    });
  }

  // ---------- Invites ----------
  function inviteLink() {
    const u = S.community.user, base = location.origin + location.pathname;
    return u && isApproved() ? base + "?invite=" + encodeURIComponent(u.username) : base;
  }
  function inviteModal() {
    const text = `I've been using ${APP}, a free Christian fitness app for real beginners. It's been good for me, and I'd love to have you along. ${inviteLink()}`;
    modal(`<h2>Invite someone</h2><p class="small muted">Here's what they'll get. Change it however you like.</p>
      <textarea id="invt" maxlength="500" rows="5">${esc(text)}</textarea>
      <div class="row" style="margin-top:10px">${navigator.share ? `<button class="btn primary grow" id="invs">Share</button>` : ""}<button class="btn grow ${navigator.share ? "" : "primary"}" id="invc">Copy</button></div>
      <p class="tiny muted" style="margin-top:10px">${isApproved() ? "When they sign up, we'll see that you invited them, and you'll hear as soon as they're approved." : "Once your account is approved, your invites will let you know when friends join."}</p>`, (bg, close) => {
      const msg = () => $("#invt", bg).value.trim() || text;
      const done = () => { S.settings.invited = todayISO(); save(); close(); render(); };
      if ($("#invs", bg)) $("#invs", bg).onclick = async () => { try { await navigator.share({ title: APP, text: msg() }); done(); toast("Sent. Thanks for bringing someone along."); } catch (e) { /* closed the share sheet */ } };
      $("#invc", bg).onclick = async () => { try { await navigator.clipboard.writeText(msg()); done(); toast("Copied. Paste it in a text or email."); } catch (e) { toast("Couldn't copy. Press and hold the message to copy it."); } };
    });
  }
  function inviteCard() {
    if (!S.community.token || !isApproved() || strengthCount() < 3) return "";
    const hid = S.settings.inviteHide, used = S.settings.invited;
    if ((hid && daysAgo(hid) < 30) || (used && daysAgo(used) < 60)) return "";
    return `<div class="card tight"><div class="row between" style="gap:10px"><div class="grow"><b class="small">Who would you bring along?</b><div class="tiny muted">You've got ${strengthCount()} workouts in. Invite a friend and do this together.</div></div><button class="btn small primary" id="tinv">Invite</button></div>
      <div style="text-align:right;margin-top:4px"><button class="linkbtn tiny" id="tinvno">Not now</button></div></div>`;
  }
  function bindInvite() {
    if ($("#tinv")) $("#tinv").onclick = inviteModal;
    if ($("#tinvno")) $("#tinvno").onclick = () => { S.settings.inviteHide = todayISO(); save(); render(); };
  }

  // ---------- First two weeks: one short note every couple of days ----------
  const GUIDE = [
    ["Start slower than you think", "For the first week or two, finish every workout feeling like you could've done more. That's not being lazy. Your joints and tendons need time to catch up with your muscles, and the folks who go all out on day one are usually the ones sitting out sore on day five. Easy and steady wins this."],
    ["Sore is normal. Sharp isn't.", "A day or two after a workout, your muscles may feel stiff and tender, especially going down stairs or getting out of a chair. That's normal, and it fades as your body adjusts. A short walk actually helps. Pain that's sharp, sits in a joint, or comes with swelling is different. Stop that move, and next time tap Swap on that exercise."],
    ["How heavy is heavy enough?", "Choose a weight where the last two reps feel like work, but your form still looks like it did on the first rep. If you could knock out five more, go up a little next time. If your form falls apart or you catch yourself holding your breath, go lighter. Bodyweight counts. Plenty of people start with no weights at all."],
    ["Missed a day? You haven't blown it.", "Kids get sick, work runs late, or you just don't have it in you. One missed workout changes nothing. What matters is the next one. Don't try to make it up by doubling up. Just get back to your plan where you left off."],
    ["Don't let the scale boss you around", "In the early weeks, the scale can do strange things. New exercise makes your muscles hold extra water while they repair, so some people see the number creep up at first. That's not fat. Weigh once a week at the same time and watch the trend over a month. Notice the other changes too, like sleep, energy, and how your clothes fit."],
    ["You weren't meant to do this alone", "Most people who stick with it have somebody in their corner. Ask a friend to be your accountability partner, or ask us to pair you with someone. Share a win or a struggle in the forum. Ask for prayer when it's hard. Letting people help is part of the plan, not a sign of weakness."],
    ["Two weeks in", "Look at what you've done. Two weeks ago this was just an idea, and now it's something you do. The workouts probably feel a little easier than they did at first. That's your body getting stronger. Keep at it. Before long the app may suggest a little more, and you'll be ready for it."]
  ];
  // Shows the next unread note, no more than one a day, starting on day 1 and catching up through day 21.
  // A new member's first week: three small wins. People who get a quick win early are the ones who come back.
  // Restarting a plan or switching programs sets week 1 again. Anyone with history from before that isn't new here.
  const veteran = () => { const d = S.plan && S.plan.startDate; return !!d && [...S.sessions, ...S.activities, ...S.weights].some(x => x && x.date < d); };
  function firstWeekCard() {
    if (!S.plan || !S.plan.startDate || S.settings.fwDone || veteran()) return "";
    const day = daysAgo(S.plan.startDate) + 1; if (day < 1 || day > 7) return "";
    const list = [
      { t: "Get one workout in", d: "Your first workout. Even the 10 minute version counts.", done: S.sessions.length > 0, href: "#/workout", b: "Start a workout" },
      { t: "Log one meal", d: "Just one. Scan the barcode or search for it. It doesn't have to be perfect.", done: mealsList().length > 0, href: "#/food", b: "Log a meal" },
      { t: "Take a walk or log your steps", d: "Ten minutes around the block counts.", done: S.activities.length > 0 || stepsList().length > 0, act: true, b: "Log a walk or steps" }];
    const left = list.filter(x => !x.done).length;
    if (!left) return `<div class="card fweek win"><div class="bigcheck">${I.check}</div><h3>Your first week wins are done</h3><p class="small">A workout, a meal, and a walk. That's how this works, one small thing at a time. Keep stacking days like this one.</p><button class="btn small" id="fwok">Thanks</button></div>`;
    return `<div class="card fweek"><div class="vlabel">First week, day ${day} of 7</div>
      <h3>Three small wins</h3><p class="tiny muted fwn">${3 - left} of 3 done</p>
      <ul class="setlist">${list.map(x => `<li class="${x.done ? "done" : ""}"><span class="sdot">${x.done ? I.check : ""}</span><div class="grow"><b>${esc(x.t)}</b>${x.done ? "" : `<p class="small muted">${esc(x.d)}</p>${x.act ? `<button class="btn small primary" id="fwact">${esc(x.b)}</button>` : `<a class="btn small primary" href="${x.href}">${esc(x.b)}</a>`}`}</div></li>`).join("")}</ul></div>`;
  }
  function bindFirstWeek() {
    if ($("#fwok")) $("#fwok").onclick = () => { S.settings.fwDone = 1; save(); render(); };
    if ($("#fwact")) $("#fwact").onclick = () => logActivity();
    if ($(".fweek.win") && !S.settings.fwParty) { S.settings.fwParty = 1; save(); confetti(); }
  }
  function guideCard() {
    if (!S.plan || !S.plan.startDate || (veteran() && !S.settings.guideSeen)) return "";
    const day = daysAgo(S.plan.startDate) + 1, seen = S.settings.guideSeen || 0;
    if (day < 1 || day > 21 || seen >= GUIDE.length || seen > Math.floor((day - 1) / 2) || S.settings.guideDay === todayISO()) return "";
    const [t, b] = GUIDE[seen];
    return `<div class="card guide"><div class="vlabel">Your first two weeks, note ${seen + 1} of ${GUIDE.length}</div><h3>${esc(t)}</h3><p class="small">${esc(b)}</p><div class="row between"><button class="btn small" id="guideok">Got it</button><a class="tiny" href="#/guide">See them all</a></div></div>`;
  }
  function bindGuide() {
    if ($("#guideok")) $("#guideok").onclick = () => { S.settings.guideSeen = (S.settings.guideSeen || 0) + 1; S.settings.guideDay = todayISO(); save(); render(); };
  }

  // ---------- Breaks: sick, traveling, hurt ----------
  const breaksList = () => (S.breaks || []).filter(b => b && b.id && !(S.deleted || []).includes(b.id));
  const pauseNow = () => { const t = todayISO(); return breaksList().find(b => b.from <= t && b.until >= t) || null; };
  const lastBreak = () => breaksList().sort((a, b) => a.until < b.until ? -1 : 1).pop() || null;
  const BREAK_WHY = [["sick", "I'm sick"], ["travel", "I'm traveling"], ["hurt", "I'm hurt or recovering"], ["other", "Life happened"]];
  const plusDays = (iso, n) => { const d = new Date(iso + "T12:00:00"); d.setDate(d.getDate() + n); return isoOf(d); };
  function pauseCard(b) {
    const head = { sick: "Rest up and get well", travel: "Safe travels", hurt: "Heal up first" }[b.why] || "Take the time you need";
    const tail = b.why === "hurt" ? "When you're ready, check with your doctor before you start back." : b.why === "sick" ? "Sleep, fluids, and rest are your workout right now." : "A short walk is a bonus if you feel up to it, but nothing's expected.";
    return `<div class="card brk"><span class="pill blue">On a break</span><h2 style="margin-top:10px">${head}</h2>
      <p class="muted">Your break runs through ${fmtDate(b.until)}. Your streak is safe, and reminders are paused until then. ${tail}</p>
      <div class="row"><button class="btn primary grow" id="brkend">I'm back</button><button class="btn grow" id="brkmore">I need more time</button></div></div>`;
  }
  function breakModal() {
    modal(`<h2>Take a break</h2><p class="small muted">Life happens. While you're on a break, reminders stop and your streak is protected. When you come back, the app helps you ease back in.</p>
      <div class="seg" id="bwhy" style="flex-wrap:wrap">${BREAK_WHY.map(([k, l], i) => `<button class="btn small ${i ? "ghost" : "primary"}" data-bw="${k}">${l}</button>`).join("")}</div>
      <label class="field" style="margin-top:12px"><span>For how long?</span><select id="blen"><option value="3">3 days</option><option value="7" selected>1 week</option><option value="14">2 weeks</option><option value="21">3 weeks</option><option value="28">4 weeks</option></select></label>
      <button class="linkbtn small" id="bkaway" style="margin-bottom:8px">Traveling but still want to work out? Build one around what's there.</button>
      <p class="tiny muted">You can come back early or add more time.</p>
      <button class="btn primary block" id="bgo">Start my break</button>`, (bg, close) => {
      let why = "sick"; $("#bkaway", bg).onclick = () => { close(); awayModal(); };
      $$("[data-bw]", bg).forEach(b => b.onclick = () => { why = b.dataset.bw; $$("[data-bw]", bg).forEach(x => x.className = "btn small " + (x === b ? "primary" : "ghost")); });
      $("#bgo", bg).onclick = () => {
        const t = todayISO(), n = Number($("#blen", bg).value) || 7;
        S.breaks = [...(S.breaks || []), { id: uid(), from: t, until: plusDays(t, n - 1), why }];
        if (S.active && !S.active.items.some(it => it.sets.some(x => x.done))) S.active = null;
        save(); close(); toast("Your break is set. Take care of yourself."); render();
      };
    });
  }
  function bindBreak() {
    if ($("#brkgo")) $("#brkgo").onclick = breakModal;
    const b = pauseNow(); if (!b) return;
    if ($("#brkend")) $("#brkend").onclick = () => {
      const t = todayISO();
      if (b.from >= t) { S.breaks = (S.breaks || []).filter(x => x.id !== b.id); S.deleted = [...(S.deleted || []), b.id]; }
      else S.breaks = (S.breaks || []).map(x => x.id === b.id ? { ...x, until: plusDays(t, -1) } : x);
      save(); toast("Welcome back. We missed you."); render();
    };
    if ($("#brkmore")) $("#brkmore").onclick = () => modal(`<h2>More time</h2><p class="small muted">No rush. Your break runs through ${fmtDate(b.until)} right now.</p>
      <label class="field"><span>Add</span><select id="bmore"><option value="3">3 more days</option><option value="7" selected>1 more week</option><option value="14">2 more weeks</option></select></label>
      <button class="btn primary block" id="bmgo">Save</button>`, (bg, close) => {
      $("#bmgo", bg).onclick = () => {
        const n = Number($("#bmore", bg).value) || 7, until = plusDays(b.until, n), cap = plusDays(b.from, 59);
        S.breaks = (S.breaks || []).map(x => x.id === b.id ? { ...x, until: until > cap ? cap : until } : x);
        save(); close(); toast(until > cap ? "Breaks top out at about two months. Set as long as we can." : "Done. Take the time you need."); render();
      };
    });
  }

  // Walking and cardio this week, on the way to the 150 minutes health guidelines suggest. Lifting and stretching don't count here.
  function moveLine() {
    const m = S.activities.filter(a => inThisWeek(a.date) && !/^(Stretching|Balance)$/.test(a.kind || "")).reduce((n, a) => n + (Number(a.minutes) || 0), 0), pct = Math.min(100, Math.round(m / 150 * 100));
    return `<details class="mvline"><summary><span class="row between small"><b>Walking and cardio</b><span class="muted">${fmtN(m)} of 150 minutes</span></span><span class="bar" role="progressbar" aria-label="Walking and cardio minutes this week" aria-valuemin="0" aria-valuemax="150" aria-valuenow="${Math.min(150, m)}"><i style="width:${pct}%"></i></span></summary>
      <p class="tiny muted" style="margin:8px 0 0">${m >= 150 ? "You made it. That's the weekly amount health guidelines suggest for most adults." : "Health guidelines suggest most adults build up to 150 minutes a week at an easy to moderate pace. You don't have to be there yet. Ten minutes at a time adds up, and so does anything you do in a chair."}</p></details>`;
  }
  function rings(st) {
    const r = [{ v: st.workouts / st.tW, c: "var(--red)", rr: 58 }, { v: st.minutes / Math.max(1, st.tM), c: "var(--green)", rr: 44 }, { v: st.days / Math.max(1, st.tD), c: "var(--blue)", rr: 30 }];
    const arcs = r.map(x => { const L = 2 * Math.PI * x.rr, f = Math.min(1, x.v || 0);
      return `<circle cx="66" cy="66" r="${x.rr}" fill="none" stroke="${x.c}" stroke-opacity=".22" stroke-width="12"/>
        <circle class="arc" cx="66" cy="66" r="${x.rr}" fill="none" stroke="${x.c}" stroke-width="12" stroke-linecap="round" stroke-dasharray="${L * f} ${L}" transform="rotate(-90 66 66)"/>`; }).join("");
    return `<svg viewBox="0 0 132 132" role="img" aria-label="Weekly progress rings">${arcs}</svg>`;
  }

  // ---------- When something breaks ----------
  // Tells the admins what broke, on which page, and on what kind of phone. No name, no account, and nothing anybody typed.
  const APP_V = Number((/v=(\d+)/.exec((document.querySelector('script[src*="app.js"]') || {}).src || "") || [0, 0])[1]);
  const oopsSent = new Set();
  // Anything in quotes could be something a person wrote, so it's dropped unless it's a name from the code itself.
  const oopsClean = s => String(s || "").replace(/\s+/g, " ").replace(/(Unexpected token|JSON|parse).*/i, "$1").replace(/\((reading|setting) '([\w$]{1,40})'\)/g, "($1 $2)")
    .replace(/\(evaluating '([^']{1,80})'\)/g, "(evaluating $1)").replace(/"[^"]*"|`[^`]*`|'[^']*'|\u201c[^\u201d]*\u201d/g, "...").replace(/\S+@\S+/g, "...").replace(/https?:\S+/g, "...").replace(/\d{3,}/g, "#").trim().slice(0, 200);
  const phoneKind = () => { const u = navigator.userAgent, home = matchMedia("(display-mode: standalone)").matches || navigator.standalone; let m;
    const k = (m = /(iPhone|iPad).*? OS (\d+)/.exec(u)) ? `${m[1]}, iOS ${m[2]}` : (m = /Android (\d+)/.exec(u)) ? `Android ${m[1]}` : /Macintosh/.test(u) ? (navigator.maxTouchPoints > 1 ? "iPad" : "Mac") : /Windows/.test(u) ? "Windows" : "Other";
    return k + (home ? ", home screen" : ", browser"); };
  function oops(msg, stack) {
    try {
      if (/bot\b|crawl|spider|lighthouse/i.test(navigator.userAgent)) return; // Search engines skip files, so theirs aren't real problems.
      if (!navigator.onLine || oopsSent.size >= 5 || !/^https?:$/.test(location.protocol)) return;
      if (/failed to fetch|load failed|networkerror|network connection|aborted|AbortError|NotAllowedError|not allowed by the user agent|ResizeObserver|^Script error|isn't reachable|importing a module/i.test(msg || "")) return;
      const at = /\/fit\/(?:js|vendor)\/([\w./-]+?\.js)[^:\s)]*:(\d+)(?::(\d+))?/.exec(stack || "");
      if (!at && stack !== "server") return; // Not our code, like a browser add-on.
      const m = oopsClean(msg); if (!m) return;
      const place = at ? `${at[1]}:${at[2]}${at[3] ? ":" + at[3] : ""}` : "server", key = m + place; if (oopsSent.has(key)) return; oopsSent.add(key);
      fetch(API + "?a=oops", { method: "POST", headers: { "Content-Type": "application/json" }, keepalive: true, body: JSON.stringify({ msg: m, place, page: (location.hash.replace(/^#\/?/, "") || "today").split("/")[0].replace(/[^a-z]/gi, "").slice(0, 24), phone: phoneKind(), version: APP_V }) }).catch(() => {});
    } catch (e) { /* reporting a problem should never cause one */ }
  }
  window.addEventListener("error", e => { if (e.message) oops(e.message, (e.error && e.error.stack) || `${e.filename}:${e.lineno}:${e.colno}`); });
  window.addEventListener("unhandledrejection", e => { const x = e.reason; if (x && x.message) oops(`${x.name && x.name !== "Error" ? x.name + ": " : ""}${x.message}`, x.stack); });

  // ---------- Router ----------
  const routes = {};
  let skipAccount = false;
  function go(h) { if (location.hash === h) render(); else location.hash = h; }
  function render() {
    const h = location.hash.replace(/^#\/?/, "") || "today";
    const [name, arg] = h.split("/");
    if (!S.accepted && !["welcome", "legal", "disclaimer", "account", "story", "stories", "devotions", "install", "writeback"].includes(name)) return go("#/welcome");
    // Everyone signs in with a username and password. If the server can't be reached, skipAccount lets them keep going for now.
    if (S.accepted && !S.community.token && !skipAccount && !["legal", "account", "story", "stories", "devotions", "install"].includes(name)) return go("#/account");
    if (S.accepted && !S.profile && !["setup", "legal", "account", "writeback"].includes(name)) return go("#/setup");
    if (S.accepted && S.profile && ["welcome", "disclaimer"].includes(name)) return go("#/today");
    const fn = name === "workout" && S.profile && redFlags(S.profile).length ? holdPage : routes[name] || routes.today;
    drawTabs();
    const showTabs = !["welcome", "disclaimer", "setup", "ready", "workout", "story", "install"].includes(name) && !!S.profile;
    tabs.classList.toggle("hidden", !showTabs); document.body.classList.toggle("nav", showTabs);
    if (simple()) { const on = name === "account" ? "settings" : name === "prayerwalk" ? "pray" : name, hit = $$("a", tabs).some(a => a.dataset.r === on && a.offsetParent); $$("a", tabs).forEach(a => a.classList.toggle("on", a.dataset.r === (hit ? on : "more"))); }
    else $$("a", tabs).forEach(a => a.classList.toggle("on", a.dataset.r === name || (name === "account" && a.dataset.r === "settings") || (name === "docreport" && a.dataset.r === "log") || (["forum", "community", "challenges", "devotions", "walks"].includes(name) && a.dataset.r === "partners") || (["food", "holiday", "foodweek"].includes(name) && a.dataset.r === "foodlog")));
    window.scrollTo(0, 0);
    // A short rise-in when you move to a different page, but not when the same page redraws itself.
    const fresh = h !== lastRoute;
    if (fresh) { const T = ["today", "plan", "foodlog", "log", "library", "partners", "settings"], a = T.indexOf(lastRoute.split("/")[0]), b = T.indexOf(name);
      app.dataset.dir = !lastRoute ? "" : a >= 0 && b >= 0 ? (b > a ? "fwd" : "bwd") : b >= 0 ? "bwd" : "fwd";
      lastRoute = h; app.classList.remove("enter"); void app.offsetWidth; app.classList.add("enter"); clearTimeout(enterT); enterT = setTimeout(() => app.classList.remove("enter"), 800); }
    fn(arg);
    if (fresh) countUp();
  }
  let lastRoute = "", enterT = null;
  const minibar = document.createElement("div"); minibar.className = "minibar"; minibar.setAttribute("aria-hidden", "true"); document.body.appendChild(minibar);
  minibar.onclick = () => window.scrollTo({ top: 0, behavior: "smooth" });
  let mbT = 0; const mbCheck = () => { const h = $(".top h1", app), on = !!h && !$(".wprog", app) && !document.body.classList.contains("modal-open") && h.getBoundingClientRect().bottom < 4;
    if (on && minibar.textContent !== h.textContent) minibar.textContent = h.textContent; minibar.classList.toggle("on", on); };
  window.addEventListener("scroll", () => { if (!mbT) mbT = requestAnimationFrame(() => { mbT = 0; mbCheck(); }); }, { passive: true });
  window.addEventListener("hashchange", () => setTimeout(mbCheck, 50));
  // Numbers roll up to their value when a page opens. Skipped for Easy Read and reduced motion.
  function countUp(root = app) {
    if (!root) return;
    if (document.documentElement.classList.contains("easy") || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const els = $$("[data-cnt]", root).map(el => ({ el, txt: el.textContent, n: Number(el.textContent.replace(/,/g, "")) })).filter(x => x.n > 1 && isFinite(x.n));
    if (!els.length) return; const t0 = performance.now(), dur = 900;
    const step = now => { const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      els.forEach(x => { if (!x.el.isConnected) return; x.el.textContent = k >= 1 ? x.txt : Math.round(x.n * e).toLocaleString(); });
      if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  window.addEventListener("hashchange", render);
  try { const inv = new URLSearchParams(location.search).get("invite"); if (inv && /^[a-z0-9_]{3,24}$/i.test(inv)) { localStorage.setItem("renewed.invite", inv.toLowerCase()); history.replaceState(null, "", location.pathname + location.hash); } } catch (e) {}
  const inviteRef = () => { try { return localStorage.getItem("renewed.invite") || ""; } catch (e) { return ""; } };

  // Simple view keeps the basics up front and tucks the rest under More. Nothing gets turned off or lost.
  const simple = () => !!S.settings.simple;
  let tabMode = "";
  function drawTabs() {
    const k = simple() ? "s" + (S.settings.faith !== false) : "full"; if (k === tabMode) return; tabMode = k;
    document.documentElement.classList.toggle("simple", simple());
    const list = simple() ? [["today", "Today", I.today], ...(S.settings.faith !== false ? [["devotions", "Devotional", I.book], ["pray", "Prayer", I.heart]] : []), ["partners", "Partners", I.chat], ["more", "More", I.dots], ["settings", "Settings", I.gear, "deskonly"]]
      : [["today", "Today", I.today], ["plan", "Plan", I.plan], ["foodlog", "Food", I.fork], ["log", "Progress", I.log], ["library", "Library", I.lib], ["partners", "Community", I.group], ["settings", "Settings", I.gear, "deskonly"]];
    tabs.innerHTML = `<div class="navbrand"><img src="icons/icon-192.png" alt="">${APP}</div>` + list.map(([r, l, i, c]) => `<a href="#/${r}" data-r="${r}" class="${c || ""}">${i}<span>${l}</span></a>`).join("");
  }
  function setSimple(on, where) { S.settings.simple = !!on; S.settings.simpleSeen = 1; save(); drawTabs(); toast(on ? "Simple view is on." : "You're back to the full view."); if (where) go(where); }
  const bigTile = (h, ic, t, s, hu, id = "") => `<${h ? `a href="${h}"` : `button id="${id}"`} class="smtile" style="--hue:var(--h-${hu})"><span class="pic">${ic}</span><span class="ptxt"><b>${t}</b><small>${s}</small></span></${h ? "a" : "button"}>`;
  // Everything the simple view tucks away.
  routes.more = () => {
    app.innerHTML = `${header("More", "Everything else", { noLog: true })}<div class="smtiles">
      ${bigTile("", I.plus, "Log something", "Food, steps, weight, and more", "green", "mlog")}
      ${bigTile("#/plan", I.plan, "Your plan", "Your schedule and exercises", "blue")}
      ${bigTile("#/log", I.log, "Progress", "What you've done so far", "purple")}
      ${bigTile("#/foodlog", I.fork, "Food", "What you're eating", "orange")}
      ${bigTile("#/library", I.lib, "Library", "Exercise videos and recipes", "teal")}
      ${bigTile("#/challenges", I.star, "Challenges", "Goals we go after together", "gold")}
      ${bigTile("#/walks", I.walk, "Church walks", "Meet up and walk", "green")}
      ${bigTile("#/forum", I.chat, "Forum", "Ask, share, encourage", "blue")}
      ${bigTile("#/community", I.group, "Groups", "Smaller circles", "pink")}
      ${bigTile("#/settings", I.gear, "Settings", "Text size, reminders, and more", "teal")}
      ${gentleRows().map(([k, ic, t, s, h]) => `<button class="smtile" data-gt="${k}" style="--hue:var(--h-${h})"><span class="pic">${ic}</span><span class="ptxt"><b>${t}</b><small>${s}</small></span></button>`).join("")}</div>
      <button class="btn block" id="msimple" style="margin-top:14px">${simple() ? "Switch to the full view" : "Switch to simple view"}</button>`;
    $("#mlog").onclick = logMenu;
    $("#msimple").onclick = () => setSimple(!simple(), "#/today");
  };
  routes.pray = () => {
    app.innerHTML = `${header("Prayer", "Bring it to God", { noLog: true })}
      ${verseCard(Faith.today(), "Something to hold onto")}
      <div class="smtiles">${bigTile("#/prayerwalk", I.walk, "Take a prayer walk", "Walk, roll, or sit. We'll guide you.", "green")}
      ${S.community.token && isApproved() ? bigTile("", I.heart, "Prayer requests", "Ask for prayer, or pray for somebody", "pink", "prreq") : ""}</div>`;
    if ($("#prreq")) $("#prreq").onclick = () => { sessionStorage.setItem("fcat", "prayer"); go("#/forum"); };
  };

  const header = (title, sub, opts = {}) => `<div class="top${opts.greet ? " gr" : ""}">${opts.back ? `<a class="iconbtn" href="${opts.back}" aria-label="Back">${I.back}</a>` : ""}<div class="grow"><div class="date">${esc(sub || new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" }))}</div><h1 style="margin:0"${opts.greet ? ' class="greet"' : ""}>${esc(title)}</h1></div><div class="topbtns">${opts.back || opts.noLog || !S.profile || simple() ? "" : `<button class="logbtn" data-logmenu aria-label="Log something">${I.plus}<span>Log</span></button>`}${S.community.user && S.community.user.admin && !opts.noAdmin ? `<a class="iconbtn admbtn" href="#/admin" aria-label="Admin">${I.shield}</a>` : ""}${opts.noGear ? "" : `<a class="iconbtn" href="#/settings" aria-label="Settings">${I.gear}</a>`}</div></div>`;

  // ---------- Welcome & legal ----------
  const SUNRISE = `<svg class="sunrise" viewBox="0 0 400 170" role="img" aria-label="An eagle over mountains at sunrise">
    <defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a1b5c"/><stop offset=".55" stop-color="#e2596b"/><stop offset="1" stop-color="#ffc542"/></linearGradient>
    <radialGradient id="sun" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff4c2"/><stop offset=".6" stop-color="#ffd76a"/><stop offset="1" stop-color="#ffd76a" stop-opacity="0"/></radialGradient></defs>
    <rect width="400" height="170" fill="url(#sky)"/><circle cx="200" cy="118" r="70" fill="url(#sun)"/><circle cx="200" cy="118" r="34" fill="#fff1b8"/>
    <path d="M0 128 L62 82 L104 108 L168 58 L226 112 L282 74 L340 104 L400 78 V170 H0Z" fill="#3a2350"/>
    <path d="M0 150 L80 112 L150 140 L222 106 L300 142 L360 120 L400 132 V170 H0Z" fill="#1d1233"/>
    <path d="M196 170 C 186 158, 214 150, 204 138 C 198 131, 205 126, 201 121" fill="none" stroke="#ffc542" stroke-width="3" stroke-linecap="round" stroke-dasharray="1 7" opacity=".9"/>
    <path d="M122 46 q12 -11 24 -1 q12 -10 24 1 q-12 -4 -24 5 q-12 -9 -24 -5z" fill="#1d1233" opacity=".85"/></svg>`;

  routes.welcome = () => {
    app.innerHTML = `<div class="hero"><div class="brand"><img src="icons/icon-192.png" alt="">${APP}</div>
      ${SUNRISE}
      <h1 style="margin-top:20px">Start from the ground up. You won't be doing it alone.</h1>
      <a class="btn primary block big" href="#/disclaimer">Get started</a>
      <div class="row wrap herolinks"><a class="linkbtn small" href="#/account">I already have an account</a></div>
      <p class="muted">A free, faith based fitness coach for real beginners. Tell it about your body, your goals, your equipment, and your schedule, and it builds a plan with videos, form tips, and an optional group to keep you accountable.</p></div>
      <a class="card storyteaser" href="#/story"><div class="storynums small"><div><b>557</b><span>lb</span></div><div class="arrow">${ARROW}</div><div><b>282</b><span>lb</span></div></div><div class="grow"><b>Built by someone who's been there</b><p class="small muted" style="margin:4px 0 0">Dave went from a 7X shirt to a 2X in about a year and a half, and he's still going. Read why he made this.</p></div></a>
      <div id="winv"></div>
      <div id="wstories"></div>
      ${verseCard(VERSES[0], "Why we're here")}
      <div class="card"><h3>What you get</h3><ul class="small" style="padding-left:20px;margin:0">
        <li>A plan built around your fitness level, limitations, equipment, and time</li>
        <li>Video demos from physical therapists and certified coaches for every move</li>
        <li>Form cues, common mistakes, and safety notes in plain language</li>
        <li>Workout logging, progress rings, and weight tracking</li>
        <li>Daily scripture and encouragement</li>
        <li>Accountability partners, group challenges, and a forum for questions and prayer requests</li>
        <li>Wins beyond the scale, one simple food habit a week, and devotionals</li>
        <li>No cost, no ads, and no selling your data</li></ul></div>
      ${matchMedia("(display-mode: standalone)").matches || navigator.standalone ? "" : `<div class="card"><h3>Put it on your home screen</h3><p class="small muted">It works like an app, with no app store needed.</p>${installSteps()}</div>`}
      <a class="btn primary block" href="#/disclaimer">Get started</a>
      <a class="btn block" href="#/account" style="margin-top:10px">I already have an account</a>
      <p class="tiny muted" style="text-align:center;margin-top:12px">Have a backup file instead? <a href="#" id="imp">Restore it</a></p>`;
    $("#imp").onclick = e => { e.preventDefault(); importData(); };
    storiesWelcome();
    if (inviteRef() && navigator.onLine) api("invite_info", { username: inviteRef() }).then(r => { if (r.display && $("#winv")) $("#winv").innerHTML = `<div class="card glow"><div class="vlabel">You're invited</div><h3>${esc(r.display)} wants you along for this</h3><p class="small muted" style="margin:0">It's free. Tap Get started to build your plan, then make an account so you two can cheer each other on.</p></div>`; }).catch(() => {});
  };

  routes.disclaimer = () => {
    app.innerHTML = `${header("Before you begin", "Please read", { noGear: true, back: "#/welcome" })}
      <div class="banner stop"><b>We are not doctors.</b> ${APP} is not a medical provider and doesn't give medical advice. Everything here is general information for educational purposes.</div>
      <div class="card legal small">${disclaimerFolded()}</div>
      <div class="card"><h3>Quick health check</h3><p class="small muted">Check any that apply. This doesn't diagnose anything. It just tells us to remind you to get cleared by your doctor first.</p>
        ${screenBoxes([])}</div>
      <div class="card">
        <label class="check"><input type="checkbox" id="a1"><span>I understand ${APP} is not medical advice, and its creators are not doctors, nurses, physical therapists, or other licensed medical providers.</span></label>
        <label class="check"><input type="checkbox" id="a2"><span>I'll talk with my doctor before starting this or any exercise program, and I'll stop and get help if something feels wrong.</span></label>
        <label class="check"><input type="checkbox" id="a3"><span>I'm 18 or older, I've read the <a href="#/legal">Terms, Disclaimer, and Privacy</a>, and I take part voluntarily and at my own risk.</span></label>
        <button class="btn primary block" id="agree" disabled>I agree</button></div>`;
    const boxes = ["#a1", "#a2", "#a3"].map(s => $(s));
    const every = [...boxes, ...$$("input[name=scr]")], ready = () => { $("#agree").disabled = !boxes.every(x => x.checked); };
    every.forEach((b, i) => { b.checked = !!agreeKept[i]; b.onchange = () => { agreeKept = every.map(x => x.checked); ready(); }; }); ready();
    $("#agree").onclick = () => {
      S.accepted = new Date().toISOString();
      S.pendingScreen = $$("input[name=scr]:checked").map(x => SCREEN[x.value]);
      save(); go("#/setup");
    };
  };

  const SCREEN = [
    "A doctor has told me I have a heart condition or high blood pressure.",
    "I get chest pain, pressure, or tightness at rest or when I'm active.",
    "I've lost my balance from dizziness or passed out in the last year.",
    "I have diabetes, kidney disease, or lung disease (including asthma or COPD).",
    "I have a bone, joint, or back problem that could get worse with exercise.",
    "I take prescription medication for my heart, blood pressure, or blood sugar.",
    "I'm pregnant or gave birth in the last 6 months.",
    "I've had surgery or a hospital stay in the last 6 months.",
    "I know of another reason I shouldn't exercise without supervision."
  ];

  // Same words as the full page. The doctor warning and the stop signs stay in plain view, and the rest opens with a tap.
  function disclaimerFolded() {
    return disclaimerHTML().split("<h3>").slice(1).map((s, i) => { const [h, body] = s.split("</h3>"); return i < 2 ? `<h3>${h}</h3>${body}` : `<details class="wrow"><summary><b>${h}</b></summary>${body}</details>`; }).join("");
  }
  // What's checked survives a trip to the full terms and back.
  let agreeKept = [];
  function disclaimerHTML() {
    return `<h3>Medical disclaimer</h3>
      <p>${APP} and the people who made it are not physicians, nurses, physical therapists, dietitians, or any other kind of licensed health care provider. Nothing in this app is medical advice, diagnosis, or treatment, and using it doesn't create a provider and patient relationship of any kind.</p>
      <p><b>Talk with your doctor before you start this or any exercise program</b>, and especially if you have a medical condition, take medication, are pregnant, are recovering from an injury or surgery, have lost a large amount of weight, or haven't been active in a while. Follow your doctor's advice over anything you see here.</p>
      <h3>Stop right away and get help if you feel</h3>
      <ul><li>Chest pain, pressure, or tightness, or pain spreading to your arm, neck, jaw, or back</li><li>Shortness of breath far beyond what the effort should cause</li><li>Dizziness, lightheadedness, confusion, or fainting</li><li>A racing, pounding, or irregular heartbeat</li><li>Sharp, sudden, or joint pain, or pain that gets worse as you go</li></ul>
      <p><b>If you think you're having a medical emergency, call 911 or your local emergency number now.</b></p>
      <h3>Assumption of risk</h3>
      <p>Physical exercise carries a real risk of injury, illness, and in rare cases death. By using ${APP} you choose to take part voluntarily and you accept those risks. You're responsible for using equipment safely, checking that it's in good working order and rated for your weight, exercising in a safe space, and knowing your own limits.</p>
      <h3>Third party videos</h3>
      <p>Exercise videos are hosted on YouTube and made by independent creators. We picked them because they come from physical therapists, clinics, and certified coaches, and we checked that each link works and is a form tutorial. We don't own, control, or endorse those creators, and videos can change or disappear.</p>
      <h3>Scripture and faith content</h3>
      <p>Bible verses are from the King James Version, which is in the public domain. Short encouragement notes are devotional reflections, not pastoral counseling or a substitute for your church community.</p>
      <h3>No guarantee</h3>
      <p>${APP} is provided free and "as is," without warranties of any kind. Results vary from person to person. To the fullest extent allowed by law, its creators and anyone who hosts it aren't liable for any injury, loss, or damage from using it.</p>`;
  }

  // Answering a note from an admin. It lands with the other notes on the Admin page.
  routes.writeback = async () => {
    const home = !S.accepted || !S.profile, back = home ? "#/account" : "#/today";
    if (!S.community.token) { app.innerHTML = `${header("Write back", "", { back })}<div class="card"><p class="small">Sign in first so we know who it's from.</p><a class="btn primary block" href="#/account">Sign in</a></div>`; return; }
    app.innerHTML = `${header("Write back", "", { back })}${skel(2)}`;
    let n = null; try { n = (await api("note_get")).note; } catch (e) { /* they can still write */ }
    if (!location.hash.startsWith("#/writeback")) return;
    inboxDrop("note"); inboxDrop("reply");
    const who = n ? n.from : "Dave";
    app.innerHTML = `${header(n ? `Write ${who} back` : "Write to Dave", "", { back })}
      <div class="card">${n ? `<div class="fbreply" style="margin-top:0"><div class="tiny"><b>${esc(n.from)}</b> <span class="muted">${ago(n.at)}</span></div><div class="small" style="white-space:pre-wrap">${esc(n.body)}</div></div>` : ""}
      <label class="field" style="margin-top:14px"><span>Your answer</span><textarea id="wbb" maxlength="2000" rows="5" placeholder="Write it the way you'd say it."></textarea></label>
      <p class="tiny muted">Only the people who run the app see this. Please don't include health details you'd rather keep private.</p>
      <button class="btn primary block" id="wbs">Send it</button></div>`;
    $("#wbs").onclick = async e => {
      const body = $("#wbb").value.trim(), b = e.currentTarget; if (!body) return toast("Write something first.");
      b.disabled = true;
      try { await api("feedback_send", { kind: "good", body, re: n ? 1 : undefined }); toast(`Sent. ${who} will see it in the app.`); goIn(); } catch (x) { b.disabled = false; toast(x.message); }
    };
  };

  routes.feedback = () => {
    const c = S.community, ver = Number((document.querySelector('script[src*="app.js"]') || {}).src?.match(/v=(\d+)/)?.[1]) || 0;
    app.innerHTML = `${header("Send Dave a note", "Ideas and problems", { back: "#/settings" })}
      <div class="card"><p class="small muted" style="margin-top:0">Something not working right? An idea that would make the app better for you? Or just something good to share? Dave reads every note.</p>
      ${c.token ? `<p class="lbl">What kind of note?</p><div class="seg" id="fbk" role="radiogroup" aria-label="Kind of note">${[["idea", "An idea"], ["problem", "A problem"], ["good", "Something good"]].map(([k, l], i) => `<button type="button" role="radio" aria-checked="${!i}" data-fbk="${k}" class="${i ? "" : "on"}">${l}</button>`).join("")}</div>
      <label class="field"><span id="fblbl">Your idea</span><textarea id="fbb" maxlength="2000" rows="6" placeholder="Write it the way you'd say it."></textarea></label>
      <p class="tiny muted">Dave will see your name with it, and he can write you back here. Please don't include health details you'd rather keep private.</p>
      <button class="btn primary block" id="fbs">Send it</button>`
      : `<p class="small">Sign in first so Dave knows who it's from.</p><a class="btn primary block" href="#/account">Sign in</a>`}</div><div id="fbmine"></div>`;
    if (!c.token) return;
    const mine = async () => {
      let l; try { l = (await api("feedback_mine")).list || []; } catch (e) { return; }
      inboxDrop("reply"); const el = $("#fbmine"); if (!el || !l.length) return;
      const row = x => `<li>${x.re ? `<div class="tiny muted">Answering: "${esc(x.re.length > 90 ? x.re.slice(0, 87).trimEnd() + "..." : x.re)}"</div>` : ""}<div class="tiny muted">You wrote, ${ago(x.created)}</div><div class="small" style="white-space:pre-wrap;margin-top:2px">${esc(x.body)}</div>${x.reply ? `<div class="fbreply${x.fresh ? " fresh" : ""}"><div class="tiny"><b>${esc(x.from)}</b> <span class="muted">${ago(x.replied)}</span></div><div class="small" style="white-space:pre-wrap">${esc(x.reply)}</div></div>` : ""}</li>`;
      const top = l.filter(x => x.reply).slice(0, 3), rest = l.filter(x => !top.includes(x));
      el.innerHTML = `<div class="card"><h3>Your notes</h3>${top.length ? `<ul class="list">${top.map(row).join("")}</ul>` : ""}${rest.length ? `<details class="tips"><summary>${top.length ? "Your other notes" : "Notes you've sent"} (${rest.length})</summary><div class="in"><ul class="list">${rest.map(row).join("")}</ul></div></details>` : ""}</div>`;
      if (top.some(x => x.fresh)) el.after(el.previousElementSibling);
    };
    mine();
    let kind = "idea"; const words = { idea: ["Your idea", "Write it the way you'd say it."], problem: ["What happened?", "What were you doing, and what went wrong? Which page were you on?"], good: ["Share it", "A win, a thank you, anything at all."] };
    $$("[data-fbk]").forEach(b => b.onclick = () => { kind = b.dataset.fbk; $$("[data-fbk]").forEach(x => { x.classList.toggle("on", x === b); x.setAttribute("aria-checked", x === b); }); $("#fblbl").textContent = words[kind][0]; $("#fbb").placeholder = words[kind][1]; });
    $("#fbs").onclick = async () => {
      const body = $("#fbb").value.trim(); if (!body) return toast("Write something first.");
      const btn = $("#fbs"); btn.disabled = true; btn.textContent = "Sending...";
      try { await api("feedback_send", { kind, body, version: ver || undefined }); toast("Sent. Thank you for taking the time."); go("#/settings"); }
      catch (e) { btn.disabled = false; btn.textContent = "Send it"; toast(e.message); }
    };
  };
  // Long press shortcuts on the app icon.
  routes.logweight = () => { history.replaceState(null, "", "#/log"); render(); setTimeout(logWeight, 250); };
  routes.legal = () => {
    app.innerHTML = `${header("Terms and privacy", "Legal", { back: S.accepted ? "#/settings" : "#/disclaimer" })}
      <div class="card legal">${disclaimerHTML()}
      <h3>Terms of use</h3>
      <ul><li>You must be 18 or older to use ${APP}.</li><li>Use the community with kindness. No harassment, shaming, hate, sexual content, spam, selling, or medical claims. Group owners can remove posts and members, and anyone can report a post.</li><li>Don't share anything you wouldn't want your group to see. Never post private medical details about someone else.</li><li>We can remove content or accounts that break these rules.</li><li>These terms may be updated. Continuing to use the app means you accept the current version.</li></ul>
      <h3>Privacy</h3>
      <ul><li>Your account stores your username, display name, and a scrambled (hashed) password. If you come in through the church portal, we use your name and, if you say so, your email from there. Your workouts, weight, and food aren't added to the portal, and they're left out of the church's weekly backup. Your email is used for sign-in links, to confirm your sign up and tell you when you're approved, for personal notes from Dave or another admin, and, unless you turn it off, an occasional note of encouragement when reminders aren't on.</li><li>Your profile, plan, workouts, and weight log are saved on your device and in your account, so they can sync between your devices. Only you can see them. Accountability partners you accept see your weekly workout count, last workout day, and streak, plus pounds lost only if you turn that on.</li><li>Site admins approve new accounts and can read posts that get reported, including ones in a group. They can also see whether you've built a plan and logged anything yet, and they hear when you log your first one, so somebody can offer a hand or cheer you on. If you answer a note from an admin, the admins can read it. We also store your group memberships, forum posts, partner messages, and reminder settings. Check ins share only the workout name, minutes, and effort. Weight progress is shared only if you turn that on, and only as pounds lost, never your actual weight.</li><li>We don't sell or rent data, run ads, or use trackers. If the app breaks on your phone, it sends us the error, the page, and the kind of phone, without your name or anything you typed. Video thumbnails load from YouTube, and playing a video is subject to YouTube's own privacy policy.</li><li>You can delete your account, your synced data, and everything you posted at any time from Settings.</li></ul>
      <p class="tiny">Last updated ${new Date(2026, 11, 30).toLocaleDateString()}</p></div>`;
  };

  // ---------- Setup wizard ----------
  let draft = null;
  // First time setup is kept on this phone as they fill it in, for whoever is signed in, until the plan is built.
  const DKEY = "renewed.setup", dWho = () => String((S.community.user || {}).id || "");
  const draftSave = step => { if (S.profile) return; try { localStorage.setItem(DKEY, JSON.stringify({ u: dWho(), step, draft })); } catch (e) { /* setup still works, it just won't be kept */ } };
  const draftLoad = () => { if (S.profile) return null; try { const x = JSON.parse(localStorage.getItem(DKEY) || "null"); return x && x.u === dWho() && x.draft && Array.isArray(x.draft.dayList) ? x : null; } catch (e) { return null; } };
  // The name they just gave for their account, unless all they gave was a username.
  const acctName = () => { const u = S.community.user || {}, d = String(u.display || "").trim(); return d && d.toLowerCase() !== String(u.username || "").toLowerCase() ? d.slice(0, 30) : ""; };
  const draftDrop = () => { try { localStorage.removeItem(DKEY); } catch (e) { /* nothing was kept */ } };
  routes.setup = step => {
    const kept = draft ? null : draftLoad(), asked = Number(step);
    step = Math.max(1, Math.min(5, asked || (kept && kept.step) || 1));
    if (kept) { draft = Object.assign(kept.draft, S.pendingScreen ? { screening: S.pendingScreen } : {}); if (!asked && step > 1) toast("Picked up right where you left off."); }
    if (!draft) draft = Object.assign({ name: acctName(), equipment: [], goals: [], limits: [], days: 3, minutes: 30, dayList: [1, 3, 5], experience: "new", screening: S.pendingScreen || [] }, S.profile || {});
    const steps = `<div class="steps">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= step ? "on" : ""}"></i>`).join("")}</div>`;
    const ch = (name, val, label, type = "checkbox", checked) => `<label class="choice"><input type="${type}" name="${name}" value="${esc(val)}" ${checked ? "checked" : ""}><span>${esc(label)}</span></label>`;
    const views = {
      1: `<h2>About you</h2><p class="muted small">This helps set a safe starting point. Only you can see it.</p>
        <label class="field"><span>First name or nickname</span><input type="text" id="f_name" maxlength="30" value="${esc(draft.name || "")}" autocomplete="given-name"></label>
        <div class="twocol"><label class="field"><span>Age</span><input type="number" id="f_age" min="18" max="100" inputmode="numeric" value="${esc(draft.age || "")}"></label>
        <label class="field"><span>Sex</span><select id="f_sex"><option value="">Prefer not to say</option><option ${draft.sex === "male" ? "selected" : ""} value="male">Male</option><option ${draft.sex === "female" ? "selected" : ""} value="female">Female</option></select></label></div>
        <div class="twocol"><label class="field"><span>Height (feet)</span><input type="number" id="f_ft" min="3" max="8" inputmode="numeric" value="${esc(draft.heightIn ? Math.floor(draft.heightIn / 12) : "")}"></label>
        <label class="field"><span>Height (inches)</span><input type="number" id="f_in" min="0" max="11" inputmode="numeric" value="${esc(draft.heightIn ? draft.heightIn % 12 : "")}"></label></div>
        <div class="twocol"><label class="field"><span>Current weight (lb)</span><input type="number" id="f_w" min="70" max="900" inputmode="decimal" value="${esc(draft.weightLb || "")}"></label>
        <label class="field"><span>Goal weight (optional)</span><input type="number" id="f_gw" min="70" max="900" inputmode="decimal" value="${esc(draft.goalLb || "")}"></label></div>
        <label class="field"><span>Highest or starting weight (optional, for tracking your journey)</span><input type="number" id="f_sw" min="70" max="1200" inputmode="decimal" value="${esc(draft.startLb || "")}"></label>`,
      2: `<h2>Experience and limits</h2>
        <p class="field" style="font-weight:650;margin-bottom:6px">How familiar are you with exercise?</p>
        <div class="choices" style="margin-bottom:16px">${ch("exp", "new", "Brand new, starting from zero", "radio", draft.experience === "new")}${ch("exp", "some", "Some experience, but it's been a while", "radio", draft.experience === "some")}${ch("exp", "regular", "I work out somewhat regularly", "radio", draft.experience === "regular")}</div>
        <p class="field" style="font-weight:650;margin-bottom:6px">How hard do you want to push?</p>
        <div class="choices" style="margin-bottom:6px">${PUSH_OPTS.map(([v, l]) => ch("push", v, l, "radio", (draft.push || "steady") === v)).join("")}</div>
        <p class="tiny muted" style="margin-bottom:16px">All in never overrides your health answers. If your age, weight, or health check calls for a gentle start, that's where you'll begin, and you can step up from there.</p>
        <p style="font-weight:650;margin-bottom:6px">Anything we should work around? Pick all that apply.</p>
        <div class="choices">${[["knees", "Knee pain or problems"], ["hips", "Hip pain or problems"], ["back", "Low back pain"], ["shoulders", "Shoulder pain"], ["wrists", "Wrist or hand pain"], ["balance", "Balance is shaky"], ["floor", "Getting down on and up off the floor is hard"], ["seated", "I exercise seated or use a wheelchair"]].map(([v, l]) => ch("lim", v, l, "checkbox", draft.limits.includes(v))).join("")}</div>
        <label class="field" style="margin-top:16px"><span>Anything else to keep in mind? (optional)</span><textarea id="f_note" maxlength="300" placeholder="Knee replacement last year, can't raise my right arm overhead, I use a walker...">${esc(draft.limitNote || "")}</textarea><span class="tiny muted">We'll show this note at the top of every workout. The boxes above are what change the exercises, and you can swap any exercise later.</span></label>
        <details class="card tips" style="margin-top:14px"><summary><b>Your health check</b></summary><div class="in"><p class="small" style="margin-top:0">Something changed? Check it or uncheck it here.</p>${screenBoxes(draft.screening)}</div></details>
        ${draft.screening.length && !draft.cleared ? `<div class="banner warn" style="margin-top:16px">You checked ${draft.screening.length} item${draft.screening.length > 1 ? "s" : ""} on the health check. Please get your doctor's okay before starting. We'll also start you at the gentlest level.</div>` : ""}`,
      3: `<h2>Your goals</h2><p class="muted small">Pick as many as you like.</p>
        <div class="choices">${[["weight", "Lose weight"], ["strength", "Get stronger"], ["daily", "Move through daily life easier"], ["heart", "Heart health and energy"], ["mobility", "Less stiffness, more flexibility"], ["pullup", "Do my first pull up"], ["consistency", "Build a habit I can keep"]].map(([v, l]) => ch("goal", v, l, "checkbox", draft.goals.includes(v))).join("")}</div>`,
      4: `<h2>Your equipment</h2><p class="muted small">Check what you have access to at home or at a gym. No equipment at all? That's completely fine. A wall and a chair are enough to start.</p>
        <div class="choices">${EQUIPMENT.map(e => ch("eq", e.id, e.label, "checkbox", e.id === "chair" ? draft.equipment.includes("chair") || !S.profile : draft.equipment.includes(e.id))).join("")}</div>`,
      5: `<h2>Your schedule</h2>
        <p style="font-weight:650;margin-bottom:6px">Which days can you usually exercise?</p>
        <div class="choices" style="grid-template-columns:repeat(7,1fr);gap:6px;margin-bottom:16px">${DAYS.map((d, i) => `<label class="choice"><input type="checkbox" name="day" value="${i}" ${draft.dayList.includes(i) ? "checked" : ""}><span style="text-align:center;padding:12px 0">${d}</span></label>`).join("")}</div>
        <label class="field"><span>How much time do you have per session?</span><select id="f_min">${[10, 15, 20, 30, 45, 60].map(m => `<option value="${m}" ${Number(draft.minutes) === m ? "selected" : ""}>${m} minutes</option>`).join("")}</select></label>
        <p class="small muted">Up to 3 days become strength workouts. Any extra days become walking or cardio days. Rest days are part of the plan, not a failure of it.</p>
        ${S.profile ? "" : `<p style="font-weight:650;margin:16px 0 6px">How much do you want on the screen?</p><div class="choices">${[[0, "Show me everything", "Food, progress, videos, and more"], [1, "Keep it simple", "Today's workout, walks, and the basics"]].map(([v, l, s]) => `<label class="choice"><input type="radio" name="simp" value="${v}" ${(draft.simp ? 1 : 0) === v ? "checked" : ""}><span>${l}<small class="muted" style="display:block;font-weight:500">${s}</small></span></label>`).join("")}</div><p class="tiny muted" style="margin:8px 0 0">You can switch anytime in Settings, under Look and feel.</p>`}`
    };
    app.innerHTML = `${header("Build your plan", "Step " + step + " of 5", { noGear: true })}${steps}<div class="card">${views[step]}</div>
      <div class="row">${step > 1 ? `<button class="btn grow" id="prev">Back</button>` : ""}<button class="btn primary grow" id="next">${step < 5 ? "Next" : "Build my plan"}</button></div>`;
    const collect = () => {
      if (step === 1) {
        draft.name = $("#f_name").value.trim(); draft.age = Number($("#f_age").value) || ""; draft.sex = $("#f_sex").value;
        const ft = Number($("#f_ft").value) || 0, inch = Number($("#f_in").value) || 0; draft.heightIn = ft ? ft * 12 + inch : "";
        draft.weightLb = Number($("#f_w").value) || ""; draft.goalLb = Number($("#f_gw").value) || ""; draft.startLb = Number($("#f_sw").value) || "";
      }
      if (step === 2) { draft.experience = ($("input[name=exp]:checked") || {}).value || "new"; draft.push = ($("input[name=push]:checked") || {}).value || "steady"; draft.limits = $$("input[name=lim]:checked").map(x => x.value); draft.limitNote = $("#f_note").value.trim(); setScreening(draft, screenRead(app)); }
      if (step === 3) draft.goals = $$("input[name=goal]:checked").map(x => x.value);
      if (step === 4) draft.equipment = $$("input[name=eq]:checked").map(x => x.value);
      if (step === 5) { draft.dayList = $$("input[name=day]:checked").map(x => Number(x.value)); draft.days = draft.dayList.length; draft.minutes = Number($("#f_min").value); if ($("input[name=simp]")) draft.simp = $("input[name=simp]:checked").value === "1"; }
    };
    const validate = () => {
      if (step === 1) {
        if (!draft.age || draft.age < 18) return "Please enter your age. This app is for adults 18 and older.";
        if (!draft.heightIn || draft.heightIn < 48) return "Please enter your height.";
        if (!draft.weightLb) return "Please enter your current weight.";
        if (draft.goalLb && draft.goalLb < healthyLow(draft.heightIn)) return `${draft.goalLb} pounds is under a healthy weight for your height. Try ${healthyLow(draft.heightIn)} or more, or leave it blank and ask your doctor.`;
      }
      if (step === 5 && draft.days < 2) return "Pick at least 2 days. Even 2 short sessions a week make a real difference.";
      return null;
    };
    draftSave(step);
    app.onchange = app.oninput = () => { if (!draft || S.profile || !$("#next") || !/^#\/setup/.test(location.hash)) return; collect(); draftSave(step); };
    if ($("#prev")) $("#prev").onclick = () => { collect(); go("#/setup/" + (step - 1)); };
    $("#next").onclick = () => {
      collect(); const err = validate(); if (err) return toast(err);
      if (step < 5) return go("#/setup/" + (step + 1));
      const first = !S.profile;
      if (first) { S.settings.simple = !!draft.simp; S.settings.simpleSeen = 1; if (draft.age >= 60 && !Number(S.settings.textSize)) { S.settings.textSize = 1; S.settings.bigStart = 1; applyTheme(); } } delete draft.simp;
      S.profile = draft; if (!first) dropUntouched(); { const asOf = !first && S.plan && S.plan.asOf; S.plan = Planner.build(draft, S.plan && !first ? S.plan.startDate : todayISO()); if (asOf) S.plan.asOf = asOf; }
      if (first && draft.weightLb) S.weights.push({ date: todayISO(), lb: draft.weightLb });
      delete S.pendingScreen; draft = null; draftDrop(); save();
      if (first) return go("#/ready"); toast("Plan updated."); go("#/today");
    };
  };

  // The first thing after setup: day one, a Start button, and nothing else to figure out.
  routes.ready = () => {
    const p = P(), label = nextLabel(), w = planWorkout(p, S.plan, label, week()), all = w.items.concat(w.pullup ? [w.pullup] : []);
    let nx = ""; for (let i = 0; i < 8 && !nx; i++) { const d = new Date(); d.setDate(d.getDate() + i); const iso = new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); if (plannedOn(iso)) nx = i === 0 ? "today" : i === 1 ? "tomorrow" : d.toLocaleDateString(S.settings.lang === "es" ? "es" : undefined, { weekday: "long" }); }
    app.innerHTML = `${header(p.name ? `${p.name}, your plan's ready` : "Your plan's ready", "Here's day one", { noGear: true, noLog: true })}
      ${S.settings.bigStart && Number(S.settings.textSize) === 1 ? `<p class="small muted" style="margin:-4px 0 12px">We made the words a little bigger for you. You can change that any time in Settings, under Look and feel.</p>` : ""}
      ${(p.screening || []).length && !p.cleared ? `<div class="banner warn small"><b>Check with your doctor first.</b> You marked something on the health check, so please get their okay before you start. Your plan will be here when you do.</div>` : ""}
      <div class="card glow"><div class="row between"><h2 style="margin:0">Your first workout</h2><span class="small muted">About ${S.plan.minutes || 30} min</span></div>
        <ul class="dayone">${all.map(it => `<li><img loading="lazy" src="${thumb(EX[it.id].videos[0].id)}" alt=""><span><b>${esc(EX[it.id].name)}</b><span class="small muted">${it.sets} sets of ${esc(repsTxt(it))}</span></span></li>`).join("")}</ul>
        <p class="small muted" style="margin:12px 0 0">Every move has a video, and you can swap or skip anything.</p></div>
      <button class="btn primary block big" id="rdgo">${I.play} Start</button>
      <button class="btn block" id="rdno" style="margin-top:10px">Not today</button>
      <button class="btn ghost block" id="rdrem" style="margin-top:10px;display:none">${I.bell} Remind me on workout days</button>
      ${nx && nx !== "today" ? `<p class="small muted" style="text-align:center;margin-top:12px">Your first planned day is <b>${esc(nx)}</b>. You're welcome to start now if you'd like.</p>` : ""}`;
    $("#rdgo").onclick = () => go("#/workout");
    $("#rdno").onclick = () => go("#/today");
    // Only for people who don't have them on yet, on a phone or computer that can do it.
    if (S.community.token && !S.settings.pushOn && (canPush() ? Notification.permission !== "denied" : devKind() === "ios" && !isStandalone())) { const r = $("#rdrem"); r.style.display = ""; r.onclick = () => joinedAsk("ready", () => { r.style.display = "none"; }); }
  };

  // ---------- Today ----------
  routes.today = () => {
    saveOld();
    const p = P(), st = weekStats(), dow = new Date().getDay();
    const isDay = plannedOn(todayISO());
    const doneToday = S.sessions.some(s => s.date === todayISO());
    const going = liveNow();
    const brk = pauseNow();
    const stale = going && !S.active.custom && (S.active.prog || "") !== (Planner.tune(p).program || "");
    const label = going ? S.active.label : nextLabel();
    const w = going ? S.active.w : planWorkout(p, holidayMins() ? Object.assign({}, S.plan, { minutes: holidayMins() }) : S.plan, label, week());
    const ids = w.items.map(i => i.id);
    const first = firstUp() && !going, lifts = liftSet(), moveDay = !first && isDay && !going && !lifts.has(todayISO());
    const nextLift = [...lifts].sort()[0], waited = first ? daysAgo(S.plan.startDate) : 0;
    const v = doneToday ? Faith.pick("finish") : isDay ? Faith.today() : Faith.pick("rest");
    const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
    const lost = lostLb();
    const upNext = `<div class="card next"><div class="nhero"${ids.length ? ` style="--img:url('${thumbHQ(EX[ids[0]].videos[0].id)}')"` : ""}><div class="nhero-in"><span class="pill green">${going ? "In progress" : first ? "Your first workout" : "Up next"}</span><h2>${esc(going ? wName(S.active) : "Workout " + label)}</h2>
        <div class="small">${ids.length} exercises${w.cardio ? " plus a cardio finisher" : ""}, about ${going && (S.active.short || S.active.mins) ? S.active.short || S.active.mins : holidayMins() || S.plan.minutes} min</div></div></div>
        ${first ? `<p class="small" style="margin:12px 0 0">${waited >= 3 ? "There's nothing to catch up on. Your plan waited for you, and it starts the day you do." : "Any day's a good day to start. Go easy, and stop whenever you need to."}</p>` : ""}
        <ul class="mini">${w.items.map(i => `<li style="--pc:${pat(EX[i.id])[1]}"><span class="grow">${esc(EX[i.id].name)}</span><span class="muted">${i.sets} x ${esc(repsTxt(i))}</span></li>`).join("")}</ul>
        <a class="btn primary block" href="#/workout">${going ? "Pick up where you left off" : "Start workout"}</a>
        <div class="row" style="margin-top:8px"><button class="btn ghost grow quick">Already did it? Log it</button>${going ? `<button class="btn ghost grow" id="cancelw">Cancel workout</button>` : `<button class="btn ghost grow" data-short>${I.bolt} Only 10 min</button>`}</div>
        ${!going && !first && isDay ? `<p class="tiny muted" style="text-align:center;margin:10px 0 0">Can't make it today? <button class="linkbtn tiny" id="mvtoday">Move it to another day</button></p>` : ""}</div>`;
    const tall = !doneToday && (going || (!brk && (first || isDay && !moveDay)));
    const dayCard = `${savedOldCard()}${doneToday ? `<div class="card win"><div class="bigcheck">${I.check}</div><h2>You showed up today.</h2><p class="muted">That's done and logged. Hydrate, eat something good, and rest well.</p><a class="btn block" href="#/log">See your progress</a></div>` : ""}
      ${stale && !doneToday ? `<div class="banner info small"><b>This workout is from your old plan.</b> You started it before you switched programs. <button class="btn small" id="restale" style="margin-top:8px">Switch to your new plan</button></div>` : ""}
      ${brk && !doneToday && !going ? pauseCard(brk) : ""}
      ${!doneToday && !brk ? comebackCard() : ""}
      ${!doneToday && !brk ? tiredCard() : ""}
      ${tall ? upNext : ""}
      ${!doneToday && !going && !brk && moveDay ? `<div class="card"><span class="pill blue">Move day</span><h2 style="margin-top:10px">Easy walk or cardio</h2><p class="muted">${nextLift ? `Your next workout is ${nextLift === plusDays(todayISO(), 1) ? "tomorrow" : dayName(nextLift)}, so your muscles get a break today.` : "You've hit your strength workouts this week."} Today's an easy ${Planner.walkMinutes(p, week())} minute walk or cardio session at a pace where you can still talk.</p><div class="row"><button class="btn primary grow" id="logmove">Log activity</button>${pwLink()}</div>${nextLift ? `<p class="tiny muted" style="text-align:center;margin:10px 0 0">Rather lift today? <a href="#/workout">Go ahead</a></p>` : ""}</div>` : ""}
      ${!doneToday && !going && !brk && !isDay && !first ? `<div class="card"><span class="pill gold">Rest day</span><h2 style="margin-top:10px">Recover and recharge</h2><p class="muted">Your muscles get stronger while you rest. A short, easy walk is a bonus if you feel like it.</p>${S.bal && !rolls() && !balToday() ? `<button class="btn block" data-gt="bal" style="margin-bottom:10px">${I.shield} Do your balance moves</button>` : `<button class="btn block" data-stretch style="margin-bottom:10px">${I.heart} Do a guided stretch</button>`}
          <div class="row"><button class="btn grow" id="restwalk">${I.walk} Take a walk</button><a class="btn grow" href="#/workout">Work out anyway</a></div></div>` : ""}
      ${!brk && !doneToday && !going && S.plan ? `<p class="tiny muted" style="text-align:center;margin:-4px 0 12px">Sick, traveling, or hurt? <button class="linkbtn tiny" id="brkgo">Take a break</button></p>` : ""}`;
    // On a computer, the week sits under the rings when the workout card is tall, and across the bottom when it isn't.
    const flagged = careCard() + (screeningFlags(p).length && !p.cleared ? `<div class="banner warn"><b>Doctor first.</b> ${redFlags(p).length ? "One of your health answers needs a doctor's okay before any workout." : "Your health check flagged something worth asking about. Please get your doctor's okay before you push hard."} <span class="row wrap" style="gap:14px;margin-top:8px"><button class="linkbtn small" id="clrok">My doctor cleared me</button><button class="linkbtn small" id="clrfix">Update my health check</button></span></div>` : "");
    // With a workout waiting, it goes first. Only what's personal or about safety stays above it.
    const extras = `${emailAsk()}${pollCard()}${sleepRow()}<div id="instslot">${installCard()}</div>`, news = annCard();
    const above = `${approvedCard()}${replyCard()}${tall && first ? "" : news}${tall ? "" : extras}`, below = tall ? (first ? news : "") + extras : "";
    if (simple()) app.innerHTML = `${header(greet() + (p.name ? ", " + p.name : ""), null, { greet: 1 })}
      ${above}
      ${flagged}
      ${dayCard}
      ${below}
      <div class="smtiles">${mileGo() ? `<button class="smtile" data-gt="mile" style="--hue:var(--h-green)"><span class="pic">${I.walk}</span><span class="ptxt"><b>My first mile</b><small>${mileMins()} minutes at a time</small></span></button>` : bigTile("", I.walk, "Log a walk", "Or anything active", "green", "slog")}
      ${S.settings.faith !== false ? bigTile("#/devotions", I.book, "Today's devotional", "A verse and a short read", "purple") + bigTile("#/pray", I.heart, "Prayer", "Take a few minutes with God", "pink") : ""}
      ${bigTile("#/partners", I.chat, "Partners", "Send somebody a message", "blue")}</div>
      <div id="ctoday"></div>
      <div id="wtoday"></div>
      <p class="tiny muted" style="text-align:center">This is the simple view. <button class="linkbtn tiny" id="sfull">Show me everything</button></p>
      <div class="card tight small muted">Not medical advice. Check with your doctor before starting, and stop if you feel chest pain, dizziness, or sharp pain. <a href="#/legal">Read more</a></div>`;
    else app.innerHTML = `${header(greet() + (p.name ? ", " + p.name : ""), null, { greet: 1 })}
      ${above}
      ${tall ? "" : daveWelcome() + chairHint()}
      ${flagged}
      <div class="tgrid${tall ? " tall" : ""}${tall && first ? " first" : ""}">
      ${tall ? `<div class="tday">${dayCard}</div>` : ""}
      ${tall && first ? "" : `<div class="card glow tgoals"><div class="rings">${rings(st)}<div class="ring-legend">
        <div class="lg"><span style="color:var(--red)">Workouts</span><b><i data-cnt>${st.workouts}</i>/${st.tW}</b></div>
        <div class="lg"><span style="color:var(--green)">Active minutes</span><b><i data-cnt>${st.minutes}</i>/${st.tM}</b></div>
        <div class="lg" style="margin:0"><span style="color:var(--blue)">Active days</span><b><i data-cnt>${st.days}</i>/${st.tD}</b></div></div></div>
        ${phaseBar()}<div class="row between tiny muted" style="margin-top:8px"><span>${streakWeeks()} week streak</span>${lost > 0 && !tooThin(currentWeight()) ? `<span style="color:var(--green);font-weight:700">${lost} lb down so far</span>` : ""}</div></div>`}
      ${tall ? "" : `<div class="tday">${dayCard}</div>`}
      <div class="card tweek"><div class="row between"><h3 style="margin:0">This week</h3><span class="small muted">${weekLine(st)}</span></div>${tracker()}<p class="tiny muted" style="margin:10px 0 0">Tap a day to log or move a workout.</p>${moveLine()}</div>
      </div>
      ${tall ? daveWelcome() + chairHint() : ""}
      ${below}
      ${keepCard()}
      ${yearCard()}
      ${firstWeekCard()}
      ${guideCard()}
      ${checkinCard()}
      ${recapCard()}
      <div id="dtoday"></div>
      <div id="ptoday"></div>
      <div id="wtoday"></div>
      <div id="ctoday"></div>
      ${moveTodayCard()}
      ${dailyCard(dailyDevo()) || verseCard(v)}
      ${moreCard([!S.settings.simpleSeen ? `<div class="card"><h3>Does this feel like a lot?</h3><p class="small muted">Simple view cuts it down to today's workout, walks, ${S.settings.faith !== false ? "the devotional, prayer, " : ""}and partners. Everything else waits under More.</p><div class="row"><button class="btn small primary grow" id="simgo">Try simple view</button><button class="btn small ghost grow" id="simno">No thanks</button></div></div>` : "", !brk ? holidayCard() : "", gentleCard(), habitDays() ? habitCard() : "", coachCard(), readyBanner(), setupCard(), inviteCard(), whyCard(),
        !standalone ? `<div class="card"><h3>Put it on your home screen</h3>${installSteps()}${deferredInstall ? `<button class="btn block" id="inst" style="margin-top:10px">Install app</button>` : ""}</div>` : "",
        !S.community.token ? `<div class="card tight row between"><span class="small">Use it on your phone and your computer. An account keeps them in sync.</span><a class="btn small" href="#/account">Set up</a></div>` : ""])}
      <div class="card tight small muted">Not medical advice. Check with your doctor before starting, and stop if you feel chest pain, dizziness, or sharp pain. <a href="#/legal">Read more</a></div>`;
    bindMore(); bindFirstWeek(); bindKeep(); bindCare();
    if ($("#clrok")) $("#clrok").onclick = () => { if (clearedBy()) render(); };
    if ($("#clrfix")) $("#clrfix").onclick = () => healthCheckModal();
    if ($("#slog")) $("#slog").onclick = () => logActivity();
    if ($("#sfull")) $("#sfull").onclick = () => setSimple(false, "#/today");
    if ($("#simgo")) $("#simgo").onclick = () => setSimple(true, "#/today");
    if ($("#simno")) $("#simno").onclick = () => { S.settings.simpleSeen = 1; save(); render(); };
    if ($("#logmove")) $("#logmove").onclick = () => logActivity();
    if ($("#restwalk")) $("#restwalk").onclick = () => S.settings.faith === false ? logActivity() : modal(`<h2>What kind of walk?</h2><div class="lmgrid">
      <button class="lmi" data-wk="log">${I.walk}<b>I already walked</b><span>Log it here</span></button>
      <a class="lmi" href="#/prayerwalk" data-wk="pray">${I.heart}<b>Prayer walk</b><span>Guided, with a verse and prompts</span></a></div>`, (bg, close) => {
        $("[data-wk=log]", bg).onclick = () => { close(); logActivity(); }; $("[data-wk=pray]", bg).onclick = () => close(); });
    bindMoveToday();
    if ($("#mvtoday")) $("#mvtoday").onclick = () => shiftDay(todayISO());
    if ($("#cancelw")) $("#cancelw").onclick = () => {
      const did = S.active && S.active.items.some(it => it.sets.some(x => x.done));
      if (!confirm(did ? "Cancel this workout? The sets you checked off won't be saved." : "Cancel this workout? Nothing has been logged yet.")) return;
      endRest(); S.active = null; save(); toast("Canceled. It's like it never started."); render();
    };
    if ($("#restale")) $("#restale").onclick = () => { S.active = null; save(); toast("You're on your new plan."); render(); };
    $$(".quick").forEach(b => b.onclick = () => quickLog(todayISO(), label));
    if ($("#inst")) $("#inst").onclick = async () => { deferredInstall.prompt(); await deferredInstall.userChoice; deferredInstall = null; render(); };
    if ($("#setupHide")) $("#setupHide").onclick = () => { S.settings.setupHide = true; save(); toast("Hidden. You'll find all of these in Settings."); render(); };
    bindSavedOld(); bindTracker(); bindRecap(); bindReady(); bindCoach(); bindHabit(); bindWins(); bindComeback(); bindTired(); bindHoliday(); bindAnn(); bindApproved(); bindInbox(); bindInstall(); bindDave(); bindChairHint(); bindBreak(); bindGuide(); bindInvite(); if ($("#rough")) $("#rough").onclick = urgeHelp; bindDevoShare(); partnersToday(); challengesToday(); walksToday(); devoToday();
    if (!S.settings.tour && !simple()) setTimeout(() => { if ((location.hash === "#/today" || location.hash === "") && !$(".modal-bg")) tour(); }, 600);
    else setTimeout(() => { if (location.hash === "#/today" || location.hash === "") celebrateBadges(); }, 700);
  };

  let deferredInstall = null;
  const isStandalone = () => !!(navigator.standalone || (window.matchMedia && matchMedia("(display-mode: standalone)").matches));
  // Per device, not synced: whether this phone already saw the install nudge.
  const instGet = k => { try { return Number(localStorage["renewed.inst." + k]) || 0; } catch (e) { return 0; } };
  const instSet = k => { try { localStorage["renewed.inst." + k] = Date.now(); } catch (e) {} };
  const INST_QUIET = 30 * 864e5;
  window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferredInstall = e; const slot = $("#instslot"); if (slot) { slot.innerHTML = installCard(); bindInstall(); } });
  window.addEventListener("appinstalled", () => { deferredInstall = null; const slot = $("#instslot"); if (slot) slot.innerHTML = ""; toast("Installed. Look for Renewed Strength on your home screen."); });
  window.addEventListener("hashchange", () => { const el = $(".instsheet"); if (el) el.remove(); });

  // Android and desktop Chrome or Edge: a one tap install button right on Today.
  function installCard() {
    if (isStandalone() || !deferredInstall || Date.now() - instGet("no") < INST_QUIET) return "";
    return `<div class="card glow" id="instcard"><h3>Put Renewed Strength on your home screen</h3><p class="small">One tap and it opens like a regular app, stays signed in, and works without a signal.</p>
      <div class="row"><button class="btn primary grow" id="instgo">Install</button><button class="btn ghost grow" id="instno">Not now</button></div></div>`;
  }
  function bindInstall() {
    const clear = () => { const slot = $("#instslot"); if (slot) slot.innerHTML = ""; };
    if ($("#instgo")) $("#instgo").onclick = async () => {
      const d = deferredInstall; if (!d) return clear();
      d.prompt(); const r = await d.userChoice.catch(() => ({})); deferredInstall = null; clear();
      if (r && r.outcome !== "accepted") { instSet("no"); toast("No problem. It's in Settings any time."); }
    };
    if ($("#instno")) $("#instno").onclick = () => { instSet("no"); clear(); toast("No problem. It's in Settings any time."); };
    setTimeout(iosNudge, 1500);
  }

  // iPhone and iPad: Apple doesn't let a website install itself, so point at the Share button instead. Shows once a month at most.
  function iosNudge() {
    if (devKind() !== "ios" || isStandalone() || !S.community.token || $(".instsheet") || $(".modal-bg")) return;
    if (!(location.hash === "#/today" || location.hash === "" || location.hash === "#/")) return;
    if (firstUp()) return; // it would sit on top of Start workout, and the getting started list already has it
    if (Date.now() - instGet("ios") < INST_QUIET) return;
    instSet("ios");
    const inApp = /FBAN|FBAV|Instagram|Line\/|GSA\//i.test(navigator.userAgent);
    const el = document.createElement("div");
    el.className = "instsheet"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "Put the app on your home screen");
    el.innerHTML = `<button class="iconbtn instx" aria-label="Close">${I.close}</button><div class="insttitle">Put it on your home screen</div>
      <p class="small">${inApp ? "First open <b>hpcchurch.church/fit</b> in <b>Safari</b>. Then tap <b>Share</b> and <b>Add to Home Screen</b>." : "Tap <b>Share</b> down below. If you don't see it, tap the three dots first. Then tap <b>Add to Home Screen</b>."}</p>
      <div class="row"><a class="btn small primary grow" href="#/install">Show me how</a><button class="btn small ghost grow instok">Got it</button></div><span class="instarrow" aria-hidden="true"></span>`;
    document.body.appendChild(el);
    el.querySelector(".instx").onclick = () => el.remove();
    el.querySelector(".instok").onclick = () => el.remove();
  }
  function installHint() {
    const ua = navigator.userAgent;
    if (/iphone|ipad|ipod/i.test(ua)) return "On iPhone: tap the Share button in Safari (the square with an arrow), scroll down, and tap Add to Home Screen.";
    if (/android/i.test(ua)) return "On Android: tap the menu in Chrome (three dots) and choose Install app or Add to Home screen.";
    return "Open this page on your phone, then use Add to Home Screen from your browser's menu.";
  }

  // ---------- Workout session ----------
  // Short on time: keep the first big moves, fewer sets, and a shorter finisher. Works for every program.
  function trimWorkout(w, m) {
    const n = m <= 10 ? 2 : m <= 15 ? 3 : m <= 20 ? 4 : 5, cap = m <= 20 ? 2 : 3, x = Object.assign({}, w);
    x.items = w.items.filter(i => !(i.pull && m <= 20)).slice(0, n).map(i => Object.assign({}, i, { sets: Math.min(i.sets || 2, cap) }));
    x.pullup = m >= 30 ? w.pullup : null;
    x.warmupMinutes = Math.min(w.warmupMinutes || 5, m <= 15 ? 3 : 4);
    if (!w.cardio || m <= 15) x.cardio = null;
    else if (m <= 20) {
      const c = Object.assign({}, w.cardio), r = String(c.note || "").match(/(\d+) rounds/);
      if (r) c.note = c.note.replace(r[0], "2 rounds"); else { c.minutes = Math.min(c.minutes || 5, 5); c.note = String(c.note || "").replace(/^\d+ minutes/, "5 minutes"); }
      x.cardio = c;
    }
    return x;
  }
  // A workout carries on past midnight. Hours later, whatever got checked off is saved on the day it happened.
  const setsIn = A => (A.items || []).reduce((n, it) => n + (it.skip ? 0 : it.sets.filter(x => x.done).length), 0);
  const liveNow = () => !!S.active && (S.active.date === todayISO() || Date.now() - (S.active.at || S.active.startedAt || 0) < 3 * 36e5);
  function saveOld() {
    const A = S.active; if (!A || liveNow()) return;
    const n = setsIn(A), dup = S.sessions.some(x => x.id === A.id || (x.date === A.date && x.label === A.label));
    if (!n || dup) { S.active = null; return save(false); }
    const plan = Number(A.short || A.mins || (S.plan || {}).minutes) || 30, took = A.at ? Math.round((A.at - A.startedAt) / 6e4) : plan;
    const rec = closeWorkout(A, { minutes: Math.max(5, Math.min(plan, took)), pain: false, notes: "" });
    S.savedOld = { id: rec.id, n, date: rec.date }; save();
  }
  function savedOldCard() {
    const o = S.savedOld, rec = o && S.sessions.find(x => x.id === o.id); if (!rec) return "";
    return `<div class="card tight" id="svold"><b>We saved your workout from ${esc(fmtDate(o.date))}</b><p class="small muted" style="margin:4px 0 10px">You checked off ${o.n} ${o.n === 1 ? "set" : "sets"} but didn't tap Finish, so we finished it for you. It counts.</p>
      <div class="row"><button class="btn small primary grow" id="svok">Got it</button><button class="btn small ghost grow" id="svno">Remove it</button></div></div>`;
  }
  function bindSavedOld() {
    if (!$("#svok")) return;
    $("#svok").onclick = () => { delete S.savedOld; save(false); $("#svold").remove(); };
    $("#svno").onclick = () => { if (!confirm("Remove that workout from your history?")) return; const id = S.savedOld.id; S.sessions = S.sessions.filter(x => x.id !== id); S.deleted = [...(S.deleted || []), id]; delete S.savedOld; save(); render(); };
  }

  function startSession(label, minutes) {
    saveOld();
    let w = planWorkout(P(), minutes ? Object.assign({}, S.plan, { minutes }) : S.plan, label, week()); const once = w.once;
    if (minutes && minutes < (S.plan.minutes || 30)) w = trimWorkout(w, minutes);
    S.active = { id: uid(), date: todayISO(), label, week: week(), startedAt: Date.now(), warm: [], w, short: minutes || 0, once, prog: Planner.tune(P()).program || "",
      items: w.items.concat(w.pullup ? [w.pullup] : []).map(it => ({ id: it.id, sets: Array.from({ length: it.sets }, () => ({ reps: "", lb: "", done: false })) })) };
    addExtra(label, minutes); save();
  }

  // ---------- Muscle balance ----------
  // Looks at the last two weeks. Only speaks up when there's enough logged and the gap is real.
  function balance() {
    const from = plusDays(todayISO(), -13), n = { push: 0, pull: 0, upper: 0, lower: 0, front: 0, back: 0 };
    S.sessions.filter(ss => ss.date >= from && ss.type === "strength").forEach(ss => (ss.items || []).forEach(it => {
      const ex = EX[it.id]; if (!ex) return; const k = (it.sets || []).filter(z => Number(z.reps) > 0).length, pa = ex.pattern;
      const rear = ["rear_delt_fly", "face_pull", "band_pull_apart"].includes(it.id);
      if (["pull", "pullup"].includes(pa) || rear) { n.pull += k; n.upper += k; } else if (pa === "push" || (pa === "shoulders" && it.id !== "lateral_raise")) { n.push += k; n.upper += k; }
      else if (["squat", "lunge"].includes(pa)) { n.front += k; n.lower += k; } else if (pa === "hinge") { n.back += k; n.lower += k; }
    }));
    const P2 = [["push", "pull", "Pushing", "Pulling", 1.75], ["upper", "lower", "Upper body", "Legs and hips", 2.25], ["front", "back", "Front of legs", "Hips and hamstrings", 1.75]];
    const gaps = P2.map(([a, b, la, lb, lim]) => { const x = n[a], y = n[b], hi = Math.max(x, y), lo = Math.min(x, y); return { a, b, la, lb, x, y, off: x + y >= 12 && hi / Math.max(1, lo) >= lim, r: hi / Math.max(1, lo), low: x < y ? a : b, lowName: x < y ? la : lb, hiName: x < y ? lb : la }; });
    return { rows: gaps.filter(g => g.x + g.y > 0), worst: gaps.filter(g => g.off).sort((x, y) => y.r - x.r)[0] || null };
  }
  const FIX = { pull: ["pull"], push: ["push"], lower: ["squat", "hinge"], upper: ["pull", "push"], front: ["squat", "lunge"], back: ["hinge"] };
  function fixMove(low) {
    const p = P(), cap = Math.min(3, Math.max(1, Planner.maxLevel(p, Planner.phaseFor(week())))), next = planWorkout(p, S.plan, nextLabel(), week()).items.map(i => i.id);
    for (const pa of FIX[low] || []) {
      const L = EXERCISES.filter(e => e.pattern === pa && e.lvl <= cap && !e.dose.time && Planner.available(p, e) && !next.includes(e.id));
      if (L.length) return L.sort((a, b) => (exHistory(b.id).length > 0) - (exHistory(a.id).length > 0) || b.lvl - a.lvl)[0];
    }
    return null;
  }
  const extraNow = () => { const x = S.settings.extra; return x && EX[x.id] && Planner.available(P(), EX[x.id]) ? x : null; };
  function addExtra(label, minutes) {
    const x = extraNow(), A = S.active; if (!x || !A || minutes || comebackOn() || A.items.some(i => i.id === x.id)) return;
    const d = EX[x.id].dose, it = { id: x.id, sets: 2, reps: d.reps, rest: "60 seconds", why: x.why };
    A.w.items = [...A.w.items, it]; A.items.splice(A.w.items.length - 1, 0, { id: x.id, sets: [0, 1].map(() => ({ reps: "", lb: "", done: false })) }); A.extra = x.id;
  }
  const setExtra = x => { if (x) S.settings.extra = x; else delete S.settings.extra; if (S.active && !S.active.custom && !S.active.items.some(r => r.skip || r.sets.some(s => s.done))) S.active = null; save(); };
  function balanceBlock() {
    const b = balance(); if (!b.rows.length) return "";
    const bar = g => { const pc = Math.round(g.x / (g.x + g.y) * 100); return `<div class="balrow"><div class="row between tiny"><span><b>${g.la}</b> ${g.x} sets</span><span>${g.y} sets <b>${g.lb}</b></span></div><div class="balbar${g.off ? " off" : ""}" role="img" aria-label="${g.la} ${g.x} sets, ${g.lb} ${g.y} sets"><i style="width:${pc}%"></i><i style="width:${100 - pc}%"></i></div></div>`; };
    const w = b.worst, on = extraNow(), m = w && !on ? fixMove(w.low) : null, times = w ? w.r >= 10 || !Math.min(w.x, w.y) ? "a lot more" : `about ${Math.round(w.r * 2) / 2} times as much` : "";
    return `<div class="balbox"><b>Balance, last 2 weeks</b>${b.rows.map(bar).join("")}
      ${on ? `<p class="small" style="margin:8px 0 0">${esc(EX[on.id].name)} is added to your next workout. <button class="linkbtn small" id="balundo">Take it off</button></p>`
      : w ? `<p class="small" style="margin:8px 0 0">You've done ${times} ${w.hiName.toLowerCase()} ${times === "a lot more" ? "than" : "as"} ${w.lowName.toLowerCase()}. ${m ? "One extra move will help even that out." : "Your current equipment doesn't leave many ways to even that out. A set of resistance bands would open some up."}</p>${m ? `<button class="btn primary block" id="baladd" data-id="${m.id}" data-low="${w.lowName.toLowerCase()}" style="margin-top:8px">${I.plus} Add ${esc(m.name)} to my next workout</button>` : ""}`
      : `<p class="small" style="margin:8px 0 0">You're keeping things nice and even.</p>`}</div>`;
  }

  // ---------- Strength check ----------
  // A few simple tests every 8 weeks, compared with their own last time. No charts of what's normal, just them against them.
  const checksList = () => (S.checks || []).filter(c => !(S.deleted || []).includes(c.id)).sort((a, b) => a.date < b.date ? -1 : 1);
  const PUSHV = [["wall_pushup", "Wall"], ["incline_pushup", "Counter or bench"], ["knee_pushup", "On my knees"], ["pushup", "Full"]];
  function checkTests() {
    const p = P(), ok = id => EX[id] && Planner.available(p, EX[id]), seated = (p.limits || []).includes("seated"), out = [], last = checksList().slice(-1)[0];
    if (!seated && ok("sit_to_stand")) out.push({ k: "stand", n: "Chair stands", secs: 30, unit: "stands", how: "Sit in a sturdy chair with its back against a wall. Stand all the way up and sit back down as many times as you can in 30 seconds. Use your hands if you need to, the same way each time." });
    else if (ok("seated_march")) out.push({ k: "march", n: "Seated march", secs: 30, unit: "knee lifts", how: "Sit tall near the front of a sturdy chair. Lift one knee, then the other. Count every lift for 30 seconds." });
    const pv = PUSHV.filter(([id]) => ok(id));
    if (!seated && pv.length) out.push({ k: "push", n: "Pushups", secs: 0, unit: "pushups", vers: pv, ver: last && last.v && pv.some(x => x[0] === last.v.push) ? last.v.push : pv[Math.min(1, pv.length - 1)][0], how: "Pick your version. Do as many as you can with good form, no time limit. Stop when your hips sag or your form slips." });
    else if (seated && ok("seated_knee_ext")) out.push({ k: "knee", n: "Seated knee extensions", secs: 30, unit: "reps", how: "Sit tall. Straighten one leg, lower it, then the other. Count every rep for 30 seconds." });
    const pl = [["plank", "Forearm, on the floor"], ["incline_plank", "Hands on a counter or bench"]].filter(([id]) => ok(id));
    if (!seated && pl.length) out.push({ k: "plank", n: "Plank hold", up: true, unit: "seconds", vers: pl, ver: last && last.v && pl.some(x => x[0] === last.v.plank) ? last.v.plank : pl[0][0], how: "Keep a straight line from your head to your heels. Keep breathing. Stop when your hips drop or your back starts to feel it." });
    return out;
  }
  const checkDue = () => { const L = checksList(), last = L[L.length - 1]; return last ? daysAgo(last.date) >= 56 : strengthCount() >= 4; };
  const TNAME = { stand: ["Chair stands", ""], march: ["Seated march", ""], push: ["Pushups", ""], knee: ["Knee extensions", ""], plank: ["Plank", " sec"] };
  function checkCompare(c) {
    const L = checksList().filter(x => x.date < c.date || (x.date === c.date && x.id !== c.id && (x.at || 0) < (c.at || 0)));
    return Object.keys(c.r).map(k => { const same = L.filter(x => x.r[k] != null && ((x.v || {})[k] || "") === ((c.v || {})[k] || "")), prev = same[same.length - 1], ver = c.v && c.v[k] && EX[c.v[k]] ? EX[c.v[k]].name : "";
      return { k, name: TNAME[k] ? TNAME[k][0] : k, ver, val: c.r[k], u: (TNAME[k] || ["", ""])[1], d: prev ? c.r[k] - prev.r[k] : null, when: prev && prev.date }; });
  }
  function checkModal() {
    if (redFlags(P()).length) return go("#/workout");
    const L = checksList(), last = L[L.length - 1], tests = checkTests(), due = last ? Math.max(0, 56 - daysAgo(last.date)) : 0;
    const res = c => `<ul class="list">${checkCompare(c).map(x => `<li class="row between"><div><b class="small">${x.name}</b>${x.ver ? `<div class="tiny muted">${esc(x.ver)}</div>` : ""}</div><div style="text-align:right"><b>${x.val}${x.u}</b>${x.d === null ? "" : `<div class="tiny" style="color:${x.d > 0 ? "var(--green)" : "var(--muted)"}">${x.d > 0 ? `${x.d}${x.u} more than last time` : x.d === 0 ? "Same as last time" : `${-x.d}${x.u} less than last time`}</div>`}</div></li>`).join("")}</ul>`;
    modal(`<h2>Strength check</h2><p class="small muted">${tests.length === 1 ? "One quick test" : `${tests.length} quick tests`}, every 8 weeks. You're only up against yourself.</p>
      ${last ? `<p class="lbl">${fmtDate(last.date)}</p>${res(last)}<p class="tiny muted">${due ? `Next one in about ${due > 13 ? Math.round(due / 7) + " weeks" : due + (due === 1 ? " day" : " days")}. You can take it early if you want.` : "It's been 8 weeks. Time to see how far you've come."}</p>` : ""}
      <div class="banner stop small"><b>Warm up first.</b> Stop if you feel chest pain, dizziness, unusual shortness of breath, or sharp pain.${Planner.cautious(P()) ? " Your health answers flagged something, so check with your doctor before you test yourself." : ""} Skip any test that doesn't feel right for you.</div>
      ${tests.length ? `<button class="btn primary block" id="ckgo" style="margin-top:12px">${last ? "Take it again" : "Start"}</button>` : `<p class="small">None of these tests fit what you're working around right now. That's okay. Your workouts are the real measure.</p>`}
      ${L.length > 1 ? `<details class="tips"><summary>Earlier checks (${L.length - 1})</summary><div class="in">${L.slice(0, -1).reverse().map(c => `<p class="lbl">${fmtDate(c.date)}</p>${res(c)}<button class="linkbtn small" data-ckdel="${c.id}">Delete</button>`).join("")}</div></details>` : ""}`, (bg, close) => {
      if ($("#ckgo", bg)) $("#ckgo", bg).onclick = () => { close(); runCheck(tests); };
      $$("[data-ckdel]", bg).forEach(b => b.onclick = () => { if (!confirm("Delete this strength check?")) return; const id = b.dataset.ckdel; S.checks = (S.checks || []).filter(c => c.id !== id); S.deleted = [...(S.deleted || []), id]; save(); close(); checkModal(); });
    });
  }
  function runCheck(tests) {
    let i = 0, tick = null; const r = {}, v = {};
    modal(`<div id="ck"></div>`, (bg, close) => {
      const box = $("#ck", bg), stop = () => { clearInterval(tick); tick = null; };
      const gone = setInterval(() => { if (!bg.isConnected) { stop(); keepAwake(!!(S.active && S.settings.voice)); clearInterval(gone); } }, 500); keepAwake(true);
      const next = () => { stop(); i++; if (i < tests.length) draw(); else finish(); };
      const finish = () => {
        if (!Object.keys(r).length) { close(); return toast("Nothing recorded. Come back any time."); }
        const c = { id: uid(), date: todayISO(), at: Date.now(), r, v }; S.checks = [...(S.checks || []), c]; save(); close();
        const up = checkCompare(c).filter(x => x.d > 0); if (up.length) { confetti(); buzz([40, 80, 120]); }
        toast(up.length ? `You're stronger. ${up.map(x => `${x.name}: ${x.d}${x.u} more`).join(". ")}.` : "Saved. That's your number to beat in 8 weeks."); if (location.hash.startsWith("#/log")) render(); checkModal();
      };
      const draw = () => {
        const t = tests[i]; box.innerHTML = `<div class="eyebrow">Test ${i + 1} of ${tests.length}</div><h2 style="margin-top:2px">${t.n}</h2><p class="small">${t.how}</p>
          ${t.vers ? `<p class="lbl">Version</p><div class="seg" id="ckv">${t.vers.map(([id, l]) => `<button data-v="${id}" class="${t.ver === id ? "on" : ""}" aria-pressed="${t.ver === id}">${l}</button>`).join("")}</div>` : ""}
          ${t.secs || t.up ? `<div class="ckclock" id="ckc" role="timer">${t.secs || 0}</div><button class="btn block" id="ckt">${I.clock} ${t.up ? "Start holding" : "Start 30 seconds"}</button>` : ""}
          <label class="field" style="margin-top:12px"><span>${t.up ? "Seconds held" : "How many " + t.unit + "?"}</span><input type="number" id="ckn" inputmode="numeric" min="0" max="999"></label>
          <button class="btn primary block" id="cknext">${i + 1 < tests.length ? "Save and go on" : "Save and finish"}</button><button class="btn ghost block" id="ckskip" style="margin-top:8px">Skip this one</button>`;
        $$("#ckv [data-v]", box).forEach(b => b.onclick = () => { t.ver = b.dataset.v; $$("#ckv [data-v]", box).forEach(x => { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", x === b); }); });
        const go = $("#ckt", box), clk = $("#ckc", box);
        if (go) go.onclick = () => {
          if (tick) { const run = go.dataset.t0 && Date.now() >= +go.dataset.t0; if (t.up && run) { const n = Math.floor((Date.now() - +go.dataset.t0) / 1000); $("#ckn", box).value = n; clk.textContent = n; buzz(60); } stop(); go.innerHTML = `${I.clock} Start over`; return; }
          const t0 = Date.now() + 5000; go.dataset.t0 = t0; go.textContent = "Stop"; let shown = null;
          tick = setInterval(() => { const ms = Date.now() - t0;
            if (ms < 0) { const n = Math.ceil(-ms / 1000); if (n !== shown) { shown = n; clk.textContent = "Ready " + n; if (n <= 3) say(String(n)); } return; }
            const s = Math.floor(ms / 1000), n = t.up ? s : Math.max(0, t.secs - s); if (n === shown) return; if (typeof shown === "string" || shown === null || ms < 1000) { say("Go."); buzz(60); }
            shown = n; clk.textContent = n; if (!t.up && s >= t.secs) { stop(); buzz([200, 100, 200]); say("Time. Nice work."); clk.textContent = "Time"; go.innerHTML = `${I.clock} Start over`; $("#ckn", box).focus(); } }, 200);
        };
        $("#cknext", box).onclick = () => { const raw = $("#ckn", box).value, n = Math.round(Number(raw)); if (raw === "" || !(n >= 0 && n <= 999)) return toast("Type your number, or tap Skip this one."); r[t.k] = n; if (t.ver) v[t.k] = t.ver; next(); };
        $("#ckskip", box).onclick = next;
      };
      draw();
    });
  }

  // ---------- Workout calendar ----------
  function calendarModal() {
    let y = new Date().getFullYear(), m = new Date().getMonth(), sel = todayISO(); const all = [...S.sessions, ...S.activities].map(x => x.date).sort(), firstYm = (all[0] || todayISO()).slice(0, 7), nowYm = todayISO().slice(0, 7);
    modal(`<h2>Workout calendar</h2><div id="calb"></div>`, bg => {
      const box = $("#calb", bg), on = d => ({ s: S.sessions.filter(x => x.date === d), a: S.activities.filter(x => x.date === d) });
      const draw = () => {
        const ym = `${y}-${String(m + 1).padStart(2, "0")}`, days = new Date(y, m + 1, 0).getDate(), lead = (new Date(y, m, 1).getDay() + 6) % 7; let ns = 0, na = 0;
        const cell = d => { const iso = `${ym}-${String(d).padStart(2, "0")}`, x = on(iso), st = x.s.some(z => z.type === "strength"), ac = x.a.length || x.s.some(z => z.type !== "strength"); if (st) ns++; if (ac) na++;
          const k = st && ac ? "both" : st ? "str" : ac ? "act" : "", what = st && ac ? "workout and activity" : st ? "workout" : ac ? "activity" : "nothing logged";
          return `<button class="cday ${k}${iso === todayISO() ? " now" : ""}${iso === sel ? " sel" : ""}" data-cal="${iso}" ${iso > todayISO() ? "disabled" : ""} aria-label="${fmtDate(iso)}, ${what}" aria-pressed="${iso === sel}"><span>${d}</span>${st ? I.dumbbell : ac ? I.walk : ""}</button>`; };
        const cells = Array.from({ length: days }, (_, i) => cell(i + 1)).join("");
        const x = on(sel), det = [...x.s.map(z => `<li><b class="small">${z.type === "strength" ? esc(wName(z)) : esc(z.label || "Workout")}</b><div class="tiny muted">${z.minutes || 0} min. ${esc((z.items || []).map(i => EX[i.id] ? EX[i.id].name : "").filter(Boolean).join(", "))}</div></li>`), ...x.a.map(z => `<li><b class="small">${esc(z.kind || "Activity")}</b><div class="tiny muted">${z.minutes || 0} min</div></li>`)].join("");
        box.innerHTML = `<div class="row between"><button class="iconbtn" id="cprev" aria-label="Month before" ${ym <= firstYm ? "disabled" : ""}>${I.back}</button><b aria-live="polite">${MONTHS[m]} ${y}</b><button class="iconbtn" id="cnext" aria-label="Next month" ${ym >= nowYm ? "disabled" : ""}><span style="display:grid;transform:rotate(180deg)">${I.back}</span></button></div>
          <div class="cal">${["M", "T", "W", "T", "F", "S", "S"].map(d => `<i aria-hidden="true">${d}</i>`).join("")}${lead ? `<span style="grid-column:span ${lead}"></span>` : ""}${cells}</div>
          <div class="calleg tiny muted"><span><i class="str"></i>Workout</span><span><i class="act"></i>Walk or cardio</span><span><i class="both"></i>Both</span></div>
          <p class="small" style="margin:10px 0 0;text-align:center"><b>${ns}</b> ${ns === 1 ? "workout" : "workouts"} and <b>${na}</b> ${na === 1 ? "day" : "days"} of walks or cardio this month.</p>
          ${sel.slice(0, 7) === ym ? `<div class="caldet"><p class="lbl" style="margin-top:0">${fmtDate(sel)}</p>${det ? `<ul class="list">${det}</ul>` : `<p class="small muted" style="margin:0">Nothing logged. Rest days count too.</p>`}</div>` : ""}`;
        const mv = n => { const d = new Date(y, m + n, 1); y = d.getFullYear(); m = d.getMonth(); draw(); };
        $("#cprev", box).onclick = () => mv(-1); $("#cnext", box).onclick = () => mv(1);
        $$("[data-cal]", box).forEach(b => b.onclick = () => { sel = b.dataset.cal; draw(); const f = $(`[data-cal="${sel}"]`, box); if (f) f.focus({ preventScroll: true }); });
      };
      draw();
    });
  }

  // ---------- Rest time ----------
  // Automatic by default. If they pick their own, it's used between sets and between exercises.
  const REST_OPTS = [30, 45, 60, 75, 90, 120, 150, 180];
  const restPick = () => REST_OPTS.includes(Number(S.settings.rest)) ? Number(S.settings.rest) : 0;
  const restSecs = auto => restPick() || auto;
  const restWord = n => n < 120 ? `${n} seconds` : `${n / 60} minutes`;
  const restTxt = it => restPick() && !it.pull ? restWord(restPick()) : it.rest;
  function restModal(after) {
    const cur = restPick();
    modal(`<h2>Rest between sets</h2><p class="small muted">Automatic gives you 60 to 75 seconds, and 2 and a half minutes on heavy lifts. Pick a time to use it for every exercise instead.</p>
      <div class="restgrid" role="radiogroup" aria-label="Rest time"><button class="btn wide${cur ? "" : " primary"}" data-rest="0" role="radio" aria-checked="${!cur}">Automatic</button>${REST_OPTS.map(n => `<button class="btn${cur === n ? " primary" : ""}" data-rest="${n}" role="radio" aria-checked="${cur === n}">${restWord(n)}</button>`).join("")}</div>
      <p class="tiny muted" style="margin:12px 0 0">Need longer on a hard day? Tap +30s on the timer as many times as you want. Heavy lifts go better with 2 minutes or more.</p>`, (bg, close) => {
      $$("[data-rest]", bg).forEach(b => b.onclick = () => { const n = Number(b.dataset.rest); if (n) S.settings.rest = n; else delete S.settings.rest; save(); close(); toast(n ? `Rest is set to ${restWord(n)}.` : "Rest is back to automatic."); if (after) after(); });
    });
  }

  // ---------- Notes on an exercise ----------
  const exNote = id => ((S.exNotes || {})[id] || {}).t || "";
  function noteModal(id, after) {
    const had = exNote(id);
    modal(`<h2>Note for ${esc(EX[id].name)}</h2><p class="small muted">Bench setting, grip, how it felt. It shows up every time you do this one, and only you can see it.</p>
      <label class="field"><span>Your note</span><textarea id="exn" maxlength="240" rows="3" placeholder="Bench on notch 3. Keep my left elbow tucked.">${esc(had)}</textarea></label>
      <button class="btn primary block" id="exnsave">Save note</button>${had ? `<button class="btn ghost block" id="exndel" style="margin-top:8px">Delete note</button>` : ""}`, (bg, close) => {
      const put = t => { const n = Object.assign({}, S.exNotes || {}); if (t) n[id] = { t, at: Date.now() }; else delete n[id]; S.exNotes = n; save(); close(); toast(t ? "Note saved." : "Note deleted."); if (after) after(); };
      $("#exnsave", bg).onclick = () => { const t = $("#exn", bg).value.trim(); if (!t && !had) return toast("Type a note first."); put(t); };
      if ($("#exndel", bg)) $("#exndel", bg).onclick = () => put("");
    });
  }

  // ---------- Workouts they build themselves ----------
  const myWorkouts = () => S.myWorkouts || [];
  function finisher(id, mins) {
    const ex = EX[id]; if (!ex) return null;
    return { id, minutes: mins, note: ex.dose.time && /rope|wave|slam/.test(id) ? ex.dose.time : ex.intervals ? `${mins} minutes, in ${ex.intervals}` : `${mins} minutes at a pace where you can still talk.` };
  }
  const customMins = m => Math.max(10, Math.round((5 + m.items.reduce((a, x) => a + x.sets * 2 + 1, 0) + (m.fin ? 10 : 0)) / 5) * 5);
  function startCustom(id) {
    const m = myWorkouts().find(x => x.id === id); if (!m) return false;
    const fits = m.items.filter(x => EX[x.id] && Planner.available(P(), EX[x.id])), out = m.items.filter(x => !fits.includes(x));
    if (!fits.length) { toast("None of these fit your current equipment and health answers. Edit the workout to pick new ones."); return false; }
    if (out.length && !confirm(`${out.map(x => EX[x.id] ? EX[x.id].name : "One exercise").join(", ")} won't fit your current equipment or what you're working around. Start without ${out.length > 1 ? "them" : "it"}?`)) return false;
    if (!activeSafe()) return false;
    const back = comebackOn(), items = fits.map(x => { const d = EX[x.id].dose; return Object.assign({ id: x.id, sets: back ? Math.min(2, x.sets) : x.sets, rest: "60 to 90 seconds" }, d.time ? { time: d.time } : { reps: x.reps || d.reps }); });
    const fin = m.fin && EX[m.fin] && Planner.available(P(), EX[m.fin]) ? finisher(m.fin, 10) : null;
    const w = { label: m.name, warmupMinutes: 5, items, pullup: null, cardio: fin, comeback: back };
    endRest();
    S.active = { id: uid(), date: todayISO(), label: m.name, custom: m.id, mins: customMins({ items, fin }), week: week(), startedAt: Date.now(), warm: [], w, short: 0, prog: Planner.tune(P()).program || "",
      items: items.map(it => ({ id: it.id, sets: Array.from({ length: it.sets }, () => ({ reps: "", lb: "", done: false })) })) };
    save(); return true;
  }
  function openCustom(id) { if (!startCustom(id)) return false; if (location.hash.startsWith("#/workout")) render(); else go("#/workout"); return true; }
  function myWorkoutsModal() {
    const L = myWorkouts();
    modal(`<h2>My workouts</h2><p class="small muted">Build your own from the exercise library. They count toward your week, and your regular plan picks up right where you left it.</p>
      ${L.length ? `<ul class="list">${L.map(m => `<li><div class="row between" style="gap:10px"><div class="grow"><b>${esc(m.name)}</b><div class="tiny muted">${m.items.length} exercise${m.items.length === 1 ? "" : "s"}${m.fin ? " plus a finisher" : ""}, about ${customMins(m)} min</div></div><button class="btn small ghost" data-mwedit="${m.id}" aria-label="Edit ${esc(m.name)}">Edit</button><button class="btn small primary" data-mwgo="${m.id}" aria-label="Start ${esc(m.name)}">Start</button></div></li>`).join("")}</ul>` : ""}
      <button class="btn ${L.length ? "" : "primary "}block" id="mwnew" style="margin-top:12px">${I.plus} Build a workout</button>
      <button class="btn block" id="mwcirc" style="margin-top:8px">${I.bolt} Circuit day, a timed trip around your equipment</button>
      <button class="btn block" id="mwaway" style="margin-top:8px">${I.walk} Somewhere else today? Use what's there</button>`, (bg, close) => {
      $("#mwaway", bg).onclick = () => { close(); awayModal(); };
      $("#mwcirc", bg).onclick = () => { close(); circuitModal(); };
      $$("[data-mwgo]", bg).forEach(b => b.onclick = () => { if (openCustom(b.dataset.mwgo)) close(); });
      $$("[data-mwedit]", bg).forEach(b => b.onclick = () => { close(); buildModal(b.dataset.mwedit); });
      $("#mwnew", bg).onclick = () => { if (L.length >= 20) return toast("That's 20 workouts. Delete one to make room."); close(); buildModal(); };
    });
  }
  const BUILD_GROUPS = [["all", "All"], ["legs", "Legs"], ["hinge", "Hips"], ["push", "Push"], ["pull", "Pull"], ["arms", "Arms"], ["core", "Core"], ["mobility", "Stretch"]];
  const buildGroup = e => ({ squat: "legs", lunge: "legs", calves: "legs", hinge: "hinge", push: "push", shoulders: "push", pull: "pull", pullup: "pull", arms: "arms", core: "core", carry: "core", mobility: "mobility", skill: "mobility" })[e.pattern] || "all";
  const REP_OPTS = ["5", "6 to 8", "8 to 10", "10 to 12", "12 to 15"];
  function buildModal(id) {
    const old = myWorkouts().find(x => x.id === id), d = old ? JSON.parse(JSON.stringify(old)) : { id: uid(), name: "", items: [], fin: "" };
    d.items = d.items.filter(x => EX[x.id]);
    const start = JSON.stringify(d), MAX = 10, fins = EXERCISES.filter(e => e.pattern === "cardio" && Planner.available(P(), e));
    let f = "all", q = "", picking = !d.items.length;
    const bgc = modal(`<div id="bld"></div>`, (bg, close) => {
      const box = $("#bld", bg), keep = () => { const n = $("#bname", box); if (n) d.name = n.value; };
      // A stray tap outside the box shouldn't throw away what they've built.
      bg.addEventListener("click", e => { if ((e.target === bg || e.target.closest(".modal > .row [data-close]"))) { keep(); if (JSON.stringify(d) !== start && !confirm("Leave without saving this workout?")) e.stopImmediatePropagation(); } }, true);
      const list = () => { const m = EXERCISES.filter(e => e.pattern !== "cardio" && Planner.available(P(), e) && (f === "all" || buildGroup(e) === f) && e.name.toLowerCase().includes(q));
        $("#blist", box).innerHTML = m.length ? m.map(e => { const on = d.items.some(x => x.id === e.id); return `<li><button class="bpick${on ? " on" : ""}" data-bp="${e.id}" role="checkbox" aria-checked="${on}"><span class="gbox" aria-hidden="true">${on ? I.check : ""}</span><span class="grow"><b class="small">${esc(e.name)}</b><span class="tiny muted">${esc(pat(e)[0])}, ${LVL[e.lvl].toLowerCase()}</span></span></button></li>`; }).join("") : `<li class="small muted">Nothing matches. Only moves that fit your equipment and health answers show here.</li>`;
        $$("[data-bp]", box).forEach(b => b.onclick = () => { const k = b.dataset.bp, i = d.items.findIndex(x => x.id === k);
          if (i >= 0) d.items.splice(i, 1); else { if (d.items.length >= MAX) return toast(`${MAX} exercises is plenty for one workout.`); d.items.push({ id: k, sets: 3 }); }
          const on = i < 0; b.classList.toggle("on", on); b.setAttribute("aria-checked", on); $(".gbox", b).innerHTML = on ? I.check : ""; $("#bdone", box).textContent = d.items.length ? `Done picking (${d.items.length})` : "Done picking"; });
      };
      const draw = () => {
        if (picking) {
          box.innerHTML = `<h2>Pick your exercises</h2><div class="fsearch lsearch">${I.search}<input type="search" id="bq" placeholder="Search exercises" aria-label="Search exercises" autocomplete="off" value="${esc(q)}"></div>
            <div class="lfilt" id="bf">${BUILD_GROUPS.map(([k, l]) => `<button class="${k === f ? "on" : ""}" data-f="${k}" aria-pressed="${k === f}">${l}</button>`).join("")}</div>
            <ul class="list blist" id="blist"></ul><div class="bfoot"><button class="btn primary block" id="bdone">${d.items.length ? `Done picking (${d.items.length})` : "Done picking"}</button></div>`;
          $("#bq", box).oninput = e => { q = e.target.value.toLowerCase().trim(); list(); };
          $$("#bf [data-f]", box).forEach(b => b.onclick = () => { f = b.dataset.f; $$("#bf [data-f]", box).forEach(x => { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", x === b); }); list(); });
          $("#bdone", box).onclick = () => { if (!d.items.length) return toast("Pick at least one exercise."); picking = false; draw(); $(".modal", bg).scrollTop = 0; };
          return list();
        }
        box.innerHTML = `<h2>${old ? "Edit workout" : "Build a workout"}</h2>
          <label class="field"><span>Name</span><input type="text" id="bname" maxlength="30" placeholder="Garage day" value="${esc(d.name)}"></label>
          <ul class="list">${d.items.map((x, i) => { const e = EX[x.id], n = esc(e.name); return `<li class="bitem"><div class="row between" style="gap:6px"><b class="small grow">${i + 1}. ${n}</b><button class="iconbtn" data-up="${i}" ${i ? "" : "disabled"} aria-label="Move ${n} up"><span class="flip">${I.back}</span></button><button class="iconbtn" data-rm="${i}" aria-label="Remove ${n}">${I.close}</button></div>
            <div class="row between wrap" style="gap:8px"><div class="stepper"><button class="iconbtn" data-sm="${i}" aria-label="Fewer sets">-</button><span>${x.sets} set${x.sets === 1 ? "" : "s"}</span><button class="iconbtn" data-sp="${i}" aria-label="More sets">+</button></div>
            ${e.dose.time ? `<span class="tiny muted">${esc(e.dose.time)}</span>` : `<select data-rp="${i}" aria-label="Reps for ${n}"><option value="">${esc(repsTxt({ reps: e.dose.reps }))}</option>${REP_OPTS.filter(r => r !== e.dose.reps).map(r => `<option value="${r}" ${x.reps === r ? "selected" : ""}>${r} reps</option>`).join("")}</select>`}</div></li>`; }).join("")}</ul>
          <button class="btn small ghost block" id="bmore" style="margin:10px 0">${I.plus} Add or remove exercises</button>
          <label class="field"><span>Cardio finisher</span><select id="bfin"><option value="">None</option>${fins.map(e => `<option value="${e.id}" ${d.fin === e.id ? "selected" : ""}>${esc(e.name)}</option>`).join("")}</select></label>
          <button class="btn primary block" id="bsave">Save workout</button>${old ? `<button class="btn ghost block" id="bdel" style="margin-top:8px">Delete this workout</button>` : ""}`;
        const re = fn => { keep(); fn(); draw(); };
        $$("[data-up]", box).forEach(b => b.onclick = () => re(() => { const i = +b.dataset.up; [d.items[i - 1], d.items[i]] = [d.items[i], d.items[i - 1]]; }));
        $$("[data-rm]", box).forEach(b => b.onclick = () => re(() => { d.items.splice(+b.dataset.rm, 1); if (!d.items.length) picking = true; }));
        $$("[data-sm]", box).forEach(b => b.onclick = () => re(() => { const x = d.items[+b.dataset.sm]; x.sets = Math.max(1, x.sets - 1); }));
        $$("[data-sp]", box).forEach(b => b.onclick = () => re(() => { const x = d.items[+b.dataset.sp]; x.sets = Math.min(6, x.sets + 1); }));
        $$("[data-rp]", box).forEach(s => s.onchange = () => { const x = d.items[+s.dataset.rp]; if (s.value) x.reps = s.value; else delete x.reps; });
        $("#bfin", box).onchange = e => { d.fin = e.target.value; };
        $("#bmore", box).onclick = () => re(() => { picking = true; });
        $("#bsave", box).onclick = () => { keep(); d.name = d.name.trim(); if (!d.name) { $("#bname", box).focus(); return toast("Give it a name first."); }
          d.at = Date.now(); S.myWorkouts = old ? myWorkouts().map(x => x.id === d.id ? d : x) : [...myWorkouts(), d]; save(); bgc(); toast(`${d.name} is saved.`); myWorkoutsModal(); };
        if ($("#bdel", box)) $("#bdel", box).onclick = () => { if (!confirm(`Delete ${old.name}? Workouts you've already logged stay in your history.`)) return; S.myWorkouts = myWorkouts().filter(x => x.id !== d.id); save(); bgc(); toast("Deleted."); };
      };
      draw();
    });
  }
  // Swapping for good inside a workout they built changes that workout, not their regular plan.
  function swapForGood(oldId, newId) {
    const A = S.active, m = A && A.custom && myWorkouts().find(x => x.id === A.custom);
    if (m) { S.myWorkouts = myWorkouts().map(x => x !== m ? x : Object.assign({}, m, { items: m.items.some(y => y.id === newId) ? m.items.filter(y => y.id !== oldId) : m.items.map(y => y.id === oldId ? { id: newId, sets: y.sets } : y) })); return; }
    tuneSet(t => swapTune(t, oldId, newId));
  }
  // The plan slot an exercise is standing in for, if it's there because of a swap.
  const slotOf = (map, id) => Object.keys(map).find(k => map[k] === id);
  function swapTune(t, oldId, newId) {
    const o = slotOf(t.once, oldId), id = o || oldId, key = slotOf(t.swap, id) || id;
    if (o) delete t.once[o];
    t.swap[key] = newId; t.avoid = t.avoid.filter(x => x !== newId);
  }
  // Their equipment doesn't work for this exercise, or they want that piece left out of everything.
  function markGear(t, id, gear, all) { t.noFit[id] = gear; if (all) { t.noGear = [...new Set([...t.noGear, gear])]; t.gearOff = [...new Set([...(t.gearOff || []), gear])]; } }
  // Estimated one rep max, from weight and reps. Only sets of 12 or fewer, since the math gets loose past that.
  const est1 = s => { const lb = Number(s.lb) || 0, r = Number(s.reps) || 0; return lb && r && r <= 12 ? (r === 1 ? lb : lb * (1 + r / 30)) : 0; };

  // Natural progression. Reps come first: stay at a weight until every set reaches the top of the rep range.
  // Only after that happens two workouts in a row, with the workout feeling manageable and no pain, suggest the
  // smallest practical step up. Pain, a rough day, a hard effort, or a comeback week means stay put or go lighter.
  const needsGear = ex => ex.eq.every(o => o.length && !o.every(k => k === "chair"));
  function stepUp(ex, lb) {
    const k = ex.eq.flat();
    // Lifters on barbell squats and deadlifts: 10 pounds at a time. Legs can take bigger jumps than arms.
    if (Planner.lifter(P()) && k.includes("barbell") && ["squat", "hinge", "lunge"].includes(ex.pattern)) return 10;
    if (k.some(x => x === "dumbbells" || x === "kettlebell") && !k.some(x => ["cable", "machines", "legmachine", "barbell", "landmine", "ezbar"].includes(x))) return lb < 15 ? 2.5 : 5;
    if (k.some(x => ["cable", "machines", "legmachine"].includes(x))) return lb < 50 ? 5 : 10;
    return 5;
  }
  // Serious lifting: every 6th week of the plan is an easy week. Weights drop about 10% so joints and tendons catch up.
  const easyWeek = (date = todayISO()) => Planner.lifter(P()) && S.plan && S.plan.startDate && weekOn(date) % 6 === 0;
  // My weights: the dumbbells, kettlebells and plates they actually own, so suggestions land on real weights.
  const DB_SIZES = [...Array.from({ length: 21 }, (_, i) => 2.5 * (i + 1)), 8, 12, ...Array.from({ length: 10 }, (_, i) => 55 + i * 5)].sort((a, b) => a - b);
  const KB_SIZES = [5, 8, 10, 13, 15, 18, 20, 25, 26, 30, 35, 40, 44, 45, 50, 53, 60, 62, 70, 80];
  const PLATE_SIZES = [45, 35, 25, 15, 10, 5, 2.5];
  const myW = () => (S.profile && S.profile.myWeights) || null;
  function barTotals() {
    const W = myW(); if (!W || !(W.plates || []).length) return null;
    const bar = Number(W.bar) || 45, u = W.plates.map(x => Math.round(x / 2.5)), ok = [true], out = [];
    for (let s = 1; s <= 160; s++) ok[s] = u.some(v => v <= s && ok[s - v]);
    ok.forEach((v, s) => { if (v) out.push(bar + s * 5); });
    return out;
  }
  function ownedFor(ex) {
    const W = myW(); if (!W || !ex || (S.active && S.active.away && location.hash.startsWith("#/workout"))) return null; const own = P().equipment || [];
    for (const opt of ex.eq) {
      if (opt.includes("landmine")) continue;
      if (opt.includes("barbell")) { const t = barTotals(); if (t) return { kind: "barbell", list: t }; continue; }
      if (opt.includes("dumbbells") && own.includes("dumbbells") && (W.db || []).length) return { kind: "dumbbell", list: [...W.db].sort((a, b) => a - b) };
      if (opt.includes("kettlebell") && own.includes("kettlebell") && (W.kb || []).length) return { kind: "kettlebell", list: [...W.kb].sort((a, b) => a - b) };
    }
    return null;
  }
  let tipFrom = 0;
  function weightTip(it) {
    tipFrom = 0; const t = weightTipRaw(it); if (!t || !t.lb) return t;
    const o = ownedFor(EX[it.id]); if (!o || !tipFrom) return t;
    const W = tipFrom, L = o.list, eq = (a, b) => Math.abs(a - b) < 1e-9;
    const fmt = n => (Math.round(n * 10) / 10) + " lb", lbs = n => (Math.round(n * 10) / 10) + (n === 1 ? " pound" : " pounds");
    let lb;
    if (t.up) {
      lb = L.find(x => x > W + 1e-9);
      if (!lb) return { lb: W, text: `You hit every rep at ${fmt(W)}, and that's your heaviest ${o.kind}. Add a rep to each set, or take 3 slow seconds on the way down to keep it growing.`, voice: `You hit every rep, and that's your heaviest ${o.kind}. Add a rep to each set, or slow down the lowering.` };
    } else if (eq(t.lb, W) || L.some(x => eq(x, t.lb))) return t;
    else { const dn = L.filter(x => x <= t.lb + 1e-9); lb = dn.length ? dn[dn.length - 1] : L[0]; }
    if (eq(lb, t.lb)) return t;
    const swap = s => String(s).split(fmt(t.lb)).join(fmt(lb)).split(lbs(t.lb)).join(lbs(lb));
    return Object.assign({}, t, { lb, text: swap(t.text) + (t.up ? ` That's the next size up in what you own.` : ""), voice: swap(t.voice) });
  }
  function myWeightsModal() {
    const W0 = myW() || {}, own = P().equipment || [];
    const d = { db: [...(W0.db || [])], kb: [...(W0.kb || [])], plates: [...(W0.plates || [])], bar: Number(W0.bar) || 45 };
    const chips = (k, list) => list.map(n => `<button class="wchip${d[k].includes(n) ? " on" : ""}" data-k="${k}" data-n="${n}" role="checkbox" aria-checked="${d[k].includes(n)}">${n}</button>`).join("");
    const any = ["dumbbells", "kettlebell", "barbell"].some(k => own.includes(k));
    modal(`<h2>My weights</h2><p class="small muted">Tap every size you own. Weight suggestions will only land on these, and plate math will only use your plates.</p>
      ${own.includes("dumbbells") ? `<p class="lbl">Dumbbells, pounds each</p><div class="row wrap" style="gap:6px;margin-bottom:8px"><button class="btn small ghost" data-preset="5">5 to 50 by 5s</button><button class="btn small ghost" data-preset="2.5">Adjustable, 5 to 52.5</button><button class="btn small ghost" data-preset="0">Clear</button></div><div class="wchips" id="mwdb">${chips("db", DB_SIZES)}</div>` : ""}
      ${own.includes("kettlebell") ? `<p class="lbl">Kettlebells, pounds</p><div class="wchips">${chips("kb", KB_SIZES)}</div>` : ""}
      ${own.includes("barbell") ? `<p class="lbl">Barbell</p><div class="seg" id="mwbar">${[45, 35, 15].map(b => `<button data-b="${b}" class="${d.bar === b ? "on" : ""}">${b} lb bar</button>`).join("")}</div><p class="lbl">Plates you have, pounds</p><div class="wchips">${chips("plates", PLATE_SIZES)}</div>` : ""}
      ${any ? "" : `<p class="small">Add dumbbells, kettlebells, or a barbell in Update my info first.</p>`}
      <button class="btn primary block" id="mwsave" style="margin-top:14px">Save</button><button class="btn ghost block" data-close style="margin-top:8px">Cancel</button>`, (bg, close) => {
      const bind = () => $$(".wchip", bg).forEach(b => b.onclick = () => { const k = b.dataset.k, n = Number(b.dataset.n), on = !d[k].includes(n);
        d[k] = on ? [...d[k], n] : d[k].filter(x => x !== n); b.classList.toggle("on", on); b.setAttribute("aria-checked", on); });
      bind();
      $$("[data-preset]", bg).forEach(b => b.onclick = () => { const st = Number(b.dataset.preset);
        d.db = !st ? [] : st === 5 ? Array.from({ length: 10 }, (_, i) => 5 + i * 5) : Array.from({ length: 20 }, (_, i) => 5 + i * 2.5);
        $("#mwdb", bg).innerHTML = chips("db", DB_SIZES); bind(); });
      $$("#mwbar [data-b]", bg).forEach(b => b.onclick = () => { d.bar = Number(b.dataset.b); $$("#mwbar [data-b]", bg).forEach(x => x.classList.toggle("on", x === b)); });
      $("#mwsave", bg).onclick = () => { ["db", "kb", "plates"].forEach(k => d[k].sort((a, b) => a - b)); S.profile.myWeights = d; save(); close(); toast("Saved. Suggestions will use the weights you own."); render(); };
    });
  }
  function weightTipRaw(it) {
    const ex = EX[it.id];
    if (it.time || it.pull || !it.reps || !needsGear(ex) || ex.pattern === "pullup") return null;
    const nums = String(it.reps).match(/\d+/g); if (!nums) return null;
    const low = Number(nums[0]), top = Number(nums[1] || nums[0]);
    const hist = [];
    for (let i = S.sessions.length - 1; i >= 0 && hist.length < 2; i--) {
      const ss = S.sessions[i], x = (ss.items || []).find(y => y.id === it.id);
      if (!x || (ss.date !== todayISO() && easyWeek(ss.date) && !easyWeek())) continue;
      const lb = Math.max(0, ...x.sets.map(z => Number(z.lb) || 0));
      if (!lb) { if (!hist.length) return null; break; }
      const straight = x.sets.filter(z => !z.drop);
      hist.push({ ss, lb, feel: x.feel, reps: (straight.length ? straight : x.sets).map(z => Number(z.reps) || low) });
    }
    if (!hist.length) return null;
    const last = hist[0], W = last.lb, fmt = n => (Math.round(n * 10) / 10) + " lb"; tipFrom = W;
    const seen = `Last time: ${fmt(W)}, ${last.reps.join(", ")} reps.`;
    // What they said about this one lift counts more than how the whole workout felt.
    const easyDay = h => !h.ss.pain && (h.feel ? h.feel !== "hard" : h.ss.feel !== "Rough" && !(h.ss.effort >= 8));
    const allTop = h => h.reps.length >= 2 && h.reps.every(r => r >= top);
    const lbs = n => (Math.round(n * 10) / 10) + (n === 1 ? " pound" : " pounds"), heard = `Last time you did ${lbs(W)}.`;
    // Strength fades faster than people expect, and joints lose it too. After time off, start lighter and build back.
    const off = daysAgo(last.ss.date);
    if (off > 21) { const st = stepUp(ex, W), down = Math.max(Math.min(st, W), Math.floor(W * (off > 56 ? 0.5 : 0.8) / st) * st), wks = Math.round(off / 7);
      return { lb: down, text: `Last time: ${fmt(W)}, about ${wks} weeks ago. Start back around ${fmt(down)} today and see how it feels. It comes back quicker than it did the first time.`, voice: `It's been about ${wks} weeks, so start back around ${lbs(down)} today.` }; }
    if (easyWeek()) { const st = stepUp(ex, W), down = Math.max(st, Math.round(W * 0.9 / st) * st); return { lb: down, text: `${seen} It's your easy week. Every 6th week, drop to about ${fmt(down)} and keep your reps crisp. Your joints and tendons catch up, and you'll come back stronger next week.`, voice: `${heard} It's your easy week, so drop to about ${lbs(down)} today.` }; }
    if (comebackOn()) return { lb: W, text: `${seen} It's your comeback week, so stay at ${fmt(W)} or a little lighter.`, voice: `${heard} It's your comeback week, so stay there or go a little lighter.` };
    if (last.ss.pain) return { lb: W, text: `${seen} You noted pain last time. Stay at ${fmt(W)} or go lighter, and stop if it hurts.`, voice: `${heard} You noted pain last time, so stay there or go lighter, and stop if it hurts.` };
    if (last.feel === "hard") {
      const st = stepUp(ex, W), down = Math.max(st, W - st);
      if (last.reps.some(x => x < low) && down < W) return { lb: down, text: `${seen} You said it was too hard, so go down to ${fmt(down)} and own every rep. You'll be back.`, voice: `${heard} You said it was too hard, so go down to ${lbs(down)} today.` };
      return { lb: W, text: `${seen} You said it was too hard, so stay at ${fmt(W)} until it feels better.`, voice: `${heard} You said it was too hard, so stay there today.` };
    }
    if (!easyDay(last)) return { lb: W, text: `${seen} That workout felt hard, so stay at ${fmt(W)} today.`, voice: `${heard} That one felt hard, so stay at ${lbs(W)} today.` };
    // Stuck: two workouts in a row at this weight came up short of the bottom of the range. Back off a little and build again.
    const short = h => h.reps.length >= 2 && h.reps.some(r => r < low);
    if (short(last) && hist[1] && hist[1].lb === W && short(hist[1]) && !hist[1].ss.pain) {
      const st = stepUp(ex, W), down = Math.max(st, Math.round(W * 0.9 / st) * st);
      if (down < W) return { lb: down, text: `${seen} You've come up short of ${low} reps at ${fmt(W)} two workouts in a row. That happens to everybody who lifts. Drop to ${fmt(down)} today, build your reps back up, and you'll pass it.`, voice: `${heard} You've been stuck there two workouts in a row, so drop to ${lbs(down)} today and build back up. That's how you get past it.` };
    }
    if (!allTop(last)) return { lb: W, text: `${seen} Stay at ${fmt(W)} and work toward ${top} reps on every set. Adding reps comes before adding weight.`, voice: `${heard} Stay there today and work toward ${top} reps on every set.` };
    const fast = Planner.lifter(P());
    if (fast) { const up = W + stepUp(ex, W); return { lb: up, up: true, text: `${seen} You hit every rep, so go to ${fmt(up)} today. If your form slips, go back to ${fmt(W)}.`, voice: `${heard} You hit every rep, so go to ${lbs(up)} today.` }; }
    if (last.feel === "easy" && !Planner.cautious(P())) { const up = W + stepUp(ex, W); return { lb: up, up: true, text: `${seen} You hit every rep and said it was easy, so go to ${fmt(up)} today. If your form slips, go back to ${fmt(W)}.`, voice: `${heard} You said it was easy, so go to ${lbs(up)} today.` }; }
    if (!(hist[1] && hist[1].lb === W && allTop(hist[1]) && easyDay(hist[1]))) return { lb: W, text: `${seen} Nice work. Stay at ${fmt(W)} and hit every rep once more. Do that, and you'll be ready to go up next time.`, voice: `${heard} Nice work. Stay there and hit every rep one more time, and you'll be ready to go up.` };
    const up = W + stepUp(ex, W);
    return { lb: up, up: true, text: `${seen} You've hit every rep two workouts in a row, so try ${fmt(up)} today.${top > low ? ` It's fine if you only get ${low} reps at first.` : ""} If your form slips, go back to ${fmt(W)}.`, voice: `${heard} You've hit every rep two workouts in a row, so try ${lbs(up)} today.` };
  }
  // Moves without weight: once every set hits the top of the range two workouts in a row (one for lifters), offer the
  // next harder version that fits their equipment and health answers. Pain, a rough or very hard day, or a comeback week means no nudge.
  function repHist(id, n) {
    const out = [];
    for (let i = S.sessions.length - 1; i >= 0 && out.length < n; i--) {
      const ss = S.sessions[i], x = (ss.items || []).find(y => y.id === id);
      if (x) out.push({ ss, feel: x.feel, help: x.help, reps: x.sets.map(z => Number(z.reps) || 0), lb: Math.max(0, ...x.sets.map(z => Number(z.lb) || 0)) });
    }
    return out;
  }
  // Moves where a band takes some of the weight. Getting stronger here means using less help, not adding weight.
  const BANDED = ["band_pullup", "rack_pullup", "rack_chinup", "rack_pushup", "assisted_dip"], HELPS = [[3, "Most"], [2, "Medium"], [1, "Least"]];
  const helpName = n => (HELPS.find(x => x[0] === Number(n)) || [0, ""])[1];
  const lastHelp = id => { const h = BANDED.includes(id) && repHist(id, 8).find(x => x.help); return h ? h.help : 0; };
  function helpTip(it) {
    if (!BANDED.includes(it.id) || it.time) return null;
    const h = repHist(it.id, 2), a = h[0]; if (!a || !a.help) return null;
    const nums = String(it.reps).match(/\d+/g) || ["5"], top = Number(nums[1] || nums[0]), rack = it.id.startsWith("rack_") || (P().equipment || []).includes("rackbands");
    const last = `Last time: ${helpName(a.help).toLowerCase()} help, ${a.reps.join(", ")} reps.`;
    if (daysAgo(a.ss.date) > 21) return { text: `${last} That was a few weeks ago, so use more help today and build back.`, voice: "It's been a few weeks, so use more band help today." };
    const calm = x => !x.ss.pain && (x.feel ? x.feel !== "hard" : calmDay(x.ss));
    if (a.ss.pain || a.feel === "hard") return a.help < 3 ? { text: `${last} That was a tough one, so use a little more help today.`, voice: "Last time was a tough one, so use a little more band help today." } : { text: `${last} That was a tough one, so do fewer reps today and keep them clean.`, voice: "Last time was a tough one, so do fewer reps today and keep them clean." };
    const ready = h.length === 2 && h[1].help === a.help && h.every(x => x.reps.length > 1 && x.reps.every(r => r >= top) && calm(x)) && !comebackOn() && !easyWeek();
    if (!ready) return { text: `${last} Once you get ${top} reps on every set two workouts in a row, you'll use less help.`, voice: last };
    if (a.help > 1) { const less = rack ? "a lighter band, or strap it a little lower on the rack" : "a thinner band"; return { up: true, text: `You got ${top} reps on every set two workouts in a row. Take away some help today: ${less}. Fewer reps at first is fine.`, voice: `You've earned less help today. Use ${less}.` }; }
    const free = { assisted_dip: "a regular dip", rack_pushup: "a regular push up" }[it.id] || "one with no band at all";
    return { up: true, text: `You got every rep twice in a row with the least help. Try ${free} first, while you're fresh. Then finish your sets with the band.`, voice: `You're ready to try ${free} first, while you're fresh.` };
  }
  const helpRow = (rec, idx) => { if (!BANDED.includes(rec.id)) return ""; const v = rec.help || lastHelp(rec.id);
    return `<div class="feelrow"><b class="small">How much help from the band?</b><div class="feelbtns" role="group" aria-label="How much help from the band?">${HELPS.map(([n, l]) => `<button class="${v === n ? "on" : ""}" data-bandhelp="${n}" aria-pressed="${v === n}">${l}</button>`).join("")}</div></div>`; };
  const calmDay = ss => !ss.pain && ss.feel !== "Rough" && !(ss.effort >= 8);
  // Timed holds grow 5 seconds once the last two workouts both held the goal on every set.
  function holdGoal(id, base) {
    if (comebackOn()) return base;
    const h = repHist(id, 2);
    if (h.length < 2 || daysAgo(h[0].ss.date) > 21 || h.some(x => x.reps.length < 2 || !calmDay(x.ss))) return base;
    const earned = Math.min(...h.map(x => Math.min(...x.reps)));
    if (earned < base) return base;
    return Math.max(base, Math.min(Math.max(base * 3, 60), 120, Math.floor(earned / 5) * 5 + 5));
  }
  function nextStep(it) {
    const ex = EX[it.id], p = P();
    if (!ex || (S.active && S.active.away) || it.pull || ex.pattern === "pullup" || comebackOn() || easyWeek()) return null;
    const hp = holdPlan(it);
    if (hp) return hp.secs > hp.base ? { text: `Your last two workouts held ${hp.secs - 5} seconds or more on every set, so today's goal is ${hp.secs} seconds${hp.sides > 1 ? " each side" : ""}.`, voice: `Your holds are getting longer, so today's goal is ${hp.secs} seconds.` } : null;
    if (it.time || !it.reps || weightTip(it) || Planner.program(p)) return null;
    const nums = String(it.reps).match(/\d+/g); if (!nums) return null;
    const calm = x => x.feel ? !x.ss.pain && x.feel !== "hard" : calmDay(x.ss);
    const top = Number(nums[1] || nums[0]), h1 = repHist(it.id, 1)[0], need = Planner.lifter(p) || (h1 && h1.feel === "easy" && !Planner.cautious(p)) ? 1 : 2;
    const h = repHist(it.id, need);
    if (h.length < need || daysAgo(h[0].ss.date) > 21 || h.some(x => x.lb > 0 || x.reps.length < 2 || !x.reps.every(r => r >= top) || !calm(x))) return null;
    const no = (S.settings.stepNo || {})[it.id]; if (no != null && strengthCount() - no < 3) return null;
    const four = Planner.lifter(p) || (Planner.drive(p) === "all" && p.experience === "regular");
    const cap = Math.min(four ? 4 : 3, Planner.maxLevel(p, Planner.phaseFor(week())) + (Planner.cautious(p) ? 0 : 1));
    const alts = Planner.alternatives(p, it.id).filter(e => e.lvl > ex.lvl && e.lvl <= cap && (e.id === ex.harder || Planner.likeness(it.id, e.id) === 0));
    const nx = alts.find(e => e.id === ex.harder) || alts.find(e => e.pattern === ex.pattern) || alts[0];
    const when = need === 1 ? "last time" : "two workouts in a row";
    if (!nx) return { text: `You hit all ${top} reps on every set ${when}. To make it tougher without changing moves, take 3 slow seconds on the way down.`, voice: `You hit every rep ${when}. Take 3 slow seconds on the way down to make it tougher.` };
    return { id: nx.id, text: `You hit all ${top} reps on every set ${when}. You're ready for ${nx.name}.`, voice: `You hit every rep ${when}, so you're ready for ${nx.name}. Tap try it if you'd like to move up.` };
  }
  // Plate math for a standard 45 pound bar.
  const PLATES = [45, 35, 25, 10, 5, 2.5];
  const plateList = () => { const W = S.profile && S.profile.myWeights; return W && (W.plates || []).length ? [...W.plates].sort((a, b) => b - a) : PLATES; };
  // Fewest plates per side, using only the plates they own when they've told us.
  function platesFor(total, bar = 45) {
    const side = (total - bar) / 2; if (side < -1e-9) return null;
    const pl = plateList(), u = Math.round(side / 1.25); if (Math.abs(u * 1.25 - side) > 0.01) return null;
    const units = pl.map(x => Math.round(x / 1.25)), best = [[]];
    for (let s = 1; s <= u; s++) { let b = null; units.forEach((v, k) => { if (v <= s && best[s - v] && (!b || best[s - v].length + 1 < b.length)) b = best[s - v].concat(pl[k]); }); best[s] = b; }
    return best[u] ? best[u].sort((a, b) => b - a) : null;
  }
  const plateTxt = (total, bar = 45) => { const pl = platesFor(total, bar); return pl === null ? "" : pl.length ? pl.join(" + ") + " on each side" : "just the bar"; };
  const usesBar = ex => ex.eq.flat().includes("barbell");
  // Warm-up sets before a heavy lift: work up to the working weight instead of starting cold.
  function warmups(it) {
    const ex = EX[it.id];
    if (!ex || it.time || !it.reps || comebackOn()) return null;
    const bar = usesBar(ex), target = goWeight(it);
    if (bar && !target) return { bar, target: 0, steps: [] };
    if (!target || (bar ? target < 95 : !(it.heavy && target >= 30))) return null;
    const r = bar ? 5 : 5, round = n => Math.round(n / r) * r;
    const plan = bar ? [[45, 8], [round(target * 0.5), 5], [round(target * 0.7), 3], ...(target >= 185 ? [[round(target * 0.85), 1]] : [])] : [[round(target * 0.5), 8], [round(target * 0.75), 4]];
    const steps = []; plan.forEach(([lb, reps]) => { if (lb >= (bar ? 45 : 5) && lb < target && !steps.some(x => x[0] >= lb)) steps.push([lb, reps]); });
    return { bar, target, steps };
  }
  function warmBlock(it) {
    const w = warmups(it); if (!w) return "";
    const lb = n => `${Math.round(n * 10) / 10} lb`;
    const row = ([n, reps]) => `<li><b>${n === 45 && w.bar ? "Empty bar" : lb(n)}</b> for ${reps}${w.bar && n > 45 ? `<span class="muted">, ${plateTxt(n)}</span>` : ""}</li>`;
    return `<div class="warmups"><div class="row between"><span class="lbl" style="margin:0">Warm-up sets</span>${w.bar ? `<button class="linkbtn small" data-plates="${w.target || ""}">Plate math</button>` : ""}</div>
      ${w.steps.length ? `<ul>${w.steps.map(row).join("")}<li class="work"><b>Then ${lb(w.target)}</b> for your working sets${w.bar ? `<span class="muted">, ${plateTxt(w.target) || "use the closest plates you have"}</span>` : ""}</li></ul>` : `<p class="small muted" style="margin:4px 0 0">Do 8 to 10 reps with the empty bar, then a couple of lighter sets before your working weight. Don't log warm-up sets.</p>`}</div>`;
  }
  function plateModal(start) {
    modal(`<h2>Plate math</h2><p class="small muted">Type the total weight and see what goes on each side.</p>
      <label class="field"><span>Total weight (lb)</span><input type="number" id="pmw" inputmode="decimal" min="0" max="1000" step="2.5" value="${start || ""}" placeholder="135"></label>
      <p class="lbl">Bar</p><div class="seg" id="pmbar"><button data-b="45" class="on">Standard 45 lb</button><button data-b="35">35 lb</button><button data-b="25">EZ bar 25 lb</button></div>
      <div class="pmout" id="pmout" aria-live="polite"></div>
      <p class="tiny muted" style="margin:10px 0 0">${myW() && (myW().plates || []).length ? `Using your plates: ${plateList().join(", ")} lb.` : "Assumes plates of 45, 35, 25, 10, 5, and 2.5 lb."} Always use collars. <button class="linkbtn small" id="pmmine">Set my weights</button></p>
      <button class="btn block" data-close style="margin-top:12px">Done</button>`, bg => {
      let bar = 45;
      const show = () => {
        const t = Number($("#pmw", bg).value), out = $("#pmout", bg);
        if (!t) { out.innerHTML = ""; return; }
        if (t < bar) { out.innerHTML = `<p class="small">That's lighter than the bar by itself.</p>`; return; }
        const pl = platesFor(t, bar);
        out.innerHTML = pl === null ? `<p class="small">That weight can't be made exactly with these plates. Try ${Math.floor((t - bar) / 5) * 5 + bar} or ${Math.ceil((t - bar) / 5) * 5 + bar} lb.</p>`
          : pl.length ? `<div class="pmside">${pl.map(x => `<span class="pl p${String(x).replace(".", "_")}">${x}</span>`).join("")}</div><p class="small" style="margin:8px 0 0"><b>On each side:</b> ${pl.join(" + ")}</p>` : `<p class="small">Just the bar.</p>`;
      };
      $("#pmw", bg).oninput = show;
      if ($("#pmmine", bg)) $("#pmmine", bg).onclick = () => { $$(".modal-bg").forEach(x => x.remove()); myWeightsModal(); };
      $$("#pmbar [data-b]", bg).forEach(b => b.onclick = () => { bar = Number(b.dataset.b); $$("#pmbar [data-b]", bg).forEach(x => x.classList.toggle("on", x === b)); show(); });
      show(); setTimeout(() => $("#pmw", bg).focus(), 50);
    });
  }
  // One exercise's history, newest first. Opens from the History button so it never adds to the page.
  function exHistory(id) {
    return S.sessions.filter(ss => (ss.items || []).some(x => x.id === id && (x.sets || []).length)).sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : 0)
      .map(ss => { const x = ss.items.find(y => y.id === id); return { date: ss.date, sets: x.sets, help: x.help, lb: Math.max(0, ...x.sets.map(z => Number(z.lb) || 0)), reps: x.sets.map(z => Number(z.reps) || 0) }; });
  }
  function historyModal(id, est) {
    const ex = EX[id], h0 = exHistory(id), timed = !!(ex.dose && ex.dose.time);
    const maxed = timed || ex.pattern === "pullup" ? [] : h0.map(x => Object.assign({}, x, { est: Math.round(Math.max(0, ...x.sets.map(est1))) })).filter(x => x.est);
    if (est && maxed.length) return maxModal(id, maxed);
    const h = h0, heavy = h.some(x => x.lb > 0);
    const val = x => heavy ? x.lb : Math.max(...x.reps), unit = heavy ? "lb" : timed ? "seconds" : "reps";
    const best = h.length ? h.reduce((m, x) => val(x) > val(m) ? x : m, h[0]) : null, first = h[h.length - 1];
    const line = x => (x.help ? helpName(x.help) + " help: " : "") + x.sets.map(z => (heavy && Number(z.lb) ? `${Number(z.lb)} lb x ` : "") + `${Number(z.reps) || 0}${timed ? " sec" : ""}`).join(", ");
    let chart = "";
    const pts = h.slice(0, 12).reverse();
    if (pts.length >= 2) {
      const W = 300, H = 90, vs = pts.map(val), lo = Math.min(...vs), hi = Math.max(...vs), span = hi - lo || 1;
      const xy = pts.map((x, i) => [12 + i * (W - 24) / (pts.length - 1), H - 14 - (val(x) - lo) / span * (H - 30)]);
      chart = `<svg class="hchart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(unit)} over your last ${pts.length} workouts"><polyline points="${xy.map(q => q.map(n => n.toFixed(1)).join(",")).join(" ")}" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>${xy.map(q => `<circle cx="${q[0].toFixed(1)}" cy="${q[1].toFixed(1)}" r="4" fill="var(--accent)" stroke="var(--card)" stroke-width="2"/>`).join("")}<text x="12" y="${H - 1}" class="hlab">${esc(fmtDate(pts[0].date))}</text><text x="${W - 12}" y="${H - 1}" text-anchor="end" class="hlab">${esc(fmtDate(pts[pts.length - 1].date))}</text></svg>`;
    }
    modal(`${chip(ex)}<h2 style="margin-top:8px">${esc(ex.name)}</h2><p class="small muted" style="margin-top:-4px">Your history</p>
      ${maxed.length ? histSeg(false) : ""}
      ${h.length ? `<div class="stiles">${[[h.length, h.length === 1 ? "time done" : "times done"], [`${val(best)}`, `best, ${unit}`], [first && val(first) !== val(h[0]) ? `${val(h[0]) > val(first) ? "+" : ""}${Math.round((val(h[0]) - val(first)) * 10) / 10}` : "0", `since your first time`]].map(([b, l]) => `<div class="stile"><b>${esc(String(b))}</b><span>${esc(l)}</span></div>`).join("")}</div>
        ${chart}
        <ul class="list hlist">${h.slice(0, 10).map(x => `<li class="row between"><span class="small"><b>${esc(fmtDate(x.date))}</b></span><span class="small muted" style="text-align:right">${esc(line(x))}</span></li>`).join("")}</ul>
        ${h.length > 10 ? `<p class="tiny muted">Showing your last 10 of ${h.length}.</p>` : ""}`
      : `<p class="small">Nothing logged for this one yet. Once you check off a set, it shows up here.</p>`}
      <button class="btn block" data-close style="margin-top:12px">Close</button>`, bg => bindHistSeg(bg, id));
  }
  const histSeg = est => `<div class="seg" style="margin-bottom:12px"><button data-hs="0" class="${est ? "" : "on"}" aria-pressed="${!est}">Weight lifted</button><button data-hs="1" class="${est ? "on" : ""}" aria-pressed="${est}">Estimated max</button></div>`;
  const bindHistSeg = (bg, id) => $$("[data-hs]", bg).forEach(b => b.onclick = () => { if (b.classList.contains("on")) return; $("[data-close]", bg).click(); historyModal(id, b.dataset.hs === "1"); });
  // Strength over time for one lift. Adding a rep at the same weight moves this line, so progress shows between weight jumps.
  function maxModal(id, m) {
    const ex = EX[id], pts = m.slice(0, 20).reverse(), now = m[0].est, first = m[m.length - 1].est, best = Math.max(...m.map(x => x.est)), up = now - first;
    const each = ex.eq.flat().includes("dumbbells") && !ex.eq.flat().includes("barbell");
    let chart = `<p class="small muted">Log this lift one more time and your line starts here.</p>`;
    if (pts.length >= 2) {
      const W = 320, H = 170, L = 38, T = 14, B = 26, vs = pts.map(x => x.est), step = [5, 10, 20, 25, 50, 100, 200].find(s => (Math.max(...vs) - Math.min(...vs)) / s <= 3) || 200;
      const lo = Math.max(0, Math.floor(Math.min(...vs) / step) * step), hi = Math.max(lo + step, Math.ceil(Math.max(...vs) / step) * step);
      const t0 = new Date(pts[0].date).getTime(), t1 = new Date(pts[pts.length - 1].date).getTime();
      const X = (x, i) => L + 6 + (t1 > t0 ? (new Date(x.date).getTime() - t0) / (t1 - t0) : i / (pts.length - 1)) * (W - L - 20), Y = v => T + (hi - v) / (hi - lo) * (H - T - B);
      const xy = pts.map((x, i) => [X(x, i), Y(x.est)]), ticks = []; for (let v = lo; v <= hi; v += step) ticks.push(v);
      chart = `<svg class="hchart maxchart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Estimated one rep max, from ${first} to ${now} pounds">
        ${ticks.map(v => `<line x1="${L}" x2="${W - 8}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" class="mgrid"/><text x="${L - 6}" y="${(Y(v) + 4).toFixed(1)}" text-anchor="end" class="hlab">${v}</text>`).join("")}
        <polyline points="${xy.map(a => a.map(n => n.toFixed(1)).join(",")).join(" ")}" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
        ${xy.map((a, i) => `<circle cx="${a[0].toFixed(1)}" cy="${a[1].toFixed(1)}" r="4" fill="var(--accent)" stroke="var(--bg2)" stroke-width="2"/><circle cx="${a[0].toFixed(1)}" cy="${a[1].toFixed(1)}" r="14" fill="transparent" data-mp="${i}"/>`).join("")}
        <text x="${L}" y="${H - 4}" class="hlab">${esc(fmtDate(pts[0].date))}</text><text x="${W - 8}" y="${H - 4}" text-anchor="end" class="hlab">${esc(fmtDate(pts[pts.length - 1].date))}</text></svg>
        <p class="tiny muted" id="mpt" aria-live="polite" style="text-align:center;margin:4px 0 0">Tap a dot to see that day.</p>`;
    }
    const top = x => x.sets.reduce((a, z) => est1(z) > est1(a) ? z : a, x.sets[0]);
    modal(`${chip(ex)}<h2 style="margin-top:8px">${esc(ex.name)}</h2><p class="small muted" style="margin-top:-4px">Estimated one rep max${each ? ", per dumbbell" : ""}</p>${histSeg(true)}
      <div class="stiles">${[[now + " lb", "now"], [best + " lb", "best"], [(up > 0 ? "+" : "") + up + " lb", "since you started"]].map(([b, l]) => `<div class="stile"><b>${b}</b><span>${l}</span></div>`).join("")}</div>
      ${chart}
      <p class="tiny muted" style="margin:12px 0 0">This is math from the weight and reps you logged, using sets of 12 or fewer. It's a way to watch your strength grow, not a weight to go try.</p>
      <button class="btn block" data-close style="margin-top:12px">Close</button>`, bg => {
      bindHistSeg(bg, id);
      $$("[data-mp]", bg).forEach(c => c.onclick = () => { const x = pts[+c.dataset.mp], z = top(x); $("#mpt", bg).textContent = `${fmtDate(x.date)}: about ${x.est} lb, from ${Number(z.lb)} lb for ${z.reps}.`; });
    });
  }
  // Strength history: the heaviest weight logged for each exercise in each workout, oldest first.
  const topLb = it => Math.max(0, ...(it.sets || []).map(z => Number(z.lb) || 0));
  function liftLog(skip) {
    const out = {};
    S.sessions.filter(ss => ss.type === "strength" && ss.id !== skip).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0).forEach(ss => (ss.items || []).forEach(it => {
      const lb = topLb(it); if (!lb || !EX[it.id]) return;
      const e = out[it.id] || (out[it.id] = { id: it.id, first: lb, firstDate: ss.date, best: lb, bestDate: ss.date, times: 0, pbs: 0 });
      e.times++; if (lb > e.best) { e.best = lb; e.bestDate = ss.date; e.pbs++; }
    }));
    return out;
  }
  // A new heaviest weight on a lift, celebrated the moment the set is checked off. Once per lift per workout.
  function prCheck(rec, s) {
    const lb = Number(s.lb) || 0, A = S.active; if (!lb || !A) return;
    A.prs = A.prs || {}; if (A.prs[rec.id]) return;
    const e = liftLog(A.id)[rec.id]; if (!e || lb <= e.best) return;
    A.prs[rec.id] = lb; save();
    confetti(); buzz([60, 40, 60, 40, 160]);
    toast(`New record! ${lb} lb on ${EX[rec.id].name}. Your old best was ${e.best} lb.`);
    setTimeout(() => say(`New record! ${lb} pounds. Your old best was ${e.best}.`), 1800);
  }
  function newBests(rec) {
    const before = liftLog(rec.id);
    return (rec.items || []).map(it => ({ id: it.id, lb: topLb(it), prev: before[it.id] && before[it.id].best })).filter(b => b.prev && b.lb > b.prev);
  }
  function recordBests(rec) {
    const bests = newBests(rec); if (!bests.length) return bests;
    S.wins = (S.wins || []).filter(w => !(w.key === "pb" && w.date === rec.date && bests.some(b => b.id === w.ex)));
    bests.forEach(b => S.wins.push({ id: uid(), date: rec.date, key: "pb", ex: b.id, text: `New best: ${EX[b.id].name} at ${b.lb} lb, up from ${b.prev} lb` }));
    save(); return bests;
  }
  // Month by month: what someone did, in numbers they can be proud of and share.
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const ymOf = iso => iso.slice(0, 7), monthName = ym => MONTHS[Number(ym.slice(5, 7)) - 1];
  const prevYm = ym => { const d = new Date(ym + "-15T12:00:00"); d.setMonth(d.getMonth() - 1); return isoOf(d).slice(0, 7); };
  function weightOn(iso) { const w = [...S.weights].filter(x => x.date <= iso).sort((a, b) => a.date < b.date ? -1 : 1).pop(); return w ? w.lb : null; }
  function monthStats(ym) {
    const inM = x => x && x.date && ymOf(x.date) === ym;
    const ss = S.sessions.filter(inM), acts = S.activities.filter(inM);
    const workouts = ss.filter(x => x.type === "strength").length, moves = acts.length;
    const minutes = ss.reduce((a, x) => a + (x.minutes || 0), 0) + acts.reduce((a, x) => a + (Number(x.minutes) || 0), 0);
    const days = new Set([...ss, ...acts].map(x => x.date)).size;
    const before = weightOn(plusDays(ym + "-01", -1)) || (S.plan && ymOf(S.plan.startDate) === ym ? Number(P().startLb) || null : null) || ([...S.weights].filter(inM).sort((a, b) => a.date < b.date ? -1 : 1)[0] || {}).lb || null;
    const after = [...S.weights].filter(inM).sort((a, b) => a.date < b.date ? -1 : 1).pop();
    const lost = before && after ? Math.round((before - after.lb) * 10) / 10 : 0;
    const ws = winsList().filter(inM), pbs = ws.filter(w => w.key === "pb").length;
    return { ym, workouts, moves, minutes, days, lost, pbs, wins: ws.length - pbs, any: workouts + moves > 0 };
  }
  function recapLines(m) {
    const parts = [];
    if (m.moves) parts.push(m.moves > 1 ? `${m.moves} walks and cardio sessions` : "1 walk or cardio session");
    if (m.minutes) parts.push(`${m.minutes.toLocaleString()} active minutes`);
    if (m.lost > 0) parts.push(`${m.lost} pounds down`);
    if (m.pbs) parts.push(`${m.pbs} personal best${m.pbs > 1 ? "s" : ""}`);
    if (m.wins) parts.push(`${m.wins} win${m.wins > 1 ? "s" : ""} beyond the scale`);
    return parts;
  }
  function recapPicture(m) {
    const name = monthName(m.ym), rest = recapLines(m).filter(x => !(m.workouts && /walk/.test(x)));
    const card = m.workouts ? { big: String(m.workouts), title: `workout${m.workouts > 1 ? "s" : ""} in ${name}` } : { big: `${m.minutes} min`, title: `active in ${name}` };
    shareCard({ ...card, sub: rest.length ? rest.slice(0, 3).join(". ") + "." : "Showing up, one day at a time." });
  }
  function recapCard() {
    const t = todayISO(); if (Number(t.slice(8)) > 7) return "";
    const ym = prevYm(ymOf(t)); if (S.settings.recapSeen === ym) return "";
    const m = monthStats(ym); if (!m.any) return "";
    const lines = recapLines(m);
    return `<div class="card glow"><span class="pill green">Your ${monthName(ym)}</span>
      <h2 style="margin-top:10px">${m.workouts ? `${m.workouts} workout${m.workouts > 1 ? "s" : ""}` : `${m.minutes} active minutes`} in ${monthName(ym)}</h2>
      ${lines.length ? `<ul class="mini">${lines.filter(x => m.workouts || !/active minutes/.test(x)).map(x => `<li><span class="grow">${esc(x[0].toUpperCase() + x.slice(1))}</span></li>`).join("")}</ul>` : ""}
      <p class="small muted">${m.days} active day${m.days > 1 ? "s" : ""} in all. That's what showing up looks like.</p>
      <div class="row" style="gap:8px"><button class="btn primary grow" data-recap="${ym}">${I.up} Share it</button><button class="btn ghost grow" id="recapok">Got it</button></div></div>`;
  }
  // ---------- Your year: a tap-through story of the year ----------
  const yearOf = () => { const d = new Date(); return d.getMonth() === 0 ? d.getFullYear() - 1 : d.getFullYear(); };
  function yearData(Y) {
    const inY = x => x && x.date && x.date.slice(0, 4) === String(Y);
    const ss = S.sessions.filter(inY), acts = S.activities.filter(inY), str = ss.filter(x => x.type === "strength");
    const minutes = ss.reduce((a, x) => a + (x.minutes || 0), 0) + acts.reduce((a, x) => a + (Number(x.minutes) || 0), 0);
    const dates = [...new Set([...ss, ...acts].map(x => x.date))].sort();
    const wk = d => { const t = new Date(d + "T12:00:00"); t.setDate(t.getDate() - ((t.getDay() + 6) % 7)); return isoOf(t); };
    const weeks = [...new Set(dates.map(wk))].sort(); let best = 0, run = 0, prev = null;
    weeks.forEach(w => { run = prev && (new Date(w + "T12:00:00") - new Date(prev + "T12:00:00")) / 864e5 <= 7.5 ? run + 1 : 1; best = Math.max(best, run); prev = w; });
    const wy = [...S.weights].filter(inY).sort((a, b) => a.date < b.date ? -1 : 1), earlier = [...S.weights].filter(x => x.date < Y + "-01-01").sort((a, b) => a.date < b.date ? -1 : 1).pop();
    const fromStart = !earlier && !!S.plan && String(S.plan.startDate || "").slice(0, 4) === String(Y) && Number(P().startLb) > 0;
    const from = earlier ? earlier.lb : fromStart ? Number(P().startLb) : wy.length ? wy[0].lb : 0;
    const lost = from && wy.length ? Math.round((from - wy[wy.length - 1].lb) * 10) / 10 : 0;
    const cnt = {}; str.forEach(x => (x.items || []).forEach(it => { if (EX[it.id]) cnt[it.id] = (cnt[it.id] || 0) + 1; }));
    const fav = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0];
    const lifts = {}; str.slice().sort((a, b) => a.date < b.date ? -1 : 1).forEach(x => (x.items || []).forEach(it => { const lb = topLb(it); if (!lb || !EX[it.id]) return; const e = lifts[it.id] || (lifts[it.id] = { first: lb, best: lb }); e.best = Math.max(e.best, lb); }));
    const gain = Object.entries(lifts).map(([id, e]) => ({ id, ...e, up: e.best - e.first })).filter(e => e.up > 0).sort((a, b) => b.up - a.up)[0];
    let bm = null; for (let m = 1; m <= 12; m++) { const ym = `${Y}-${String(m).padStart(2, "0")}`, st = monthStats(ym); if (st.minutes && (!bm || st.minutes > bm.minutes)) bm = { ym, ...st }; }
    const wins = (S.wins || []).filter(inY).length;
    return { Y, workouts: str.length, acts: acts.length, minutes, days: dates.length, best, lost, fromStart, fav, gain, bm, wins, badges: (S.badges || []).length };
  }
  function yearStory() {
    const d = yearData(yearOf()), name = P().name, faith = S.settings.faith !== false, hrs = d.minutes >= 120;
    const sl = (hue, kick, big, sub) => ({ hue, kick, big, sub });
    const slides = [sl("green", "Renewed Strength", `Your ${d.Y}`, name ? `${esc(name)}, let's look back at your year. Tap anywhere or swipe to keep going.` : "Let's look back at your year. Tap anywhere or swipe to keep going.")];
    if (d.days < 3) slides.push(sl("blue", "Your story", "Just getting started", "Every journey starts with a first few days. The best part of this story hasn't been written yet."));
    else {
      slides.push(sl("blue", "You showed up", `${d.days} days`, `You moved on ${d.days} different days this year. ${d.workouts} ${d.workouts === 1 ? "workout" : "workouts"}${d.acts ? ` and ${d.acts} ${d.acts === 1 ? "walk or activity" : "walks and activities"}` : ""}.`));
      slides.push(sl("teal", "Time well spent", hrs ? `${Math.round(d.minutes / 60)} hours` : `${d.minutes} minutes`, hrs ? `That's ${d.minutes.toLocaleString()} minutes of taking care of the body God gave you.` : "Minutes add up. Every one of them counted."));
      if (d.lost >= 1) slides.push(sl("purple", "Lighter", `${d.lost} lb`, d.lost >= 4 ? `Down ${d.fromStart ? "since you started" : "this year"}. That's like setting down ${weighsLike(d.lost)} you used to carry everywhere.` : `Down ${d.fromStart ? "since you started" : "this year"}. Slow and steady is how it lasts.`));
      if (d.best >= 2) slides.push(sl("orange", "Consistency", `${d.best} weeks`, "Your longest run of weeks in a row with at least one workout or walk."));
      if (d.fav) slides.push(sl("pink", "Your go-to move", esc(EX[d.fav[0]].name), `You did it ${d.fav[1]} ${d.fav[1] === 1 ? "time" : "times"} this year.`));
      if (d.gain) slides.push(sl("gold", "Stronger", `+${d.gain.up} lb`, `${esc(EX[d.gain.id].name)} went from ${d.gain.first} lb to ${d.gain.best} lb.`));
      if (d.bm) slides.push(sl("red", "Your best month", monthName(d.bm.ym), `${d.bm.minutes} active minutes${d.bm.workouts ? ` and ${d.bm.workouts} ${d.bm.workouts === 1 ? "workout" : "workouts"}` : ""}.`));
      if (d.badges || d.wins) slides.push(sl("gold", "Worth celebrating", `${d.badges} ${d.badges === 1 ? "badge" : "badges"}`, d.wins ? `And ${d.wins} ${d.wins === 1 ? "win" : "wins"} beyond the scale.` : "Each one earned the honest way."));
    }
    slides.push(sl("green", faith ? "Isaiah 40:31 (KJV)" : "Here's to next year", faith ? "Renewed strength" : `On to ${d.Y + 1}`, faith ? "\u201cBut they that wait upon the LORD shall renew their strength; they shall mount up with wings as eagles; they shall run, and not be weary; and they shall walk, and not faint.\u201d" : "Keep showing up. Next year's story starts with your next workout."));
    const box = document.createElement("div"); box.className = "ystory"; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", `Your ${d.Y}`);
    let i = 0;
    const draw = () => { const x = slides[i], last = i === slides.length - 1;
      box.style.setProperty("--hue", `var(--h-${x.hue})`);
      box.innerHTML = `<div class="ybars">${slides.map((_, k) => `<i class="${k < i ? "done" : k === i ? "now" : ""}"></i>`).join("")}</div>
        <button class="iconbtn yx" aria-label="Close">${I.close}</button>
        <div class="yslide" aria-live="polite"><div class="ykick">${x.kick}</div><div class="ybig">${x.big}</div><p class="ysub">${x.sub}</p>
        ${last ? `<div class="yacts"><button class="btn primary block" id="yshare">${I.up} Make a picture to share</button><button class="btn block" id="yagain" style="margin-top:8px">Watch again</button></div>` : `<button class="ytap" id="ynext">Next ${I.back}</button>`}</div>`;
      $(".yx", box).onclick = e => { e.stopPropagation(); box.remove(); };
      if (last) { $("#yshare", box).onclick = e => { e.stopPropagation(); box.remove();
          shareCard({ big: d.days >= 3 ? `${d.days} days` : `My ${d.Y}`, title: d.days >= 3 ? `I showed up in ${d.Y}` : "The journey has begun", sub: [d.workouts ? `${d.workouts} workouts` : "", d.minutes ? `${d.minutes.toLocaleString()} active minutes` : "", d.lost >= 1 ? `${d.lost} lb down` : ""].filter(Boolean).join(". ") || "One workout at a time." }); };
        $("#yagain", box).onclick = e => { e.stopPropagation(); i = 0; draw(); }; }
      if (navigator.vibrate) try { navigator.vibrate(8); } catch (e) { } };
    const step = dir => { if (dir < 0) { if (i > 0) { i--; draw(); } } else if (i < slides.length - 1) { i++; draw(); } };
    box.onclick = e => { if (e.target.closest("#ynext")) return step(1); if (e.target.closest("button")) return; step(i > 0 && e.clientX < innerWidth * 0.22 ? -1 : 1); };
    let sx = null, sy = 0;
    box.addEventListener("touchstart", e => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
    box.addEventListener("touchend", e => { if (sx === null) return; const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; sx = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) { e.preventDefault(); step(dx < 0 ? 1 : -1); } });
    document.addEventListener("keydown", function k(e) { if (!box.isConnected) return document.removeEventListener("keydown", k); if (e.key === "Escape") box.remove(); if (e.key === "ArrowRight" && i < slides.length - 1) { i++; draw(); } if (e.key === "ArrowLeft" && i > 0) { i--; draw(); } });
    document.body.appendChild(box); draw();
  }
  const yearSeason = () => { const d = new Date(); return (d.getMonth() === 11 && d.getDate() >= 10) || (d.getMonth() === 0 && d.getDate() <= 31); };
  function yearCard() {
    if (!yearSeason() || !S.sessions.length && !S.activities.length) return "";
    return `<button class="card tight ycard" data-year style="width:100%"><span class="ycic">${I.star}</span><span class="grow"><b>Your ${yearOf()} in review</b><span class="tiny">Tap to look back</span></span><span class="chev"></span></button>`;
  }
  document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("[data-year]"); if (b) { e.preventDefault(); yearStory(); } });

  function monthsCard() {
    const t = todayISO(), out = []; let ym = ymOf(t);
    for (let i = 0; i < 6; i++) { const m = monthStats(ym); if (m.any) out.push(m); ym = prevYm(ym); }
    if (!out.length) return "";
    return `<div class="card"><div class="row between"><h3 style="margin:0">Month by month</h3><button class="btn small ghost" data-year>${I.star} Your ${yearOf()}</button></div><ul class="list" style="margin-top:8px">${out.map(m => `<li class="row between" style="gap:10px"><div class="grow"><b class="small">${monthName(m.ym)}${m.ym === ymOf(t) ? " so far" : ""}</b>
      <div class="tiny muted">${[m.workouts ? `${m.workouts} workout${m.workouts > 1 ? "s" : ""}` : "", ...recapLines(m)].filter(Boolean).slice(0, 4).join(", ")}</div></div>
      <button class="btn small ghost" data-recap="${m.ym}" aria-label="Share ${monthName(m.ym)}">${I.up}</button></li>`).join("")}</ul></div>`;
  }
  function bindRecap() {
    $$("[data-recap]").forEach(b => b.onclick = () => recapPicture(monthStats(b.dataset.recap)));
    if ($("#recapok")) $("#recapok").onclick = () => { S.settings.recapSeen = prevYm(ymOf(todayISO())); save(); render(); };
  }

  function strengthCard() {
    const list = Object.values(liftLog()).sort((a, b) => (b.best - b.first) / b.first - (a.best - a.first) / a.first || b.times - a.times);
    if (!list.length) return "";
    const pbs = list.reduce((a, e) => a + e.pbs, 0), grew = list.filter(e => e.best > e.first);
    const row = e => `<li><button class="strow" data-lift="${e.id}" aria-label="${esc(EX[e.id].name)}, see your chart"><div class="grow"><b class="small">${esc(EX[e.id].name)}</b><div class="tiny muted">${e.best > e.first ? `${e.first} lb to ${e.best} lb since you started` : `${e.best} lb so far. Your next best is coming.`}</div></div>${e.best > e.first ? `<span class="pill green">+${Math.round((e.best - e.first) * 10) / 10} lb</span>` : ""}<span class="chev" aria-hidden="true"></span></button></li>`;
    return `<div class="card" id="strength"><h3 style="margin:0">Getting stronger</h3>${poundsBox()}${goalBox()}
      <p class="small muted" style="margin:8px 0">${pbs ? `${pbs} personal best${pbs > 1 ? "s" : ""} so far, across ${grew.length} exercise${grew.length > 1 ? "s" : ""}. Strength shows up here long before it shows up in the mirror.` : "Keep logging your weights. Each time you lift more than ever before, it'll show up here and in your wins."}</p>
      <ul class="list">${list.slice(0, 8).map(row).join("")}</ul>
      ${list.length > 8 ? `<details><summary class="small">Show all ${list.length}</summary><ul class="list">${list.slice(8).map(row).join("")}</ul></details>` : ""}</div>`;
  }
  // ---------- Total pounds lifted ----------
  // Reps times the weight typed in. Timed moves log seconds, not reps, so they're left out.
  const poundsIn = ss => (ss.items || []).reduce((q, it) => { const d = EX[it.id] && EX[it.id].dose; return d && d.time ? q : q + (it.sets || []).reduce((n, x) => n + (Number(x.reps) || 0) * (Number(x.lb) || 0), 0); }, 0);
  const poundsAll = () => Math.round(S.sessions.reduce((q, ss) => q + poundsIn(ss), 0));
  const HEAVY = [[600, "a grizzly bear", "grizzly bears"], [1000, "a grand piano", "grand pianos"], [5000, "a pickup truck", "pickup trucks"], [13000, "an African elephant", "African elephants"], [25000, "a school bus", "school buses"], [90000, "an empty passenger jet", "empty passenger jets"], [300000, "a blue whale", "blue whales"], [450000, "the Statue of Liberty", "Statues of Liberty"]];
  function poundsLike(n) {
    const i = HEAVY.findIndex((h, k) => n >= h[0] && (!HEAVY[k + 1] || n < HEAVY[k + 1][0])); if (i < 0) return null;
    const [w, a, many] = HEAVY[i], x = Math.floor(n / w);
    return { name: many, a, txt: x > 1 ? `${x} ${many}` : a, next: HEAVY[i + 1] };
  }
  function poundsBox() {
    const n = poundsAll(); if (!n) return "";
    const b = poundsLike(n), nx = b ? b.next : HEAVY[0];
    return `<div class="lbbox"><b class="bignum">${n.toLocaleString()}</b><span class="small"><span>pounds lifted since you started.</span>${b ? ` <span>That's about ${esc(b.txt)}.</span>` : ""}</span>${nx ? `<div class="tiny muted" style="margin-top:4px">${(nx[0] - n).toLocaleString()} more and you've lifted ${esc(nx[1])}.</div>` : ""}</div>`;
  }

  // ---------- A goal for one big lift ----------
  // It counts when they do the weight for 5 or more reps, so nobody has to test a one rep max to get there.
  const GOAL_REPS = 5;
  const best5 = (id, list = S.sessions) => list.reduce((m, ss) => (ss.items || []).filter(x => x.id === id).reduce((k, x) => Math.max(k, ...(x.sets || []).filter(z => Number(z.reps) >= GOAL_REPS).map(z => Number(z.lb) || 0)), m), 0);
  const liftGoal = () => { const g = S.settings.liftGoal; return g && EX[g.id] ? g : null; };
  const lbTxt = n => Math.round(n * 10) / 10;
  function goalLine(id) {
    const g = liftGoal(); if (!g || g.hit || g.id !== id) return "";
    const left = lbTxt(g.lb - best5(id));
    return `<div class="exgoal">${I.star}<span>${left > 0 ? `Your goal is ${g.lb} lb. ${left} lb to go.` : `You've reached your ${g.lb} lb goal.`}</span></div>`;
  }
  function goalLifts() {
    const ORD = ["squat", "hinge", "push", "pull", "shoulders", "lunge", "arms"];
    return Object.keys(liftLog()).filter(id => { const e = EX[id]; return ORD.includes(e.pattern) && !e.dose.time && Planner.available(P(), e) && best5(id) > 0; })
      .sort((a, b) => ORD.indexOf(EX[a].pattern) - ORD.indexOf(EX[b].pattern) || best5(b) - best5(a));
  }
  function goalBox() {
    const g = liftGoal();
    if (!g) return goalLifts().length ? `<button class="btn small ghost block" id="goalset" style="margin:12px 0">${I.star} Set a goal for one big lift</button>` : "";
    const best = best5(g.id), pct = Math.max(0, Math.min(100, Math.round((best - g.from) / Math.max(1, g.lb - g.from) * 100)));
    if (g.hit) return `<div class="goalbox"><b>${esc(EX[g.id].name)}, ${g.lb} lb. Done!</b><div class="small muted">You reached this goal on ${fmtDate(g.hit)}.</div><button class="btn small block" id="goalset" style="margin-top:10px">Set a new goal</button></div>`;
    const tip = Planner.available(P(), EX[g.id]) ? weightTip({ id: g.id, sets: 3, reps: EX[g.id].dose.reps }) : null, left = lbTxt(g.lb - best);
    return `<div class="goalbox"><div class="row between"><b>${esc(EX[g.id].name)}</b><button class="btn small ghost" id="goalset">Change</button></div>
      <div class="bar" role="progressbar" aria-label="Lift goal" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><i style="width:${pct}%"></i></div>
      <div class="small"><b>${best || g.from} lb now, ${g.lb} lb goal.</b> ${left > 0 ? `${left} lb to go.` : ""}</div>
      ${tip ? `<div class="small muted" style="margin-top:4px">Next time: ${lbTxt(tip.lb)} lb.</div>` : ""}</div>`;
  }
  function goalModal() {
    const ids = goalLifts(), g = liftGoal(); let id = g && !g.hit && ids.includes(g.id) ? g.id : ids[0];
    if (!ids.length && !g) return;
    modal(`<h2>A goal for one big lift</h2><p class="small muted">Pick a lift and a weight to work up to. It counts once you do that weight for ${GOAL_REPS} or more reps. There's never a reason to test your max.</p>
      ${ids.length ? `<label class="field"><span>Which lift?</span><select id="gl">${ids.map(x => `<option value="${x}"${x === id ? " selected" : ""}>${esc(EX[x].name)}, best so far ${best5(x)} lb</option>`).join("")}</select></label>
      <p class="lbl">Quick picks</p><div class="goalpick" id="gq"></div>
      <label class="field"><span>Goal weight in pounds</span><input type="number" id="gw" inputmode="decimal" min="1" max="1000" value="${g && !g.hit && g.id === id ? g.lb : ""}"></label>
      <button class="btn primary block" id="gsave">Save my goal</button>` : `<p class="small">Log a weight on one of your lifts first, for ${GOAL_REPS} reps or more.</p>`}
      ${g ? `<button class="btn ghost block" id="gdel" style="margin-top:8px">Remove this goal</button>` : ""}<button class="btn ghost block" data-close style="margin-top:8px">Cancel</button>`, (bg, close) => {
      const picks = () => {
        const b = best5(id), o = ownedFor(EX[id]), st = stepUp(EX[id], b), up = o ? o.list.filter(x => x > b) : null;
        const L = up ? [up[0], up[2], up[4]].filter(Boolean) : [2, 4, 6].map(k => lbTxt(b + st * k));
        $("#gq", bg).innerHTML = L.length ? L.map(n => `<button class="btn small" data-g="${n}">${n} lb</button>`).join("") : `<span class="small muted">That's already the heaviest weight in what you own.</span>`;
        $$("[data-g]", bg).forEach(x => x.onclick = () => { $("#gw", bg).value = x.dataset.g; });
      };
      if (ids.length) {
        picks(); $("#gl", bg).onchange = e => { id = e.target.value; $("#gw", bg).value = ""; picks(); };
        $("#gsave", bg).onclick = () => {
          const lb = lbTxt(Number($("#gw", bg).value)), b = best5(id), top = Math.round(Math.max(b * 1.5, b + 20));
          if (!lb) return toast("Pick a weight first.");
          if (lb <= b) return toast(`You've already done ${b} lb. Pick something heavier.`);
          if (lb > top) return toast(`That's a long way up. Pick ${top} lb or less for now, then set the next one.`);
          S.settings.liftGoal = { id, lb, from: b, at: todayISO() }; save(); close(); toast("Goal saved. One rep at a time."); render();
        };
      }
      if ($("#gdel", bg)) $("#gdel", bg).onclick = () => { delete S.settings.liftGoal; save(); close(); toast("Goal removed."); render(); };
    });
  }
  function goalHit(rec) {
    const g = liftGoal(); if (!g || g.hit || best5(g.id, [rec]) < g.lb) return null;
    g.hit = rec.date; S.wins = (S.wins || []).concat({ id: uid(), date: rec.date, key: "liftgoal", text: `Reached my goal: ${EX[g.id].name} at ${g.lb} lb` }); save(); return g;
  }

  // ---------- Circuit day ----------
  // A timed trip from station to station. It uses the same equipment, limits and health answers as every other workout.
  // Heavy bars, pull ups and floor moves stay out, because those don't mix with a clock and tired legs.
  const CIRC_SLOTS = [["squat", "lunge"], ["push", "shoulders"], ["cardio"], ["pull"], ["core", "carry"], ["hinge", "arms", "calves"]];
  const CIRC_NO = ["wood_chop", "suitcase_carry", "lm_rotation", "skull_crusher", "db_pullover", "oh_tri_ext", "kb_halo", "bench_dip", "bulgarian_split_squat", "walking", "incline_walk", "stair_climber", "bike_intervals"];
  const circItems = ss => ss && ss.circuit ? ss.circuit.st.map((id, i) => ({ id, sets: Array.from({ length: Math.floor(ss.circuit.done / ss.circuit.st.length) + (i < ss.circuit.done % ss.circuit.st.length ? 1 : 0) }, () => ({ reps: 1 })) })).filter(x => EX[x.id]) : [];
  const circLine = h => `${h.circuit.done} station${h.circuit.done === 1 ? "" : "s"} finished: ${h.circuit.st.map(id => EX[id] ? esc(EX[id].name) : "").filter(Boolean).join(", ")}`;
  function circPool() {
    const p = P(), out = (Planner.tune(p).gearOff || []).concat("barbell", "ezbar", "preacher", "dipbars", "pullupbar", "pullbands", "rackbands");
    const q = Object.assign({}, p, { equipment: (p.equipment || []).filter(k => !out.includes(k)) }), cap = comebackOn() ? 1 : Math.min(3, Math.max(Planner.tune(p).program === "my_gear" ? 2 : 1, Planner.maxLevel(p, Planner.phaseFor(week()))));
    return { q, list: Object.values(EX).filter(e => Planner.available(q, e) && e.lvl <= cap && !e.floor && !CIRC_NO.includes(e.id) && !["pullup", "mobility", "skill"].includes(e.pattern) && !(e.intervals && Planner.cautious(p))) };
  }
  const circPat = e => /^(face_pull|band_pull_apart|rear_delt_fly)$/.test(e.id) ? "pull" : e.pattern;
  const circGear = (q, e) => { const o = e.eq.find(o => o.every(k => k === "chair" || q.equipment.includes(k))) || []; return o.filter(k => k !== "chair" && k !== "bench"); };
  function circPick(n) {
    const { q, list } = circPool(), mix = list.map(e => [Math.random(), e]).sort((a, b) => a[0] - b[0]).map(x => x[1]), used = new Set(), out = [];
    const luck = new Map(list.map(e => [e, Math.random() * 1.6])), rank = e => { const g = circGear(q, e); return luck.get(e) + (!g.length ? 1.4 : g.some(k => !used.has(k)) ? 0 : 0.8); };
    const add = L => { const c = L.filter(e => !out.includes(e)).sort((a, b) => rank(a) - rank(b))[0]; if (c) { out.push(c); circGear(q, c).forEach(k => used.add(k)); } };
    CIRC_SLOTS.slice(0, n).forEach(s => add(mix.filter(e => s.includes(circPat(e)))));
    while (out.length < n && out.length < list.length) add(mix);
    return out.map(e => e.id);
  }
  function circTimes(mins) {
    const p = P(), easy = Planner.cautious(p) || comebackOn() || Planner.drive(p) === "ease", on = easy ? 20 : 30, off = easy ? 40 : 30, n = mins <= 10 ? 5 : 6;
    return { on, off, n, brk: 60, rounds: Math.max(1, Math.round((mins * 60 + 60) / (n * (on + off) + 60))) };
  }
  // Battle ropes and jump rope stay at 20 seconds or less. They're a lot harder than they look.
  const circOn = (id, on) => EX[id].pattern === "cardio" && /rope|wave/.test(id) ? Math.min(on, Planner.cautious(P()) ? 15 : 20) : on;
  function circLoad(id) {
    const ex = EX[id]; if (!needsGear(ex) || !circGear(circPool().q, ex).some(k => ["dumbbells", "kettlebell", "cable", "machines", "legmachine", "landmine"].includes(k))) return "";
    const last = Number(lastWeight(id)) || 0; if (!last) return "Go light. You should finish with a few reps left.";
    const o = ownedFor(ex), want = last * 0.6, dn = o ? o.list.filter(x => x <= want) : null;
    const lb = o ? (dn.length ? dn[dn.length - 1] : o.list[0]) : Math.max(5, Math.floor(want / 5) * 5);
    return `Go light, about ${lbTxt(Math.min(lb, last))} lb.`;
  }
  function circuitModal() {
    if (redFlags(P()).length) return go("#/workout");
    let mins = S.settings.circMins || 20, T = circTimes(mins), st = circPick(T.n);
    if (st.length < 3) return toast("There aren't enough moves that fit your equipment and health answers for a circuit yet.");
    modal(`<div id="cbox"></div>`, (bg, close) => {
      const draw = () => {
        T = circTimes(mins);
        $("#cbox", bg).innerHTML = `<h2>Circuit day</h2><p class="small muted">Move from one station to the next while the app keeps time. It counts as a workout, and your regular plan waits right where you left it.</p>
          <div class="seg">${[10, 20, 30].map(m => `<button data-cm="${m}" class="${m === mins ? "on" : ""}" aria-pressed="${m === mins}">${m} min</button>`).join("")}</div>
          <p class="small" style="margin:12px 0"><b>${st.length} stations, ${T.rounds} rounds.</b> ${T.on} seconds of work, then ${T.off} seconds to switch.</p>
          ${st.map((id, i) => `<div class="cstat"><img loading="lazy" src="${thumb(EX[id].videos[0].id)}" alt=""><div class="grow"><b>${esc(EX[id].name)}</b></div><button class="btn small ghost" data-cw="${i}" aria-label="Watch ${esc(EX[id].name)}">${I.play}</button><button class="btn small ghost" data-cs="${i}" aria-label="Swap ${esc(EX[id].name)}">Swap</button></div>`).join("")}
          <button class="btn small ghost block" id="cshuf" style="margin:10px 0">${I.shuffle} Give me different ones</button>
          <label class="check"><input type="checkbox" id="cvoice" ${S.settings.circVoice === false ? "" : "checked"}><span>Call out every switch</span></label>
          <div class="banner stop small"><b>Warm up for 5 minutes first.</b> Set up your stations before you start. Stop for chest pain, dizziness, or sharp pain, and call 911 for chest pain.</div>
          <button class="btn primary block big" id="cgo">${I.play} Start circuit</button><button class="btn ghost block" data-x style="margin-top:8px">Not today</button>`;
        $$("[data-cm]", bg).forEach(b => b.onclick = () => { mins = Number(b.dataset.cm); S.settings.circMins = mins; save(); const n = circTimes(mins).n; if (n < st.length) st = st.slice(0, n); else if (n > st.length) st = circPick(n); draw(); });
        $$("[data-cw]", bg).forEach(b => b.onclick = () => { const id = st[+b.dataset.cw]; playVideo(EX[id].videos[0].id, id); });
        $$("[data-cs]", bg).forEach(b => b.onclick = () => {
          const i = +b.dataset.cs, L = circPool().list, pt = (CIRC_SLOTS[i] || []).includes(circPat(EX[st[i]])) ? CIRC_SLOTS[i] : [circPat(EX[st[i]])], same = L.filter(e => pt.includes(circPat(e))), any = same.some(e => !st.includes(e.id)) ? same : L;
          const at = any.findIndex(e => e.id === st[i]), ring = any.slice(at + 1).concat(any.slice(0, at + 1)), nu = ring.find(e => !st.includes(e.id));
          if (!nu) return toast("Every move that fits you is already in this one."); st[i] = nu.id; draw();
        });
        $("#cshuf", bg).onclick = () => { st = circPick(T.n); draw(); };
        $("#cvoice", bg).onchange = e => { S.settings.circVoice = e.target.checked; save(); };
        $("[data-x]", bg).onclick = () => close();
        $("#cgo", bg).onclick = () => { close(); runCircuit(st, T); };
      };
      draw();
    });
  }
  let circInt = null;
  function stopCircuit() { clearInterval(circInt); circInt = null; const el = $(".circ"); if (el) el.remove(); document.body.style.overflow = ""; keepAwake(false); }
  window.addEventListener("hashchange", () => { if ($(".circ")) stopCircuit(); });
  document.addEventListener("click", e => { if (e.target.closest && e.target.closest("[data-stretch]")) stretchModal(); });
  function runCircuit(st, T) {
    stopCircuit(); endRest(); stopCardio(); stopHold(); clearMid(); keepAwake(true);
    const RC = 2 * Math.PI * 44, t0 = Date.now(), total = st.length * T.rounds, call = x => { if (S.settings.circVoice !== false) say(x, true); };
    const el = document.createElement("div"); el.className = "circ"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", "Circuit day"); document.body.appendChild(el); document.body.style.overflow = "hidden";
    let k = 0, done = 0, phase = "off", len = 15, endAt = Date.now() + len * 1000, shown = len, paused = 0, lost = 0, half = false;
    const now = () => paused || Date.now(), id = () => st[k % st.length], round = () => Math.floor(k / st.length) + 1, brk = () => k > 0 && k % st.length === 0;
    const sides = x => /each (arm|leg|side)/.test(`${EX[x].dose.reps || ""} ${EX[x].dose.time || ""}`), onLen = () => circOn(id(), T.on);
    const ring = () => { const a = $(".tarc", el); if (a) a.style.strokeDashoffset = (RC * (1 - Math.max(0, endAt - now()) / (len * 1000))).toFixed(1); };
    const toggle = on => { if (on === !!paused) return; if (on) paused = Date.now(); else { endAt += Date.now() - paused; lost += Date.now() - paused; paused = 0; } draw(); };
    const draw = () => {
      const ex = EX[id()], nx = st[(k + 1) % st.length], last = k + 1 >= total, load = circLoad(id());
      el.dataset.phase = phase;
      el.innerHTML = `<div class="small muted">Round ${round()} of ${T.rounds}</div><div class="cdots" aria-hidden="true">${st.map((_, i) => `<i class="${i < k % st.length ? "on" : i === k % st.length ? "cur" : ""}"></i>`).join("")}</div>
        <div class="cring"><svg viewBox="0 0 100 100" aria-hidden="true"><circle class="ttrk" cx="50" cy="50" r="44"/><circle class="tarc" cx="50" cy="50" r="44" stroke-dasharray="${RC.toFixed(1)}" transform="rotate(-90 50 50)"/></svg><b role="timer">${shown}</b></div>
        <div class="cmove"><span class="cword">${paused ? "Paused" : phase === "on" ? "Go" : k === 0 ? "Get set" : brk() ? "Round break. Coming up" : "Switch. Coming up"}</span><h2>${esc(ex.name)}</h2>${load ? `<p class="small">${esc(load)}</p>` : ""}
          <button class="linkbtn small" id="cwatch">${I.play} See how it's done</button>${phase === "on" ? `<p class="small muted">${last ? "Last station" : `Next: ${esc(EX[nx].name)}`}</p>` : ""}</div>
        <div class="cbtns"><button class="btn" id="cpause">${paused ? "Resume" : "Pause"}</button><button class="btn ghost" id="cskip">Skip</button><button class="btn ghost" id="cend">End</button></div>`;
      ring();
      $("#cpause", el).onclick = () => toggle(!paused);
      $("#cskip", el).onclick = () => { if (paused) toggle(false); if (phase === "off") { begin(); } else advance(false); };
      $("#cend", el).onclick = () => { toggle(true); if (!done) { if (confirm("End this circuit? Nothing will be saved.")) stopCircuit(); return; } if (confirm("End here and save what you've done?")) finish(); };
      $("#cwatch", el).onclick = () => { toggle(true); playVideo(ex.videos[0].id, id()); };
    };
    const set = (ph, secs) => { phase = ph; len = secs; endAt = Date.now() + secs * 1000; shown = secs; half = false; draw(); };
    const begin = () => { set("on", onLen()); buzz(300); call(`${EX[id()].name}. Go!`); };
    const advance = counted => {
      if (counted) done++;
      if (k + 1 >= total) return finish();
      k++; set("off", brk() ? T.brk : T.off + (T.on - circOn(st[(k - 1) % st.length], T.on))); buzz([120, 80, 120]);
      call(brk() ? `Round ${round() - 1} done. Take a minute and get some water. Next up, ${EX[id()].name}.` : `Switch. Next up, ${EX[id()].name}. ${circLoad(id())}`);
    };
    const finish = () => {
      const mins = Math.max(1, Math.round((now() - t0 - lost) / 6e4)); stopCircuit();
      if (!done) return toast("Circuit ended.");
      buzz([200, 100, 200, 100, 300]); call("That's the circuit. Walk around and let your breathing settle.");
      finishForm("csave", `${done} station${done === 1 ? "" : "s"} finished. Walk slowly for a couple of minutes before you sit down.`, mins, f => {
        const rec = { id: uid(), type: "strength", date: todayISO(), label: "Circuit day", custom: "circuit", week: week(), minutes: f.minutes, effort: f.effort, feel: f.feel, pain: f.pain, notes: f.notes, items: [], circuit: { st, done } };
        S.sessions.push(rec); save(); if (f.share) shareCheckin(rec); afterWorkout(rec);
      });
    };
    draw(); call(`Get set. First up, ${EX[id()].name}. ${circLoad(id())}`);
    circInt = setInterval(() => {
      if (paused) return; ring(); const t = Math.max(0, Math.ceil((endAt - Date.now()) / 1000)); if (t === shown) return; shown = t;
      if (t <= 0) return phase === "on" ? advance(true) : begin();
      const b = $(".cring b", el); if (b) b.textContent = t;
      if (phase === "on" && !half && sides(id()) && t <= Math.floor(len / 2)) { half = true; call("Switch sides."); buzz(120); }
      else if (t <= 3) call(String(t));
    }, 200);
  }

  // ---------- Fix a workout after it's saved ----------
  // Personal bests and lift goals are worked out again afterward, so a typo doesn't leave a record nobody can beat.
  function rebuildBests(ids, from) {
    const old = (S.wins || []).filter(w => w.key === "pb" && ids.includes(w.ex) && w.date >= from), best = {}, nu = [];
    S.sessions.filter(ss => ss.type === "strength").slice().sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0).forEach(ss => (ss.items || []).forEach(it => {
      const lb = topLb(it); if (!ids.includes(it.id) || !lb || !EX[it.id]) return;
      if (best[it.id] && lb > best[it.id] && ss.date >= from) nu.push({ date: ss.date, key: "pb", ex: it.id, text: `New best: ${EX[it.id].name} at ${lb} lb, up from ${best[it.id]} lb` });
      best[it.id] = Math.max(best[it.id] || 0, lb);
    }));
    const same = (a, b) => a.date === b.date && a.ex === b.ex && a.text === b.text, gone = old.filter(w => !nu.some(n => same(n, w)));
    S.wins = (S.wins || []).filter(w => !gone.includes(w)).concat(nu.filter(n => !old.some(w => same(n, w))).map(n => Object.assign({ id: uid() }, n)));
    S.deleted = [...(S.deleted || []), ...gone.map(w => w.id)];
    const g = liftGoal();
    if (g && ids.includes(g.id)) {
      const b = best5(g.id);
      if (g.hit && b < g.lb) {
        const w = (S.wins || []).filter(x => x.key === "liftgoal" && x.date === g.hit); S.wins = S.wins.filter(x => !w.includes(x)); S.deleted = [...S.deleted, ...w.map(x => x.id)]; delete g.hit;
      } else if (!g.hit) { const ss = S.sessions.filter(x => x.date >= g.at && best5(g.id, [x]) >= g.lb)[0]; if (ss) goalHit(ss); }
    }
  }
  function fixEntry(k, id) {
    const src = (k === "s" ? S.sessions : S.activities).find(x => x.id === id); if (!src) return;
    const d = JSON.parse(JSON.stringify(src)), items = k === "s" && !d.circuit ? d.items || [] : [], wasBig = Math.max(0, ...items.map(topLb));
    modal(`<h2>Fix this one</h2><p class="small muted">${esc(k === "s" ? wName(d) : d.kind)}. Change anything that got typed wrong. Your totals and bests get worked out again when you save.</p>
      <div class="twocol"><label class="field"><span>Date</span><input type="date" id="edate" value="${esc(d.date)}" max="${todayISO()}"></label><label class="field"><span>Minutes</span><input type="number" id="emin" inputmode="numeric" min="1" max="600" value="${Number(d.minutes) || ""}"></label></div>
      <div id="eitems"></div>
      ${k === "s" ? `<label class="field"><span>Notes</span><textarea id="enote" maxlength="500" rows="2">${esc(d.notes || "")}</textarea></label>` : ""}
      <button class="btn primary block" id="esave">Save changes</button><button class="btn ghost block" data-close style="margin-top:8px">Cancel</button>`, (bg, close) => {
      const draw = () => {
        $("#eitems", bg).innerHTML = items.map((it, i) => { const e = EX[it.id], t = e && e.dose && e.dose.time; return `<div class="edx"><b>${esc(e ? e.name : it.id)}</b>
          <div class="sethdr"><span>Set</span><span>${t ? "Seconds" : "Reps"}</span><span>Weight lb</span><span></span></div>
          ${(it.sets || []).map((s, j) => `<div class="set"><span class="n">${j + 1}</span><input type="number" inputmode="numeric" min="0" max="999" aria-label="Set ${j + 1} ${t ? "seconds" : "reps"}" data-e="${i}:${j}:reps" value="${Number(s.reps) || ""}" placeholder="0"><input type="number" inputmode="decimal" min="0" max="1500" aria-label="Set ${j + 1} weight" data-e="${i}:${j}:lb" value="${Number(s.lb) || ""}" placeholder="0"><button class="done" data-ex="${i}:${j}" aria-label="Remove set ${j + 1}">${I.close}</button></div>`).join("")}
          <button class="btn small ghost" data-ea="${i}">+ Set</button></div>`; }).join("");
        $$("[data-e]", bg).forEach(x => x.oninput = () => { const [i, j, f] = x.dataset.e.split(":"); items[i].sets[j][f] = Math.max(0, Number(x.value) || 0); });
        $$("[data-ex]", bg).forEach(x => x.onclick = () => { const [i, j] = x.dataset.ex.split(":"); items[i].sets.splice(j, 1); draw(); });
        $$("[data-ea]", bg).forEach(x => x.onclick = () => { const L = items[x.dataset.ea].sets, z = L[L.length - 1] || { reps: 0, lb: 0 }; if (L.length >= 15) return; L.push({ reps: z.reps || 0, lb: z.lb || 0 }); draw(); });
      };
      draw();
      $("#esave", bg).onclick = () => {
        const date = $("#edate", bg).value, m = Math.round(Number($("#emin", bg).value) || 0);
        if (!date || date > todayISO()) return toast("Pick a date that's already happened.");
        if (m < 1 || m > 600) return toast("Minutes should be between 1 and 600.");
        const top = Math.max(0, ...items.map(topLb)); if (top > 600 && top > wasBig && !confirm(`${top} lb is a lot of weight. Is that right?`)) return;
        d.date = date; d.minutes = m; if ($("#enote", bg)) d.notes = $("#enote", bg).value.trim();
        const ids = [...new Set(items.concat(src.items || []).map(x => x.id))], from = date < src.date ? date : src.date;
        items.forEach(it => { it.sets = it.sets.filter(s => Number(s.reps) || Number(s.lb)); }); if (items.length) d.items = items.filter(it => it.sets.length);
        if (k === "s") { S.sessions = S.sessions.map(x => x.id === id ? d : x).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0); if (ids.length) rebuildBests(ids, from); }
        else S.activities = S.activities.map(x => { if (x.id !== id) return x; if (d.cal && src.minutes !== m) delete d.cal; return d; });
        save(); close(); toast("Fixed. Your totals are up to date."); render();
      };
    });
  }

  // ---------- Working out somewhere else today ----------
  // One workout built around what's there. Their plan, equipment list and rotation stay the same.
  const gearP = () => { const A = S.active; return A && A.away ? Object.assign({}, P(), { equipment: A.away, tune: Object.assign({}, Planner.tune(P()), { noGear: [], noFit: {} }) }) : P(); };
  const awayTxt = a => a.length ? andList(a.map(k => Planner.gearName(k))) : "just your bodyweight";
  function awayModal() {
    let on = new Set(S.settings.awayGear || ["chair"]), mins = [15, 20, 30, 45].includes(S.plan.minutes) ? S.plan.minutes : 30;
    modal(`<h2>Somewhere else today?</h2><p class="small muted">Tap what's there, and today's workout gets built around it. Nothing on your regular plan or equipment list changes.</p>
      <div class="wchips" id="awg">${EQUIPMENT.map(e => `<button class="wchip${on.has(e.id) ? " on" : ""}" data-aw="${e.id}" role="checkbox" aria-checked="${on.has(e.id)}">${esc(e.label.replace(/ \(.*\)$/, "").replace(/ with safety arms$/, ""))}</button>`).join("")}</div>
      <p class="lbl">How long have you got?</p><div class="seg">${[15, 20, 30, 45].map(m => `<button data-am="${m}" class="${m === mins ? "on" : ""}" aria-pressed="${m === mins}">${m} min</button>`).join("")}</div>
      <p class="tiny muted">Nothing there? Leave them all off and you'll get bodyweight moves. Try new machines light first, and ask someone on staff if you're not sure how one works.</p>
      <button class="btn primary block" id="awgo">Build my workout</button><button class="btn ghost block" data-close style="margin-top:8px">Never mind</button>`, (bg, close) => {
      $$("[data-aw]", bg).forEach(b => b.onclick = () => { const k = b.dataset.aw, y = !on.has(k); y ? on.add(k) : on.delete(k); b.classList.toggle("on", y); b.setAttribute("aria-checked", y); });
      $$("[data-am]", bg).forEach(b => b.onclick = () => { mins = Number(b.dataset.am); $$("[data-am]", bg).forEach(x => { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", x === b); }); });
      $("#awgo", bg).onclick = () => { if (!startAway([...on], mins)) return; close(); if (location.hash.startsWith("#/workout")) render(); else go("#/workout"); };
    });
  }
  function startAway(gear, mins) {
    const p = P(), t = Planner.tune(p), keep = ["chair_start", "grandkid_ready", "walk_with_me"].includes(t.program);
    const q = Object.assign({}, p, { equipment: gear, minutes: mins, tune: Object.assign({}, t, { gearOff: [], noGear: [], noFit: {}, once: {}, gearByDay: false, program: keep ? t.program : "" }) }), label = nextLabel();
    let w = planWorkout(q, Object.assign({}, S.plan, { minutes: mins }), label, week()); if (keep && mins <= 20) w = trimWorkout(w, mins);
    if (!w.items.length) { toast("Nothing fits that equipment along with your health answers. Try adding a sturdy chair."); return false; }
    if (!activeSafe()) return false;
    endRest(); S.settings.awayGear = gear;
    S.active = { id: uid(), date: todayISO(), label, week: week(), startedAt: Date.now(), warm: [], w, short: 0, mins, away: gear, prog: "",
      items: w.items.concat(w.pullup ? [w.pullup] : []).map(it => ({ id: it.id, sets: Array.from({ length: it.sets }, () => ({ reps: "", lb: "", done: false })) })) };
    save(); return true;
  }

  // ---------- Guided stretch ----------
  // [name, what to do, seconds, both sides, where, body parts it isn't good for, in the short version]
  const STRETCHES = [
    ["Slow breathing", "Sit tall with both feet flat. Breathe in through your nose, then let it out slowly through your mouth.", 30, 0, "both", [], 1],
    ["Neck stretch", "Let one ear drop toward your shoulder. Keep both shoulders down, and don't pull on your head.", 20, 1, "both", [], 1],
    ["Shoulder rolls", "Roll your shoulders up, back, and down. Make slow, easy circles.", 30, 0, "both", [], 1],
    ["Shoulder stretch", "Bring one arm across your chest and hold it there gently with the other.", 20, 1, "both", ["shoulders"], 0],
    ["Upper back hug", "Give yourself a hug, round your upper back, and breathe into the space between your shoulder blades.", 30, 0, "both", ["shoulders"], 0],
    ["Wrist stretch", "Hold one arm out, palm up, and use your other hand to ease the fingers back.", 20, 1, "chair", ["wrists"], 0],
    ["Seated twist", "Sit tall and turn gently to one side. Rest a hand on the chair, but don't yank yourself around.", 20, 1, "chair", ["back"], 1],
    ["Side reach", "Raise one arm and lean a little to the other side. Keep both hips on the seat.", 20, 1, "chair", ["back", "shoulders"], 0],
    ["Back of your thigh", "Scoot to the front of the chair. Put one leg out straight with the heel down, sit tall, and lean forward from your hips.", 25, 1, "both", ["back"], 1],
    ["Hip stretch", "Cross one ankle over the other knee and sit tall. Lean forward a little only if it feels good.", 25, 1, "chair", ["hips", "knees"], 1],
    ["Ankle circles", "Lift one foot and draw slow circles with your toes. Go the other way halfway through.", 20, 1, "chair", [], 1],
    ["Calf stretch", "Put your hands on a wall. Step one foot back, press the heel down, and keep that knee straight.", 25, 1, "stand", ["balance"], 1],
    ["Chest opener", "Stand in a doorway with your forearms on the frame, and step through until you feel your chest stretch.", 30, 0, "stand", ["shoulders", "balance"], 1],
    ["Long back stretch", "Put your hands on a counter, walk your feet back, and let your chest sink between your arms.", 30, 0, "stand", ["back", "shoulders", "balance"], 0],
    ["Front of your thigh", "Hold a sturdy chair. Bend one knee and bring your heel toward your backside, only as far as it goes easily.", 20, 1, "stand", ["knees", "balance"], 0],
    ["Front of your hip", "Hold a sturdy chair. Step one foot back, bend both knees a little, and tuck your hips under.", 25, 1, "stand", ["hips", "knees", "balance"], 1]
  ].map(x => ({ n: x[0], how: x[1], secs: x[2] * (x[3] ? 2 : 1), sides: !!x[3], where: x[4], not: x[5], core: !!x[6] }));
  const STR_GAP = 8;
  function stretchList(where, mins) {
    const lim = P() && P().limits || [], fit = STRETCHES.filter(s => (s.where === "both" || s.where === where) && !s.not.some(k => lim.includes(k))), full = mins * 60;
    const time = L => L.reduce((n, s) => n + s.secs + STR_GAP, 0), out = new Set();
    fit.slice().sort((a, b) => b.core - a.core).forEach(s => { if (time([...out, s]) <= full + 20) out.add(s); });
    const list = fit.filter(s => out.has(s)); return { list, mins: Math.max(1, Math.round(time(list) / 60)) };
  }
  function stretchModal() {
    const lim = P() && P().limits || [], sit = lim.includes("seated") || lim.includes("balance"); let where = sit ? "chair" : S.settings.strWhere || "chair", mins = S.settings.strMins || 5;
    modal(`<div id="sbox"></div>`, (bg, close) => {
      const draw = () => {
        const L = stretchList(where, mins);
        $("#sbox", bg).innerHTML = `<h2>Guided stretch</h2><p class="small muted">Slow and easy, with a voice to walk you through it. Good for rest days, stiff mornings, or after a workout.</p>
          <div class="seg">${[5, 10].map(m => `<button data-sm="${m}" class="${m === mins ? "on" : ""}" aria-pressed="${m === mins}">${m} min</button>`).join("")}</div>
          ${sit ? "" : `<div class="seg" style="margin-top:8px">${[["chair", "In a chair"], ["stand", "Standing"]].map(([k, l]) => `<button data-sw="${k}" class="${k === where ? "on" : ""}" aria-pressed="${k === where}">${l}</button>`).join("")}</div>`}
          <p class="small" style="margin:12px 0"><b>${L.list.length} stretches, about ${L.mins} ${L.mins === 1 ? "minute" : "minutes"}.</b> ${where === "stand" ? "You'll need a wall, a sturdy chair, and a doorway nearby." : "All you need is a sturdy chair without wheels."}</p>
          <details class="wrow"><summary><b>See the stretches</b></summary><ul class="list">${L.list.map(s => `<li><b class="small">${esc(s.n)}</b><div class="small muted">${esc(s.how)}</div></li>`).join("")}</ul></details>
          <label class="check"><input type="checkbox" id="cvoice" ${S.settings.circVoice === false ? "" : "checked"}><span>Read them out loud</span></label>
          <p class="small muted">Stretch until you feel a gentle pull, never pain. Don't bounce, and keep breathing. If you've had surgery on a joint, stick to what your doctor or therapist okayed.</p>
          <button class="btn primary block big" id="sgo">${I.play} Start stretching</button><button class="btn ghost block" data-x style="margin-top:8px">Not now</button>`;
        $$("[data-sm]", bg).forEach(b => b.onclick = () => { mins = S.settings.strMins = Number(b.dataset.sm); save(); draw(); });
        $$("[data-sw]", bg).forEach(b => b.onclick = () => { where = S.settings.strWhere = b.dataset.sw; save(); draw(); });
        $("#cvoice", bg).onchange = e => { S.settings.circVoice = e.target.checked; save(); };
        $("[data-x]", bg).onclick = () => close();
        $("#sgo", bg).onclick = () => { close(); runStretch(L.list); };
      };
      draw();
    });
  }
  // o changes the words and what gets saved, so the balance and first mile timers can use the same screen.
  const clockTxt = t => t > 99 ? `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}` : String(t);
  function runStretch(list, o = {}) {
    stopCircuit(); endRest(); stopCardio(); stopHold(); clearMid(); keepAwake(true);
    const RC = 2 * Math.PI * 44, t0 = Date.now(), call = x => { if (S.settings.circVoice !== false) say(x, true); };
    const el = document.createElement("div"); el.className = "circ calm " + (o.cls || ""); el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", o.name || "Guided stretch"); document.body.appendChild(el); document.body.style.overflow = "hidden";
    let k = 0, phase = "off", len = STR_GAP, endAt = Date.now() + len * 1000, shown = len, paused = 0, lost = 0, half = false, done = 0;
    const now = () => paused || Date.now(), s = () => list[k];
    const ring = () => { const a = $(".tarc", el); if (a) a.style.strokeDashoffset = (RC * (1 - Math.max(0, endAt - now()) / (len * 1000))).toFixed(1); };
    const word = () => paused ? "Paused" : phase === "off" ? o.warm || "Get into position" : s().sides ? (half ? o.second || "Second side" : o.first || "First side") : o.still || "Hold and breathe";
    const toggle = on => { if (on === !!paused) return; if (on) paused = Date.now(); else { endAt += Date.now() - paused; lost += Date.now() - paused; paused = 0; } draw(); };
    const draw = () => {
      el.dataset.phase = phase;
      el.innerHTML = `<div class="small muted">${list.length === 1 ? o.name : `${o.unit || "Stretch"} ${k + 1} of ${list.length}`}</div><div class="cdots" aria-hidden="true">${list.map((_, i) => `<i class="${i < k ? "on" : i === k ? "cur" : ""}"></i>`).join("")}</div>
        <div class="cring"><svg viewBox="0 0 100 100" aria-hidden="true"><circle class="ttrk" cx="50" cy="50" r="44"/><circle class="tarc" cx="50" cy="50" r="44" stroke-dasharray="${RC.toFixed(1)}" transform="rotate(-90 50 50)"/></svg><b role="timer" class="${s().secs > 99 ? "long" : ""}">${clockTxt(shown)}</b></div>
        <div class="cmove"><span class="cword">${word()}</span><h2>${esc(s().n)}</h2><p>${esc(s().how)}</p></div>
        <div class="cbtns"><button class="btn" id="cpause">${paused ? "Resume" : "Pause"}</button>${list.length > 1 ? `<button class="btn ghost" id="cskip">Skip</button>` : ""}<button class="btn ghost" id="cend">End</button></div>`;
      ring();
      $("#cpause", el).onclick = () => toggle(!paused);
      if ($("#cskip", el)) $("#cskip", el).onclick = () => { if (paused) toggle(false); next(false); };
      $("#cend", el).onclick = () => { toggle(true); if (confirm(o.quit ? o.quit : done ? "End here? What you've done will be saved." : "End this stretch?")) finish(); };
    };
    const set = (ph, secs) => { phase = ph; len = secs; endAt = Date.now() + secs * 1000; shown = secs; half = false; draw(); };
    const next = counted => { if (counted) done++; if (k + 1 >= list.length) return finish(); k++; set("off", STR_GAP); call(`${s().n}. ${s().how}`); };
    const finish = () => {
      const mins = Math.max(1, Math.round((now() - t0 - lost) / 6e4)); stopCircuit();
      // A walk that ends early still counts for the time that was put in.
      if (!done && !(list.length === 1 && o.done && phase === "on" && now() - t0 - lost >= 6e4)) return;
      call(o.bye || "That's it. Nice and easy. Well done.");
      if (o.done) return o.done(mins, !!done);
      if (S.active && S.active.items.some(r => r.sets.some(x => x.done))) return toast("Nice stretch. Go ahead and finish your workout.");
      S.activities.push({ id: uid(), date: todayISO(), kind: "Stretching", minutes: mins, effort: "easy", met: actRow("Stretching")[1] }); save();
      toast(`Logged. ${mins} ${mins === 1 ? "minute" : "minutes"} of stretching.`); render();
    };
    draw(); call(`${o.hello || "Let's loosen up."} ${s().n}. ${s().how}`);
    circInt = setInterval(() => {
      if (paused) return; ring(); const t = Math.max(0, Math.ceil((endAt - Date.now()) / 1000)); if (t === shown) return; shown = t;
      if (t <= 0) return phase === "on" ? next(true) : (set("on", s().secs), buzz(60));
      if (phase === "on" && !half && s().sides && t <= len / 2) { half = true; draw(); call(o.half || "Now the other side."); buzz(60); }
      const b = $(".cring b", el); if (b) b.textContent = clockTxt(t);
    }, 200);
  }

  // ---------- My first mile: short walks that grow a little at a time ----------
  const MILE = [3, 5, 7, 10, 12, 15, 18, 20, 25, 30], MILE_NEED = 3;
  const rolls = () => (P() && P().limits || []).includes("seated");
  const mileMins = () => S.mile ? MILE[Math.min(S.mile.i || 0, MILE.length - 1)] : MILE[0];
  const mileGo = () => !!(S.mile && !S.mile.done);
  const doctorAsk = p => screeningFlags(p).length && !p.cleared ? `<div class="banner warn small"><b>Doctor first.</b> Your health check flagged something. Please get their okay before you start this.</div>` : "";
  function mileModal() {
    modal(`<div id="mlbox"></div>`, (bg, close) => {
      const draw = () => {
        const m = S.mile, verb = rolls() ? "roll" : "walk", mins = mileMins(), did = S.activities.some(a => a.mile && a.date === todayISO());
        const box = $("#mlbox", bg);
        if (!m) {
          box.innerHTML = `<h2>My first mile</h2><p>Not ready for workouts yet? Start here. Your first ${verb} is about as long as a trip to the mailbox, and we'll build from there until you've covered a whole mile.</p>
            ${doctorAsk(P())}<p class="lbl">What feels doable today?</p><div class="lmgrid">
            ${[[0, "3 minutes", "I'm just getting going"], [1, "5 minutes", "I can do a little"], [3, "10 minutes", "I get around okay"], [5, "15 minutes", "I'm already moving some"]].map(([i, t, s]) => `<button class="lmi" data-ml="${i}"><b>${t}</b><span>${s}</span></button>`).join("")}</div>
            <p class="small muted" style="margin-top:12px">Aim for three to five days a week. Every minute counts toward your week and any challenge you've joined.</p>`;
          $$("[data-ml]", box).forEach(b => b.onclick = () => { S.mile = { i: Number(b.dataset.ml), n: 0, start: todayISO(), done: null }; save(); draw(); });
          return;
        }
        if (m.done) {
          box.innerHTML = `<div class="bigcheck">${I.check}</div><h2>You did a whole mile</h2><p>That was ${fmtDate(m.done)}, and nobody can take it from you.</p>
            <button class="btn primary block" id="mlagain">${I.play} Go for another ${mins} minutes</button><button class="btn block" id="mlshare" style="margin-top:8px">Share it</button><button class="btn ghost block" id="mlnew" style="margin-top:8px">Start the plan over</button>`;
          $("#mlagain", box).onclick = () => { close(); mileRun(); };
          $("#mlshare", box).onclick = () => { close(); mileShare(); };
          $("#mlnew", box).onclick = () => { if (!confirm("Start over from the beginning? Your logged walks stay put.")) return; S.mile = null; save(); draw(); render(); };
          return;
        }
        box.innerHTML = `<h2>My first mile</h2>
          <div class="mlsteps" role="img" aria-label="Step ${m.i + 1} of ${MILE.length}">${MILE.map((x, i) => `<i class="${i < m.i ? "on" : i === m.i ? "cur" : ""}" style="height:${14 + i * 4}px"></i>`).join("")}</div>
          <p style="margin:10px 0 4px"><b>Right now: ${mins} minutes at a time</b></p>
          <p class="small muted" style="margin:0 0 12px">${did ? "You already got one in today. Rest up, or go again if you feel good." : m.n ? `${m.n} of ${MILE_NEED} good ones done at this length.` : `Three good ones at this length and we'll add a little more.`}</p>
          ${doctorAsk(P())}
          <label class="check"><input type="checkbox" id="cvoice" ${S.settings.circVoice === false ? "" : "checked"}><span>Talk to me along the way</span></label>
          <button class="btn primary block big" id="mlgo">${I.play} Start ${mins} minutes</button>
          <button class="btn block" id="mldid" style="margin-top:8px">I already did it</button>
          <details class="tips" style="margin-top:12px"><summary>Tips for a good ${verb}</summary><div class="in small"><ul style="padding-left:18px;margin:0"><li>Go slow for the first minute, and slow down again near the end.</li><li>You should be able to talk the whole time. If you can't, ease off.</li><li>${rolls() ? "Pick smooth, flat ground." : "Wear shoes that fit, and pick flat ground. A store or a mall works great in bad weather."}</li><li>Take your phone, and stop for a break any time you want one.</li><li>Keep the app open on your screen. If your phone locks, it stops talking, but your time still counts.</li><li>Stop and get help right away for chest pain, trouble breathing, or feeling faint.</li></ul></div></details>
          <details class="tips" style="margin-top:8px"><summary>How do I know when it's a mile?</summary><div class="in small"><p>On most school tracks, four times around the inside lane is about a mile. You can also measure a loop near home with your car or a map app. Use whatever pace you want.</p><button class="btn small" id="mldone">I covered a whole mile</button></div></details>
          <div class="row wrap" style="gap:14px;margin-top:12px">${m.i ? `<button class="linkbtn tiny" id="mlback">Make it shorter</button>` : ""}<button class="linkbtn tiny" id="mlstop">Stop this plan</button></div>`;
        $("#cvoice", box).onchange = e => { S.settings.circVoice = e.target.checked; save(); };
        $("#mlgo", box).onclick = () => { close(); mileRun(); };
        $("#mldid", box).onclick = () => { close(); mileLog(mins); };
        $("#mldone", box).onclick = () => { close(); mileDone(); };
        if ($("#mlback", box)) $("#mlback", box).onclick = () => { m.i--; m.n = 0; save(); draw(); };
        $("#mlstop", box).onclick = () => { if (!confirm("Stop the first mile plan? Your logged walks stay put.")) return; S.mile = null; save(); close(); render(); };
      };
      draw();
    });
  }
  function mileRun() {
    const mins = mileMins(), roll = rolls();
    runStretch([{ n: roll ? "Your roll" : "Your walk", how: "Start slow, then find a pace where you can still talk.", secs: mins * 60, sides: true }], {
      name: "My first mile", warm: "Get ready", first: "Heading out", second: "Heading back", hello: "Here we go.", half: "That's halfway. If you're out on a route, turn around and head back.", bye: "You did it. Well done.", quit: "Stop here? The minutes you've done will be saved.", cls: "solo",
      done: (m, full) => mileLog(full ? mins : Math.min(mins, m), full)
    });
  }
  const mileShare = () => shareCard({ big: "1 mile", title: "My first mile", sub: "One step at a time, and I got there." });
  function mileDone() {
    if (!S.mile) S.mile = { i: 0, n: 0, start: todayISO() };
    S.mile.done = todayISO(); save(); confetti(); render();
    modal(`<div class="bigcheck">${I.check}</div><h2>You did a whole mile</h2><p>Think back to where you started. That took a lot of showing up.</p><button class="btn primary block" data-share>Share it</button><button class="btn ghost block" data-close style="margin-top:8px">Done</button>`, (bg, close) => { $("[data-share]", bg).onclick = () => { close(); mileShare(); }; });
  }
  // Saves the minutes first, so nothing's lost if the question gets skipped.
  function mileLog(mins, full = true) {
    S.activities.push({ id: uid(), date: todayISO(), kind: "Walk", minutes: mins, effort: "easy", met: actRow("Walk")[1], mile: 1 }); save(); render();
    const m = S.mile; if (!m || m.done) return toast(`Logged. ${mins} ${mins === 1 ? "minute" : "minutes"}.`);
    if (!full) return toast(`Logged. ${mins} ${mins === 1 ? "minute" : "minutes"}. Stopping when you need to is the smart move.`);
    modal(`<h2>How'd that feel?</h2><p class="small muted">Your ${mins} ${mins === 1 ? "minute is" : "minutes are"} saved.</p>
      <div class="stack">${[["easy", "Pretty easy"], ["ok", "Just right"], ["hard", "Too much"]].map(([k, l]) => `<button class="btn block" data-mf="${k}" style="margin-bottom:8px">${l}</button>`).join("")}</div>
      <p class="tiny muted">If you had chest pain, felt faint, or couldn't catch your breath, don't go again until you've talked with your doctor. If it's happening now, call 911.</p>`, (bg, close) => {
      $$("[data-mf]", bg).forEach(b => b.onclick = () => {
        const k = b.dataset.mf; close();
        if (k === "hard") { const was = m.i; m.n = 0; m.i = Math.max(0, m.i - 1); save(); render(); return toast(was ? `No problem. Next time we'll do ${mileMins()} minutes.` : "No problem. We'll stay right here as long as you need."); }
        m.n = (m.n || 0) + (k === "easy" ? 2 : 1);
        if (m.n < MILE_NEED) { save(); render(); return toast("Nice work. That's one more in the bank."); }
        m.n = 0;
        if (m.i < MILE.length - 1) { m.i++; save(); confetti(); render(); return toast(`You're ready for more. Next time is ${mileMins()} minutes.`); }
        save(); render(); toast("You've got the legs for it. Pick a route and go get that mile.");
      });
    });
  }

  // ---------- Steady on your feet: balance work next to a counter ----------
  const BAL_NEED = 6;
  const BALANCE = [
    ["Both hands on the counter", [
      ["Feet together", "Face the counter and hold on with both hands. Bring your feet together and stand tall.", 30, 0, []],
      ["Side to side", "Feet hip width apart. Slowly shift your weight onto one foot, then the other.", 40, 0, []],
      ["Heel raises", "Rise up onto your toes, pause, and lower slowly.", 30, 0, []],
      ["Toe raises", "Lift your toes off the floor while your heels stay down, then lower them slowly.", 30, 0, []],
      ["Side leg lift", "Lift one leg a few inches out to the side and lower it slowly. Stay tall instead of leaning.", 25, 1, ["hips"]],
      ["Side steps", "Take slow steps sideways along the counter, then come back the other way.", 40, 0, []]]],
    ["Fingertips on the counter", [
      ["Half step stand", "Place one foot half a step ahead of the other, with your feet close together. Hold still.", 25, 1, []],
      ["Heel raises", "Rise up onto your toes, pause, and lower slowly.", 30, 0, []],
      ["Slow march", "Lift one knee, set it down, then lift the other. Take your time.", 40, 0, []],
      ["Side leg lift", "Lift one leg a few inches out to the side and lower it slowly. Stay tall instead of leaning.", 25, 1, ["hips"]],
      ["Back leg lift", "Keep your knee straight and move one leg a little behind you, then bring it back. Don't lean forward.", 25, 1, ["back", "hips"]],
      ["Side steps", "Take slow steps sideways along the counter, then come back the other way.", 40, 0, []]]],
    ["One hand on the counter", [
      ["Heel to toe stand", "Put one foot right in front of the other, heel touching toe. Look straight ahead.", 25, 1, []],
      ["Stand on one foot", "Lift one foot just off the floor. Set it down any time you need to.", 20, 1, []],
      ["Heel to toe walk", "Walk along the counter, setting your heel right in front of your toes each step.", 45, 0, []],
      ["Slow march", "Lift one knee, pause at the top, set it down, then lift the other.", 40, 0, []],
      ["Walk on your toes", "Rise up on your toes and take small steps along the counter.", 30, 0, []],
      ["Side steps", "Take slow steps sideways along the counter, then come back the other way.", 40, 0, []]]],
    ["Hands just above the counter", [
      ["Heel to toe stand", "Put one foot right in front of the other, heel touching toe. Let your hands hover, ready to grab on.", 30, 1, []],
      ["Stand on one foot", "Lift one foot just off the floor. Let your hands hover, ready to grab on.", 25, 1, []],
      ["Heel to toe walk", "Walk along the counter, setting your heel right in front of your toes each step.", 45, 0, []],
      ["Slow march", "Lift one knee, pause at the top, set it down, then lift the other.", 40, 0, []],
      ["Side steps", "Take slow steps sideways along the counter, then come back the other way.", 40, 0, []]]]
  ].map(([t, L]) => ({ t, L: L.map(x => ({ n: x[0], how: x[1], secs: x[2] * (x[3] ? 2 : 1), sides: !!x[3], not: x[4] })) }));
  const balNow = () => BALANCE[Math.min((S.bal || {}).lv || 0, BALANCE.length - 1)];
  const balList = () => { const lim = P() && P().limits || []; return balNow().L.filter(s => !s.not.some(k => lim.includes(k))); };
  const balWeek = () => new Set(S.activities.filter(a => a.kind === "Balance" && daysAgo(a.date) < 7).map(a => a.date)).size;
  const balToday = () => S.activities.some(a => a.kind === "Balance" && a.date === todayISO());
  function balModal() {
    if (rolls()) return modal(`<h2>Steady on your feet</h2><p>These moves are all done standing up, so they're not the right fit for you. The chair stretches are, and your doctor or therapist can show you seated balance work that's safe for you.</p><button class="btn primary block" id="blseat">${I.heart} See the chair stretches</button><button class="btn ghost block" data-close style="margin-top:8px">Not now</button>`, (bg, close) => { $("#blseat", bg).onclick = () => { close(); stretchModal(); }; });
    modal(`<div id="blbox"></div>`, (bg, close) => {
      const draw = () => {
        const b = S.bal || { lv: 0, n: 0 }, L = balList(), mins = Math.max(1, Math.round(L.reduce((n, s) => n + s.secs + STR_GAP, 0) / 60)), wk = balWeek(), box = $("#blbox", bg), up = b.n >= BAL_NEED && b.lv < BALANCE.length - 1;
        box.innerHTML = `<h2>Steady on your feet</h2><p class="small muted">About ${mins} minutes next to a sturdy counter. Three days a week is a good goal, and it can help you avoid a fall.</p>
          ${S.bal && S.bal.ok ? "" : `<div class="banner warn small"><b>Check with your doctor or therapist first</b> if you've fallen in the past year, get dizzy, can't feel your feet well, or use a cane or walker.</div>`}
          <div class="card tight" style="margin:0 0 10px"><div class="row between"><b>Level ${b.lv + 1}: ${balNow().t}</b></div><p class="tiny muted" style="margin:4px 0 0">${wk} of 3 days this week</p></div>
          ${up ? `<div class="banner info small"><b>You've been steady here.</b> Want to try the next level? You can always come back. <button class="btn small" id="blup" style="margin-top:8px">Try level ${b.lv + 2}</button></div>` : ""}
          <details class="wrow"><summary><b>See the moves</b></summary><ul class="list">${L.map(s => `<li><b class="small">${s.n}</b><div class="small muted">${s.how}</div></li>`).join("")}</ul></details>
          <ul class="small" style="padding-left:18px;margin:10px 0"><li>Use a kitchen counter, not a chair or a towel bar.</li><li>Wear shoes or go barefoot. Socks slip.</li><li>Clear the floor, and have somebody nearby if you can.</li><li>Grab the counter any time you need it. That's what it's for.</li></ul>
          <label class="check"><input type="checkbox" id="cvoice" ${S.settings.circVoice === false ? "" : "checked"}><span>Read them out loud</span></label>
          ${S.bal && S.bal.ok ? "" : `<label class="check"><input type="checkbox" id="blok"><span>I've got a sturdy counter, and this is safe for me</span></label>`}
          <button class="btn primary block big" id="blgo">${I.play} Start</button>${b.lv ? `<p style="text-align:center;margin:10px 0 0"><button class="linkbtn tiny" id="bldn">Go back to level ${b.lv}</button></p>` : ""}`;
        $("#cvoice", box).onchange = e => { S.settings.circVoice = e.target.checked; save(); };
        if ($("#blup", box)) $("#blup", box).onclick = () => { S.bal.lv++; S.bal.n = 0; save(); draw(); };
        if ($("#bldn", box)) $("#bldn", box).onclick = () => { S.bal.lv--; S.bal.n = 0; save(); draw(); };
        $("#blgo", box).onclick = () => {
          if (!(S.bal && S.bal.ok)) { if (!$("#blok", box).checked) return toast("Check the box first, so we know you've got something sturdy to hold."); S.bal = Object.assign({ lv: 0, n: 0 }, S.bal, { ok: todayISO() }); save(); }
          close(); balRun();
        };
      };
      draw();
    });
  }
  function balRun() {
    runStretch(balList(), { name: "Steady on your feet", unit: "Move", first: "First side", second: "Second side", still: "Slow and steady", hello: `Stand at your counter. ${balNow().t}.`, bye: "That's it. Nice and steady.", quit: "End here? What you've done will be saved.",
      done: m => {
        S.activities.push({ id: uid(), date: todayISO(), kind: "Balance", minutes: m, effort: "easy", met: 2.3 }); save(); render();
        modal(`<h2>How steady were you?</h2><p class="small muted">Your ${m} ${m === 1 ? "minute is" : "minutes are"} saved.</p>
          ${[["good", "Steady"], ["bit", "A little wobbly"], ["grab", "I had to grab on a lot"]].map(([k, l]) => `<button class="btn block" data-bf="${k}" style="margin-bottom:8px">${l}</button>`).join("")}`, (bg, close) => {
          $$("[data-bf]", bg).forEach(x => x.onclick = () => { const k = x.dataset.bf, b = S.bal; close();
            b.n = k === "good" ? (b.n || 0) + 1 : k === "grab" ? 0 : b.n || 0; save(); render();
            toast(k === "good" ? (b.n >= BAL_NEED && b.lv < BALANCE.length - 1 ? "You're ready to try the next level." : "Good work. That adds up.") : k === "bit" ? "A little wobble is how your body learns. Good work." : b.lv ? "That's okay. You can drop back a level any time." : "That's okay. Holding on is part of it at this level."); });
        });
      } });
  }

  // ---------- Sleep: one tap in the morning ----------
  const SLQ = [["Rough", "red"], ["Okay", "gold"], ["Good", "green"]];
  const sleepOn = d => (S.sleep || []).find(x => x.date === d);
  const bedTxt = v => { const [h, m] = String(v || "").split(":").map(Number); return `${h % 12 || 12}:${String(m || 0).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`; };
  function setSleep(o) { const t = todayISO(), was = sleepOn(t) || { date: t }; S.sleep = (S.sleep || []).filter(x => x.date !== t).concat({ ...was, ...o }).sort((a, b) => a.date < b.date ? -1 : 1).slice(-400); save(); }
  const slBtns = cur => SLQ.map(([l, h], i) => `<button data-slq="${i}" class="slq${cur === i ? " on" : ""}" style="--hue:var(--h-${h})" aria-pressed="${cur === i}">${l}</button>`).join("");
  // Only for people who turned it on, only until early afternoon, and gone once it's answered.
  function sleepRow() {
    const s = S.settings; if (!s.sleep || new Date().getHours() >= 14) return ""; const t = sleepOn(todayISO());
    if (!t) return `<div class="card tight sleeprow" id="sleeprow"><b class="small">How'd you sleep?</b><div class="slbtns">${slBtns()}</div></div>`;
    if (s.bed && t.b === undefined && !t.skip) return `<div class="card tight sleeprow" id="sleeprow"><b class="small">In bed by ${bedTxt(s.bed)}?</b><div class="slbtns"><button class="slq" data-slb="1" style="--hue:var(--h-green)">Yes</button><button class="slq" data-slb="0" style="--hue:var(--h-gold)">Not last night</button></div></div>`;
    return "";
  }
  document.addEventListener("click", e => {
    const row = e.target.closest && e.target.closest("#sleeprow"); if (!row) return; const q = e.target.closest("[data-slq]"), b = e.target.closest("[data-slb]"); if (!q && !b) return;
    if (q) setSleep({ q: Number(q.dataset.slq) }); else setSleep({ b: Number(b.dataset.slb) });
    const next = sleepRow(); if (next) row.outerHTML = next; else { row.remove(); toast(b ? (b.dataset.slb === "1" ? "Good. That's one more night on track." : "Tonight's a new shot at it.") : q.dataset.slq === "0" ? "Sorry to hear it. Go easy on yourself today." : "Got it."); }
  });
  // Plain counts from their own days, and only once there's enough to compare.
  function sleepFacts() {
    const N = (S.sleep || []).filter(x => x.q !== undefined && x.date < todayISO()), out = [], active = new Set([...S.sessions, ...S.activities].map(x => x.date));
    const good = N.filter(x => x.q === 2), rough = N.filter(x => x.q === 0), hit = l => l.filter(x => active.has(x.date)).length;
    if (N.length >= 14 && good.length >= 5 && rough.length >= 5) out.push(`After a good night, you got moving on ${hit(good)} of ${good.length} days. After a rough one, it was ${hit(rough)} of ${rough.length}.`);
    const W = [...S.weights].sort((a, b) => a.date < b.date ? -1 : 1), up = [], dn = [];
    for (let i = 1; i < W.length; i++) { const gap = daysAgo(W[i - 1].date) - daysAgo(W[i].date), l = N.filter(x => x.date > W[i - 1].date && x.date <= W[i].date); if (gap < 5 || gap > 10 || l.length < 4) continue; (l.reduce((s, x) => s + x.q, 0) / l.length >= 1.3 ? up : dn).push((W[i].lb - W[i - 1].lb) / gap * 7); }
    const say2 = l => { const v = Math.round(l.reduce((s, x) => s + x, 0) / l.length * 10) / 10; return !v ? "held steady" : `went ${v < 0 ? "down" : "up"} ${Math.abs(v)} lb`; };
    if (up.length >= 3 && dn.length >= 3) out.push(`In weeks you slept well, your weight ${say2(up)} on average. In rougher weeks, it ${say2(dn)}.`);
    return out;
  }
  function sleepModal() {
    modal(`<div id="slbox"></div>`, (bg, close) => {
      const draw = () => {
        const s = S.settings, box = $("#slbox", bg);
        if (!s.sleep) {
          box.innerHTML = `<h2>Better sleep</h2><p>Short sleep makes you hungrier and makes workouts feel harder. One tap each morning is all this takes, and after a few weeks you'll see how your nights line up with your days.</p><p class="small muted">Your answers are private to you.</p><button class="btn primary block" id="slon">Turn it on</button><button class="btn ghost block" data-close style="margin-top:8px">Not now</button>`;
          $("#slon", box).onclick = () => { s.sleep = 1; save(); draw(); render(); }; return;
        }
        const t = sleepOn(todayISO()), days = Array.from({ length: 14 }, (_, i) => isoOf(new Date(Date.now() - (13 - i) * 864e5))), f = sleepFacts(), n = (S.sleep || []).filter(x => x.q !== undefined).length;
        const B = (S.sleep || []).filter(x => x.b !== undefined && daysAgo(x.date) < 7);
        box.innerHTML = `<h2>Better sleep</h2><p class="lbl" style="margin-top:0">How'd you sleep last night?</p><div class="slbtns">${slBtns(t && t.q)}</div>
          <p class="lbl">Last two weeks</p><div class="slweeks">${days.map(d => { const x = sleepOn(d), k = x && x.q !== undefined ? SLQ[x.q] : null; return `<i style="${k ? `background:var(--h-${k[1]});height:${14 + x.q * 11}px` : ""}" role="img" aria-label="${fmtDate(d)}, ${k ? k[0] : "No answer"}"></i>`; }).join("")}</div>
          <p class="tiny muted" style="margin:6px 0 0">Taller means better sleep.</p>
          <p class="lbl">What your days show</p>${f.length ? f.map(x => `<p class="small">${x}</p>`).join("") + `<p class="tiny muted">That's a pattern, not proof. Plenty of other things matter too.</p>` : `<p class="small muted">${n < 14 ? `${n} of 14 nights so far. After that, we'll compare your good nights and your rough ones.` : "We need a few more good nights and rough nights to compare. Keep tapping."}</p>`}
          <label class="field" style="margin-top:12px"><span>Bedtime goal (optional)</span><input type="time" id="slbed" value="${esc(s.bed || "")}"></label>
          ${s.bed && B.length ? `<p class="small muted">In bed on time ${B.filter(x => x.b).length} of the last ${B.length} ${B.length === 1 ? "night" : "nights"} you answered.</p>` : ""}
          <details class="tips"><summary>What helps</summary><div class="in small"><ul style="padding-left:18px;margin:0"><li>Get up at the same time every day, even after a bad night.</li><li>Stop caffeine by early afternoon.</li><li>Charge your phone across the room.</li><li>Keep the bedroom dark and cool.</li><li>Skip big meals and alcohol close to bed.</li></ul></div></details>
          <div class="banner info small" style="margin-top:10px"><b>Snore loudly, wake up gasping, or feel worn out after a full night?</b> Ask your doctor about sleep apnea. It's common, and it can be treated.</div>
          <p style="text-align:center;margin:10px 0 0"><button class="linkbtn tiny" id="sloff">Turn this off</button></p>`;
        $$("[data-slq]", box).forEach(b => b.onclick = () => { setSleep({ q: Number(b.dataset.slq) }); draw(); render(); });
        $("#slbed", box).onchange = e => { s.bed = e.target.value || ""; save(); render(); toast(s.bed ? `Bedtime goal set for ${bedTxt(s.bed)}.` : "Bedtime goal cleared."); };
        $("#sloff", box).onclick = () => { s.sleep = 0; save(); close(); render(); toast("Off. Your past answers are saved."); };
      };
      draw();
    });
  }
  // One card holds all three, tucked in More for you.
  function gentleRows() {
    const lim = P() && P().limits || [], older = lim.includes("balance") || Number(P().age) >= 65, m = S.mile;
    const mile = ["mile", I.walk, "My first mile", m && m.done ? "You did it" : m ? `${mileMins()} minutes at a time` : "Short, easy walks that grow", "green"], bal = ["bal", I.shield, "Steady on your feet", S.bal ? `${balWeek()} of 3 days this week` : "Five minutes of balance at the counter", "purple"], sl = ["sleep", I.moon, "Better sleep", S.settings.sleep ? "Your nights and what they show" : "One tap each morning", "blue"];
    return older ? [bal, mile, sl] : [mile, bal, sl];
  }
  const gentleCard = () => `<div class="card gentle"><h3>Small things that help a lot</h3>${gentleRows().map(([k, ic, t, s, h]) => `<button class="gtrow" data-gt="${k}" style="--hue:var(--h-${h})"><span class="pic">${ic}</span><span class="grow"><b>${t}</b><span class="tiny muted">${s}</span></span><i class="chev"></i></button>`).join("")}</div>`;
  document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("[data-gt]"); if (b) ({ mile: mileModal, bal: balModal, sleep: sleepModal })[b.dataset.gt](); });

  // The weight to fill in: the natural progression suggestion when there is one, otherwise the last weight used.
  const goWeight = it => { const t = weightTip(it); return t ? Math.round(t.lb * 10) / 10 : lastWeight(it.id); };
  // ---------- A first weight for a lift they've never done ----------
  // A light place to begin, in pounds: [men, women], brand new, for a first set of 10 to 15. Dumbbell numbers are for each hand,
  // unless the move uses one dumbbell. They sit well under what published strength tables list as a beginner's best.
  const FIRST = {
    press: { chest_press_machine: [40, 15], db_bench: [15, 8], db_floor_press: [15, 8], incline_db_press: [12, 8], db_fly: [8, 5], db_shoulder_press: [10, 5], standing_db_press: [10, 5], arnold_press: [8, 5] },
    tri: { pushdown: [25, 10], oh_tri_ext: [15, 8], tri_kickback: [8, 5] },
    pull: { lat_pulldown: [50, 25], cable_row: [50, 25], db_row: [20, 10], chest_supported_row: [15, 8], db_bent_row: [15, 8], db_pullover: [15, 10] },
    curl: { db_curl: [10, 5], hammer_curl: [12, 5] },
    delt: { lateral_raise: [5, 3], rear_delt_fly: [5, 3], face_pull: [20, 10], kb_halo: [10, 5] },
    legs: { leg_press: [90, 50], leg_extension: [40, 20], goblet_squat: [20, 10], db_sumo_squat: [25, 15] },
    hinge: { leg_curl: [30, 20], kb_deadlift: [25, 15], db_rdl: [15, 10], sl_rdl: [10, 5], shrug: [25, 12] },
    bpress: { bb_bench: [50, 25], close_grip_bench: [45, 22], bb_ohp: [35, 18] },
    bpull: { bb_row: [50, 25], bb_curl: [30, 15] },
    blegs: { back_squat: [70, 40], front_squat: [50, 30], bb_box_squat: [65, 40] },
    bhinge: { bb_deadlift: [90, 55], rack_pull: [90, 55], bb_rdl: [65, 40], bb_hip_thrust: [80, 50] }
  };
  // Where to look for something they've already lifted, closest match first. Barbell lifts only go by other barbell lifts.
  const FIRSTKIN = { press: ["press", "bpress", "tri"], tri: ["tri", "press", "bpress"], pull: ["pull", "bpull", "curl"], curl: ["curl", "pull", "bpull"], delt: ["delt", "press", "pull"], legs: ["legs", "blegs"], hinge: ["hinge", "bhinge", "legs"], bpress: ["bpress"], bpull: ["bpull", "bpress"], blegs: ["blegs", "bhinge"], bhinge: ["bhinge", "blegs"] };
  const firstFam = id => Object.keys(FIRST).find(k => FIRST[k][id]);
  const firstBase = v => { const s = P().sex; return s === "male" ? v[0] : s === "female" ? v[1] : (v[0] + v[1]) / 2; };
  function firstFrom(id) {
    const old = iso => (Date.now() - new Date(iso + "T12:00:00")) / 864e5 > 180;
    for (const fam of FIRSTKIN[firstFam(id)]) for (let i = S.sessions.length - 1; i >= 0; i--) {
      const ss = S.sessions[i]; if (old(ss.date)) break; if (ss.pain) continue;
      for (const x of ss.items || []) { const v = x.id !== id && FIRST[fam][x.id], lb = v && Math.max(0, ...x.sets.filter(z => !z.drop).map(z => Number(z.lb) || 0)); if (lb) return { id: x.id, f: lb / firstBase(v) * (x.feel === "hard" ? .85 : 1) }; }
    }
    return null;
  }
  // Lands on something they can really pick up: a size they own, or a common one.
  function firstRound(ex, w) {
    const o = ownedFor(ex), k = ex.eq.flat(), stack = k.some(x => ["cable", "machines", "legmachine"].includes(x));
    const L = o ? o.list : stack ? null : [3, 5, 8, 10, 12, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 90, 100];
    if (!L) return Math.max(5, Math.floor(w / 5 + .2) * 5);
    const dn = L.filter(x => x <= w * 1.05); return dn.length ? dn[dn.length - 1] : L[0] - w > Math.max(3, w * .3) ? 0 : L[0];
  }
  function firstWeight(it) {
    const ex = EX[it.id], fam = firstFam(it.id); if (!fam || it.time || !it.reps || lastWeight(it.id)) return null;
    // Bands or a cable, and they have bands. There's no telling which one they'll grab.
    if (ex.eq.some(q => q.includes("bands")) && ((P().equipment || []).includes("bands") || !(P().equipment || []).includes("cable"))) return null;
    const bar = fam[0] === "b", kin = firstFrom(it.id), base = firstBase(FIRST[fam][it.id]);
    if (bar) {
      const b = Number((myW() || {}).bar) || 45, w = kin ? base * Math.min(2, kin.f) * .7 : 0, up = Math.floor(w / 5) * 5;
      if (!kin || up <= b) return { lb: b, bar: 1 };
      const o = ownedFor(ex), dn = o && o.list.filter(x => x <= up); return { lb: o ? dn[dn.length - 1] || b : up, from: kin.id };
    }
    const care = Planner.cautious(P());
    // Nothing if the lightest thing they own is a lot heavier than a safe start.
    const lb = firstRound(ex, kin ? base * Math.max(.6, Math.min(care ? 1.5 : 2.5, kin.f)) * (FIRST[fam][kin.id] ? .85 : .75) : base * (care ? .75 : { some: 1.25, regular: 1.6 }[P().experience] || 1));
    return lb ? { lb, from: kin && kin.id } : null;
  }
  const fillWeight = it => goWeight(it) || (firstWeight(it) || {}).lb || "";
  // The setup part of the usual advice, without its own numbers, so two different weights never show at once.
  const startWords = ex => ex.id === "bb_deadlift" ? "Raise the bar to about the middle of your shins on blocks or the rack's safety arms. Master the form before the weight climbs." : ex.start.split(/(?<=\.)\s+/).filter(x => !/\d\s*lb|\blight(er|est)?\b|\bheavier\b|could carry|empty/i.test(x)).join(" ");
  function firstText(it) {
    const f = firstWeight(it); if (!f) return "";
    const ex = EX[it.id], k = ex.eq.flat(), lb = Math.round(f.lb * 10) / 10, two = k.includes("dumbbells") && !["goblet_squat", "db_sumo_squat", "kb_deadlift", "sl_rdl", "db_pullover", "oh_tri_ext", "kb_halo", "db_row", "tri_kickback"].includes(it.id);
    return f.bar ? `Start with just the bar, about ${lb} lb. If that's too heavy, swap it for a dumbbell version.`
      : `Try about ${lb} lb${two ? " in each hand" : ""} for your first set. ${f.from ? `That's a light guess from your ${EX[f.from].name}.` : "That's a light guess to get you started."}${k.some(x => ["cable", "machines", "legmachine"].includes(x)) ? " Machines are all marked a little differently, so pick the closest one." : ""}`;
  }
  // After a set on a new lift: too light, about right, or too heavy. The answer changes the sets that are left.
  function firstAsk(it, rec) {
    const n = rec.sets.filter(x => x.done && !x.drop).length;
    if (!n || itemDone(rec) || rec.fit === "right" || !firstWeight(it)) return "";
    return `<b class="small fq1">How was that weight?</b><div class="feelbtns" role="group" aria-label="How was that weight?">${[["light", "Too light"], ["right", "About right"], ["heavy", "Too heavy"]].map(([k, l]) => `<button data-fit="${k}">${l}</button>`).join("")}</div>`;
  }
  // Too light and then too heavy, or the other way around, means it's one step away.
  function firstMove(it, rec, k) {
    const ex = EX[it.id], did = rec.sets.filter(x => x.done && !x.drop), W = Number((did[did.length - 1] || {}).lb) || Number(fillWeight(it)) || 0; if (!W) return 0;
    const o = ownedFor(ex), st = stepUp(ex, W), turn = rec.fit && rec.fit !== k; let lb = W;
    if (k === "light") { const go = W + (turn ? st : Math.max(st, Math.floor(W * .2 / st) * st)); lb = o ? (o.list.filter(x => x > W && x <= go).pop() || o.list.find(x => x > W) || W) : go; }
    if (k === "heavy") { const go = Math.max(firstFam(it.id)[0] === "b" ? Number((myW() || {}).bar) || 45 : Math.min(W, st), W - (turn ? st : Math.max(st, Math.ceil(W * .2 / st) * st))); lb = o ? (o.list.filter(x => x <= go).pop() || o.list[0]) : go; }
    return Math.min(k === "heavy" ? W : 1e4, Math.round(lb * 10) / 10);
  }
  function lastWeight(id) {
    for (let i = S.sessions.length - 1; i >= 0; i--) { const it = (S.sessions[i].items || []).find(x => x.id === id); if (it) { const ws = it.sets.map(s => Number(s.lb)).filter(Boolean); if (ws.length) return Math.max(...ws); } }
    return "";
  }

  function videos(ex) {
    return `<div class="vids">${ex.videos.map((v, i) => `<button class="vid" data-vid="${v.id}" data-ex="${ex.id}"><img loading="lazy" src="${thumb(v.id)}" alt=""><div class="grow"><div class="t">${i ? "Backup: " : "Watch: "}${esc(v.title)}</div><div class="c">${esc(v.ch)}</div></div></button>`).join("")}</div>`;
  }

  function tips(ex) {
    return `<details class="tips"><summary>Form tips and what to watch for</summary><div class="in tiplist">
      <h4 class="do">How to do it</h4><ul>${ex.cues.map(c => `<li>${esc(c)}</li>`).join("")}</ul>
      <h4 class="no">Common mistakes</h4><ul>${ex.mistakes.map(c => `<li>${esc(c)}</li>`).join("")}</ul>
      <h4 class="wa">Watch out</h4><ul>${ex.watch.map(c => `<li>${esc(c)}</li>`).join("")}<li>Breathe out on the hard part. Never hold your breath.</li></ul></div></details>`;
  }

  function playVideo(id, exId) {
    const ex = EX[exId]; const v = ex.videos.find(x => x.id === id);
    modal(`<div class="video-frame"><iframe src="https://www.youtube-nocookie.com/embed/${id}?rel=0&playsinline=1" title="${esc(v.title)}" allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>
      <h3>${esc(v.title)}</h3><p class="small muted">${esc(v.ch)} on YouTube</p>
      <div class="row wrap"><a class="btn small" href="${yt(id)}" target="_blank" rel="noopener">Open in YouTube</a><a class="btn small ghost" href="${ytSearch(ex.name)}" target="_blank" rel="noopener">Find other videos</a></div>
      <p class="tiny muted" style="margin-top:10px">If the video won't play here, the creator may have turned off embedding. Use Open in YouTube.</p>`);
  }

  // ---------- How did that one feel? ----------
  // Asked once per lift, right after its last set. The answer sets the next weight for that lift.
  const FEELS = [["easy", "Easy"], ["right", "Just right"], ["hard", "Too hard"]];
  const allItems = () => { const w = S.active.w; return w.items.concat(w.pullup ? [w.pullup] : []); };
  const canFeel = idx => { const it = S.active && allItems()[idx], r = S.active && S.active.items[idx]; return !!(it && r && !r.skip && (!it.pull || BANDED.includes(r.id)) && !it.time && !["mobility", "skill", "cardio"].includes(EX[r.id].pattern)); };
  const feelBtns = (idx, v) => `<div class="feelbtns" role="group" aria-label="How did ${esc(EX[S.active.items[idx].id].name)} feel?">${FEELS.map(([k, l]) => `<button class="${v === k ? "on" : ""}" data-feel="${idx}:${k}" aria-pressed="${v === k}">${l}</button>`).join("")}</div>`;
  const feelRow = idx => canFeel(idx) && itemDone(S.active.items[idx]) ? `<div class="feelrow"><b class="small">How did that feel?</b>${feelBtns(idx, S.active.items[idx].feel)}</div>` : "";
  function setFeel(v) {
    const [i, k] = v.split(":"), A = S.active, rec = A && A.items[+i]; if (!rec) return;
    rec.feel = k; save(); buzz(20);
    $$(`.ex[data-idx="${i}"] [data-feel]`).forEach(b => { const on = b.dataset.feel === v; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
    setTimeout(() => { if (S.active === A && !$(".modal-bg")) tuckDone(+i); }, 500);
    return { easy: "Got it. We'll move you up when your reps are there.", right: "Good. That's right where you want to be.", hard: "Thanks for being honest. We'll adjust it next time." }[k];
  }
  const askFeel = idx => [typeof ssPartner === "function" ? ssPartner(idx) : -1, idx].filter(i => i >= 0 && canFeel(i) && itemDone(S.active.items[i]) && !S.active.items[i].feel);
  // After the very last lift there's no rest timer to ask from, so a small panel asks by itself.
  function feelPanel(q) {
    if (!q.length) return; endRest();
    const el = document.createElement("div"); el.className = "timer feelonly"; document.body.appendChild(el);
    const draw = () => { el.innerHTML = `<div class="grow"><b class="small">How did ${esc(EX[S.active.items[q[0]].id].name)} feel?</b>${feelBtns(q[0])}</div><button class="iconbtn" aria-label="Close">${I.close}</button>`;
      $(".iconbtn", el).onclick = () => el.remove();
      $$("[data-feel]", el).forEach(b => b.onclick = () => { const m = setFeel(b.dataset.feel); q.shift(); if (q.length && S.active) draw(); else { el.remove(); if (m) toast(m); } }); };
    draw();
  }

  // ---------- Finisher sets (optional) ----------
  // Extra work at the end of safe moves only: machines, cables, bands, and light dumbbell work. Never barbell lifts,
  // never with health flags, and never in a comeback or easy week. At most two moves a workout.
  const BURN_OK = ["db_curl", "hammer_curl", "ez_curl", "preacher_curl", "pushdown", "tri_kickback", "lateral_raise", "rear_delt_fly", "face_pull", "band_pull_apart", "band_row", "seated_band_row", "db_row", "chest_supported_row", "cable_row", "lat_pulldown", "leg_extension", "leg_curl", "leg_press", "chest_press_machine", "band_chest_press", "seated_band_press", "wall_pushup", "incline_pushup", "knee_pushup", "calf_raise", "glute_bridge"];
  const DROP_OK = ["db_curl", "hammer_curl", "ez_curl", "preacher_curl", "pushdown", "tri_kickback", "lateral_raise", "rear_delt_fly", "db_row", "chest_supported_row", "cable_row", "lat_pulldown", "leg_extension", "leg_curl", "chest_press_machine"];
  function burnFor(idx) {
    const A = S.active; if (!S.settings.burn || !A || Planner.cautious(P()) || A.w.comeback || comebackOn() || easyWeek() || A.week < 3) return false;
    const all = allItems(), ok = all.map((it, i) => ({ it, i })).filter(({ it, i }) => !it.time && !it.pull && !it.heavy && BURN_OK.includes(it.id) && !(A.items[i] || {}).skip).map(x => x.i).slice(-2);
    return ok.includes(idx);
  }
  function dropLb(it, rec) {
    const w = Math.max(Number(goWeight(it)) || 0, ...rec.sets.filter(s => !s.drop).map(s => Number(s.lb) || 0)); if (!w || !DROP_OK.includes(it.id)) return 0;
    const o = ownedFor(EX[it.id]), want = w * 0.7; if (o) { const L = o.list.filter(x => x <= want + 1e-9 || x < w - 1e-9 && x <= w * 0.8); return L.length ? L[L.length - 1] : 0; }
    const st = want < 15 ? 2.5 : 5, n = Math.floor(want / st) * st; return n >= st ? n : 0;
  }
  function burnBlock(it, idx, rec) {
    if (!burnFor(idx)) return "";
    const d = dropLb(it, rec), has = rec.sets.some(s => s.drop);
    return `<div class="burn">${I.flame}<span class="grow"><b>Finisher set.</b> ${has ? "After your last regular set, go straight to the lighter weight and get what you can with good form." : "On your last set, keep going past the goal for as many clean reps as you can. Stop when your form slips, and log what you got."}${d && !has && !itemDone(rec) ? `<button class="linkbtn small" data-drop="${d}">Or add a drop set at ${d} lb</button>` : ""}</span></div>`;
  }

  let timerInt = null;
  // Rest runs on the real clock, not by counting ticks. Phones can pause timers while they talk and then fire them in a burst.
  // Everything said during rest stays calm: breathing, a little water, a verse. The pep talk waits for the next set.
  const endRest = () => { clearInterval(timerInt); const el = $(".timer"); if (el) el.remove(); };
  function restTimer(secs, after, onEnd, label, feels = [], fit = null) {
    clearInterval(timerInt); let el = $(".timer");
    if (!el) { el = document.createElement("div"); el.className = "timer"; document.body.appendChild(el); }
    el.classList.toggle("between", after === null); el.classList.remove("feelonly");
    let endAt = Date.now() + secs * 1000, total = secs, shown = secs;
    const said = {}, fmt = n => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, "0")}`;
    const left = () => Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
    const RC = 2 * Math.PI * 44, ring = () => { const a = $(".tarc", el); if (a) a.style.strokeDashoffset = (RC * (1 - Math.max(0, endAt - Date.now()) / (total * 1000))).toFixed(1); };
    const draw = () => { el.innerHTML = `<div class="tring"><svg viewBox="0 0 100 100" aria-hidden="true"><circle class="ttrk" cx="50" cy="50" r="44"/><circle class="tarc" cx="50" cy="50" r="44" stroke-dasharray="${RC.toFixed(1)}" transform="rotate(-90 50 50)"/></svg><b role="timer" aria-label="Rest time left">${fmt(shown)}</b></div>
      <div class="grow tside"><div class="tlbl">Rest</div>${feels.length && S.active ? `<div class="small"><b class="fq1">How did ${esc(EX[S.active.items[feels[0]].id].name)} feel?</b></div>${feelBtns(feels[0])}` : fit && fit.ask ? `<div class="tfit">${fit.ask}</div>` : `<div class="small muted">Breathe slow and easy.</div>`}${label ? `<span class="tnext">Next: ${esc(label)}</span>` : ""}<div class="tbtns"><button class="btn small" id="t30">+30s</button><button class="btn small ghost" id="tskip">Skip</button></div></div>`; ring();
      $$("[data-feel]", el).forEach(b => b.onclick = () => { const m = setFeel(b.dataset.feel); feels = feels.slice(1); draw(); if (!feels.length && m) toast(m); });
      $$("[data-fit]", el).forEach(b => b.onclick = () => { fit.ask = `<b class="fq1">${fit.pick(b.dataset.fit)}</b>`; $(".tfit", el).innerHTML = fit.ask; });
      $("#t30", el).onclick = () => { endAt += 30000; total += 30; shown = left(); draw(); }; $("#tskip", el).onclick = () => { clearInterval(timerInt); el.remove(); if (onEnd) onEnd(true); }; };
    draw();
    timerInt = setInterval(() => {
      ring(); const t = left(); if (t === shown) return; shown = t;
      const gone = total - t, calm = cheerOn();
      if (t <= 0) { clearInterval(timerInt); el.remove(); if (navigator.vibrate) navigator.vibrate([200, 100, 200]); if (after === null) toast("Rest's up."); else { toast("Rest's up. Next set when you're ready."); say(after || "Rest's up. Next set when you're ready."); } if (onEnd) onEnd(false); return; }
      if (t <= 10 && t > 3 && !said.ten) { said.ten = 1; say("10 seconds. Shake out your hands and get set."); }
      else if (calm && total >= 40 && gone >= Math.floor(total / 2) && t > 15 && !said.mid) { said.mid = 1; said.breath = 1; say(restCheer()); }
      else if (calm && total >= 45 && gone >= 12 && t > 25 && !said.breath) { said.breath = 1; say(pickCheer("breathe")); }
      const b = $(".tring b", el); if (b) b.textContent = fmt(t);
    }, 250);
  }

  routes.workout = () => {
    if (!liveNow()) { const was = S.active; startSession(nextLabel(), holidayMins()); if (was && S.savedOld && S.savedOld.id === was.id) toast(`Your workout from ${fmtDate(was.date)} is saved. Here's your next one.`); }
    const A = S.active, w = A.w, p = P();
    const all = w.items.concat(w.pullup ? [w.pullup] : []);
    const v = Faith.pick("workout", Faith.dayIndex() + 3);
    const seated = (p.limits || []).includes("seated") || !!w.seated;
    const focus = S.settings.focus !== false, steps = all.length + (w.cardio ? 1 : 0) + 2;
    // The safety list and the warm up start open for somebody's first few workouts, then fold down to one line each.
    const newish = S.sessions.filter(s => s.type === "strength").length < 3, warmL = seated ? Planner.WARMUP_SEATED : Planner.WARMUP;
    app.innerHTML = `${header(wName(A), (A.short ? A.short + " minute version, " : "") + "Week " + A.week + ", phase " + Planner.phaseFor(A.week), { back: "#/today", noGear: true })}
      <div class="wprog" id="wprog"></div><div class="wdots" id="wdots" aria-hidden="true"></div><div class="livebar" id="livebar" hidden></div>
      <div class="wsteps${focus ? " focus" : ""}" id="wsteps">
      <section class="wstep" data-step="0"><div class="card wready">
        <div class="wrhead"><h2>Get ready</h2><span class="small muted">${all.length} exercises, about ${A.short || A.mins || S.plan.minutes || 30} min</span></div>
        ${A.items.some(r => r.sets.some(x => x.done)) ? "" : `<div class="shortrow">${A.short ? `<span class="small muted">Trimmed to about ${A.short} minutes.</span><button class="linkbtn small" id="fullw">Back to the full workout</button>` : `${A.custom || A.away ? `<button class="linkbtn small" id="planw">Do my plan workout instead</button>` : `<button class="btn small ghost" id="shortw">${I.clock} Short on time?</button>`}`}<button class="btn small ghost" id="myw">${I.dumbbell} My workouts</button></div>`}
        ${A.away ? `<p class="small muted" style="margin:0 0 10px">Built around what you picked: ${esc(awayTxt(A.away))}.</p>` : ""}
        <details class="wrow wstop"${newish ? " open" : ""}><summary><b>Stop for chest pain, dizziness, or sharp pain</b></summary><p class="small"><b>Stop if you feel</b> chest pain or pressure, dizziness, unusual shortness of breath, a racing or irregular heartbeat, or sharp joint pain. Call 911 for chest pain.</p></details>
        ${p.limitNote ? `<div class="banner info small"><b>Your note:</b> ${esc(p.limitNote)}</div>` : ""}
        ${S.settings.superset && !w.comeback && w.items.length > 1 ? `<div class="banner info small"><b>Supersets are on.</b> Exercises 1 and 2 go back to back with no rest between them, then you rest. Same for 3 and 4. Turn it off in Settings, Workouts.</div>` : ""}
        ${easyWeek() && !w.comeback ? `<div class="banner info small"><b>Easy week.</b> Every 6th week on Serious lifting, the weights drop about 10%. Same moves, crisp reps, nothing grinding. You'll be back to full weight next week.</div>` : ""}
        ${w.comeback ? `<div class="banner info small"><b>Comeback week.</b> 2 sets of everything, lighter than usual. Finish feeling like you could do more.</div>` : ""}
        <details class="wrow wwarm" id="wwarm"${(focus || newish) && A.warm.length < warmL.length ? " open" : ""}><summary><b>Warm up, about ${w.warmupMinutes} min</b><span class="small muted" id="wwarmn"></span></summary><button class="btn small ghost" id="warmall">${I.check} Check them all off</button>${warmL.map((x, i) => `<label class="check"><input type="checkbox" data-warm="${i}" ${A.warm.includes(i) ? "checked" : ""}><span>${esc(x)}</span></label>`).join("")}</details>
        ${S.settings.faith ? `<details class="wrow"><summary><b>Pray before you start</b></summary><p class="wpray">${esc(PRAYERS.before)}</p></details>` : ""}
        ${canSpeak ? `<div class="wrow wvoice"><label class="check"><input type="checkbox" id="vcoach" ${S.settings.voice ? "checked" : ""}><span><b>Voice coach</b></span></label><div class="row wrap" id="vmore" ${S.settings.voice ? "" : "hidden"}><button class="btn small ghost" id="vtest">Test voice</button><a class="small" href="#/settings/voice">Change voice and encouragement</a></div></div>` : ""}
        ${focus ? `<button class="btn primary block big" id="wstart">${I.play} ${A.items.some(r => r.sets.some(x => x.done)) ? "Pick up where I left off" : "Start workout"}</button>` : ""}
      </div></section>
      ${all.map((it, idx) => `<section class="wstep" data-step="${idx + 1}">${exCard(it, idx, it.pull || (idx === w.items.length && w.pullup))}</section>`).join("")}
      ${w.cardio ? `<section class="wstep" data-step="${all.length + 1}"><div class="ex" id="cardioCard"><div class="ex-top"><button class="ex-hero" data-vid="${EX[w.cardio.id].videos[0].id}" data-ex="${w.cardio.id}" style="--pc:${pat(EX[w.cardio.id])[1]}"><img loading="lazy" src="${thumbHQ(EX[w.cardio.id].videos[0].id)}" alt=""><span class="play">${I.play}</span></button>
        <div class="ex-ttl"><span class="pill">Finisher</span><h3 style="margin-top:6px">${esc(EX[w.cardio.id].name)}</h3><div class="small muted">${esc(w.cardio.note)}</div></div></div><div class="ex-body">${(() => { const c = cardioPlan(w.cardio); return c ? `<button class="btn primary block" id="cardioGo" style="margin:4px 0 10px">${I.clock} ${esc(c.label)}</button>` : ""; })()}${tips(EX[w.cardio.id])}
        <label class="check"><input type="checkbox" id="cardioDone" ${A.cardioDone ? "checked" : ""}><span>Done</span></label></div></div></section>` : ""}
      <section class="wstep" data-step="${steps - 1}">
      <div class="card"><h3>Cool down</h3><ul class="small" style="padding-left:20px;margin:0">${Planner.COOLDOWN.map(x => `<li>${esc(x)}</li>`).join("")}</ul><button class="btn small ghost block" data-stretch style="margin-top:10px">${I.heart} Guided stretch</button></div>
      ${verseCard(v, "Keep going")}
      <button class="btn primary block big" id="finish">${I.check} Finish workout</button>
      ${A.custom ? "" : `<button class="btn block" id="quick2" style="margin-top:10px">Did this one already without the app? Log it as done</button>`}
      <button class="btn ghost block" id="discard" style="margin-top:10px">Discard this workout</button>
      </section></div>
      <button class="linkbtn small wmode" id="wmode">${focus ? "Show the whole workout on one page" : "Show one exercise at a time"}</button>
      <div class="wnext-space"></div><div class="wnext" id="wnext" role="region" aria-label="Next exercise"></div>`;
    bindSession();
  };

  const PROG_ICON = { "": I.bolt, my_gear: I.flame, fullbody_pullup: I.dumbbell, chair_start: I.heart, grandkid_ready: I.group, walk_with_me: I.walk };
  const itemDone = rec => rec.skip || rec.sets.every(s => s.done);

  // On the whole workout page, a finished exercise folds down to one line. This holds the ones they want left open.
  const openDone = new Set(), doneKey = idx => `${S.active.id}:${idx}`;
  const doneLine = rec => { const n = rec.sets.length, lb = Math.max(0, ...rec.sets.map(x => Number(x.lb) || 0)); return `${n} ${n === 1 ? "set" : "sets"} done${lb ? `, ${lb} lb` : ""}`; };
  function tuckDone(idx) {
    const A = S.active, card = A && $(`.ex[data-idx="${idx}"]`);
    if (!card || isFocus() || !A.items[idx] || !itemDone(A.items[idx]) || A.items[idx].skip || card.classList.contains("tucked")) return;
    const step = card.closest(".wstep"), next = step && step.nextElementSibling, r = card.getBoundingClientRect(), was = next && next.getBoundingClientRect().top;
    // What they're looking at stays put while the finished one folds.
    document.documentElement.style.overflowAnchor = "none";
    openDone.delete(doneKey(idx)); card.classList.add("tucked"); card.classList.remove("reopen");
    const b = $(".exdone", card); b.setAttribute("aria-expanded", "false"); $(".dl", b).textContent = doneLine(A.items[idx]);
    if (next && r.bottom < innerHeight * 0.45) scrollBy({ top: next.getBoundingClientRect().top - was, behavior: "instant" });
    else if (r.top < 80) scrollBy({ top: card.getBoundingClientRect().top - 80, behavior: "instant" });
  }
  function exCard(it, idx, isPull) {
    const ex = EX[it.id]; const rec = S.active.items[idx]; const vid = ex.videos[0];
    if (rec.skip) return `<div class="ex skipped" data-idx="${idx}"><div class="ex-head row between"><div><span class="pill">Skipped today${rec.skipWhy && SKIP_WHY[rec.skipWhy] ? ", " + esc(SKIP_WHY[rec.skipWhy].toLowerCase()) : ""}</span><h3 style="margin-top:6px">${esc(ex.name)}</h3></div><button class="btn small ghost" data-unskip>Undo</button></div></div>`;
    const fin = itemDone(rec), whole = S.settings.focus === false, open = fin && openDone.has(doneKey(idx));
    return `<div class="ex${fin ? " complete" : ""}${fin && whole ? (open ? " reopen" : " tucked") : ""}" data-idx="${idx}">
      ${whole ? `<button class="exdone" data-tuck aria-expanded="${open}"><span class="dk">${I.check}</span><span class="grow"><b>${esc(ex.name)}</b><span class="small muted dl">${doneLine(rec)}</span></span><i class="chev"></i></button>` : ""}
      <div class="ex-top"><button class="ex-hero" data-vid="${vid.id}" data-ex="${ex.id}" style="--pc:${pat(ex)[1]}" aria-label="Play video: ${esc(vid.title)}"><img loading="lazy" src="${thumbHQ(vid.id)}" alt=""><span class="play">${I.play}</span>
        ${isPull ? "" : `<span class="num">${idx + 1}</span>`}<span class="donebadge">${I.check}</span></button>
      <div class="ex-ttl">${chip(ex)}${ssTag(idx) ? ` <span class="pill sspill">${ssTag(idx)}</span>` : ""}<h3 style="margin-top:6px">${esc(ex.name)}</h3><div class="small"><b>${it.sets} sets of ${esc(repsTxt(it))}</b><span class="muted">, rest </span><button class="linkbtn small resttxt" data-restset aria-label="Change rest time">${esc(restTxt(it))}</button></div></div></div>
      <div class="ex-head">${goalLine(ex.id)}${exNote(ex.id) ? `<button class="exnote" data-note aria-label="Edit your note">${I.log}<span>${esc(exNote(ex.id))}</span></button>` : ""}
      ${warmBlock(it)}${burnBlock(it, idx, rec)}${it.why ? `<div class="gearfor">${I.plus}<span>${esc(it.why)}</span></div>` : ""}
      ${it.play ? `<div class="playfor">${I.heart}<span><b>For the grandkids:</b> ${esc(it.play)}</span></div>` : ""}${it.gear ? `<div class="gearfor">${I.dumbbell}<span>Using your ${esc(it.gear)}</span></div>` : ""}
      ${(() => { const t = helpTip(it) || weightTip(it); if (t) return `<div class="wtip${t.up ? " up" : ""}">${t.up ? I.up : ""}<span>${esc(t.text)}</span></div>`;
        const n = !rec.sets.some(x => x.done) && nextStep(it);
        if (n) return `<div class="wtip up">${I.up}<span class="grow">${esc(n.text)}${n.id ? `<span class="row wrap stepbtns"><button class="btn small primary" data-stepup="${n.id}">Try ${esc(EX[n.id].name)}</button><button class="btn small ghost" data-stepno>Not yet</button></span>` : ""}</span></div>`;
        const ft = firstText(it);
        if (ft) return `<div class="wtip">${I.dumbbell}<span>${ft.split(/(?<=\.)\s+/).map(x => `<span>${esc(x)}</span>`).join(" ")}</span></div>${startWords(ex) ? `<div class="small muted" style="margin-top:6px">${esc(startWords(ex))}</div>` : ""}`;
        return `<div class="small muted" style="margin-top:4px">${it.start ? "<b>Start with:</b> " + esc(it.start) : esc(ex.start)}</div>`; })()}</div>
      <div class="ex-body">
      ${helpRow(rec, idx)}<div class="sets"><div class="sethdr"><span>Set</span><span>${it.time ? "Seconds" : "Reps"}</span><span>${BANDED.includes(ex.id) ? "" : "Weight lb"}</span><span>Done</span></div>
      ${rec.sets.map((s, si) => `<div class="set${s.drop ? " dropset" : ""}"><span class="n">${s.drop ? "Drop" : si + 1}</span>
        <input type="number" inputmode="numeric" aria-label="Set ${si + 1} ${it.time ? "seconds" : "reps"}" data-f="reps" data-s="${si}" value="${esc(s.reps)}" placeholder="${s.drop || (burnFor(idx) && si === rec.sets.length - 1) ? "max" : esc(String(it.time || it.reps).split(" ")[0])}">
        ${BANDED.includes(ex.id) ? `<span class="small muted" style="text-align:center">with band</span>` : `<input type="number" inputmode="decimal" aria-label="Set ${si + 1} weight" data-f="lb" data-s="${si}" value="${esc(s.lb)}" placeholder="${fillWeight(it) || "0"}">`}
        <button class="done ${s.done ? "on" : ""}" data-done="${si}" aria-label="Mark set ${si + 1} done" aria-pressed="${s.done}">${I.check}</button></div>`).join("")}
      </div>
      <div class="firstw" data-first hidden></div><div class="feelwrap">${feelRow(idx)}</div>
      ${holdPlan(it) ? `<button class="btn small block primary" data-hold style="margin-top:6px">${I.clock} Start ${holdPlan(it).secs} second hold${holdPlan(it).sides > 1 ? ", each side" : ""}</button>` : ""}
      <button class="btn small block alldone" data-alldone style="margin-top:6px">${I.check} All sets done</button>
      <div class="row" style="margin-top:6px"><button class="btn small ghost grow" data-skipit>Skip</button><button class="btn small ghost grow" data-adjust>Swap</button><button class="btn small ghost grow" data-more aria-expanded="false">More</button></div>
      <div class="exmore" hidden>
      <div class="setctl"><button class="btn small ghost" data-setless ${rec.sets.length > 1 ? "" : "disabled"} aria-label="Remove a set">- Set</button><button class="btn small ghost" data-setmore ${rec.sets.length < 10 ? "" : "disabled"} aria-label="Add a set">+ Set</button><button class="btn small ghost" data-note>${exNote(ex.id) ? "Edit note" : "Add note"}</button></div>
      <button class="btn small block ghost" data-hist>${I.log} History</button>
      ${formOk(ex.id) ? `<button class="btn small block ghost" data-form="${ex.id}" style="margin-top:6px">${I.coach} Check my form with the camera${FORM_EVERYONE ? "" : ` <span class="pill">Beta</span>`}</button>` : ""}
      ${ex.videos[1] ? `<button class="linkbtn small" data-vid="${ex.videos[1].id}" data-ex="${ex.id}">${I.play} Another demo from ${esc(ex.videos[1].ch)}</button>` : ""}${tips(ex)}</div>
      </div></div>`;
  }

  function updateProgress() {
    const A = S.active; if (!A || !$("#wprog")) return;
    const total = A.items.length + (A.w.cardio ? 1 : 0);
    const done = A.items.filter(itemDone).length + (A.w.cardio && A.cardioDone ? 1 : 0);
    const pct = Math.round(done / Math.max(1, total) * 100);
    $("#wprog").innerHTML = `<div class="bar" role="progressbar" aria-label="Workout progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><i style="width:${pct}%"></i></div>`;
    if ($("#wwarmn")) { const n = $$("[data-warm]").length; $("#wwarmn").textContent = A.warm.length === n ? "Done" : `${A.warm.length} of ${n}`; }
    if (isFocus()) return drawStepNav();
    // The bottom bar: one tap to the exercise that's up next, or to Finish when everything's checked off.
    const nb = $("#wnext"); if (!nb) return;
    const i = nextOpen(0), all = A.w.items.concat(A.w.pullup ? [A.w.pullup] : []);
    let label, go;
    if (i < A.items.length) { const started = A.items[i].sets.some(x => x.done); label = `${started ? "Keep going" : "Next up"}: ${esc(EX[all[i].id].name)}`; go = `.ex[data-idx="${i}"]`; }
    else if (A.w.cardio && !A.cardioDone) { label = `Next up: ${esc(EX[A.w.cardio.id].name)}`; go = "#cardioCard"; }
    else { label = "Everything's checked off"; go = null; }
    nb.innerHTML = `<div class="grow"><b>${label}</b><span>${done} of ${total} done</span></div><button class="btn ${go ? "" : "primary"}" id="wnextgo">${go ? "Go" : "Finish"}</button>`;
    $("#wnextgo").onclick = () => { if (!go) return $("#finish").click(); const el = $(go); if (el) el.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }); };
  }

  // ---------- One exercise at a time ----------
  // The workout is split into steps: get ready, each exercise, the finisher, and the cool down. Only the current
  // step shows. Swipe or use the bottom bar to move. Finishing an exercise moves on by itself.
  const isFocus = () => !!$("#wsteps.focus");
  const stepCount = () => $$("#wsteps .wstep").length;
  const stepOf = idx => idx + 1;
  function stepState(k) {
    const A = S.active, all = A.items.length;
    if (k === 0) return A.warm.length || A.items.some(r => r.sets.some(x => x.done)) ? "done" : "";
    if (k <= all) { const r = A.items[k - 1]; return r.skip ? "skip" : itemDone(r) ? "done" : r.sets.some(x => x.done) ? "part" : ""; }
    if (A.w.cardio && k === all + 1) return A.cardioDone ? "done" : "";
    return "";
  }
  function showStep(k, dir) {
    const A = S.active, n = stepCount(); k = Math.max(0, Math.min(n - 1, k));
    const prev = A.step || 0; A.step = k; save();
    $$("#wsteps .wstep").forEach(el => {
      const on = Number(el.dataset.step) === k;
      el.classList.toggle("cur", on); el.classList.remove("fwd", "back");
      if (on && dir !== "none") { void el.offsetWidth; el.classList.add(k >= prev ? "fwd" : "back"); }
    });
    window.scrollTo({ top: 0, behavior: "auto" });
    drawStepNav();
  }
  function drawStepNav() {
    const A = S.active; if (!A) return;
    const n = stepCount(), k = Math.min(A.step || 0, n - 1), all = A.w.items.concat(A.w.pullup ? [A.w.pullup] : []);
    const dots = $("#wdots");
    if (dots) dots.innerHTML = Array.from({ length: n }, (_, i) => `<i class="${stepState(i)}${i === k ? " cur" : ""}"></i>`).join("");
    const nb = $("#wnext"); if (!nb) return;
    const name = i => i === 0 ? "Get ready" : i <= all.length ? EX[all[i - 1].id].name : A.w.cardio && i === all.length + 1 ? EX[A.w.cardio.id].name : "Cool down and finish";
    const last = k >= n - 1;
    nb.innerHTML = `<button class="btn ghost wback" id="wprev" ${k === 0 ? "disabled" : ""} aria-label="Back">${I.back}</button>
      <div class="grow"><b>${esc(name(k))}</b><span>Step ${k + 1} of ${n}${last ? "" : ". Next: " + esc(name(k + 1))}</span></div>
      <button class="btn ${last || (k > 0 && stepState(k) === "done") ? "primary" : ""}" id="wnextgo">${last ? "Finish" : k === 0 ? "Start" : "Next"}</button>`;
    $("#wprev").onclick = () => showStep(k - 1);
    $("#wnextgo").onclick = () => last ? $("#finish").click() : showStep(k + 1);
  }
  // After an exercise is finished, move on to the next one that still needs doing.
  let advT = null;
  function autoAdvance() {
    if (!isFocus()) return;
    clearTimeout(advT);
    advT = setTimeout(() => {
      const A = S.active; if (!A || !isFocus() || $(".modal-bg") || $(".holdt") || $(".fc")) return;
      const i = nextOpen(0);
      showStep(i < A.items.length ? stepOf(i) : A.w.cardio && !A.cardioDone ? A.items.length + 1 : stepCount() - 1);
    }, 900);
  }
  function bindSteps() {
    const box = $("#wsteps"); if (!box) return;
    const A = S.active;
    if ($("#wstart")) $("#wstart").onclick = () => { const i = nextOpen(0); showStep(i < A.items.length ? stepOf(i) : 1); if (S.settings.voice && i < A.items.length) sayItem(i, "Let's go."); };
    $("#wmode").onclick = () => { S.settings.focus = !isFocus(); save(); routes.workout(); };
    if (!isFocus()) return;
    // Swipe left or right to move between steps. Ignore swipes that start on something you type in or drag.
    let sx = 0, sy = 0, ok = false;
    box.addEventListener("touchstart", e => { const t = e.touches[0]; sx = t.clientX; sy = t.clientY; ok = !e.target.closest("input, textarea, select, .ex-hero, .timer, details summary"); }, { passive: true });
    box.addEventListener("touchend", e => {
      if (!ok || $(".modal-bg")) return; const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
      if (Math.abs(dx) > 70 && Math.abs(dy) < 60) showStep((A.step || 0) + (dx < 0 ? 1 : -1));
    }, { passive: true });
    let k = A.step;
    if (k == null) { const i = nextOpen(0); k = A.items.some(r => r.sets.some(x => x.done)) ? (i < A.items.length ? stepOf(i) : stepCount() - 1) : 0; }
    showStep(k, "none");
  }

  // ---------- Working out together ----------
  // While a workout is open, approved members who share workouts send a small status now and then.
  // Partners working out at the same time show up in a strip at the top, with a cheer button.
  let liveT = null, liveSent = "", liveSentAt = 0, liveData = null, liveCheered = {};
  const liveOn = () => S.settings.together !== false && !!S.community.token && isApproved() && !!(S.community.user && S.community.user.share_workouts);
  function liveState() {
    const A = S.active; if (!A) return null;
    const all = A.w.items.concat(A.w.pullup ? [A.w.pullup] : []), i = nextOpen(0);
    const sets = A.items.reduce((n, r) => n + r.sets.filter(x => x.done).length, 0), total = A.items.reduce((n, r) => n + (r.skip ? 0 : r.sets.length), 0);
    return { title: A.custom ? "Their own workout" : "Workout " + A.label, ex: i < all.length ? EX[all[i].id].name : A.w.cardio && !A.cardioDone ? EX[A.w.cardio.id].name : "Cooling down", step: Math.min(i, all.length) + 1, of: all.length, sets, total, mins: Math.round((Date.now() - (A.startedAt || Date.now())) / 6e4) };
  }
  async function liveTick() {
    if (!S.active || !location.hash.startsWith("#/workout")) return liveStop();
    const st = liveState(), key = JSON.stringify({ ...st, mins: 0 });
    try {
      if (key !== liveSent || Date.now() - liveSentAt > 60000) { await api("live_set", { state: st }); liveSent = key; liveSentAt = Date.now(); }
      const A = S.active, r = await api("live_get", { since: Math.floor((A.startedAt || Date.now()) / 1000) });
      liveData = r;
      const seen = A.cheersSeen || 0, fresh = r.cheers.filter(c => c.id > seen);
      if (fresh.length) {
        A.cheersSeen = fresh[fresh.length - 1].id; save(false);
        const c = fresh[fresh.length - 1];
        toast(`${c.display} is cheering you on.`); buzz([40, 80, 40]); say(`${c.display} is cheering you on.`);
      }
      drawLive();
    } catch (e) { /* Offline or signed out. The workout works the same without it. */ }
  }
  function drawLive() {
    const box = $("#livebar"), r = liveData; if (!box || !r) return;
    if (!r.partners) { box.hidden = true; return; }
    box.hidden = false;
    if (r.live.length) {
      box.innerHTML = r.live.map(l => { const sent = liveCheered[l.pair] && Date.now() - liveCheered[l.pair] < 120000;
        return `<div class="liverow"><span class="livedot" aria-hidden="true"></span><div class="grow"><b>${esc(l.display)}</b> is working out too<div class="tiny muted">${esc(l.state.ex)}, exercise ${l.state.step} of ${l.state.of}. ${l.state.sets} of ${l.state.total} sets done.</div></div><button class="btn small ${sent ? "ghost" : "primary"}" data-livecheer="${l.pair}" data-name="${esc(l.display)}" ${sent ? "disabled" : ""}>${sent ? "Cheered" : I.heart + " Cheer"}</button></div>`; }).join("");
    } else {
      box.innerHTML = `<div class="liverow"><span class="livedot off" aria-hidden="true"></span><div class="grow small">${S.active && S.active.invited ? "Your partners know you're working out. If they start, you'll see them here." : "None of your partners are working out right now."}</div>${S.active && S.active.invited ? "" : `<button class="btn small ghost" id="liveinv">Invite them</button>`}</div>`;
    }
    $$("[data-livecheer]", box).forEach(b => b.onclick = async () => {
      b.disabled = true;
      try { await api("partner_send", { id: b.dataset.livecheer, kind: "cheer", body: "Cheering you on from my own workout. Keep going." }); liveCheered[b.dataset.livecheer] = Date.now(); buzz(25); toast(`Cheer sent to ${b.dataset.name}.`); drawLive(); }
      catch (e) { b.disabled = false; toast(e.message); }
    });
    if ($("#liveinv", box)) $("#liveinv", box).onclick = async e => {
      e.target.disabled = true;
      try { const x = await api("live_invite"); S.active.invited = 1; save(false); toast(x.sent ? "Invite sent. If they join, you'll see them here." : "Invite saved. Your partners don't have notifications on, so let them know."); drawLive(); }
      catch (err) { e.target.disabled = false; toast(err.message); }
    };
  }
  function liveStart() {
    clearInterval(liveT); liveT = null;
    if (!liveOn() || !S.active) return;
    liveTick(); liveT = setInterval(liveTick, 15000);
  }
  function liveStop() {
    if (liveT) { clearInterval(liveT); liveT = null; if (liveOn()) api("live_set", { off: 1 }).catch(() => {}); }
    liveSent = ""; liveData = null;
  }

  function fillReps(idx, s) {
    const all = S.active.w.items.concat(S.active.w.pullup ? [S.active.w.pullup] : []);
    const hp = holdPlan(all[idx]);
    if (!s.reps) s.reps = hp ? String(hp.secs) : String(all[idx].time || all[idx].reps).match(/\d+/)?.[0] || "";
    // A blank weight means they used the same weight as last time. Save it, so their progress history stays complete.
    if (!s.lb && !all[idx].time && !BANDED.includes(all[idx].id)) { const w = fillWeight(all[idx]); if (w) s.lb = String(w); }
  }

  function swapInSession(idx, newId) {
    const A = S.active; const all = A.w.items.concat(A.w.pullup ? [A.w.pullup] : []); const it = all[idx]; const nx = EX[newId]; const rec = A.items[idx];
    it.id = nx.id; delete it.time; delete it.reps; Object.assign(it, nx.dose.time ? { time: nx.dose.time } : { reps: nx.dose.reps });
    rec.id = nx.id; rec.skip = false; delete rec.feel; delete rec.help; delete it.why; rec.sets = rec.sets.filter(s => !s.drop); it.sets = rec.sets.length; delete rec.skipWhy; rec.sets.forEach(s => { s.reps = ""; s.lb = ""; s.done = false; });
  }

  function bindSession() {
    const A = S.active;
    if ($("#shortw")) $("#shortw").onclick = () => {
      const full = S.plan.minutes || 30, opts = [10, 15, 20, 30].filter(m => m < full);
      if (!opts.length) return toast("Your workouts are already short. Even half of one counts.");
      modal(`<h2>Short on time?</h2><p class="small muted">Pick how long you've got. You'll keep the first big moves, do fewer sets, and get a shorter finisher. Something always beats nothing.</p>
        <div style="display:grid;gap:8px">${opts.map(m => `<button class="btn block" data-sm="${m}">${I.clock} About ${m} minutes</button>`).join("")}</div>
        <button class="btn ghost block" data-close style="margin-top:10px">Never mind</button>`, (bg, close) => {
        $$("[data-sm]", bg).forEach(b => b.onclick = () => { const m = Number(b.dataset.sm); startSession(A.label, m); close(); toast(`Trimmed to about ${m} minutes. Let's go.`); render(); });
      });
    };
    if ($("#myw")) $("#myw").onclick = () => myWorkoutsModal();
    if ($("#planw")) $("#planw").onclick = () => { startSession(nextLabel(), holidayMins()); toast("Back to your plan."); render(); };
    if ($("#fullw")) $("#fullw").onclick = () => { startSession(A.label); toast("Back to your full workout."); render(); };
    const warmBoxes = $$("[data-warm]"), warmFold = () => { if (A.warm.length === warmBoxes.length && $("#wwarm")) $("#wwarm").open = false; };
    warmBoxes.forEach(b => b.onchange = () => { const i = Number(b.dataset.warm); A.warm = b.checked ? [...new Set([...A.warm, i])] : A.warm.filter(x => x !== i); save(); updateProgress(); warmFold(); });
    if ($("#warmall")) $("#warmall").onclick = () => { A.warm = warmBoxes.map(b => Number(b.dataset.warm)); warmBoxes.forEach(b => { b.checked = true; }); save(); updateProgress(); warmFold(); };
    const bindCard = card => {
      const idx = Number(card.dataset.idx); const rec = A.items[idx];
      // Redraw just this exercise, so the page doesn't jump and a running rest timer keeps going.
      const redraw = () => {
        const all = A.w.items.concat(A.w.pullup ? [A.w.pullup] : []), it = all[idx], open = !!$("details.tips[open]", card), more = $(".exmore", card) && !$(".exmore", card).hidden;
        const box = document.createElement("div"); box.innerHTML = exCard(it, idx, it.pull || (idx === A.w.items.length && A.w.pullup));
        const nu = box.firstElementChild; card.replaceWith(nu); if (open && $("details.tips", nu)) $("details.tips", nu).open = true;
        if (more && $(".exmore", nu)) { $(".exmore", nu).hidden = false; $("[data-more]", nu).setAttribute("aria-expanded", "true"); }
        bindCard(nu); $$("[data-vid]", nu).forEach(b => b.onclick = () => playVideo(b.dataset.vid, b.dataset.ex)); updateProgress();
      };
      const setCount = n => { const it = A.w.items.concat(A.w.pullup ? [A.w.pullup] : [])[idx]; it.sets = n; };
      if ($("[data-setmore]", card)) $("[data-setmore]", card).onclick = () => { if (rec.sets.length >= 10) return; clearTimeout(advT); rec.sets.push({ reps: "", lb: "", done: false }); setCount(rec.sets.length); save(); redraw(); };
      if ($("[data-setless]", card)) $("[data-setless]", card).onclick = () => {
        if (rec.sets.length <= 1) return;
        let i = rec.sets.length - 1; while (i >= 0 && rec.sets[i].done) i--;
        if (i < 0) return toast("Every set is checked off. Uncheck one first to remove it.");
        rec.sets.splice(i, 1); setCount(rec.sets.length); save(); redraw();
        if (itemDone(rec)) { clearMid(); stopHold(); buzz([30, 60, 30]); exerciseRest(idx); autoAdvance(); }
      };
      $$("[data-note]", card).forEach(b => b.onclick = () => noteModal(rec.id, redraw));
      if ($("[data-restset]", card)) $("[data-restset]", card).onclick = () => restModal(() => { const all = A.w.items.concat(A.w.pullup ? [A.w.pullup] : []); $$(".ex[data-idx]").forEach(c => { const t = $(".resttxt", c); if (t) t.textContent = restTxt(all[c.dataset.idx]); }); });
      const bindFeel = () => $$("[data-feel]", card).forEach(b => b.onclick = () => { const m = setFeel(b.dataset.feel); if (m) toast(m); });
      if ($("[data-tuck]", card)) $("[data-tuck]", card).onclick = e => {
        if (!card.classList.contains("tucked")) return tuckDone(idx);
        openDone.add(doneKey(idx)); card.classList.remove("tucked"); card.classList.add("reopen"); e.currentTarget.setAttribute("aria-expanded", "true");
      };
      // Fold this one once there's nothing left to answer, and any earlier ones once they've moved on.
      const foldDone = () => { if (isFocus()) return; A.items.forEach((r, i) => { if (i !== idx && itemDone(r) && !openDone.has(doneKey(i))) tuckDone(i); });
        if (itemDone(rec) && (!canFeel(idx) || rec.feel)) setTimeout(() => { if (S.active === A) tuckDone(idx); }, 700); };
      const refresh = () => { foldDone(); if (!itemDone(rec)) { card.classList.remove("reopen"); openDone.delete(doneKey(idx)); } card.classList.toggle("complete", itemDone(rec)); const f = $(".feelwrap", card); if (f) { f.innerHTML = feelRow(idx); bindFeel(); } updateProgress(); };
      bindFeel();
      $$("[data-bandhelp]", card).forEach(b => b.onclick = () => { rec.help = Number(b.dataset.bandhelp); save(); buzz(20);
        $$("[data-bandhelp]", card).forEach(x => { const on = x === b; x.classList.toggle("on", on); x.setAttribute("aria-pressed", on); }); });
      if ($("[data-drop]", card)) $("[data-drop]", card).onclick = e => { rec.sets.push({ reps: "", lb: e.currentTarget.dataset.drop, done: false, drop: true }); setCount(rec.sets.length); save(); redraw(); };
      $$("input[data-f]", card).forEach(inp => inp.oninput = () => { rec.sets[inp.dataset.s][inp.dataset.f] = inp.value; save(); });
      // A lift they're new to asks how the weight was after each set, until it's right.
      const fitPick = k => {
        const itm = allItems()[idx], lb = k === "right" ? 0 : firstMove(itm, rec, k), last = [...rec.sets].reverse().find(x => x.done && !x.drop), had = Number(last && last.lb) || 0, now = k === "right" ? had : lb;
        buzz(20); rec.fit = k;
        if (now) rec.sets.forEach((s, si) => { if (s.done || s.drop) return; s.lb = String(now); const inp = $(`input[data-f=lb][data-s="${si}"]`, card); if (inp) inp.value = s.lb; });
        const said = k === "right" ? "Good. Stay right there." : lb === had ? (k === "heavy" ? "That's as light as this one goes. Do fewer reps, or tap Swap for an easier move." : "That's the heaviest you have. Add a rep or two instead.") : `Next set, try ${lb} lb.`;
        save(); const el = $("[data-first]", card); if (el) { el.innerHTML = `<b class="small">${said}</b>`; el.hidden = false; }
        return said;
      };
      const drawFirst = () => {
        const el = $("[data-first]", card); if (!el) return;
        const h = firstAsk(allItems()[idx], rec); el.innerHTML = h; el.hidden = !h;
        $$("[data-fit]", el).forEach(b => b.onclick = () => { const m = fitPick(b.dataset.fit), n = $(".timer .tfit"); if (n) n.innerHTML = `<b class="fq1">${m}</b>`; });
      };
      drawFirst();
      $$("[data-done]", card).forEach(btn => btn.onclick = () => {
        const s = rec.sets[btn.dataset.done]; s.done = !s.done; A.at = Date.now(); clearMid(); stopHold();
        if (s.done) { fillReps(idx, s); $(`input[data-f=reps][data-s="${btn.dataset.done}"]`, card).value = s.reps; const lbIn = $(`input[data-f=lb][data-s="${btn.dataset.done}"]`, card); if (lbIn && s.lb) lbIn.value = s.lb; }
        btn.classList.toggle("on", s.done); btn.setAttribute("aria-pressed", s.done); save(); refresh(); drawFirst();
        const itP = A.w.items.concat(A.w.pullup ? [A.w.pullup] : [])[idx];
        const restS = restSecs(itP && itP.heavy ? 150 : Planner.phaseFor(A.week) === 1 ? 75 : 60), name = EX[rec.id].name, doneN = rec.sets.filter(x => x.done).length;
        const nd = s.done && !s.drop && rec.sets.findIndex(x => x.drop && !x.done), drop = nd > 0 && rec.sets.every(x => x.drop || x.done);
        if (drop) { endRest(); toast(`Now drop to ${rec.sets[nd].lb} lb and keep going. No rest.`); say(`Now drop to ${rec.sets[nd].lb} pounds and keep going. No rest.`); }
        const ss = drop || (s.done && ssAfterSet(idx, restS));
        if (!ss && s.done && !itemDone(rec)) {
          const last = cheerOn() && doneN + 1 === rec.sets.length;
          restTimer(restS, last ? `Rest's up. ${pickCheer("lastset").replace("{n}", name)}` : `Rest's up. Set ${doneN + 1} of ${name}. Go when you're ready.`, skipped => midSetCue(idx, skipped ? 20 : 25), "", [], { ask: firstAsk(itP, rec), pick: fitPick });
          say(`Set ${doneN} done. ${cheerOn() ? pickCheer("setdone") : ""} Rest ${restS} seconds.`);
        }
        if (s.done) buzz(itemDone(rec) ? [30, 60, 30] : 25);
        if (s.done) prCheck(rec, s);
        if (!ss && itemDone(rec)) { exerciseRest(idx); autoAdvance(); }
        else if (isFocus()) drawStepNav();
      });
      if ($("[data-alldone]", card)) $("[data-alldone]", card).onclick = () => {
        A.at = Date.now(); rec.sets.forEach((s, si) => { s.done = true; fillReps(idx, s); const inp = $(`input[data-f=reps][data-s="${si}"]`, card); if (inp) inp.value = s.reps; const lbIn = $(`input[data-f=lb][data-s="${si}"]`, card); if (lbIn && s.lb) lbIn.value = s.lb; });
        $$("[data-done]", card).forEach(b => { b.classList.add("on"); b.setAttribute("aria-pressed", "true"); });
        save(); refresh(); drawFirst(); buzz([30, 60, 30]); exerciseRest(idx);
        if (isFocus()) autoAdvance();
        else { const nx = card.closest(".wstep") && card.closest(".wstep").nextElementSibling; const ex = nx && $(".ex", nx); if (ex) ex.scrollIntoView({ behavior: "smooth", block: "start" }); }
      };
      if ($("[data-adjust]", card)) $("[data-adjust]", card).onclick = () => adjustModal(rec.id, { idx });
      if ($("[data-skipit]", card)) $("[data-skipit]", card).onclick = () => skipModal(idx);
      if ($("[data-more]", card)) $("[data-more]", card).onclick = e => { const m = $(".exmore", card); m.hidden = !m.hidden; e.currentTarget.setAttribute("aria-expanded", String(!m.hidden)); };
      if ($("[data-hist]", card)) $("[data-hist]", card).onclick = () => historyModal(rec.id);
      if ($("[data-hold]", card)) $("[data-hold]", card).onclick = () => startHold(idx);
      const su = $("[data-stepup]", card);
      if (su) su.onclick = () => {
        const newId = su.dataset.stepup, old = rec.id;
        swapForGood(old, newId);
        if (!S.active) startSession(nextLabel());
        swapInSession(idx, newId); save(); toast(`Moved up to ${EX[newId].name}. Take the first set easy while you learn it.`); rerenderAt(idx);
      };
      const pm = $("[data-plates]", card); if (pm) pm.onclick = () => plateModal(Number(pm.dataset.plates) || "");
      const sn = $("[data-stepno]", card);
      if (sn) sn.onclick = () => { S.settings.stepNo = Object.assign({}, S.settings.stepNo, { [rec.id]: strengthCount() }); save(); rerenderAt(idx); };
      if ($("[data-form]", card)) $("[data-form]", card).onclick = e => openForm(e.currentTarget.dataset.form, idx);
      if ($("[data-unskip]", card)) $("[data-unskip]", card).onclick = () => { rec.skip = false; delete rec.skipWhy; save(); rerenderAt(idx); };
    };
    $$(".ex[data-idx]").forEach(bindCard);
    $$("[data-vid]").forEach(b => b.onclick = () => playVideo(b.dataset.vid, b.dataset.ex));
    if ($("#cardioGo")) $("#cardioGo").onclick = () => startCardio(A.w.cardio);
    if ($("#cardioDone")) $("#cardioDone").onchange = e => { A.cardioDone = e.target.checked; save(); updateProgress(); if (A.cardioDone) { buzz(25); autoAdvance(); } };
    $("#discard").onclick = () => { if (confirm("Discard this workout? Nothing will be saved.")) { endRest(); liveStop(); S.active = null; save(); go("#/today"); } };
    if ($("#quick2")) $("#quick2").onclick = () => quickLog(todayISO(), A.label);
    $("#finish").onclick = () => { endRest(); keepAwake(false); clearMid(); stopHold(); stopCardio(); liveStop(); if (cheerOn()) say(pickCheer("finish")); finishFlow(); };
    if ($("#vcoach")) $("#vcoach").onchange = e => { S.settings.voice = e.target.checked; save(); $("#vmore").hidden = !e.target.checked; if (S.settings.voice) { keepAwake(true); sayItem(nextOpen(0), "Voice coach is on."); } else { try { speechSynthesis.cancel(); } catch (x) {} keepAwake(false); } };
    if (S.settings.voice) keepAwake(true);
    if ($("#vtest")) $("#vtest").onclick = testVoice;
    bindSteps();
    updateProgress();
    liveStart();
  }

  function rerenderAt(idx) {
    routes.workout();
    if (isFocus()) return;
    const c = $(`.ex[data-idx="${idx}"]`); if (c) c.scrollIntoView({ block: "start" });
  }

  const SKIP_WHY = { tired: "Worn out", time: "Short on time", other: "Something else", dislike: "Didn't like it", hurt: "Didn't feel right" };
  const TIRED_OK = ["That's okay. Listening to your body is part of getting stronger.", "No shame in that. Some days the win is just showing up.", "Good call. Rest is part of the plan too.", "That's fine. You're still here, and that counts."];
  function skipModal(idx) {
    const A = S.active, rec = A.items[idx], ex = EX[rec.id];
    modal(`<h2>Skip ${esc(ex.name)}?</h2><p class="small muted">No guilt here. Tell us why, and we'll use it to make your plan fit you better.</p>
      <div class="list" style="display:grid;gap:8px;margin-top:10px">
        <button class="btn block" data-why="tired">I'm worn out</button>
        <button class="btn block" data-why="time">I'm short on time</button>
        <button class="btn block ghost" data-why="hurt">It hurts or doesn't feel right</button>
        <button class="btn block ghost" data-why="dislike">I just don't like this one</button>
        <button class="btn block ghost" data-why="other">Something else</button></div>`, (bg, close) => {
      $$("[data-why]", bg).forEach(b => b.onclick = () => {
        const why = b.dataset.why; close();
        if (why === "hurt") return adjustModal(rec.id, { idx, part: "pain" });
        if (why === "dislike") return adjustModal(rec.id, { idx, dislike: true });
        rec.skip = true; rec.skipWhy = why; save(); clearMid();
        const tiredN = A.items.filter(r => r.skip && r.skipWhy === "tired").length, left = A.items.filter(r => !itemDone(r)).length;
        const kind = why === "tired" ? TIRED_OK[Math.floor(Math.random() * TIRED_OK.length)] : "Skipped for today.";
        rerenderAt(idx); toast(kind);
        if (why === "tired" && tiredN >= 2 && left > 0) return wrapUpModal(kind);
        if (S.settings.voice) sayItem(nextOpen(0), why === "tired" ? kind : "Okay, skipping that one.");
      });
    });
  }
  function wrapUpModal(kind) {
    if (!S.active.items.some(r => r.sets.some(x => x.done))) {
      say(`${kind} Want to make today a rest day?`);
      return modal(`<h2>Make today a rest day?</h2><p class="small">You're running on empty, and that's okay. Rest, drink some water, and get good sleep tonight. Your workout will be right here tomorrow.</p>
        <div class="row" style="margin-top:12px"><button class="btn primary grow" id="wrapgo">Take a rest day</button><button class="btn ghost grow" id="wrapno">Keep going</button></div>`, (bg, close) => {
        $("#wrapgo", bg).onclick = () => { close(); S.active = null; save(); keepAwake(false); clearMid(); toast("Rest day it is. See you next time."); go("#/today"); };
        $("#wrapno", bg).onclick = () => { close(); if (S.settings.voice) sayItem(nextOpen(0), "Okay. Let's keep going."); };
      });
    }
    say(`${kind} Want to call it a day?`);
    modal(`<h2>Want to call it a day?</h2><p class="small">You're running low, and that's okay. Finishing with what you've done still counts as a workout, and it still counts toward your week.</p>
      <div class="row" style="margin-top:12px"><button class="btn primary grow" id="wrapgo">Finish with what I did</button><button class="btn ghost grow" id="wrapno">Keep going</button></div>`, (bg, close) => {
      $("#wrapgo", bg).onclick = () => { close(); S.active.items.forEach(r => { if (!itemDone(r) && !r.sets.some(x => x.done)) { r.skip = true; r.skipWhy = r.skipWhy || "tired"; } }); save(); keepAwake(false); clearMid(); finishFlow(); };
      $("#wrapno", bg).onclick = () => { close(); if (S.settings.voice) sayItem(nextOpen(0), "Okay. Let's keep going."); };
    });
  }
  // Holiday game plan: late November through New Year's Day, then a gentle January handoff.
  const HOLIDAY_TIPS = [
    ["Parties and get togethers", ["Eat a normal meal or a snack with some protein before you go. Showing up starving is how one plate turns into three.", "Fill one plate. Put veggies and protein on first, then add the one or two treats you really love. Skip the ones you can get any day of the year.", "Stand or sit away from the food table. If it's within arm's reach, you'll graze without noticing.", "Keep a glass of water or sparkling water in your hand. It keeps you hydrated and gives your hands something to do."]],
    ["Church dinners and potlucks", ["Bring a dish you know is a good choice, like a veggie tray, fruit, or a lean meat. Then there's always something you can load up on.", "Take a spoonful of the dishes you want to try. You can honor the person who made it with a taste, not a mountain.", "\"No thanks, I'm full, but it looks wonderful\" is a kind answer. Nobody's keeping score."]],
    ["Cookies, candy, and desserts", ["Pick your treats on purpose. Sit down and enjoy them slowly, without guilt.", "One cookie isn't a failure. Neither is a whole plate. Your next meal is a fresh start.", "Out of sight helps. Put the candy dish in a cabinet and the fruit bowl on the counter."]],
    ["Traveling and visiting family", ["Pack snacks for the road, like nuts, jerky, fruit, or a protein bar, so gas station food isn't your only choice.", "Stretch your legs at rest stops, or take a lap around the airport.", "The 10 minute version needs no equipment. A hotel room or a relative's living room works fine.", "After a big meal, take a walk and invite the family. It helps your blood sugar and gets everyone out of the kitchen."]],
    ["Rest and stress", ["Late nights and stress make cravings louder. Protect your sleep when you can.", "Busy weeks are when short workouts matter most. Ten minutes keeps the habit alive."]],
    ["Eating out, any time of year", ["Look at the menu before you go and decide before you're hungry.", "Choose grilled, baked, or roasted instead of fried. Ask for sauce and dressing on the side.", "Swap the fries for a side salad or vegetables.", "Restaurant portions are often two meals. Ask for a box when the food comes and set half aside.", "Drink water or unsweet tea. Sweet tea and soda add up fast.", "At a drive through, go with a grilled chicken sandwich or a small burger, and skip the combo."]]
  ];
  const seasonYear = () => { const d = new Date(todayISO() + "T12:00:00"); return d.getMonth() === 0 ? d.getFullYear() - 1 : d.getFullYear(); };
  const inHolidaySeason = () => { const t = todayISO(), y = seasonYear(); return t >= `${y}-11-20` && t <= `${y}-12-31`; };
  const holidayOn = () => !!(S.settings.holiday && S.settings.holiday.until >= todayISO());
  const holidayMins = () => S.plan && S.plan.minutes > 20 && holidayOn() ? 20 : undefined;
  function holidayOnNow() { S.settings.holiday = { season: seasonYear(), until: `${seasonYear() + 1}-01-01` }; save(); }
  function holidayCard() {
    const y = seasonYear(), t = todayISO();
    if (holidayOn()) return `<div class="card tight"><div class="row between" style="gap:10px;align-items:center"><div class="small"><b>Holiday mode is on.</b> Workouts are 20 minutes or less through New Year's Day.</div><a class="btn small ghost" href="#/holiday">Tips</a></div></div>`;
    if (inHolidaySeason() && S.settings.holidayNo !== y) return `<div class="card comeback"><div class="vlabel">Holiday game plan</div><h3>Keep moving through the holidays</h3><p class="small">Parties, travel, church dinners, and cookies on every counter. The goal between now and New Year's isn't to lose a bunch. It's to keep moving and hold on to what you've built.</p>
      <p class="small muted">Holiday mode keeps your workouts to 20 minutes or less through New Year's Day. Your full plan comes back on its own after that.</p>
      <button class="btn primary block" id="holgo">Turn on holiday mode</button>
      <div class="row" style="margin-top:8px"><a class="btn ghost grow" href="#/holiday">See the tips</a><button class="btn ghost grow" id="holno">No thanks</button></div></div>`;
    const used = S.settings.holiday && S.settings.holiday.season === y - 0 && t.slice(5, 7) === "01";
    if (used && t <= `${y + 1}-01-14` && S.settings.janSeen !== y) return `<div class="card comeback"><div class="vlabel">Happy New Year</div><h3>Your full plan is back</h3><p class="small">Holiday mode is off, and your regular workouts are back. If the last few weeks got away from you, there's no guilt here. A comeback week eases you in with 2 sets of everything.</p>
      <div class="row"><button class="btn primary grow" id="jango">Start a comeback week</button><button class="btn ghost grow" id="janok">I'm ready</button></div></div>`;
    return "";
  }
  function bindHoliday() {
    if ($("#holgo")) $("#holgo").onclick = () => { holidayOnNow(); if (S.active && !S.active.items.some(it => it.skip || it.sets.some(x => x.done))) S.active = null; toast("Holiday mode is on. Merry Christmas!"); render(); };
    if ($("#holno")) $("#holno").onclick = () => { S.settings.holidayNo = seasonYear(); save(); render(); };
    if ($("#jango")) $("#jango").onclick = () => { S.settings.janSeen = seasonYear(); S.comeback = { start: todayISO(), until: isoOf(new Date(Date.now() + 6 * 864e5)) }; if (S.active && !S.active.items.some(it => it.sets.some(x => x.done))) S.active = null; save(); toast("Comeback week is on. Welcome back."); render(); };
    if ($("#janok")) $("#janok").onclick = () => { S.settings.janSeen = seasonYear(); save(); render(); };
  }
  routes.holiday = () => {
    const season = inHolidaySeason(), on = holidayOn();
    const order = season ? HOLIDAY_TIPS : [HOLIDAY_TIPS[HOLIDAY_TIPS.length - 1], ...HOLIDAY_TIPS.slice(0, -1)];
    app.innerHTML = `${header(season ? "Holiday game plan" : "Eating out and holiday tips", "Food and health", { back: "#/food" })}
      ${season ? `<div class="card"><h3>Holiday mode</h3><p class="small muted">Keeps your workouts to 20 minutes or less through New Year's Day, then your full plan comes back on its own.</p>
        ${on ? `<button class="btn ghost block" id="holoff">Turn off holiday mode</button>` : `<button class="btn primary block" id="holon">Turn on holiday mode</button>`}</div>` : ""}
      ${order.map(([h, tips]) => `<div class="card"><h3>${esc(h)}</h3><ul class="small" style="margin:0;padding-left:20px">${tips.map(x => `<li style="margin-bottom:6px">${esc(x)}</li>`).join("")}</ul></div>`).join("")}
      ${S.settings.faith !== false ? `<div class="card"><p class="small" style="margin:0"><i>"Whether therefore ye eat, or drink, or whatsoever ye do, do all to the glory of God."</i> 1 Corinthians 10:31</p></div>` : ""}`;
    if ($("#holon")) $("#holon").onclick = () => { holidayOnNow(); toast("Holiday mode is on."); routes.holiday(); };
    if ($("#holoff")) $("#holoff").onclick = () => { S.settings.holiday = null; S.settings.holidayNo = seasonYear(); save(); toast("Holiday mode is off. Your full plan is back."); routes.holiday(); };
  };

  // Worn out on two of the last three workouts: offer an easier week before it turns into quitting.
  function tiredRecently() {
    const recent = S.sessions.filter(x => x.type === "strength").slice(-3);
    return recent.filter(x => (x.skipped || []).some(k => k.why === "tired")).length >= 2 ? recent[recent.length - 1].date : null;
  }
  function tiredCard() {
    const last = tiredRecently();
    if (!last || comebackOn() || (S.settings.tiredSeen && S.settings.tiredSeen >= last)) return "";
    return `<div class="card comeback"><div class="vlabel">You've been worn out lately</div><h3>Want an easier week?</h3>${daveCard("tired")}<p class="small">You've had to skip exercises because you were worn out in a couple of recent workouts. That usually means you need more recovery, not more grit. An easier week gives you 2 sets of everything and gentler versions, then your full plan comes back.</p>
      <p class="small muted">Sleep, water, and eating enough protein make a big difference too.</p>
      <div class="row"><button class="btn primary grow" id="tirgo">Ease up this week</button><button class="btn ghost" id="tirno">I'm okay</button></div></div>`;
  }
  function bindTired() {
    if ($("#tirgo")) $("#tirgo").onclick = () => { S.settings.tiredSeen = tiredRecently(); S.comeback = { start: todayISO(), until: isoOf(new Date(Date.now() + 6 * 864e5)) }; if (S.active && !S.active.items.some(it => it.sets.some(x => x.done))) S.active = null; save(); toast("Easier week is on. Today's workout is lighter."); render(); };
    if ($("#tirno")) $("#tirno").onclick = () => { S.settings.tiredSeen = tiredRecently(); save(); render(); };
  }

  // Modify an exercise for pain, mobility, or variety. Works inside a workout (today or from now on) and from the plan page.
  function adjustModal(id, ctx = {}) {
    const ex = EX[id]; const inWorkout = ctx.idx != null;
    const away = inWorkout && !!(S.active && S.active.away);
    let part = null, scope = !away && (ctx.dislike || !inWorkout) ? "always" : "today", dislike = !!ctx.dislike;
    // Their equipment might not work for this one: which piece, and whether that goes for everything it's used in.
    const gears = (inWorkout && away ? [] : Planner.gearOf(P(), ex)).filter(k => k !== "step"); let gear = null, wide = false;
    const mine = k => `your ${esc(Planner.gearName(k))}`;
    modal(`${chip(ex)}<h2 style="margin-top:8px">Change ${esc(ex.name)}</h2>
      ${away ? "" : inWorkout ? `<p class="lbl">Change it for</p><div class="seg" id="scope"><button class="${scope === "today" ? "on" : ""}" data-scope="today">Today only</button><button class="${scope === "always" ? "on" : ""}" data-scope="always">From now on</button></div>` : `<p class="lbl">Change it for</p><div class="seg" id="scope"><button data-scope="today">Next time only</button><button class="on" data-scope="always">From now on</button></div>`}
      ${away ? "" : `<p class="tiny muted" id="scopetx" style="margin:6px 0 0"></p>`}
      <p class="lbl">What's going on?</p>
      <div class="row wrap" id="parts" style="gap:6px"><button class="btn small ${dislike ? "ghost" : "primary"}" data-part="">Too hard, or I want something different</button>${gears.length ? `<button class="btn small ghost" data-part="gear">My equipment doesn't work for this</button>` : ""}<button class="btn small ${dislike ? "primary" : "ghost"}" data-part="dislike">I just don't like this one</button><button class="btn small ghost" id="hurts" aria-expanded="false">It bothers my body</button></div>
      <div id="pains" hidden><div class="banner info small" style="margin-top:12px">Working muscles and mild soreness are normal. Sharp pain, pain in a joint, or pain that changes how you move means stop. If it keeps happening, a physical therapist can show you what's safe for your body.</div>
      <p class="lbl">Where?</p><div class="row wrap" style="gap:6px">${PARTS.map(([k, l]) => `<button class="btn small ghost" data-part="${k}">${esc(l)}</button>`).join("")}</div></div>
      <div id="remember"></div>
      <div id="gearq"></div>
      <div id="opts"></div>
      ${inWorkout ? `<button class="btn ghost block" id="skip" style="margin-top:12px">Skip it today</button>` : `<button class="btn ghost block" id="drop" style="margin-top:12px">Take it out of my plan</button>`}`, (bg, close) => {
      const remember = () => { const r = $("#rem", bg); if (r && r.checked && part) { const p = P(); p.limits = [...new Set([...(p.limits || []), part])]; } };
      const choose = newId => {
        remember();
        const always = !away && scope === "always";
        if (always && gear) tuneSet(t => markGear(t, id, gear, wide));
        if (always && inWorkout) swapForGood(id, newId);
        else if (always) tuneSet(t => swapTune(t, id, newId));
        else if (!inWorkout) tuneSet(t => { t.once[slotOf(t.once, id) || id] = newId; });
        if (inWorkout) { if (!S.active) startSession(nextLabel()); swapInSession(ctx.idx, newId); }
        save(); close(); toast((always ? "Swapped for good: " : inWorkout ? "Swapped for today: " : "Swapped for next time: ") + EX[newId].name);
        if (inWorkout) rerenderAt(ctx.idx); else render();
      };
      const draw = () => {
        const p = inWorkout ? gearP() : P(), free = e => Planner.without(p, e, gear); let alts = Planner.alternatives(p, id, part || undefined);
        // What they can do without that piece comes first. If the piece is out of everything, it's all that shows.
        if (gear) alts = alts.filter(free).concat(wide && scope === "always" ? [] : alts.filter(e => !free(e)));
        if ($("#scopetx", bg)) $("#scopetx", bg).textContent = scope === "always" ? "Every workout from now on. You can undo it on the Plan page." : inWorkout ? "Just this workout. Your plan stays the same." : "Just the next time it comes up. Then your plan goes back to normal.";
        const ask = gear && scope === "always" ? gears.flatMap(k => [[k, 0], [k, 1]]).filter(([k, w]) => w || k === gears[0] || gears.length > 1) : [];
        $("#gearq", bg).innerHTML = ask.length ? `<p class="lbl">What should I leave out?</p><div class="choices">${ask.map(([k, w]) => `<label class="choice"><input type="radio" name="gq" value="${k}:${w}" ${k === gear && !!w === wide ? "checked" : ""}><span>${w ? `Everything that uses ${mine(k)}` : gears.length > 1 ? `Only this exercise, because of ${mine(k)}` : "Only this exercise"}</span></label>`).join("")}</div>
          <p class="tiny muted" style="margin:6px 0 0">${wide ? `Nothing in your plan will use ${mine(gear)}. You can bring it back on the Plan page.` : `Your other exercises that use ${mine(gear)} stay in your plan.`}</p>` : "";
        $$('[name="gq"]', bg).forEach(r => r.onchange = () => { const [k, w] = r.value.split(":"); gear = k; wide = w === "1"; draw(); const on = $('[name="gq"]:checked', bg); if (on) on.focus(); });
        const near = e => Planner.likeness(id, e.id), same = alts.filter(e => near(e) < 2), others = alts.filter(e => near(e) === 2);
        const easier = same.find(e => e.id === ex.easier), harder = same.find(e => e.id === ex.harder);
        // An easier version that only gets some of the same muscles waits its turn behind the real matches.
        const top = easier && near(easier) === 0, rest = same.filter(e => !(top && e === easier) && e !== harder).sort((a, b) => near(a) - near(b) || (b === easier) - (a === easier));
        const row = (e, tag) => `<li><div class="libitem"><button class="peek" data-peek="${e.id}" aria-label="Watch ${esc(e.name)}"><span class="peekpic"><img loading="lazy" src="${thumb(e.videos[0].id)}" alt=""><i>${I.play}</i></span><span class="grow"><b>${esc(e.name)}</b><span class="small muted" style="display:block">${tag ? `<span class="pill ${tag[1]}">${tag[0]}</span> ` : ""}${LVL[e.lvl]}${near(e) === 1 ? ", some of the same muscles" : ""}</span></span></button>
          <button class="btn small" data-pick="${e.id}">Use this</button></div></li>`;
        const more = others.length ? `<ul class="list">${others.map(e => row(e)).join("")}</ul>` : "";
        $("#opts", bg).innerHTML = !same.length && others.length ? `<p class="lbl">Nothing else you have set up works the same muscles. These fit the same spot in your workout.</p>${more}` : alts.length ? `<p class="lbl">${part ? "Options that go easier on your " + esc(partName(part).toLowerCase()) : gear ? "Pick what to do instead. The first ones don't need " + mine(gear) + "." : dislike ? "Pick one you'd rather do. It works the same muscles." : "Other moves for the same muscles"}</p><ul class="list">${top ? row(easier, ["Easier version", "green"]) : ""}${rest.map(e => row(e, e === easier ? ["Easier version", "green"] : null)).join("")}${harder && !part ? row(harder, ["Harder version", "gold"]) : ""}</ul>${more ? `<details class="tips" style="margin-top:10px"><summary>Moves for other muscles (${others.length})</summary><div class="in">${more}</div></details>` : ""}`
          : `<div class="banner warn small" style="margin-top:12px">Nothing else fits that with your current equipment. Skipping it is fine. A set of resistance bands opens up a lot of gentle options, and you can add them in Update my info.</div>`;
        $$("[data-pick]", bg).forEach(b => b.onclick = () => choose(b.dataset.pick));
        $$("[data-peek]", bg).forEach(b => b.onclick = () => playVideo(EX[b.dataset.peek].videos[0].id, b.dataset.peek));
        const has = part && (P().limits || []).includes(part);
        $("#remember", bg).innerHTML = part && !has ? `<label class="check"><input type="checkbox" id="rem"><span>Work around my ${esc(partName(part).toLowerCase())} in every workout from now on</span></label>` : "";
      };
      const setScope = v => { scope = v; $$("[data-scope]", bg).forEach(x => { x.classList.toggle("on", x.dataset.scope === v); x.setAttribute("aria-pressed", x.dataset.scope === v); }); };
      const showPains = y => { $("#pains", bg).hidden = !y; $("#hurts", bg).setAttribute("aria-expanded", y); $("#hurts", bg).className = "btn small " + (y ? "primary" : "ghost"); };
      $("#hurts", bg).onclick = () => { showPains(true); $$("#parts [data-part]", bg).forEach(x => x.className = "btn small ghost"); dislike = false; gear = null; wide = false; if (!part) draw(); };
      $$("[data-part]", bg).forEach(b => b.onclick = () => { const v = b.dataset.part; dislike = v === "dislike"; gear = v === "gear" ? gears[gears.length - 1] : null; wide = false; part = dislike || gear ? null : (v || null); $$("[data-part]", bg).forEach(x => x.className = "btn small " + (x === b ? "primary" : "ghost")); showPains(!!part); if ((dislike || gear) && !away) setScope("always"); draw(); });
      $$("[data-scope]", bg).forEach(b => b.onclick = () => { setScope(b.dataset.scope); draw(); });
      if ($("#skip", bg)) $("#skip", bg).onclick = () => { remember(); const r = S.active.items[ctx.idx]; r.skip = true; r.skipWhy = dislike ? "dislike" : part ? "hurt" : "other"; if (gear && !away && scope === "always") { tuneSet(t => markGear(t, id, gear, wide)); toast(`Skipped. ${ex.name} won't come back.`); } save(); close(); rerenderAt(ctx.idx); };
      if ($("#drop", bg)) $("#drop", bg).onclick = () => {
        if (!confirm(`Take ${ex.name} out of your plan? Another exercise will take its place if one fits.`)) return;
        tuneSet(t => { if (gear) markGear(t, id, gear, wide); else t.avoid = [...new Set([...t.avoid, id])]; delete t.swap[id]; [t.swap, t.once].forEach(m => Object.keys(m).forEach(k => { if (m[k] === id) delete m[k]; })); });
        close(); toast("Taken out. You can bring it back on this page."); render();
      };
      if (ctx.part === "pain") { showPains(true); $$("#parts [data-part]", bg).forEach(x => x.className = "btn small ghost"); }
      draw(); if (ctx.part === "pain") $("#pains", bg).scrollIntoView({ block: "center" });
    });
  }

  function feedbackFields(mins) {
    return `<label class="field"><span>Minutes</span><input type="number" id="fm" value="${mins}" min="1" max="300" inputmode="numeric"></label>
      <label class="field"><span>How hard was it? <b id="ev">6</b> out of 10</span><input type="range" id="fe" min="1" max="10" value="6" style="width:100%"><span class="tiny muted">Beginners should mostly live around 5 to 7. You should be able to talk in short sentences.</span></label>
      <p class="lbl">How do you feel?</p>
      <div class="choices" style="grid-template-columns:repeat(3,1fr)">${["Great", "Okay", "Rough"].map((f, i) => `<label class="choice"><input type="radio" name="feel" value="${f}" ${i === 0 ? "checked" : ""}><span style="text-align:center">${f}</span></label>`).join("")}</div>
      <label class="check"><input type="checkbox" id="fp"><span>Something hurt in a joint, or felt sharp or wrong</span></label>
      ${S.community.token ? `<label class="check"><input type="checkbox" id="fs" ${S.community.user && S.community.user.share_workouts ? "checked" : ""}><span>Check in with my accountability group</span></label>` : ""}`;
  }
  function readFeedback(bg, mins) {
    return { minutes: Number($("#fm", bg).value) || mins, effort: Number($("#fe", bg).value), feel: ($("input[name=feel]:checked", bg) || {}).value, pain: $("#fp", bg).checked, share: !!($("#fs", bg) && $("#fs", bg).checked) };
  }
  function shareCheckin(rec) {
    api("post", { kind: "checkin", meta: { title: rec.custom ? "Their own workout" : wName(rec), minutes: rec.minutes, effort: rec.effort, lost: lostLb() } }).catch(() => toast("Saved, but the group check in didn't go through."));
  }

  // The end of a workout. One tap on how it felt saves it, so there's no form to fill out and no separate Save.
  const FINFEEL = [["easy", "Easy", "I had plenty left", 4, "Great"], ["right", "Just right", "Worked, but in control", 6, "Great"], ["hard", "Hard", "That took a lot", 8, "Okay"], ["much", "Too much", "Rough day", 9, "Rough"]];
  const finBtns = (id, on) => `<div class="finfeel">${FINFEEL.map(([k, l, s]) => `<button class="btn${k === on ? " on" : ""}" data-fin="${k}"${id && k === "right" ? ` id="${id}"` : ""}><b>${l}</b><span class="tiny muted">${s}</span></button>`).join("")}</div>`;
  function finishForm(id, line, mins, onSave) {
    modal(`<h2>Nice work.</h2><p class="muted">${line}</p>
      <label class="check"><input type="checkbox" id="fp"><span>Something hurt in a joint, or felt sharp or wrong</span></label>
      ${S.community.token && isApproved() ? `<label class="check"><input type="checkbox" id="fs" ${S.community.user && S.community.user.share_workouts ? "checked" : ""}><span>Check in with my accountability group</span></label>` : ""}
      <details class="tips" style="margin:6px 0 14px"><summary>Add a note or fix the minutes</summary><div class="in">
        <label class="field"><span>Minutes</span><input type="number" id="fm" value="${mins}" min="1" max="300" inputmode="numeric"></label>
        <label class="field"><span>Notes (optional)</span><textarea id="fn" maxlength="500" placeholder="Weights that felt right, what to change next time..."></textarea></label></div></details>
      <p class="lbl">How was the whole workout?</p>${finBtns(id)}<p class="tiny muted" style="text-align:center;margin:10px 0 0">Tap one and it's saved.</p>`, (bg, close) => {
      $$("[data-fin]", bg).forEach(b => b.onclick = () => {
        const x = FINFEEL.find(q => q[0] === b.dataset.fin);
        const f = { minutes: Math.max(1, Math.min(300, Math.round(Number($("#fm", bg).value)) || mins)), effort: x[3], feel: x[4], pain: $("#fp", bg).checked, share: !!($("#fs", bg) && $("#fs", bg).checked), notes: $("#fn", bg).value.trim() };
        close(); onSave(f);
      });
    });
  }
  // Turns a workout in progress into one in their history.
  function closeWorkout(A, f) {
    const rec = Object.assign({ id: A.id, type: "strength", date: A.date, label: A.label, week: A.week, minutes: f.minutes, pain: f.pain, notes: f.notes }, f.effort ? { effort: f.effort, feel: f.feel } : { auto: 1 }, {
      items: A.items.filter(it => !it.skip).map(it => Object.assign({ id: it.id, sets: it.sets.filter(s => s.done || s.reps).map(s => Object.assign({ reps: Number(s.reps) || 0, lb: Number(s.lb) || 0 }, s.drop ? { drop: 1 } : {})) }, it.feel ? { feel: it.feel } : {}, it.help || lastHelp(it.id) ? { help: it.help || lastHelp(it.id) } : {})) });
    const skipped = A.items.filter(it => it.skip).map(it => ({ id: it.id, why: it.skipWhy || "other" }));
    if (skipped.length) rec.skipped = skipped;
    if (A.custom) rec.custom = A.custom;
    if (A.extra && rec.items.some(x => x.id === A.extra && x.sets.length)) delete S.settings.extra;
    if (S.settings.voice) rec.voice = 1;
    S.sessions.push(rec); S.active = null;
    S.sessions.sort((x, y) => x.date < y.date ? -1 : x.date > y.date ? 1 : 0);
    // One time swaps have had their turn.
    if (A.once && A.once.length) tuneSet(t => A.once.forEach(k => { delete t.once[k]; }));
    return rec;
  }
  function finishFlow() {
    const A = S.active; const doneSets = A.items.reduce((a, it) => a + (it.skip ? 0 : it.sets.filter(s => s.done).length), 0);
    const mins = Math.max(5, Math.min(180, Math.round((Date.now() - A.startedAt) / 6e4)));
    finishForm("fsave", `${doneSets} sets checked off.`, mins, f => {
        const rec = closeWorkout(A, f);
        save();
        if (f.share) shareCheckin(rec);
        afterWorkout(rec, recordBests(rec));
    });
  }

  // One tap logging for a workout done away from the app, or one somebody forgot to log.
  function quickLog(date = todayISO(), label) {
    const L = labelsList(); let lab = L.includes(label) ? label : nextLabel();
    const mins = S.plan.minutes;
    modal(`<h2>Log a workout as done</h2><p class="small muted">Did it without the app, or forgot to log it? Mark it here and it counts toward your week.</p>
      <p class="lbl">Which one?</p><div class="seg" id="ql">${L.map(l => `<button data-l="${l}" class="${l === lab ? "on" : ""}">Workout ${l}</button>`).join("")}</div>
      <div id="qprev" class="small muted" style="margin:8px 0 14px"></div>
      <label class="field"><span>Date</span><input type="date" id="qd" value="${date}" max="${todayISO()}"></label>
      ${feedbackFields(mins)}
      <button class="btn primary block" id="qsave">${I.check} Mark it done</button>
      <button class="btn ghost block" id="qwalk" style="margin-top:8px">It was a walk or cardio instead</button>
      ${date < todayISO() && plannedOn(date) && !S.sessions.some(x => x.date === date) ? `<button class="btn ghost block" id="qshift" style="margin-top:8px">Didn't get to it? Move it to another day</button>` : ""}`, (bg, close) => {
      if ($("#qshift", bg)) $("#qshift", bg).onclick = () => { close(); setTimeout(() => shiftDay(date), 50); };
      const prev = () => { const d = $("#qd", bg).value || todayISO(); const w = Planner.workout(P(), S.plan, lab, weekOn(d));
        $("#qprev", bg).textContent = w.items.map(i => EX[i.id].name).join(", "); };
      $$("[data-l]", bg).forEach(b => b.onclick = () => { lab = b.dataset.l; $$("[data-l]", bg).forEach(x => x.classList.toggle("on", x === b)); prev(); });
      $("#qd", bg).onchange = prev; prev();
      $("#fe", bg).oninput = e => $("#ev", bg).textContent = e.target.value;
      $("#qwalk", bg).onclick = () => { close(); logActivity($("#qd", bg).value); };
      $("#qsave", bg).onclick = () => {
        const d = $("#qd", bg).value || todayISO(); if (d > todayISO()) return toast("That date hasn't happened yet.");
        const wk = weekOn(d); const w = Planner.workout(P(), S.plan, lab, wk); const f = readFeedback(bg, mins);
        const items = w.items.concat(w.pullup ? [w.pullup] : []).map(it => ({ id: it.id, sets: Array.from({ length: it.sets }, () => ({ reps: Number(String(it.time || it.reps).match(/\d+/)?.[0]) || 0, lb: 0 })) }));
        const rec = { id: uid(), type: "strength", date: d, label: lab, week: wk, minutes: f.minutes, effort: f.effort, feel: f.feel, pain: f.pain, notes: "", quick: true, items };
        S.sessions.push(rec); if (S.active && S.active.date === d && S.active.label === lab) S.active = null; save(); close();
        if (f.share) shareCheckin(rec);
        afterWorkout(rec);
      };
    });
  }

  const bmiAt = lb => { const h = Number(P().heightIn) || 0; return h && lb ? lb * 703 / (h * h) : 0; };
  // Under the healthy range for their height. Nothing cheers for losing more past this point.
  const tooThin = lb => { const b = bmiAt(lb); return b > 0 && b < 18.5; };
  const healthyLow = h => Math.ceil(18.5 * h * h / 703);
  function lostLb() { const p = P(); const c = currentWeight(); return p.startLb && c ? Math.round((p.startLb - c) * 10) / 10 : null; }

  function afterWorkout(rec, bests = []) {
    const v = rec.feel === "Rough" || rec.pain ? Faith.random("struggle") : Faith.random("finish");
    const fresh = newBadges(), bTop = fresh[fresh.length - 1], bClip = fresh.slice().reverse().find(x => daveClip(BADGE_CLIP[x.id]));
    if (bTop) { S.badges = [...new Set([...(S.badges || []), ...fresh.map(b => b.id)])]; save(); }
    const n = strengthCount();
    if (!rec.pain && rec.feel !== "Rough") { confetti(); buzz([40, 80, 40, 80, 120]); }
    const sets = rec.items.reduce((q, it) => q + it.sets.length, 0), reps = rec.items.reduce((q, it) => q + it.sets.reduce((r, x) => r + (x.reps || 0), 0), 0);
    const lifted = poundsIn(rec), all = lifted ? poundsAll() : 0, big = all && poundsLike(all), newBig = big && (poundsLike(all - lifted) || {}).name !== big.name;
    const hit = goalHit(rec), C = rec.circuit;
    const tiles = C ? [[rec.minutes, rec.minutes === 1 ? "minute" : "minutes"], [C.done, C.done === 1 ? "station finished" : "stations finished"], [C.st.length, "different moves"]] : [[rec.minutes, "minutes"], [sets, "sets"], [reps, "reps"], lifted ? [lifted >= 10000 ? Math.round(lifted / 100) / 10 + "k" : lifted.toLocaleString(), "pounds lifted"] : null].filter(Boolean);
    const vs = rec.quick ? null : lastTimeVs(rec, reps, lifted), rb = rec.quick ? [] : repBests(rec), wk = weekStats();
    const mu = musclesIn([rec]), mtop = Object.keys(mu.v).filter(k => mu.v[k] > 0).sort((a, b) => mu.v[b] - mu.v[a]);
    modal(`${mtop.length ? `<div class="finmap"><div class="mmap lit">${bodySvg(mu.v, false, 2, 5)}${bodySvg(mu.v, true, 2, 5)}</div><span class="finchk">${I.check}</span></div>` : `<div class="bigcheck">${I.check}</div>`}<h2 style="text-align:center">Logged. Well done.</h2>
      ${mtop.length ? `<p class="small" style="text-align:center;margin:-6px 0 8px">You trained your <b>${esc(andList(mtop.slice(0, 3).map(k => MUSCLE_NAME[k].toLowerCase().replace(" and grip", ""))))}</b>.</p>` : ""}<p class="muted" style="text-align:center">${esc(Coach.after(coachFacts({ total: n, rough: rec.feel === "Rough" }), Date.now() / 6e4 | 0))}</p>
      ${bTop ? `<div class="finbadge">${medal(bTop)}<div class="grow"><b>New badge: ${esc(bTop.t)}</b><span class="small muted">${esc(bTop.d)}${fresh.length > 1 ? ` Plus ${fresh.length - 1} more: ${fresh.slice(0, -1).map(b => esc(b.t)).join(", ")}.` : ""}</span>
        <div class="row wrap" style="gap:8px;margin-top:8px"><button class="btn small ghost" id="fbpic">Make a picture</button>${S.community.token && isApproved() ? `<button class="btn small ghost" id="fbshare">Share it</button>` : ""}</div></div></div>` : ""}
      <div class="wstats">${tiles.map(([v, l]) => `<div><b data-cnt>${v}</b><span>${l}</span></div>`).join("")}</div>
      ${rec.quick ? "" : `<div id="fincx"></div>`}
      <div class="aftline">${I.check}<span><b>${esc(weekLine(wk))} this week.</b>${vs ? ` ${esc(vs)}` : ""}</span></div>
      ${all && big ? `<div class="aftline">${I.dumbbell}<span><b>${all.toLocaleString()} pounds since you started.</b> ${newBig ? `You just passed ${esc(big.a)}!` : `That's about ${esc(big.txt)}.`}</span></div>` : ""}
      ${hit ? `<div class="banner info small" style="margin-bottom:10px"><b>You hit your goal!</b> ${esc(EX[hit.id].name)} at ${hit.lb} lb. You set that goal at ${hit.from} lb and went and got it. Pick a new one on the Progress page whenever you're ready.</div>` : ""}
      ${rb.length ? `<div class="banner info small" style="margin-bottom:10px"><b>${rb.length > 1 ? "More reps than ever!" : "More reps than ever."}</b> ${rb.map(b => `${esc(EX[b.id].name)}: ${b.reps} in one set, up from ${b.prev}.`).join(" ")}</div>` : ""}
      ${rec.pain ? `<div class="banner stop small">You noted pain. Skip or swap that exercise next time, and if it's sharp, swelling, or sticks around more than a couple of days, check with your doctor or a physical therapist.</div>` : ""}
      ${rec.effort >= 9 ? `<div class="banner warn small">That felt very hard. Next time, try lighter weights or fewer reps. Building up slowly keeps you safe and consistent.</div>` : ""}
      ${bests.length ? `<div class="banner info small" style="margin-bottom:10px"><b>${bests.length > 1 ? "New personal bests!" : "New personal best!"}</b> ${bests.map(b => `${esc(EX[b.id].name)}: ${b.lb} lb, up from ${b.prev} lb.`).join(" ")} We added ${bests.length > 1 ? "them" : "it"} to your wins.
        <div class="row wrap" style="gap:8px;margin-top:10px">${S.community.token && isApproved() ? `<button class="btn small" id="pbtell">Tell my partners</button>` : ""}<button class="btn small ghost" id="pbpic">Make a picture</button></div></div>` : ""}
      ${bClip ? daveCard(BADGE_CLIP[bClip.id]) : ""}
      ${verseCard(v, "A word for you")}
      ${S.settings.faith ? `<p class="small" style="font-style:italic">${esc(rec.feel === "Rough" ? PRAYERS.hard : PRAYERS.after)}</p>` : ""}
      ${S.community.token && isApproved() ? `<p class="small muted" style="text-align:center">Your accountability partners will see this workout.</p>` : ""}
      ${!S.settings.pushOn ? `<a class="btn block" href="#/settings" data-close style="margin-bottom:8px">${I.bell} Get workout day reminders</a>` : ""}
      ${bests.length ? "" : `<button class="btn block" id="wkpic" style="margin-bottom:8px">${I.share || I.star} Make a picture to share</button>`}
      <div class="findone"><button class="btn primary block" data-close>Done</button></div>`);
    if ($("#fbpic")) $("#fbpic").onclick = () => shareCard(badgeCard(bTop));
    if ($("#fbshare")) $("#fbshare").onclick = async e => { const btn = e.currentTarget; btn.disabled = true; try { await api("share_milestone", { body: `Just earned a badge: ${bTop.t}.`, groups: true }); btn.textContent = "Shared"; } catch (x) { btn.disabled = false; toast(x.message); } };
    // A wrong tap on how it felt can be fixed right here.
    const said = open => { const el = $("#fincx"); if (!el) return; const x = FINFEEL.find(q => q[3] === rec.effort) || FINFEEL[1];
      el.innerHTML = open ? finBtns("", x[0]) : `<p class="small muted" style="text-align:center;margin:0 0 10px">You said: <b>${x[1]}</b>. <button class="linkbtn small" id="finch">Change</button></p>`;
      if ($("#finch", el)) $("#finch", el).onclick = () => said(true);
      $$("[data-fin]", el).forEach(b => b.onclick = () => { const y = FINFEEL.find(q => q[0] === b.dataset.fin); rec.effort = y[3]; rec.feel = y[4]; S.sessions = S.sessions.map(s => s.id === rec.id ? rec : s); save(); said(); }); };
    said();
    { const mb = $(".finmap"), md = mb && mb.closest(".modal"); countUp(md || $(".modal-bg:last-child .modal"));
      if (mb) $$(".mm", mb).forEach((g, i) => { if (!g.classList.contains("m0")) g.style.animationDelay = 250 + i * 70 + "ms"; }); }
    if (bests.length) bindBests(bests);
    if ($("#wkpic")) $("#wkpic").onclick = () => shareCard({ big: wName(rec), title: "done and logged", sub: `${rec.minutes} minutes, ${C ? `${C.done} stations` : `${sets} sets`}${lifted ? `, ${lifted.toLocaleString()} pounds lifted` : ""}. ${weekLine(wk)} this week.` });
    go("#/today");
  }
  // Compared with the last time they did this same workout. Only says something when it went up.
  function lastTimeVs(rec, reps, lifted) {
    const prev = S.sessions.filter(x => x.type === "strength" && x.id !== rec.id && x.label === rec.label && !x.custom === !rec.custom && !x.quick && x.date <= rec.date).sort((a, b) => a.date < b.date ? 1 : -1)[0];
    if (!prev) return "";
    const pr = (prev.items || []).reduce((q, it) => q + (it.sets || []).reduce((r, x) => r + (x.reps || 0), 0), 0);
    const pl = poundsIn(prev);
    if (lifted && pl && lifted > pl) return `That's ${(lifted - pl).toLocaleString()} more pounds than your last ${wName(rec)}.`;
    if (reps > pr && pr) return `That's ${reps - pr} more ${reps - pr === 1 ? "rep" : "reps"} than your last ${wName(rec)}.`;
    return "";
  }
  // Bodyweight moves: the most reps in one set, compared with every set before today.
  function repBests(rec) {
    const best = {};
    S.sessions.filter(x => x.type === "strength" && x.id !== rec.id && !x.quick).forEach(x => (x.items || []).forEach(it => (it.sets || []).forEach(z => { if (!z.lb && z.reps) best[it.id] = Math.max(best[it.id] || 0, z.reps); })));
    const LOAD = ["dumbbells", "kettlebell", "barbell", "landmine", "ezbar", "machines", "legmachine", "cable"], free = ex => !(ex.eq || []).some(o => o.some(k => LOAD.includes(k)));
    return (rec.items || []).filter(it => EX[it.id] && free(EX[it.id]) && best[it.id] && (it.sets || []).every(z => !z.lb)).map(it => ({ id: it.id, reps: Math.max(0, ...it.sets.map(z => z.reps || 0)), prev: best[it.id] })).filter(b => b.reps > b.prev && b.reps <= b.prev + 30).sort((x, y) => (y.reps - y.prev) - (x.reps - x.prev)).slice(0, 2);
  }
  function bindBests(bests) {
    const top = bests.slice().sort((a, b) => (b.lb - b.prev) - (a.lb - a.prev))[0];
    if ($("#pbtell")) $("#pbtell").onclick = e => {
      const btn = e.currentTarget; btn.disabled = true;
      const body = (bests.length > 1 ? "New personal bests today. " : "New personal best today. ") + bests.map(b => `${EX[b.id].name}: ${b.lb} lb, up from ${b.prev} lb.`).join(" ");
      api("share_milestone", { body }).then(r => { btn.textContent = r.partners ? "Sent" : "No partners yet"; toast(r.partners ? "Your partners will see it." : "You don't have a partner yet. Find one on the Partners page."); })
        .catch(err => { btn.disabled = false; toast(err.message || "That didn't go through. Try again in a minute."); });
    };
    if ($("#pbpic")) $("#pbpic").onclick = () => shareCard({ big: `${top.lb} lb`, title: `New best on ${EX[top.id].name}`, sub: `Up from ${top.prev} lb. Getting stronger, one workout at a time.` });
  }

  // ---------- Steps, outside activity, and calories burned ----------
  // Estimates only. Active calories = (MET - 1) x resting burn per hour x hours, so the resting calories your body
  // burns anyway aren't counted twice. Resting burn uses the Mifflin-St Jeor equation from weight, height, age and sex.
  // MET values are rounded from the Compendium of Physical Activities. Each row is easy, moderate, hard.
  const ACTS = [["Walk", 2.8, 3.5, 4.3], ["Brisk walk", 4.3, 5, 6.3], ["Hiking", 5.3, 6, 7.8], ["Climbing stairs", 4, 5, 8.8], ["Bike", 3.5, 6.8, 8.8],
    ["Elliptical", 4, 5, 6.5], ["Rowing", 4.8, 7, 8.5], ["Swimming or water exercise", 4, 5.5, 8], ["Dancing", 3, 4.5, 6], ["Pickleball, tennis, or other sports", 4, 6, 8],
    ["Stretching", 2.3, 2.5, 3], ["Balance", 2.3, 2.5, 3], ["Yard work or chores", 3, 3.8, 5], ["Other", 2.5, 4, 6]];
  const EFFORTS = [["easy", "Easy"], ["moderate", "Moderate"], ["hard", "Hard"]];
  // A cleared day stays in the list as a zero, so another device can't bring the old number back.
  const stepsList = () => (S.steps || []).filter(x => x.n > 0);
  const stepsOn = d => (stepsList().find(x => x.date === d) || {}).n || 0;
  function restingPerDay() {
    const p = P() || {}, lb = currentWeight(); if (!lb) return 0;
    const kg = lb * 0.4536, cm = (Number(p.heightIn) || 0) * 2.54, age = Number(p.age) || 0;
    if (!cm || !age) return Math.round(kg * 22);
    return Math.max(900, Math.round(10 * kg + 6.25 * cm - 5 * age + (p.sex === "male" ? 5 : p.sex === "female" ? -161 : -78)));
  }
  const activeCal = (met, minutes) => Math.max(0, (met - 1) * restingPerDay() / 24 * (minutes || 0) / 60);
  function actRow(kind) { const k = String(kind || "").toLowerCase(); return ACTS.find(r => r[0].toLowerCase() === k) || (/walk/.test(k) ? ACTS[0] : ACTS[ACTS.length - 1]); }
  const actMet = a => a.met || actRow(a.kind)[1 + Math.max(0, EFFORTS.findIndex(e => e[0] === (a.effort || "moderate")))];
  const actCal = a => a.cal > 0 ? a.cal : activeCal(actMet(a), a.minutes);
  // Strength workouts: light, moderate, or vigorous resistance training, from the effort they gave (1 to 10).
  const sessCal = s => s.type === "strength" ? activeCal(s.effort >= 8 ? 6 : s.effort >= 5 ? 5 : 3.5, s.minutes || 30) : 0;
  // About 100 steps a minute is an easy, steady walking pace.
  const stepCal = n => activeCal(3.5, (n || 0) / 100);
  function dayBurn(d) {
    const steps = stepsOn(d), s = stepCal(steps), w = S.sessions.filter(x => x.date === d).reduce((t, x) => t + sessCal(x), 0), a = S.activities.filter(x => x.date === d).reduce((t, x) => t + actCal(x), 0);
    return { steps, stepCal: s, work: w, act: a, total: s + w + a };
  }
  const calTxt = v => Math.round(v).toLocaleString();
  const andList = xs => xs.length < 2 ? xs.join("") : xs.slice(0, -1).join(", ") + " and " + xs[xs.length - 1];
  const burnHow = () => `<details class="tips"><summary>How we estimate</summary><div class="in small"><p style="margin-top:0">Active calories are the extra you burn moving, on top of what your body burns at rest. We use your weight, height, age, and sex to figure your resting burn, then standard research values for each activity and how hard it felt.</p><p>We keep the numbers on the careful side on purpose. Most trackers overcount, and that makes it easy to eat back more than you really burned.</p><p style="margin-bottom:0">Treat these as a rough guide, not an exact count. If a watch or machine gives you a number, you can enter that instead.</p></div></details>`;

  function logActivity(date) {
    modal(`<h2>Log activity</h2><p class="small muted" style="margin-top:-4px">Anything you did outside the app counts.</p>
      <label class="field"><span>What did you do?</span><select id="at">${ACTS.map(r => `<option>${r[0]}</option>`).join("")}</select></label>
      <label class="field" id="aowrap" hidden><span>What was it?</span><input type="text" id="ao" maxlength="40" placeholder="Pickup basketball, mowing, VBS games"></label>
      <p class="lbl" style="margin-top:4px">How hard did it feel?</p>
      <div class="seg mseg" id="aeff" role="radiogroup" aria-label="How hard">${EFFORTS.map(([k, l]) => `<button type="button" role="radio" data-mv="${k}" aria-checked="${k === "moderate"}" class="${k === "moderate" ? "on" : ""}">${l}</button>`).join("")}</div>
      <div class="twocol"><label class="field"><span>Minutes</span><input type="number" id="am" min="1" max="600" value="${Planner.walkMinutes(P(), week())}" inputmode="numeric"></label>
      <label class="field"><span>Date</span><input type="date" id="ad" value="${date || todayISO()}" max="${todayISO()}"></label></div>
      <label class="field"><span>Calories from a watch or machine (optional)</span><input type="number" id="acal" min="0" max="5000" inputmode="numeric" placeholder="Leave blank and we'll estimate"></label>
      <div class="card tight burnest" id="aest" aria-live="polite"></div>
      ${S.community.token ? `<label class="check"><input type="checkbox" id="as" ${S.community.user && S.community.user.share_workouts ? "checked" : ""}><span>Check in with my group</span></label>` : ""}
      <button class="btn primary block" id="asave">Save</button>${burnHow()}`, (bg, close) => {
      bindMeal(bg, "aeff");
      const kind = () => $("#at", bg).value, other = () => kind() === "Other";
      const rec = () => { const k = kind(), row = actRow(k), eff = mealOf(bg, "aeff"), m = Math.max(1, Math.min(600, Number($("#am", bg).value) || 0)), cal = Math.max(0, Math.round(Number($("#acal", bg).value) || 0));
        return { kind: other() ? ($("#ao", bg).value.trim().slice(0, 40) || "Other activity") : k, minutes: m, effort: eff, met: row[1 + EFFORTS.findIndex(e => e[0] === eff)], ...(cal ? { cal } : {}) }; };
      const show = () => { $("#aowrap", bg).hidden = !other(); const r = rec(), c = actCal(r);
        $("#aest", bg).innerHTML = restingPerDay() ? `<b>${r.cal ? "" : "About "}${calTxt(c)} active calories</b><span class="tiny muted">${r.cal ? "From your watch or machine" : `${r.minutes} minutes, ${r.effort}`}</span>` : `<span class="small">Log your weight on the Progress page to see calories burned.</span>`; };
      ["#at", "#am", "#acal", "#ao"].forEach(s => $(s, bg).addEventListener("input", show)); $("#at", bg).addEventListener("change", show);
      $$("#aeff [data-mv]", bg).forEach(b => b.addEventListener("click", show)); show();
      $("#asave", bg).onclick = () => {
        const a = { id: uid(), date: $("#ad", bg).value || todayISO(), ...rec() };
        S.activities.push(a); save(); close(); toast(restingPerDay() ? `Logged. About ${calTxt(actCal(a))} active calories. Every bit counts.` : "Logged. Every bit counts.");
        if ($("#as", bg) && $("#as", bg).checked) api("post", { kind: "checkin", meta: { title: a.kind, minutes: a.minutes, effort: 0, lost: lostLb() } }).catch(() => {});
        render();
      };
    });
  }

  function logSteps(date) {
    const d0 = date || todayISO(), goal = Number(S.settings.stepGoal) || 0;
    modal(`<h2>Log steps</h2><p class="small muted" style="margin-top:-4px">From your phone, watch, or pedometer.</p>
      <div class="twocol"><label class="field"><span>Steps</span><input type="number" id="sn" min="0" max="100000" inputmode="numeric" value="${stepsOn(d0) || ""}" placeholder="4500"></label>
      <label class="field"><span>Date</span><input type="date" id="sd" value="${d0}" max="${todayISO()}"></label></div>
      <div class="card tight burnest" id="sest" aria-live="polite"></div>
      <label class="field"><span>Daily step goal (optional)</span><input type="number" id="sg" min="0" max="50000" step="500" inputmode="numeric" value="${goal || ""}" placeholder="Like 5000"></label>
      <p class="tiny muted">Logging the same day again replaces that day's number. If a walk you logged is already counted in your steps, it's fine to skip one or the other so it isn't counted twice.</p>
      <button class="btn primary block" id="ssave">Save</button>${burnHow()}`, (bg, close) => {
      const show = () => { const n = Math.max(0, Number($("#sn", bg).value) || 0);
        $("#sest", bg).innerHTML = restingPerDay() ? `<b>About ${calTxt(stepCal(n))} active calories</b><span class="tiny muted">${n ? "About " + Math.round(n / 100) + " minutes of walking" : "Enter your steps"}</span>` : `<span class="small">Log your weight on the Progress page to see calories burned.</span>`; };
      $("#sn", bg).addEventListener("input", show);
      $("#sd", bg).addEventListener("change", () => { const v = stepsOn($("#sd", bg).value); $("#sn", bg).value = v || ""; show(); });
      show(); setTimeout(() => { try { $("#sn", bg).focus(); } catch (e) {} }, 80);
      $("#ssave", bg).onclick = () => {
        const n = Math.round(Number($("#sn", bg).value) || 0), d = $("#sd", bg).value || todayISO();
        if (n < 0 || n > 100000) return toast("That number looks off. Check it and try again.");
        S.steps = (S.steps || []).filter(x => x.date !== d).concat(n || stepsOn(d) ? [{ date: d, n, at: Date.now() }] : []).sort((a, b) => a.date < b.date ? -1 : 1).slice(-800);
        const g = Math.max(0, Math.round(Number($("#sg", bg).value) || 0)); S.settings.stepGoal = g || undefined;
        save(); close(); buzz(25);
        toast(!n ? "Cleared." : g && n >= g ? "Step goal met. Way to go." : "Saved. Every step counts.");
        render();
      };
    });
  }

  // Today: steps and calories burned, with one tap to add more.
  function moveTodayCard() {
    const t = todayISO(), b = dayBurn(t), goal = Number(S.settings.stepGoal) || 0, rest = restingPerDay();
    const pct = goal ? Math.min(100, Math.round(b.steps / goal * 100)) : 0;
    const eaten = mealsList().filter(e => e.date === t), cal = dayTotals(t).cal, cg = Number((S.settings.macGoal || {}).cal) || 0, showCal = macShown("cal");
    const fpct = cg ? Math.min(100, Math.round(cal / cg * 100)) : 0, left = cg - cal;
    const food = !eaten.length ? `<b>Add</b><small>Tap to log a meal</small>`
      : showCal && cg ? `<b data-cnt>${Math.abs(Math.round(left)).toLocaleString()}</b><i class="bar"><i style="width:${fpct}%"></i></i><small>${left >= 0 ? "calories left" : "calories over"} of ${cg.toLocaleString()}</small>`
      : `<b>${eaten.length}</b><small>${eaten.length === 1 ? "item" : "items"} logged${showCal ? ", " + Math.round(cal).toLocaleString() + " cal" : ""}</small>`;
    return `<div class="card tight movetoday"><div class="vlabel">Today at a glance</div>
      <div class="mvgrid"><button class="mvstat mvtap" id="mvsteps" style="--hue:var(--h-blue)" aria-label="${b.steps ? "Change today's steps" : "Add today's steps"}"><i class="mvplus" aria-hidden="true">${I.plus}</i><span>Steps</span><b${b.steps ? " data-cnt" : ""}>${b.steps ? b.steps.toLocaleString() : "Add"}</b>${goal ? `<i class="bar"><i style="width:${pct}%"></i></i>` : ""}<small>${rest && b.total ? calTxt(b.total) + " active cal" : goal ? "Goal " + goal.toLocaleString() : "From your phone or watch"}</small></button>
      <a class="mvstat mvtap foodtile" href="#/foodlog" style="--hue:var(--h-orange)" aria-label="Food today"><i class="mvplus" aria-hidden="true">${I.plus}</i><span>Food</span>${food}</a></div>
      ${quickCard()}</div>`;
  }
  function bindMoveToday() {
    if ($("#mvsteps")) $("#mvsteps").onclick = () => logSteps();
    if ($("#mvloga")) $("#mvloga").onclick = () => logActivity();
  }

  // Progress: the last 7 days of steps and calories burned.
  function moveWeekCard() {
    const t = todayISO(), days = [6, 5, 4, 3, 2, 1, 0].map(i => dayAdd(t, -i)), burns = days.map(dayBurn), rest = restingPerDay(), goal = Number(S.settings.stepGoal) || 0;
    const stepDays = burns.filter(b => b.steps).length, totSteps = burns.reduce((s, b) => s + b.steps, 0), totCal = burns.reduce((s, b) => s + b.total, 0);
    const chart = barWeek(days, burns.map(b => b.steps), { goal, label: v => v.toLocaleString() + " steps", aria: "Steps each day this week", goalTxt: g => "Goal " + g.toLocaleString() });
    return `<div class="card"><div class="row between"><h3 style="margin:0">Steps and calories</h3><button class="btn small" id="pmsteps">Log steps</button></div>
      <div class="wtiles mvtiles"><div class="wtile"><span>Avg steps</span><b>${stepDays ? Math.round(totSteps / stepDays).toLocaleString() : "0"}</b><small>${stepDays} of 7 days logged</small></div>
      <div class="wtile"><span>Active calories</span><b>${rest ? calTxt(totCal) : "?"}</b><small>${rest ? "last 7 days" : "Log your weight"}</small></div>
      <div class="wtile"><span>Resting burn</span><b>${rest ? calTxt(rest) : "?"}</b><small>a day, about</small></div></div>
      ${stepDays ? chart : emptyBox(I.walk, "blue", "Add your steps from your phone or watch each day to see your week here.")}${burnHow()}</div>`;
  }

  // A simple 7 day bar chart. Days with nothing logged show a small dash.
  function barWeek(days, vals, o = {}) {
    const W = 320, H = 156, top = 14, base = 124, goal = o.goal || 0;
    const max = Math.max(goal * 1.15, ...vals.map(v => v * 1.08), 1), y = v => base - (base - top) * v / max, col = W / 7, bw = 26;
    const bars = days.map((d, i) => { const v = vals[i], x = i * col + (col - bw) / 2, yy = y(v), r = Math.min(4, (base - yy) / 2), dt = new Date(d + "T12:00:00");
      const lab = `${foodDay(d)}: ${v > 0 ? o.label(v) : "nothing logged"}`, href = o.href ? o.href(d) : null, tag = href ? "a" : "g";
      return `<${tag}${href ? ` href="${href}"` : ` tabindex="0"`} class="wbar" aria-label="${esc(lab)}" data-tip="${esc(lab)}"><rect x="${i * col}" y="0" width="${col}" height="${H}" fill="transparent"/>
        ${v > 0 ? `<path class="wb" d="M${x},${base} V${yy + r} Q${x},${yy} ${x + r},${yy} H${x + bw - r} Q${x + bw},${yy} ${x + bw},${yy + r} V${base} Z"/>` : `<rect class="wnone" x="${x + bw / 2 - 5}" y="${base - 3}" width="10" height="3" rx="1.5"/>`}
        <text x="${i * col + col / 2}" y="${base + 16}" text-anchor="middle" class="wlab">${dt.toLocaleDateString(undefined, { weekday: "short" })}</text><text x="${i * col + col / 2}" y="${base + 29}" text-anchor="middle" class="wlab dim">${dt.getDate()}</text></${tag}>`; }).join("");
    const gl = goal ? `<line x1="0" x2="${W}" y1="${y(goal)}" y2="${y(goal)}" class="wgoal"/><text x="${W}" y="${y(goal) - 4}" text-anchor="end" class="wlab">${esc(o.goalTxt ? o.goalTxt(goal) : "Goal")}</text>` : "";
    return `<div class="wchart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.aria || "")}"><line x1="0" x2="${W}" y1="${base}" y2="${base}" class="wbase"/>${gl}${bars}</svg><div class="wtip" hidden></div></div>`;
  }
  function bindCharts() {
    $$(".wtchart").forEach(ch => { if (ch.dataset.bound) return; ch.dataset.bound = 1; const tip = $(".wttip", ch);
      $$(".whit", ch).forEach(r => { const show = () => { tip.textContent = r.dataset.tip; tip.hidden = false; tip.style.left = (Number(r.dataset.x) * 100) + "%"; tip.style.top = (Number(r.dataset.y) * 100) + "%"; };
        r.addEventListener("pointerenter", show); r.addEventListener("click", show); r.addEventListener("pointerleave", () => tip.hidden = true); }); });
    $$(".wchart").forEach(ch => { const tip = $(".wtip", ch); if (!tip || ch.dataset.bound) return; ch.dataset.bound = 1;
      $$(".wbar", ch).forEach(a => { const show = () => { const r = a.getBoundingClientRect(), c = ch.getBoundingClientRect(); tip.textContent = a.dataset.tip; tip.hidden = false; tip.style.left = Math.max(0, Math.min(c.width - tip.offsetWidth, r.left - c.left + r.width / 2 - tip.offsetWidth / 2)) + "px"; };
        a.addEventListener("pointerenter", show); a.addEventListener("focus", show); a.addEventListener("click", show); a.addEventListener("pointerleave", () => tip.hidden = true); a.addEventListener("blur", () => tip.hidden = true); }); });
  }

  // ---------- Plan ----------
  let chOpen = false;
  routes.plan = () => {
    const p = P(), wk = week(), ph = Planner.phaseFor(wk), t = Planner.tune(p), L = labelsList(), nx = nextLabel();
    const ws = L.map(l => planWorkout(p, S.plan, l, wk));
    const row = it => { const ex = EX[it.id]; return `<li class="prow" style="--pc:${pat(ex)[1]}"><button class="libitem grow" data-open="${it.id}"><img loading="lazy" src="${thumb(ex.videos[0].id)}" alt=""><div class="grow"><b>${esc(ex.name)}</b><div class="small muted">${it.sets ? `${it.sets} sets of ${esc(repsTxt(it))}` : esc(it.note)}</div></div></button>
      <button class="btn small ghost" data-adjust="${it.id}" aria-label="Change ${esc(ex.name)}">Change</button></li>`; };
    const boosts = [[-1, "Gentler"], [0, "Standard"], [1, "Step it up"], [2, "Push me"]];
    const boostTxt = { "-1": "Easier versions and 2 sets. Good for flare ups, coming back after time off, or a rough stretch.", "0": "Your plan steps up on its own as you move through the phases.", "1": "Unlocks the next level of each exercise early.", "2": "Two levels ahead. Only if everything feels easy and pain free." };
    const limits = p.limits || [], swaps = Object.entries(t.swap).filter(([a, b]) => EX[a] && EX[b]), avoided = t.avoid.filter(id => EX[id]);
    const noFit = Object.entries(t.noFit).filter(([id]) => EX[id]), alone = noFit.filter(([id]) => !EX[t.swap[id]]), onces = Object.entries(t.once).filter(([a, b]) => EX[a] && EX[b]);
    const chRow = (txt, sub, attr, btn) => `<li class="row between"><span class="small">${txt}${sub ? `<span class="tiny muted" style="display:block">${sub}</span>` : ""}</span><button class="btn small ghost" ${attr}>${btn}</button></li>`;
    const misfit = id => t.noFit[id] ? `Your ${esc(Planner.gearName(t.noFit[id]))} didn't work for it` : "";
    const changes = [...onces.map(([a, b]) => chRow(`${esc(EX[b].name)} in place of ${esc(EX[a].name)}`, "Next time only", `data-unonce="${a}"`, "Undo")),
      ...t.noGear.map(k => chRow(`Nothing that uses your ${esc(Planner.gearName(k))}`, "", `data-ungear="${k}"`, "Bring back")),
      ...swaps.map(([a, b]) => chRow(`${esc(EX[b].name)} in place of ${esc(EX[a].name)}`, misfit(a), `data-unswap="${a}"`, "Undo")),
      ...alone.map(([id]) => chRow(`${esc(EX[id].name)} left out`, misfit(id), `data-unfit="${id}"`, "Bring back")),
      ...avoided.map(id => chRow(`${esc(EX[id].name)} taken out`, "", `data-unavoid="${id}"`, "Bring back"))];
    const chList = changes.length ? `<ul class="list" style="margin-top:8px">${changes.join("")}</ul>` : "";
    const prog = Planner.program(p);
    const pullMissing = !prog && !ws.some(w => w.items.some(i => EX[i.id].pattern === "pull"));
    app.innerHTML = `${header("Your plan", "Week " + wk + ", phase " + ph)}
      ${comebackOn() ? `<div class="banner info small"><b>Comeback week</b> until ${fmtDate(S.comeback.until)}. Everything below is 2 sets and a little easier. Your full plan comes back after.</div>` : ""}
      ${readyBanner()}
      <div class="card"><div class="row between"><h3 style="margin:0">This week</h3><button class="btn small" id="qlog">${I.check} Log a workout</button></div>${tracker()}
        <details class="tips" id="diffday" style="margin-top:12px"><summary>Do something different today</summary><div class="in"><button class="btn small ghost block" id="myw">${I.dumbbell} My workouts${myWorkouts().length ? ` (${myWorkouts().length})` : ", build your own"}</button><div class="planbtns"><button class="btn small ghost" id="circgo">${I.bolt} Circuit day</button><button class="btn small ghost" id="strgo">${I.heart} Guided stretch</button><button class="btn small ghost" id="awaygo">${I.walk} Somewhere else today</button></div></div></details>
        <div class="row wrap" style="margin-top:12px"><span class="pill green">${S.plan.strengthDays} strength days</span>${S.plan.moveDays ? `<span class="pill blue">${S.plan.moveDays} move day${S.plan.moveDays > 1 ? "s" : ""}</span>` : ""}<span class="pill">${S.plan.minutes} min</span>${S.plan.bmi ? `<span class="pill">BMI ${S.plan.bmi}</span>` : ""}</div></div>
      ${fold("prog", "Program", `${esc(prog ? prog.name : "Built for me")}${prog && t.program === "my_gear" ? `, ${Planner.gearOwned(p).length - (t.gearOff || []).filter(k => Planner.gearOwned(p).includes(k)).length} of ${Planner.gearOwned(p).length} pieces of equipment` : ""}`, `<div class="row between"><p class="lbl" style="margin:0">Your program</p><button class="btn small ghost" id="progmore" aria-expanded="false">Change</button></div>
        <div class="progpick closed" id="progseg" role="radiogroup" aria-label="Program">${[["", { name: "Built for me" }], ...Planner.programsFor(p)].map(([k, v]) => { const on = k ? !!prog && t.program === k : !prog, ic = PROG_ICON[k] || I.star;
          const meta = !k ? "Adapts to you as you grow" : [v.weeks ? v.weeks + " weeks" : "Ongoing", v.seated ? "seated" : ""].filter(Boolean).join(", ");
          return `<button data-pv="${k}" class="ptile${on ? " on" : ""}${k ? "" : " wide"}" role="radio" aria-checked="${on}"><span class="pic">${ic}</span><span class="ptxt"><b>${esc(v.short || v.name)}</b><small>${esc(meta)}</small></span><span class="pchk" aria-hidden="true">${I.check}</span></button>`; }).join("")}</div>
        <p class="tiny muted">${prog ? esc(prog.blurb) : "Your workouts are picked from your answers, equipment, and anything you're working around, and they step up on their own."}</p>
        ${gearBox(p, prog, t, wk)}
        ${prog && prog.weeks && wk > prog.weeks ? `<div class="banner info small"><b>You finished ${esc(prog.name)}.</b> That's ${prog.weeks} weeks of showing up. You can keep going at this level as long as you like, or tap Built for me to get a plan that keeps growing with you.</div>` : ""}
        ${prog ? `<label class="field"><span class="lbl">Started on</span><input type="date" id="pstart" value="${esc(S.plan.startDate)}"></label>
        ${prog.extras ? `<label class="check"><input type="checkbox" id="pextras" ${t.extras ? "checked" : ""}><span>Add the extras after week 4: reverse lunges and the barbell squat on A, curls and lateral raises on B</span></label>` : ""}
        <p class="tiny muted" style="margin-bottom:0">${prog.note ? esc(prog.note) : "Pull up practice moves to negatives and band assisted pull ups in week 4, and to thinner bands in week 9. If you need more time in a stage, use Change on that exercise."}</p>` : ""}`, "card")}
      <div class="cols">${ws.map(w => fold("plan" + w.label, `Workout ${w.label}`, `${w.label === nx ? "Next up. " : ""}${w.items.length + (w.pullup ? 1 : 0)} exercises${w.cardio ? " and a finisher" : ""}`, `
        <ul class="list">${w.items.concat(w.pullup ? [w.pullup] : []).map(row).join("")}${w.cardio ? row(w.cardio) : ""}</ul>
        ${w.label === nx ? `<a class="btn primary block" href="#/workout" style="margin-top:10px">Start Workout ${w.label}</a>` : ""}`, "card routine" + (w.label === nx ? " isnext" : ""), w.label === nx)).join("")}</div>
      ${S.plan.moveDays ? `<div class="card"><h3>Move days</h3><p class="small muted" style="margin:0">Walk or do easy cardio for about ${Planner.walkMinutes(p, wk)} minutes. This grows by about 3 minutes each week up to 45.</p></div>` : ""}
      ${prog ? "" : fold("adjust", "Adjust my plan", `${t.routine === "ABC" ? "Three workouts" : "Two workouts"}, ${(boosts.find(b => b[0] === t.boost) || boosts[1])[1].toLowerCase()}${Planner.lifter(p) ? ", serious lifting" : ""}${t.mix ? ", mixed up" : ""}`, `
        <p class="lbl" style="margin-top:0">Workouts in your rotation</p>
        <div class="seg" data-set="routine"><button data-v="AB" class="${t.routine === "AB" ? "on" : ""}">Two: A and B</button><button data-v="ABC" class="${t.routine === "ABC" ? "on" : ""}">Three: A, B, and C</button></div>
        <p class="tiny muted">Two full body workouts that you alternate is the standard starting point trainers use with beginners. You repeat each move often enough to really learn it. A third workout adds variety once the basics feel familiar.</p>
        <p class="lbl">How hard you're pushing</p>
        <div class="seg" id="pushseg">${PUSH_OPTS.map(([v, l]) => `<button data-pushv="${v}" class="${(p.push || "steady") === v ? "on" : ""}">${l.split(".")[0]}</button>`).join("")}</div>
        <p class="tiny muted">${p.push === "all" && Planner.drive(p) !== "all" ? "Your health answers keep you on the steady track for now. Once your doctor gives you the go ahead, Difficulty below lets you step up." : esc(PUSH_OPTS.find(x => x[0] === (p.push || "steady"))[1].split(". ").slice(1).join(". "))}</p>
        <p class="lbl">Difficulty</p>
        <div class="seg" data-set="boost">${boosts.map(([v, l]) => `<button data-v="${v}" class="${t.boost === v ? "on" : ""}">${l}</button>`).join("")}</div>
        <p class="tiny muted">${boostTxt[t.boost]}</p>
        <label class="check liftsw"><input type="checkbox" id="lifter" ${Planner.lifter(p) ? "checked" : ""} ${Planner.cautious(p) ? "disabled" : ""}><span><b>Serious lifting</b><span class="small muted" style="display:block">${Planner.cautious(p) ? (p.screening || []).length ? "Your health answers keep this off for now. If your doctor clears you for heavy lifting, update your health check in Update my info." : "This one stays off with your age or weight. Step it up above adds more when you're ready." : "For people who already know their way around the weights. Barbell lifts open up right away, the big lifts go to 4 sets of 6 to 8 reps with 2 to 3 minutes of rest, and the weight goes up as soon as you hit every rep."}</span></span></label>
        <p class="lbl">Variety</p>
        <div class="row"><button class="btn grow" id="mix">${I.shuffle} Mix it up</button>${t.mix ? `<button class="btn ghost grow" id="unmix">Back to original</button>` : ""}</div>
        <p class="tiny muted" style="margin-bottom:0">${t.mix ? `You're on variation ${t.mix + 1}. ` : ""}Mix it up swaps in different exercises that work the same muscles at your level. Tap it again any time for another set. To change just one exercise, tap Change next to it.</p>`, "card")}
      <div class="card"><div class="row between"><h3 style="margin:0">Working around</h3><a class="btn small ghost" href="#/setup/2">Edit</a></div>
        ${limits.length ? `<div class="row wrap" style="gap:6px;margin-top:10px">${limits.map(l => `<button class="chipx" data-unlimit="${l}" aria-label="Stop working around ${esc(partName(l))}">${esc(partName(l))} ${I.close}</button>`).join("")}</div>` : `<p class="small muted" style="margin:8px 0 0">Nothing right now. If a joint starts bothering you, tap Change on any exercise, or Edit here.</p>`}
        ${p.limitNote ? `<p class="small" style="margin:10px 0 0"><b>Your note:</b> ${esc(p.limitNote)}</p>` : ""}
        ${changes.length > 3 ? `<details class="tips" id="chfold" style="margin-top:12px"${chOpen ? " open" : ""}><summary>${changes.length} exercise changes</summary><div class="in">${chList}</div></details>` : chList}</div>
      <div class="cols">
      <div class="card"><h3>Where you are</h3><div class="tl">${PHASES.map((x, i) => `<div class="tl-step ${i + 1 < ph ? "past" : i + 1 === ph ? "now" : ""}"><i>${i + 1 < ph ? I.check : i + 1}</i><b>${x[0]}</b><span class="tiny muted">${x[1]}</span></div>`).join("")}</div>
        ${phaseBar()}<p class="small muted" style="margin:10px 0 0">${PHASES[ph - 1][2]}</p></div>
      <div class="card"><h3>Last 8 weeks</h3>${historyBars()}<p class="tiny muted" style="margin:8px 0 0">Goal: ${S.plan.strengthDays} strength workouts a week. <span style="color:var(--green)">Green</span> is strength, <span style="color:var(--blue)">blue</span> is walks and cardio.</p></div></div>
      ${fold("rules", "Ground rules", "A few simple rules for every workout", `<ul class="small" style="padding-left:20px;margin:0">
        <li>Pick weights where the last 2 reps are challenging but your form stays clean.</li>
        <li>Breathe out on the hard part of every rep.</li><li>Soreness the first couple of weeks is normal. Sharp or joint pain isn't. Stop and swap.</li>
        <li>Use the talk test. If you can't speak a short sentence, ease off.</li><li>Sleep, water, and real food do as much as the workouts.</li>
        ${(p.goals || []).includes("pullup") ? `<li>Pull up practice comes after your strength work. Never go to failure. Make sure the bar is anchored and rated for your bodyweight.</li>` : ""}</ul>`, "card")}
      ${pullMissing ? `<div class="banner info small"><b>Tip:</b> Your plan has no pulling exercises because they need some equipment. A basic set of resistance bands usually costs less than $25 and unlocks rows and pull aparts, which balance out your posture. Add them in Update my info once you have them.</div>` : ""}
      <div class="row"><a class="btn grow" href="#/setup/1">Update my info</a><a class="btn grow" href="#/printplan">Print my plan</a></div>`;
    $$("[data-open]").forEach(b => b.onclick = () => openExercise(b.dataset.open));
    $$("[data-adjust]").forEach(b => b.onclick = () => adjustModal(b.dataset.adjust));
    $("#qlog").onclick = () => quickLog();
    $("#myw").onclick = () => myWorkoutsModal();
    $("#circgo").onclick = () => circuitModal(); $("#strgo").onclick = () => stretchModal(); $("#awaygo").onclick = () => awayModal();
    if ($("#gearday")) $("#gearday").onclick = () => gearDayModal();
    $$("[data-set] [data-v]").forEach(b => b.onclick = () => {
      const k = b.parentElement.dataset.set, v = k === "boost" ? Number(b.dataset.v) : b.dataset.v;
      if (k === "boost" && v > t.boost && Planner.cautious(p) && !confirm("With your age, weight, or health answers, it's smart to check with your doctor before you push harder. Have they said it's okay?")) return;
      tuneSet(x => { x[k] = v; if (k === "boost") x.at = strengthCount(); });
      toast(k === "routine" ? (v === "ABC" ? "Three workouts in your rotation now." : "Back to two workouts.") : "Difficulty set to " + boosts.find(z => z[0] === v)[1].toLowerCase() + ".");
      render();
    });
    if ($("#lifter")) $("#lifter").onchange = e => {
      const on = e.target.checked;
      if (on && !confirm("Serious lifting means heavier weights and faster jumps. Warm up well, use a spotter or safety pins on bench and squats, and stop if anything hurts. Turn it on?")) { e.target.checked = false; return; }
      tuneSet(x => { x.lifter = on; });
      toast(on ? "Serious lifting is on. Your plan has been rebuilt." : "Serious lifting is off. Back to the standard plan.");
      render();
    };
    $("#progmore").onclick = () => { const g = $("#progseg"), shut = g.classList.toggle("closed"); $("#progmore").textContent = shut ? "Change" : "Done"; $("#progmore").setAttribute("aria-expanded", !shut); };
    $$("#progseg [data-pv]").forEach(b => b.onclick = () => {
      const v = b.dataset.pv; if (v === (prog ? t.program : "")) return;
      if (v && !confirm(`Switch to ${Planner.PROGRAMS[v].name}? Your history stays. Week 1 starts today, and you can change the start date after.`)) return;
      tuneSet(x => { x.program = v; });
      S.active = null;
      if (v) S.plan.startDate = todayISO();
      save(); toast(v ? "You're on " + Planner.PROGRAMS[v].name + "." : "Back to the plan built for you."); render();
    });
    if ($("#pstart")) $("#pstart").onchange = e => { if (!e.target.value) return; S.plan.startDate = e.target.value; S.plan.asOf = todayISO(); tuneSet(() => {}); toast("Start date saved."); render(); };
    if ($("#mywts")) $("#mywts").onclick = () => myWeightsModal();
    if ($("#gearshake")) $("#gearshake").onclick = () => { if (!activeSafe()) return; tuneSet(x => { x.gearShake = (x.gearShake || 0) + 1; }); S.active = null; save(); toast("A whole new set of exercises is in. Watch the demos before you start."); render(); };
    if ($("#gearback")) $("#gearback").onclick = () => { if (!activeSafe()) return; tuneSet(x => { x.gearShake = 0; }); S.active = null; save(); toast("Back to this block's original exercises."); render(); };
    $$("[data-gear]").forEach(b => b.onclick = () => { const k = b.dataset.gear, off = Planner.tune(p).gearOff || [], out = !off.includes(k);
      if (out && Planner.gearOwned(p).length - off.length <= 2) return toast("Keep at least 2 pieces so there's enough to build your workouts.");
      if (!activeSafe()) return; tuneSet(x => { x.gearOff = out ? [...off, k] : off.filter(z => z !== k); if (!out) x.noGear = x.noGear.filter(z => z !== k); }); S.active = null; save();
      toast(out ? `Leaving out your ${Planner.gearName(k)}. Your workouts have been rebuilt.` : `Your ${Planner.gearName(k)} is back in.`); render(); });
    if ($("#rackb")) $("#rackb").onclick = () => { if (!activeSafe()) return;
      S.profile.equipment = (S.profile.equipment || []).filter(k => k !== "pullbands").concat("rackbands"); S.profile.tune = Object.assign({}, S.profile.tune, { gearOff: (Planner.tune(p).gearOff || []).filter(k => k !== "pullbands") });
      S.active = null; save(); toast(Planner.available(P(), EX.rack_pullup) ? "Got it. Band pull ups are on Workout B, and band chin ups are on C." : "Got it. They'll join your workouts when your shoulders are ready."); render(); };
    if ($("#gogear")) $("#gogear").onclick = () => { const b = $('#progseg [data-pv="my_gear"]'); if (b) b.click(); };
    if ($("#pextras")) $("#pextras").onchange = e => { tuneSet(x => { x.extras = e.target.checked; }); toast(e.target.checked ? "Extras added from week 5 on." : "Extras taken out."); render(); };
    if ($("#mix")) $("#mix").onclick = () => { tuneSet(x => { x.mix += 1; }); toast("Fresh exercises are in. Watch the demos before you start."); render(); };
    if ($("#unmix")) $("#unmix").onclick = () => { tuneSet(x => { x.mix = 0; }); toast("Back to your original exercises."); render(); };
    $$("[data-unlimit]").forEach(b => b.onclick = () => { const l = b.dataset.unlimit; if (!confirm(`Stop working around ${partName(l).toLowerCase()}? Exercises that load it can come back into your plan.`)) return; tuneSet(() => { p.limits = limits.filter(x => x !== l); }); render(); });
    $$("[data-pushv]").forEach(b => b.onclick = () => {
      const v = b.dataset.pushv; if (v === (p.push || "steady")) return;
      tuneSet(() => { p.push = v; });
      toast(v === "all" ? (Planner.drive(p) === "all" ? "All in. Your plan climbs faster now." : "Saved. Your health answers keep the gentle start for now.") : v === "ease" ? "Easing in. Your plan will take it slower." : "Steady pace it is.");
      render();
    });
    if ($("#chfold")) $("#chfold").ontoggle = e => { chOpen = e.target.open; };
    $$("[data-unswap]").forEach(b => b.onclick = () => { tuneSet(x => { delete x.swap[b.dataset.unswap]; delete x.noFit[b.dataset.unswap]; }); render(); });
    $$("[data-unonce]").forEach(b => b.onclick = () => { tuneSet(x => { delete x.once[b.dataset.unonce]; }); render(); });
    $$("[data-unfit]").forEach(b => b.onclick = () => { tuneSet(x => { delete x.noFit[b.dataset.unfit]; }); render(); });
    $$("[data-ungear]").forEach(b => b.onclick = () => { const k = b.dataset.ungear; tuneSet(x => { x.noGear = x.noGear.filter(z => z !== k); x.gearOff = (x.gearOff || []).filter(z => z !== k); }); render(); });
    $$("[data-unavoid]").forEach(b => b.onclick = () => { tuneSet(x => { x.avoid = x.avoid.filter(i => i !== b.dataset.unavoid); }); render(); });
    bindTracker(); bindReady();
  };

  // My Gear: which of their pieces get used this week, and a button for a whole new set of exercises.
  function gearBox(p, prog, t, wk) {
    const owned = Planner.gearOwned(p);
    if (!prog) return Planner.programsFor(p).some(([k]) => k === "my_gear") ? `<button class="btn block gearcta" id="gogear">${I.flame} Put all my equipment to work</button>` : "";
    if (Planner.tune(p).program !== "my_gear") return "";
    const g = Planner.gearWeek(p, wk), used = owned.filter(k => g.used.includes(k)), off = owned.filter(k => g.off.includes(k)), left = owned.filter(k => !g.used.includes(k) && !off.includes(k));
    const chip = (k, cls, tag) => `<button class="gchip${cls}" data-gear="${k}" role="checkbox" aria-checked="${!off.includes(k)}" aria-label="${esc(Planner.gearName(k))}, ${tag}"><span class="gbox" aria-hidden="true">${off.includes(k) ? "" : I.check}</span><span class="gname">${esc(Planner.gearName(k))}${cls === " later" ? `<small>later</small>` : ""}</span></button>`;
    const inCount = owned.length - off.length;
    return `<div class="gearbox"><b>My equipment</b>
      <p class="small" style="margin:4px 0 0">Checked pieces are in your workouts. Uncheck anything you don't want to use.</p>
      <div class="gchips">${owned.map(k => off.includes(k) ? chip(k, " off", "unchecked, left out") : used.includes(k) ? chip(k, " on", "checked, used this week") : chip(k, " later", "checked, rotates in later")).join("")}</div>
      <p class="tiny muted" style="margin:8px 0 0">${inCount} of ${owned.length} checked. This week's workouts use ${used.length} of them.${left.length ? ` Ones marked later rotate in as your exercises change${left.includes("pullbands") && !owned.includes("rackbands") ? ". Pull up bands join the pull up practice around week 9" : ""}.` : ""}</p>
      ${owned.includes("pullupbar") && owned.includes("barbell") && !owned.includes("rackbands") ? `<button class="linkbtn small" id="rackb" style="margin-top:8px;display:flex">${I.plus} My bands strap across the rack</button>` : ""}
      <button class="linkbtn small" id="mywts" style="margin-top:8px">${I.dumbbell} Set the weights I own</button>
      <button class="linkbtn small" id="gearday" style="margin-top:4px;display:flex">${I.plan} Equipment for each workout: ${t.gearByDay ? "on" : "off"}</button>
      <div class="row" style="margin-top:10px"><button class="btn primary grow" id="gearshake">${I.shuffle} Shake it up</button>${t.gearShake ? `<button class="btn ghost grow" id="gearback">Undo</button>` : ""}</div>
      <p class="tiny muted" style="margin:6px 0 0">Shake it up swaps in a completely different set of exercises for all three workouts. They also rotate on their own every 4 weeks.</p></div>`;
  }
  // Optional: barbell on A, kettlebells on B. Tied to the workout instead of the weekday, so a missed day never scrambles it.
  function gearDayModal() {
    const p = P(), t = Planner.tune(p), off = t.gearOff || [], own = Planner.gearOwned(p).filter(k => !off.includes(k)), L = ["A", "B", "C"];
    let on = !!t.gearByDay; const d = {}; L.forEach(l => { const s = (t.gearDays || {})[l]; d[l] = s ? own.filter(k => s.includes(k)) : [...own]; if (!d[l].length) d[l] = [...own]; });
    modal(`<h2>Equipment for each workout</h2><p class="small muted">This is optional. Leave it off, and every workout can use everything you've checked. Turn it on to choose what each one uses. Your workouts go in order, so if you miss a day, nothing gets mixed up.</p>
      <label class="check"><input type="checkbox" id="gdon" ${on ? "checked" : ""}><span><b>Choose equipment for each workout</b></span></label>
      <div id="gdbox" ${on ? "" : "hidden"}>${L.map(l => `<p class="lbl">Workout ${l}</p><div class="gchips">${own.map(k => `<button class="gchip${d[l].includes(k) ? " on" : " off2"}" data-gd="${l}:${k}" role="checkbox" aria-checked="${d[l].includes(k)}"><span class="gbox" aria-hidden="true">${d[l].includes(k) ? I.check : ""}</span><span class="gname">${esc(Planner.gearName(k))}</span></button>`).join("")}</div>`).join("")}
      <p class="tiny muted" style="margin:10px 0 0">Some moves need two pieces, like a barbell and a bench, so check both. If nothing fits a spot, you'll get a bodyweight move.</p></div>
      <button class="btn primary block" id="gdsave" style="margin-top:14px">Save</button>`, (bg, close) => {
      $("#gdon", bg).onchange = e => { on = e.target.checked; $("#gdbox", bg).hidden = !on; };
      $$("[data-gd]", bg).forEach(b => b.onclick = () => { const [l, k] = b.dataset.gd.split(":"), add = !d[l].includes(k);
        if (!add && d[l].length <= 1) return toast(`Workout ${l} needs at least one piece.`);
        d[l] = add ? [...d[l], k] : d[l].filter(x => x !== k); b.classList.toggle("on", add); b.classList.toggle("off2", !add); b.setAttribute("aria-checked", add); $(".gbox", b).innerHTML = add ? I.check : ""; });
      $("#gdsave", bg).onclick = () => { if (!activeSafe()) return;
        tuneSet(x => { x.gearByDay = on; if (on) x.gearDays = d; }); if (S.active && !S.active.custom) { S.active = null; save(); }
        close(); toast(on ? "Saved. Your workouts have been rebuilt." : "Every workout can use all your checked equipment."); render(); };
    });
  }
  // Don't throw away a workout that's already been started without asking.
  function activeSafe() { const A = S.active; return !(A && A.items && A.items.some(r => (r.sets || []).some(x => x.done))) || confirm("You have a workout in progress. Changing exercises will clear it. Keep going?"); }

  function historyBars() {
    const ws = weekStart();
    const weeks = Array.from({ length: 8 }, (_, i) => {
      const s = new Date(ws); s.setDate(s.getDate() - 7 * (7 - i)); const e = new Date(s); e.setDate(e.getDate() + 7); const a = isoOf(s), b = isoOf(e);
      return { a, n: S.sessions.filter(x => x.type === "strength" && x.date >= a && x.date < b).length, m: S.activities.filter(x => x.date >= a && x.date < b).length };
    });
    const max = Math.max(S.plan.strengthDays, ...weeks.map(w => w.n + w.m), 1);
    return `<div class="hbars">${weeks.map((w, i) => `<div class="hb" title="Week of ${fmtDate(w.a)}: ${w.n} workouts, ${w.m} other activities"><div class="col"><i class="s" style="height:${w.n / max * 100}%"></i><i class="m" style="height:${w.m / max * 100}%"></i></div>
      <span>${i === 7 ? "Now" : new Date(w.a + "T12:00:00").toLocaleDateString(undefined, { month: "numeric", day: "numeric" })}</span></div>`).join("")}</div>`;
  }

  function openExercise(id) {
    const ex = EX[id];
    modal(`<span class="pill">${esc(ex.pattern)}</span><h2 style="margin-top:8px">${esc(ex.name)}</h2>
      <p class="small"><b>Start with:</b> ${(() => { const ft = Planner.available(P(), ex) && firstText({ id: ex.id, reps: (ex.dose || {}).reps }); return ft ? esc(ft + (startWords(ex) ? " " + startWords(ex) : "")) : esc(ex.start); })()}</p>${!Planner.available(P(), ex) ? `<div class="banner info small">Not in your plan right now because of your equipment, limitations, or floor setting.</div>` : ""}
      ${exNote(id) ? `<p class="exnote">${I.log}<span>${esc(exNote(id))}</span></p>` : ""}
      ${videos(ex)}${tips(ex).replace("<details class=\"tips\">", "<details class=\"tips\" open>")}
      ${formOk(ex.id) ? `<button class="btn small block ghost" data-form style="margin:8px 0">${I.coach} Check my form with the camera${FORM_EVERYONE ? "" : ` <span class="pill">Beta</span>`}</button>` : ""}
      <div class="swaps">${exHistory(id).length ? `<button class="btn small" data-hist2>${I.log} Your history</button>` : ""}${ex.easier ? `<button class="btn small ghost" data-open2="${ex.easier}">Easier: ${esc(EX[ex.easier].name)}</button>` : ""}${ex.harder ? `<button class="btn small ghost" data-open2="${ex.harder}">Harder: ${esc(EX[ex.harder].name)}</button>` : ""}</div>`, (bg, close) => {
      $$("[data-vid]", bg).forEach(b => b.onclick = () => { close(); playVideo(b.dataset.vid, b.dataset.ex); });
      $$("[data-open2]", bg).forEach(b => b.onclick = () => { close(); openExercise(b.dataset.open2); });
      if ($("[data-hist2]", bg)) $("[data-hist2]", bg).onclick = () => { close(); historyModal(id); };
      if ($("[data-form]", bg)) $("[data-form]", bg).onclick = () => { close(); openForm(id); };
    });
  }

  // ---------- Library ----------
  routes.library = () => {
    const groups = [["all", "All"], ["mine", "Fits me"], ["squat", "Legs"], ["hinge", "Hips"], ["push", "Push"], ["pull", "Pull"], ["core", "Core"], ["cardio", "Cardio"], ["mobility", "Stretch"], ["pullup", "Pull up"]];
    let f = sessionStorage.getItem("libf") || "mine", qy = "", gq = sessionStorage.getItem("libg") || "", more = false;
    const mineG = Planner.gearOwned(P()), restG = EQUIPMENT.map(x => x.id).filter(k => !["chair", "step"].includes(k) && !mineG.includes(k) && EXERCISES.some(e => e.eq.some(o => o.includes(k))));
    const gOpt = k => { const n = Planner.gearName(k); return `<option value="${k}" ${gq === k ? "selected" : ""}>${esc(n[0].toUpperCase() + n.slice(1))}</option>`; };
    const doneN = {}; S.sessions.forEach(x => (x.items || []).forEach(i => { if ((i.sets || []).length) doneN[i.id] = (doneN[i.id] || 0) + 1; }));
    const inst = !(matchMedia("(display-mode: standalone)").matches || navigator.standalone);
    const tiles = [["#/devotions", I.heart, "Devotionals", "purple"], ["#/recipes", I.book, "Simple recipes", "green"], ["#/food", I.fork, "Food habits", "orange"], ["#/guide", I.plan, "First two weeks", "blue"],
      ["#/stories", I.group, "Member stories", "pink"], ["#/story", I.flame, "Why this app exists", "gold"], ...(inst ? [["#/install", I.plus, "Install the app", "teal"]] : [])];
    app.innerHTML = `${header("Library", EXERCISES.length + " exercise videos")}
      <div class="vlabel" style="margin:4px 0 8px">More for the journey</div>
      <div class="jgrid">${tiles.map(([h, ic, t, hu], i) => `<a class="jtile${tiles.length % 2 && i === tiles.length - 1 ? " wide" : ""}" href="${h}" style="--hue:var(--h-${hu})"><span class="pic">${ic}</span><span class="ptxt"><b>${t}</b></span></a>`).join("")}</div>
      <h3 style="margin:22px 0 10px">Exercises</h3>
      <div class="fsearch lsearch">${I.search}<input type="search" id="lq" placeholder="Search exercises" aria-label="Search exercises" autocomplete="off"></div>
      <div class="lfilt" id="lf" role="tablist" aria-label="Filter exercises">${groups.map(([k, l]) => `<button class="${k === f ? "on" : ""}" role="tab" aria-selected="${k === f}" data-f="${k}">${l}</button>`).join("")}</div>
      <label class="field lgear"><span>Equipment</span><select id="lg"><option value="">Any equipment</option><option value="none" ${gq === "none" ? "selected" : ""}>No equipment</option>${mineG.length ? `<optgroup label="Yours">${mineG.map(gOpt).join("")}</optgroup>` : ""}${restG.length ? `<optgroup label="Everything else">${restG.map(gOpt).join("")}</optgroup>` : ""}</select></label>
      <p class="tiny muted" id="lc" aria-live="polite" style="margin:0 0 10px"></p>
      <div class="libgrid" id="ll"></div><button class="btn block" id="lmore" style="margin-top:12px" hidden>Show all</button>`;
    const draw = () => {
      const match = e => (f === "all" || (f === "mine" ? Planner.available(P(), e) : f === "squat" ? ["squat", "lunge", "calves"].includes(e.pattern) : f === "push" ? ["push", "shoulders", "arms"].includes(e.pattern) : f === "mobility" ? ["mobility", "skill"].includes(e.pattern) : f === "core" ? ["core", "carry"].includes(e.pattern) : e.pattern === f)) && (!gq || (gq === "none" ? e.eq.some(o => o.every(k => k === "chair" || k === "step")) : e.eq.some(o => o.includes(gq)))) && e.name.toLowerCase().includes(qy);
      const found = EXERCISES.filter(match).sort((a, b) => (doneN[b.id] || 0) - (doneN[a.id] || 0)), items = more ? found : found.slice(0, 24);
      $("#lmore").hidden = items.length === found.length; $("#lmore").textContent = `Show all ${found.length}`;
      $("#lc").textContent = found.length ? `${found.length} ${found.length === 1 ? "exercise" : "exercises"}${found.some(e => doneN[e.id]) ? ". The ones you've done come first." : ""}` : "";
      $("#ll").innerHTML = items.length ? items.map(e => `<button class="lcard" data-open="${e.id}" style="--pc:${pat(e)[1]}"><div class="lthumb"><img loading="lazy" src="${thumb(e.videos[0].id)}" alt=""><span class="play">${I.play}</span></div>
        <div class="lmeta">${chip(e)}<b>${esc(e.name)}</b><span class="tiny muted">${LVL[e.lvl]}${doneN[e.id] ? `, done ${doneN[e.id]} ${doneN[e.id] === 1 ? "time" : "times"}` : Planner.available(P(), e) ? "" : ", not in your setup"}</span></div></button>`).join("") : `<p class="muted" style="grid-column:1/-1">Nothing matches. Try All, or Any equipment.</p>`;
      $$("[data-open]").forEach(b => b.onclick = () => openExercise(b.dataset.open));
    };
    const setF = v => { f = v; more = false; sessionStorage.setItem("libf", f); $$("#lf [data-f]").forEach(x => { x.classList.toggle("on", x.dataset.f === f); x.setAttribute("aria-selected", x.dataset.f === f); }); draw(); };
    $$("#lf [data-f]").forEach(b => b.onclick = () => setF(b.dataset.f));
    // Looking at something they don't own only makes sense across everything.
    $("#lg").onchange = e => { gq = e.target.value; sessionStorage.setItem("libg", gq); setF(f === "mine" && restG.includes(gq) ? "all" : f); };
    $("#lmore").onclick = () => { more = true; draw(); };
    $("#lq").oninput = e => { qy = e.target.value.toLowerCase().trim(); more = false; draw(); };
    draw();
  };

  // ---------- Progress ----------
  // This week's muscle map: sets since Monday, by muscle, on a simple front and back body.
  const MUSCLE_OF = { squat: { quads: 1, glutes: 1 }, lunge: { quads: 1, glutes: 1, hamstrings: .5 }, hinge: { hamstrings: 1, glutes: 1, lowerback: 1 },
    push: { chest: 1, triceps: 1, shoulders: .5 }, shoulders: { shoulders: 1, triceps: .5 }, pull: { upperback: 1, biceps: 1, traps: .5 },
    pullup: { upperback: 1, biceps: 1, forearms: .5 }, core: { abs: 1 }, carry: { forearms: 1, traps: 1 }, calves: { calves: 1 } };
  const MUSCLE_ID = { rear_delt_fly: { shoulders: 1, upperback: 1 }, face_pull: { shoulders: 1, upperback: 1 }, band_pull_apart: { shoulders: 1, upperback: 1 }, shrug: { traps: 1, forearms: .5 },
    farmer_carry: { forearms: 1, traps: 1, abs: .5 }, bird_dog: { abs: 1, lowerback: 1 }, hanging_knee_raise: { abs: 1, forearms: 1 }, db_pullover: { upperback: 1, chest: .5 }, db_fly: { chest: 1 },
    hip_thrust: { glutes: 1, hamstrings: .5 }, bb_hip_thrust: { glutes: 1, hamstrings: .5 }, glute_bridge: { glutes: 1, hamstrings: .5 }, leg_extension: { quads: 1 }, seated_knee_ext: { quads: 1 },
    suitcase_carry: { abs: 1, forearms: 1 }, clamshell: { glutes: 1 }, standing_hip_abd: { glutes: 1 }, seated_hip_abd: { glutes: 1 }, seated_leg_raise: { quads: 1 },
    leg_curl: { hamstrings: 1 }, kb_halo: { shoulders: 1, abs: .5 }, bench_dip: { triceps: 1, chest: .5 } };
  const MUSCLE_NAME = { chest: "Chest", shoulders: "Shoulders", biceps: "Biceps", triceps: "Triceps", forearms: "Forearms and grip", abs: "Core", quads: "Front of thighs", calves: "Calves",
    traps: "Upper traps", upperback: "Upper back", lowerback: "Lower back", glutes: "Glutes", hamstrings: "Back of thighs" };
  function musclesFor(id) {
    const ex = EX[id]; if (!ex) return {};
    if (MUSCLE_ID[id]) return MUSCLE_ID[id];
    if (ex.pattern === "arms") return /curl/.test(id) ? (/hammer/.test(id) ? { biceps: 1, forearms: 1 } : { biceps: 1, forearms: .5 }) : { triceps: 1 };
    return MUSCLE_OF[ex.pattern] || {};
  }
  function weekMuscles() {
    const from = isoOf(weekStart()); return musclesIn(S.sessions.filter(ss => ss.date >= from));
  }
  function musclesIn(list) {
    const out = {}; Object.keys(MUSCLE_NAME).forEach(k => out[k] = 0);
    let n = 0;
    list.forEach(ss => (ss.items || []).concat(circItems(ss)).forEach(it => {
      const sets = (it.sets || []).filter(z => z.done || Number(z.reps) > 0 || Number(z.lb) > 0).length; if (!sets) return; n++;
      Object.entries(musclesFor(it.id)).forEach(([m, f]) => { out[m] += sets * f; });
    }));
    return { v: out, n };
  }
  function bodySvg(v, back, a = 4, b = 9) {
    const lvl = k => { const x = v[k] || 0; return x <= 0 ? 0 : x < a ? 1 : x < b ? 2 : 3; };
    const sh = (k, s) => `<g class="mm m${lvl(k)}"><title>${MUSCLE_NAME[k]}: ${Math.round(v[k] || 0)} sets</title>${s}</g>`;
    const pair = (fn, a, b) => fn(a) + fn(b);
    const base = `<circle class="mb" cx="60" cy="20" r="13"/><rect class="mb" x="54" y="31" width="12" height="9" rx="3"/><circle class="mb" cx="19" cy="134" r="5"/><circle class="mb" cx="101" cy="134" r="5"/><ellipse class="mb" cx="51" cy="236" rx="8" ry="4"/><ellipse class="mb" cx="69" cy="236" rx="8" ry="4"/>`;
    const arms = k => sh(k, pair(x => `<ellipse cx="${x}" cy="80" rx="7" ry="15"/>`, 26, 94));
    const fore = sh("forearms", pair(x => `<ellipse cx="${x}" cy="113" rx="6" ry="15"/>`, 21, 99));
    const delts = sh("shoulders", pair(x => `<ellipse cx="${x}" cy="54" rx="11" ry="9"/>`, 33, 87));
    const calves = sh("calves", pair(x => `<rect x="${x}" y="186" width="12" height="44" rx="6"/>`, 45, 63));
    const front = `${delts}${sh("chest", pair(x => `<rect x="${x}" y="46" width="18" height="22" rx="6"/>`, 41, 61))}${sh("abs", `<rect x="46" y="71" width="28" height="40" rx="7"/>`)}${arms("biceps")}${fore}
      <rect class="mb" x="44" y="112" width="32" height="16" rx="6"/>${sh("quads", pair(x => `<rect x="${x}" y="129" width="16" height="52" rx="8"/>`, 43, 61))}${calves}`;
    const rear = `${sh("traps", `<path d="M47 38 L73 38 L84 52 L36 52 Z"/>`)}${delts}${sh("upperback", `<rect x="40" y="54" width="40" height="29" rx="8"/>`)}${sh("lowerback", `<rect x="46" y="86" width="28" height="22" rx="6"/>`)}${arms("triceps")}${fore}
      ${sh("glutes", pair(x => `<rect x="${x}" y="111" width="16" height="22" rx="8"/>`, 43, 61))}${sh("hamstrings", pair(x => `<rect x="${x}" y="135" width="16" height="46" rx="8"/>`, 43, 61))}${calves}`;
    return `<figure><svg viewBox="0 0 120 245" role="img" aria-label="${back ? "Back" : "Front"} of the body">${base}${back ? rear : front}</svg><figcaption>${back ? "Back" : "Front"}</figcaption></figure>`;
  }
  function muscleModal() {
    const { v, n } = weekMuscles(), ranked = Object.keys(v).filter(k => v[k] > 0).sort((a, b) => v[b] - v[a]), missing = Object.keys(v).filter(k => !v[k]);
    modal(`<h2>This week's muscle map</h2><p class="small muted">Every set you've done since Monday. The brighter the color, the more work that muscle got.</p>
      <div class="mmap">${bodySvg(v, false)}${bodySvg(v, true)}</div>
      <div class="mmleg" aria-hidden="true"><span><i class="m0"></i>Not yet</span><span><i class="m1"></i>A little</span><span><i class="m2"></i>Solid</span><span><i class="m3"></i>A lot</span></div>
      ${n ? `<p class="small" style="margin:12px 0 0"><b>Worked most:</b> ${ranked.slice(0, 3).map(k => MUSCLE_NAME[k]).join(", ")}.</p>
        ${missing.length ? `<p class="small" style="margin:6px 0 0"><b>Not yet this week:</b> ${missing.map(k => MUSCLE_NAME[k].toLowerCase()).join(", ")}. ${missing.length <= 3 ? "Your next workout might cover them." : "Plenty of week left."}</p>` : `<p class="small" style="margin:6px 0 0">You've hit every muscle group this week. That's a well rounded week.</p>`}`
      : `<p class="small" style="margin:12px 0 0">Nothing logged yet this week. Once you finish a workout, it lights up here.</p>`}
      ${balanceBlock()}
      <button class="btn block" data-close style="margin-top:14px">Close</button>`, (bg, close) => {
      if ($("#baladd", bg)) $("#baladd", bg).onclick = e => { const d = e.currentTarget.dataset; setExtra({ id: d.id, why: `Added for more ${d.low}` }); close(); toast(`${EX[d.id].name} is in your next workout.`); };
      if ($("#balundo", bg)) $("#balundo", bg).onclick = () => { setExtra(null); close(); toast("Taken off."); };
    });
  }
  routes.log = () => {
    const p = P(); const ws = [...S.weights].sort((a, b) => a.date < b.date ? -1 : 1);
    const total = S.sessions.filter(s => s.type === "strength").length;
    const mins = S.sessions.reduce((a, s) => a + (s.minutes || 0), 0) + S.activities.reduce((a, s) => a + (s.minutes || 0), 0);
    const hist = [...S.sessions.map(s => ({ ...s, k: "s" })), ...S.activities.map(a => ({ ...a, k: "a" }))].sort((a, b) => a.date < b.date ? 1 : -1).slice(0, 40);
    const cur = currentWeight(); const lost = lostLb();
    app.innerHTML = `${header("Progress", "Every step counts")}
      <div class="card statgrid"><div class="stat"><b data-cnt>${total}</b><span>Workouts</span></div><div class="stat"><b data-cnt>${mins}</b><span>Minutes</span></div><div class="stat"><b data-cnt>${streakWeeks()}</b><span>Week streak</span></div></div>
      <div class="trio"><button class="jtile" id="mmapbtn" style="--hue:var(--h-orange)"><span class="pic">${I.flame}</span><b>Muscle map</b></button><button class="jtile" id="calbtn" style="--hue:var(--h-green)"><span class="pic">${I.plan}</span><b>Calendar</b></button><button class="jtile" id="ckbtn" style="--hue:var(--h-purple)"><span class="pic">${I.dumbbell}</span><b>Strength check</b>${checkDue() ? `<span class="duedot">Ready</span>` : ""}</button></div>
      <div class="card"><div class="row between"><h3 style="margin:0">Weight</h3><button class="btn small" id="addw">Log weight</button></div>
        ${cur ? `<div class="row wrap" style="margin-top:10px;gap:16px"><div><div class="tiny muted">Current</div><b style="font-size:1.4rem">${cur} lb</b></div>${lost ? `<div><div class="tiny muted">Since start</div><b style="font-size:1.4rem;color:${lost > 0 ? "var(--green)" : "var(--text)"}">${lost > 0 ? "-" : "+"}${Math.abs(lost)} lb</b>${lost >= 5 ? ` <button class="linkbtn small" id="sharelb">Share</button>` : ""}</div>` : ""}${p.goalLb && !keepNow() ? `<div><div class="tiny muted">Goal</div><b style="font-size:1.4rem">${p.goalLb} lb</b></div>` : ""}</div>` : ""}
        ${lost >= 4 ? `<p class="small" style="margin:10px 0 0">${pctLost() >= 1 ? `That's ${pctLost()}% of your starting weight. ` : ""}It's like setting down ${weighsLike(lost)} you used to carry everywhere.</p>` : ""}
        ${keepRow()}
        ${journeyOk() && !keepNow() ? `<div class="seg wvseg" role="tablist" aria-label="Weight view"><button data-wv="t" class="${wMode() === "t" ? "on" : ""}">Trend</button><button data-wv="j" class="${wMode() === "j" ? "on" : ""}">Journey to my goal</button></div>` : ""}
        <div id="wview">${journeyOk() && !keepNow() && wMode() === "j" ? goalMap() : ws.length > 1 ? chart(ws) : emptyBox(I.log, "purple", "Log your weight once a week, same time of day, to see your trend here. The scale bounces around day to day, so watch the trend, not single numbers.")}</div></div>
      ${moveWeekCard()}
      ${winsCard()}
      ${strengthCard()}
      ${monthsCard()}
      ${trackCard()}
      ${badgeRow()}
      <div class="card"><div class="row between"><h3 style="margin:0">History</h3><button class="btn small" id="adda">Log activity</button></div>
        <div class="hlist">${hist.length ? hist.map((h, hi) => (hi === 5 ? `<div class="hmore" hidden>` : "") + `<details class="hrow"><summary><span class="hic ${h.k === "s" ? "s" : "a"}">${h.k === "s" ? I.dumbbell : I.walk}</span><span class="grow"><b>${h.k === "s" ? esc(wName(h)) : esc(h.kind)}</b><span class="tiny muted">${fmtDate(h.date)}, ${h.minutes || 0} min${restingPerDay() ? ", about " + calTxt(h.k === "s" ? sessCal(h) : actCal(h)) + " cal" : ""}${h.pain ? ", noted pain" : ""}</span></span></summary>
          <div class="hin small">${[h.effort ? (typeof h.effort === "number" ? "Effort " + h.effort + " out of 10" : "Felt " + h.effort) : "", h.feel ? "Felt " + esc(h.feel.toLowerCase()) : "", h.quick ? "Logged as done" : ""].filter(Boolean).join(". ")}
          ${h.circuit ? `<div style="margin-top:6px">${circLine(h)}</div>` : ""}${h.k === "s" ? `<div style="margin-top:6px">${(h.items || []).map(it => `<div><b>${esc(EX[it.id] ? EX[it.id].name : it.id)}</b>: ${it.sets.map(s => s.reps + (s.lb ? " x " + s.lb + " lb" : "")).join(", ") || "no sets logged"}</div>`).join("")}</div>` : ""}
          ${h.notes ? `<div style="margin-top:6px"><i>${esc(h.notes)}</i></div>` : ""}${h.pain ? `<div style="color:var(--red);margin-top:6px">Noted pain</div>` : ""}
          <div class="row wrap" style="gap:8px;margin-top:10px"><button class="btn small" data-fix="${h.k}:${h.id}">Fix a mistake</button><button class="btn small ghost" data-del="${h.k}:${h.id}">Delete this entry</button></div></div></details>`).join("") + (hist.length > 5 ? `</div><button class="btn small ghost block" id="hshow" style="margin-top:8px">Show ${hist.length - 5} more</button>` : "") : emptyBox(I.dumbbell, "green", "Your workouts will show up here. Finish your first one and it'll be waiting for you.")}</div></div>`;
    if ($("#hshow")) $("#hshow").onclick = () => { $(".hmore").hidden = false; $("#hshow").remove(); };
    bindBadgeRow();
    $("#addw").onclick = logWeight;
    bindKeep(); $("#mmapbtn").onclick = muscleModal; $("#calbtn").onclick = calendarModal; $("#ckbtn").onclick = checkModal;
    $$("[data-lift]").forEach(b => b.onclick = () => historyModal(b.dataset.lift, true));
    if ($("#goalset")) $("#goalset").onclick = () => goalModal();
    $$("[data-wv]").forEach(b => b.onclick = () => { try { sessionStorage.setItem("wmode", b.dataset.wv); } catch (e) { } $$("[data-wv]").forEach(x => x.classList.toggle("on", x === b));
      $("#wview").innerHTML = wMode() === "j" ? goalMap() : ws.length > 1 ? chart(ws) : emptyBox(I.log, "purple", "Log your weight once a week, same time of day, to see your trend here. The scale bounces around day to day, so watch the trend, not single numbers."); bindCharts(); });
    $("#adda").onclick = () => logActivity(); bindWins(); drawPhotos();
    $("#pmsteps").onclick = () => logSteps(); bindCharts();
    $("#addm").onclick = measModal; $("#addh").onclick = healthModal;
    if ($("#sharein")) $("#sharein").onclick = () => { const l = measList(); const t = MEAS.reduce((a, [k]) => { const f = l.find(m => m[k]), z = [...l].reverse().find(m => m[k]); return f && z && f !== z ? a + (f[k] - z[k]) : a; }, 0); shareCard({ big: `${Math.round(t * 10) / 10} in`, title: "gone so far", sub: "The scale isn't the only way to measure progress." }); };
    if ($("#sharelb")) $("#sharelb").onclick = () => shareCard({ big: `${lost} lb`, title: "down so far", sub: "One workout, one meal, one day at a time." });
    $$("[data-sharebadge]").forEach(m => m.onclick = () => shareCard(badgeCard(BADGES.find(b => b.id === m.dataset.sharebadge))));
    $$("[data-fix]").forEach(b => b.onclick = () => { const [k, id] = b.dataset.fix.split(":"); fixEntry(k, id); });
    $$("[data-del]").forEach(b => b.onclick = () => { if (!confirm("Delete this entry?")) return; const [k, id] = b.dataset.del.split(":"); if (k === "s") { const ss = S.sessions.find(x => x.id === id); S.sessions = S.sessions.filter(x => x.id !== id); if (ss) rebuildBests((ss.items || []).map(x => x.id), ss.date); } else S.activities = S.activities.filter(x => x.id !== id); S.deleted = [...(S.deleted || []), id]; save(); render(); });
  };

  // Progress: measurements, doctor numbers, and photos share one card, each opened with a tap.
  function trackCard() {
    const ml = measList(), hl = healthList();
    const inGone = (() => { const f = k => ml.find(m => m[k]), z = k => [...ml].reverse().find(m => m[k]); return MEAS.reduce((t, [k]) => { const a = f(k), b = z(k); return a && b && a !== b ? t + (a[k] - b[k]) : t; }, 0); })();
    const msub = !ml.length ? "Not started yet. Inches drop when the scale won't." : inGone > 0 ? `${Math.round(inGone * 10) / 10} inches gone. Last measured ${fmtDate(ml[ml.length - 1].date)}` : `Last measured ${fmtDate(ml[ml.length - 1].date)}`;
    const hsub = !hl.length ? "Blood pressure, A1C, and resting pulse" : `Last added ${fmtDate(hl[hl.length - 1].date)}`;
    return `<div class="card track"><h3>More to track</h3>
      ${fold("meas", "Measurements", msub, measCard(), "trow")}
      ${fold("health", "Doctor numbers", hsub, healthCard(), "trow")}
      ${fold("photos", "Progress photos", "Private. Kept only on this device.", `<div id="photos"></div>`, "trow")}</div>`;
  }
  function badgeRow() {
    const have = new Set(S.badges || []), got = BADGES.filter(b => have.has(b.id)), pr = badgeProgress();
    const next = BADGES.filter(b => !have.has(b.id) && (P().startLb || (b.kind !== "l" && b.kind !== "c"))).map(b => ({ b, left: Math.max(0, Math.ceil(b.n - pr[b.kind])), f: pr[b.kind] / b.n })).sort((a, b) => b.f - a.f)[0];
    return `<div class="card"><div class="row between"><h3 style="margin:0">Badges</h3><button class="btn small ghost" id="allbadges">See all</button></div>
      ${got.length ? `<div class="medals">${got.slice(-8).reverse().map(b => `<div class="mwrap" data-sharebadge="${b.id}" role="button" tabindex="0" aria-label="Share ${esc(b.t)}">${medal(b)}<span>${esc(b.t)}</span></div>`).join("")}</div>` : ""}
      <p class="tiny muted" style="margin:${got.length ? "4px" : "8px"} 0 0">${got.length ? `${got.length} earned. Tap one to share it. ` : "Your first badge is close. "}${next ? `Next up: ${esc(next.b.t)}, ${next.left} to go.` : ""}</p></div>`;
  }
  function bindBadgeRow() {
    const share = m => m.onclick = () => shareCard(badgeCard(BADGES.find(b => b.id === m.dataset.sharebadge)));
    $$("[data-sharebadge]").forEach(share);
    if ($("#allbadges")) $("#allbadges").onclick = () => modal(`<h2>Badges</h2><p class="tiny muted" style="margin:-4px 0 8px">Tap a badge you've earned to make a picture to share.</p>${badgeShelf()}`, bg => $$("[data-sharebadge]", bg).forEach(share));
  }

  // Journey to my goal: a winding road from the starting weight to the goal, with milestones that light up.
  const wMode = () => { try { return sessionStorage.getItem("wmode") || "t"; } catch (e) { return "t"; } };
  function journeyNums() {
    const p = P(), first = [...S.weights].sort((a, b) => a.date < b.date ? -1 : 1)[0];
    const start = Number(p.startLb) || (first && first.lb) || 0, goal = Number(p.goalLb) || 0, cur = currentWeight() || start;
    return { start, goal, cur };
  }
  function journeyOk() { const j = journeyNums(); return j.start && j.goal && j.start - j.goal >= 10; }
  function goalMap() {
    const { start, goal, cur } = journeyNums(), total = start - goal, down = Math.max(0, Math.round((start - cur) * 10) / 10);
    const f = Math.max(0, Math.min(1, (start - cur) / total)), step = total >= 150 ? 50 : total >= 60 ? 25 : 10;
    const W = 600, H = 300, N = 240, pts = [];
    for (let i = 0; i <= N; i++) { const t = i / N; pts.push([46 + 508 * t, 150 + 78 * Math.sin(t * Math.PI * 3 - Math.PI / 2) * (0.55 + 0.45 * Math.sin(t * Math.PI))]); }
    const acc = [0]; for (let i = 1; i <= N; i++) acc.push(acc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const at = fr => { const L = acc[N] * fr; let i = 1; while (i < N && acc[i] < L) i++; const k = (L - acc[i - 1]) / ((acc[i] - acc[i - 1]) || 1); return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * k, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * k, i]; };
    const line = arr => arr.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
    const me = at(f), done = pts.slice(0, me[2]).concat([[me[0], me[1]]]);
    const ms = []; for (let m = step; m < total - step * 0.4; m += step) ms.push(m);
    const marks = ms.map(m => { const q = at(m / total), on = start - cur >= m, a = pts[q[2] - 1], b = pts[q[2]];
      let tx = b[0] - a[0], ty = b[1] - a[1]; const len = Math.hypot(tx, ty) || 1; tx /= len; ty /= len;
      let nx = -ty, ny = tx; if (ny * (q[1] - 150) < 0 || (Math.abs(q[1] - 150) < 8 && nx > 0)) { nx = -nx; ny = -ny; }
      const near = Math.hypot(q[0] - me[0], q[1] - me[1]) < 70, lx = q[0] + nx * 30, ly = q[1] + ny * 30 + 6, anc = nx > 0.55 ? "start" : nx < -0.55 ? "end" : "middle";
      return `<g class="jm${on ? " on" : ""}"><circle cx="${q[0].toFixed(1)}" cy="${q[1].toFixed(1)}" r="${on ? 13 : 11}"/>${on ? `<path d="M${(q[0] - 5).toFixed(1)},${q[1].toFixed(1)} l4,4 l7,-8" class="jck"/>` : ""}${near ? "" : `<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="${anc}">${m} lb</text>`}</g>`; }).join("");
    const s0 = pts[0], g0 = pts[N], tagX = Math.max(60, Math.min(W - 60, me[0])), tagY = me[1] < 150 ? me[1] + 46 : me[1] - 34;
    const left = Math.max(0, Math.round((cur - goal) * 10) / 10), pct = Math.round(f * 100);
    return `<div class="gmap"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Journey from ${start} pounds to a goal of ${goal}. ${down} pounds down, ${pct} percent of the way.">
      <path d="${line(pts)}" class="jroad"/><path d="${line(pts)}" class="jdash"/><path d="${line(done)}" class="jdone"/>
      <circle cx="${s0[0]}" cy="${s0[1]}" r="9" class="jstart"/><text x="${s0[0]}" y="${s0[1] + 32}" text-anchor="middle" class="jlab">Start ${start}</text>
      ${marks}
      <g class="jgoal"><circle cx="${g0[0]}" cy="${g0[1]}" r="17"/><path d="M${g0[0] - 7},${g0[1] + 8} v-17 l13,5 l-13,5" class="jflag"/></g><text x="${g0[0]}" y="${g0[1] + 40}" text-anchor="end" class="jlab gold">Goal ${goal}</text>
      <circle cx="${me[0].toFixed(1)}" cy="${me[1].toFixed(1)}" r="18" class="jpulse"/><circle cx="${me[0].toFixed(1)}" cy="${me[1].toFixed(1)}" r="10" class="jme"/>
      <g class="jtag"><rect x="${(tagX - 54).toFixed(1)}" y="${(tagY - 18).toFixed(1)}" width="108" height="30" rx="15"/><text x="${tagX.toFixed(1)}" y="${(tagY + 3).toFixed(1)}" text-anchor="middle">You ${cur}</text></g>
    </svg><p class="small" style="margin:4px 0 0">${down > 0 ? `<b>${down} lb down</b>, ${left > 0 ? `${left} to go. You're ${pct}% of the way there.` : "and you made it to your goal. What a journey."}` : `Every milestone on this road will light up as you go. Your first one is ${step} lb away.`}</p></div>`;
  }

  function chart(ws) {
    const pts = ws.slice(-26), W = 600, H = 230, L = 14, Rr = 14, T = 34, B = 40, keep = keepNow(), goal = keep ? 0 : Number(P().goalLb) || 0;
    const vals = pts.map(p => p.lb); let min = Math.min(...vals), max = Math.max(...vals);
    const showGoal = goal && goal < max && min - goal <= Math.max(12, (max - min) * 1.2); if (showGoal) min = Math.min(min, goal);
    if (keep) { min = Math.min(min, keep.lo); max = Math.max(max, keep.hi); }
    min -= 2; max += 2;
    const x = i => L + (i * (W - L - Rr)) / Math.max(1, pts.length - 1), y = v => T + (1 - (v - min) / (max - min || 1)) * (H - T - B);
    const P2 = pts.map((p, i) => [x(i), y(p.lb)]);
    let d = `M${P2[0][0].toFixed(1)},${P2[0][1].toFixed(1)}`;
    for (let i = 0; i < P2.length - 1; i++) { const p0 = P2[i - 1] || P2[i], p1 = P2[i], p2 = P2[i + 1], p3 = P2[i + 2] || p2;
      d += ` C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(1)},${(p1[1] + (p2[1] - p0[1]) / 6).toFixed(1)} ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(1)},${(p2[1] - (p3[1] - p1[1]) / 6).toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`; }
    const base = H - B, area = `${d} L${P2[P2.length - 1][0].toFixed(1)},${base} L${P2[0][0].toFixed(1)},${base} Z`, last = P2[P2.length - 1], first = P2[0];
    const lab = (pt, txt, end) => `<text x="${Math.min(W - 4, Math.max(4, pt[0]))}" y="${Math.max(18, pt[1] - 14)}" class="wl" text-anchor="${end ? "end" : "start"}">${txt}</text>`;
    const off = !showGoal && goal && goal < currentWeight() ? `<p class="tiny muted" style="margin:6px 0 0">Goal: ${goal} lb. ${Math.round((currentWeight() - goal) * 10) / 10} lb to go.</p>` : "";
    return `<div class="wtchart"><svg class="chart wt" viewBox="0 0 ${W} ${H}" role="img" aria-label="Weight trend from ${pts[0].lb} to ${pts[pts.length - 1].lb} pounds">
      <defs><linearGradient id="wg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--accent);stop-opacity:.42"/><stop offset="1" style="stop-color:var(--accent);stop-opacity:0"/></linearGradient></defs>
      ${[0.25, 0.5, 0.75].map(f => `<line x1="${L}" x2="${W - Rr}" y1="${(T + f * (H - T - B)).toFixed(1)}" y2="${(T + f * (H - T - B)).toFixed(1)}" class="wgrid"/>`).join("")}
      ${keep ? `<rect x="${L}" y="${y(keep.hi).toFixed(1)}" width="${W - L - Rr}" height="${(y(keep.lo) - y(keep.hi)).toFixed(1)}" rx="8" class="wband"/><text x="${L + 8}" y="${(y(keep.lo) - 8).toFixed(1)}" class="wl goal">Your range</text>` : ""}
      ${showGoal ? `<line x1="${L}" x2="${W - Rr}" y1="${y(goal).toFixed(1)}" y2="${y(goal).toFixed(1)}" class="wgoal"/><text x="${W - Rr}" y="${(y(goal) - 8).toFixed(1)}" class="wl goal" text-anchor="end">Goal ${goal} lb</text>` : ""}
      <path d="${area}" fill="url(#wg)"/>
      <path d="${d}" class="wline"/>
      ${P2.map((p, i) => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${i === P2.length - 1 ? 7 : 4.5}" class="wdot${i === P2.length - 1 ? " now" : ""}"/>`).join("")}
      ${pts.length > 1 ? lab(first, `Start ${pts[0].lb}`, false) : ""}${lab(last, `Now ${pts[pts.length - 1].lb}`, true)}
      <text x="${L}" y="${H - 10}" class="wl dim">${fmtDate(pts[0].date)}</text><text x="${W - Rr}" y="${H - 10}" class="wl dim" text-anchor="end">${fmtDate(pts[pts.length - 1].date)}</text>
      ${P2.map((p, i) => `<rect x="${(p[0] - (W / pts.length) / 2).toFixed(1)}" y="0" width="${(W / pts.length).toFixed(1)}" height="${H}" fill="transparent" class="whit" data-tip="${esc(fmtDate(pts[i].date))}: ${pts[i].lb} lb" data-x="${(p[0] / W).toFixed(4)}" data-y="${(p[1] / H).toFixed(4)}"/>`).join("")}
    </svg><div class="wttip" hidden></div></div>${off}`;
  }

  // ---------- Community ----------
  async function api(action, body = {}) {
    const r = await fetch(API + "?a=" + action, { method: "POST", headers: { "Content-Type": "application/json", ...(S.community.token ? { "X-Token": S.community.token } : {}) }, body: JSON.stringify(body) });
    let data; try { data = await r.json(); } catch (e) { throw new Error("The community server isn't reachable right now."); }
    if (r.status === 401 && !["login", "link_signin", "link_check", "portal_go", "logout"].includes(action)) { S.community = { token: null, user: null, group: null }; save(false); }
    if (r.status >= 500 && r.status !== 503) oops(`Server problem: ${action}`, "server");
    if (!r.ok || data.error) throw new Error(data.error || "Something went wrong.");
    return data;
  }
  let apiOk = null;
  async function checkApi() { if (apiOk !== null) return apiOk; if (S.community.token) return (apiOk = true); try { const r = await fetch(API, { cache: "no-store" }); const j = await r.json(); apiOk = !!j.ok; } catch (e) { apiOk = false; } return apiOk; }

  routes.community = async gid => {
    if (!(await communityReady("Groups", "community"))) return;
    if (gid) return groupView(Number(gid));
    try {
      const { groups } = await api("my_groups");
      if (groups.length === 1 && !sessionStorage.getItem("stayList")) return go("#/community/" + groups[0].id);
      app.innerHTML = `${header("Groups", "Signed in as " + S.community.user.display)}${commTabs("community")}
        ${verseCard(Faith.pick("community"), "Better together")}
        <div class="card"><h3>Your groups</h3><ul class="list">${groups.length ? groups.map(g => `<li><a class="row between" style="color:inherit;text-decoration:none" href="#/community/${g.id}"><div><b>${esc(g.name)}</b><div class="small muted">${g.members} member${g.members > 1 ? "s" : ""}</div></div><span class="muted">Open</span></a></li>`).join("") : `<li class="small muted">You're not in a group yet. Start one and invite a friend, your small group, or your spouse, or join one with an invite code.</li>`}</ul></div>
        <div class="row"><button class="btn primary grow" id="cg">Start a group</button><button class="btn grow" id="jg">Join with code</button></div>`;
      $("#cg").onclick = () => modal(`<h2>Start a group</h2><label class="field"><span>Group name</span><input type="text" id="gn" maxlength="50" placeholder="Tuesday Men's Group, The Smiths..."></label><label class="field"><span>My weekly goal (check ins per week)</span><input type="number" id="gg" min="1" max="7" value="${S.plan ? S.plan.strengthDays + S.plan.moveDays : 3}"></label><button class="btn primary block" id="gs">Create</button>`, (bg, close) => {
        $("#gs", bg).onclick = async () => { try { const { group } = await api("create_group", { name: $("#gn", bg).value, weekly_goal: Number($("#gg", bg).value) }); close(); go("#/community/" + group.id); } catch (e) { toast(e.message); } };
      });
      $("#jg").onclick = () => joinModal();
    } catch (e) { app.innerHTML = `${header("Community")}<div class="card">${esc(e.message)}</div>`; }
  };

  function joinModal() {
    modal(`<h2>Join a group</h2><label class="field"><span>Invite code</span><input type="text" id="jc" maxlength="8" autocapitalize="characters" placeholder="ABC123" style="text-transform:uppercase;letter-spacing:.2em"></label><label class="field"><span>My weekly goal (check ins per week)</span><input type="number" id="jgg" min="1" max="7" value="${S.plan ? S.plan.strengthDays + S.plan.moveDays : 3}"></label><button class="btn primary block" id="js">Join</button>`, (bg, close) => {
      $("#js", bg).onclick = async () => { try { const { group } = await api("join_group", { code: $("#jc", bg).value, weekly_goal: Number($("#jgg", bg).value) }); close(); toast("Welcome to " + group.name); go("#/community/" + group.id); } catch (e) { toast(e.message); } };
    });
  }

  function communityIntro() {
    app.innerHTML = `${header("Community", "Better together")}
      ${verseCard(VERSES.find(v => v.ref.startsWith("Ecclesiastes")), "Better together")}
      <div class="card"><h3>Accountability, your way</h3><ul class="small" style="padding-left:20px">
        <li>Pick accountability partners. You'll see each other's week and can cheer, nudge, and message.</li>
        <li>Join the forum to ask questions, share wins, swap ideas, and encourage each other.</li>
        <li>Make a private group with friends, family, or your church small group. Invite only.</li>
        <li>Check in when you finish a workout, so your people see you showed up.</li>
        <li>Cheer each other on, comment, and send a friendly nudge when someone's been quiet.</li>
        <li>Share prayer requests and let your group know you're praying.</li>
        <li>You control what's shared. Your weight is never shared. Pounds lost is shared only if you turn it on.</li></ul>
        <p class="small muted" style="margin:0">Want to keep it to yourself? That's fine. The app works fully without this.</p></div>
      <div class="card" id="authbox"></div>`;
    authForm($("#authbox"), "up", m => { toast(m === "up" ? "Account created. Community access opens once you're approved." : "You're in."); render(); });
  }

  async function groupView(gid) {
    let d; try { d = await api("group", { group_id: gid }); } catch (e) { app.innerHTML = `${header("Community", "", { back: "#/community" })}<div class="card">${esc(e.message)}</div>`; return; }
    sessionStorage.setItem("stayList", "1");
    const g = d.group, me = d.me, owner = g.owner_id === me;
    const now = Date.now() / 1000;
    const postHTML = p => {
      const m = p.meta || {}; const mine = p.user_id === me;
      let body = "";
      if (p.kind === "checkin") body = `<div><b>Checked in:</b> ${esc(m.title || "Workout")}${m.minutes ? ", " + m.minutes + " min" : ""}${m.effort ? ", effort " + m.effort + "/10" : ""}</div>${m.lost ? `<div class="small" style="color:var(--green)">${m.lost} lb down since starting</div>` : ""}`;
      else if (p.kind === "joined") body = `<div class="muted">joined the group. Say hello!</div>`;
      else if (p.kind === "nudge") body = `<div>sent a nudge to <b>${esc(m.to)}</b>${p.body ? ": " + esc(p.body) : ". We miss you, come back!"}</div>`;
      else if (p.kind === "prayer") body = `<div class="pill gold" style="margin-bottom:4px">Prayer request</div><div style="white-space:pre-wrap">${esc(p.body)}</div>`;
      else body = `<div style="white-space:pre-wrap">${esc(p.body)}</div>`;
      const cheerLabel = p.kind === "prayer" ? (p.cheered ? "Praying" : "I'm praying") : (p.cheered ? "Cheered" : "Cheer");
      return `<div class="post"><div class="row" style="align-items:flex-start"><div class="avatar" style="background:${colorFor(p.display)}">${esc((p.display || "?")[0].toUpperCase())}</div><div class="grow">
        <div class="row between"><b>${esc(p.display)}</b><span class="tiny muted">${ago(p.created)}</span></div>${body}
        <div class="row wrap" style="margin-top:8px;gap:6px"><button class="btn small ${p.cheered ? "primary" : "ghost"}" data-cheer="${p.id}">${cheerLabel}${p.cheers ? " " + p.cheers : ""}</button>
          <button class="btn small ghost" data-cmt="${p.id}">Reply</button>${mine || owner ? `<button class="btn small ghost" data-delp="${p.id}">Remove</button>` : `<button class="btn small ghost" data-rep="${p.id}">Report</button>`}</div>
        ${p.comments.map(c => `<div class="small" style="margin-top:8px;padding-left:10px;border-left:2px solid var(--line)"><b>${esc(c.display)}</b> ${esc(c.body)} <span class="tiny muted">${ago(c.created)}</span>${c.user_id === me || owner ? ` <a href="#" data-delc="${c.id}" class="tiny">remove</a>` : ""}</div>`).join("")}</div></div></div>`;
    };
    app.innerHTML = `${header(g.name, "Accountability group", { back: "#/community" })}
      <div class="card tight"><div class="row between"><div><div class="tiny muted">Invite code</div><b style="letter-spacing:.2em;font-size:1.2rem">${esc(g.code)}</b></div><button class="btn small" id="share">Invite</button></div></div>
      <div class="card"><h3>This week</h3>${d.members.map(m => { const pct = Math.min(100, Math.round(m.done / Math.max(1, m.weekly_goal) * 100)); const quiet = !m.last_checkin || now - m.last_checkin > 3 * 86400;
        return `<div class="member"><div class="avatar" style="background:${colorFor(m.display)}">${esc(m.display[0].toUpperCase())}</div><div class="grow"><div class="row between"><b>${esc(m.display)}${m.id === me ? " (you)" : ""}</b><span class="small">${m.done}/${m.weekly_goal}</span></div><div class="bar"><i style="width:${pct}%"></i></div>
          <div class="tiny muted" style="margin-top:3px">${m.last_checkin ? "Last check in " + ago(m.last_checkin) : "No check ins yet"}</div></div>
          ${m.id !== me && quiet ? `<button class="btn small ghost" data-nudge="${m.id}" data-name="${esc(m.display)}">Nudge</button>` : ""}${owner && m.id !== me ? `<button class="btn small ghost" data-kick="${m.id}" aria-label="Remove ${esc(m.display)}">Remove</button>` : ""}</div>`; }).join("")}
        <button class="btn small ghost" id="mygoal" style="margin-top:8px">Change my weekly goal</button></div>
      <div class="card"><div class="row" style="gap:6px;margin-bottom:8px"><button class="btn small primary" data-kind="note">Encourage</button><button class="btn small ghost" data-kind="prayer">Prayer request</button></div>
        <textarea id="pb" maxlength="500" placeholder="Share a win, a struggle, or some encouragement"></textarea><button class="btn primary block" id="pp" style="margin-top:8px">Post</button></div>
      <div class="card"><h3>Activity</h3>${d.posts.length ? d.posts.map(postHTML).join("") : emptyBox(I.group, "blue", "Nothing yet. Finish a workout and check in, or post some encouragement.")}</div>
      <div class="row"><button class="btn grow" id="jg2">Join another group</button><button class="btn danger grow" id="leave">Leave group</button></div>`;
    let kind = "note";
    $$("[data-kind]").forEach(b => b.onclick = () => { kind = b.dataset.kind; $$("[data-kind]").forEach(x => x.className = "btn small " + (x.dataset.kind === kind ? "primary" : "ghost")); $("#pb").placeholder = kind === "prayer" ? "How can your group pray for you?" : "Share a win, a struggle, or some encouragement"; });
    $("#pp").onclick = async () => { try { await api("post", { kind, body: $("#pb").value, group_id: gid }); render(); } catch (e) { toast(e.message); } };
    $("#share").onclick = async () => {
      const text = `Join my accountability group "${g.name}" on ${APP}. Open ${location.origin + location.pathname}, go to Community, and use code ${g.code}.`;
      if (navigator.share) { try { await navigator.share({ title: APP, text }); } catch (e) {} } else { try { await navigator.clipboard.writeText(text); toast("Invite copied. Paste it in a text."); } catch (e) { prompt("Copy this invite:", text); } }
    };
    $$("[data-cheer]").forEach(b => b.onclick = async () => { try { await api("cheer", { post_id: Number(b.dataset.cheer) }); render(); } catch (e) { toast(e.message); } });
    $$("[data-cmt]").forEach(b => b.onclick = () => modal(`<h3>Reply</h3><textarea id="cb" maxlength="300"></textarea><button class="btn primary block" id="cs" style="margin-top:8px">Send</button>`, (bg, close) => { $("#cs", bg).onclick = async () => { try { await api("comment", { post_id: Number(b.dataset.cmt), body: $("#cb", bg).value }); close(); render(); } catch (e) { toast(e.message); } }; }));
    $$("[data-delp]").forEach(b => b.onclick = async () => { if (confirm("Remove this post?")) { try { await api("delete_post", { post_id: Number(b.dataset.delp) }); render(); } catch (e) { toast(e.message); } } });
    $$("[data-delc]").forEach(b => b.onclick = async e => { e.preventDefault(); if (confirm("Remove this reply?")) { try { await api("delete_comment", { comment_id: Number(b.dataset.delc) }); render(); } catch (er) { toast(er.message); } } });
    $$("[data-rep]").forEach(b => b.onclick = async () => { const reason = prompt("What's wrong with this post? (optional)"); if (reason === null) return; try { await api("report", { post_id: Number(b.dataset.rep), reason }); toast("Thanks. An admin will take a look."); } catch (e) { toast(e.message); } });
    $$("[data-nudge]").forEach(b => b.onclick = () => {
      const v = Faith.random("community");
      modal(`<h3>Nudge ${esc(b.dataset.name)}</h3><p class="small muted">A friendly nudge shows up in the group feed. Keep it kind. You can nudge each person once a day.</p><textarea id="nb" maxlength="200">Thinking about you! ${v.ref}: "${v.text.length > 120 ? v.text.slice(0, 117) + "..." : v.text}"</textarea><button class="btn primary block" id="ns" style="margin-top:8px">Send nudge</button>`, (bg, close) => {
        $("#ns", bg).onclick = async () => { try { await api("nudge", { group_id: gid, user_id: Number(b.dataset.nudge), body: $("#nb", bg).value }); close(); render(); } catch (e) { toast(e.message); } };
      });
    });
    $$("[data-kick]").forEach(b => b.onclick = async () => { if (confirm("Remove this person from the group?")) { try { await api("remove_member", { group_id: gid, user_id: Number(b.dataset.kick) }); render(); } catch (e) { toast(e.message); } } });
    $("#mygoal").onclick = () => { const v = prompt("How many check ins per week is your goal? (1 to 7)", "3"); if (!v) return; api("set_goal", { group_id: gid, weekly_goal: Number(v) }).then(render).catch(e => toast(e.message)); };
    $("#jg2").onclick = () => joinModal();
    $("#leave").onclick = async () => { if (confirm("Leave " + g.name + "?")) { try { await api("leave_group", { group_id: gid }); go("#/community"); } catch (e) { toast(e.message); } } };
  }

  // ---------- Settings ----------
  routes.settings = arg => {
    const c = S.community, sec = SET_SECS.find(x => x[0] === (SET_ALIAS[arg] || arg));
    app.innerHTML = `${header(sec ? sec[1] : "Settings", sec ? "Settings" : APP, { back: sec ? "#/settings" : "#/today", noGear: true })}
      ${sec ? "" : `<div class="setmenu">${SET_SECS.map(([k, t, ic, sub]) => `<a class="setrow" href="#/settings/${k}" style="--hue:var(--h-${SET_HUE[k] || "green"})"><span class="seticon">${I[ic]}</span><span class="grow"><b>${t}</b><span>${esc(typeof sub === "function" ? sub() : sub)}</span></span><span class="chev"></span></a>`).join("")}<a class="setrow" href="#/feedback" style="--hue:var(--h-pink)"><span class="seticon">${I.heart}</span><span class="grow"><b>Send Dave a note</b><span>An idea, a problem, or something good</span></span><span class="chev"></span></a></div>`}
      <div class="ssecs${sec ? " one" : ""}" data-on="${sec ? sec[0] : ""}">
      <section class="sset" data-sec="plan"><div class="card"><h3>Your plan</h3><p class="small muted">Changed equipment, schedule, or goals? Update your info and the plan rebuilds around it. Your history stays.</p><a class="btn block" href="#/setup/1">Update my info</a>
        <button class="btn ghost block" id="restart" style="margin-top:8px">Restart plan at week 1</button></div>
      <div class="card"><h3>Your why</h3><p class="small muted">Shown to you on the hard days.</p><textarea id="whyEdit" maxlength="200" placeholder="I want to...">${esc(P().why || "")}</textarea><button class="btn block" id="whySave2" style="margin-top:10px">Save</button></div>
</section>
      <section class="sset" data-sec="remind"><div class="card" id="remcard"></div>
      <div class="card"><h3>Put workouts on your calendar</h3><p class="small muted">Adds your workout days to your phone's calendar with an alert 10 minutes before. It works even without notifications turned on.</p><button class="btn block" id="calbtn">${I.clock} Add to my calendar</button></div>
</section>
      <section class="sset" data-sec="workout"><div class="card"><h3>During workouts</h3>
        <button class="btn block" id="mywts" style="margin:4px 0 10px">${I.dumbbell} My weights</button>
        <p class="tiny muted" style="margin:-4px 0 10px">Tell the app which dumbbells, kettlebells, and plates you own, so weight suggestions land on real weights.</p>
        <button class="btn block" id="setrest" style="margin:4px 0 10px">${I.clock} Rest between sets: ${restPick() ? restWord(restPick()) : "automatic"}</button>
        <label class="check"><input type="checkbox" id="fo" ${S.settings.focus !== false ? "checked" : ""}><span>One exercise at a time<span class="small muted" style="display:block">Big buttons, swipe between exercises, and it moves on by itself when you finish one. Turn off to see the whole workout on one page.</span></span></label>
        <label class="check"><input type="checkbox" id="tg" ${S.settings.together !== false ? "checked" : ""}><span>Work out together<span class="small muted" style="display:block">When an accountability partner is working out at the same time, you'll see each other and can send a cheer. Needs sharing workouts turned on.</span></span></label>
        <label class="check"><input type="checkbox" id="burn" ${S.settings.burn && !Planner.cautious(P()) ? "checked" : ""} ${Planner.cautious(P()) ? "disabled" : ""}><span>Finisher sets<span class="small muted" style="display:block">${Planner.cautious(P()) ? "Your health answers keep this off for now." : "From week 3 on, up to two safe moves each workout end with as many clean reps as you can get. Some can add a lighter drop set too. Never on barbell lifts."}</span></span></label>
        <label class="check"><input type="checkbox" id="ssu" ${S.settings.superset ? "checked" : ""}><span>Supersets to save time<span class="small muted" style="display:block">Pairs your exercises, 1 with 2 and 3 with 4. Do one set of each back to back, then rest. Cuts about a third off your workout without making it easier.</span></span></label>
        <label class="check"><input type="checkbox" id="bz" ${S.settings.buzz !== false ? "checked" : ""}><span>Buzz when I check off a set<span class="small muted" style="display:block">On phones that can vibrate. Most iPhones can't do this from a web app.</span></span></label></div>
      ${voiceCard()}</section>
      <section class="sset" data-sec="display"><div class="card"><h3>Display</h3>
        <label class="check"><input type="checkbox" id="th" ${S.settings.theme === "light" ? "checked" : ""}><span>Light mode</span></label>
        ${S.settings.lang === "es" || (S.community.user || {}).admin ? `<label class="field" translate="no" style="margin:10px 0 0"><span>Language / Idioma</span><select id="lang"><option value="en">English</option><option value="es" ${S.settings.lang === "es" ? "selected" : ""}>Español (borrador, draft)</option></select></label>` : ""}
        <p class="lbl" style="margin-top:10px">Color</p>
        <div class="swatches" role="radiogroup" aria-label="App color">${ACCENTS.map(([k, name, d, l]) => `<button class="swatch${(S.settings.accent || "green") === k ? " on" : ""}" data-acc="${k}" role="radio" aria-checked="${(S.settings.accent || "green") === k}" style="--sw:${S.settings.theme === "light" ? l : d}"><i>${I.check}</i>${name}</button>`).join("")}</div>
        <p class="lbl" style="margin-top:10px">Text size</p>
        <div class="seg tsgrid" id="tsize">${[[0, "Standard"], [1, "Large"], [2, "Larger"], [3, "Largest"]].map(([v, l]) => `<button data-ts="${v}" class="${(Number(S.settings.textSize) || 0) === v ? "on" : ""}" style="font-size:${[0.85, 0.95, 1.05, 1.15][v]}rem">${l}</button>`).join("")}</div>
        <label class="check"><input type="checkbox" id="simv" ${simple() ? "checked" : ""}><span>Simple view: just the basics up front, with everything else under More</span></label>
        <label class="check"><input type="checkbox" id="ez" ${S.settings.easy ? "checked" : ""}><span>Easy Read: bigger text and buttons, stronger contrast, and less motion</span></label>
        <label class="check"><input type="checkbox" id="fa" ${S.settings.faith ? "checked" : ""}><span>Show daily scripture and prayers</span></label></div>
</section>
      <section class="sset" data-sec="account">${c.token ? `<div class="card"><h3>Your account</h3><p class="small muted">Signed in as ${esc(c.user.display)} (@${esc(c.user.username)}). Your plan and workouts sync to every device you sign in on. ${S.syncedAt ? "Last synced " + ago(S.syncedAt / 1000) + "." : ""}</p>
        <a class="btn block" href="#/account" style="margin-bottom:14px">Sync and account details</a>
        <label class="field"><span>Display name</span><input type="text" id="dn" maxlength="40" value="${esc(c.user.display)}"></label>
        <label class="check"><input type="checkbox" id="sw" ${c.user.share_workouts ? "checked" : ""}><span>Let me check in workouts with my groups</span></label>
        <label class="check"><input type="checkbox" id="sp" ${c.user.share_progress ? "checked" : ""}><span>Share pounds lost on check ins (never your actual weight)</span></label>
        <button class="btn block" id="csave">Save</button>
        <div class="row" style="margin-top:8px"><button class="btn ghost grow" id="lo">Sign out</button><button class="btn danger grow" id="del">Delete account</button></div></div>` : ""}
      ${!c.token ? `<div class="card"><h3>Use it on your phone and computer</h3><p class="small muted">Sign in so your plan and history are backed up and stay in sync on every device.</p><a class="btn primary block" href="#/account">Set up an account or sign in</a></div>` : ""}
</section>
      <section class="sset" data-sec="data"><div class="card"><h3>Your data</h3><p class="small muted">${c.token ? "Your workouts are saved on this device and synced to your account. A backup file is a nice extra copy." : "Your workouts live on this device only. Back them up before you switch phones or clear your browser, or set up an account to sync them."}</p>
        <div class="row"><button class="btn grow" id="exp">Back up</button><button class="btn grow" id="imp">Restore</button></div>
        <button class="btn danger block" id="wipe" style="margin-top:8px">Erase everything on this device</button></div>
      <div class="card"><a href="#/legal">Disclaimer, terms, and privacy</a><p class="tiny muted" style="margin:8px 0 0">${APP} is free. We are not medical providers. Always check with your doctor.</p></div></section></div>`;
    $("#whySave2").onclick = () => { P().why = $("#whyEdit").value.trim(); save(); toast("Saved."); };
    drawReminders($("#remcard"));
    $("#calbtn").onclick = calendarModal;
    bindVoiceCard();
    $("#fo").onchange = e => { S.settings.focus = e.target.checked; save(); };
    $("#tg").onchange = e => { S.settings.together = e.target.checked; save(); };
    $("#bz").onchange = e => { S.settings.buzz = e.target.checked; save(); if (e.target.checked) buzz(30); };
    if ($("#mywts")) $("#mywts").onclick = () => myWeightsModal();
    if ($("#burn")) $("#burn").onchange = e => { S.settings.burn = e.target.checked; save(); toast(e.target.checked ? "Finisher sets are on." : "Finisher sets are off."); };
    if ($("#setrest")) $("#setrest").onclick = () => restModal(render);
    $("#ssu").onchange = e => { S.settings.superset = e.target.checked; save(); toast(e.target.checked ? "Supersets are on for your next workout." : "Supersets are off."); };
    if (arg === "why") setTimeout(() => { const w = $("#whyEdit"); if (w) { w.scrollIntoView({ block: "center" }); w.focus(); } }, 150);
    if ($("#lang")) $("#lang").onchange = e => { S.settings.lang = e.target.value; save(); location.reload(); };
    $("#th").onchange = e => { S.settings.theme = e.target.checked ? "light" : "dark"; applyTheme(); save(); $$("[data-acc]").forEach(b => { const a = ACCENTS.find(x => x[0] === b.dataset.acc); b.style.setProperty("--sw", S.settings.theme === "light" ? a[3] : a[2]); }); };
    $$("[data-acc]").forEach(b => b.onclick = () => {
      S.settings.accent = b.dataset.acc === "green" ? undefined : b.dataset.acc; applyTheme(); save();
      $$("[data-acc]").forEach(x => { const on = x === b; x.classList.toggle("on", on); x.setAttribute("aria-checked", on); });
    });
    $$("#tsize [data-ts]").forEach(b => b.onclick = () => { S.settings.textSize = Number(b.dataset.ts); applyTheme(); save(); $$("#tsize [data-ts]").forEach(x => x.classList.toggle("on", x === b)); toast(`Text size: ${b.textContent}.`); });
    $("#simv").onchange = e => setSimple(e.target.checked);
    $("#ez").onchange = e => { S.settings.easy = e.target.checked; applyTheme(); save(); toast(e.target.checked ? "Easy Read is on." : "Easy Read is off."); };
    $("#fa").onchange = e => { S.settings.faith = e.target.checked; save(); drawTabs(); };
    $("#restart").onclick = () => { if (confirm("Start your plan over at week 1? Your history stays.")) { S.plan.startDate = todayISO(); save(); toast("Back to week 1."); } };
    $("#exp").onclick = exportData; $("#imp").onclick = importData;
    $("#wipe").onclick = () => { if (confirm("Erase all your workouts, weights, progress photos, and settings on this device? This can't be undone. Back up first if you want to keep anything. Photos aren't in the backup.")) { photosDrop(); localStorage.removeItem(KEY); draftDrop(); draft = null; S = blank(); syncReady = false; go("#/welcome"); } };
    if (c.token) {
      $("#csave").onclick = async () => { try { const r = await api("update_me", { display: $("#dn").value, share_workouts: $("#sw").checked, share_progress: $("#sp").checked }); S.community.user = r.user; save(); toast("Saved."); } catch (e) { toast(e.message); } };
      $("#lo").onclick = async () => {
        if (!syncReady) await syncPull(true);
        const ok = await syncPush(), safe = ok || S.dirty === 0;
        if (!safe && !confirm("Some of what you logged hasn't saved to your account yet. You may not have a signal. If you sign out now, it stays on this device and saves the next time you sign in here. Sign out anyway?")) return;
        await pushOff(); try { await api("logout"); } catch (e) {}
        S.community = { token: null, user: null, group: null }; syncReady = false; save(false);
        const pics = ((await photosAll()) || []).length;
        if (safe && confirm("You're signed out. Also remove your data from this device? Choose OK if other people use it. Your workouts are still saved in your account." + (pics ? ` Your ${pics === 1 ? "progress photo is" : pics + " progress photos are"} only on this device, so OK deletes ${pics === 1 ? "it" : "them"} for good.` : ""))) { await photosDrop(); localStorage.removeItem(KEY); draftDrop(); draft = null; S = blank(); save(false); applyTheme(); toast("Signed out and cleared."); return go("#/welcome"); }
        toast(safe ? "Signed out." : "Signed out. What you logged is still on this device."); render();
      };
      $("#del").onclick = () => { const pw = prompt("This permanently deletes your account, your synced plan and history, and your posts and messages. Your data on this device stays until you erase it. " + (c.user.nopass ? `Type your username, ${c.user.username}, to confirm.` : "Enter your password to confirm.")); if (!pw) return;
        api("delete_me", { password: pw }).then(() => { S.community = { token: null, user: null, group: null }; delete S.owner; save(); toast("Account deleted."); render(); }).catch(e => toast(e.message)); };
    }
  };

  // Settings opens as a short menu. Each row opens just that section. Old links like #/settings/voice still work.
  const SET_ALIAS = { voice: "workout", why: "plan", remind: "remind" };
  const SET_HUE = { plan: "green", workout: "orange", remind: "gold", display: "purple", account: "blue", data: "teal" };
  const SET_SECS = [
    ["plan", "My plan", "plan", () => `${S.plan ? S.plan.strengthDays + " workouts a week, about " + S.plan.minutes + " minutes" : "Your schedule and goals"}. Your why.`],
    ["workout", "Workouts and voice coach", "coach", () => `${S.settings.focus !== false ? "One exercise at a time" : "Whole workout on one page"}. Voice coach ${S.settings.voice ? "on" : "off"}.`],
    ["remind", "Reminders and calendar", "bell", "Workout reminders, nudges, and calendar alerts."],
    ["display", "Look and feel", "star", () => `${S.settings.theme === "light" ? "Light" : "Dark"} mode, ${(ACCENTS.find(a => a[0] === (S.settings.accent || "green")) || ["", "Green"])[1].toLowerCase()}${Number(S.settings.textSize) ? ", " + ["", "large", "larger", "largest"][S.settings.textSize] + " text" : ""}${S.settings.easy ? ", Easy Read" : ""}.`],
    ["account", "Account and sharing", "group", () => S.community.token && S.community.user ? `Signed in as ${S.community.user.display}.` : "Sign in to back up and sync."],
    ["data", "Your data and privacy", "shield", "Back up, restore, and the fine print."]
  ];

  // ---------- Community hub: partners, forum, groups, admin ----------
  const isApproved = () => S.community.user && (S.community.user.status === "approved" || S.community.user.admin);
  const commTabs = on => simple() ? "" : `<div class="seg commtabs">${[["partners", "Partners"], ["challenges", "Challenges"], ["forum", "Forum"], ["community", "Groups"]]
    .map(([r, l]) => `<a href="#/${r}" class="${r === on ? "on" : ""}">${l}</a>`).join("")}</div>`;
  let meAt = 0;
  async function communityReady(title, tab) {
    app.innerHTML = `${header(title, "Better together")}${skel()}`;
    if (!navigator.onLine) { app.innerHTML = `${header(title, "Offline")}<div class="card">You're offline. The community needs an internet connection. Your workouts still log on this device.</div>`; return false; }
    if (!(await checkApi())) { app.innerHTML = `${header(title, "Not set up")}<div class="card"><h3>The community isn't turned on yet</h3><p class="muted small">Everything else in the app works without it.</p></div>`; return false; }
    if (!S.community.token) { communityIntro(); return false; }
    if (Date.now() - meAt > 60000 || !isApproved()) { try { const r = await api("me"); S.community.user = r.user; meAt = Date.now(); save(false); } catch (e) { if (!S.community.token) { communityIntro(); return false; } } }
    const u = S.community.user;
    if (u.suspended) { app.innerHTML = `${header(title)}<div class="card"><h3>Community access is paused</h3><p class="small muted">Your workouts, plan, and sync still work. If you think this is a mistake, please reach out to the church.</p></div>`; return false; }
    if (!isApproved()) {
      app.innerHTML = `${header(title, "Almost there")}<div class="card glow"><div class="bigcheck" style="background:var(--gold)">${I.clock}</div><h2 style="text-align:center">Welcome, ${esc(u.display)}. We're glad you're here.</h2>
        <p class="small" style="text-align:center">To keep the community safe, Dave or another admin looks over each new account. Partners, challenges, the forum, and groups open up as soon as you're approved.${S.settings.pushOn ? " You'll get a notification when it happens." : ""}</p></div>
        <div class="card"><h3>While you wait</h3><ul class="list waitlist">
          <li><a href="#/today"><b>Do your first workout</b><span class="small muted">Your plan is ready now. Every move has a video.</span></a></li>
          <li><a href="#/story"><b>Read why this app exists</b><span class="small muted">From 557 pounds to 282, and still going.</span></a></li>
          <li><a href="#/food"><b>Pick a food habit for this week</b><span class="small muted">One small change. No calorie counting.</span></a></li>
          ${S.settings.pushOn ? "" : `<li><a href="#/settings"><b>Turn on reminders</b><span class="small muted">So you hear when you're approved, and get a nudge on workout days.</span></a></li>`}
        </ul></div>
        <button class="btn block" id="recheck">Check again</button>`;
      $("#recheck").onclick = () => { meAt = 0; render(); };
      return false;
    }
    return true;
  }

  // Partners
  let partnersCache = null, partnersAt = 0;
  async function loadPartners(force) {
    if (!force && partnersCache && Date.now() - partnersAt < 120000) return partnersCache;
    partnersCache = await api("partners"); partnersAt = Date.now(); return partnersCache;
  }
  const miniRing = (done, goal, c = "var(--green)") => { const L = 2 * Math.PI * 16, f = Math.min(1, done / Math.max(1, goal));
    return `<svg class="miniring" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="16" fill="none" stroke="${c}" stroke-opacity=".2" stroke-width="5"/><circle cx="20" cy="20" r="16" fill="none" stroke="${c}" stroke-width="5" stroke-linecap="round" stroke-dasharray="${L * f} ${L}" transform="rotate(-90 20 20)"/><text x="20" y="24" text-anchor="middle" font-size="11" font-weight="800" fill="currentColor">${done}</text></svg>`; };
  const avatar = (name, key) => `<div class="avatar" style="background:${colorFor(key || name)}">${esc((name || "?")[0].toUpperCase())}</div>`;
  function lastWorkoutText(st) {
    if (!st) return "Keeps workouts private";
    if (st.away) return "Taking a break right now";
    if (!st.last) return "No workouts logged yet";
    const d = Math.round((new Date(st.today + "T12:00:00") - new Date(st.last + "T12:00:00")) / 864e5);
    return d <= 0 ? "Worked out today" : d === 1 ? "Last workout yesterday" : `Last workout ${d} days ago`;
  }
  function partnerRow(pt, compact) {
    const st = pt.stats;
    return `<div class="partner"><div class="row">${avatar(pt.user.display, pt.user.username)}<div class="grow"><b>${esc(pt.user.display)}</b><div class="tiny muted">${esc(lastWorkoutText(st))}${st && st.streak > 1 ? `, ${st.streak} week streak` : ""}${st && st.lost ? `, ${st.lost} lb down` : ""}</div></div>
      ${st ? `<div class="pring">${miniRing(st.done, st.goal)}<span class="tiny muted">of ${st.goal}</span></div>` : ""}</div>
      <div class="row" style="margin-top:10px"><button class="btn small grow" data-pcheer="${pt.id}">${I.heart} Cheer</button><button class="btn small grow" data-pnudge="${pt.id}">${I.bell} Nudge</button>${compact ? "" : `<a class="btn small grow" href="#/partners/${pt.id}">${I.chat} Talk</a>`}</div></div>`;
  }
  function bindPartnerButtons(root = document) {
    $$("[data-pcheer]", root).forEach(b => b.onclick = async () => { b.disabled = true; try { await api("partner_send", { id: b.dataset.pcheer, kind: "cheer" }); toast("Cheer sent."); } catch (e) { toast(e.message); } b.disabled = false; });
    $$("[data-pnudge]", root).forEach(b => b.onclick = () => modal(`<h2>Send a nudge</h2><p class="small muted">A friendly push, not a guilt trip. Add a line if you want, or send it as is.</p>
      <textarea id="nbody" maxlength="200" placeholder="Haven't seen you in a few days. Want to get one in today?"></textarea><button class="btn primary block" id="nsend" style="margin-top:10px">Send nudge</button>`, (bg, close) => {
      $("#nsend", bg).onclick = async () => { try { await api("partner_send", { id: b.dataset.pnudge, kind: "nudge", body: $("#nbody", bg).value }); close(); toast("Nudge sent."); } catch (e) { toast(e.message); } };
    }));
  }
  async function partnersToday() {
    const box = $("#ptoday"); if (!box || !S.community.token || !isApproved() || !navigator.onLine) return;
    try {
      const d = await loadPartners(); const active = d.partners.filter(p => p.status === "active"), asks = d.partners.filter(p => p.status === "pending" && !p.mine);
      if (!$("#ptoday")) return;
      const away = st => st && st.last ? Math.round((new Date(st.today + "T12:00:00") - new Date(st.last + "T12:00:00")) / 864e5) : 0;
      const quiet = active.filter(p => p.stats && !p.stats.away && away(p.stats) >= 4).sort((a, b) => away(b.stats) - away(a.stats))[0];
      box.innerHTML = (quiet ? `<div class="card quietp"><div class="row">${avatar(quiet.user.display, quiet.user.username)}<div class="grow"><b>${esc(quiet.user.display)} has been quiet</b><div class="tiny muted">${esc(lastWorkoutText(quiet.stats))}</div></div></div>
        <p class="small" style="margin:10px 0">A word from you could be just what gets them moving again. Keep it kind. Everybody has weeks like this.</p>
        <div class="row"><button class="btn small primary grow" data-pnudge="${quiet.id}">${I.bell} Send a nudge</button><button class="btn small grow" data-pcheer="${quiet.id}">${I.heart} Cheer</button></div></div>` : "")
        + (asks.length ? `<a class="banner info small" style="display:block;text-decoration:none;color:inherit" href="#/partners"><b>${esc(asks[0].user.display)}</b> wants to be your accountability partner. Tap to answer.</a>` : "")
        + (active.length ? `<div class="card"><div class="row between"><h3 style="margin:0">Your partners</h3><a class="small" href="#/partners">See all</a></div>${active.slice(0, 3).map(p => partnerRow(p, true)).join("")}</div>` : "");
      bindPartnerButtons(box);
    } catch (e) { /* quiet on Today */ }
  }

  routes.partners = async arg => {
    if (!(await communityReady("Partners", "partners"))) return;
    if (arg) return partnerThread(Number(arg));
    let d; try { d = await loadPartners(true); } catch (e) { app.innerHTML = `${header("Partners")}${commTabs("partners")}<div class="card">${esc(e.message)}</div>`; return; }
    const active = d.partners.filter(p => p.status === "active"), incoming = d.partners.filter(p => p.status === "pending" && !p.mine), outgoing = d.partners.filter(p => p.status === "pending" && p.mine);
    app.innerHTML = `${header("Partners", "Iron sharpens iron")}${commTabs("partners")}
      ${incoming.map(p => `<div class="card ready"><div class="ready-ic">${I.group}</div><div class="grow"><h3>${esc(p.user.display)} wants you as an accountability partner</h3><p class="small">You'll see each other's weekly workouts and can cheer, nudge, and message each other.</p>
        <div class="row"><button class="btn small primary" data-acc="${p.id}">Accept</button><button class="btn small ghost" data-dec="${p.id}">Decline</button></div></div></div>`).join("")}
      ${active.length ? `<div class="cols">${active.map(p => `<div class="card">${partnerRow(p)}</div>`).join("")}</div>` : `<div class="card"><h3>Why have a partner?</h3><p class="small muted" style="margin:0">People who check in with someone are far more likely to stick with it. Pick one or two people you trust: a spouse, a friend from church, a coworker. You'll see each other's week, cheer each other on, and send a nudge when someone goes quiet.</p></div>`}
      <div class="card"><h3>Add a partner</h3><p class="small muted">Ask them for their username, or share yours: <b class="copyme">@${esc(d.me.username)}</b></p>
        <div class="row"><input type="text" id="pu" maxlength="25" autocapitalize="none" placeholder="their username" aria-label="Partner username"><button class="btn primary" id="padd">Send</button></div>
        ${outgoing.length ? `<ul class="list" style="margin-top:10px">${outgoing.map(p => `<li class="row between"><span class="small">Waiting on ${esc(p.user.display)} (@${esc(p.user.username)})</span><button class="btn small ghost" data-cancel="${p.id}">Cancel</button></li>`).join("")}</ul>` : ""}</div>
      ${d.match ? `<div class="card"><h3>Finding you a partner</h3><p class="small muted">You asked ${ago(d.match)}. We're looking for a good fit, and you'll get a notification when they find one.</p><button class="btn small ghost" id="mcancel">Never mind</button></div>`
        : `<div class="card"><h3>Not sure who to ask?</h3><p class="small muted">Ask us to pair you with someone. We'll look for a person who's a good fit for you.</p><button class="btn ${active.length ? "" : "primary"} block" id="mask">Find me a partner</button></div>`}
      <div class="card"><h3>Invite a friend</h3><p class="small muted">Know someone who'd like to get healthier? Send them a link. When they join, you'll get a notification so you can partner up.</p>
        ${d.invited ? `<p class="small" style="color:var(--green);font-weight:700">${d.invited === 1 ? "1 person has" : d.invited + " people have"} joined from your invites.</p>` : ""}
        <button class="btn block" id="pinv">${I.group} Invite someone</button></div>
      <div class="card"><h3>Being a good partner</h3><ul class="small" style="padding-left:20px;margin:0"><li>Cheer every workout you see. It takes two seconds and it matters.</li><li>Nudge when someone's been quiet for a few days. Keep it kind.</li><li>Share your week's plan so they can hold you to it.</li><li>Pray for each other. Some weeks that's the biggest help.</li></ul></div>`;
    bindPartnerButtons();
    $("#padd").onclick = async () => { const n = $("#pu").value.trim(); if (!n) return toast("Enter their username."); try { const r = await api("partner_request", { username: n }); toast("Request sent to " + r.display + "."); partnersAt = 0; render(); } catch (e) { toast(e.message); } };
    $$("[data-acc]").forEach(b => b.onclick = async () => { try { await api("partner_respond", { id: b.dataset.acc, accept: true }); toast("You're partners now."); partnersAt = 0; render(); } catch (e) { toast(e.message); } });
    $$("[data-dec]").forEach(b => b.onclick = async () => { try { await api("partner_respond", { id: b.dataset.dec, accept: false }); partnersAt = 0; render(); } catch (e) { toast(e.message); } });
    $$("[data-cancel]").forEach(b => b.onclick = async () => { try { await api("partner_end", { id: b.dataset.cancel }); partnersAt = 0; render(); } catch (e) { toast(e.message); } });
    if ($("#pinv")) $("#pinv").onclick = inviteModal;
    if ($("#mcancel")) $("#mcancel").onclick = async () => { try { await api("match_cancel"); partnersAt = 0; render(); } catch (e) { toast(e.message); } };
    if ($("#mask")) $("#mask").onclick = () => modal(`<h2>Find me a partner</h2><p class="small muted">Dave or another admin will pair you with a person who's a good fit. They'll see your display name and how your week is going, never your weight.</p>
      <label class="field"><span>Anything that would help us choose? (optional)</span><textarea id="mnote" maxlength="200" placeholder="I'm just starting out. Mornings work best for me."></textarea></label>
      <button class="btn primary block" id="mgo">Ask for a partner</button>`, (bg, close) => {
      $("#mgo", bg).onclick = async () => { try { await api("match_ask", { note: $("#mnote", bg).value.trim() }); close(); toast("Got it. We'll find you someone."); partnersAt = 0; render(); } catch (e) { toast(e.message); } };
    });
  };

  async function partnerThread(id) {
    let d, t; try { [d, t] = await Promise.all([loadPartners(true), api("partner_thread", { id })]); } catch (e) { app.innerHTML = `${header("Partner", "", { back: "#/partners" })}<div class="card">${esc(e.message)}</div>`; return; }
    const pt = d.partners.find(p => p.id === id); if (!pt) return go("#/partners");
    const label = { cheer: "sent a cheer", nudge: "sent a nudge", milestone: "hit a milestone", note: "" };
    app.innerHTML = `${header(pt.user.display, "@" + pt.user.username, { back: "#/partners" })}
      <div class="card">${partnerRow(pt, true)}</div>
      <div class="card"><div class="thread">${t.messages.length ? t.messages.map(m => `<div class="msg ${m.from_me ? "me" : ""} ${m.kind}">${m.kind !== "note" ? `<div class="tiny mk">${m.from_me ? "You" : esc(pt.user.display)} ${label[m.kind]}</div>` : ""}${m.body ? `<div>${esc(m.body)}</div>` : ""}<div class="tiny muted">${ago(m.created)}</div></div>`).join("") : `<p class="small muted" style="margin:0">No messages yet. Say hello, share your plan for the week, or ask how you can pray for them.</p>`}</div>
        <div class="row" style="margin-top:12px"><textarea id="pm" maxlength="500" placeholder="Write ${esc(pt.user.display.split(" ")[0])} a message" style="min-height:48px"></textarea><button class="btn primary" id="pmsend">Send</button></div></div>
      <button class="btn ghost block" id="pend">End partnership</button>`;
    bindPartnerButtons();
    const th = $(".thread"); th.scrollTop = th.scrollHeight;
    $("#pmsend").onclick = async () => { const body = $("#pm").value.trim(); if (!body) return; try { await api("partner_send", { id, kind: "note", body }); render(); } catch (e) { toast(e.message); } };
    $("#pend").onclick = async () => { if (!confirm(`End your partnership with ${pt.user.display}? You can always add each other again.`)) return; try { await api("partner_end", { id }); partnersAt = 0; go("#/partners"); } catch (e) { toast(e.message); } };
  }

  // Forum
  const CATS = [["encourage", "Encouragement", "#9be15d"], ["wins", "Wins", "#ffc542"], ["questions", "Questions", "#3ec7e0"], ["struggles", "Struggles", "#ff8a3d"], ["ideas", "Tips and ideas", "#a98bff"], ["food", "Food", "#ff8ad8"], ["prayer", "Prayer", "#5ee0c0"]];
  const catChip = k => { const c = CATS.find(x => x[0] === k) || CATS[0]; return `<span class="chip" style="--pc:${c[2]}">${c[1]}</span>`; };
  const byline = (x) => `${esc(x.display)}${x.admin ? ` <span class="pill gold">Admin</span>` : ""}`;
  routes.forum = async arg => {
    if (!(await communityReady("Forum", "forum"))) return;
    if (arg) return forumTopic(Number(arg));
    let cat = sessionStorage.getItem("fcat") || "";
    app.innerHTML = `${header("Forum", "Ask, share, encourage")}${commTabs("forum")}
      <div class="row" style="margin-bottom:10px"><input type="text" id="fq" placeholder="Search titles" aria-label="Search the forum"><button class="btn primary" id="fnew">${I.plus} New post</button></div>
      <div class="row wrap" style="gap:6px;margin-bottom:12px" id="fcats"><button class="btn small ${cat ? "ghost" : "primary"}" data-c="">All</button>${CATS.map(c => `<button class="btn small ${cat === c[0] ? "primary" : "ghost"}" data-c="${c[0]}">${c[1]}</button>`).join("")}</div>
      <div id="flist">${skel()}</div>
      <details class="tips"><summary>Forum guidelines</summary><div class="in small"><ul style="padding-left:20px;margin:0"><li>Be kind. Everyone here is starting somewhere.</li><li>Share what worked for you, but nobody here is a doctor. For pain, injuries, or medications, ask a professional.</li><li>No selling, no politics, no shaming bodies, including your own.</li><li>Keep private things private. Don't share other people's information.</li><li>See something wrong? Tap Report and an admin will look at it.</li></ul></div></details>`;
    let qv = "";
    const draw = async () => {
      try {
        const d = await api("forum_list", { category: cat, q: qv });
        $("#flist").innerHTML = d.topics.length ? d.topics.map(t => `<a class="card topic${t.hidden ? " hiddenpost" : ""}" href="#/forum/${t.id}"><div class="row between">${catChip(t.category)}${t.pinned ? `<span class="pill gold">Pinned</span>` : ""}${t.hidden ? `<span class="pill red">Hidden</span>` : ""}</div>
          <h3 style="margin:8px 0 4px">${esc(t.title)}</h3>${t.preview ? `<p class="small muted" style="margin:0 0 8px">${esc(t.preview)}${t.preview.length >= 140 ? "..." : ""}</p>` : ""}
          <div class="row between tiny muted"><span>${byline(t)}, ${ago(t.created)}</span><span class="row" style="gap:12px"><span class="ic">${I.chat} ${t.replies}</span><span class="ic${t.encouraged ? " on" : ""}">${I.heart} ${t.encourage}</span></span></div></a>`).join("")
          : `<div class="card"><p class="muted" style="margin:0">${qv || cat ? "Nothing here yet." : "No posts yet. Be the first. Share a win, ask a question, or encourage someone."}</p></div>`;
      } catch (e) { $("#flist").innerHTML = `<div class="card">${esc(e.message)}</div>`; }
    };
    $$("#fcats [data-c]").forEach(b => b.onclick = () => { cat = b.dataset.c; sessionStorage.setItem("fcat", cat); $$("#fcats [data-c]").forEach(x => x.className = "btn small " + (x.dataset.c === cat ? "primary" : "ghost")); draw(); });
    let qt; $("#fq").oninput = e => { clearTimeout(qt); qt = setTimeout(() => { qv = e.target.value.trim(); draw(); }, 350); };
    $("#fnew").onclick = () => modal(`<h2>New post</h2>
      <label class="field"><span>Category</span><select id="nc">${CATS.map(c => `<option value="${c[0]}" ${c[0] === (cat || "encourage") ? "selected" : ""}>${c[1]}</option>`).join("")}</select></label>
      <label class="field"><span>Title</span><input type="text" id="nt" maxlength="120" placeholder="What's on your mind?"></label>
      <label class="field"><span>Details (optional)</span><textarea id="nb" maxlength="3000" style="min-height:130px"></textarea></label>
      <p class="tiny muted">Everyone with an approved account can read this. Members share experience, not medical advice.</p>
      <button class="btn primary block" id="npost">Post</button>`, (bg, close) => {
      $("#npost", bg).onclick = async () => { try { const r = await api("forum_post", { category: $("#nc", bg).value, title: $("#nt", bg).value, body: $("#nb", bg).value }); close(); go("#/forum/" + r.id); } catch (e) { toast(e.message); } };
    });
    draw();
  };

  async function forumTopic(id) {
    let d; try { d = await api("forum_topic", { id }); } catch (e) { app.innerHTML = `${header("Forum", "", { back: "#/forum" })}<div class="card">${esc(e.message)}</div>`; return; }
    const t = d.topic, mine = x => x.user_id === d.me;
    const tools = (kind, x) => `<div class="row wrap tools"><button class="btn small ${x.encouraged ? "primary" : "ghost"}" data-enc="${kind}:${x.id}">${I.heart} ${x.encouraged ? "Encouraged" : "Encourage"}${x.encourage ? " " + x.encourage : ""}</button>
      ${!mine(x) ? `<button class="btn small ghost" data-rep="${kind}:${x.id}">Report</button>` : ""}${mine(x) || d.admin ? `<button class="btn small ghost" data-del="${kind}:${x.id}">Delete</button>` : ""}
      ${d.admin ? `<button class="btn small ghost" data-hide="${kind}:${x.id}:${x.hidden ? 0 : 1}">${x.hidden ? "Unhide" : "Hide"}</button>${kind === "topic" ? `<button class="btn small ghost" data-pin="${x.pinned ? 0 : 1}">${x.pinned ? "Unpin" : "Pin"}</button>` : ""}` : ""}</div>`;
    app.innerHTML = `${header("Forum", "", { back: "#/forum" })}
      <div class="card${t.hidden ? " hiddenpost" : ""}"><div class="row between">${catChip(t.category)}${t.hidden ? `<span class="pill red">Hidden</span>` : ""}</div><h2 style="margin:10px 0 4px">${esc(t.title)}</h2><div class="tiny muted">${byline(t)}, ${ago(t.created)}</div>
        ${t.body ? `<p class="postbody">${esc(t.body)}</p>` : ""}${tools("topic", t)}</div>
      <h3 style="margin:18px 4px 10px">${d.replies.length} ${d.replies.length === 1 ? "reply" : "replies"}</h3>
      ${d.replies.map(r => `<div class="card reply${r.hidden ? " hiddenpost" : ""}"><div class="row">${avatar(r.display, r.display + r.user_id)}<div class="grow"><b class="small">${byline(r)}</b><div class="tiny muted">${ago(r.created)}${r.hidden ? ", hidden" : ""}</div></div></div><p class="postbody">${esc(r.body)}</p>${tools("reply", r)}</div>`).join("")}
      <div class="card"><textarea id="rb" maxlength="2000" placeholder="Write a reply. Encourage, share what worked, or ask a follow up."></textarea><button class="btn primary block" id="rsend" style="margin-top:10px">Reply</button></div>`;
    $("#rsend").onclick = async () => { const body = $("#rb").value.trim(); if (!body) return toast("Write something first."); try { await api("forum_reply", { topic_id: id, body }); forumTopic(id); } catch (e) { toast(e.message); } };
    $$("[data-enc]").forEach(b => b.onclick = async () => { const [k, x] = b.dataset.enc.split(":"); try { await api("forum_encourage", { kind: k, id: x }); forumTopic(id); } catch (e) { toast(e.message); } });
    $$("[data-rep]").forEach(b => b.onclick = () => { const [k, x] = b.dataset.rep.split(":"); const why = prompt("What's wrong with this post? An admin will take a look."); if (why === null) return; api("forum_report", { kind: k, id: x, reason: why }).then(() => toast("Thanks. An admin will review it.")).catch(e => toast(e.message)); });
    $$("[data-del]").forEach(b => b.onclick = async () => { const [k, x] = b.dataset.del.split(":"); if (!confirm("Delete this for good?")) return; try { await api("forum_delete", { kind: k, id: x }); k === "topic" ? go("#/forum") : forumTopic(id); } catch (e) { toast(e.message); } });
    $$("[data-hide]").forEach(b => b.onclick = async () => { const [k, x, h] = b.dataset.hide.split(":"); try { await api("admin_hide", { kind: k, id: x, hidden: h === "1" }); forumTopic(id); } catch (e) { toast(e.message); } });
    $$("[data-pin]").forEach(b => b.onclick = async () => { try { await api("admin_pin", { id, pinned: b.dataset.pin === "1" }); forumTopic(id); } catch (e) { toast(e.message); } });
  }

  // Admin: approve sign ups, handle reports, pause accounts
  const errPage = p => ({ log: "Progress", foodlog: "Food", partners: "Community", community: "Groups", devotions: "Devotionals", prayerwalk: "Prayer walk", pray: "Prayer" }[p] || (p ? p[0].toUpperCase() + p.slice(1) : "Unknown"));
  function errCard(r) {
    if (!r || !r.list) return "";
    const open = r.list.filter(x => !x.done), item = x => `<li><div class="row between" style="align-items:flex-start;gap:10px"><div class="grow"><b class="small">${x.page === "email" ? "Email" : esc(errPage(x.page)) + " page"}</b> <span class="tiny muted">${x.times === 1 ? "once" : x.times + " times"}, last ${ago(x.last)}</span>
      <div class="tiny errmsg" translate="no">${esc(x.msg)}</div><div class="tiny muted">${x.version ? `${esc(x.phone)}, version ${x.version}` : "On the server"}</div></div><button class="btn small ghost" data-errdone="${x.id}">Fixed</button></div></li>`;
    return `<div class="card" id="errcard"><h3>Things that broke (${open.length})</h3>${open.length ? `<p class="tiny muted" style="margin:0">Problems the app ran into in the last 90 days, including emails that didn't go out. It doesn't say who it happened to. Copy them and send them to whoever fixes the app.</p>
      <ul class="list">${open.slice(0, 5).map(item).join("")}</ul>${open.length > 5 ? `<details class="tips"><summary>${open.length - 5} more</summary><div class="in"><ul class="list">${open.slice(5).map(item).join("")}</ul></div></details>` : ""}<button class="btn small block" id="errcopy" style="margin-top:10px">${I.copy} Copy the details</button>`
      : `<p class="small muted" style="margin:0">Nothing's broken that we know of.</p>`}${r.reminders === undefined ? "" : Date.now() / 1000 - r.reminders < 3 * 3600 ? `<p class="small muted" style="margin:10px 0 0" id="beat">Reminders are running on time.</p>`
        : `<div class="banner warn small" style="margin:12px 0 0" id="beat"><b>Reminders have stopped.</b> ${r.reminders ? `They last ran ${ago(r.reminders)}` : "They haven't run yet"}, and they should run every hour. Let whoever fixes the app know.</div>`}</div>`;
  }
  function bindErr(r, again) {
    $$("[data-errdone]").forEach(b => b.onclick = async () => { b.disabled = true; try { await api("admin_error_done", { id: Number(b.dataset.errdone) }); toast("Marked fixed."); again(); } catch (e) { b.disabled = false; toast(e.message); } });
    if ($("#errcopy")) $("#errcopy").onclick = async () => {
      const txt = "Things that broke in " + APP + ":\n" + r.list.filter(x => !x.done).map(x => `${x.msg} | page ${x.page} | ${x.place} | ${x.phone} | version ${x.version} | ${x.times} time${x.times === 1 ? "" : "s"}`).join("\n");
      try { await navigator.clipboard.writeText(txt); toast("Copied. Paste it anywhere."); } catch (e) { modal(`<h2>Copy this</h2><textarea rows="8" readonly>${esc(txt)}</textarea>`); }
    };
  }
  function fbCard(list) {
    const open = list.filter(x => !x.done), done = list.filter(x => x.done), kinds = { idea: ["Idea", "blue"], problem: ["Problem", "gold"], good: ["Something good", "green"] };
    const item = x => `<li><div class="row between wrap" style="gap:6px"><span class="small"><b>${esc(x.display)}</b> <span class="muted">${ago(x.created)}</span></span><span class="pill ${x.re ? "green" : kinds[x.kind][1]}">${x.re ? "Wrote back" : kinds[x.kind][0]}</span></div>${x.re ? `<div class="tiny muted" style="margin-top:4px">Answering: "${esc(x.re.length > 120 ? x.re.slice(0, 117).trimEnd() + "..." : x.re)}"</div>` : ""}
      <div class="small" style="margin:6px 0;white-space:pre-wrap">${esc(x.body)}</div>${x.reply ? `<div class="fbreply"><div class="tiny"><b>Your reply</b> <span class="muted">${ago(x.replied)}${x.seen ? ", read" : ", not read yet"}</span></div><div class="small" style="white-space:pre-wrap">${esc(x.reply)}</div></div>` : ""}<button class="btn small${x.reply ? " ghost" : " primary"}" data-fbreply="${x.id}" style="margin:0 8px 6px 0">${x.reply ? "Fix my reply" : "Reply"}</button><button class="btn small ghost" data-fbdone="${x.id}"${x.done ? ' data-undo="1"' : ""}>${x.done ? "Move back to new" : "Mark as read"}</button></li>`;
    return `<div class="card"><h3>Notes from members (${open.length} new)</h3>${open.length ? `<ul class="list">${open.map(item).join("")}</ul>` : `<p class="small muted" style="margin:0">Nothing new. Members can send you a note from Settings.</p>`}
      ${done.length ? `<details class="tips" style="margin-top:10px"><summary>Already read (${done.length})</summary><div class="in"><ul class="list">${done.map(item).join("")}</ul></div></details>` : ""}</div>`;
  }
  const POLLS = [["How are your workouts feeling lately?", ["Too easy", "About right", "Too hard"]], ["What would help you most right now?", ["Shorter workouts", "Food help", "Someone to do this with", "More encouragement"]], ["What gets in the way most often?", ["Time", "Energy", "Aches and pains", "Motivation"]], ["How easy is the app to use?", ["Very easy", "Mostly easy", "I get lost sometimes"]]];
  function pollAdmin(pl) {
    if (!pl) return "";
    const res = q => { const n = q.counts.reduce((a, b) => a + b, 0); return `<b class="small">${esc(q.question)}</b><div class="tiny muted">${n} ${n === 1 ? "answer" : "answers"}, asked ${ago(q.created)}</div>${q.options.map((o, i) => `<div class="pollres"><div class="row between small"><span>${esc(o)}</span><b>${q.counts[i]}</b></div><div class="pollbar"><i style="width:${n ? Math.round(q.counts[i] / n * 100) : 0}%"></i></div></div>`).join("")}<button class="linkbtn small" data-polldel="${q.id}" style="margin-top:6px">Delete</button>`; };
    const now = pl.list.find(q => q.open), old = pl.list.filter(q => q !== now);
    return `<div class="card"><h3>Question of the month</h3>${now ? res(now) : ""}${pl.next ? `<p class="tiny muted" style="margin:8px 0 0">You can ask the next one on ${fmtDate(isoOf(new Date(pl.next * 1000)))}.</p>` : `<p class="small muted" style="margin:0 0 10px">Members see it on Today and answer with one tap. You only see totals.</p><button class="btn primary block" id="pollnew">Ask a question</button>`}
      ${old.length ? `<details class="tips" style="margin-top:10px"><summary>Earlier questions (${old.length})</summary><div class="in">${old.map(q => `<div style="margin-bottom:14px">${res(q)}</div>`).join("")}</div></details>` : ""}</div>`;
  }
  function pollModal(done) {
    modal(`<h2>Ask one quick question</h2><p class="small muted">It shows on everyone's Today screen for four weeks, until they answer or skip it. No notification goes out.</p>
      <div class="row wrap" style="gap:6px;margin-bottom:10px">${POLLS.map((x, i) => `<button class="btn small ghost" data-pq="${i}">${esc(x[0])}</button>`).join("")}</div>
      <label class="field"><span>Your question</span><input type="text" id="pqq" maxlength="160"></label>
      ${[0, 1, 2, 3].map(i => `<label class="field"><span>Answer ${i + 1}${i > 1 ? " (optional)" : ""}</span><input type="text" data-po maxlength="40"></label>`).join("")}
      <button class="btn primary block" id="pqgo">Ask everyone</button>`, (bg, close) => {
      $$("[data-pq]", bg).forEach(b => b.onclick = () => { const x = POLLS[+b.dataset.pq]; $("#pqq", bg).value = x[0]; $$("[data-po]", bg).forEach((f, i) => f.value = x[1][i] || ""); });
      $("#pqgo", bg).onclick = async () => {
        const question = $("#pqq", bg).value.trim(), options = $$("[data-po]", bg).map(f => f.value.trim()).filter(Boolean);
        if (question.length < 5) return toast("Write a question first."); if (options.length < 2) return toast("Add at least two answers.");
        const btn = $("#pqgo", bg); btn.disabled = true;
        try { await api("admin_poll_new", { question, options }); close(); toast("It's up. Members will see it on Today."); done(); } catch (e) { btn.disabled = false; toast(e.message); }
      };
    });
  }
  // Who the app can reach outside of the app itself, so an admin knows who could use a hand.
  // Made an account but never built a plan, or built one and never moved. Only which step they're on, nothing from inside the plan.
  function stuckCard(l) {
    if (!l || !l.length) return "";
    const row = q => `<li class="row between" style="gap:10px"><div class="grow"><b class="small">${esc(q.display)}</b> <span class="tiny muted">@${esc(q.username)}, joined ${ago(q.created)}</span><div class="small">${q.step === "plan" ? "Hasn't built a plan yet" : "Has a plan, no workout yet"}</div></div>${q.again ? notedTag(q) : q.reach === "none" ? `<span class="tiny muted" style="text-align:right;max-width:130px">Can't be reached in the app. If you know them, try a text or a call.</span>` : `<button class="btn small" data-checkin="${q.id}" data-step="${q.step}" data-name="${esc(q.display)}">Check in</button>`}</li>`;
    return `<div class="card" id="stuck"><h3>Could use a hand (${l.length})</h3><p class="small muted" style="margin-top:-4px">They signed up but haven't gotten going yet. A quick hello from you could be all it takes.</p>
      <ul class="list">${l.slice(0, 5).map(row).join("")}</ul>${l.length > 5 ? `<details class="tips"><summary>Show ${l.length - 5} more</summary><div class="in"><ul class="list">${l.slice(5).map(row).join("")}</ul></div></details>` : ""}</div>`;
  }
  function startedCard(l) {
    if (!l || !l.length) return "";
    return `<div class="card" id="started"><h3>Just got started (${l.length})</h3><p class="small muted" style="margin-top:-4px">They logged something for the first time this week. A quick well done from you could mean a lot.</p>
      <ul class="list">${l.map(q => `<li class="row between" style="gap:10px"><div class="grow"><b class="small">${esc(q.display)}</b> <span class="tiny muted">@${esc(q.username)}, ${ago(q.at)}</span></div>${q.again ? notedTag(q) : q.reach === "none" ? `<span class="tiny muted" style="text-align:right;max-width:130px">Can't be reached in the app yet.</span>` : `<button class="btn small" data-checkin="${q.id}" data-step="first" data-name="${esc(q.display)}">Say well done</button>`}</li>`).join("")}</ul></div>`;
  }
  // The step that loses the most people, in plain words.
  function pathSays(p) {
    const gaps = [[p.joined - p.plan, "building a plan"], [p.plan - p.first, "that first workout"], [p.first - p.third, "getting to three"]], top = gaps.reduce((a, b) => b[0] > a[0] ? b : a);
    return p.joined && top[0] > 0 ? `<p class="small" style="margin:10px 0 0">Most people stop before <b>${top[1]}</b>. That's ${top[0]} so far. <span class="muted">You and the other admins aren't counted.</span></p>` : "";
  }
  const REACH = { phone: "Reminders are on", email: "Email only", none: "Can't be reached yet" };
  function reachLine(ms) {
    const l = ms.filter(m => m.reach && !m.suspended); if (!l.length) return "";
    const n = k => l.filter(m => m.reach === k).length;
    return `<p class="small" id="reach" style="margin:2px 0 8px"><b>${n("phone")}</b> with reminders on, <b>${n("email")}</b> by email only, and <b>${n("none")}</b> we can't reach yet.${n("none") + n("email") ? ` <span class="muted">Reminders get turned on in Settings, on each person's own phone.</span>` : ""}${ms.some(m => m.portal) ? ` <b>${ms.filter(m => m.portal && !m.suspended).length}</b> can sign in with the church portal.` : ""}</p>`;
  }
  routes.admin = async () => {
    if (!(await communityReady("Admin", "admin"))) return;
    if (!S.community.user.admin) return go("#/partners");
    let d, st = { stories: [] }, mt = { list: [] }, fb = { list: [] }, pl = null, er = null; try { [d, st, mt, fb, pl, er] = await Promise.all([api("admin_overview"), api("admin_stories").catch(() => ({ stories: [] })), api("admin_matches").catch(() => ({ list: [] })), api("admin_feedback").catch(() => ({ list: [] })), api("admin_polls").catch(() => null), api("admin_errors").catch(() => null)]); } catch (e) { app.innerHTML = `${header("Admin", "", { back: "#/today", noAdmin: true })}<div class="card">${esc(e.message)}</div>`; return; }
    app.innerHTML = `${header("Admin", "Keep it safe and kind", { back: "#/today", noAdmin: true })}
      <div class="row" style="gap:10px;margin-bottom:14px"><a class="btn grow" href="#/challenges">${I.star} Challenges</a><a class="btn grow" href="#/devotions">${I.heart} Devotionals</a></div>
      <a class="btn primary block" href="#/activity" style="margin:-4px 0 10px">${I.log} Activity dashboard</a>
      <button class="btn block" id="bcast" style="margin:0 0 14px">${I.bell} Message everyone</button>
      ${fbCard(fb.list)}
      ${pollAdmin(pl)}
      ${errCard(er)}
      <div class="card"><h3>Sign ups waiting (${d.pending.length})</h3>${d.pending.length ? `<ul class="list">${d.pending.map(p => `<li><div style="width:100%"><div style="margin-bottom:10px"><b>${esc(p.display)}</b> <span class="small muted">@${esc(p.username)}, ${ago(p.created)}</span>${p.invited_by ? `<div class="small" style="color:var(--green)">Invited by ${esc(p.invited_by)}</div>` : ""}${p.note ? `<div class="small" style="margin-top:4px">"${esc(p.note)}"</div>` : `<div class="small muted">No note.</div>`}${p.reach === "none" ? `<div class="tiny" style="color:var(--red)">No email, so they won't hear when you approve them</div>` : ""}</div>
        <div class="row">${p.reach && p.reach !== "none" ? `<button class="btn small ghost" data-checkin="${p.id}" data-step="pending" data-name="${esc(p.display)}">Message</button>` : ""}<button class="btn small primary" data-appr="${p.id}">Approve</button><button class="btn small danger" data-deny="${p.id}" data-name="${esc(p.display)}">Deny</button></div></div></li>`).join("")}</ul>` : `<p class="small muted" style="margin:0">Nobody waiting right now.</p>`}</div>
      ${startedCard(d.started)}
      ${stuckCard(d.stuck)}
      <div class="card"><h3>Partner requests (${mt.list.length})</h3>${mt.list.length ? `<ul class="list">${mt.list.map(r => `<li><div class="row between" style="align-items:flex-start;gap:10px"><div class="grow"><b>${esc(r.display)}</b> <span class="small muted">@${esc(r.username)}, asked ${ago(r.at)}</span>
        <div class="tiny muted">${[r.start ? "started " + fmtDate(r.start) : "", r.days ? r.days + " workout days a week" : "", r.last ? "last workout " + fmtDate(r.last) : "no workouts yet", r.partners ? r.partners + (r.partners > 1 ? " partners" : " partner") + " already" : ""].filter(Boolean).join(", ")}</div>
        ${r.note ? `<div class="small" style="margin-top:4px"><i>${esc(r.note)}</i></div>` : ""}</div><button class="btn small primary" data-pair="${r.id}">Pair</button></div></li>`).join("")}</ul>` : `<p class="small muted" style="margin:0">Nobody's asked right now.</p>`}</div>
      <div class="card"><h3>Stories waiting (${st.stories.filter(x => x.status === "pending").length})</h3>${st.stories.filter(x => x.status === "pending").length ? `<ul class="list">${st.stories.filter(x => x.status === "pending").map(x => `<li><div class="small muted">${esc(x.name)}, ${ago(x.created)}${x.show_name ? "" : ", posting without their name"}${x.lost ? ", " + x.lost + " lb down" : ""}</div><div class="quote small">${esc(x.body)}</div>
        <div class="row tools"><button class="btn small primary" data-stset="${x.id}:approved">Post it</button><button class="btn small ghost" data-stset="${x.id}:hidden">Don't post</button></div></li>`).join("")}</ul>` : `<p class="small muted" style="margin:0">Nothing to review.</p>`}
        ${st.stories.some(x => x.status === "approved") ? `<details class="tips" style="margin-top:10px"><summary>Posted stories (${st.stories.filter(x => x.status === "approved").length})</summary><div class="in"><ul class="list">${st.stories.filter(x => x.status === "approved").map(x => `<li class="row between"><span class="small grow">${esc(x.name)}: ${esc(x.body.slice(0, 90))}${x.body.length > 90 ? "..." : ""}</span><button class="btn small ghost" data-stset="${x.id}:hidden">Take down</button></li>`).join("")}</ul></div></details>` : ""}</div>
      <div class="card"><h3>Reports (${d.reports.length})</h3>${d.reports.length ? `<ul class="list">${d.reports.map(r => `<li><div class="small muted">${esc(r.reporter)} reported a ${r.kind === "group" ? "group post" : r.kind}, ${ago(r.created)}${r.reason ? `: "${esc(r.reason)}"` : ""}</div>
        ${r.content ? `<div class="quote small"><b>${esc(r.content.author)}:</b> ${esc(r.content.text.slice(0, 400))}</div><div class="row wrap tools">${r.kind === "group" ? `<button class="btn small ghost" data-gdel="${r.id}">Remove it</button>` : `<a class="btn small ghost" href="#/forum/${r.content.topic_id}">Open</a><button class="btn small ghost" data-hide2="${r.kind}:${r.target}:${r.content.hidden ? 0 : 1}">${r.content.hidden ? "Unhide" : "Hide it"}</button>`}<button class="btn small ghost" data-pause="${r.content.author_id}" data-name="${esc(r.content.author)}">Pause author</button><button class="btn small" data-res="${r.id}" data-kind="${r.kind}">Done</button></div>` : `<div class="row tools"><span class="small muted grow">Already deleted.</span><button class="btn small" data-res="${r.id}" data-kind="${r.kind}">Done</button></div>`}</li>`).join("")}</ul>` : `<p class="small muted" style="margin:0">No open reports.</p>`}</div>
      ${d.voice ? `<div class="card"><h3>How people are using the app</h3><ul class="list small">
        <li><b>${d.voice.used}</b> of ${d.voice.total} members used the voice coach in a workout in the last 30 days.</li>
        <li><b>${d.voice.on}</b> have the voice coach switched on right now.</li>
        <li><b>${d.worn || 0}</b> skipped an exercise because they were worn out in the last 30 days.</li></ul>
        <p class="tiny muted" style="margin:8px 0 0">Counts update as members open the app. Anyone who hasn't opened it since this update isn't counted yet.</p></div>` : ""}
      <div class="card"><h3>Members (${d.members.length})</h3>${d.members.length > 6 ? `<input type="search" id="msearch" placeholder="Search by name or username" style="margin:4px 0 8px">` : ""}${reachLine(d.members)}<ul class="list">${d.members.map(m => `<li class="row between" data-mrow="${esc((m.display + " " + m.username).toLowerCase())}"><div><b class="small">${esc(m.display)}</b> <span class="tiny muted">@${esc(m.username)}${m.admin ? ", admin" : ""}${m.suspended ? ", paused" : ""}</span>${m.reach && !m.suspended ? `<div class="tiny" style="color:${{ phone: "var(--green)", none: "var(--red)" }[m.reach] || "var(--muted)"}">${REACH[m.reach]}</div>` : ""}${m.portal ? `<div class="tiny muted">Uses the church portal</div>` : ""}</div>${m.id === S.community.user.id ? `<span class="tiny muted">You</span>` : `<button class="btn small ghost" data-manage="${m.id}">Manage</button>`}</li>`).join("")}</ul>
        <p class="tiny muted" style="margin:10px 0 0">Admins can approve sign ups, handle reports, start challenges, and post devotionals.</p></div>`;
    const again = () => routes.admin();
    $$("[data-checkin]").forEach(b => b.onclick = () => checkIn(b));
    $$("[data-fbdone]").forEach(b => b.onclick = async () => { try { await api("admin_feedback_done", { id: Number(b.dataset.fbdone), undo: !!b.dataset.undo }); again(); } catch (e) { toast(e.message); } });
    $$("[data-fbreply]").forEach(b => b.onclick = () => {
      const x = fb.list.find(y => y.id === Number(b.dataset.fbreply)); if (!x) return;
      modal(`<h2>${x.reply ? "Fix your reply" : `Reply to ${esc(x.display)}`}</h2><div class="quote small" style="white-space:pre-wrap">${esc(x.body)}</div>
        <label class="field" style="margin-top:12px"><span>Your reply</span><textarea id="fbrt" maxlength="1000" rows="5" placeholder="Write it the way you'd say it.">${esc(x.reply)}</textarea></label>
        <p class="tiny muted">${x.reply ? "They'll see the new wording in the app. It won't notify them again." : "They'll get a notification, or an email if that's all they have. It'll also be on their Today screen until they read it."}</p>
        <button class="btn primary block" id="fbrs">${x.reply ? "Save it" : "Send reply"}</button>`, (bg, close) => {
        $("#fbrs", bg).onclick = async () => {
          const reply = $("#fbrt", bg).value.trim(); if (reply.length < 2) return toast("Write a reply first.");
          const btn = $("#fbrs", bg); btn.disabled = true;
          try { const r = await api("admin_feedback_reply", { id: x.id, reply }); close(); toast(x.reply ? "Saved." : r.via === "push" ? "Sent. They got a notification." : r.via === "email" ? "Sent by email, and it's in their app." : "Sent. They'll see it the next time they open the app."); again(); } catch (e) { btn.disabled = false; toast(e.message); }
        };
      });
    });
    bindErr(er, again);
    if ($("#pollnew")) $("#pollnew").onclick = () => pollModal(again);
    $$("[data-polldel]").forEach(b => b.onclick = async () => { if (!confirm("Delete this question and every answer to it? This can't be undone.")) return; try { await api("admin_poll_delete", { id: Number(b.dataset.polldel) }); toast("Deleted."); again(); } catch (e) { toast(e.message); } });
    if ($("#bcast")) $("#bcast").onclick = broadcast;
    $$("[data-pair]").forEach(b => b.onclick = () => {
      const r = mt.list.find(x => x.id === Number(b.dataset.pair)), others = mt.list.filter(x => x.id !== r.id);
      modal(`<h2>Pair ${esc(r.display)}</h2><p class="small muted">${others.length ? "Pick someone else who asked, and they'll be partners right away. Or type any member's username, and they'll get a request to accept." : "Type a member's username. They'll get a request they can accept or decline."}</p>
        ${others.length ? `<div class="row wrap" style="gap:6px;margin-bottom:10px">${others.map(o => `<button class="btn small ghost" data-pick="${esc(o.username)}">${esc(o.display)}</button>`).join("")}</div>` : ""}
        <input type="text" id="pairu" maxlength="25" autocapitalize="none" placeholder="their username" aria-label="Username">
        <button class="btn primary block" id="pairgo" style="margin-top:10px">Pair them</button>`, (bg, close) => {
        $$("[data-pick]", bg).forEach(x => x.onclick = () => { $("#pairu", bg).value = x.dataset.pick; $$("[data-pick]", bg).forEach(y => y.className = "btn small " + (y === x ? "primary" : "ghost")); });
        $("#pairgo", bg).onclick = async () => {
          const u = $("#pairu", bg).value.trim(); if (!u) return toast("Pick someone or type a username.");
          try { const res = await api("admin_pair", { id: r.id, username: u }); close(); toast(res.active ? "Paired. They're partners now." : `Request sent to ${res.display}.`); routes.admin(); } catch (e) { toast(e.message); }
        };
      });
    });
    $$("[data-appr]").forEach(b => b.onclick = async () => { try { b.disabled = true; const r = await api("admin_approve", { user_id: b.dataset.appr }); toast(r.already ? "Somebody already approved them." : r.push && r.mail ? "Approved. They got a notification and an email." : r.push ? "Approved. They got a notification." : r.mail ? "Approved. We emailed them." : "Approved. We couldn't notify or email them, so let them know yourself if you can."); again(); } catch (e) { toast(e.message); } });
    $$("[data-deny]").forEach(b => b.onclick = async () => { if (!confirm(`Deny ${b.dataset.name}? Their account will be removed.`)) return; try { await api("admin_deny", { user_id: b.dataset.deny }); toast("Removed."); again(); } catch (e) { toast(e.message); } });
    $$("[data-hide2]").forEach(b => b.onclick = async () => { const [k, x, h] = b.dataset.hide2.split(":"); try { await api("admin_hide", { kind: k, id: x, hidden: h === "1" }); again(); } catch (e) { toast(e.message); } });
    $$("[data-gdel]").forEach(b => b.onclick = async () => { if (!confirm("Remove this post from the group for good?")) return; try { await api("admin_resolve", { kind: "group", id: b.dataset.gdel, remove: 1 }); toast("Removed."); again(); } catch (e) { toast(e.message); } });
    $$("[data-res]").forEach(b => b.onclick = async () => { try { await api("admin_resolve", { id: b.dataset.res, kind: b.dataset.kind }); again(); } catch (e) { toast(e.message); } });
    $$("[data-stset]").forEach(b => b.onclick = async () => { const [id, status] = b.dataset.stset.split(":"); try { await api("admin_story_set", { id, status }); toast(status === "approved" ? "Posted. They'll get a notification." : "Done."); again(); } catch (e) { toast(e.message); } });
    if ($("#msearch")) $("#msearch").oninput = e => { const q = e.target.value.trim().toLowerCase(); $$("[data-mrow]").forEach(li => li.style.display = !q || li.dataset.mrow.includes(q) ? "" : "none"); };
    $$("[data-manage]").forEach(b => b.onclick = () => {
      const m = d.members.find(x => String(x.id) === b.dataset.manage); if (!m) return;
      modal(`<h2>${esc(m.display)}</h2><p class="small muted" style="margin-top:-6px">@${esc(m.username)}${m.admin ? ", admin" : ""}${m.suspended ? ", paused" : ""}</p>
        <button class="btn primary block" id="mlink">Send a sign-in link</button>
        <p class="tiny muted" style="margin:6px 0 14px">Easiest for them. A link you text them that signs them in with one tap, then lets them pick a new password. Works for 24 hours.</p>
        <button class="btn block" id="mreset">Reset password</button>
        <p class="tiny muted" style="margin:6px 0 14px">Makes a temporary password for you to give them, and signs them out everywhere.</p>
        ${m.portal ? `<button class="btn block" id="mport">Fix their portal account</button><p class="tiny muted" style="margin:6px 0 14px">Their portal sign in opens this account. If it should open a different one, move it here.</p>` : ""}
        <button class="btn block" id="madm">${m.admin ? "Remove admin" : "Make admin"}</button>
        <p class="tiny muted" style="margin:6px 0 14px">Admins can approve sign ups, handle reports, reset passwords, start challenges, and post devotionals.</p>
        ${m.admin ? "" : `<button class="btn block" id="mpause">${m.suspended ? "Unpause" : "Pause community access"}</button><p class="tiny muted" style="margin:6px 0 14px">Paused members keep their plan and workouts but can't use partners, the forum, groups, or challenges.</p>`}
        <button class="btn danger block" id="mdel">Delete member</button>
        <p class="tiny muted" style="margin:6px 0 0">Permanently removes their account, synced plan, history, posts, stories, and partnerships. This can't be undone.</p>`, (bg, close) => {
        $("#mlink", bg).onclick = async () => {
          try {
            const r = await api("admin_login_link", { user_id: m.id }); close();
            const msg = [`Hi ${r.display}, here's your link to get back into Renewed Strength. Tap it and you're signed in:`, r.link, "", "Using the app from your home screen on an iPhone? Open it, tap Sign in, then Forgot your password, then I have a sign-in code.", "Username: " + r.username, "Code: " + r.code, "", "This works for 24 hours."].join("\n");
            modal(`<div class="bigcheck" style="background:var(--blue)">${I.check}</div><h2 style="text-align:center">Sign-in link ready</h2>
              <p class="small" style="text-align:center">Copy this and text it to ${esc(r.display)}. It works for 24 hours.</p>
              <div class="temppw"><div class="tiny muted">Username</div><b>${esc(r.username)}</b><div class="tiny muted" style="margin-top:10px">Code for the home screen app</div><b id="lcode">${esc(r.code)}</b></div>
              <button class="btn primary block" id="lcopy">Copy message</button>
              ${navigator.share ? `<button class="btn block" id="lshare" style="margin-top:8px">Send with Messages</button>` : ""}
              <button class="btn ghost block" data-close style="margin-top:8px">Done</button>`, bg2 => {
              $("#lcopy", bg2).onclick = async () => { try { await navigator.clipboard.writeText(msg); toast("Copied. Paste it into a text to them."); } catch (e) { toast("Couldn't copy. Try Send with Messages."); } };
              if ($("#lshare", bg2)) $("#lshare", bg2).onclick = () => navigator.share({ text: msg }).catch(() => {});
            });
          } catch (e) { toast(e.message); }
        };
        $("#mreset", bg).onclick = async () => {
          if (!confirm(`Reset ${m.display}'s password? Their current password will stop working.`)) return;
          try {
            const r = await api("admin_reset_password", { user_id: m.id }); close();
            modal(`<div class="bigcheck" style="background:var(--blue)">${I.check}</div><h2 style="text-align:center">New temporary password</h2>
              <p class="small" style="text-align:center">Give this to ${esc(r.display)} in person, by text, or by phone.</p>
              <div class="temppw"><div class="tiny muted">Username</div><b>${esc(r.username)}</b><div class="tiny muted" style="margin-top:10px">Temporary password</div><b id="tpw">${esc(r.password)}</b></div>
              <button class="btn primary block" id="tcopy">Copy both</button>
              <p class="tiny muted" style="margin-top:10px">After they sign in, they can pick their own password in Settings, then Sync and account details, then Change password. This won't be shown again.</p>
              <button class="btn ghost block" data-close style="margin-top:8px">Done</button>`, bg2 => {
              $("#tcopy", bg2).onclick = async () => { const t = ["Renewed Strength sign in", "Username: " + r.username, "Temporary password: " + r.password, "https://www.hpcchurch.church/fit/"].join("\n"); try { await navigator.clipboard.writeText(t); toast("Copied. Paste it into a text to them."); } catch (e) { toast("Couldn't copy. Write it down instead."); } };
            });
          } catch (e) { toast(e.message); }
        };
        if ($("#mport", bg)) $("#mport", bg).onclick = () => { close(); modal(`<h2>Fix their portal account</h2><p class="small">${esc(m.display)}'s portal sign in opens <b>@${esc(m.username)}</b>. Which account should it open instead?</p>
          <label class="field"><span>Username of the right account</span><input type="text" id="mpu" maxlength="24" autocapitalize="none" autocomplete="off"></label><button class="btn primary block" id="mpgo">Check it</button>
          <p class="tiny muted" style="margin:8px 0 0">Make sure it belongs to the same person. Both accounts keep what's in them. If @${esc(m.username)} was made by mistake, you can delete it after.</p>`, (bg2, close2) => {
          $("#mpgo", bg2).onclick = async () => { const username = $("#mpu", bg2).value.trim(); if (!username) return toast("Enter a username.");
            try { const r = await api("admin_portal_move", { user_id: m.id, username }); if (!confirm(`Move the portal sign in to ${r.display}, @${r.username}?`)) return; await api("admin_portal_move", { user_id: m.id, username: r.username, sure: 1 }); close2(); toast(`Done. Their portal opens @${r.username} now.`); again(); } catch (e) { toast(e.message); } };
        }); };
        $("#madm", bg).onclick = async () => { if (!confirm(m.admin ? `Remove admin access from ${m.display}?` : `Make ${m.display} an admin?`)) return; try { await api("admin_make", { user_id: m.id, admin: !m.admin }); close(); toast("Done."); again(); } catch (e) { toast(e.message); } };
        if ($("#mpause", bg)) $("#mpause", bg).onclick = async () => { if (!m.suspended && !confirm(`Pause ${m.display}? They'll lose access to partners, the forum, groups, and challenges until you unpause them.`)) return; try { await api("admin_suspend", { user_id: m.id, suspended: !m.suspended }); close(); again(); } catch (e) { toast(e.message); } };
        $("#mdel", bg).onclick = async () => {
          const typed = prompt(`This permanently removes ${m.display}'s account and everything in it. To confirm, type their username: ${m.username}`);
          if (typed === null) return;
          if (typed.trim().toLowerCase() !== m.username.toLowerCase()) return toast("That didn't match, so nothing was removed.");
          try { await api("admin_delete_user", { user_id: m.id }); close(); toast(`${m.display} was removed.`); again(); } catch (e) { toast(e.message); }
        };
      });
    });
    $$("[data-mkadm]").forEach(b => b.onclick = async () => { const on = b.dataset.on === "1"; if (!confirm(on ? `Remove admin access from ${b.dataset.name}?` : `Make ${b.dataset.name} an admin? They'll be able to approve sign ups, handle reports, start challenges, and post devotionals.`)) return; try { await api("admin_make", { user_id: b.dataset.mkadm, admin: !on }); again(); } catch (e) { toast(e.message); } });
    $$("[data-pause]").forEach(b => b.onclick = async () => { const un = b.dataset.un === "1"; if (!un && !confirm(`Pause ${b.dataset.name}? They'll lose access to partners, the forum, and groups until you unpause them.`)) return; try { await api("admin_suspend", { user_id: b.dataset.pause, suspended: !un }); again(); } catch (e) { toast(e.message); } });
  };

  // ---------- A word from Pastor Dave: short recordings at the moments that matter ----------
  // Recordings live in audio/dave/<id>.m4a. Add an id to DAVE_READY once its file is in place. Nothing shows until then.
  const DAVE_READY = new Set(["welcome", "seated", "first_workout", "streak4", "wins", "lb10", "lb50", "lb100", "rough_day", "comeback", "tired", "prayer_walk", ...(window.DAVE_READY || [])]);
  const DAVE_CLIPS = [
    { id: "welcome", title: "Welcome to Renewed Strength", text: "Hey, it's Pastor Dave. Welcome to Renewed Strength. I want you to know who built this thing. I've fought my weight my whole life. I got all the way up to 557 pounds while I was pastoring a church. Today I'm at 282, and I'm still working at it. So I'm not talking to you from some finish line. I'm right here on the road with you. Your plan starts where you are, not where somebody thinks you ought to be. Some days it'll feel easy, and some days it won't. Either way, show up and do what's in front of you. Small steps, taken over and over, add up to more than you'd believe. I'm glad you're here." },
    { id: "seated", title: "If you work out from a chair", text: "I want to talk for a minute to anybody doing these workouts from a chair or a wheelchair. You're not on the sidelines here. This plan was built with you in mind, not tacked on at the end. Strength is strength, whether you're standing or sitting. Every press, every row, every march in that chair is real work, and it counts every bit as much as anyone else's. Go at your own pace. If something hurts, swap it out. And when you finish a workout, give yourself some credit. You showed up, and that's what this whole thing is about." },
    { id: "first_workout", title: "Your first workout", text: "You did it. Your very first workout is in the books, and I mean it when I say that was the hardest one. Starting takes more courage than anything that comes after. Maybe it felt clumsy. Maybe you had to sit down more than you planned. None of that matters. You started, and starting changes things. You might feel a little sore tomorrow. That's normal. It's your body waking up. Drink some water, get some rest, and come back for the next one. I'm proud of you." },
    { id: "streak4", title: "A month of showing up", text: "Four weeks in a row. A whole month of showing up. You know what that tells me? This isn't a phase anymore. It's becoming part of who you are. Habits get built exactly like this, one week stacked on top of another. Some of those weeks were probably messy, and that's fine. Being consistent beats being perfect every single time. Keep stacking them, and a year from now you'll hardly recognize where you started." },
    { id: "wins", title: "Wins beyond the scale", text: "You just logged your first win that has nothing to do with the scale, and I love these. Maybe you tied your shoes without sitting down, or climbed the stairs without stopping. Those are the things that actually change your life. The scale is one number, and it has bad days. Not everybody here is trying to lose weight, either. Some folks just want to get up off the floor easier or keep up with the grandkids. Whatever brought you here, these wins are the real story. Keep writing them down." },
    { id: "lb10", title: "Ten pounds down", text: "Ten pounds. That's a big deal, so don't you dare brush it off. Ten pounds is like a sack of potatoes you've been carrying everywhere you go, and you just set it down. Your knees feel it. Your heart feels it. Even if the mirror hasn't caught up yet, your body knows. Enjoy this one. Then keep doing what got you here. The next ten will come the same way, one day at a time." },
    { id: "lb50", title: "Fifty pounds down", text: "Fifty pounds. Stop and let that sink in for a second. That's a whole bag of cement you don't have to haul around anymore. People are probably starting to notice. Your clothes fit differently. Maybe the stairs don't wear you out like they used to. This didn't happen by accident. It happened because you kept showing up, even on the days you didn't feel like it. That's faithfulness, and it's paying off. Keep going. I'm cheering for you." },
    { id: "lb100", title: "One hundred pounds down", text: "One hundred pounds. Hearing about a milestone like this never gets old for me. A hundred pounds is a whole lot of life you're getting back. More energy. Less pain. More good years with the people you love. For me, it was my granddaughters that kept me going. Whoever it is for you, they're getting more of you now. This moment is worth celebrating, so celebrate it. Then get back at it. There's more ahead, and you've already proven you can do hard things." },
    { id: "rough_day", title: "After a rough day", text: "Hey. Rough day? Here's what I want you to hear. One hard day doesn't undo your progress, and it sure doesn't define you. Shame will try to talk you into quitting. Don't let it. Take a breath and pick one good thing to do next. Drink a glass of water. Take a short walk. Go to bed a little early. That's it. Just the next right thing. God's mercies are new every morning, and so is your fresh start. Tomorrow's a new day, and I'll be right here." },
    { id: "comeback", title: "Welcome back", text: "Welcome back. I mean that. However long you were gone, what matters most is that you're here right now. Life happens. People get sick, work piles up, family needs you, or you just run out of steam. Coming back takes more grit than never leaving. So let's ease in. Your comeback week is lighter on purpose. Don't try to make up for lost time. Get a few good workouts in and let your body remember what it knows. I'm really glad to see you." },
    { id: "tired", title: "When you're worn out", text: "Looks like you've been running on empty lately. Being worn out isn't weakness. It's information. Your body's telling you it needs more recovery, not more pushing. Taking an easier week isn't quitting. It's wisdom. Get some extra sleep if you can. Drink your water. Eat real food with some protein in it. Jesus Himself told His disciples to come away and rest a while, and you're allowed to do the same. Ease up, recover, and you'll come back stronger than if you'd kept grinding." },
    { id: "prayer_walk", title: "Before your prayer walk", text: "Thanks for taking a prayer walk with me. Here's how it works. Every few minutes you'll hear a short prompt. Then just keep moving and talk to God about it, out loud or quietly in your heart. There's no wrong way to do this. If your mind wanders, that's okay. Come back with the next prompt. You might be walking your neighborhood, rolling down a hallway, or sitting in your favorite chair. Wherever you are, God's right there with you. Let's go." }
  ];
  const BADGE_CLIP = { w1: "first_workout", s4: "streak4", v1: "wins", l10: "lb10", l50: "lb50", l100: "lb100" };
  const daveClip = id => DAVE_READY.has(id) ? DAVE_CLIPS.find(c => c.id === id) || null : null;
  // Each message is meant for a moment: a first workout, a milestone, a hard day. It's shown then, remembered,
  // and only after that does it show up in the Messages from Pastor Dave list for that person.
  function daveGot() {
    const got = new Set(["welcome", ...(S.settings.daveGot || [])]);
    if ((P().limits || []).includes("seated")) got.add("seated");
    (S.badges || []).forEach(b => { if (BADGE_CLIP[b]) got.add(BADGE_CLIP[b]); });
    return got;
  }
  function daveCard(id, label, listing) {
    const c = daveClip(id); if (!c) return "";
    // These mention God or Scripture, so they stay hidden for people who turned faith content off.
    if (S.settings.faith === false && ["rough_day", "tired", "prayer_walk"].includes(id)) return "";
    if (!listing && !(S.settings.daveGot || []).includes(id)) { S.settings.daveGot = [...(S.settings.daveGot || []), id]; save(); }
    return `<div class="davecard"><div class="vlabel">${esc(label || "A word from Pastor Dave")}</div><b>${esc(c.title)}</b>
      <audio controls preload="none" src="audio/dave/${c.id}.m4a?v=44"></audio>
      <details class="tips"><summary>Read it instead</summary><div class="in small">${esc(c.text)}</div></details></div>`;
  }
  // First ten days: a welcome from Dave on Today, plus a word for people who work out seated.
  function daveWelcome() {
    if (!S.plan || S.settings.daveHi || daysAgo(S.plan.startDate) > 10) return "";
    const ids = ["welcome", ...((P().limits || []).includes("seated") ? ["seated"] : [])].filter(daveClip);
    if (!ids.length) return "";
    return `<div class="card glow" id="davehi">${ids.map(id => daveCard(id)).join("")}<button class="btn ghost block" id="davehiok" style="margin-top:10px">Got it</button></div>`;
  }
  function bindDave() { if ($("#davehiok")) $("#davehiok").onclick = () => { S.settings.daveHi = Date.now(); save(); render(); }; }

  // ---------- Prayer walk: spoken prompts every few minutes while you walk, roll, or sit ----------
  const PW_OPEN = { walk: "Let's begin. Take a slow breath in, and let it out. Thank God for this moment, for the breath in your lungs, and for this body, just as it is today.",
    sit: "Let's begin. Settle in and take a slow breath in, then let it out. Thank God for this moment, for the breath in your lungs, and for this body, just as it is today." };
  const PW_CLOSE = { walk: "That's our time. Thank God for listening, and for walking with you every step. Carry this peace into the rest of your day. Amen.",
    sit: "That's our time. Thank God for listening, and for being right there with you through every minute. Carry this peace into the rest of your day. Amen." };
  const PW = [
    ["Gratitude", "Name three things you're thankful for today. Small ones count. A hot cup of coffee counts. Thank God for each one."],
    ["Family", "Bring your family to mind, one person at a time. Ask God to meet each of them right where they are today."],
    ["Neighbors", { walk: "Look at the homes you're passing. You may not know who lives there, but God does. Ask Him to bless each house and the people inside.", sit: "Picture the homes on your street. You may not know everyone who lives there, but God does. Ask Him to bless each house and the people inside." }],
    ["Someone hurting", "Think of someone who's hurting right now. Maybe they're sick, grieving, or just worn down. Ask God to comfort them, and ask Him if there's something you could do."],
    ["Your church", "Pray for your church. The pastors, the volunteers, and the folks in the seats. Ask God to make it a place where anyone can walk in and feel at home."],
    ["Your health", "Talk to God about your health. Bring Him your aches, your goals, and your worries. Ask for strength for today and wisdom for the choices ahead."],
    ["Someone far from God", "Bring to mind someone who doesn't know Jesus yet. Pray that God would soften their heart and open a door for them to hear about His love."],
    ["Your town", "Pray for your town and the people who serve it. Police officers, firefighters, teachers, nurses, and the folks in charge. Ask God to give them wisdom and keep them safe."],
    ["The kids in your life", "Pray for the children in your life. Kids, grandkids, nieces and nephews, or the little ones at church. Ask God to protect them and draw them close to Him."],
    ["Honest with God", "Is there something you keep wrestling with? Food, a habit, a worry that won't let go? Tell God about it honestly. He already knows, and He isn't ashamed of you."],
    ["Look around", { walk: "Notice something around you. The sky, a tree, the birds, the air on your face. Thank God for the world He made.", sit: "Look out a window if you can, or just notice the room around you. Thank God for the good things He's given you to enjoy." }],
    ["Forgiveness", "Is there anyone you need to forgive? Forgiving doesn't mean what they did was okay. Ask God to help you let it go, a little at a time."],
    ["Your people", "Think of the people you work with or spend your days around. Ask God to help you be a light to them this week."],
    ["Just listen", "For the next little while, don't say anything at all. Just listen. Ask God if there's something He wants you to hear."],
    ["An old friend", "Think of a friend you haven't talked to in a while. Pray for them right now, and maybe send them a quick text when you're done."],
    ["The world", "Pray for people around the world who don't have enough food, clean water, or a safe place to sleep tonight. Ask God to provide, and to show you how you can help."],
    ["Mercy", "Take a quiet moment to tell God where you've fallen short lately. Then thank Him that His mercy is bigger than your mistakes."],
    ["Your partners", "Pray for someone who's on this journey with you. A workout partner, a friend at church, or someone in your group. Ask God to keep them going."],
    ["Homes and marriages", "Pray for the homes you know, including your own. Ask God to fill them with patience, kindness, and a little more laughter."],
    ["Believers everywhere", "Pray for Christians in places where they can't worship freely. Ask God to give them courage and keep them safe today."],
    ["One next step", "Ask God what one step of obedience looks like for you this week. It might be small. Hold onto it, and write it down when you're done."]
  ];
  const pwText = (x, mode) => typeof x === "string" ? x : x[mode] || x.walk;
  let pw = null;
  function pwPlan(mins, mode) {
    const n = Math.max(4, Math.min(12, Math.round(mins / 2.5)));
    const past = S.activities.filter(a => /^Prayer/.test(a.kind || "")).length;
    const off = (past * 5) % PW.length, mid = [];
    for (let i = 0; mid.length < n - 1; i++) mid.push(PW[(off + i * 4) % PW.length]);
    const vs = VERSES.filter(v => v.text.length < 190 && v.tags.some(t => t === "day" || t === "struggle")), v = vs[Math.floor(Math.random() * vs.length)] || VERSES[0];
    return { mins, mode, total: mins * 6e4, step: mins * 6e4 / n, n, items: [["Begin", PW_OPEN[mode]], ...mid.map(([t, x]) => [t, pwText(x, mode)])], verse: v, idx: -1, start: 0, pausedAt: 0, paused: 0, voice: true, done: false, timer: null };
  }
  const pwElapsed = () => !pw ? 0 : (pw.pausedAt || Date.now()) - pw.start - pw.paused;
  function pwStop() { if (pw && pw.timer) clearInterval(pw.timer); if (pw) pw.timer = null; keepAwake(false); try { if (canSpeak) speechSynthesis.cancel(); } catch (e) { } }
  function pwSpeak(text) { if (pw && pw.voice) say(text, true); }
  function pwTick() {
    if (!pw || pw.done || pw.pausedAt) return;
    if (!/^#\/prayerwalk/.test(location.hash)) { pwStop(); return; }
    const el = pwElapsed();
    if (el >= pw.total) return pwFinish(true);
    const due = Math.min(pw.n - 1, Math.floor(el / pw.step));
    if (due > pw.idx) {
      pw.idx = due; const [, text] = pw.items[due];
      pwSpeak((due === Math.floor(pw.n / 2) && pw.n >= 6 ? "You're halfway there. " : "") + text);
    }
    pwDraw();
  }
  const mmss = ms => { const s = Math.max(0, Math.round(ms / 1000)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };
  function pwDraw() {
    const box = $("#pwlive"); if (!box || !pw) return;
    const el = pwElapsed(), [t, text] = pw.items[Math.max(0, pw.idx)], last = pw.idx >= pw.n - 1;
    $("#pwt", box).textContent = t; $("#pwtext", box).textContent = text;
    $("#pwleft", box).textContent = mmss(pw.total - el) + " left";
    $("#pwnext", box).textContent = last ? "Last prompt. Finish strong." : "Next prompt in " + mmss((pw.idx + 1) * pw.step - el);
    $("#pwbar", box).style.width = Math.min(100, el / pw.total * 100) + "%";
    const pb = $("#pwpause"); if (pb) pb.textContent = pw.pausedAt ? "Resume" : "Pause";
  }
  function pwFinish(full) {
    if (!pw || pw.done) return;
    const mins = full ? pw.mins : Math.max(1, Math.round(pwElapsed() / 6e4));
    pw.done = true; pwStop();
    if (full) pwSpeak(PW_CLOSE[pw.mode]);
    const kind = pw.mode === "walk" ? "Prayer walk" : "Prayer time, seated";
    app.innerHTML = `${header("Amen", full ? "Prayer walk complete" : "Prayer walk", { back: "#/today" })}
      <div class="card glow" style="text-align:center"><div class="bigcheck">${I.check}</div><h2>${full ? "Well done" : "Good time with God"}</h2>
        <p class="small">${mins} minute${mins === 1 ? "" : "s"} of moving and praying. Whatever you brought to God today, you can leave it with Him.</p>
        <button class="btn primary block" id="pwlog">Save it to my activity</button><button class="btn ghost block" id="pwnolog" style="margin-top:8px">Don't log it</button></div>
      ${S.community.token && isApproved() ? `<div class="card"><h3>Want others praying too?</h3><p class="small muted">Share a prayer request in the forum's Prayer section.</p><a class="btn block" href="#/forum">Go to the forum</a></div>` : ""}`;
    $("#pwlog").onclick = () => { S.activities.push({ id: uid(), date: todayISO(), kind, minutes: mins }); save(); pw = null; toast("Saved. Every bit counts."); go("#/today"); };
    $("#pwnolog").onclick = () => { pw = null; go("#/today"); };
  }
  routes.prayerwalk = () => {
    if (pw && !pw.done && pw.start) { pwRun(); return; }
    const mode = (P().limits || []).includes("seated") ? "sit" : "walk";
    app.innerHTML = `${header("Prayer walk", "Move and pray", { back: "#/today" })}
      ${daveCard("prayer_walk")}
      <div class="card"><p class="small">Every few minutes you'll get a short prayer prompt. In between, keep moving and talk with God about it, out loud or quietly. There's no wrong way to do this.</p>
        <p class="lbl">How are you joining in?</p>
        <div class="seg" id="pwmode"><button data-m="walk" class="${mode === "walk" ? "on" : ""}">Walking</button><button data-m="sit" class="${mode === "sit" ? "on" : ""}">Seated or in a wheelchair</button></div>
        <p class="lbl">How long?</p>
        <div class="seg" id="pwmins">${[10, 15, 20, 30].map(m => `<button data-v="${m}" class="${m === 15 ? "on" : ""}">${m} min</button>`).join("")}</div>
        <label class="check" style="margin-top:12px"><input type="checkbox" id="pwvoice" ${canSpeak ? "checked" : "disabled"}><span>Read the prompts out loud${canSpeak ? "" : " (this browser can't speak)"}</span></label>
        <p class="tiny muted">Keep this screen open while you go. Your phone stops talking if the screen locks. Turning the brightness down saves battery.</p>
        <button class="btn primary block" id="pwgo" style="margin-top:6px">Start</button></div>`;
    let m = mode, mins = 15;
    $$("#pwmode button").forEach(b => b.onclick = () => { m = b.dataset.m; $$("#pwmode button").forEach(x => x.classList.toggle("on", x === b)); });
    $$("#pwmins button").forEach(b => b.onclick = () => { mins = Number(b.dataset.v); $$("#pwmins button").forEach(x => x.classList.toggle("on", x === b)); });
    $("#pwgo").onclick = () => {
      $$("audio").forEach(a => { try { a.pause(); } catch (e) { } });
      pw = pwPlan(mins, m); pw.voice = !!($("#pwvoice") && $("#pwvoice").checked); pw.start = Date.now(); pw.idx = 0;
      track("prayerwalk");
      // Speak right inside the tap so iPhones allow the voice for the rest of the walk.
      pwSpeak(pw.items[0][1] + " Here's a verse to carry with you. " + pw.verse.text + " " + pw.verse.ref + ".");
      pwRun();
    };
  };
  function pwRun() {
    app.innerHTML = `${header("Prayer walk", pw.mode === "walk" ? "Walking" : "Seated or in a wheelchair", { back: "#/today" })}
      <div class="card glow pwlive" id="pwlive"><div class="row between"><span class="pill blue" id="pwt"></span><span class="small muted" id="pwleft"></span></div>
        <p class="pwtext" id="pwtext"></p><div class="pwprog"><i id="pwbar"></i></div><p class="small muted" id="pwnext" style="margin:8px 0 0"></p></div>
      ${pw.idx === 0 ? `<div class="card verse"><p class="vtext">${esc(pw.verse.text)}</p><p class="vref">${esc(pw.verse.ref)} (KJV)</p></div>` : ""}
      <div class="row"><button class="btn grow" id="pwpause">Pause</button><button class="btn grow" id="pwskip">Next prompt</button></div>
      <button class="btn ghost block" id="pwend" style="margin-top:8px">End early</button>`;
    keepAwake(true);
    $("#pwpause").onclick = () => {
      if (pw.pausedAt) { pw.paused += Date.now() - pw.pausedAt; pw.pausedAt = 0; keepAwake(true); }
      else { pw.pausedAt = Date.now(); try { if (canSpeak) speechSynthesis.cancel(); } catch (e) { } }
      pwDraw();
    };
    $("#pwskip").onclick = () => {
      if (pw.idx >= pw.n - 1) return pwFinish(true);
      if (pw.pausedAt) { pw.paused += Date.now() - pw.pausedAt; pw.pausedAt = 0; }
      pw.start = Date.now() - pw.paused - (pw.idx + 1) * pw.step; pwTick();
    };
    $("#pwend").onclick = () => { if (pwElapsed() < 6e4) { pwStop(); pw = null; go("#/today"); } else pwFinish(false); };
    if (pw.timer) clearInterval(pw.timer);
    pw.timer = setInterval(pwTick, 1000); pwDraw();
  }
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && pw && pw.timer) { keepAwake(true); pwTick(); } });
  const pwLink = (cls = "btn grow") => S.settings.faith !== false ? `<a class="${cls}" href="#/prayerwalk">Take a prayer walk</a>` : "";

  // People who work out seated or are working around balance, in their first three weeks, on the plan built for them.
  function chairHint() {
    const p = P(), lim = p.limits || [];
    if (!S.plan || S.settings.chairHint || Planner.program(p) || daysAgo(S.plan.startDate) > 21 || !(lim.includes("seated") || lim.includes("balance"))) return "";
    return `<div class="card" id="chairhint"><span class="pill blue">A program made for you</span><h3 style="margin-top:10px">Try Chair Start</h3>
      <p class="small">30 days of workouts done from a chair, and it works in a wheelchair too. Each week adds a little. Your history stays if you switch.</p>
      <div class="row"><button class="btn primary grow" id="chairgo">Start Chair Start</button><button class="btn ghost grow" id="chairno">No thanks</button></div></div>`;
  }
  function bindChairHint() {
    if ($("#chairno")) $("#chairno").onclick = () => { S.settings.chairHint = 1; save(); render(); };
    if ($("#chairgo")) $("#chairgo").onclick = () => {
      tuneSet(x => { x.program = "chair_start"; });
      S.settings.chairHint = 1; S.active = null; S.plan.startDate = todayISO(); save(); toast("You're on Chair Start. Week 1 starts today."); render();
    };
  }

  // A one page plan to print, with boxes to check off for the next four weeks.
  routes.printplan = () => {
    if (!S.plan) { go("#/today"); return; }
    const p = P(), wk = week(), L = labelsList(), ws = L.map(l => planWorkout(p, S.plan, l, wk)), prog = Planner.program(p);
    const seated = (p.limits || []).includes("seated") || ws.some(w => w.seated);
    const amt = it => it.minutes ? it.minutes + " minutes" : `${it.sets} sets of ${it.reps || it.time}`;
    const line = it => { const ex = EX[it.id]; return `<li><span class="pbox"></span><div><b>${esc(ex.name)}</b>, ${esc(amt(it).replace(/\.$/, ""))}${it.rest ? `. Rest ${esc(it.rest)}` : ""}<div class="pcue">${esc(ex.cues[0])}</div></div></li>`; };
    const days = (p.dayList || []).slice().sort((a, b) => a - b);
    const start = new Date(); start.setDate(start.getDate() - start.getDay());
    const weeks = [0, 1, 2, 3].map(i => { const d = new Date(start); d.setDate(d.getDate() + i * 7); return d; });
    const md = d => (d.getMonth() + 1) + "/" + d.getDate();
    app.innerHTML = `<div class="noprint">${header("Print your plan", "One page for the fridge", { back: "#/plan" })}
      <div class="card"><p class="small">This shows ${prog ? esc(prog.name) + ", " : ""}week ${wk}. Print it again in a few weeks as your plan grows. ${needPdf() ? "Tap the button below, then pick Print, or save it or send it to someone." : "On a phone, tap Print, then pick your printer or save it as a PDF to send to someone."}</p>
      <button class="btn primary block" id="pprint">${needPdf() ? "Make a PDF to print or send" : "Print"}</button></div></div>
      <div class="printpage">
        <h1>${esc(p.name ? p.name + "'s" : "My")} workout plan</h1>
        <p class="psub">${esc(prog ? prog.name : APP)}, week ${wk}. Workouts on ${days.length ? days.map(d => DAYS[d]).join(", ") : S.plan.strengthDays + " days a week"}.${p.why ? ` My why: ${esc(p.why)}` : ""}</p>
        <h2>Warm up first, about ${ws[0].warmupMinutes} minutes</h2>
        <ul class="plist">${(seated ? Planner.WARMUP_SEATED : Planner.WARMUP).slice(0, 4).map(x => `<li><span class="pbox"></span><div>${esc(x)}</div></li>`).join("")}</ul>
        <div class="pcols">${ws.map(w => `<div><h2>Workout ${w.label}</h2><ul class="plist">${w.items.concat(w.pullup ? [w.pullup] : []).map(line).join("")}${w.cardio ? line(w.cardio) : ""}</ul></div>`).join("")}</div>
        <p class="pnote">${ws.length > 1 ? `Take turns: ${ws.map(w => w.label).join(", then ")}, then start over. ` : ""}Stop any exercise that causes sharp pain. Ending with a rep or two left in the tank is just right.</p>
        <h2>Check off each workout</h2>
        <table class="pgrid"><tr><th>Week of</th>${(days.length ? days : [0, 1, 2].slice(0, S.plan.strengthDays)).map(d => `<th>${days.length ? DAYS[d] : "Day"}</th>`).join("")}<th>Walk or move</th></tr>
          ${weeks.map(d => `<tr><td>${md(d)}</td>${(days.length ? days : [0, 1, 2].slice(0, S.plan.strengthDays)).map(() => `<td><span class="pbox"></span></td>`).join("")}<td class="pwalk"><span class="pbox"></span><span class="pbox"></span><span class="pbox"></span></td></tr>`).join("")}</table>
        <p class="pfoot">${APP}, a free fitness app from His Place Church. hpcchurch.church/fit</p>
      </div>`;
    $("#pprint").onclick = () => printOrPdf("My workout plan");
  };

  // iPhone home screen apps ignore the print command, so there we turn the page into a PDF and hand it to the
  // share sheet, which has Print, Save to Files, Mail, and Messages. Everywhere else the normal print dialog works.
  const isIOS = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const needPdf = () => !!window.__forcePdf || (isIOS() && isStandalone());
  function printOrPdf(title) {
    track("print");
    if (!needPdf()) return window.print();
    makePdf(title).catch(() => toast("Couldn't make the PDF. Try again, or open the app in Safari and print from there."));
  }
  let h2cLoad = null;
  const loadH2C = () => window.html2canvas ? Promise.resolve() : (h2cLoad = h2cLoad || new Promise((ok, no) => {
    const el = document.createElement("script"); el.src = "vendor/html2canvas-1.4.1/html2canvas.min.js"; el.onload = ok; el.onerror = () => { h2cLoad = null; no(); }; document.head.appendChild(el);
  }));
  async function makePdf(title) {
    const btn = $("#pprint") || $("#dprint"), was = btn ? btn.innerHTML : "";
    if (btn) { btn.disabled = true; btn.textContent = "Making your PDF..."; }
    const host = document.createElement("div"); host.className = "pdfhost";
    try {
      await loadH2C();
      host.appendChild($(".printpage").cloneNode(true)); document.body.appendChild(host);
      if (document.fonts && document.fonts.ready) await document.fonts.ready;
      const page = host.firstChild, scale = 2;
      const canvas = await html2canvas(page, { scale, backgroundColor: "#ffffff", logging: false });
      // Letter paper with half inch margins is 540 by 720 points. The page is laid out 720 px wide, so 960 px fit per sheet.
      const W = page.offsetWidth, H = page.offsetHeight, perPage = W * 720 / 540, top = page.getBoundingClientRect().top;
      const cuts = [...page.querySelectorAll("li, tr, p, .dstats, .dlines i, table, h1, .pcols > div")].map(e => Math.round(e.getBoundingClientRect().bottom - top)).sort((a, b) => a - b);
      const ranges = [];
      if (H <= perPage * 1.15) ranges.push([0, H]);
      else for (let y = 0; y < H;) {
        let end = Math.min(H, y + perPage);
        if (end < H) { const fit = cuts.filter(c => c > y + perPage * 0.5 && c <= end); if (fit.length) end = fit[fit.length - 1] + 2; }
        ranges.push([y, end]); y = end;
      }
      const pages = ranges.map(([a, b]) => {
        const c = document.createElement("canvas"); c.width = canvas.width; c.height = Math.max(1, Math.round((b - a) * scale));
        const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
        g.drawImage(canvas, 0, Math.round(a * scale), c.width, c.height, 0, 0, c.width, c.height);
        const bin = atob(c.toDataURL("image/jpeg", 0.9).split(",")[1]), bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        return { jpg: bytes, w: c.width, h: c.height };
      });
      const name = title.replace(/[^\w ]+/g, "").trim() + ".pdf";
      const file = new File([pdfFromJpegs(pages)], name, { type: "application/pdf" });
      // Sharing has to start from a tap, and making the PDF took a moment, so it gets its own button.
      const url = URL.createObjectURL(file);
      const canShare = navigator.canShare && navigator.canShare({ files: [file] });
      modal(`<h2>Your PDF is ready</h2><p class="small">${canShare ? "Tap Share, then pick Print to send it to your printer. You can also save it to Files or send it in a text or email." : "Open it, then use your browser's share or print button."}</p>
        ${canShare ? `<button class="btn primary block" id="pdfshare">${I.share} Share or print</button>` : ""}
        <a class="btn ${canShare ? "ghost" : "primary"} block" style="margin-top:8px" href="${url}" target="_blank" rel="noopener" download="${esc(name)}">Open the PDF</a>`, bg => {
        if ($("#pdfshare", bg)) $("#pdfshare", bg).onclick = () => navigator.share({ files: [file], title }).catch(() => {});
      });
    } finally {
      host.remove();
      if (btn) { btn.disabled = false; btn.innerHTML = was; }
    }
  }
  // A bare bones PDF: one JPEG per letter size page, scaled to fit inside half inch margins.
  function pdfFromJpegs(pages) {
    const enc = new TextEncoder(), parts = [], offs = [];
    let len = 0;
    const push = x => { const b = typeof x === "string" ? enc.encode(x) : x; parts.push(b); len += b.length; };
    const obj = (n, body) => { offs[n] = len; push(`${n} 0 obj\n`); body(); push("\nendobj\n"); };
    push("%PDF-1.4\n%\xff\xff\xff\xff\n");
    const kids = pages.map((_, i) => `${3 + i * 3} 0 R`).join(" ");
    obj(1, () => push("<< /Type /Catalog /Pages 2 0 R >>"));
    obj(2, () => push(`<< /Type /Pages /Kids [${kids}] /Count ${pages.length} >>`));
    pages.forEach((pg, i) => {
      const n = 3 + i * 3, sc = Math.min(540 / pg.w, 720 / pg.h), w = pg.w * sc, h = pg.h * sc, x = 36 + (540 - w) / 2, y = 756 - h;
      const draw = `q ${w.toFixed(2)} 0 0 ${h.toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)} cm /Im0 Do Q`;
      obj(n, () => push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /XObject << /Im0 ${n + 2} 0 R >> >> /Contents ${n + 1} 0 R >>`));
      obj(n + 1, () => push(`<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`));
      obj(n + 2, () => { push(`<< /Type /XObject /Subtype /Image /Width ${pg.w} /Height ${pg.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${pg.jpg.length} >>\nstream\n`); push(pg.jpg); push("\nendstream"); });
    });
    const count = 3 + pages.length * 3, xref = len;
    push(`xref\n0 ${count}\n0000000000 65535 f \n`);
    for (let i = 1; i < count; i++) push(String(offs[i]).padStart(10, "0") + " 00000 n \n");
    push(`trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
    return new Blob(parts, { type: "application/pdf" });
  }

  // ---------- A one or two page summary to hand the doctor ----------
  routes.docreport = () => {
    if (!S.plan) { go("#/today"); return; }
    const p = P(), t = todayISO(), hl = healthList(), ml = measList();
    const wl = [...S.weights].sort((a, b) => a.date < b.date ? -1 : 1);
    const startLb = Number(p.startLb) || (wl[0] && wl[0].lb) || null, cur = currentWeight();
    const lowest = wl.length ? Math.min(...wl.map(w => w.lb)) : null;
    const long = iso => new Date(iso + "T12:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
    // Twelve weeks, oldest first.
    const ws0 = weekStart(), weeks = [];
    for (let i = 11; i >= 0; i--) {
      const a = new Date(ws0); a.setDate(a.getDate() - i * 7); const from = isoOf(a), to = plusDays(from, 6);
      if (to < S.plan.startDate) continue;
      const inW = x => x.date >= from && x.date <= to, ss = S.sessions.filter(inW), acts = S.activities.filter(inW);
      weeks.push({ from, str: ss.filter(x => x.type === "strength").length, moves: acts.length, mins: ss.reduce((q, x) => q + (x.minutes || 0), 0) + acts.reduce((q, x) => q + (Number(x.minutes) || 0), 0), now: from === isoOf(ws0) });
    }
    const full = weeks.filter(w => !w.now), avg = k => full.length ? Math.round(full.reduce((q, w) => q + w[k], 0) / full.length * 10) / 10 : 0;
    const lifts = Object.values(liftLog()).filter(e => e.best > e.first).sort((a, b) => (b.best - b.first) / b.first - (a.best - a.first) / a.first).slice(0, 6);
    const since90 = plusDays(t, -90);
    const pain = S.sessions.filter(x => x.date >= since90 && (x.pain || (x.skipped || []).some(k => k.why === "hurt"))).sort((a, b) => a.date < b.date ? 1 : -1).slice(0, 8);
    const efforts = S.sessions.filter(x => x.date >= since90 && x.effort), effAvg = efforts.length ? Math.round(efforts.reduce((q, x) => q + x.effort, 0) / efforts.length * 10) / 10 : 0;
    const limits = (p.limits || []).filter(l => l !== "seated");
    const measRows = MEAS.map(([k, l]) => { const a = ml.find(m => m[k]), b = [...ml].reverse().find(m => m[k]); return a && b ? { l, a, b, k } : null; }).filter(Boolean);
    const hRow = m => `<tr><td>${long(m.date)}</td><td>${m.sys ? m.sys + "/" + m.dia : ""}</td><td>${m.a1c ? m.a1c + "%" : ""}</td><td>${m.rhr || ""}</td></tr>`;
    app.innerHTML = `<div class="noprint">${header("Report for my doctor", "Your numbers on one page", { back: "#/log" })}
      <div class="card"><p class="small">Bring this to your next checkup. It shows your weight, your doctor numbers, how often you've been moving, and anything that hurt, so your doctor sees the whole picture in a minute or two. ${needPdf() ? "Tap the button below, then pick Print, or save it, email it, or keep it on your phone to show." : "On a phone, tap Print, then pick your printer or save it as a PDF to email or show on your phone."}</p>
      <button class="btn primary block" id="dprint">${needPdf() ? "Make a PDF to print or send" : "Print or save as PDF"}</button>
      <p class="tiny muted" style="margin:10px 0 0">Everything here comes from what you logged in the app. Nothing is sent anywhere unless you print or share it.</p></div></div>
      <div class="printpage docreport">
        <h1>Exercise and health summary${p.name ? ` for ${esc(p.name)}` : ""}</h1>
        <p class="psub">Printed ${long(t)}. Started a guided exercise plan on ${long(S.plan.startDate)}. ${S.plan.strengthDays} strength workouts a week planned, about ${S.plan.minutes} minutes each${S.plan.moveDays ? `, plus ${S.plan.moveDays} walking day${S.plan.moveDays > 1 ? "s" : ""}` : ""}. Everything below was logged by the patient in ${APP}, a free exercise app from His Place Church, and is self reported.</p>
        <div class="${(startLb || cur) && hl.length ? "dtop" : ""}"><div>${startLb || cur ? `<h2>Weight</h2><div class="dstats">
          ${startLb ? `<div><span>At the start</span><b>${startLb} lb</b></div>` : ""}${cur ? `<div><span>Most recent</span><b>${cur} lb</b>${wl.length ? `<em>${long(wl[wl.length - 1].date)}</em>` : ""}</div>` : ""}
          ${startLb && cur && startLb !== cur ? `<div><span>Change</span><b>${cur < startLb ? "Down " : "Up "}${Math.abs(Math.round((startLb - cur) * 10) / 10)} lb</b></div>` : ""}${lowest && lowest < cur ? `<div><span>Lowest logged</span><b>${lowest} lb</b></div>` : ""}</div>` : ""}</div>
        <div>${hl.length ? `<h2>Blood pressure, A1C, and resting pulse</h2><table class="dtable"><tr><th>Date</th><th>Blood pressure</th><th>A1C</th><th>Resting pulse</th></tr>${(hl.length > 8 ? [hl[0], ...hl.slice(-7)] : hl).map(hRow).join("")}</table>${hl.length > 8 ? `<p class="pnote">Showing the first reading and the latest seven of ${hl.length}.</p>` : ""}` : ""}</div></div>
        ${measRows.length ? `<h2>Measurements, in inches</h2><table class="dtable"><tr><th></th><th>First</th><th>Latest</th></tr>${measRows.map(x => `<tr><td>${esc(x.l)}</td><td>${x.a[x.k]} (${long(x.a.date)})</td><td>${x.b[x.k]} (${long(x.b.date)})</td></tr>`).join("")}</table>` : ""}
        <h2>Activity, week by week</h2>
        ${full.length ? `<p class="psub">Over the last ${full.length} full week${full.length > 1 ? "s" : ""}: ${avg("str")} strength workouts and ${Math.round(avg("mins"))} active minutes a week on average${efforts.length ? `. Average effort in the last 90 days was ${effAvg} out of 10` : ""}.</p>` : ""}
        <div class="${weeks.length > 6 ? "dcols" : ""}">${(weeks.length > 6 ? [weeks.slice(0, Math.ceil(weeks.length / 2)), weeks.slice(Math.ceil(weeks.length / 2))] : [weeks]).map(half => `<table class="dtable"><tr><th>Week of</th><th>Workouts</th><th>Walks, cardio</th><th>Minutes</th></tr>${half.map(w => `<tr><td>${long(w.from).replace(/, \d{4}$/, "")}${w.now ? " (so far)" : ""}</td><td>${w.str}</td><td>${w.moves}</td><td>${w.mins}</td></tr>`).join("")}</table>`).join("")}</div>
        ${lifts.length ? `<h2>Strength gains</h2><table class="dtable"><tr><th>Exercise</th><th>First weight</th><th>Best weight</th></tr>${lifts.map(e => `<tr><td>${esc(EX[e.id].name)}</td><td>${e.first} lb</td><td>${e.best} lb</td></tr>`).join("")}</table>` : ""}
        <h2>Pain and limits</h2>
        <p class="psub">${limits.length ? `Working around: ${limits.map(l => esc(partName(l).toLowerCase())).join(", ")}. ` : ""}${pain.length ? `Pain or discomfort was noted in ${pain.length} workout${pain.length > 1 ? "s" : ""} in the last 90 days:` : "No pain was noted in any workout in the last 90 days."}</p>
        ${pain.length ? `<table class="dtable"><tr><th>Date</th><th>What happened</th></tr>${pain.map(x => { const sk = (x.skipped || []).filter(k => k.why === "hurt").map(k => EX[k.id] ? EX[k.id].name : "").filter(Boolean); return `<tr><td>${long(x.date)}</td><td class="dleft">${[x.pain ? "Marked something hurt" : "", sk.length ? "Skipped because it didn't feel right: " + esc(sk.join(", ")) : "", x.notes ? "Note: " + esc(x.notes.slice(0, 140)) : ""].filter(Boolean).join(". ")}</td></tr>`; }).join("")}</table>` : ""}
        <h2>Questions for my doctor</h2>
        <div class="dlines"><i></i><i></i><i></i></div>
      </div>`;
    $("#dprint").onclick = () => printOrPdf("Health summary for my doctor");
  };

  // ---------- Dave's story ----------
  const ARROW = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6" stroke="currentColor" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const STORY = [
    "I've battled my weight my entire life.",
    "I got all the way up to 557 pounds. I was pastoring a church at the time, and it hit me hard that I wasn't being the best role model for the people I was leading. Then something hit even harder. I have granddaughters, and at that weight I wasn't going to be able to really enjoy life with them.",
    "So I decided I needed to do something about it.",
    "In about a year and a half, I've gone from 557 pounds down to 282. I went from a 7X shirt to a 2X. And I'm not finished. I'm working on losing close to another 60 pounds.",
    "I built Renewed Strength for anyone standing where I stood. If you're starting heavy, starting late, or starting over, this is for you. You don't have to be fit to begin. You just have to begin, and you won't be doing it alone."
  ];
  routes.story = () => {
    app.innerHTML = `${header("Why this exists", "Dave's story", { back: S.profile ? "#/today" : "#/welcome" })}
      <div class="card glow storyhero"><div class="storynums"><div><b>557</b><span>pounds at the start</span></div><div class="arrow">${ARROW}</div><div><b>282</b><span>pounds today</span></div></div>
        <div class="row wrap" style="justify-content:center;gap:8px;margin-top:14px"><span class="pill green">275 pounds gone</span><span class="pill blue">7X shirt to 2X</span><span class="pill gold">About a year and a half</span></div></div>
      <div class="card story">${STORY.map(p => `<p>${esc(p)}</p>`).join("")}<p class="sig">Dave</p></div>
      ${(() => {
        const admin = !!(S.community.user && S.community.user.admin), got = daveGot();
        const mine = DAVE_CLIPS.filter(c => daveClip(c.id) && (admin || got.has(c.id))).map(c => daveCard(c.id, " ", true)).filter(Boolean);
        const more = DAVE_CLIPS.filter(c => daveClip(c.id) && !got.has(c.id)).length;
        if (!mine.length) return "";
        return `<div class="card"><h3>Messages from Pastor Dave</h3>${admin ? `<p class="tiny muted" style="margin-top:-4px">You can see all of these because you're an admin. Members only see the ones they've reached.</p>` : ""}${mine.join("")}
          ${!admin && more ? `<p class="small muted" style="margin:10px 0 0">Pastor Dave has more to say along the way. Each message shows up when the moment's right, like after your first workout or a big milestone, and then it's saved here for you.</p>` : ""}</div>`;
      })()}
      ${verseCard(VERSES.find(v => v.ref === "Isaiah 40:31") || VERSES[0], "The verse behind the name")}
      <a class="btn primary block" href="${S.profile ? "#/today" : "#/disclaimer"}">${S.profile ? "Back to today" : "Start where you are"}</a>`;
  };

  // ---------- Wins beyond the scale ----------
  const WINS = [
    ["Everyday life", [["shoes", "Tied my shoes without sitting down"], ["mailbox", "Walked to the mailbox and back without stopping"], ["stairs", "Climbed a flight of stairs without stopping"], ["groceries", "Carried the groceries in without a break"], ["floor", "Got down on the floor and back up on my own"], ["kids", "Played with my kids or grandkids without needing to sit out"], ["walk", "Took a walk with someone I love"], ["standing", "Stood through a whole church service or event"]]],
    ["Clothes and fit", [["booth", "Fit in a restaurant booth"], ["seatbelt", "Buckled a seatbelt without an extender"], ["loose", "My clothes feel looser"], ["size", "Went down a clothing size"], ["belt", "Moved my belt to a new notch"], ["chair", "Sat in a chair with arms comfortably"]]],
    ["Health", [["sleep", "Sleeping better"], ["energy", "More energy in the afternoon"], ["breath", "Less out of breath than before"], ["joints", "Less joint pain"], ["numbers", "Better numbers at the doctor"], ["meds", "My doctor lowered or stopped a medication"]]],
    ["Mind and spirit", [["showed", "Worked out on a day I didn't feel like it"], ["craving", "Said no to a craving and felt good about it"], ["pray", "Turned to prayer instead of food when I was stressed"], ["photo", "Let someone take my picture"], ["proud", "Felt proud of myself"], ["help", "Encouraged someone else on their journey"]]]
  ];
  const WIN_TEXT = Object.fromEntries(WINS.flatMap(([, list]) => list));
  const winsList = () => (S.wins || []).filter(w => !(S.deleted || []).includes(w.id)).sort((a, b) => a.date < b.date ? 1 : -1);
  function addWin(preset) {
    const have = new Set(winsList().map(w => w.key));
    modal(`<h2>Log a win</h2><p class="small muted">The scale is one way to measure progress, and not the best one. Tap anything that's true for you now.</p>
      ${WINS.map(([g, list]) => `<p class="lbl">${esc(g)}</p><div class="wingrid">${list.map(([k, t]) => `<button class="winpick${have.has(k) ? " had" : ""}${preset === k ? " on" : ""}" data-wk="${k}">${have.has(k) ? I.check + " " : ""}${esc(t)}</button>`).join("")}</div>`).join("")}
      <label class="field" style="margin-top:12px"><span>Or write your own</span><input type="text" id="wcustom" maxlength="120" placeholder="Something you couldn't do before"></label>
      <label class="field"><span>Date</span><input type="date" id="wdate" value="${todayISO()}" max="${todayISO()}"></label>
      ${isApproved() && S.community.token ? `<label class="check"><input type="checkbox" id="wshare"><span>Share it with my accountability partners</span></label>` : ""}
      <button class="btn primary block" id="wsave">Save my win</button>`, (bg, close) => {
      $$("[data-wk]", bg).forEach(b => b.onclick = () => b.classList.toggle("on"));
      $("#wsave", bg).onclick = () => {
        const date = $("#wdate", bg).value || todayISO(), keys = $$("[data-wk].on", bg).map(b => b.dataset.wk), custom = $("#wcustom", bg).value.trim();
        if (!keys.length && !custom) return toast("Tap a win or write your own.");
        const add = keys.map(k => ({ id: uid(), date, key: k })).concat(custom ? [{ id: uid(), date, key: "custom", text: custom }] : []);
        S.wins = (S.wins || []).concat(add); save(); close();
        const text = add.map(w => w.text || WIN_TEXT[w.key]);
        if ($("#wshare", bg) && $("#wshare", bg).checked) api("share_milestone", { body: "A win beyond the scale: " + text.join(". ") + "." }).then(r => r.partners && toast("Shared with your partners.")).catch(() => {});
        confetti(); toast(add.length > 1 ? `${add.length} wins logged. That's real progress.` : "Win logged. That's real progress.");
        render();
      };
    });
  }
  // Soft outlines of cards while a page waits on the internet.
  const skel = (n = 3) => Array.from({ length: n }, (_, i) => `<div class="card skel" aria-hidden="true"><i style="width:${[46, 38, 52][i % 3]}%"></i><i></i><i style="width:${[72, 84, 64][i % 3]}%"></i></div>`).join("") + `<span class="sr">Loading</span>`;
  // A small drawing for empty spots, so they invite instead of looking unfinished.
  const eart = (ic, hue) => `<span class="eart" style="--hue:var(--h-${hue})" aria-hidden="true"><svg viewBox="0 0 64 64" class="eblob"><circle cx="32" cy="32" r="30" class="er1"/><circle cx="32" cy="32" r="22" class="er2"/></svg>${ic}</span>`;
  const emptyBox = (ic, hue, text) => `<div class="empty">${eart(ic, hue)}<p class="small muted">${text}</p></div>`;
  const emptyRow = (title, hint, btn, ic = I.star, hue = "gold") => `<div class="card tight row between" style="gap:12px">${eart(ic, hue)}<div class="grow"><b class="small">${title}</b><div class="tiny muted">${hint}</div></div>${btn}</div>`;
  function winsCard() {
    const list = winsList();
    if (!list.length) return emptyRow("Wins beyond the scale", "Things you can do now that you couldn't before", `<button class="btn small" id="addwin">${I.plus} Log a win</button>`);
    return `<div class="card"><div class="row between"><h3 style="margin:0">Wins beyond the scale</h3><button class="btn small" id="addwin">${I.plus} Log a win</button></div>
      ${list.length ? `<p class="small muted" style="margin:8px 0">${list.length} win${list.length > 1 ? "s" : ""} so far. These are the moments that tell you it's working.</p><ul class="list">${list.slice(0, 8).map(w => `<li class="row between"><div><b class="small">${esc(w.text || WIN_TEXT[w.key] || "")}</b><div class="tiny muted">${fmtDate(w.date)}</div></div><button class="btn small ghost" data-delwin="${w.id}" aria-label="Delete win">Delete</button></li>`).join("")}</ul>`
        : `<p class="small muted" style="margin:8px 0 0">Tying your shoes without sitting down. Fitting in a booth. Walking to the mailbox without stopping. Log these when they happen. On slow scale weeks, they'll remind you how far you've come.</p>`}</div>`;
  }
  function bindWins() {
    if ($("#addwin")) $("#addwin").onclick = () => addWin();
    $$("[data-winq]").forEach(b => b.onclick = () => addWin(b.dataset.winq));
    $$("[data-delwin]").forEach(b => b.onclick = () => { if (!confirm("Delete this win?")) return; const id = b.dataset.delwin; S.wins = (S.wins || []).filter(w => w.id !== id); S.deleted = [...(S.deleted || []), id]; save(); render(); });
  }
  // A quick swipe-through on the first visit. People who were already using the app see what's new instead.
  function tour() {
    S.settings.tour = 1; save();
    const old = S.sessions.length > 0 && S.plan && daysAgo(S.plan.startDate) > 30;
    const slides = [
      old ? [I.star, "A fresh new look", "Workouts now show one exercise at a time with big buttons. Swipe or tap Next to move, and it moves on by itself when you finish one. Like the old way better? Switch it in Settings."]
          : [I.dumbbell, "A plan built for you", "Every workout is picked for your body, your equipment, and your schedule. It shows one exercise at a time, with a video and big buttons to check off each set."],
      [I.coach, "A voice coach that talks you through it", "Turn on the voice coach and keep your phone down. It calls out each exercise, counts you into holds, times your rest, and cheers you on."],
      [I.heart, "Start right where you are", "Chair and wheelchair workouts, shorter days when life is busy, and a break button for when you're sick or traveling. No guilt, ever."],
      S.settings.faith !== false ? [I.walk, "Strength for body and spirit", "Prayer walks, a daily devotion, and partners who cheer you on. You're not doing this alone."] : [I.group, "You're not doing this alone", "Find an accountability partner or join a group. A little encouragement goes a long way."]
    ];
    let i = 0;
    modal(`<div class="tour" id="tour"></div>`, (bg, close) => {
      const draw = () => {
        const [ic, t, d] = slides[i], last = i === slides.length - 1;
        $("#tour", bg).innerHTML = `<div class="tour-ic">${ic}</div><div class="eyebrow" style="text-align:center">${old && i === 0 ? "What's new" : `${i + 1} of ${slides.length}`}</div><h2 style="text-align:center;margin-top:4px">${t}</h2><p class="muted" style="text-align:center">${d}</p>
          <div class="tour-dots">${slides.map((_, k) => `<i class="${k === i ? "on" : ""}"></i>`).join("")}</div>
          <button class="btn primary block big" id="tnext">${last ? "Let's go" : "Next"}</button>${last ? "" : `<button class="linkbtn small" id="tskip2" style="display:block;margin:8px auto 0">Skip</button>`}`;
        $("#tnext", bg).onclick = () => { if (last) return close(); i++; draw(); };
        if ($("#tskip2", bg)) $("#tskip2", bg).onclick = close;
      };
      draw();
    });
  }
  // Today keeps the few things that matter right now up top. Everything else waits, folded, in "More for you".

  // A tap-to-open section that remembers whether it was open while the app stays open.
  function fold(key, title, sub, inner, cls = "", dflt = false) {
    let open = dflt; try { const v = sessionStorage.getItem("fold_" + key); if (v) open = v === "1"; } catch (e) { }
    return `<details class="fold ${cls}" data-fold="${key}"${open ? " open" : ""}><summary><span class="grow"><b>${title}</b>${sub ? `<span class="tiny muted">${sub}</span>` : ""}</span></summary><div class="fold-in">${inner}</div></details>`;
  }
  document.addEventListener("toggle", e => { const d = e.target; if (d && d.dataset && d.dataset.fold) { try { sessionStorage.setItem("fold_" + d.dataset.fold, d.open ? "1" : "0"); } catch (x) { } } }, true);
  function logWeight() {
    const cur = currentWeight();
    const past = S.weights.filter(x => x && x.lb).sort((a, b) => a.date < b.date ? 1 : -1).slice(0, 20), now = () => Date.now() + (S.skew || 0);
    modal(`<h2>Log weight</h2><div class="twocol"><label class="field"><span>Weight (lb)</span><input type="number" id="wv" inputmode="decimal" min="70" max="1200" value="${cur || ""}"></label><label class="field"><span>Date</span><input type="date" id="wd" value="${todayISO()}" max="${todayISO()}"></label></div><button class="btn primary block" id="ws">Save</button>
      ${past.length ? `<details class="tips" style="margin-top:12px"><summary>Past weigh ins</summary><div class="in"><ul class="list">${past.map(x => `<li class="row between"><span class="small">${fmtDate(x.date)}: ${x.lb} lb</span><button class="btn small ghost" data-wdel="${x.date}">Delete</button></li>`).join("")}</ul></div></details>` : ""}`, (bg, close) => {
      $("#ws", bg).onclick = () => {
        const lb = Math.round(Number($("#wv", bg).value) * 10) / 10, d = $("#wd", bg).value || todayISO(); if (!lb) return toast("Enter a weight.");
        if (lb < 70 || lb > 1200) return toast("That number looks off. Check it and try again.");
        const near = S.weights.filter(x => x && x.lb && x.date !== d).sort((a, b) => Math.abs(dayGap(a.date, d)) - Math.abs(dayGap(b.date, d)))[0];
        if (near && Math.abs(lb - near.lb) > near.lb * 0.1 && !confirm(`Is ${lb} right? You had ${near.lb} on ${fmtDate(near.date)}.`)) return;
        S.weights = S.weights.filter(x => x.date !== d).concat({ date: d, lb, at: now() }); trimBadges(); save(); close(); render();
      };
      $$("[data-wdel]", bg).forEach(b => b.onclick = () => { const d = b.dataset.wdel; if (!confirm(`Delete your weigh in from ${fmtDate(d)}?`)) return; S.weights = S.weights.filter(x => x.date !== d); S.deleted = [...(S.deleted || []), `w|${d}|${now()}`]; trimBadges(); save(); close(); render(); });
    });
  }
  // One place to log anything, from the top of every main page.
  function logMenu() {
    const LH = { food: "orange", steps: "blue", act: "teal", weight: "purple", win: "gold", meas: "pink", health: "red", workout: "green" };
    const it = (k, icon, t, sub) => `<button class="lmi" data-lm="${k}" style="--hue:var(--h-${LH[k]})">${icon}<b>${t}</b><span>${sub}</span></button>`;
    modal(`<h2>What do you want to log?</h2><div class="lmgrid">
      ${it("food", I.fork, "Food", "Scan, snap, or type")}
      ${it("steps", I.walk, "Steps", "From your phone or watch")}
      ${it("act", I.heart, "Walk or activity", "Walks, chores, sports")}
      ${it("weight", I.log, "Weight", "Once a week is plenty")}
      ${it("win", I.star, "A win", "Something you can do now")}
      ${it("meas", I.plus, "Measurements", "Waist, hips, and more")}
      ${it("health", I.shield, "Doctor numbers", "Blood pressure, A1C")}
      ${it("workout", I.dumbbell, "Workout", "Start today's workout")}</div>`, (bg, close) => {
      $$("[data-lm]", bg).forEach(b => b.onclick = () => { const k = b.dataset.lm; close();
        if (k === "food") go("#/foodlog"); else if (k === "steps") logSteps(); else if (k === "act") logActivity(); else if (k === "weight") logWeight();
        else if (k === "win") addWin(""); else if (k === "meas") measModal(); else if (k === "health") healthModal(); else go("#/workout"); });
    });
  }
  document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("[data-logmenu]"); if (b) { e.preventDefault(); logMenu(); } });
  function moreCard(parts) {
    const list = parts.filter(x => x && x.trim()); if (!list.length) return "";
    let open = false; try { open = sessionStorage.getItem("moreOpen") === "1"; } catch (e) { }
    return `<details class="more" id="more"${open ? " open" : ""}><summary><span><b>More for you</b><span class="small muted">${list.length} more ${list.length === 1 ? "thing" : "things"}: tips, reminders, and extras</span></span></summary><div class="more-in">${list.join("")}</div></details>`;
  }
  function bindMore() { const d = $("#more"); if (d) d.addEventListener("toggle", () => { try { sessionStorage.setItem("moreOpen", d.open ? "1" : "0"); } catch (e) { } }); }
  // "5 of 3 workouts" reads like a mistake. Say it the way a coach would.
  function weekLine(st) {
    if (st.workouts > st.tW) return `${st.workouts} workouts, ${st.workouts - st.tW} more than your goal`;
    if (st.workouts === st.tW && st.tW) return `Goal met: ${st.workouts} of ${st.tW}`;
    return `${st.workouts} of ${st.tW} workouts`;
  }
  function quickCard() {
    const q = (attrs, icon, title) => `<button class="qmini" ${attrs}>${icon}<b>${title}</b></button>`;
    return `<div class="qrow">${habitDays() ? "" : `<a class="qmini" href="#/food" style="--hue:var(--h-orange)">${I.check}<b>Food habit</b></a>`}
      ${mileGo() ? q('data-gt="mile" style="--hue:var(--h-blue)"', I.walk, `Walk ${mileMins()} min`) : q('id="mvloga" style="--hue:var(--h-blue)"', I.walk, "Log a walk")}${q('id="rough" style="--hue:var(--h-pink)"', I.heart, "Tough moment")}${q('data-winq="" style="--hue:var(--h-gold)"', I.star, "Log a win")}</div>`;
  }
  function winPrompt() {
    if (strengthCount() < 2) return "";
    const last = winsList()[0], weekAgo = isoOf(new Date(Date.now() - 7 * 864e5));
    if (last && last.date > weekAgo) return "";
    const have = new Set(winsList().map(w => w.key)), ideas = Object.keys(WIN_TEXT).filter(k => !have.has(k));
    const pick = ideas.length ? ideas[Faith.dayIndex() % ideas.length] : null;
    return `<div class="card tight row between wrap"><div class="grow"><b class="small">Noticed any wins lately?</b><div class="tiny muted">${pick ? "Like: " + esc(WIN_TEXT[pick].toLowerCase()) : "Anything you can do now that you couldn't before"}</div></div><button class="btn small" data-winq="${pick || ""}">Log a win</button></div>`;
  }

  // ---------- One food habit at a time ----------
  const HABITS = [
    ["grace", "Pause before you eat", "Say grace, then take one slow breath before the first bite.", "It turns eating on autopilot into a choice, and it reminds you who you're doing this for."],
    ["water", "Water first", "Drink a full glass of water before each meal.", "Thirst often feels like hunger, and starting with water helps you notice when you're full."],
    ["drinks", "Swap one sugary drink", "Trade one soda, sweet tea, or juice a day for water, unsweetened tea, or a zero sugar drink.", "Sugary drinks add up fast and don't fill you up. This is often the easiest big win."],
    ["protein", "Protein at breakfast", "Start the day with protein: eggs, Greek yogurt, cottage cheese, or lean meat.", "Protein keeps you full longer and helps your muscles recover from your workouts."],
    ["veggies", "Half a plate of vegetables", "Make half your dinner plate vegetables, then fill in the rest.", "You get full on food that's lighter, without counting a thing."],
    ["slow", "Slow down", "Put your fork down between bites and take at least 20 minutes for a meal.", "It takes a little while for your body to register that it's full. Eating slower gives it time to catch up."],
    ["plan", "Plan tomorrow tonight", "Before bed, decide what you'll eat tomorrow.", "Most rough food choices happen when we're hungry and haven't decided yet."],
    ["kitchen", "Close the kitchen", "Pick a time after dinner when the kitchen closes for the night.", "Late night snacking is one of the most common habits that stalls progress."],
    ["table", "Eat at the table", "Eat sitting at a table, not in front of the TV or your phone.", "When you pay attention to your food, you tend to eat less without trying."],
    ["sight", "Out of sight", "Put fruit where you can see it and move snacks out of sight.", "We eat what we see. Change what's in front of you and you change what you reach for."],
    ["wait", "Wait before seconds", "Before going back for more, wait 10 minutes and drink some water.", "Often the craving passes once your body catches up with what you've already eaten."],
    ["home", "One more home cooked meal", "Cook at home one more night this week than you usually do.", "You control what goes in, and portions are usually smaller than restaurant plates."]
  ];
  const HB = Object.fromEntries(HABITS.map(h => [h[0], h]));
  function habitDays() { const h = S.habit; if (!h || !HB[h.id]) return null; const days = Math.floor((new Date(todayISO() + "T12:00:00") - new Date(h.start + "T12:00:00")) / 864e5); return { h, day: Math.min(7, days + 1), done: (h.days || []).length, today: (h.days || []).includes(todayISO()), over: days >= 7 }; }
  function habitCard() {
    const st = habitDays();
    if (!st) return `<div class="card tight row between wrap"><div class="grow"><b class="small">Pick one food habit for this week</b><div class="tiny muted">No calorie counting. Just one small change at a time.</div></div><a class="btn small" href="#/food">Choose one</a></div>`;
    const hb = HB[st.h.id], dates = Array.from({ length: 7 }, (_, i) => { const d = new Date(st.h.start + "T12:00:00"); d.setDate(d.getDate() + i); return isoOf(d); });
    return `<div class="card habit"><div class="row between"><div class="vlabel">This week's food habit</div><a class="tiny" href="#/food">Change</a></div><h3>${esc(hb[1])}</h3><p class="small">${esc(hb[2])}</p>
      <div class="hdots">${dates.map(d => `<i class="${(st.h.days || []).includes(d) ? "on" : d === todayISO() ? "now" : ""}" title="${fmtDate(d)}"></i>`).join("")}</div>
      ${st.over ? `<p class="small" style="margin:10px 0">${st.done} of 7 days. ${st.done >= 5 ? "That's a habit forming. Keep it and add another, or swap to a new one." : "Want another week with this one, or try something different?"}</p><div class="row"><button class="btn small grow" id="hagain">Another week</button><a class="btn small primary grow" href="#/food">Pick the next one</a></div>`
        : `<button class="btn block ${st.today ? "" : "primary"}" id="hdone" style="margin-top:10px">${st.today ? I.check + " Done today" : "I did it today"}</button>`}</div>`;
  }
  function bindHabit() {
    if ($("#hdone")) $("#hdone").onclick = () => { const h = S.habit, t = todayISO(); h.days = (h.days || []).includes(t) ? h.days.filter(d => d !== t) : [...(h.days || []), t]; save(); if (h.days.includes(t)) toast("Nice. Small choices add up."); render(); };
    if ($("#hagain")) $("#hagain").onclick = () => { S.habit = { id: S.habit.id, start: todayISO(), days: [] }; save(); render(); };
  }
  // ---------- Simple recipes and the shopping list ----------
  // S.shop = { picks: { recipeId: servings }, have: [checked item keys], extra: [their own items] }
  const shop = () => Object.assign({ picks: {}, have: [], extra: [] }, S.shop || {});
  const RHUE = { breakfast: "gold", lunch: "teal", dinner: "orange", snack: "pink" };
  const fracTxt = q => { const w = Math.floor(q + 1e-6), f = q - w, F = [[0, ""], [.125, "1/8"], [.25, "1/4"], [.333, "1/3"], [.375, "3/8"], [.5, "1/2"], [.625, "5/8"], [.667, "2/3"], [.75, "3/4"], [.875, "7/8"], [1, ""]].reduce((a, b) => Math.abs(b[0] - f) < Math.abs(a[0] - f) ? b : a); return F[0] === 1 ? String(w + 1) : [w || "", F[1]].filter(Boolean).join(" ") || "0"; };
  function ingTxt([q, unit, name]) {
    const many = q > 1, u = unit.replace(/^(can|jar|cup|head|pint|clove|stalk)s?\b/, (m, a) => a + (many ? "s" : ""));
    const n = unit ? name : many ? (/s$/.test(name) ? name : name + "s") : name.replace(/oes$/, "o").replace(/ches$/, "ch").replace(/s$/, "");
    return [fracTxt(q), u, n].filter(Boolean).join(" ");
  }
  function shopItems() {
    const m = new Map(), s = shop();
    Object.entries(s.picks).forEach(([id, sv]) => { const r = RECIPES.find(x => x.id === id); if (r) r.ing.forEach(([q, u, n, a]) => { if (!a) return;
      const base = u.replace(/^(can|jar|cup|head|pint|clove|stalk)s?\b/, "$1"), k = n + "|" + base, e = m.get(k) || { k, q: 0, u, n, a }; e.q += q * sv / 4; m.set(k, e); }); });
    // Nobody buys half a can or a third of a pepper, so whole things round up.
    return [...m.values()].map(e => Object.assign(e, { t: ingTxt([!e.u || /^(can|jar|head|pint)/.test(e.u) ? Math.ceil(e.q - 1e-6) : e.q, e.u, e.n]) }));
  }
  routes.recipes = () => {
    const F = [["all", "All"], ["breakfast", "Breakfast"], ["lunch", "Lunch"], ["dinner", "Dinner"], ["snack", "Snacks"], ["quick", "Under 30 min"], ["nocook", "No cooking"], ["meatless", "Meatless"]];
    let f = sessionStorage.getItem("recf") || "all"; const n = Object.keys(shop().picks).length + shop().extra.length;
    app.innerHTML = `${header("Simple recipes", "Real food, short lists", { back: "#/food" })}
      <button class="btn primary block" id="shopgo" style="margin-bottom:12px">${I.check} Shopping list${n ? ` (${n})` : ""}</button>
      <div class="lfilt" id="rf">${F.map(([k, l]) => `<button data-f="${k}" class="${k === f ? "on" : ""}" aria-pressed="${k === f}">${l}</button>`).join("")}</div>
      <div class="reclist" id="rl"></div>
      <p class="tiny muted">Watching your sugar, salt, or fluids, or on a plan from your doctor? Follow that first. Always check labels if you have a food allergy.</p>`;
    const draw = () => { const on = shop().picks;
      $("#rl").innerHTML = RECIPES.filter(r => f === "all" || r.meal === f || r.tags.includes(f)).map(r => `<button class="reccard" data-rec="${r.id}" style="--hue:var(--h-${RHUE[r.meal]})"><span class="recic">${I.fork}</span><span class="grow"><b>${esc(r.name)}</b><span class="tiny muted">${esc(r.time)}</span></span>${on[r.id] ? `<span class="pill green">On list</span>` : `<span class="chev" aria-hidden="true"></span>`}</button>`).join("");
      $$("[data-rec]").forEach(b => b.onclick = () => recipeModal(b.dataset.rec)); };
    $$("#rf [data-f]").forEach(b => b.onclick = () => { f = b.dataset.f; sessionStorage.setItem("recf", f); $$("#rf [data-f]").forEach(x => { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", x === b); }); draw(); });
    $("#shopgo").onclick = shopModal; draw();
  };
  function recipeModal(id) {
    const r = RECIPES.find(x => x.id === id); let sv = shop().picks[id] || 4;
    modal(`<h2>${esc(r.name)}</h2><p class="small muted" style="margin-top:-4px">${esc(r.time)}</p><p class="small">${esc(r.why)}</p>
      <p class="lbl">Servings</p><div class="seg" id="rsv">${[2, 4, 8].map(n => `<button data-n="${n}">${n}</button>`).join("")}</div>
      <p class="lbl">What you need</p><ul class="small reing" id="ring"></ul>
      ${r.has ? `<p class="tiny muted">${esc(r.has)}.</p>` : ""}
      <p class="lbl">How to make it</p><ol class="small resteps">${r.steps.map(s => `<li>${esc(s)}</li>`).join("")}</ol>
      <div class="banner info small">${esc(r.tip)}</div>
      <button class="btn primary block" id="radd" style="margin-top:12px"></button>`, (bg, close) => {
      const draw = () => { const on = shop().picks[id]; $("#ring", bg).innerHTML = r.ing.map(([q, u, n]) => `<li>${esc(ingTxt([q * sv / 4, u, n]))}</li>`).join("") + "<li>Salt and pepper</li>";
        $$("#rsv [data-n]", bg).forEach(b => { const y = Number(b.dataset.n) === sv; b.classList.toggle("on", y); b.setAttribute("aria-pressed", y); }); $("#radd", bg).textContent = on ? "Take it off my shopping list" : "Add to my shopping list"; };
      $$("#rsv [data-n]", bg).forEach(b => b.onclick = () => { sv = Number(b.dataset.n); const s = shop(); if (s.picks[id]) { S.shop = Object.assign(s, { picks: Object.assign({}, s.picks, { [id]: sv }) }); save(); } draw(); });
      $("#radd", bg).onclick = () => { const s = shop(), picks = Object.assign({}, s.picks), had = picks[id]; if (had) delete picks[id]; else picks[id] = sv; const x = Object.assign(s, { picks });
        // Something they'd already checked off may be needed again for a new recipe.
        if (!had) x.have = x.have.filter(k => !r.ing.some(i => k.startsWith(i[2] + "|"))); S.shop = x; save(); close(); toast(had ? "Taken off your list." : "Added to your shopping list."); render(); };
      draw();
    });
  }
  function shopModal() {
    modal(`<h2>Shopping list</h2><div id="shopb"></div>`, bg => {
      const box = $("#shopb", bg), put = o => { S.shop = Object.assign(shop(), o); save(); draw(); };
      const draw = () => {
        const s = shop(), items = shopItems(), names = Object.keys(s.picks).map(id => RECIPES.find(r => r.id === id)).filter(Boolean), any = items.length || s.extra.length;
        const row = (k, t, own) => `<li class="row between" style="gap:8px"><label class="check grow" style="margin:0"><input type="checkbox" data-hv="${esc(k)}" ${s.have.includes(k) ? "checked" : ""}><span class="shopt">${esc(t)}</span></label>${own ? `<button class="iconbtn" data-xd="${esc(k)}" aria-label="Remove ${esc(t)}">${I.close}</button>` : ""}</li>`;
        box.innerHTML = `${names.length ? `<p class="small muted">For ${esc(andList(names.map(r => r.name)))}.</p>` : any ? "" : `<p class="small muted">Nothing here yet. Open a recipe and add it, or type in your own items.</p>`}
          ${AISLES.map(([a, l]) => { const x = items.filter(i => i.a === a); return x.length ? `<p class="lbl">${l}</p><ul class="list">${x.map(i => row(i.k, i.t)).join("")}</ul>` : ""; }).join("")}
          ${s.extra.length ? `<p class="lbl">My items</p><ul class="list">${s.extra.map(e => row("x" + e.id, e.t, true)).join("")}</ul>` : ""}
          <form class="row" id="xf" style="gap:8px;margin-top:12px"><input type="text" id="xt" maxlength="60" placeholder="Add something else" aria-label="Add something else" class="grow"><button class="btn">Add</button></form>
          ${any ? `<div class="row" style="gap:8px;margin-top:12px"><button class="btn grow" id="shsend">${I.share} Send it</button><button class="btn ghost grow" id="shclr">Clear list</button></div>` : ""}`;
        $$("[data-hv]", box).forEach(c => c.onchange = () => { const h = shop().have, k = c.dataset.hv; S.shop = Object.assign(shop(), { have: c.checked ? [...h, k] : h.filter(x => x !== k) }); save(); });
        $$("[data-xd]", box).forEach(b => b.onclick = () => put({ extra: s.extra.filter(e => "x" + e.id !== b.dataset.xd), have: s.have.filter(k => k !== b.dataset.xd) }));
        $("#xf", box).onsubmit = e => { e.preventDefault(); const t = $("#xt", box).value.trim(); if (!t) return; put({ extra: [...shop().extra, { id: uid(), t }].slice(-60) }); $("#xt", box).focus(); };
        if ($("#shsend", box)) $("#shsend", box).onclick = () => { const h = shop().have, left = [...items.filter(i => !h.includes(i.k)).map(i => i.t), ...shop().extra.filter(e => !h.includes("x" + e.id)).map(e => e.t)]; if (!left.length) return toast("Everything's checked off."); shareText("Shopping list\n" + left.join("\n"), "Shopping list"); };
        if ($("#shclr", box)) $("#shclr", box).onclick = () => { if (confirm("Clear the whole list?")) put({ picks: {}, have: [], extra: [] }); };
      };
      bg.addEventListener("click", e => { if ((e.target === bg || e.target.closest("[data-close]")) && location.hash.startsWith("#/recipes")) setTimeout(render, 0); });
      draw();
    });
  }
  routes.guide = () => {
    app.innerHTML = `${header("Your first two weeks", "What to expect when you're starting out", { back: "#/library" })}
      ${GUIDE.map(([t, b], i) => `<div class="card"><div class="vlabel">Note ${i + 1}</div><h3>${esc(t)}</h3><p class="small" style="margin:0">${esc(b)}</p></div>`).join("")}`;
  };
  routes.food = () => {
    const cur = S.habit && S.habit.id, done = new Set(S.habitsDone || []);
    app.innerHTML = `${header("Food and health", "One small change at a time", { back: "#/foodlog" })}
      <div class="card tight"><b class="small">Food on your mind?</b><div class="row wrap" style="gap:8px;margin-top:8px"><button class="btn small primary grow" id="urge2">I'm about to give in</button><button class="btn small ghost grow" id="rough2">I already did</button></div></div>
      <div class="card tight row between" style="gap:10px"><span class="small">${inHolidaySeason() ? "Parties, potlucks, and eating out" : "Eating out, travel, and the holidays"}</span><a class="btn small ghost" href="#/holiday">See the tips</a></div>
      <a class="card tight row between" href="#/recipes" style="text-decoration:none;color:inherit;gap:10px"><span class="small">Simple recipes with a shopping list</span><span class="btn small ghost">Open</span></a>
      <div class="card foodlogcard"><div class="row between"><h3 style="margin:0">${I.fork} Food log</h3><span class="pill">Optional</span></div>
        ${mealsList().some(e => e.date === todayISO()) ? foodSummary(todayISO()) : `<p class="small muted" style="margin:6px 0 0">Track calories, protein, carbs, and more if it helps you. Type it in, scan a barcode, or snap a photo.</p>`}
        <div class="row" style="margin-top:12px;gap:8px"><a class="btn primary grow" href="#/foodlog">Open food log</a><button class="btn grow" id="fmenu">${I.book} Menu help</button></div></div>
      ${fold("habits", "Pick this week's habit", cur && HB[cur] ? `This week: ${esc(HB[cur].t || HB[cur][1])}` : "One small change at a time", `<p class="small muted" style="margin:0 0 6px">Counting is optional. Big diet overhauls rarely last. Pick one habit, practice it for a week, then keep it and add another.</p>
        ${HABITS.map(([id, t, how, why]) => `<details class="wrow"${id === cur ? " open" : ""}><summary><b>${esc(t)}</b>${id === cur ? `<span class="pill green">This week</span>` : done.has(id) ? `<span class="pill green tiny">Done before</span>` : ""}</summary><p class="small">${esc(how)} <span class="muted">${esc(why)}</span></p>${id === cur ? "" : `<button class="btn small block" data-hpick="${id}" style="margin-bottom:12px">Pick this one</button>`}</details>`).join("")}`, "card")}
      ${fold("fhealth", "Health notes", "Weight loss medication, diabetes, surgery, and emotions", `
        <details class="tips"><summary>On a GLP-1 or other weight loss medication?</summary><div class="in small">
          <p>Medications like semaglutide and tirzepatide can help a lot, and your workouts matter even more while you're on one. When weight comes off fast, some of it can be muscle. Strength training is one of the best ways to hold onto it.</p>
          <ul><li>Keep up your strength workouts, even short ones.</li><li>With a smaller appetite, eat your protein first.</li><li>Sip water through the day. It's easy to forget when you're not hungry.</li><li>If you feel dizzy, weak, or sick during a workout, stop and rest, and tell your doctor.</li><li>Ask your doctor or a dietitian how much protein is right for you.</li></ul></div></details>
        <details class="tips"><summary>Taking medicine for diabetes or blood pressure?</summary><div class="in small"><p>Eating differently and moving more can change how those medicines work, sometimes quickly. That's often a good sign, but it can mean your doses need adjusting. Talk to your doctor before big changes to your eating, and keep them in the loop as things improve. Keep a snack handy during workouts if you're prone to low blood sugar.</p></div></details>
        <details class="tips"><summary>Had weight loss surgery?</summary><div class="in small"><p>Follow your surgical team's eating plan first. The habits here can fit alongside it, but your team's guidance comes first, especially in the first year.</p></div></details>
        <details class="tips"><summary>Struggling with food and emotions?</summary><div class="in small"><p>A lot of us eat to cope with stress, grief, or loneliness. That's not a character flaw. Talk to someone you trust, ask for prayer in the forum, and if it feels bigger than you, a counselor can help. There's no shame in it.</p></div></details>
        <p class="tiny muted" style="margin:10px 0 0">This is general information, not medical advice. Your doctor knows your situation best.</p>`, "card")}`;
    $("#rough2").onclick = roughDay; $("#urge2").onclick = urgeHelp;
    $("#fmenu").onclick = () => photoHelp("menu");
    $$("[data-hpick]").forEach(b => b.onclick = () => { if (S.habit && S.habit.id) S.habitsDone = [...new Set([...(S.habitsDone || []), S.habit.id])]; S.habit = { id: b.dataset.hpick, start: todayISO(), days: [] }; save(); toast("Got it. One week, one habit."); go("#/today"); });
  };

  // ---------- Food log ----------
  // Optional. Calories and every macro show by default, and each person can hide the ones they don't care about.
  // Entries live in S.meals (one per food eaten, nutrition per serving times servings). S.foods remembers foods for one tap logging.
  const MACS = [["cal", "Calories", ""], ["p", "Protein", "g"], ["c", "Carbs", "g"], ["net", "Net carbs", "g"], ["f", "Fat", "g"], ["fib", "Fiber", "g"], ["sug", "Sugar", "g"], ["na", "Sodium", "mg"]];
  const MAC = Object.fromEntries(MACS.map(m => [m[0], m]));
  const DIETS = {
    balanced: ["Balanced", ["cal", "p", "c", "f"]], protein: ["High protein", ["p", "cal"]], lowcal: ["Lower calorie", ["cal", "p"]],
    keto: ["Keto", ["net", "f", "p", "cal"]], lowcarb: ["Lower carb", ["net", "p", "cal"]], diabetes: ["Diabetes friendly", ["c", "fib", "sug", "cal"]],
    glp1: ["On a GLP-1", ["p", "cal"]], heart: ["Heart healthy", ["na", "cal", "f"]]
  };
  const MEALS = [["breakfast", "Breakfast"], ["lunch", "Lunch"], ["dinner", "Dinner"], ["snack", "Snacks"]];
  const dietKey = () => DIETS[S.settings.diet] ? S.settings.diet : "balanced";
  const macShown = k => !(S.settings.hideMac || []).includes(k);
  const macVal = (n, k) => k === "net" ? Math.max(0, (n.c || 0) - (n.fib || 0)) : (n[k] || 0);
  const macTxt = (k, v) => (k === "cal" || k === "na" ? Math.round(v) : Math.round(v * 10) / 10).toLocaleString() + (MAC[k][2] ? " " + MAC[k][2] : "");
  const macLine = (n, mult = 1) => MACS.filter(m => macShown(m[0])).map(m => `${m[0] === "cal" ? "" : m[1] + " "}${macTxt(m[0], macVal(n, m[0]) * mult)}${m[0] === "cal" ? " cal" : ""}`).join(", ");
  const mealsList = () => S.meals || [];
  const guessMeal = () => { const h = new Date().getHours() + new Date().getMinutes() / 60; return h < 10.5 ? "breakfast" : h < 15.5 ? "lunch" : h < 21 ? "dinner" : "snack"; };
  const foodKey = f => f.upc ? "u" + f.upc : "n" + String(f.name || "").trim().toLowerCase().replace(/\s+/g, " ").slice(0, 60);
  const cleanN = n => Object.fromEntries(["cal", "p", "c", "f", "fib", "sug", "na"].map(k => [k, Math.max(0, Number((n || {})[k]) || 0)]));
  function dayTotals(date) {
    const t = Object.fromEntries(MACS.map(m => [m[0], 0]));
    mealsList().filter(e => e.date === date).forEach(e => MACS.forEach(m => { t[m[0]] += macVal(e.n, m[0]) * (e.srv || 1); }));
    return t;
  }
  function rememberFood(f) {
    const foods = Object.assign({}, S.foods || {}), k = foodKey(f), had = foods[k] || {};
    foods[k] = { name: f.name, unit: f.unit || "1 serving", n: cleanN(f.n), upc: f.upc || had.upc || undefined, uses: (had.uses || 0) + 1, at: Date.now(), fav: had.fav || 0, ...keepG(f) };
    const keys = Object.keys(foods);
    if (keys.length > 400) keys.sort((a, b) => (foods[a].fav - foods[b].fav) || (foods[a].at - foods[b].at)).slice(0, keys.length - 400).forEach(x => delete foods[x]);
    S.foods = foods;
  }
  // Grams in one unit and nutrition per 100 g ride along when we know them, so the amount can be changed later.
  const keepG = it => Object.assign({}, it.upc ? { upc: it.upc } : {}, it.g > 0 && it.per100 ? { g: Math.round(it.g * 100) / 100, per100: cleanN(it.per100) } : {});
  function logFoods(items, date, meal, src) {
    S.meals = mealsList().concat(items.map(it => ({ id: uid(), date, meal: it.meal || meal, name: it.name, unit: it.unit || "1 serving", srv: it.servings || 1, n: cleanN(it.n), src, ...keepG(it) })));
    // Keep about a year and a half of history so syncing stays light.
    const cut = isoOf(new Date(Date.now() - 550 * 864e5));
    if (S.meals.length > 3000 || S.meals.some(e => e.date < cut)) S.meals = S.meals.filter(e => e.date >= cut).slice(-3000);
    items.forEach(rememberFood);
    save();
  }

  // ---------- Amounts ----------
  const FRACS = [[0.25, "1/4"], [1 / 3, "1/3"], [0.5, "1/2"], [2 / 3, "2/3"], [0.75, "3/4"]];
  function fmtAmt(v) {
    v = Number(v) || 0; const w = Math.floor(v + 0.02), r = v - w;
    if (Math.abs(r) < 0.02) return String(w);
    const f = FRACS.find(([x]) => Math.abs(x - r) < 0.02);
    return f ? (w ? w + " " : "") + f[1] : String(Math.round(v * 100) / 100);
  }
  const gramsTail = /\s*\(\d+(\.\d+)?\s*g\)\s*$/, isGramUnit = u => /^\d+(\.\d+)?\s*g$/.test(String(u || "").trim());
  // "1 cup, thawed" eaten half a time reads "1/2 cup, thawed (128 g)".
  function amtText(e) {
    const srv = e.srv || e.servings || 1; let u = String(e.unit || "1 serving"), g = e.g;
    const tail = u.match(gramsTail); if (tail) { g = g || parseFloat(tail[0].replace(/[^\d.]/g, "")); u = u.replace(gramsTail, ""); }
    const grams = g && !isGramUnit(u) ? ` (${Math.round(g * srv)} g)` : "";
    if (Math.abs(srv - 1) < 0.001) return u + grams;
    const m = u.match(/^1\s+(.+)$/);
    return (m ? `${fmtAmt(srv)} ${m[1]}` : `${fmtAmt(srv)} x ${u}`) + grams;
  }
  const dayAdd = (iso, n) => { const d = new Date(iso + "T12:00:00"); d.setDate(d.getDate() + n); return isoOf(d); };
  const foodDay = d => d === todayISO() ? "Today" : d === dayAdd(todayISO(), -1) ? "Yesterday" : new Date(d + "T12:00:00").toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" });
  const asItem = e => ({ name: e.name, unit: e.unit, servings: e.srv || e.servings || 1, n: e.n, upc: e.upc, g: e.g, per100: e.per100, meal: e.meal });
  const mealSets = () => S.mealsets || [];
  const setCal = m => m.items.reduce((s, x) => s + (x.n.cal || 0) * (x.servings || 1), 0);
  const mealPick = (id, cur) => `<div class="seg mseg" id="${id}" role="radiogroup" aria-label="Meal">${MEALS.map(([k, l]) => `<button type="button" role="radio" aria-checked="${k === cur}" data-mv="${k}" class="${k === cur ? "on" : ""}">${l}</button>`).join("")}</div>`;
  const bindMeal = (bg, id) => $$(`#${id} [data-mv]`, bg).forEach(b => b.onclick = () => $$(`#${id} [data-mv]`, bg).forEach(x => { x.classList.toggle("on", x === b); x.setAttribute("aria-checked", x === b); }));
  const mealOf = (bg, id) => { const b = $(`#${id} .on`, bg); return b ? b.dataset.mv : "snack"; };

  // ---------- Daily summary: a ring for the main number, bars for the rest ----------
  const LIMIT = ["cal", "net", "c", "sug", "na", "f"];
  function ringSvg(pct, over) {
    const r = 50, c = 2 * Math.PI * r, d = Math.max(0, Math.min(1, pct)) * c;
    return `<svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="${r}" fill="none" stroke-width="11" class="rtrack"/>${pct > 0 ? `<circle cx="60" cy="60" r="${r}" fill="none" stroke-width="11" stroke-linecap="round" class="rfill${over ? " over" : ""}" stroke-dasharray="${d.toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 60 60)"/>` : ""}</svg>`;
  }
  function foodSummary(date, big) {
    const t = dayTotals(date), g = S.settings.macGoal || {}, head = DIETS[dietKey()][1].filter(macShown), rest = MACS.map(m => m[0]).filter(k => macShown(k) && !head.includes(k));
    if (!head.length && !rest.length) return `<p class="small muted">All the numbers are hidden. Turn some back on in Numbers and goals.</p>`;
    const main = head.length ? head.slice() : [rest.shift()], k0 = main[0], goal0 = Number(g[k0]) || 0, v0 = t[k0], lim = LIMIT.includes(k0);
    const whole = v => Math.round(v).toLocaleString(), unitW = k0 === "cal" ? "cal" : (MAC[k0][2] ? MAC[k0][2] + " " : "") + MAC[k0][1].toLowerCase();
    let bigN = whole(v0), word = unitW + " so far", over = false;
    if (goal0) {
      const left = goal0 - v0;
      if (lim) { over = left < 0; bigN = whole(Math.abs(left)); word = unitW + (over ? " over" : " left"); }
      else if (left > 0) { bigN = whole(left); word = unitW + " to go"; } else word = unitW + ", goal met";
    }
    const side = main.slice(1, 4).map(k => { const goal = Number(g[k]) || 0, pct = goal ? Math.min(100, Math.round(t[k] / goal * 100)) : 0, ov = goal && t[k] > goal && LIMIT.includes(k);
      return `<div class="hm${ov ? " over" : ""}"><div class="row between"><span>${esc(MAC[k][1])}</span><b>${macTxt(k, t[k])}</b></div>${goal ? `<i class="bar"><i style="width:${pct}%"></i></i><small>${ov ? macTxt(k, t[k] - goal) + " over" : "of " + macTxt(k, goal)}</small>` : ""}</div>`; }).join("");
    const noGoals = !Object.values(g).some(Number);
    return `<div class="fhero${big ? "" : " compact"}"><div class="fring">${ringSvg(goal0 ? v0 / goal0 : 0, over)}<div class="fringc"><b>${bigN}</b><span>${esc(word)}</span></div></div>
      <div class="fside">${goal0 ? `<div class="tiny muted fring-of">${macTxt(k0, v0)} of ${macTxt(k0, goal0)} ${k0 === "cal" ? "calories" : MAC[k0][1].toLowerCase()}</div>` : ""}${side}${big && noGoals ? `<button class="linkbtn tiny" data-goalhelp style="margin:6px 0 0;text-align:left">Set a daily goal to see what's left. Help me pick</button>` : ""}</div></div>
      ${big && rest.length ? `<div class="mrest">${rest.map(k => `<span>${esc(MAC[k][1])} <b>${macTxt(k, t[k])}</b></span>`).join("")}</div>` : ""}`;
  }
  document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("[data-goalhelp]"); if (b) { e.preventDefault(); e.stopPropagation(); foodSettings(true); } }, true);
  function foodTodayCard() {
    const t = todayISO(); if (!mealsList().some(e => e.date === t)) return "";
    return `<a class="card tight foodtoday" href="#/foodlog" style="display:block;text-decoration:none;color:inherit"><div class="row between"><div class="vlabel">Food today</div><span class="tiny muted">${DIETS[dietKey()][0]}</span></div>${foodSummary(t)}</a>`;
  }

  // Seven days to tap between, with a dot on days that have food logged.
  function dayStrip(date, base) {
    const today = todayISO(); let end = dayAdd(date, 3); if (end > today) end = today;
    const has = new Set(mealsList().map(e => e.date)), days = [6, 5, 4, 3, 2, 1, 0].map(i => dayAdd(end, -i)), later = dayAdd(date, 7);
    return `<div class="dstrip"><a class="iconbtn" href="${base}${dayAdd(date, -7)}" aria-label="A week earlier">${I.back}</a><div class="dsdays">${days.map(d => { const dt = new Date(d + "T12:00:00");
      return `<a href="${base}${d}" class="${d === date ? "on" : ""}${has.has(d) ? " has" : ""}"${d === date ? ' aria-current="date"' : ""} aria-label="${esc(foodDay(d))}${has.has(d) ? ", food logged" : ""}"><span>${dt.toLocaleDateString(undefined, { weekday: "narrow" })}</span><b>${dt.getDate()}</b><i></i></a>`; }).join("")}</div>${date < today ? `<a class="iconbtn flip" href="${base}${later > today ? today : later}" aria-label="A week later">${I.back}</a>` : `<span class="iconbtn flip dis" aria-hidden="true">${I.back}</span>`}</div>`;
  }
  const foodSeg = (date, on) => `<div class="seg fseg"><a class="${on === "day" ? "on" : ""}" href="#/foodlog/${date}">Day</a><a class="${on === "week" ? "on" : ""}" href="#/foodweek/${date}">Week</a></div>`;

  routes.foodlog = arg => {
    const today = todayISO(), date = /^\d{4}-\d{2}-\d{2}$/.test(arg || "") && arg <= today ? arg : today, isToday = date === today;
    const all = mealsList(), day = all.filter(e => e.date === date), prev = all.filter(e => e.date === dayAdd(date, -1));
    const side = e => { const k = DIETS[dietKey()][1].find(x => x !== "cal" && macShown(x)); return k ? `${macTxt(k, macVal(e.n, k) * (e.srv || 1))} ${MAC[k][1].toLowerCase()}` : ""; };
    const row = e => `<li><button class="fentry" data-fe="${e.id}"><span class="grow"><b class="small">${esc(e.name)}</b><span class="tiny muted">${esc(amtText(e))}</span></span><span class="fnum">${macShown("cal") ? `<b>${Math.round((e.n.cal || 0) * (e.srv || 1)).toLocaleString()}</b>` : ""}<small>${esc(side(e))}</small></span><span class="chev" aria-hidden="true"></span></button></li>`;
    const card = ([k, label]) => { const list = day.filter(e => e.meal === k), y = prev.filter(e => e.meal === k), cal = list.reduce((s, e) => s + (e.n.cal || 0) * (e.srv || 1), 0);
      return `<section class="card fmeal" aria-label="${label}"><div class="fmhead"><div><h3>${label}</h3>${list.length && macShown("cal") ? `<span class="tiny muted">${Math.round(cal).toLocaleString()} cal</span>` : ""}</div><button class="fmadd" data-fmeal="${k}" aria-label="Add to ${label.toLowerCase()}">${I.plus}</button></div>
        ${list.length ? `<ul class="list">${list.map(row).join("")}</ul><div class="fmfoot"><button class="linkbtn small" data-fsave="${k}">${I.star} Save as a meal</button></div>`
          : y.length ? `<button class="fsame" data-fsame="${k}">${I.copy}<span class="grow"><b class="small">Same as ${isToday ? "yesterday" : "the day before"}</b><span class="tiny muted">${esc(y.map(e => e.name).join(", "))}</span></span></button>`
          : `<p class="tiny muted fmempty">Nothing here yet.</p>`}</section>`; };
    app.innerHTML = `${header("Food log", isToday ? "Today" : foodDay(date))}
      ${foodSeg(date, "day")}${dayStrip(date, "#/foodlog/")}
      <button class="fsbar" id="fa-add">${I.search}<span>Search for a food</span></button>
      <div class="fquick">
        <button class="fq" id="fa-scan" style="--hue:var(--h-blue)">${I.scan}<span>Scan</span></button>
        <button class="fq" id="fa-plate" style="--hue:var(--h-purple)">${I.camera}<span>Plate photo</span></button>
        <button class="fq" id="fa-menu" style="--hue:var(--h-orange)">${I.book}<span>Menu help</span></button>
        <button class="fq" id="fa-copy" style="--hue:var(--h-teal)">${I.copy}<span>Copy a day</span></button>
      </div>
      <div class="card fherocard"><div class="row between fhtop"><button class="fdiet" id="fset" aria-label="Numbers and goals: ${esc(DIETS[dietKey()][0])}">${esc(DIETS[dietKey()][0])} ${I.gear}</button>${isToday ? "" : `<a class="linkbtn small" href="#/foodlog">Back to today</a>`}</div>${foodSummary(date, true)}${(() => { const b = dayBurn(date); return restingPerDay() && b.total >= 1 ? `<div class="fburn small"><span>${I.flame}</span><span>You burned about <b>${calTxt(b.total)}</b> active calories ${isToday ? "today" : "that day"} from ${andList([b.work ? "workouts" : "", b.act ? "activity" : "", b.steps ? "steps" : ""].filter(Boolean))}.</span></div>` : ""; })()}</div>
      ${MEALS.map(card).join("")}
      <a class="card tight row between" href="#/food" style="text-decoration:none;color:inherit;gap:10px"><div><b class="small">Food habits and tips</b><div class="tiny muted">One small change a week, eating out, a rough day reset, and health notes</div></div><span class="btn small ghost">Open</span></a>
      <p class="tiny muted">Nutrition comes from USDA FoodData Central and Open Food Facts. Photo estimates are rough. With allergies, always check with your server or the package.</p>`;
    const meal = isToday ? guessMeal() : "dinner";
    $("#fset").onclick = () => foodSettings();
    $("#fa-add").onclick = () => addFood(date, meal);
    $("#fa-scan").onclick = () => scanFlow(date, meal);
    $("#fa-plate").onclick = () => photoHelp("plate", date);
    $("#fa-menu").onclick = () => photoHelp("menu", date);
    $("#fa-copy").onclick = () => copyDay(date);
    $$("[data-fmeal]").forEach(b => b.onclick = () => addFood(date, b.dataset.fmeal));
    $$("[data-fe]").forEach(b => b.onclick = () => editEntry(b.dataset.fe));
    $$("[data-fsame]").forEach(b => b.onclick = () => confirmFoods(prev.filter(e => e.meal === b.dataset.fsame).map(asItem), date, b.dataset.fsame, "copy"));
    $$("[data-fsave]").forEach(b => b.onclick = () => saveMealSet(day.filter(e => e.meal === b.dataset.fsave), MEALS.find(m => m[0] === b.dataset.fsave)[1]));
  };

  // ---------- The week at a glance ----------
  function weekChart(days, tots, k, goal) {
    const W = 320, H = 156, top = 14, base = 124, vals = days.map(d => tots[d] ? tots[d][k] : 0);
    const max = Math.max(goal * 1.15, ...vals.map(v => v * 1.08), 1), y = v => base - (base - top) * v / max, col = W / 7, bw = 26;
    const word = k === "cal" ? "calories" : MAC[k][1].toLowerCase();
    const bars = days.map((d, i) => { const v = vals[i], x = i * col + (col - bw) / 2, yy = y(v), r = Math.min(4, (base - yy) / 2), dt = new Date(d + "T12:00:00");
      const lab = `${foodDay(d)}: ${tots[d] ? macTxt(k, v) + " " + word : "nothing logged"}`;
      return `<a href="#/foodlog/${d}" class="wbar" aria-label="${esc(lab)}" data-tip="${esc(lab)}"><rect x="${i * col}" y="0" width="${col}" height="${H}" fill="transparent"/>
        ${tots[d] && v > 0 ? `<path class="wb" d="M${x},${base} V${yy + r} Q${x},${yy} ${x + r},${yy} H${x + bw - r} Q${x + bw},${yy} ${x + bw},${yy + r} V${base} Z"/>` : `<rect class="wnone" x="${x + bw / 2 - 5}" y="${base - 3}" width="10" height="3" rx="1.5"/>`}
        <text x="${i * col + col / 2}" y="${base + 16}" text-anchor="middle" class="wlab">${dt.toLocaleDateString(undefined, { weekday: "short" })}</text><text x="${i * col + col / 2}" y="${base + 29}" text-anchor="middle" class="wlab dim">${dt.getDate()}</text></a>`; }).join("");
    const gl = goal ? `<line x1="0" x2="${W}" y1="${y(goal)}" y2="${y(goal)}" class="wgoal"/><text x="${W}" y="${y(goal) - 4}" text-anchor="end" class="wlab">Goal ${macTxt(k, goal)}</text>` : "";
    return `<div class="wchart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(MAC[k][1])} each day this week"><line x1="0" x2="${W}" y1="${base}" y2="${base}" class="wbase"/>${gl}${bars}</svg><div class="wtip" hidden></div></div>`;
  }
  routes.foodweek = arg => {
    const today = todayISO(), end = /^\d{4}-\d{2}-\d{2}$/.test(arg || "") && arg <= today ? arg : today;
    const days = [6, 5, 4, 3, 2, 1, 0].map(i => dayAdd(end, -i)), all = mealsList(), logged = days.filter(d => all.some(e => e.date === d));
    const tots = Object.fromEntries(logged.map(d => [d, dayTotals(d)])), g = S.settings.macGoal || {};
    const head = DIETS[dietKey()][1].filter(macShown), keys = (head.length ? head : MACS.map(m => m[0]).filter(macShown)).slice(0, 2);
    const avg = k => logged.reduce((s, d) => s + tots[d][k], 0) / (logged.length || 1);
    const md = d => new Date(d + "T12:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric" }), later = dayAdd(end, 7);
    const hits = k => { const goal = Number(g[k]) || 0; return goal ? logged.filter(d => k === "cal" ? tots[d].cal <= goal && tots[d].cal >= Math.min(goal, calFloor()) * 0.6 : LIMIT.includes(k) ? tots[d][k] <= goal : tots[d][k] >= goal).length : null; };
    // Under about 800 calories usually means a meal didn't get logged. If it keeps happening, say something kind.
    const lowDays = logged.filter(d => d < today && tots[d].cal > 0 && tots[d].cal < 800).length;
    const counts = {}; all.filter(e => days.includes(e.date)).forEach(e => { const n = e.name.trim(); counts[n] = (counts[n] || 0) + 1; });
    const top = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 5);
    app.innerHTML = `${header("Food log", end === today ? "This week" : md(days[0]) + " to " + md(end))}
      ${foodSeg(end, "week")}
      <div class="wknav"><a class="iconbtn" href="#/foodweek/${dayAdd(end, -7)}" aria-label="Week before">${I.back}</a><b>${end === today ? "Last 7 days" : md(days[0]) + " to " + md(end)}</b>${end < today ? `<a class="iconbtn flip" href="#/foodweek/${later > today ? today : later}" aria-label="Week after">${I.back}</a>` : `<span class="iconbtn flip dis" aria-hidden="true">${I.back}</span>`}</div>
      ${!logged.length ? `<div class="card empty"><p class="small">Nothing was logged these 7 days.</p><a class="btn primary" href="#/foodlog">Log today's food</a></div>` : `
      <div class="wtiles">
        <div class="wtile"><span>Days logged</span><b>${logged.length}<small> of 7</small></b></div>
        ${keys.map(k => { const h = hits(k); return `<div class="wtile"><span>Avg ${esc(k === "cal" ? "calories" : MAC[k][1].toLowerCase())}</span><b>${macTxt(k, avg(k))}</b>${h != null ? `<small>${LIMIT.includes(k) ? "At or under" : "Hit"} goal ${h} of ${logged.length} ${logged.length === 1 ? "day" : "days"}</small>` : `<small>per logged day</small>`}</div>`; }).join("")}
      </div>
      ${keys.map(k => `<div class="card"><h3 style="margin:0 0 4px">${esc(MAC[k][1])}</h3>${weekChart(days, tots, k, Number(g[k]) || 0)}</div>`).join("")}
      ${lowDays >= 3 ? `<div class="card"><h3>Did everything get logged?</h3><p class="small" style="margin:0">${lowDays} of these days came in under 800 calories. If a few meals didn't make it in here, no problem. If that's all you ate, your body needs more than that to heal, keep its muscle, and give you energy. Please talk with your doctor before eating that little.</p></div>` : ""}
      <div class="card"><h3 style="margin:0 0 6px">Day by day</h3><ul class="list wdays">${days.slice().reverse().map(d => `<li><a href="#/foodlog/${d}" class="fentry"><span class="grow"><b class="small">${esc(foodDay(d))}</b><span class="tiny muted">${tots[d] ? all.filter(e => e.date === d).length + " foods" : "Nothing logged"}</span></span>${tots[d] ? `<span class="fnum">${keys.map((k, i) => i ? `<small>${macTxt(k, tots[d][k])} ${k === "cal" ? "cal" : MAC[k][1].toLowerCase()}</small>` : `<b>${macTxt(k, tots[d][k])}${k === "cal" ? " cal" : ""}</b>`).join("")}</span>` : ""}<span class="chev" aria-hidden="true"></span></a></li>`).join("")}</ul></div>
      ${top.length ? `<div class="card"><h3 style="margin:0 0 6px">Most logged this week</h3><ul class="list">${top.map(([n, c]) => `<li class="row between"><span class="small">${esc(n)}</span><span class="tiny muted">${c} ${c === 1 ? "time" : "times"}</span></li>`).join("")}</ul></div>` : ""}
      <p class="tiny muted">Averages only count days with food logged. Tap any day to see it.</p>`}`;
    $$(".wchart").forEach(ch => { const tip = $(".wtip", ch);
      $$(".wbar", ch).forEach(a => { const show = () => { const r = a.getBoundingClientRect(), c = ch.getBoundingClientRect(); tip.textContent = a.dataset.tip; tip.hidden = false; tip.style.left = Math.max(0, Math.min(c.width - tip.offsetWidth, r.left - c.left + r.width / 2 - tip.offsetWidth / 2)) + "px"; };
        a.addEventListener("pointerenter", show); a.addEventListener("focus", show); a.addEventListener("pointerleave", () => tip.hidden = true); a.addEventListener("blur", () => tip.hidden = true); }); });
  };

  // ---------- Copy a day ----------
  function copyDay(date) {
    const by = {}; mealsList().forEach(e => { if (e.date !== date) (by[e.date] = by[e.date] || []).push(e); });
    const days = Object.keys(by).sort().reverse().slice(0, 14);
    if (!days.length) return toast("Once you've logged a day, you can copy it from here.");
    modal(`<h2>Copy a day</h2><p class="small muted">Pick a day to copy onto ${date === todayISO() ? "today" : esc(foodDay(date))}. You can uncheck anything you didn't have.</p>
      <ul class="list">${days.map(d => `<li><button class="fentry" data-cday="${d}"><span class="grow"><b class="small">${esc(foodDay(d))}</b><span class="tiny muted">${esc(by[d].slice(0, 3).map(e => e.name).join(", "))}${by[d].length > 3 ? ", and more" : ""}</span></span><span class="tiny muted">${by[d].length} ${by[d].length === 1 ? "food" : "foods"}</span><span class="chev" aria-hidden="true"></span></button></li>`).join("")}</ul>`, (bg, close) => {
      $$("[data-cday]", bg).forEach(b => b.onclick = () => { close(); copyPick(by[b.dataset.cday], date, b.dataset.cday); });
    });
  }
  function copyPick(list, date, from) {
    const fromW = from === dayAdd(todayISO(), -1) ? "yesterday" : foodDay(from);
    modal(`<h2>Copy from ${esc(fromW)}</h2>
      ${MEALS.map(([k, l]) => { const xs = list.filter(e => e.meal === k); return xs.length ? `<p class="lbl">${l}</p>${xs.map(e => `<label class="check"><input type="checkbox" data-cid="${e.id}" checked><span><b class="small">${esc(e.name)}</b><span class="tiny muted" style="display:block">${esc(amtText(e))}</span></span></label>`).join("")}` : ""; }).join("")}
      <button class="btn primary block" id="cpgo"></button>`, (bg, close) => {
      const sel = () => $$("[data-cid]", bg).filter(x => x.checked).map(x => list.find(e => e.id === x.dataset.cid));
      const upd = () => { const n = sel().length, b = $("#cpgo", bg); b.disabled = !n; b.innerHTML = n ? `${I.check} Copy ${n} ${n === 1 ? "food" : "foods"}` : "Check at least one"; };
      $$("[data-cid]", bg).forEach(x => x.onchange = upd); upd();
      $("#cpgo", bg).onclick = () => { const xs = sel(); if (!xs.length) return; logFoods(xs.map(asItem), date, "snack", "copy"); close(); buzz(25); toast(`Copied ${xs.length} ${xs.length === 1 ? "food" : "foods"}.`);
        if (location.hash.startsWith("#/foodlog")) render(); else go("#/foodlog/" + date); };
    });
  }

  // ---------- Saved meals ----------
  function saveMealSet(list, label) {
    if (!list.length) return;
    modal(`<h2>Save as a meal</h2><p class="small muted">Next time, log all of it in one tap from Add food.</p>
      <label class="field"><span>Name it</span><input type="text" id="msn" maxlength="40" value="${esc("My usual " + label.toLowerCase().replace(/s$/, ""))}"></label>
      ${list.map(e => `<label class="check"><input type="checkbox" data-mid="${e.id}" checked><span><b class="small">${esc(e.name)}</b><span class="tiny muted" style="display:block">${esc(amtText(e))}</span></span></label>`).join("")}
      <button class="btn primary block" id="msgo">${I.star} Save meal</button>`, (bg, close) => {
      $("#msgo", bg).onclick = () => {
        const name = $("#msn", bg).value.trim().slice(0, 40); if (!name) return toast("Give it a name first.");
        const xs = $$("[data-mid]", bg).filter(x => x.checked).map(x => list.find(e => e.id === x.dataset.mid)); if (!xs.length) return toast("Check at least one food.");
        S.mealsets = [{ id: uid(), name, items: xs.map(e => { const it = asItem(e); delete it.meal; return JSON.parse(JSON.stringify(it)); }), uses: 0, at: Date.now() }, ...mealSets().filter(m => m.name.toLowerCase() !== name.toLowerCase())].slice(0, 60);
        save(); close(); toast(`Saved. "${name}" is in Add food now.`);
      };
    });
  }
  function manageSets() {
    const sets = mealSets();
    modal(`<h2>Your saved meals</h2>${sets.length ? sets.map(m => `<div class="msrow" data-ms="${m.id}"><label class="field grow"><span>${m.items.length} ${m.items.length === 1 ? "food" : "foods"}${macShown("cal") ? ", " + Math.round(setCal(m)).toLocaleString() + " cal" : ""}</span><input type="text" maxlength="40" value="${esc(m.name)}" aria-label="Name"></label><button class="btn small danger" data-msdel="${m.id}">Delete</button></div>`).join("") : `<p class="small muted">No saved meals yet. Log a meal, then tap Save as a meal under it.</p>`}
      <button class="btn primary block" id="msdone">Done</button>`, (bg, close) => {
      const gone = new Set();
      $$("[data-msdel]", bg).forEach(b => b.onclick = () => { gone.add(b.dataset.msdel); b.closest(".msrow").remove(); });
      $("#msdone", bg).onclick = () => {
        S.mealsets = mealSets().filter(m => !gone.has(m.id)).map(m => { const inp = $(`[data-ms="${m.id}"] input`, bg), v = inp ? inp.value.trim().slice(0, 40) : ""; return v ? Object.assign({}, m, { name: v }) : m; });
        save(); close(); if (gone.size) toast(gone.size === 1 ? "Deleted." : `Deleted ${gone.size}.`);
      };
    });
  }

  // ---------- Change something you logged ----------
  function editEntry(id) {
    const e = mealsList().find(x => x.id === id); if (!e) return;
    const canG = e.g > 0 && e.per100, plain = canG ? String(e.unit).replace(gramsTail, "") : e.unit, gramsNow = canG && isGramUnit(plain);
    const ports = canG ? [...(gramsNow ? [] : [{ label: plain, g: e.g, key: "orig" }]), { label: "grams", g: 1, key: "g" }, ...(plain === "1 oz" ? [] : [{ label: "oz", g: 28.35, key: "oz" }])] : [];
    const per = g => Object.fromEntries(Object.entries(e.per100).map(([k, v]) => [k, Math.round(v * g / 100 * 1000) / 1000]));
    const startAmt = gramsNow ? Math.round(e.g * (e.srv || 1)) : (e.srv || 1);
    modal(`<h2>${esc(e.name)}</h2>
      <p class="lbl">How much</p>
      <div class="twocol"><label class="field"><span>Amount</span><input type="number" id="eamt" min="0" step="any" inputmode="decimal" value="${Math.round(startAmt * 1000) / 1000}"></label>
      ${canG ? `<label class="field"><span>Portion</span><select id="epor">${ports.map((p, i) => `<option value="${i}" ${p.key === (gramsNow ? "g" : "orig") ? "selected" : ""}>${esc(p.label)}</option>`).join("")}</select></label>` : `<div class="field"><span>Serving</span><div class="eunit">${esc(e.unit)}</div></div>`}</div>
      <div class="fracs" id="efr">${[[0.25, "1/4"], [1 / 3, "1/3"], [0.5, "1/2"], [2 / 3, "2/3"], [0.75, "3/4"], [1, "1"], [1.5, "1 1/2"], [2, "2"]].map(([v, l]) => `<button type="button" class="chipx" data-fr="${v}">${l}</button>`).join("")}</div>
      <div class="card tight pnut" id="eline"></div>
      <p class="lbl">Meal</p>${mealPick("emeal", e.meal)}
      <button class="btn primary block" id="esave" style="margin-top:14px">Save</button>
      ${canG ? "" : `<button class="linkbtn small" id="enut" style="margin-top:8px">Change the name or nutrition</button>`}
      <div class="row" style="margin-top:10px"><button class="btn ghost grow" id="efav">${(S.foods || {})[foodKey(e)] && S.foods[foodKey(e)].fav ? "Remove from favorites" : I.star + " Favorite"}</button><button class="btn ghost danger grow" id="edel">Delete</button></div>`, (bg, close) => {
      bindMeal(bg, "emeal");
      const amt = $("#eamt", bg), sel = $("#epor", bg), cur = () => ({ p: canG ? ports[+sel.value] : null, a: Math.max(0, Number(amt.value) || 0) });
      const next = () => { const { p, a } = cur();
        if (!p || p.key === "orig") return { unit: e.unit, srv: a, n: e.n, g: e.g };
        if (p.key === "g") return { unit: Math.round(a) + " g", srv: 1, n: per(a), g: a };
        return { unit: "1 oz", srv: a, n: per(28.35), g: 28.35 }; };
      const show = () => { const x = next(); $("#efr", bg).hidden = !!(cur().p && cur().p.key === "g"); $("#eline", bg).innerHTML = `<b class="small">${esc(amtText(Object.assign({}, e, x)))}</b><div class="small" style="margin-top:4px">${esc(macLine(x.n, x.srv))}</div>`; };
      let grams = canG ? e.g * (e.srv || 1) : 0;
      amt.oninput = () => { const { p, a } = cur(); if (p) grams = p.key === "g" ? a : a * p.g; show(); };
      if (sel) sel.onchange = () => { const p = ports[+sel.value]; amt.value = p.key === "g" ? Math.round(grams) : Math.round(grams / p.g * 100) / 100; show(); };
      $$("[data-fr]", bg).forEach(b => b.onclick = () => { amt.value = Math.round(Number(b.dataset.fr) * 1000) / 1000; amt.oninput(); });
      show();
      $("#esave", bg).onclick = () => {
        const x = next(); if (!(x.srv > 0)) return toast("Enter how much you had.");
        Object.assign(e, { unit: x.unit, srv: Math.round(Math.min(50, x.srv) * 1000) / 1000, n: cleanN(x.n), meal: mealOf(bg, "emeal") }); if (canG) e.g = Math.round(x.g * 100) / 100;
        save(); close(); render();
      };
      const nut = $("#enut", bg); if (nut) nut.onclick = () => { close(); foodForm({ name: e.name, unit: e.unit, servings: e.srv || 1, n: e.n, upc: e.upc }, f => { Object.assign(e, { name: f.name, unit: f.unit, srv: f.servings, n: cleanN(f.n) }); rememberFood(e); save(); render(); toast("Updated."); }); };
      $("#edel", bg).onclick = () => { S.meals = mealsList().filter(x => x.id !== id); S.deleted = [...(S.deleted || []), id]; save(); close(); render(); toast("Deleted."); };
      $("#efav", bg).onclick = () => { const k = foodKey(e); if (!(S.foods || {})[k]) rememberFood({ ...e }); S.foods[k].fav = S.foods[k].fav ? 0 : 1; save(); close(); toast(S.foods[k].fav ? "Saved to your favorites." : "Removed from favorites."); };
    });
  }

  // A starting point for calories and protein from what they've already told us. Never saved until they tap Save.
  const NOLOSE = "Your body needs steady fuel right now, so this isn't the time to cut back.";
  function goalIdea(diet = dietKey()) {
    const p = P() || {}, lb = currentWeight(), rest = restingPerDay(); if (!lb || !rest) return null;
    const scr = p.screening || [], b = bmiAt(lb), kidney = scr.includes(SCREEN[3]);
    if (scr.includes(SCREEN[6])) return { ask: `${NOLOSE} Ask your doctor or midwife how much to eat, especially if you're pregnant or nursing. You can type their numbers in below.` };
    if (tooThin(lb)) return { ask: "Your weight is on the low side for your height, so we won't suggest a number for losing. Please ask your doctor how much to eat. Most people in your spot need more, not less." };
    const days = Number((S.plan || {}).strengthDays || 0) + Number((S.plan || {}).moveDays || 0);
    const keep = Math.round(rest * Math.min(1.5, 1.2 + 0.05 * days) / 10) * 10;
    const floor = calFloor();
    // Losing only comes up when there's something healthy to lose. Past 65, a few extra pounds are protective.
    const lose = !S.settings.keep && ((p.goals || []).includes("weight") || !(p.goals || []).length) && keep - floor >= 100 && !(b && b < (Number(p.age) >= 65 ? 23 : 20));
    const cut = Math.min(500, Math.round(keep * 0.2));
    const cal = lose ? Math.max(floor, Math.round((keep - cut) / 10) * 10) : keep;
    // Protein from a reference weight, so people with a lot to lose don't get a number nobody could eat.
    const h = Number(p.heightIn) || 0, healthy = h ? 25 * h * h / 703 : 0;
    const ref = healthy && lb > healthy ? healthy + 0.4 * (lb - healthy) : lb * (healthy ? 1 : 0.8);
    // Too much protein can be hard on kidneys that are already struggling, and that box covers kidney disease.
    const prot = kidney ? 0 : Math.round(ref * 0.7 / 5) * 5;
    const extra = diet === "keto" ? { net: 25 } : diet === "lowcarb" ? { net: 100 } : diet === "heart" ? { na: 2300 } : diet === "diabetes" ? { fib: p.sex === "male" ? 30 : 25 } : {};
    return { keep, cal, prot, lose, perWeek: lose ? Math.round((keep - cal) * 7 / 3500 * 10) / 10 : 0, extra, guessed: !h || !Number(p.age) };
  }
  const calFloor = () => { const x = (P() || {}).sex; return x === "male" ? 1500 : x === "female" ? 1200 : 1400; };
  function foodSettings(help) {
    const g = S.settings.macGoal || {}, hide = new Set(S.settings.hideMac || []);
    modal(`<h2>Numbers and goals</h2>
      <label class="field"><span>How I'm eating</span><select id="fdiet">${Object.entries(DIETS).map(([k, d]) => `<option value="${k}" ${dietKey() === k ? "selected" : ""}>${d[0]}</option>`).join("")}</select></label>
      <p class="tiny muted">This picks which numbers show up big at the top. Menu help uses it too.</p><div id="dietw"></div>
      <p class="lbl">Show these</p>${MACS.map(([k, l]) => `<label class="check"><input type="checkbox" data-mshow="${k}" ${hide.has(k) ? "" : "checked"}><span>${l}</span></label>`).join("")}
      <div class="row between" style="align-items:center;margin-top:14px"><p class="lbl" style="margin:0">Daily goals (optional)</p><button class="btn small" id="ghelp">${I.bolt} Help me pick</button></div>
      <div id="gidea"></div>
      <p class="tiny muted" style="margin-top:6px">Use numbers from your doctor, dietitian, or plan if you have them. Leave blank to just keep track.</p>
      <div class="twocol">${MACS.map(([k, l, u]) => `<label class="field"><span>${l}${u ? " (" + u + ")" : ""}</span><input type="number" min="0" inputmode="numeric" data-mgoal="${k}" value="${g[k] || ""}"></label>`).join("")}</div>
      <button class="btn primary block" id="fsave">Save</button>`, (bg, close) => {
      const showIdea = () => {
        const dk = $("#fdiet", bg).value, x = goalIdea(dk), box = $("#gidea", bg);
        if (!x) { box.innerHTML = `<div class="banner info small">Add your weight first, on the Progress page, and this can suggest a starting point.</div>`; return; }
        if (x.ask) { box.innerHTML = `<div class="banner info small">${esc(x.ask)}</div>`; return; }
        const n = v => Number(v).toLocaleString();
        box.innerHTML = `<div class="gidea"><p class="small" style="margin:0">${x.lose ? `About <b>${n(x.keep)}</b> calories a day keeps you where you are. <b>${n(x.cal)}</b> a day aims for about ${x.perWeek} ${x.perWeek === 1 ? "pound" : "pounds"} a week, which is a pace you can keep.` : `About <b>${n(x.cal)}</b> calories a day keeps you where you are while you get stronger.`} ${x.prot ? `<b>${x.prot} g</b> of protein a day helps you hold on to muscle${x.lose ? " while you lose" : ""}.` : "Your health check mentions diabetes, kidney, or lung disease, so ask your doctor how much protein is right for you before you set a number."}${x.extra.net ? ` For ${DIETS[dk][0].toLowerCase()}, keep net carbs under <b>${x.extra.net} g</b>.` : ""}${x.extra.na ? ` For your heart, stay under <b>${n(x.extra.na)} mg</b> of sodium. Many doctors want 1,500.` : ""}${x.extra.fib ? ` Aim for about <b>${x.extra.fib} g</b> of fiber. Ask your care team for your carb number, since it's different for everybody.` : ""}</p>
          <p class="tiny muted" style="margin:6px 0 0">${x.guessed ? "Add your height and age in Update my info for a closer number. " : ""}This is a starting point from your weight${x.guessed ? "" : ", height, and age"} and how often you work out. Check with your doctor, especially with diabetes, kidney disease, pregnancy, or medicine that's affected by what you eat. Adjust after 2 or 3 weeks based on how you feel and what the scale does.</p>
          <button class="btn small primary" id="guse" style="margin-top:8px">Use these</button></div>`;
        $("#guse", bg).onclick = () => {
          const set = (k, v) => { const i = $(`[data-mgoal="${k}"]`, bg); if (i) i.value = v; const c = $(`[data-mshow="${k}"]`, bg); if (c) c.checked = true; };
          set("cal", x.cal); if (x.prot) set("p", x.prot); Object.entries(x.extra).forEach(([k, v]) => set(k, v));
          toast("Filled in. Tap Save to keep them.");
          const sv = $("#fsave", bg); if (sv) sv.scrollIntoView({ block: "center", behavior: "smooth" });
        };
      };
      const dietWarn = () => { $("#dietw", bg).innerHTML = ["keto", "lowcarb"].includes($("#fdiet", bg).value) ? `<div class="banner warn small">If you take insulin, other diabetes medicine, or blood pressure medicine, talk with your doctor before you cut carbs. Your dose may need to change. Check with them first if you're pregnant or have kidney disease, too.</div>` : ""; };
      $("#fdiet", bg).onchange = () => { dietWarn(); if ($("#gidea", bg).innerHTML) showIdea(); }; dietWarn();
      $("#ghelp", bg).onclick = showIdea;
      if (help) { showIdea(); setTimeout(() => { const b = $("#gidea", bg); if (b) b.scrollIntoView({ block: "center" }); }, 80); }
      $("#fsave", bg).onclick = () => {
        const wants = Math.round(Number(($('[data-mgoal="cal"]', bg) || {}).value) || 0);
        if (wants && wants < calFloor() && wants !== g.cal && !confirm(`${wants.toLocaleString()} calories a day is lower than most people should go without a doctor's help. Keep it only if your doctor or dietitian gave you that number. Is that the case?`)) return;
        S.settings.diet = $("#fdiet", bg).value;
        S.settings.hideMac = $$("[data-mshow]", bg).filter(x => !x.checked).map(x => x.dataset.mshow);
        const goal = {}; $$("[data-mgoal]", bg).forEach(x => { const v = Math.max(0, Math.round(Number(x.value) || 0)); if (v) goal[x.dataset.mgoal] = v; });
        S.settings.macGoal = goal; save(); close(); render();
      };
    });
  }

  // Search your own foods and the USDA food database together, or use one of the other ways in.
  let fdcCache = {};
  function addFood(date, meal) {
    const foods = Object.values(S.foods || {}).sort((a, b) => (b.fav - a.fav) || (b.uses - a.uses) || (b.at - a.at));
    const mine = (f, i) => `<li><button class="fentry" data-fpick="${i}"><span class="grow"><b class="small">${f.fav ? I.star + " " : ""}${esc(f.name)}</b><span class="tiny muted">${esc(f.unit)}</span></span><span class="tiny muted">${macShown("cal") ? Math.round(f.n.cal) + " cal" : ""}</span></button></li>`;
    const usda = (f, i) => `<li><button class="fentry" data-dpick="${i}"><span class="grow"><b class="small">${esc(f.name)}</b><span class="tiny muted">${f.brand ? esc(f.brand) + ", " : ""}${macShown("cal") ? Math.round(f.per100.cal) + " cal per 100 g" : "per 100 g"}</span></span><span class="chev" aria-hidden="true"></span></button></li>`;
    modal(`<h2>Add food</h2>${mealPick("amel", meal)}
      <div class="fsearch">${I.search}<input type="search" id="asrch" placeholder="Search any food, like frozen strawberries" autocomplete="off" enterkeyhint="search"></div>
      <div id="ares"></div>
      <p class="lbl">Other ways</p>
      <div class="fways"><button class="btn small" id="aw-scan">${I.scan} Scan barcode</button><button class="btn small" id="aw-say">${I.chat} Describe it</button><button class="btn small" id="aw-label">${I.camera} Snap a label</button><button class="btn small" id="aw-type">${I.plus} Type it in</button></div>`, (bg, close) => {
      bindMeal(bg, "amel");
      const m = () => mealOf(bg, "amel"), res = $("#ares", bg), sets = mealSets();
      let found = [], timer = null, seq = 0;
      const bind = () => {
        $$("[data-fpick]", bg).forEach(b => b.onclick = () => { const f = foods[+b.dataset.fpick]; close(); confirmFoods([{ name: f.name, unit: f.unit, servings: 1, n: f.n, upc: f.upc, g: f.g, per100: f.per100 }], date, m(), "manual"); });
        $$("[data-dpick]", bg).forEach(b => b.onclick = () => { const f = found[+b.dataset.dpick]; close(); portionPick(f, date, m()); });
        $$("[data-mset]", bg).forEach(b => b.onclick = () => { const x = sets[+b.dataset.mset]; x.uses = (x.uses || 0) + 1; x.at = Date.now(); S.mealsets = mealSets().slice(); close(); confirmFoods(x.items.map(it => Object.assign({}, it)), date, m(), "saved"); });
        const me = $("#msedit", bg); if (me) me.onclick = () => { close(); manageSets(); };
      };
      const draw = (q, state) => {
        const mineHits = foods.map((f, i) => [f, i]).filter(([f]) => !q || f.name.toLowerCase().includes(q.toLowerCase())).slice(0, q ? 6 : 12);
        const gen = found.map((f, i) => [f, i]).filter(([f]) => f.kind === "generic"), br = found.map((f, i) => [f, i]).filter(([f]) => f.kind === "brand");
        const setHits = sets.map((x, i) => [x, i]).filter(([x]) => !q || x.name.toLowerCase().includes(q.toLowerCase())).slice(0, q ? 3 : 6);
        res.innerHTML = (setHits.length ? `<div class="row between"><p class="lbl">Your meals</p><button class="linkbtn small" id="msedit">Edit</button></div><ul class="list">${setHits.map(([x, i]) => `<li><button class="fentry" data-mset="${i}"><span class="grow"><b class="small">${I.star} ${esc(x.name)}</b><span class="tiny muted">${esc(x.items.map(it => it.name).join(", "))}</span></span>${macShown("cal") ? `<span class="tiny muted">${Math.round(setCal(x)).toLocaleString()} cal</span>` : ""}</button></li>`).join("")}</ul>` : "")
          + (mineHits.length ? `<p class="lbl">Your foods</p><ul class="list">${mineHits.map(([f, i]) => mine(f, i)).join("")}</ul>` : "")
          + (state === "loading" ? `<div class="thinking"><i></i><span>Searching the food database...</span></div>` : "")
          + (state === "error" ? `<div class="banner warn small" style="margin-top:10px">${esc(found.err || "The food database didn't answer.")} You can describe it or type it in below.</div>` : "")
          + (gen.length ? `<p class="lbl">Common foods</p><ul class="list">${gen.map(([f, i]) => usda(f, i)).join("")}</ul>` : "")
          + (br.length ? `<p class="lbl">Brands</p><ul class="list">${br.map(([f, i]) => usda(f, i)).join("")}</ul>` : "")
          + (state === "done" && !found.length && !mineHits.length ? `<p class="small muted" style="margin-top:10px">No matches for that. Try fewer words, like "strawberries frozen", or describe it below.</p>` : "")
          + (found.length ? `<p class="tiny muted" style="margin-top:8px">Nutrition from USDA FoodData Central.</p>` : "")
          + (!q && !setHits.length && !mineHits.length ? `<p class="small muted" style="margin-top:12px">Type a food above and pick the closest match. You'll choose how much, and the nutrition fills in for you.</p>` : "");
        bind();
      };
      draw("", "");
      $("#asrch", bg).oninput = e => {
        const q = e.target.value.trim(); clearTimeout(timer); found = [];
        if (q.length < 3) return draw(q, "");
        if (!S.community.token || !navigator.onLine) return draw(q, "");
        const key = q.toLowerCase();
        if (fdcCache[key]) { found = fdcCache[key]; return draw(q, "done"); }
        draw(q, "loading");
        timer = setTimeout(async () => {
          const my = ++seq;
          try { const r = await api("food_search", { q }); if (my !== seq) return; found = r.foods || []; fdcCache[key] = found; draw(q, "done"); }
          catch (err) { if (my !== seq) return; found = []; found.err = err.message; draw(q, "error"); }
        }, 450);
      };
      setTimeout(() => { try { $("#asrch", bg).focus(); } catch (e) {} }, 80);
      $("#aw-type", bg).onclick = () => { close(); foodForm({ name: $("#asrch", bg).value.trim() }, f => confirmFoods([f], date, m(), "manual")); };
      $("#aw-say", bg).onclick = () => { close(); describeFood(date, m(), $("#asrch", bg).value.trim()); };
      $("#aw-scan", bg).onclick = () => { close(); scanFlow(date, m()); };
      $("#aw-label", bg).onclick = () => { close(); photoHelp("label", date, { meal: m() }); };
    });
  }

  // How much did you have? Portions come from the database (like "1 cup, thawed"), plus grams and ounces.
  async function portionPick(f, date, meal) {
    let portions = (f.portions || []).slice();
    const done = () => {
      const base = [...portions, { label: "100 g", g: 100 }, { label: "1 oz", g: 28.35 }, { label: "1 g", g: 1 }];
      const seen = new Set(), list = base.filter(p => { const k = p.label.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });
      const per = g => Object.fromEntries(Object.entries(f.per100).map(([k, v]) => [k, Math.round(v * g / 100 * 1000) / 1000]));
      const lab = p => p.label === "1 g" ? "grams" : p.label + (/\bg$/.test(p.label) ? "" : ` (${Math.round(p.g)} g)`), food0 = { name: f.name, per100: f.per100 };
      modal(`<h2>${esc(f.name)}</h2>${f.brand ? `<p class="small muted" style="margin-top:-4px">${esc(f.brand)}</p>` : ""}
        <p class="lbl">How much?</p>
        <div class="twocol"><label class="field"><span>Amount</span><input type="number" id="pamt" min="0" step="any" inputmode="decimal" value="1"></label>
        <label class="field"><span>Portion</span><select id="ppor">${list.map((p, i) => `<option value="${i}">${esc(lab(p))}</option>`).join("")}</select></label></div>
        <div class="card tight pnut" id="pnut"></div>
        <button class="btn primary block" id="pgo">Next</button>
        <p class="tiny muted" style="margin-top:10px">Nutrition from USDA FoodData Central. Check the package when you have it, since brands vary.</p>`, (bg, close) => {
        const sel = $("#ppor", bg), amt = $("#pamt", bg);
        const cur = () => { const p = list[+sel.value], a = Math.max(0, Number(amt.value) || 0); return { p, a, n: per(p.g) }; };
        const show = () => { const { p, a, n } = cur(); $("#pnut", bg).innerHTML = `<b class="small">${p.label === "1 g" ? (Math.round(a * 10) / 10) + " g" : a ? esc(amtText({ unit: p.label, g: p.g, srv: a })) : esc(lab(p))}</b><div class="small" style="margin-top:4px">${esc(macLine(n, a))}</div>`; };
        sel.onchange = () => { if (list[+sel.value].label === "1 g" && Number(amt.value) <= 10) amt.value = 100; show(); };
        amt.oninput = show; show();
        $("#pgo", bg).onclick = () => {
          const { p, a, n } = cur(); if (!(a > 0)) return toast("Enter how much you had.");
          close();
          // Grams log as one serving of the whole amount, so the log reads "150 g" instead of "150 x 1 g".
          if (p.label === "1 g") return confirmFoods([{ ...food0, unit: Math.round(a) + " g", servings: 1, n: per(a), g: a }], date, meal, "usda");
          confirmFoods([{ ...food0, unit: p.label, servings: Math.round(a * 100) / 100, n, g: p.g }], date, meal, "usda");
        };
      });
    };
    if (f.kind === "generic" && !portions.length) {
      toast("Getting portion sizes...");
      try { const r = await api("food_portions", { id: f.id }); portions = r.portions || []; } catch (e) { /* grams and ounces still work */ }
    }
    done();
  }

  // Type a food in by hand. Numbers are per serving.
  function foodForm(pre, onDone) {
    const n = pre.n || {}, fields = [["cal", "Calories", ""], ["p", "Protein", "g"], ["c", "Total carbs", "g"], ["f", "Fat", "g"], ["fib", "Fiber", "g"], ["sug", "Sugar", "g"], ["na", "Sodium", "mg"]];
    const shown = fields.filter(([k]) => macShown(k) || (k === "c" && macShown("net")) || (k === "fib" && macShown("net"))), more = fields.filter(x => !shown.includes(x));
    const inp = ([k, l, u]) => `<label class="field"><span>${l}${u ? " (" + u + ")" : ""}</span><input type="number" min="0" step="any" inputmode="decimal" data-fn="${k}" value="${n[k] != null && (n[k] || pre.name) ? n[k] : ""}"></label>`;
    modal(`<h2>${pre.name ? "Check the details" : "Type it in"}</h2>${pre.note ? `<p class="small muted">${esc(pre.note)}</p>` : ""}
      <label class="field"><span>Food</span><input type="text" id="ffn" maxlength="80" value="${esc(pre.name || "")}" placeholder="Turkey sandwich"></label>
      <div class="twocol"><label class="field"><span>Serving</span><input type="text" id="ffu" maxlength="40" value="${esc(pre.unit || "")}" placeholder="1 sandwich"></label><label class="field"><span>Servings eaten</span><input type="number" id="ffs" min="0.25" step="0.25" inputmode="decimal" value="${pre.servings || 1}"></label></div>
      <p class="tiny muted" style="margin:0 0 6px">Numbers are for one serving. Blank counts as zero.</p>
      <div class="twocol">${shown.map(inp).join("")}</div>
      ${more.length ? `<details class="tips"><summary>More nutrition</summary><div class="in twocol">${more.map(inp).join("")}</div></details>` : ""}
      <button class="btn primary block" id="ffgo">Next</button>`, (bg, close) => {
      $("#ffgo", bg).onclick = () => {
        const name = $("#ffn", bg).value.trim(); if (!name) return toast("Give it a name first.");
        const nn = {}; $$("[data-fn]", bg).forEach(x => { nn[x.dataset.fn] = Math.max(0, Number(x.value) || 0); });
        close(); onDone({ name: name.slice(0, 80), unit: $("#ffu", bg).value.trim().slice(0, 40) || "1 serving", servings: Math.max(0.25, Math.min(20, Number($("#ffs", bg).value) || 1)), n: nn, upc: pre.upc });
      };
    });
  }

  // The last stop before anything is logged: check servings, drop what you didn't eat.
  function confirmFoods(items, date, meal, src, extra = "") {
    items = items.map(x => ({ ...x, servings: x.servings || 1, meal: undefined }));
    modal(`<h2>${items.length > 1 ? "Log these?" : "Log this?"}</h2>${extra}
      ${mealPick("cmel", meal)}
      <ul class="list" id="clist"></ul><div class="card tight ctot" id="ctot"></div>
      <button class="btn primary block" id="cgo">${I.check} Log it</button>`, (bg, close) => {
      const draw = () => {
        $("#clist", bg).innerHTML = items.map((x, i) => `<li><div class="row between" style="gap:8px;align-items:flex-start"><div class="grow"><b class="small">${esc(x.name)}</b><div class="tiny muted">${esc(amtText(x))}</div><div class="tiny">${esc(macLine(x.n, x.servings))}</div></div>
          <div class="stepper"><button class="iconbtn" data-cm="${i}" aria-label="Less">-</button><span>${x.servings}</span><button class="iconbtn" data-cp="${i}" aria-label="More">+</button></div>${items.length > 1 ? `<button class="iconbtn" data-cx="${i}" aria-label="Remove ${esc(x.name)}">${I.close}</button>` : ""}</div></li>`).join("");
        const tot = {}; ["cal", "p", "c", "f", "fib", "sug", "na"].forEach(k => { tot[k] = items.reduce((s, x) => s + (x.n[k] || 0) * x.servings, 0); });
        $("#ctot", bg).innerHTML = `<b class="small">Total:</b> <span class="small">${esc(macLine(tot))}</span>`;
        $$("[data-cm]", bg).forEach(b => b.onclick = () => { const x = items[+b.dataset.cm]; x.servings = Math.max(0.25, x.servings - (x.servings > 1 ? 0.5 : 0.25)); draw(); });
        $$("[data-cp]", bg).forEach(b => b.onclick = () => { const x = items[+b.dataset.cp]; x.servings = Math.min(20, x.servings + (x.servings >= 1 ? 0.5 : 0.25)); draw(); });
        $$("[data-cx]", bg).forEach(b => b.onclick = () => { items.splice(+b.dataset.cx, 1); if (!items.length) close(); else draw(); });
      };
      draw(); bindMeal(bg, "cmel");
      $("#cgo", bg).onclick = () => {
        logFoods(items, date, mealOf(bg, "cmel"), src); close(); buzz(25);
        toast(items.length > 1 ? `Logged ${items.length} foods.` : "Logged.");
        if (location.hash.startsWith("#/foodlog")) render(); else go("#/foodlog/" + date);
      };
    });
  }

  // ---------- Barcode scanning ----------
  // Phones that can read barcodes on their own use that. Others (iPhones) load a small free scanner the first time.
  let zxLoad = null;
  const loadZX = () => window.ZXing ? Promise.resolve() : (zxLoad = zxLoad || new Promise((ok, no) => {
    const el = document.createElement("script"); el.src = "vendor/zxing-0.23.0/index.min.js"; el.onload = ok; el.onerror = () => { zxLoad = null; no(new Error("load")); }; document.head.appendChild(el);
  }));
  function scanBarcode(onCode) {
    let stream = null, reader = null, timer = null, done = false;
    const stop = () => { done = true; clearInterval(timer); try { reader && reader.reset(); } catch (e) {} if (stream) stream.getTracks().forEach(t => t.stop()); };
    const close = modal(`<h2>Scan a barcode</h2><p class="small muted">Hold the barcode inside the box, about 6 inches away, in good light.</p>
      <div class="scanbox"><video id="scv" playsinline muted autoplay></video><i class="scanframe"></i></div><p class="small" id="scst" aria-live="polite">Starting the camera...</p>
      <details class="tips"><summary>Type the numbers instead</summary><div class="in row" style="gap:8px"><input type="text" id="scn" inputmode="numeric" maxlength="14" placeholder="Numbers under the barcode" class="grow"><button class="btn" id="scgo">Look up</button></div></details>`, (bg, cl) => {
      const got = code => { if (done) return; stop(); buzz(40); cl(); onCode(code); };
      $("#scgo", bg).onclick = () => { const v = $("#scn", bg).value.replace(/\D/g, ""); if (v.length < 8) return toast("Barcodes have 8 to 14 numbers."); got(v); };
      bg.addEventListener("click", e => { if (e.target === bg || e.target.closest("[data-close]")) stop(); });
      const video = $("#scv", bg), st = $("#scst", bg);
      const fail = e => { st.textContent = e && e.name === "NotAllowedError" ? "The camera's turned off for this app. Allow it in your phone's settings, or type the numbers below." : "The camera didn't start. You can type the numbers under the barcode instead."; const d = $("details", bg); if (d) d.open = true; };
      (async () => {
        try {
          const fm = window.BarcodeDetector && BarcodeDetector.getSupportedFormats ? await BarcodeDetector.getSupportedFormats().catch(() => []) : [];
          if (fm.includes("ean_13")) {
            const det = new BarcodeDetector({ formats: ["ean_13", "ean_8", "upc_a", "upc_e"].filter(f => fm.includes(f)) });
            stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment", width: { ideal: 1280 } }, audio: false });
            if (done) return stop();
            video.srcObject = stream; await video.play().catch(() => {}); st.textContent = "Looking for a barcode...";
            timer = setInterval(async () => { if (done || video.readyState < 2) return; try { const r = await det.detect(video); if (r && r[0] && r[0].rawValue) got(r[0].rawValue); } catch (e) {} }, 250);
          } else {
            await loadZX(); if (done) return;
            const Z = window.ZXing, hints = new Map();
            hints.set(Z.DecodeHintType.POSSIBLE_FORMATS, [Z.BarcodeFormat.EAN_13, Z.BarcodeFormat.EAN_8, Z.BarcodeFormat.UPC_A, Z.BarcodeFormat.UPC_E]);
            reader = new Z.BrowserMultiFormatReader(hints, 250);
            st.textContent = "Looking for a barcode...";
            reader.decodeFromConstraints({ video: { facingMode: "environment" }, audio: false }, video, r => { if (r) got(r.getText()); }).catch(fail);
          }
        } catch (e) { fail(e); }
      })();
    });
    return close;
  }
  function scanFlow(date, meal) {
    scanBarcode(async code => {
      const mine = Object.values(S.foods || {}).find(f => f.upc === code);
      if (mine) return confirmFoods([{ name: mine.name, unit: mine.unit, servings: 1, n: mine.n, upc: code }], date, meal, "upc");
      if (!S.community.token) return toast("Sign in to look up barcodes. You can still type foods in.");
      toast("Looking it up...");
      try {
        const r = await api("food_upc", { code });
        if (r.found && r.food.n) return foodForm({ ...r.food, servings: 1, note: "From Open Food Facts. Check it against the package if you can." }, f => confirmFoods([f], date, meal, "upc"));
        modal(`<h2>${r.found ? "Found it, but no nutrition info" : "Not in the database yet"}</h2><p class="small">${r.found ? esc(r.food.name) + " is listed without nutrition numbers." : "That barcode isn't in the free food database."} Snap the Nutrition Facts label and I'll read it for you, or type it in. Either way, it's saved for next time.</p>
          <button class="btn primary block" id="nl-photo">Snap the label</button><button class="btn block" id="nl-type" style="margin-top:10px">Type it in</button>`, (bg, close) => {
          $("#nl-photo", bg).onclick = () => { close(); photoHelp("label", date, { meal, upc: code }); };
          $("#nl-type", bg).onclick = () => { close(); foodForm({ name: r.found ? r.food.name : "", unit: r.found ? r.food.unit : "", upc: code }, f => confirmFoods([f], date, meal, "upc")); };
        });
      } catch (e) { toast(e.message); }
    });
  }

  // ---------- Photo help: menus, plates, and labels ----------
  // Photos are shrunk on the phone first so they upload fast, then read by Claude on the server.
  function shrinkPhoto(file) {
    return new Promise((ok, no) => {
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => { const max = 1600, s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement("canvas");
        c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url); ok(c.toDataURL("image/jpeg", 0.82)); };
      img.onerror = () => { URL.revokeObjectURL(url); no(new Error("That photo couldn't be opened. Try another one.")); };
      img.src = url;
    });
  }
  const aiReady = () => { if (!S.community.token) { toast("Sign in to use photo help. It's free with an account."); go("#/community"); return false; } if (!isApproved()) { toast("Photo help opens up once your account is approved."); return false; } return true; };
  const HELP = {
    menu: ["Menu help", "Snap the menu and get the best picks for how you're eating, plus easy swaps.", "Take a photo of the menu", "Reading the menu. This usually takes 10 to 20 seconds."],
    plate: ["Snap my plate", "Take a photo of your meal and get a rough estimate you can log.", "Take a photo of my plate", "Looking at your plate..."],
    label: ["Read a label", "Take a clear photo of the Nutrition Facts label.", "Take a photo of the label", "Reading the label..."]
  };
  function photoHelp(mode, date = todayISO(), opt = {}) {
    if (!aiReady()) return;
    const h = HELP[mode];
    modal(`<h2>${h[0]}</h2><p class="small muted">${h[1]}</p>
      ${mode === "label" ? "" : `<label class="field"><span>How I'm eating</span><select id="phd">${Object.entries(DIETS).map(([k, d]) => `<option value="${k}" ${dietKey() === k ? "selected" : ""}>${d[0]}</option>`).join("")}</select></label>`}
      ${mode === "menu" ? `<label class="field"><span>Anything to avoid? (optional)</span><input type="text" id="pha" maxlength="200" value="${esc(S.settings.foodAvoid || "")}" placeholder="Shellfish allergy, no pork, spicy food"></label>
        <label class="field"><span>Where are you? (optional)</span><input type="text" id="phw" maxlength="80" placeholder="Mexican restaurant, ballgame, Grandma's"></label>` : ""}
      <label class="btn primary block big filebtn">${I.camera || ""} ${h[2]}<input type="file" accept="image/*" capture="environment" id="phc"></label>
      <label class="btn block filebtn" style="margin-top:10px">Choose a photo I already took<input type="file" accept="image/*" id="php"></label>
      <div id="phout" aria-live="polite"></div>
      <p class="tiny muted" style="margin-top:12px">Estimates are rough and not medical advice. With allergies, always check with your server or the package.</p>`, (bg, close) => {
      const out = $("#phout", bg);
      const run = async file => {
        if (!file) return;
        const diet = $("#phd", bg) ? $("#phd", bg).value : dietKey(), avoid = $("#pha", bg) ? $("#pha", bg).value.trim() : "", where = $("#phw", bg) ? $("#phw", bg).value.trim() : "";
        if ($("#pha", bg)) { S.settings.foodAvoid = avoid; save(); }
        out.innerHTML = `<div class="thinking"><i></i><span>${h[3]}</span></div>`; $$(".filebtn", bg).forEach(x => x.classList.add("busy"));
        try {
          const image = await shrinkPhoto(file);
          const r = await api("food_ai", { mode, image, diet, avoid, where });
          $$(".filebtn", bg).forEach(x => x.classList.remove("busy"));
          if (r.kind === "none" || (mode === "menu" ? !r.picks.length : !r.items.length)) { out.innerHTML = `<div class="banner info small" style="margin-top:12px">${esc(r.note || "I couldn't make that one out. Try a closer, brighter photo.")}</div>`; return; }
          if (mode === "label") { close(); const it = r.items[0]; return foodForm({ ...it, upc: opt.upc, note: "Here's what I read. Fix anything that looks off." }, f => confirmFoods([f], date, opt.meal || guessMeal(), "label")); }
          if (mode === "plate") { close(); return confirmFoods(r.items.map(x => ({ ...x })), date, opt.meal || guessMeal(), "photo", `<p class="small">${esc(r.note)}</p>${r.confidence === "low" ? `<p class="tiny muted">This one's a rough guess. Adjust the servings if you can.</p>` : ""}`); }
          out.innerHTML = `<div class="menuhelp">${r.note ? `<p class="small" style="margin:14px 0 8px">${esc(r.note)}</p>` : ""}
            ${r.picks.map((p, i) => `<div class="card pick"><div class="row between" style="align-items:flex-start;gap:8px"><h3 style="margin:0">${i === 0 ? `<span class="pill green">Best pick</span> ` : ""}${esc(p.name)}</h3></div>
              <p class="small" style="margin:6px 0">${esc(p.why)}</p>${p.tip ? `<p class="small tipline"><b>Ask for:</b> ${esc(p.tip)}</p>` : ""}
              <p class="tiny muted" style="margin:6px 0">About ${esc(macLine(p.n))}</p><button class="btn small" data-mlog="${i}">${I.plus} Log this</button></div>`).join("")}
            ${r.skip.length ? `<div class="card tight"><b class="small">Maybe skip</b><ul class="small" style="margin:6px 0 0;padding-left:18px">${r.skip.map(x => `<li>${esc(x)}</li>`).join("")}</ul></div>` : ""}
            ${r.confidence === "low" ? `<p class="tiny muted">Parts of that photo were hard to read, so take these as rough ideas.</p>` : ""}</div>`;
          try { out.scrollIntoView({ behavior: "smooth", block: "start" }); } catch (e) {}
          $$("[data-mlog]", out).forEach(b => b.onclick = () => { const p = r.picks[+b.dataset.mlog]; close(); confirmFoods([{ name: p.name, unit: "1 restaurant portion", servings: 1, n: p.n }], date, opt.meal || guessMeal(), "menu"); });
        } catch (e) { $$(".filebtn", bg).forEach(x => x.classList.remove("busy")); out.innerHTML = `<div class="banner warn small" style="margin-top:12px">${esc(e.message)}</div>`; }
      };
      $("#phc", bg).onchange = e => run(e.target.files[0]);
      $("#php", bg).onchange = e => run(e.target.files[0]);
    });
  }
  function describeFood(date, meal, startText = "") {
    if (!aiReady()) return;
    modal(`<h2>Describe it</h2><p class="small muted">Say it like you'd tell a friend, and I'll estimate it for you to check.</p>
      <label class="field"><span>What did you eat?</span><textarea id="dtx" rows="3" maxlength="600" placeholder="Two scrambled eggs, a slice of wheat toast with butter, and black coffee">${esc(startText)}</textarea></label>
      <button class="btn primary block" id="dgo">Estimate it</button><div id="dout" aria-live="polite"></div>`, (bg, close) => {
      $("#dgo", bg).onclick = async () => {
        const text = $("#dtx", bg).value.trim(); if (!text) return toast("Type what you ate first.");
        $("#dgo", bg).disabled = true; $("#dout", bg).innerHTML = `<div class="thinking"><i></i><span>Working it out...</span></div>`;
        try {
          const r = await api("food_ai", { mode: "describe", text, diet: dietKey() });
          if (!r.items.length) { $("#dgo", bg).disabled = false; $("#dout", bg).innerHTML = `<div class="banner info small" style="margin-top:12px">${esc(r.note || "Try adding a little more detail, like the size or how it was cooked.")}</div>`; return; }
          close(); confirmFoods(r.items, date, meal, "describe", r.note ? `<p class="small">${esc(r.note)}</p>` : "");
        } catch (e) { $("#dgo", bg).disabled = false; $("#dout", bg).innerHTML = `<div class="banner warn small" style="margin-top:12px">${esc(e.message)}</div>`; }
      };
    });
  }

  // ---------- Devotionals ----------
  let devoCache = null, devoAt = 0;
  const ytId = u => { const m = String(u || "").match(/(?:youtu\.be\/|v=|embed\/|shorts\/|live\/)([\w-]{11})/); return m ? m[1] : null; };
  const devoBody = d => d.body.split(/\n{2,}/).map(p => `<p>${esc(p).replace(/\n/g, "<br>")}</p>`).join("");
  async function devoToday() {
    const box = $("#dtoday"); if (!box || !S.community.token || !navigator.onLine) return;
    try {
      if (!devoCache || Date.now() - devoAt > 600000) { devoCache = (await api("devotions", { limit: 1 })).devotions; devoAt = Date.now(); }
      const d = devoCache[0]; if (!d || Date.now() / 1000 - d.created > 14 * 86400 || (S.settings.devoSeen === d.id && Date.now() / 1000 - d.created > 3 * 86400) || !$("#dtoday")) return;
      box.innerHTML = `<a class="card devo" href="#/devotions" style="display:block;text-decoration:none;color:inherit"><div class="vlabel">${d.by ? "From " + esc(d.by) : "This week's devotional"}</div><h3>${esc(d.title)}</h3><p class="small clamp">${esc(d.body.slice(0, 220))}${d.body.length > 220 ? "..." : ""}</p><span class="small" style="color:var(--blue)">${ytId(d.video) ? I.play + " Watch and read" : "Read more"}</span></a>`;
    } catch (e) { /* quiet on Today */ }
  }
  function devoForm(d = {}) {
    modal(`<h2>${d.id ? "Edit devotional" : "Write a devotional"}</h2><p class="small muted">It shows on everyone's Today screen for two weeks, and people with reminders on get a notification.</p>
      <label class="field"><span>Title</span><input type="text" id="dvt" maxlength="120" value="${esc(d.title || "")}" placeholder="Week 3: when it's hard to show up"></label>
      <label class="field"><span>Message</span><textarea id="dvb" maxlength="6000" rows="9">${esc(d.body || "")}</textarea></label>
      <label class="field"><span>YouTube video link (optional)</span><input type="url" id="dvv" maxlength="300" value="${esc(d.video || "")}" placeholder="https://youtu.be/..."></label>
      <button class="btn primary block" id="dvs">${d.id ? "Save changes" : "Post it"}</button>`, (bg, close) => {
      $("#dvs", bg).onclick = async () => { try { await api("admin_devotion_save", { id: d.id, title: $("#dvt", bg).value, body: $("#dvb", bg).value, video: $("#dvv", bg).value.trim() }); devoCache = null; close(); toast(d.id ? "Saved." : "Posted. It's on everyone's Today screen."); routes.devotions(location.hash.split("/")[2]); } catch (e) { toast(e.message); } };
    });
  }
  routes.devotions = async arg => {
    const now = new Date(), m = /^(\d{2})-(\d{2})$/.exec(arg || "");
    const day = m ? new Date(now.getFullYear(), +m[1] - 1, +m[2]) : now;
    const key = x => String(x.getMonth() + 1).padStart(2, "0") + "-" + String(x.getDate()).padStart(2, "0");
    const shift = n => { const x = new Date(day); x.setDate(x.getDate() + n); return "#/devotions/" + key(x); };
    const isToday = key(day) === key(now); track("devo");
    const dd = dailyDevo(day);
    const daily = dd ? `<div class="card verse daily"><div class="vlabel">${isToday ? "Today, " : ""}${day.toLocaleDateString(undefined, { month: "long", day: "numeric" })}</div><h3>${esc(dd.title)}</h3>
        <p class="vtext">${esc(dd.text)}</p><p class="vref">${esc(dd.ref)} (KJV)</p><p class="small vnote">${esc(dd.body)}</p>
        <div class="dstep"><b>${isToday ? "Today's step" : "The step"}</b><span>${esc(dd.step)}</span></div>
        <div class="row between dfoot"><span></span><button class="btn small dshare" data-dshare="${key(day)}">${I.share} Share</button></div></div>
      <div class="row" style="gap:8px;margin:-4px 0 18px"><a class="btn small ghost grow" href="${shift(-1)}" aria-label="Previous day">${I.back} Previous day</a>${isToday ? "" : `<a class="btn small ghost grow" href="#/devotions">Today</a>`}<a class="btn small ghost grow" href="${shift(1)}" aria-label="Next day">Next day</a></div>` : "";
    const back = S.profile ? "#/today" : "#/welcome";
    const visitor = !S.accepted ? `<div class="card glow"><h3>Want one of these every day?</h3><p class="small">Renewed Strength is a free fitness coach for beginners from His Place Church. A plan built for you, short devotionals, and people cheering you on.</p><a class="btn primary block" href="#/welcome">Take a look</a></div>` : "";
    const top = `${header("Devotionals", "Faith for the journey", { back })}${daily}${S.profile && S.settings.faith !== false ? `<div class="card"><h3>Prayer walk</h3><p class="small muted">Walk, roll, or sit while a short prayer prompt comes every few minutes. Choose 10 to 30 minutes.</p><a class="btn block" href="#/prayerwalk">Take a prayer walk</a></div>` : ""}${visitor}`;
    if (!S.settings.faith) app.innerHTML = `${header("Devotionals", "Faith for the journey", { back: "#/today" })}<div class="banner info small">Daily scripture is turned off. <a href="#/settings">Turn it on in Settings</a> to see a devotional here and on your Today screen.</div>`;
    else app.innerHTML = top + (S.community.token ? `<p class="lbl">New devotionals</p>${skel(2)}` : "");
    bindDevoShare();
    if (!S.community.token) return;
    let r; try { r = await api("devotions"); } catch (e) { if (location.hash.startsWith("#/devotions")) app.innerHTML = (S.settings.faith ? top : header("Devotionals", "", { back: "#/today" })) + `<p class="lbl">New devotionals</p><div class="card small muted">${esc(navigator.onLine ? e.message : "You're offline. Posts from the church show up here when you're back online.")}</div>`; return; }
    if (!location.hash.startsWith("#/devotions")) return;
    r.devotions = Array.isArray(r.devotions) ? r.devotions : [];
    if (r.devotions[0]) { S.settings.devoSeen = r.devotions[0].id; save(false); }
    app.innerHTML = (S.settings.faith ? top : `${header("Devotionals", "Faith for the journey", { back: "#/today" })}`) + `
      ${r.admin || r.devotions.length ? `<p class="lbl">New devotionals</p>` : ""}
      ${r.admin ? `<button class="btn primary block" id="dvnew" style="margin-bottom:14px">${I.plus} Write a devotional</button>` : ""}
      ${r.devotions.map((d, i) => `<div class="card devo"><div class="vlabel">${new Date(d.created * 1000).toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" })}${d.by ? ", " + esc(d.by) : ""}</div><h2>${esc(d.title)}</h2>
        ${ytId(d.video) ? `<div class="video-frame" style="margin:10px 0"><iframe src="https://www.youtube-nocookie.com/embed/${ytId(d.video)}?rel=0&playsinline=1" title="${esc(d.title)}" ${i ? 'loading="lazy"' : ""} allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>` : ""}
        <div class="postbody">${devoBody(d)}</div><div class="row tools"><button class="btn small ghost" data-cshare="${d.id}">${I.share} Share</button>${r.admin ? `<button class="btn small ghost" data-dved="${d.id}">Edit</button><button class="btn small ghost danger" data-dvdel="${d.id}">Delete</button>` : ""}</div></div>`).join("")}`;
    bindDevoShare();
    $$("[data-cshare]").forEach(b => b.onclick = () => { const d = r.devotions.find(x => String(x.id) === b.dataset.cshare); if (d) shareText(`${d.title}\n\n${d.body.length > 400 ? d.body.slice(0, 400).replace(/\s+\S*$/, "") + "..." : d.body}\n\nFrom Renewed Strength at His Place Church: ${SITE_URL}#/devotions`, d.title); });
    if ($("#dvnew")) $("#dvnew").onclick = () => devoForm();
    $$("[data-dved]").forEach(b => b.onclick = () => devoForm(r.devotions.find(d => String(d.id) === b.dataset.dved)));
    $$("[data-dvdel]").forEach(b => b.onclick = async () => { if (!confirm("Delete this devotional?")) return; try { await api("admin_devotion_delete", { id: b.dataset.dvdel }); devoCache = null; routes.devotions(arg); } catch (e) { toast(e.message); } });
  };

  // ---------- Activity dashboard (admins) ----------
  function barChart(series, field, label, color) {
    const W = 340, H = 120, n = series.length, max = Math.max(1, ...series.map(d => d[field]));
    const gap = n > 40 ? 1 : 2, bw = Math.max(1.5, (W - gap * (n - 1)) / n);
    const fmt = d => new Date(d + "T12:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric" });
    const bars = series.map((d, i) => { const h = d[field] ? Math.max(3, d[field] / max * (H - 8)) : 0, x = i * (bw + gap);
      return `<g class="bhit" data-tip="${esc(fmt(d.day))}: ${d[field]} ${esc(label)}"><rect x="${x}" y="0" width="${bw + gap}" height="${H}" fill="transparent"/>${h ? `<path d="M${x} ${H}V${H - h + Math.min(4, bw / 2)}q0 -${Math.min(4, bw / 2)} ${Math.min(4, bw / 2)} -${Math.min(4, bw / 2)}h${Math.max(0, bw - 2 * Math.min(4, bw / 2))}q${Math.min(4, bw / 2)} 0 ${Math.min(4, bw / 2)} ${Math.min(4, bw / 2)}V${H}z" fill="${color}"/>` : ""}</g>`; }).join("");
    return `<div class="chart"><div class="row between tiny muted"><span>Most in a day: <b>${max}</b></span><span class="ctip" aria-live="polite"></span></div>
      <svg viewBox="0 0 ${W} ${H + 2}" preserveAspectRatio="none" role="img" aria-label="${esc(label)} per day"><line x1="0" y1="${H + 1}" x2="${W}" y2="${H + 1}" stroke="var(--line)" stroke-width="1"/>${bars}</svg>
      <div class="row between tiny muted"><span>${fmt(series[0].day)}</span><span>${fmt(series[n - 1].day)}</span></div></div>`;
  }
  // Takes the button's place for a week after a note goes out.
  const notedTag = q => `<span class="tiny muted" style="text-align:right;max-width:150px">Note sent ${fmtDate(q.noted)}. You can send another ${fmtDate(q.again)}.</span>`;
  function checkIn(btn) {
    const id = Number(btn.dataset.checkin), full = btn.dataset.name || "", first = full.trim().split(/\s+/)[0] || "friend";
    // People who haven't started yet get words that fit where they are, not "we've missed you."
    const notes = btn.dataset.step === "first" ? [
      `${first}, I saw you got your first one in. That's a big deal, and I'm proud of you. How did it go?`,
      `Way to go, ${first}! Getting started takes guts. How are you feeling after that one?`,
      `Hey ${first}, you did it. Rest up, drink some water, and let me know if anything felt off.`
    ] : btn.dataset.step === "pending" ? [
      `Hi ${first}, thanks for signing up. I'll look over your account soon. You don't have to wait on me, so go ahead and build your plan.`,
      `Hey ${first}, glad you're here. Before I approve you, would you tell me a little about yourself and how you heard about the app?`
    ] : btn.dataset.step === "plan" ? [
      `Hey ${first}, I'm glad you signed up. Setting up your plan only takes a few minutes, and the app walks you through it one step at a time.`,
      `Hi ${first}! Did one of the setup questions trip you up? Tell me which one and I'll help you through it.`,
      `${first}, there's no rush. Whenever you're ready, open the app and it'll take you right to where you left off.`
    ] : btn.dataset.step === "workout" ? [
      `Hey ${first}, your plan's all set. That first workout is the hardest one to start, so go easy, and stop whenever you need to.`,
      `Hi ${first}! If a whole workout sounds like a lot, open it and tap "Short on time?" for a 10 minute version. It counts.`,
      `${first}, does anything in your plan look like too much? Tell me and we'll change it together.`
    ] : Coach.checkins(first, true);
    modal(`<h2>Check in with ${esc(full)}</h2><p class="small muted">Pick one to start from, then make it yours. It'll come from you by name.</p>
      <div class="ckpick">${notes.map((t, i) => `<button class="btn small ghost block" data-ck="${i}" style="text-align:left;white-space:normal;margin-bottom:6px">${esc(t)}</button>`).join("")}</div>
      <label class="field"><span>Your note</span><textarea id="ckbody" maxlength="400">${esc(notes[0])}</textarea></label>
      <button class="btn primary block" id="cksend">Send</button>`, (bg, close) => {
      $$("[data-ck]", bg).forEach(b => b.onclick = () => { $("#ckbody", bg).value = notes[+b.dataset.ck]; $("#ckbody", bg).focus(); });
      $("#cksend", bg).onclick = async () => {
        const body = $("#ckbody", bg).value.trim(); if (body.length < 2) return toast("Write a short note first.");
        $("#cksend", bg).disabled = true;
        try { const r = await api("admin_checkin", { id, body }); close(); toast(r.via === "push" ? "Sent. It'll pop up on their phone." : "Sent by email."); btn.outerHTML = notedTag(r); }
        catch (e) { $("#cksend", bg).disabled = false; toast(e.message); }
      };
    });
  }
  const BROADCASTS = [
    ["Voice coach", "Your workouts can talk to you now", "Turn on Voice coach at the top of any workout. It calls out each exercise, reads a form tip, times your planks, and cheers you on so you can keep your phone down. Tap to pick the voice you like.", "voice"],
    ["Holiday game plan", "Your holiday game plan is ready", "Parties, travel, and cookies everywhere. Open the app for a holiday mode with 20 minute workouts and simple tips for church dinners, parties, and eating out. The goal is to keep moving, not to be perfect.", "holiday"],
    ["Finish setting up", "Finish setting up Renewed Strength", "Take two minutes to finish setting up. Open the app and follow the Get set up list on your Today screen. It helps your coach cheer you on.", "today"],
    ["New this week", "New in Renewed Strength", "Your coach got an upgrade. You'll now get notes on your milestones, a word after tough workouts, and help when the scale stalls. Open the app to take a look.", "today"]
  ];
  const ANN_LINKS = { today: ["#/today", "Today"], voice: ["#/settings/voice", "Voice coach settings"], holiday: ["#/holiday", "Holiday game plan"], food: ["#/food", "Food"], progress: ["#/log", "Progress"], partners: ["#/partners", "Partners"], library: ["#/library", "Library"] };
  function annNow() { try { const a = JSON.parse(localStorage.getItem("renewed.ann") || "null"); return a && a.id && S.settings.annSeen !== a.id ? a : null; } catch (e) { return null; } }
  // A reply to a note they sent, and the question of the month. Both leave Today once they're answered or read.
  function inbox() { try { const x = JSON.parse(localStorage.getItem("renewed.inbox") || "null"); return x && S.community.token && S.community.user && x.u === S.community.user.id ? x : {}; } catch (e) { return {}; } }
  function inboxDrop(k) { const x = inbox(); x[k] = null; try { localStorage.setItem("renewed.inbox", JSON.stringify(x)); } catch (e) { } }
  // While somebody waits to be approved, Today says so. Once they're in, it welcomes them and shows what just opened up.
  function approvedCard() {
    const u = S.community.user; if (!S.community.token || !u || u.suspended) return "";
    if (!isApproved()) {
      if (!S.settings.waiting) { S.settings.waiting = 1; save(); }
      return `<div class="card tight small" id="waitcard"><b>We got your sign up.</b> Dave or another admin will look it over soon${S.community.hasEmail ? ", and we'll email you when you're in" : ""}. You don't have to wait to work out.${S.community.hasEmail ? ` <a href="#/account">Check your email address</a>` : ""}</div>`;
    }
    if (!S.settings.waiting) return "";
    return `<div class="card glow" id="incard"><div class="vlabel">You've been approved</div><h3>You're in, ${esc(P().name || u.display)}</h3><p class="small">Partners, the forum, groups, and challenges are open to you now.</p><div id="inch"></div>
      <div class="row"><button class="btn grow" id="inpart">Find a partner</button><button class="btn ghost grow" id="inok">Got it</button></div></div>`;
  }
  // Anyone without an email on their account gets asked once in a while, since it may be the only way to reach them.
  function emailAsk() {
    if (!S.community.token || S.community.hasEmail === undefined || S.community.hasEmail || S.settings.emailAsk > Date.now() - 14 * 864e5) return "";
    return `<div class="card" id="askmail"><h3>What's your email?</h3><p class="small muted">We don't have one for you, so there's no way to tell you about your account, help if you forget your password, or send you a note.</p>
      <label class="field"><span>Email</span><input type="email" id="amail" maxlength="254" autocomplete="email" inputmode="email" placeholder="you@example.com"></label>
      <div class="row"><button class="btn primary grow" id="amgo">Save it</button><button class="btn ghost" id="amno">Not now</button></div></div>`;
  }
  function bindEmailAsk() {
    if (!$("#askmail")) return;
    const mc = mailWatch($("#amail"));
    $("#amno").onclick = () => { S.settings.emailAsk = Date.now(); save(); $("#askmail").remove(); };
    $("#amgo").onclick = async e => {
      const v = $("#amail").value.trim(), b = e.currentTarget; if (!v) return toast("Type your email first."); if (!mc.ok()) return;
      b.disabled = true;
      try { await api("set_email", { email: v }); S.community.hasEmail = 1; save(false); $("#askmail").remove(); toast("Saved. We just sent you an email to make sure it works."); } catch (x) { b.disabled = false; toast(x.message); }
    };
  }
  function bindApproved() {
    bindEmailAsk();
    if (!$("#incard")) return;
    const done = () => { S.settings.waiting = 0; save(); };
    $("#inok").onclick = () => { done(); render(); };
    $("#inpart").onclick = () => { done(); go("#/partners"); };
    loadChallenges().then(r => {
      const box = $("#inch"), c = r.challenges.filter(x => x.end >= r.today && !x.joined).sort((a, b) => a.start < b.start ? -1 : 1)[0]; if (!box || !c) return;
      box.innerHTML = `<p class="small"><b>${esc(c.title)}</b> ${c.waiting ? "starts once enough of us are in" : c.start > r.today ? `starts ${fmtDate(c.start)}` : "is going on right now"}, and we'd love to have you.</p><button class="btn primary block" id="injoin" style="margin-bottom:10px">${c.waiting ? "I'm in" : "Join the challenge"}</button>`;
      $("#injoin").onclick = async e => { const b = e.currentTarget; b.disabled = true; try { await api("challenge_join", { id: c.id }); c.joined = 1; c.people++; confetti(); box.innerHTML = `<div class="small cdin" style="margin:0 0 12px">${I.check}<span>You joined ${esc(c.title)}.</span></div>`; challengesToday(); joinedAsk(); } catch (x) { b.disabled = false; toast(x.message); } };
    }).catch(() => { /* the card still works without it */ });
  }
  function replyCard() {
    const nt = inbox().note;
    if (nt) return `<div class="card glow" id="notecard"><div class="vlabel">A note for you</div><h3>From ${esc(nt.from)}</h3><p style="white-space:pre-wrap">${esc(nt.body)}</p>
      <div class="row"><button class="btn primary grow" id="ntback">Write back</button><button class="btn ghost grow" id="ntok">Got it</button></div></div>`;
    const r = inbox().reply; if (!r) return "";
    return `<div class="card glow" id="replycard"><div class="vlabel">A reply for you</div><h3>${esc(r.from)} wrote you back</h3><p class="small muted">You wrote: "${esc(r.body.length > 90 ? r.body.slice(0, 87).trimEnd() + "..." : r.body)}"</p><p style="white-space:pre-wrap">${esc(r.reply)}</p>
      <div class="row"><button class="btn primary grow" id="rpok">Got it</button><button class="btn ghost grow" id="rpback">Write back</button></div></div>`;
  }
  function pollCard() {
    const q = inbox().poll; if (!q || S.settings.pollSkip === q.id) return "";
    return `<div class="card" id="pollcard"><div class="vlabel">One quick question</div><h3>${esc(q.question)}</h3><div class="pollopts">${q.options.map((o, i) => `<button class="btn" data-poll="${i}">${esc(o)}</button>`).join("")}</div>
      <div class="row between" style="margin-top:8px"><span class="tiny muted">Dave sees the totals, not who picked what.</span><button class="linkbtn small" id="pollskip">Skip</button></div></div>`;
  }
  function bindInbox() {
    const read = () => { inboxDrop("reply"); api("feedback_mine").catch(() => {}); };
    if ($("#rpok")) $("#rpok").onclick = () => { read(); $("#replycard").remove(); };
    if ($("#rpback")) $("#rpback").onclick = () => { read(); go("#/writeback"); };
    if ($("#ntback")) $("#ntback").onclick = () => go("#/writeback");
    if ($("#ntok")) $("#ntok").onclick = () => { inboxDrop("note"); api("note_get").catch(() => {}); render(); };
    if ($("#pollskip")) $("#pollskip").onclick = () => { S.settings.pollSkip = inbox().poll.id; save(); $("#pollcard").remove(); };
    $$("[data-poll]").forEach(b => b.onclick = async () => {
      const q = inbox().poll, all = $$("[data-poll]"); if (!q) return; all.forEach(x => x.disabled = true); b.classList.add("primary");
      try { await api("poll_answer", { id: q.id, choice: Number(b.dataset.poll) }); inboxDrop("poll"); buzz(20); toast("Got it. Thanks for weighing in."); setTimeout(() => { if ($("#pollcard")) $("#pollcard").remove(); }, 500); }
      catch (e) { all.forEach(x => x.disabled = false); b.classList.remove("primary"); toast(e.message); }
    });
  }
  function annCard() {
    const a = annNow(); if (!a) return "";
    const l = ANN_LINKS[a.link] || ANN_LINKS.today;
    return `<div class="card glow" id="anncard"><div class="vlabel">From Dave and the team</div><h3>${esc(a.title)}</h3><p class="small">${esc(a.body)}</p>
      <div class="row">${a.link && a.link !== "today" ? `<button class="btn primary grow" id="anngo">Show me</button>` : ""}<button class="btn ghost grow" id="annok">Got it</button></div></div>`;
  }
  function bindAnn() {
    const a = annNow(); if (!a) return;
    const seen = () => { S.settings.annSeen = a.id; save(); };
    if ($("#anngo")) $("#anngo").onclick = () => { seen(); go((ANN_LINKS[a.link] || ANN_LINKS.today)[0]); };
    if ($("#annok")) $("#annok").onclick = () => { seen(); render(); };
  }
  function broadcast() {
    modal(`<h2>Message everyone</h2><p class="small muted">Goes out as a notification to people with reminders on, and by email to people who only saved an email. Everyone also sees it as a card on their Today screen for two weeks, until they tap Got it. One message to everyone per day.</p>
      <div class="row wrap" style="gap:6px;margin-bottom:10px">${BROADCASTS.map((x, i) => `<button class="btn small ghost" data-bc="${i}">${esc(x[0])}</button>`).join("")}</div>
      <label class="field"><span>Title</span><input type="text" id="bct" maxlength="80" value="${esc(BROADCASTS[0][1])}"></label>
      <label class="field"><span>Message</span><textarea id="bcb" maxlength="300">${esc(BROADCASTS[0][2])}</textarea></label>
      <label class="field"><span>Tapping it opens</span><select id="bcl">${Object.entries(ANN_LINKS).map(([k, v]) => `<option value="${k}" ${k === BROADCASTS[0][3] ? "selected" : ""}>${esc(v[1])}</option>`).join("")}</select></label>
      <div class="banner info small" id="bcreach">Checking who it can reach...</div>
      <button class="btn primary block" id="bcsend" disabled>Send to everyone</button>`, async (bg, close) => {
      $$("[data-bc]", bg).forEach(b => b.onclick = () => { const x = BROADCASTS[+b.dataset.bc]; $("#bct", bg).value = x[1]; $("#bcb", bg).value = x[2]; $("#bcl", bg).value = x[3] || "today"; });
      let c;
      try {
        c = await api("admin_broadcast", { preview: 1, title: "x x", body: "x x" });
        $("#bcreach", bg).innerHTML = `This will reach <b>${c.push}</b> by notification and <b>${c.email}</b> by email, out of ${c.everyone} members.${c.none ? ` The other ${c.none} will see it on their Today screen the next time they open the app.` : ""}`;
        $("#bcsend", bg).disabled = !(c.push + c.email);
      } catch (e) { $("#bcreach", bg).textContent = e.message; }
      $("#bcsend", bg).onclick = async () => {
        const title = $("#bct", bg).value.trim(), body = $("#bcb", bg).value.trim();
        if (title.length < 2 || body.length < 2) return toast("Add a title and a message.");
        if (!confirm(`Send "${title}" to ${c.push + c.email} people now?`)) return;
        $("#bcsend", bg).disabled = true;
        try { const r = await api("admin_broadcast", { title, body, link: $("#bcl", bg).value }); close(); toast(`Sent. ${r.push} by notification, ${r.emailed} by email, and it's on everyone's Today screen.`); meAt = 0; refreshMe(); }
        catch (e) { $("#bcsend", bg).disabled = false; toast(e.message); }
      };
    });
  }
  routes.activity = async arg => {
    if (!(await communityReady("Activity", "admin"))) return;
    if (!S.community.user.admin) return go("#/partners");
    const days = [7, 30, 90].includes(+arg) ? +arg : 30;
    app.innerHTML = `${header("Activity", "How the app is being used", { back: "#/admin" })}${skel()}`;
    let r; try { r = await api("admin_activity", { days }); } catch (e) { app.innerHTML = `${header("Activity", "", { back: "#/admin" })}<div class="card">${esc(e.message)}</div>`; return; }
    if (!location.hash.startsWith("#/activity")) return;
    const n = v => Number(v).toLocaleString();
    const tile = (v, l, sub) => `<div class="stile"><b>${n(v)}</b><span>${esc(l)}</span>${sub ? `<em>${esc(sub)}</em>` : ""}</div>`;
    const lastN = `last ${days} days`;
    const since = r.tracking && r.tracking > r.start ? new Date(r.tracking + "T12:00:00").toLocaleDateString(undefined, { month: "long", day: "numeric" }) : null;
    app.innerHTML = `${header("Activity", "How the app is being used", { back: "#/admin" })}
      <div class="seg" style="margin-bottom:14px">${[7, 30, 90].map(v => `<a href="#/activity/${v}" class="${v === days ? "on" : ""}" role="button">${v} days</a>`).join("")}</div>
      ${since ? `<div class="banner info small">Daily app use, devotional reading, and sharing started counting on ${esc(since)}, so those numbers only cover the days since then. Workouts and posts go back further.</div>` : ""}
      <div class="card"><h3>People</h3><div class="stiles">
        ${tile(r.people.active, "used the app", lastN)}${tile(r.people.today, "on today")}${tile(r.people.members, "members")}
        ${tile(r.people.joined, "new sign ups", lastN)}${tile(r.people.signins, "sign ins", lastN)}${tile(r.people.reminders, "have reminders on")}</div>
        ${r.path ? `<p class="lbl" style="margin-top:14px">How far people get, since the start</p><div class="pathbars" id="path">${[["Signed up", r.path.joined], ["Built a plan", r.path.plan], ["Logged a first workout or walk", r.path.first], ["Made it to three", r.path.third]].map(([l, v]) => `<div class="pollres"><div class="row between small"><span>${l}</span><b>${n(v)}</b></div><div class="pollbar"><i style="width:${r.path.joined ? Math.round(v / r.path.joined * 100) : 0}%"></i></div></div>`).join("")}</div>${pathSays(r.path)}` : ""}
        ${r.people.pending ? `<p class="small" style="margin:10px 0 0"><a href="#/admin">${r.people.pending} sign up${r.people.pending > 1 ? "s" : ""} waiting for approval</a></p>` : ""}
        <p class="lbl" style="margin-top:14px">People who opened the app each day</p>${barChart(r.series, "active", "people", "var(--blue)")}</div>
      <div class="card"><h3>Exercise</h3><div class="stiles">
        ${tile(r.exercise.workouts, "workouts logged")}${tile(r.exercise.moves, "walks and cardio")}${tile(r.exercise.minutes, "cardio minutes")}
        ${tile(r.exercise.people, "people logging")}${tile(r.exercise.weighins, "weigh ins")}</div>
        <p class="lbl" style="margin-top:14px">Workouts, walks, and cardio logged each day</p>${barChart(r.series, "workouts", "logged", "var(--green)")}</div>
      ${r.food ? `<div class="card" id="foodact"><h3>Food and form check</h3><p class="tiny muted" style="margin:-4px 0 10px">Members only. Admins aren't counted.</p><div class="stiles">
        ${tile(r.food.people, "people used the food log")}${tile(r.food.entries, "foods logged")}${tile(r.food.menu, "people got menu help")}
        ${tile(r.food.photo, "people used plate or label photos")}${tile(r.food.describe, "people described a meal")}${tile(r.food.form, "people checked their form", FORM_EVERYONE ? "" : "only admins see it so far")}</div>
        ${r.food.from > r.start ? `<p class="tiny muted" style="margin:10px 0 0">Menu help, photos, described meals, form checks, and prayer walks started counting on ${esc(new Date(r.food.from + "T12:00:00").toLocaleDateString(undefined, { month: "long", day: "numeric" }))}.</p>` : ""}</div>` : ""}
      <div class="card"><h3>Devotionals</h3><div class="stiles">
        ${tile(r.faith.readers, "people opened Devotionals")}${r.faith.walkers != null ? tile(r.faith.walkers, "people took a prayer walk") : ""}${tile(r.faith.sharers, "people shared something")}${tile(r.faith.posts, "posted by the church")}</div>
        <p class="tiny muted" style="margin:10px 0 0">The daily devotional also shows on everyone's Today screen, so many people read it without opening the Devotionals page.</p></div>
      <div class="card"><h3>Community</h3><div class="stiles">
        ${tile(r.community.topics, "forum topics")}${tile(r.community.replies, "forum replies")}${tile(r.community.posts, "group posts")}
        ${tile(r.community.comments, "group comments")}${tile(r.community.msgs, "partner messages")}${tile(r.community.joined, "challenge sign ups")}
        ${tile(r.community.stories, "stories shared")}${tile(r.install, "people viewed install steps")}</div></div>
      <div class="card"><h3>Haven't been on in 2 weeks (${r.quiet.length})</h3>
        ${r.quiet.length ? `<p class="small muted" style="margin-top:-4px">A short note from you can mean a lot. Check in sends it as a notification, or by email if that's all they have. After you send one, there's a week's wait before the next.</p><ul class="list">${r.quiet.map(q => `<li class="row between" style="gap:10px"><div class="grow"><b class="small">${esc(q.display)}</b> <span class="tiny muted">@${esc(q.username)}</span><div class="tiny muted">Last on ${esc(ago(q.last_seen))}</div></div>${q.again ? notedTag(q) : q.push || q.email ? `<button class="btn small" data-checkin="${q.id}" data-name="${esc(q.display)}">Check in</button>` : `<span class="tiny muted" style="text-align:right;max-width:120px">No reminders or email yet</span>`}</li>`).join("")}</ul>` : `<p class="small muted" style="margin:0">Everyone's been on in the last two weeks.</p>`}</div>
      <p class="tiny muted">Counts are people and totals only. Nobody's weight, food, posts, or devotional reading shows by name here.</p>`;
    $$("[data-checkin]").forEach(b => b.onclick = () => checkIn(b));
    $$(".chart").forEach(c => { const tip = $(".ctip", c); $$(".bhit", c).forEach(g => { const show = () => { tip.textContent = g.dataset.tip; $$(".bhit.on", c).forEach(x => x.classList.remove("on")); g.classList.add("on"); }; g.addEventListener("mouseenter", show); g.addEventListener("click", show); }); });
  };

  // ---------- Church challenges ----------
  const METRIC = { workouts: ["Workouts", "workouts"], minutes: ["Active minutes", "active minutes"], days: ["Active days", "active days"], wins: ["Wins beyond the scale", "wins"], pounds: ["Pounds lost", "pounds lost"] };
  const fmtN = n => Number(n).toLocaleString(undefined, { maximumFractionDigits: 1 });
  // Bible journeys a challenge can follow. Every 20 active minutes the church logs moves everyone one mile.
  // Mile markers are approximate.
  const MIN_PER_MILE = 20;
  const JOURNEYS = {
    emmaus: { name: "The road to Emmaus", from: "Jerusalem", to: "Emmaus", miles: 7, stops: [
      [0, "Jerusalem", "Two followers head home, heavy hearted.", "Luke 24:13"],
      [2, "A stranger joins them", "Jesus himself drew near and walked with them.", "Luke 24:15"],
      [5, "Hearts burning", "He opened the Scriptures to them along the way.", "Luke 24:27, 32"],
      [7, "Emmaus", "Recognized in the breaking of the bread.", "Luke 24:30-31"]] },
    jericho: { name: "The Jericho road", from: "Jerusalem", to: "Jericho", miles: 15, stops: [
      [0, "Jerusalem", "Down the long road east.", "Luke 10:30"],
      [2, "Bethany", "Home of Mary, Martha and Lazarus.", "John 11:1, 18"],
      [8, "The Good Samaritan's road", "Go and do likewise.", "Luke 10:33-37"],
      [15, "Jericho", "Zacchaeus climbs a tree to see Jesus.", "Luke 19:1-4"]] },
    bethlehem: { name: "Nazareth to Bethlehem", from: "Nazareth", to: "Bethlehem", miles: 90, stops: [
      [0, "Nazareth", "Joseph and Mary set out for the census.", "Luke 2:4-5"],
      [25, "Down to the Jordan", "Following the river south.", "Luke 2:4"],
      [70, "Jericho", "The climb up toward Jerusalem begins.", "Luke 2:4"],
      [84, "Jerusalem", "Almost there.", "Micah 5:2"],
      [90, "Bethlehem", "Unto you is born this day a Savior.", "Luke 2:11"]] },
    damascus: { name: "The road to Damascus", from: "Jerusalem", to: "Damascus", miles: 135, stops: [
      [0, "Jerusalem", "Saul sets out with letters in hand.", "Acts 9:1-2"],
      [40, "Through Samaria", "The gospel was already spreading here.", "Acts 8:5"],
      [90, "Galilee", "Past the hills where Jesus taught.", "Acts 9:31"],
      [130, "A light from heaven", "Saul, Saul, why do you persecute me?", "Acts 9:3-4"],
      [135, "Damascus", "Scales fall from his eyes.", "Acts 9:17-18"]] }
  };
  function journeyMap(c) {
    const J = JOURNEYS[c.journey]; if (!J) return "";
    const miles = Math.min(J.miles, c.total / MIN_PER_MILE), f = miles / J.miles;
    // A gentle winding road. Points along it are found with the browser's path measuring once it's drawn.
    const d = "M14 70 C 70 20, 110 96, 170 58 S 260 18, 306 44";
    const next = J.stops.find(x => x[0] > miles), last = [...J.stops].reverse().find(x => x[0] <= miles);
    return `<div class="journey" data-jf="${f.toFixed(4)}" data-stops="${J.stops.map(x => (x[0] / J.miles).toFixed(4)).join(",")}">
      <svg viewBox="0 0 320 100" role="img" aria-label="${esc(J.name)}: the group is ${fmtN(Math.round(miles * 10) / 10)} of ${J.miles} miles along">
        <path class="jroad" d="${d}"/><path class="jdone" d="${d}" pathLength="1" style="stroke-dasharray:${f} 1"/>
        <g class="jstops"></g><g class="jme"><circle r="9"/><circle class="jpulse" r="9"/></g>
      </svg>
      <div class="row between tiny muted"><span>${esc(J.from)}</span><span>${esc(J.to)}</span></div>
      <div class="jstat"><b>${fmtN(Math.round(miles * 10) / 10)}</b><span>of ${J.miles} miles together</span></div>
      ${last ? `<div class="jstop"><span class="pill green">${miles >= J.miles ? "Arrived" : "Passed"}</span> <b>${esc(last[1])}.</b> ${esc(last[2])} <span class="muted">${esc(last[3])}</span></div>` : ""}
      ${next ? `<div class="tiny muted" style="margin-top:6px">Next stop: ${esc(next[1])}, ${fmtN(Math.ceil((next[0] - miles) * 10) / 10)} miles ahead. That's ${fmtN(Math.ceil((next[0] - miles) * MIN_PER_MILE))} more active minutes from everyone together.</div>` : ""}
    </div>`;
  }
  // Places the stop dots and the marker on the road after the card is in the page.
  function placeJourneys(root = document) {
    $$(".journey", root).forEach(el => {
      const svg = $("svg", el), road = $(".jroad", el); if (!road || !road.getTotalLength) return;
      const len = road.getTotalLength(), at = f => road.getPointAtLength(Math.max(0, Math.min(1, f)) * len);
      const f = Number(el.dataset.jf) || 0;
      $(".jstops", svg).innerHTML = el.dataset.stops.split(",").map(Number).map(s => { const p = at(s); return `<circle class="${s <= f + 1e-6 ? "on" : ""}" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="5"/>`; }).join("");
      const p = at(f); $(".jme", svg).setAttribute("transform", `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`);
    });
  }
  function challengeCard(c, today, compact) {
    if (c.waiting) return waitingCard(c);
    const pct = c.goal ? Math.min(100, Math.round(c.total / c.goal * 100)) : 0, upcoming = c.start > today, ended = c.end < today;
    const left = Math.round((new Date(c.end + "T12:00:00") - new Date(today + "T12:00:00")) / 864e5);
    return `<div class="card challenge${c.joined ? " joined" : ""}"><div class="row between"><span class="pill ${ended ? "" : upcoming ? "gold" : "green"}">${ended ? "Ended" : upcoming ? "Starts " + fmtDate(c.start) : left === 0 ? "Last day" : left + " day" + (left > 1 ? "s" : "") + " left"}</span><span class="tiny muted">${fmtDate(c.start)} to ${fmtDate(c.end)}</span></div>
      <h3 style="margin-top:10px">${esc(c.title)}</h3>${!compact && c.body ? `<p class="small">${esc(c.body)}</p>` : ""}
      ${JOURNEYS[c.journey] ? journeyMap(c) : c.total == null ? `<p class="small muted">The total shows up once three people are in, so nobody's own numbers get out.</p>` : `<div class="chtotal"><b>${fmtN(c.total)}</b><span>${esc(METRIC[c.metric][1])}${c.goal ? " of " + fmtN(c.goal) : ""} together</span></div>
      ${c.goal ? `<div class="bar"><i style="width:${pct}%"></i></div>` : ""}`}
      <div class="row between small" style="margin-top:8px"><span class="muted">${c.people} ${c.people === 1 ? "person" : "people"} in</span>${c.joined ? `<span>Your part: <b>${JOURNEYS[c.journey] ? fmtN(Math.round(c.mine / MIN_PER_MILE * 10) / 10) + " miles" : fmtN(c.mine)}</b></span>` : ""}</div>
      ${compact ? "" : `<div class="row" style="margin-top:10px">${ended ? "" : c.joined ? `<button class="btn small ghost grow" data-chleave="${c.id}">Leave</button>` : `<button class="btn small primary grow" data-chjoin="${c.id}">Join in</button>`}${S.community.user && S.community.user.admin ? `<button class="btn small ghost" data-ched="${c.id}">Edit</button><button class="btn small ghost danger" data-chdel="${c.id}">Delete</button>` : ""}</div>`}</div>`;
  }
  // Up with no date yet. People say they're in, and an admin starts it when there's enough of them.
  function waitingCard(c) {
    const J = JOURNEYS[c.journey], adm = S.community.user && S.community.user.admin;
    return `<div class="card challenge${c.joined ? " joined" : ""}"><div class="row between"><span class="pill gold">Who's in?</span><span class="tiny muted">${c.days} days once we start</span></div>
      <h3 style="margin-top:10px">${esc(c.title)}</h3>${c.body ? `<p class="small">${esc(c.body)}</p>` : ""}
      <p class="small">${J ? `${esc(J.from)} to ${esc(J.to)}, ${J.miles} miles together. ` : ""}We'll start once enough of us are in.</p>
      <div class="chtotal"><b>${c.people}</b><span>${c.people === 1 ? "person is in" : "people are in"}${adm && c.want ? `. You wanted ${c.want}.` : ""}</span></div>
      ${c.joined ? `<div class="small cdin">${I.check}<span>You're in. We'll show the start date here and on your Today screen.</span></div>` : ""}
      ${adm ? `<button class="btn primary block" data-chstart="${c.id}" style="margin-top:12px">Pick a start date</button>` : ""}
      <div class="row" style="margin-top:10px">${c.joined ? `<button class="btn small ghost grow" data-chleave="${c.id}">Never mind</button>` : `<button class="btn small ${adm ? "" : "primary "}grow" data-chjoin="${c.id}">I'm in</button>`}${adm ? `<button class="btn small ghost" data-ched="${c.id}">Edit</button><button class="btn small ghost danger" data-chdel="${c.id}">Delete</button>` : ""}</div></div>`;
  }
  function startForm(c, today) {
    const next = new Date(today + "T12:00:00"); next.setDate(next.getDate() + 1);
    modal(`<h2>Start ${esc(c.title)}</h2><p class="small muted">${c.people} ${c.people === 1 ? "person is" : "people are"} in. Others can still join after it starts.</p>
      <div class="twocol"><label class="field"><span>First day</span><input type="date" id="sts" min="${today}" value="${isoOf(next)}"></label><label class="field"><span>How many days</span><input type="number" id="std" min="7" max="366" inputmode="numeric" value="${c.days}"></label></div>
      <p class="small" id="ste"></p>
      <button class="btn primary block" id="stgo">Start it and tell everyone</button><p class="tiny muted" style="margin:8px 0 0">Everyone with reminders on hears about it as soon as you tap this.</p>`, (bg, close) => {
      const show = () => { const v = $("#sts", bg).value, n = Number($("#std", bg).value); if (!v || !(n >= 7)) return $("#ste", bg).textContent = ""; const e = new Date(v + "T12:00:00"); e.setDate(e.getDate() + n - 1); $("#ste", bg).textContent = `The last day is ${fmtDate(isoOf(e))}.`; };
      $("#sts", bg).onchange = $("#std", bg).oninput = show; show();
      $("#stgo", bg).onclick = async e => { const b = e.currentTarget, start = $("#sts", bg).value, days = Number($("#std", bg).value); if (!start) return toast("Pick a start date."); if (!(days >= 7 && days <= 366)) return toast("Pick 7 to 366 days."); b.disabled = true;
        try { await api("admin_challenge_start", { id: c.id, start, days }); close(); chCache = null; confetti(); toast(start === today ? "It's on. Everyone with reminders on just heard." : `It's set for ${fmtDate(start)}. Everyone with reminders on just heard.`); routes.challenges(); } catch (x) { b.disabled = false; toast(x.message); } };
    });
  }
  function challengeForm(c = {}) {
    const t = todayISO(), month = isoOf(new Date(Date.now() + 30 * 864e5));
    modal(`<h2>${c.id ? "Edit challenge" : "Start a challenge"}</h2><p class="small muted">Everyone who joins adds to one shared total. Nobody's own numbers are shown to anyone else.</p>
      <label class="field"><span>Name</span><input type="text" id="cht" maxlength="80" value="${esc(c.title || "")}" placeholder="Renewed in January"></label>
      <label class="field"><span>Make it a journey (optional)</span><select id="chj"><option value="">No, just count a total</option>${Object.entries(JOURNEYS).map(([k, j]) => `<option value="${k}" ${c.journey === k ? "selected" : ""}>${esc(j.name)}, ${j.miles} miles</option>`).join("")}</select></label>
      <p class="tiny muted" id="chjn">Every ${MIN_PER_MILE} active minutes anyone logs moves the whole group one mile down the road, with stops from Scripture along the way.</p>
      <div id="chplain"><label class="field"><span>What it counts</span><select id="chm">${Object.entries(METRIC).map(([k, v]) => `<option value="${k}" ${c.metric === k ? "selected" : ""}>${v[0]}</option>`).join("")}</select></label>
      <label class="field"><span>Church goal (optional)</span><input type="number" id="chg" min="0" inputmode="numeric" value="${c.goal || ""}" placeholder="1000"></label></div>
      ${c.id ? "" : `<label class="field"><span>When does it start?</span><select id="chw"><option value="1">When enough people are in</option><option value="">On a date I pick now</option></select></label>`}
      <div id="chdates"><div class="twocol"><label class="field"><span>Starts</span><input type="date" id="chs" value="${c.waiting ? t : c.start || t}"></label><label class="field"><span>Ends</span><input type="date" id="che" value="${c.waiting ? month : c.end || month}"></label></div></div>
      <div id="chwait"><div class="twocol"><label class="field"><span>How many days</span><input type="number" id="chdays" min="7" max="366" inputmode="numeric" value="${c.waiting ? c.days : 30}"></label><label class="field"><span>Tell me when this many are in</span><input type="number" id="chwant" min="0" max="5000" inputmode="numeric" value="${c.waiting ? c.want || "" : 10}"></label></div><p class="tiny muted">People can say they're in right away. You'll get a notification at that number if your reminders are on, and you can start any time you want, even before then.</p></div>
      <label class="field"><span>A few words to rally people (optional)</span><textarea id="chb" maxlength="1000" rows="3">${esc(c.body || "")}</textarea></label>
      <p class="tiny muted">Pounds lost counts each person's change from their last weigh in before the start to their latest one before the end. Only the total shows.</p>
      <button class="btn primary block" id="chsave">${c.id ? "Save changes" : "Start it and tell everyone"}</button>`, (bg, close) => {
      const jSync = () => { const j = JOURNEYS[$("#chj", bg).value]; $("#chplain", bg).hidden = !!j; $("#chjn", bg).hidden = !j; if (j && !$("#cht", bg).value.trim()) $("#cht", bg).value = j.name; };
      $("#chj", bg).onchange = jSync; jSync();
      const wait = () => c.id ? !!c.waiting : !!$("#chw", bg).value, wSync = () => { $("#chdates", bg).hidden = wait(); $("#chwait", bg).hidden = !wait(); if (!c.id) $("#chsave", bg).textContent = wait() ? "Ask who's in" : "Start it and tell everyone"; };
      if ($("#chw", bg)) $("#chw", bg).onchange = wSync; wSync();
      $("#chsave", bg).onclick = async () => { try { await api("admin_challenge_save", { id: c.id, journey: $("#chj", bg).value, title: $("#cht", bg).value, metric: $("#chm", bg).value, goal: $("#chg", bg).value, start: $("#chs", bg).value, end: $("#che", bg).value, body: $("#chb", bg).value, waiting: wait() ? 1 : 0, days: $("#chdays", bg).value, want: $("#chwant", bg).value }); close(); chCache = null; toast(c.id ? "Saved." : wait() ? "It's up. Everyone with reminders on just got asked." : "It's live. Everyone with reminders on just heard about it."); routes.challenges(); } catch (e) { toast(e.message); } };
    });
  }
  routes.challenges = async () => {
    if (!(await communityReady("Challenges", "challenges"))) return;
    let r; try { r = await api("challenges"); } catch (e) { app.innerHTML = `${header("Challenges")}${commTabs("challenges")}<div class="card">${esc(e.message)}</div>`; return; }
    const live = r.challenges.filter(c => c.end >= r.today), past = r.challenges.filter(c => c.end < r.today);
    app.innerHTML = `${header("Challenges", "Stronger together")}${commTabs("challenges")}${walkLink}
      ${r.admin ? `<button class="btn primary block" id="chnew" style="margin-bottom:14px">${I.plus} Start a challenge</button>` : ""}
      ${live.length ? live.map(c => challengeCard(c, r.today)).join("") : `<div class="card"><h3>No challenge running right now</h3><p class="small muted" style="margin:0">${r.admin ? "When the church is ready, start one here. Everyone who joins adds to one shared total." : "When the church starts one, it'll show up here and you'll get a heads up if reminders are on."}</p></div>`}
      ${live.some(c => !c.waiting) && !S.mile && strengthCount() < 3 ? `<button class="card tight gtrow" data-gt="mile" style="--hue:var(--h-green)"><span class="pic">${I.walk}</span><span class="grow"><b>New to this?</b><span class="tiny muted">Start with short, easy walks. Every minute counts.</span></span><i class="chev"></i></button>` : ""}
      ${past.length ? `<p class="lbl">Recently finished</p>${past.map(c => challengeCard(c, r.today)).join("")}` : ""}
      <p class="tiny muted">Challenges count what you log in the app between the start and end dates. Only the group total and your own part show. Nobody sees anyone else's numbers.</p>`;
    if ($("#chnew")) $("#chnew").onclick = () => challengeForm();
    $$("[data-chjoin]").forEach(b => b.onclick = async () => { try { await api("challenge_join", { id: b.dataset.chjoin }); chCache = null; confetti(); routes.challenges(); const w = r.challenges.some(c => String(c.id) === b.dataset.chjoin && c.waiting); if (!(await joinedAsk())) toast(w ? "You're in. Watch for the start date." : "You're in. Everything you log counts toward the church total."); } catch (e) { toast(e.message); } });
    $$("[data-chleave]").forEach(b => b.onclick = async () => { if (!confirm("Leave this challenge?")) return; try { await api("challenge_leave", { id: b.dataset.chleave }); chCache = null; routes.challenges(); } catch (e) { toast(e.message); } });
    $$("[data-chstart]").forEach(b => b.onclick = () => startForm(r.challenges.find(c => String(c.id) === b.dataset.chstart), r.today));
    $$("[data-ched]").forEach(b => b.onclick = () => challengeForm(r.challenges.find(c => String(c.id) === b.dataset.ched)));
    $$("[data-chdel]").forEach(b => b.onclick = async () => { if (!confirm("Delete this challenge for everyone?")) return; try { await api("admin_challenge_delete", { id: b.dataset.chdel }); chCache = null; routes.challenges(); } catch (e) { toast(e.message); } });
    placeJourneys(app);
  };
  let chCache = null, chAt = 0;

  // ---------- Walks together, in person ----------
  let wkCache = null, wkAt = 0;
  const walkLink = `<a class="card tight row between wklink" href="#/walks"><span class="wkic">${I.walk}</span><span class="grow"><b>Walk together</b><span class="tiny muted" style="display:block">Meet up in person</span></span><i class="chev"></i></a>`;
  const walkDate = at => new Date(at * 1000).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
  const walkTime = at => new Date(at * 1000).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  function walkCard(w, admin) {
    const on = !!w.me, begun = w.at * 1000 <= Date.now(), others = w.going - w.me, d = new Date(w.at * 1000);
    const count = !w.going ? "Be the first to say you're coming." : on && !others ? "You're in. Know somebody who'd come along?" : on ? `You and ${others} ${others === 1 ? "other" : "others"} are coming.` : `${w.going} ${w.going === 1 ? "person is" : "people are"} coming.`;
    return `<div class="card wkcard${w.cancelled ? " off" : ""}"><div class="wktop"><div class="wkday"><span>${d.toLocaleDateString("en-US", { month: "short" })}</span><b>${d.getDate()}</b></div><div class="grow"><h3>${esc(w.title)}</h3><p class="small muted">${walkDate(w.at)} at ${walkTime(w.at)}</p></div></div>
      ${w.cancelled ? `<div class="banner warn small" style="margin:12px 0 0">This walk was called off.</div>` : `<p class="small" style="margin:12px 0 0"><b>${esc(w.place)}</b> <a class="nowrap" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(w.place)}">Open map</a></p>
      ${w.note ? `<p class="small" style="margin:6px 0 0">${esc(w.note).replace(/\n/g, "<br>")}</p>` : ""}
      <button class="btn ${on ? "" : "primary"} block" data-wkgo="${w.id}" data-on="${on ? 1 : 0}" style="margin-top:12px">${on ? `${I.check} I'm coming` : "I'm coming"}</button>
      ${on ? `<p class="tiny muted" style="margin:6px 0 0;text-align:center">Tap again if you can't make it.</p>` : ""}
      ${begun && on ? `<button class="btn ghost block" data-wklog style="margin-top:8px">Log this walk</button>` : ""}
      ${w.going ? `<details class="tips" style="margin-top:12px"><summary>${count}</summary><div class="in small">${w.names.map(esc).join(", ")}${w.going > w.names.length ? `, and ${w.going - w.names.length} more` : ""}</div></details>` : `<p class="small muted" style="margin:10px 0 0">${count}</p>`}`}
      ${admin && !w.cancelled && !begun ? `<div class="row wrap" style="gap:8px;margin-top:12px"><button class="btn small ghost grow" data-wked="${w.id}">Edit</button><button class="btn small ghost grow" data-wkoff="${w.id}">Call it off</button></div>` : ""}</div>`;
  }
  routes.walks = async () => {
    if (!(await communityReady("Walk together", "challenges"))) return;
    const top = header("Walk together", "Meet up in person", { back: "#/challenges" });
    let r; try { r = await api("walks"); wkCache = r; wkAt = Date.now(); } catch (e) { app.innerHTML = `${top}<div class="card">${esc(e.message)}</div>`; return; }
    app.innerHTML = `${top}${r.admin ? `<button class="btn primary block" id="wknew" style="margin-bottom:14px">${I.plus} Plan a walk</button>` : ""}
      ${r.walks.length ? r.walks.map(w => walkCard(w, r.admin)).join("") : `<div class="card"><h3>No walks planned yet</h3><p class="small muted" style="margin:0">${r.admin ? "Pick a time and a place, and everyone hears about it." : "When one's on the calendar, it'll show up here. You'll get a heads up too if reminders are on."}</p></div>`}
      <p class="tiny muted">Go at your own pace, and bring water. Approved members can see where the walk is and who's coming.</p>`;
    if ($("#wknew")) $("#wknew").onclick = () => walkForm();
    $$("[data-wkgo]").forEach(b => b.onclick = async () => { const on = b.dataset.on !== "1"; b.disabled = true; try { await api("walk_go", { id: Number(b.dataset.wkgo), on }); wkCache = null; if (on) { confetti(); buzz(30); } toast(on ? "See you there." : "Thanks for letting us know. Catch the next one."); routes.walks(); } catch (e) { b.disabled = false; toast(e.message); } });
    $$("[data-wklog]").forEach(b => b.onclick = () => logActivity());
    $$("[data-wked]").forEach(b => b.onclick = () => walkForm(r.walks.find(w => String(w.id) === b.dataset.wked)));
    $$("[data-wkoff]").forEach(b => b.onclick = async () => { if (!confirm("Call off this walk? Everyone who's coming gets told.")) return; try { await api("admin_walk_cancel", { id: Number(b.dataset.wkoff) }); wkCache = null; toast("Called off. We let them know."); routes.walks(); } catch (e) { toast(e.message); } });
  };
  function walkForm(w = {}) {
    const two = n => String(n).padStart(2, "0"), d = w.at ? new Date(w.at * 1000) : (() => { const x = new Date(); x.setDate(x.getDate() + ((6 - x.getDay() + 7) % 7 || 7)); x.setHours(9, 0, 0, 0); return x; })();
    modal(`<h2>${w.id ? "Edit the walk" : "Plan a walk"}</h2>
      <label class="field"><span>Name</span><input type="text" id="wkt" maxlength="60" value="${esc(w.title || "")}" placeholder="Saturday morning walk"></label>
      <div class="twocol"><label class="field"><span>Day</span><input type="date" id="wkd" value="${isoOf(d)}" min="${todayISO()}"></label><label class="field"><span>Time</span><input type="time" id="wkh" value="${two(d.getHours())}:${two(d.getMinutes())}"></label></div>
      <label class="field"><span>Where to meet</span><input type="text" id="wkp" maxlength="120" value="${esc(w.place || "")}" placeholder="Place name and address"></label>
      <label class="field"><span>Anything people should know (optional)</span><textarea id="wkn" maxlength="400" rows="3" placeholder="How far, parking, strollers welcome">${esc(w.note || "")}</textarea></label>
      <button class="btn primary block" id="wksave">${w.id ? "Save changes" : "Post it and tell everyone"}</button><p class="tiny muted" style="margin:8px 0 0">${w.id ? "If you change the time or place, everyone who's coming gets told." : "People who say they're coming get a reminder a few hours ahead."}</p>`, (bg, close) => {
      $("#wksave", bg).onclick = async () => {
        const at = new Date(`${$("#wkd", bg).value}T${$("#wkh", bg).value}`); if (isNaN(at)) return toast("Pick a day and time.");
        const b = $("#wksave", bg); b.disabled = true; let tz = ""; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e) { /* the server has a default */ }
        try { await api("admin_walk_save", { id: w.id, title: $("#wkt", bg).value, place: $("#wkp", bg).value, note: $("#wkn", bg).value, at: at.toISOString(), tz }); wkCache = null; close(); toast(w.id ? "Saved." : "It's posted. Everyone with reminders on just heard about it."); routes.walks(); } catch (e) { b.disabled = false; toast(e.message); }
      };
    });
  }
  // The next walk shows on Today for two weeks ahead, until they say no thanks.
  async function walksToday() {
    if (!$("#wtoday") || !S.community.token || !isApproved() || !navigator.onLine) return;
    try {
      if (!wkCache || Date.now() - wkAt > 300000) { wkCache = await api("walks"); wkAt = Date.now(); }
      const now = Date.now() / 1000, w = wkCache.walks.find(x => x.at > now - 3600 && x.at < now + 14 * 86400 && (x.cancelled ? x.me : true) && String(S.settings.walkSeen) !== x.id + (x.cancelled ? "x" : "")), box = $("#wtoday");
      if (!w || !box) return;
      const day = isoOf(new Date(w.at * 1000)), when = day === todayISO() ? "Today" : day === plusDays(todayISO(), 1) ? "Tomorrow" : walkDate(w.at);
      box.innerHTML = `<div class="card tight wktoday"><a class="row between" href="#/walks"><span class="wkic">${I.walk}</span><span class="grow"><b>${esc(w.title)}</b><span class="tiny muted" style="display:block">${w.cancelled ? "This walk was called off." : `${when} at ${walkTime(w.at)}${w.me ? ". You're coming." : ""}`}</span></span><i class="chev"></i></a>
        ${w.me && !w.cancelled ? "" : `<div class="row wrap" style="gap:8px;margin-top:10px">${w.cancelled ? "" : `<button class="btn small primary grow" id="wtgo">I'm coming</button>`}<button class="btn small ghost grow" id="wtno">${w.cancelled ? "Got it" : "Not this time"}</button></div>`}</div>`;
      if ($("#wtgo")) $("#wtgo").onclick = async e => { e.target.disabled = true; try { await api("walk_go", { id: w.id, on: true }); w.me = 1; w.going++; confetti(); toast("See you there."); walksToday(); } catch (x) { e.target.disabled = false; toast(x.message); } };
      if ($("#wtno")) $("#wtno").onclick = () => { S.settings.walkSeen = w.id + (w.cancelled ? "x" : ""); save(); box.innerHTML = ""; walksToday(); };
    } catch (e) { /* quiet on Today */ }
  }
  let chBusy = null;
  async function loadChallenges() {
    if (chCache && Date.now() - chAt < 300000) return chCache;
    if (!chBusy) chBusy = api("challenges").then(r => { chAt = Date.now(); return (chCache = r); }).finally(() => { chBusy = null; });
    return chBusy;
  }
  const daysTo = (a, b) => Math.round((new Date(b + "T12:00:00") - new Date(a + "T12:00:00")) / 864e5);
  // A challenge that hasn't started yet: how many days are left, and a way to join early.
  function countdownCard(c, today) {
    if (c.waiting) return `<div class="card cdown"><a class="row" href="#/challenges"><span class="cdn"><b>${c.people}</b><span>in</span></span><span class="grow"><b>${esc(c.title)}</b><span class="small muted" style="display:block">We'll start this challenge once enough of us are in.</span></span><i class="chev"></i></a>
      ${c.joined ? `<div class="small cdin">${I.check}<span>You're in. Know somebody who'd do this with you?</span></div>` : `<div class="row" style="gap:8px;margin-top:12px"><button class="btn small primary grow" id="cdjoin">I'm in</button><button class="btn small ghost grow" id="cdno">Not this time</button></div>`}</div>`;
    const n = daysTo(today, c.start), J = JOURNEYS[c.journey], day = new Date(c.start + "T12:00:00").toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
    return `<div class="card cdown"><a class="row" href="#/challenges"><span class="cdn"><b>${n}</b><span>${n === 1 ? "day" : "days"}</span></span><span class="grow"><b>${esc(c.title)}</b><span class="small muted" style="display:block">${n === 1 ? "Starts tomorrow" : `Starts ${day}`}${J ? `. ${J.miles} miles together as a church` : ""}.</span></span><i class="chev"></i></a>
      ${c.joined ? `<div class="small cdin">${I.check}<span>You're in${c.people > 1 ? `, along with ${c.people - 1} ${c.people === 2 ? "other person" : "other people"}` : ""}.</span></div>`
        : `<div class="row" style="gap:8px;margin-top:12px"><button class="btn small primary grow" id="cdjoin">Join in</button><button class="btn small ghost grow" id="cdno">Not this time</button></div>${c.people > 0 ? `<p class="tiny muted" style="margin:8px 0 0;text-align:center">${c.people} ${c.people === 1 ? "person is" : "people are"} in so far.</p>` : ""}`}</div>`;
  }
  async function challengesToday() {
    const box = $("#ctoday"); if (!box || !S.community.token || !isApproved() || !navigator.onLine) return;
    try {
      const r = await loadChallenges(), live = r.challenges.filter(c => c.end >= r.today && c.start <= r.today);
      if (!$("#ctoday")) return;
      const soon = r.challenges.filter(c => c.start > r.today && (c.waiting || daysTo(r.today, c.start) <= 21) && (c.joined || S.settings.chSkip !== c.id)).sort((a, b) => a.start < b.start ? -1 : 1)[0];
      const next = soon ? countdownCard(soon, r.today) : "", mine = live.find(c => c.joined), c = mine || live[0];
      box.innerHTML = next + (!c ? "" : mine ? `<a href="#/challenges" style="display:block;text-decoration:none;color:inherit">${challengeCard(c, r.today, true)}</a>`
        : `<a class="banner info small" style="display:block;text-decoration:none;color:inherit" href="#/challenges"><b>${esc(c.title)}</b> is going on right now. ${c.people} ${c.people === 1 ? "person is" : "people are"} in. Tap to join.</a>`);
      placeJourneys(box);
      if ($("#cdjoin")) $("#cdjoin").onclick = async e => { const b = e.currentTarget; b.disabled = true; try { await api("challenge_join", { id: soon.id }); if (!soon.joined) { soon.joined = 1; soon.people++; } confetti(); challengesToday(); if (!(await joinedAsk())) toast(soon.waiting ? "You're in. Watch for the start date." : `You're in. It starts ${fmtDate(soon.start)}.`); } catch (x) { b.disabled = false; toast(x.message); } };
      if ($("#cdno")) $("#cdno").onclick = () => { S.settings.chSkip = soon.id; save(); challengesToday(); };
    } catch (e) { /* quiet on Today */ }
  }

  // ---------- Getting it on the home screen ----------
  function installSteps() {
    const k = devKind();
    const short = k === "ios" ? `<ol class="small steps"><li>Open this page in <b>Safari</b>.</li><li>Tap <b>Share</b>. If you don't see it, tap the three dots first.</li><li>Tap <b>Add to Home Screen</b>, then <b>Add</b>.</li></ol>`
      : k === "android" ? `<ol class="small steps"><li>Open this page in <b>Chrome</b>.</li><li>Tap the <b>three dots</b> in the top corner.</li><li>Tap <b>Install app</b> or <b>Add to Home screen</b>.</li></ol>`
      : `<p class="small muted" style="margin:0 0 4px">On a phone, open hpcchurch.church/fit and add it to your home screen. On a computer, Chrome and Edge show an install button in the address bar.</p>`;
    return short + `<a class="btn block" href="#/install" style="margin-top:10px">Show me with pictures</a>`;
  }
  const devKind = () => { const ua = navigator.userAgent; return /iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1) ? "ios" : /android/i.test(ua) ? "android" : "desktop"; };

  // ---------- Install guide with pictures ----------
  // Simple drawings of each screen. The glowing ring shows what to tap.
  const RING = (cx, cy, r = 17) => `<circle class="tapring" cx="${cx}" cy="${cy}" r="${r}"/><circle class="tapdot" cx="${cx}" cy="${cy}" r="${r - 8}"/>`;
  const SHARE_GLYPH = (cx, cy, c = "#3b82f6") => `<g fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M${cx} ${cy - 9}v11M${cx - 4} ${cy - 5}l4-4 4 4"/><path d="M${cx - 4} ${cy - 2}h-3v10h14v-10h-3"/></g>`;
  const APPICON = (x, y, s) => `<image href="icons/icon-192.png" x="${x}" y="${y}" width="${s}" height="${s}" style="clip-path:inset(0 round ${s * .22}px)"/>`;
  function phone(inner, opts = {}) {
    return `<svg class="phone" viewBox="0 0 180 340" role="img" aria-label="${esc(opts.label || "")}"><rect x="4" y="4" width="172" height="332" rx="28" fill="#111418" stroke="#3a3f47" stroke-width="3"/>
      <rect x="12" y="14" width="156" height="312" rx="20" fill="${opts.bg || "#f4f5f7"}"/><rect x="66" y="20" width="48" height="12" rx="6" fill="#111418"/>${inner}</svg>`;
  }
  const page = (y0 = 50) => `<rect x="24" y="${y0}" width="132" height="54" rx="10" fill="#e3e6ea"/><rect x="24" y="${y0 + 64}" width="90" height="10" rx="5" fill="#d5d9de"/><rect x="24" y="${y0 + 82}" width="120" height="10" rx="5" fill="#d5d9de"/><rect x="24" y="${y0 + 100}" width="104" height="10" rx="5" fill="#d5d9de"/>`;
  const SHOTS = {
    ios: [
      ["Open it in Safari", "Go to <b>hpcchurch.church/fit</b> in Safari, the compass app. Safari works best for this on iPhone.",
        phone(`${page()}<rect x="12" y="270" width="156" height="56" rx="0" fill="#e9ebef"/><rect x="28" y="282" width="124" height="26" rx="13" fill="#fff" stroke="#cfd3d9"/><text x="90" y="299" font-size="9.5" text-anchor="middle" fill="#333" font-family="sans-serif">hpcchurch.church/fit</text>`, { label: "Safari with the address bar at the bottom" })],
      ["Tap the Share button", "It's a square with an arrow pointing up. On newer iPhones, tap the <b>three dots</b> at the bottom first, then <b>Share</b>.",
        phone(`${page()}<rect x="12" y="262" width="156" height="64" fill="#e9ebef"/><rect x="22" y="270" width="136" height="20" rx="10" fill="#fff" stroke="#cfd3d9"/><text x="90" y="284" font-size="8.5" text-anchor="middle" fill="#666" font-family="sans-serif">hpcchurch.church</text>
          <g fill="#3b82f6"><path d="M32 306l-6 6 6 6" stroke="#3b82f6" stroke-width="2" fill="none" stroke-linecap="round"/></g>${SHARE_GLYPH(90, 310)}<g fill="#3b82f6"><circle cx="140" cy="310" r="2"/><circle cx="147" cy="310" r="2"/><circle cx="154" cy="310" r="2"/></g>${RING(90, 310)}`, { label: "The Share button at the bottom of Safari" })],
      ["Tap Add to Home Screen", "Scroll down the list until you see it. If it's not there, tap <b>View More</b> or <b>Edit Actions</b>.",
        phone(`<rect x="12" y="14" width="156" height="312" rx="20" fill="#9aa0a8"/><rect x="12" y="110" width="156" height="216" rx="18" fill="#f4f5f7"/>
          ${[["Copy", 140], ["Add to Reading List", 172], ["Add to Home Screen", 204], ["Find on Page", 236]].map(([t, y]) => `<rect x="22" y="${y - 14}" width="136" height="26" rx="7" fill="#fff"/><text x="32" y="${y + 3}" font-size="9.5" fill="#222" font-family="sans-serif">${t}</text>`).join("")}
          <g fill="none" stroke="#222" stroke-width="1.6"><rect x="137" y="197" width="13" height="13" rx="3"/><path d="M143.5 200.5v6M140.5 203.5h6"/></g>${RING(90, 204, 22).replace(/r="22"/, 'r="22" ').replace('class="tapdot"', 'class="tapdot wide"')}`, { label: "The share list with Add to Home Screen" })],
      ["Tap Add", "Top right corner. If you see <b>Open as Web App</b>, leave it turned on.",
        phone(`<rect x="12" y="14" width="156" height="312" rx="20" fill="#f4f5f7"/><text x="22" y="56" font-size="8.5" fill="#3b82f6" font-family="sans-serif">Cancel</text><text x="90" y="56" font-size="8" font-weight="700" text-anchor="middle" fill="#222" font-family="sans-serif">Add to Home Screen</text><text x="158" y="56" font-size="9.5" font-weight="700" text-anchor="end" fill="#3b82f6" font-family="sans-serif">Add</text>
          <rect x="22" y="72" width="136" height="56" rx="10" fill="#fff"/>${APPICON(30, 80, 40)}<text x="80" y="98" font-size="10" fill="#222" font-family="sans-serif">Renewed Strength</text><text x="80" y="114" font-size="8" fill="#888" font-family="sans-serif">hpcchurch.church</text>${RING(150, 53, 15)}`, { label: "The Add button in the top right" })],
      ["Open it from your home screen", "Look for the Renewed Strength icon, a white cross inside a green and blue circle. Always open it from here, not from Safari, so you stay signed in and get reminders.",
        phone(`<rect x="12" y="14" width="156" height="312" rx="20" fill="#3c4f7a"/>${[0, 1, 2, 3].map(r => [0, 1, 2, 3].map(c => r === 2 && c === 1 ? APPICON(26 + c * 34, 60 + r * 46, 26) : `<rect x="${26 + c * 34}" y="${60 + r * 46}" width="26" height="26" rx="6" fill="rgba(255,255,255,.28)"/>`).join("")).join("")}${RING(73, 165, 20)}<text x="73" y="190" font-size="6.5" fill="#fff" text-anchor="middle" font-family="sans-serif">Renewed</text>`, { label: "Home screen with the Renewed Strength icon", bg: "#3c4f7a" })]
    ],
    android: [
      ["Open it in Chrome", "Go to <b>hpcchurch.church/fit</b> in Chrome.",
        phone(`<rect x="12" y="38" width="156" height="30" fill="#e9ebef"/><rect x="20" y="44" width="128" height="18" rx="9" fill="#fff" stroke="#cfd3d9"/><text x="84" y="56" font-size="8.5" text-anchor="middle" fill="#333" font-family="sans-serif">hpcchurch.church/fit</text><g fill="#444"><circle cx="158" cy="47" r="1.8"/><circle cx="158" cy="53" r="1.8"/><circle cx="158" cy="59" r="1.8"/></g>${page(80)}`, { label: "Chrome with the address bar at the top" })],
      ["Tap the three dots", "They're in the top right corner, next to the address bar.",
        phone(`<rect x="12" y="38" width="156" height="30" fill="#e9ebef"/><rect x="20" y="44" width="128" height="18" rx="9" fill="#fff" stroke="#cfd3d9"/><text x="84" y="56" font-size="8.5" text-anchor="middle" fill="#333" font-family="sans-serif">hpcchurch.church/fit</text><g fill="#444"><circle cx="158" cy="47" r="1.8"/><circle cx="158" cy="53" r="1.8"/><circle cx="158" cy="59" r="1.8"/></g>${page(80)}${RING(158, 53)}`, { label: "The three dots menu in Chrome" })],
      ["Tap Install app", "On some phones it says <b>Add to Home screen</b> instead. Either one works.",
        phone(`${page(80)}<rect x="62" y="40" width="102" height="170" rx="8" fill="#fff" stroke="#d5d9de"/>${[["New tab", 62], ["History", 88], ["Downloads", 114], ["Install app", 140], ["Settings", 166]].map(([t, y]) => `<text x="74" y="${y}" font-size="9.5" fill="#222" font-family="sans-serif">${t}</text>`).join("")}${RING(100, 137, 20).replace('class="tapdot"', 'class="tapdot wide"')}`, { label: "The Chrome menu with Install app" })],
      ["Tap Install", "Your phone may ask one more time. Tap <b>Install</b> or <b>Add</b>.",
        phone(`<rect x="12" y="14" width="156" height="312" rx="20" fill="#9aa0a8"/><rect x="24" y="110" width="132" height="110" rx="14" fill="#fff"/>${APPICON(74, 124, 32)}<text x="90" y="172" font-size="10" font-weight="700" text-anchor="middle" fill="#222" font-family="sans-serif">Install app?</text><text x="60" y="204" font-size="9.5" text-anchor="middle" fill="#666" font-family="sans-serif">Cancel</text><text x="122" y="204" font-size="9.5" font-weight="700" text-anchor="middle" fill="#1a73e8" font-family="sans-serif">Install</text>${RING(122, 201)}`, { label: "The Install confirmation" })],
      ["Open it from your home screen", "Look for the Renewed Strength icon, a white cross inside a green and blue circle, on your home screen or in your app list.",
        phone(`<rect x="12" y="14" width="156" height="312" rx="20" fill="#2f5d50"/>${[0, 1, 2, 3].map(r => [0, 1, 2, 3].map(c => r === 2 && c === 1 ? APPICON(26 + c * 34, 60 + r * 46, 26) : `<circle cx="${39 + c * 34}" cy="${73 + r * 46}" r="13" fill="rgba(255,255,255,.28)"/>`).join("")).join("")}${RING(73, 165, 20)}<text x="73" y="190" font-size="6.5" fill="#fff" text-anchor="middle" font-family="sans-serif">Renewed</text>`, { label: "Home screen with the Renewed Strength icon", bg: "#2f5d50" })]
    ],
    desktop: [
      ["Open it in Chrome or Edge", "Go to <b>hpcchurch.church/fit</b>. Look at the right end of the address bar for a small screen with a down arrow.",
        `<svg class="screen" viewBox="0 0 320 200" role="img" aria-label="Browser with the install button in the address bar"><rect x="4" y="4" width="312" height="192" rx="12" fill="#f4f5f7" stroke="#3a3f47" stroke-width="3"/><rect x="4" y="4" width="312" height="34" rx="12" fill="#e3e6ea"/><rect x="40" y="12" width="230" height="18" rx="9" fill="#fff"/><text x="54" y="25" font-size="9" fill="#333" font-family="sans-serif">hpcchurch.church/fit</text><g fill="none" stroke="#444" stroke-width="1.5"><rect x="251" y="15" width="13" height="10" rx="2"/><path d="M257.5 17v5M255 20l2.5 2.5 2.5-2.5"/></g>${RING(257.5, 21, 14)}<rect x="24" y="56" width="180" height="40" rx="8" fill="#e3e6ea"/><rect x="24" y="108" width="240" height="10" rx="5" fill="#d5d9de"/><rect x="24" y="126" width="200" height="10" rx="5" fill="#d5d9de"/></svg>`],
      ["Click Install", "A small box pops up. Click <b>Install</b>. It opens in its own window like any other program.",
        `<svg class="screen" viewBox="0 0 320 200" role="img" aria-label="The install popup"><rect x="4" y="4" width="312" height="192" rx="12" fill="#f4f5f7" stroke="#3a3f47" stroke-width="3"/><rect x="4" y="4" width="312" height="34" rx="12" fill="#e3e6ea"/><rect x="40" y="12" width="230" height="18" rx="9" fill="#fff"/><rect x="150" y="40" width="150" height="88" rx="10" fill="#fff" stroke="#d5d9de"/>${APPICON(162, 52, 28)}<text x="198" y="70" font-size="10" font-weight="700" fill="#222" font-family="sans-serif">Install app?</text><rect x="236" y="98" width="52" height="20" rx="10" fill="#1a73e8"/><text x="262" y="112" font-size="9" fill="#fff" text-anchor="middle" font-family="sans-serif">Install</text>${RING(262, 108, 18)}</svg>`],
      ["Pin it so it's easy to find", "Right click its icon on the taskbar or dock and choose <b>Pin</b> or <b>Keep in Dock</b>.",
        `<svg class="screen" viewBox="0 0 320 200" role="img" aria-label="The app icon on the taskbar"><rect x="4" y="4" width="312" height="192" rx="12" fill="#3c4f7a" stroke="#3a3f47" stroke-width="3"/><rect x="60" y="160" width="200" height="30" rx="10" fill="rgba(255,255,255,.25)"/>${[0, 1, 2, 4, 5].map(i => `<rect x="${72 + i * 30}" y="166" width="18" height="18" rx="4" fill="rgba(255,255,255,.4)"/>`).join("")}${APPICON(192, 166, 18)}${RING(201, 175, 16)}</svg>`]
    ]
  };
  routes.install = arg => {
    const k = ["ios", "android", "desktop"].includes(arg) ? arg : devKind(); track("install");
    const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
    const back = S.profile ? "#/settings" : "#/welcome";
    app.innerHTML = `${header("Install the app", "Free, and no app store needed", { back, noGear: true })}
      ${standalone ? `<div class="banner info small"><b>You're already using the installed app.</b> Share these steps with a friend who needs them.</div>` : ""}
      ${deferredInstall && !standalone ? `<div class="card glow"><h3>Good news</h3><p class="small">Your phone can install it in one tap.</p><button class="btn primary block" id="inst1">Install Renewed Strength</button></div>` : ""}
      <div class="seg" style="margin-bottom:14px">${[["ios", "iPhone"], ["android", "Android"], ["desktop", "Computer"]].map(([v, l]) => `<a href="#/install/${v}" class="${v === k ? "on" : ""}" role="button">${l}</a>`).join("")}</div>
      ${SHOTS[k].map(([t, d, pic], i) => `<div class="card istep"><div class="ipic">${pic}</div><div class="itext"><span class="inum">${i + 1}</span><h3>${esc(t)}</h3><p class="small">${d}</p></div></div>`).join("")}
      <div class="card"><h3>Why install it?</h3><ul class="small" style="padding-left:20px;margin:0"><li>It opens full screen, just like an app.</li><li>Workout reminders and church notices can reach you.</li><li>It works even when you don't have a signal.</li><li>It takes almost no space on your phone.</li></ul></div>
      <button class="btn block" id="ishare">${I.share} Send these steps to someone</button>
      ${S.profile ? "" : `<a class="btn primary block" href="#/welcome" style="margin-top:10px">Back to the app</a>`}`;
    if ($("#inst1")) $("#inst1").onclick = async () => { deferredInstall.prompt(); await deferredInstall.userChoice; deferredInstall = null; render(); };
    $("#ishare").onclick = () => shareText(`Here's how to put Renewed Strength from His Place Church on your phone, with pictures: ${SITE_URL}#/install`, "Install Renewed Strength");
  };


  // ---------- Activity counts for the admin dashboard ----------
  const tracked = {};
  function track(kind) {
    if (!S.community.token) return;
    const k = kind + todayISO(); if (tracked[k]) return; tracked[k] = 1;
    api("track", { kind }).catch(() => {});
  }

  // ---------- Sharing devotionals ----------
  const SITE_URL = "https://www.hpcchurch.church/fit/";
  async function shareText(text, title) {
    track("share");
    if (navigator.share) { try { await navigator.share({ title: title || APP, text }); return; } catch (e) { if (e && e.name === "AbortError") return; } }
    try { await navigator.clipboard.writeText(text); toast("Copied. Paste it into a post or a text."); } catch (e) { prompt("Copy this:", text); }
  }
  function bindDevoShare() {
    $$("[data-dshare]").forEach(b => b.onclick = () => {
      const [m, d] = b.dataset.dshare.split("-").map(Number);
      const x = dailyDevo(new Date(new Date().getFullYear(), m - 1, d)); if (x) shareDevo(x);
    });
  }
  async function drawDevoCard(dd) {
    const W = 1080, c = document.createElement("canvas"); c.width = W; c.height = W; const x = c.getContext("2d");
    const F = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif', SERIF = 'Georgia, "Times New Roman", serif';
    const bgG = x.createLinearGradient(0, 0, W, W); bgG.addColorStop(0, "#2a1b5c"); bgG.addColorStop(.45, "#4a2360"); bgG.addColorStop(1, "#7a3550");
    x.fillStyle = bgG; x.fillRect(0, 0, W, W);
    x.fillStyle = "rgba(255,255,255,.08)"; x.font = `700 520px ${SERIF}`; x.textBaseline = "top"; x.fillText("“", 640, -60);
    const icon = await loadIcon(); if (icon) x.drawImage(icon, 80, 80, 104, 104);
    x.textBaseline = "middle"; x.fillStyle = "#fff"; x.font = `800 40px ${F}`; x.fillText("Renewed Strength", 210, 116);
    x.fillStyle = "rgba(255,255,255,.72)"; x.font = `600 28px ${F}`; x.fillText("Daily devotional", 210, 158);
    x.textBaseline = "alphabetic";
    // Fit the verse into the space between the title and the footer.
    const top = 300, bottom = 830, maxW = W - 160;
    x.font = `800 52px ${F}`; const tl = wrapLines(x, dd.title, maxW).slice(0, 2);
    let size = 58, lines, lh;
    for (; size >= 30; size -= 2) { x.font = `italic 500 ${size}px ${SERIF}`; lines = wrapLines(x, "“" + dd.text + "”", maxW); lh = Math.round(size * 1.32); if (tl.length * 64 + 30 + lines.length * lh + 70 <= bottom - top) break; }
    const blockH = tl.length * 64 + 30 + lines.length * lh + 70;
    let y = top + Math.max(0, (bottom - top - blockH) / 2) + 52;
    x.fillStyle = "#fff"; x.font = `800 52px ${F}`; tl.forEach(l => { x.fillText(l, 80, y); y += 64; });
    y += 30 + size * .3; x.font = `italic 500 ${size}px ${SERIF}`; x.fillStyle = "#fff"; lines.forEach(l => { x.fillText(l, 80, y); y += lh; });
    y += 20; x.fillStyle = "#ffd76a"; x.font = `800 36px ${F}`; x.fillText(dd.ref + " (KJV)", 80, y);
    x.fillStyle = "rgba(255,255,255,.18)"; x.fillRect(80, 900, W - 160, 2);
    x.fillStyle = "#fff"; x.font = `700 34px ${F}`; x.fillText("A free fitness coach rooted in faith", 80, 962);
    x.fillStyle = "#9be15d"; x.font = `700 32px ${F}`; x.fillText("hpcchurch.church/fit", 80, 1012);
    return new Promise(res => c.toBlob(b => res(b), "image/png"));
  }
  async function shareDevo(dd) {
    track("share");
    const blob = await drawDevoCard(dd), url = URL.createObjectURL(blob);
    const link = SITE_URL + "#/devotions/" + dd.key;
    const text = `${dd.title}\n\n"${dd.text}"\n${dd.ref} (KJV)\n\n${dd.body}\n\nToday's step: ${dd.step}\n\nA daily devotional from Renewed Strength at His Place Church: ${link}`;
    modal(`<h2>Share this devotional</h2><p class="small muted">Post the picture on Facebook or Instagram, or send the words in a text.</p>
      <img id="dvimg" class="sharecard" src="${url}" alt="${esc(dd.title + ". " + dd.ref)}">
      <button class="btn primary block" id="dvpic">${I.share} Share the picture</button>
      <button class="btn block" id="dvtxt" style="margin-top:8px">Share the words</button>
      <button class="btn ghost block" id="dvsave" style="margin-top:8px">Save the picture</button>`, bg => {
      const save = () => { const a = document.createElement("a"); a.href = url; a.download = `devotional-${dd.key}.png`; document.body.appendChild(a); a.click(); a.remove(); };
      $("#dvpic", bg).onclick = async () => {
        const f = new File([blob], `devotional-${dd.key}.png`, { type: "image/png" });
        if (navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f], text: `${dd.title}. A daily devotional from Renewed Strength: ${link}` }); } catch (e) { } }
        else { save(); toast("Saved. Now post it from your photos."); }
      };
      $("#dvtxt", bg).onclick = () => shareText(text, dd.title);
      $("#dvsave", bg).onclick = save;
    });
  }

  // ---------- Share cards ----------
  // Draws a square picture for Facebook or texting. Nothing is uploaded. The phone's share sheet takes it from here.
  let iconImg = null;
  const loadIcon = () => iconImg ? Promise.resolve(iconImg) : new Promise(res => { const i = new Image(); i.onload = () => { iconImg = i; res(i); }; i.onerror = () => res(null); i.src = "icons/icon-512.png"; });
  function wrapLines(ctx, text, max) {
    const words = String(text).split(/\s+/), lines = []; let line = "";
    words.forEach(w => { const t = line ? line + " " + w : w; if (ctx.measureText(t).width > max && line) { lines.push(line); line = w; } else line = t; });
    if (line) lines.push(line); return lines;
  }
  async function drawCard({ big, title, sub, name }) {
    const W = 1080, c = document.createElement("canvas"); c.width = W; c.height = W; const x = c.getContext("2d");
    const F = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
    x.fillStyle = "#0a0c0d"; x.fillRect(0, 0, W, W);
    const g1 = x.createRadialGradient(900, 120, 0, 900, 120, 620); g1.addColorStop(0, "rgba(62,199,224,.32)"); g1.addColorStop(1, "rgba(62,199,224,0)"); x.fillStyle = g1; x.fillRect(0, 0, W, W);
    const g2 = x.createRadialGradient(120, 1000, 0, 120, 1000, 640); g2.addColorStop(0, "rgba(155,225,93,.28)"); g2.addColorStop(1, "rgba(155,225,93,0)"); x.fillStyle = g2; x.fillRect(0, 0, W, W);
    const icon = await loadIcon(); if (icon) x.drawImage(icon, 80, 80, 120, 120);
    x.fillStyle = "#fff"; x.font = `800 44px ${F}`; x.textBaseline = "middle"; x.fillText("Renewed Strength", 226, 126);
    x.fillStyle = "#a1a1a8"; x.font = `600 30px ${F}`; x.fillText("His Place Church", 226, 172);
    x.textBaseline = "alphabetic";
    // Measure first so the words sit in the middle of the space between the header and the footer.
    x.font = `800 64px ${F}`; const tl = wrapLines(x, title, W - 160).slice(0, 3);
    x.font = `500 40px ${F}`; const sl = sub ? wrapLines(x, sub, W - 160).slice(0, 3) : [];
    const blockH = (big ? 300 : 0) + tl.length * 78 + (sl.length ? 10 + sl.length * 54 : 0);
    let y = Math.max(300, 250 + (640 - blockH) / 2) + (big ? 190 : 50);
    if (big) {
      let size = 250; x.font = `900 ${size}px ${F}`; while (x.measureText(big).width > W - 160 && size > 90) { size -= 10; x.font = `900 ${size}px ${F}`; }
      const gt = x.createLinearGradient(80, 0, 80 + x.measureText(big).width, 0); gt.addColorStop(0, "#9be15d"); gt.addColorStop(1, "#3ec7e0");
      x.fillStyle = gt; x.fillText(big, 80, y); y += 110;
    }
    x.fillStyle = "#fff"; x.font = `800 64px ${F}`; tl.forEach(l => { x.fillText(l, 80, y); y += 78; });
    if (sl.length) { y += 10; x.fillStyle = "#d6d6dc"; x.font = `500 40px ${F}`; sl.forEach(l => { x.fillText(l, 80, y); y += 54; }); }
    x.fillStyle = "rgba(255,255,255,.12)"; x.fillRect(80, 900, W - 160, 2);
    x.fillStyle = "#fff"; x.font = `700 36px ${F}`; x.fillText(name ? name + " is getting stronger" : "Getting stronger, one day at a time", 80, 965);
    x.fillStyle = "#9be15d"; x.font = `700 32px ${F}`; x.fillText("hpcchurch.church/fit", 80, 1015);
    return new Promise(res => c.toBlob(b => res(b), "image/png"));
  }
  async function shareCard(card) {
    const withName = () => $("#scname") && $("#scname").checked;
    track("share");
    let blob = await drawCard({ ...card, name: S.settings.shareName && P().name ? P().name : "" });
    const show = b => URL.createObjectURL(b);
    modal(`<h2>Share your progress</h2><p class="small muted">Post it on Facebook, send it to family, or save it. Your picture stays on your phone until you share it.</p>
      <img id="scimg" class="sharecard" src="${show(blob)}" alt="${esc((card.big ? card.big + ". " : "") + card.title)}">
      ${P().name ? `<label class="check"><input type="checkbox" id="scname" ${S.settings.shareName ? "checked" : ""}><span>Put my first name on it</span></label>` : ""}
      <button class="btn primary block" id="scgo">${I.up} Share</button><button class="btn block" id="scsave" style="margin-top:8px">Save the picture</button>`, (bg, close) => {
      if ($("#scname", bg)) $("#scname", bg).onchange = async () => { S.settings.shareName = withName(); save(); blob = await drawCard({ ...card, name: withName() ? P().name : "" }); $("#scimg", bg).src = show(blob); };
      const file = () => new File([blob], "renewed-strength.png", { type: "image/png" });
      $("#scgo", bg).onclick = async () => {
        const f = file(), text = "Getting stronger with Renewed Strength from His Place Church. https://www.hpcchurch.church/fit/";
        if (navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f], text }); } catch (e) { /* they closed the share sheet */ } }
        else { $("#scsave", bg).click(); toast("Saved. Now post it from your photos."); }
      };
      $("#scsave", bg).onclick = () => { const a = document.createElement("a"); a.href = show(blob); a.download = "renewed-strength.png"; document.body.appendChild(a); a.click(); a.remove(); };
    });
  }
  const badgeCard = b => b.kind === "l" ? { big: `${b.n} lb`, title: "down and counting", sub: weighsLike(b.n) ? `That's like setting down ${weighsLike(b.n)}.` : "One workout, one meal, one day at a time." }
    : b.kind === "c" ? { big: `${b.n}%`, title: "of my starting weight, gone", sub: "Small steps. Real change." }
    : b.kind === "w" ? { big: b.n === 1 ? "Day 1" : String(b.n), title: b.n === 1 ? "First workout done" : "workouts done", sub: b.n === 1 ? "The hardest part is starting. I started." : "Showing up, again and again." }
    : b.kind === "s" ? { big: `${b.n} weeks`, title: "in a row", sub: "Consistency over perfection." }
    : b.kind === "p" ? { big: String(b.n), title: b.n === 1 ? "full week of workouts" : "full weeks of workouts", sub: "Every planned workout, done." }
    : { big: String(b.n), title: b.n === 1 ? "win beyond the scale" : "wins beyond the scale", sub: "Progress isn't only a number." };

  // ---------- Member stories ----------
  const storyBody = t => String(t).split(/\n{2,}/).map(p => `<p>${esc(p).replace(/\n/g, "<br>")}</p>`).join("");
  function storyItem(s) { return `<div class="card tstory"><div class="postbody">${storyBody(s.body)}</div><div class="row between small" style="margin-top:6px"><b>${s.name ? esc(s.name) : "A Renewed Strength member"}</b>${s.lost ? `<span class="pill green">${s.lost} lb down</span>` : ""}</div></div>`; }
  routes.stories = async () => {
    const back = S.profile ? "#/today" : "#/welcome";
    app.innerHTML = `${header("Their stories", "Real people, real progress", { back })}${skel()}`;
    let r; try { r = await api("stories"); } catch (e) { app.innerHTML = `${header("Their stories", "", { back })}<div class="card">${esc(navigator.onLine ? e.message : "You're offline. Stories need an internet connection.")}</div>`; return; }
    const can = S.community.token && isApproved();
    app.innerHTML = `${header("Their stories", "Real people, real progress", { back })}
      <a class="card storyteaser" href="#/story"><div class="grow"><b>How it started</b><p class="small muted" style="margin:4px 0 0">Dave's story, from 557 pounds to 282.</p></div><span class="small" style="color:var(--blue)">Read</span></a>
      ${can ? `<button class="btn primary block" id="tsnew" style="margin-bottom:14px">${I.plus} Share my story</button>` : S.community.token ? "" : `<div class="banner info small">Members can share their own story once their account is approved.</div>`}
      ${r.stories.length ? r.stories.map(storyItem).join("") : `<div class="card"><h3>The first stories are being written</h3><p class="small muted" style="margin:0">As members share how it's going, their stories will show up here to encourage the next person.</p></div>`}`;
    if ($("#tsnew")) $("#tsnew").onclick = storyForm;
  };
  async function storyForm() {
    let mine = []; try { mine = (await api("story_mine")).stories; } catch (e) { }
    const lost = lostLb();
    modal(`<h2>Share your story</h2><p class="small muted">What was life like before? What made you start? What's changed? Your story could be the reason someone else begins. Dave or another admin reads each one before it goes up.</p>
      <label class="field"><span>Your story</span><textarea id="tsb" maxlength="2000" rows="8" placeholder="I started because..."></textarea></label>
      <label class="field"><span>Pounds lost so far (optional)</span><input type="number" id="tsl" min="0" max="999" inputmode="numeric" value="${lost > 0 ? lost : ""}"></label>
      <label class="check"><input type="checkbox" id="tsn" checked><span>Show my name (${esc((S.community.user || {}).display || "")}). Uncheck to post as "A Renewed Strength member."</span></label>
      <button class="btn primary block" id="tss">Send it for review</button>
      ${mine.length ? `<p class="lbl" style="margin-top:16px">Your stories</p><ul class="list">${mine.map(s => `<li class="row between"><div class="grow"><span class="pill ${s.status === "approved" ? "green" : s.status === "pending" ? "gold" : ""}">${s.status === "approved" ? "Posted" : s.status === "pending" ? "Waiting for review" : "Not posted"}</span><div class="small clamp" style="margin-top:4px">${esc(s.body.slice(0, 120))}</div></div><button class="btn small ghost" data-tsdel="${s.id}">Delete</button></li>`).join("")}</ul>` : ""}`, (bg, close) => {
      $("#tss", bg).onclick = async () => { try { await api("story_submit", { body: $("#tsb", bg).value, lost: $("#tsl", bg).value, show_name: $("#tsn", bg).checked }); close(); toast("Thank you. It'll show up once it's been reviewed."); } catch (e) { toast(e.message); } };
      $$("[data-tsdel]", bg).forEach(b => b.onclick = async () => { if (!confirm("Delete this story?")) return; try { await api("story_delete", { id: b.dataset.tsdel }); close(); toast("Deleted."); } catch (e) { toast(e.message); } });
    });
  }
  async function storiesWelcome() {
    const box = $("#wstories"); if (!box || !navigator.onLine) return;
    try { const r = await api("stories", { limit: 1 }); if (!r.stories.length || !$("#wstories")) return; const s = r.stories[0];
      box.innerHTML = `<a class="card tstory" href="#/stories" style="display:block;text-decoration:none;color:inherit"><div class="vlabel">From a member</div><p class="small clamp" style="margin:6px 0">${esc(s.body.slice(0, 260))}</p><div class="row between small"><b>${s.name ? esc(s.name) : "A Renewed Strength member"}</b><span style="color:var(--blue)">Read their stories</span></div></a>`;
    } catch (e) { }
  }

  // ---------- Measurements ----------
  const MEAS = [["waist", "Waist", "Around your belly button, standing relaxed"], ["hips", "Hips", "Around the widest part of your seat"], ["chest", "Chest", "Around the fullest part, under your arms"], ["neck", "Neck", "Just below your Adam's apple"], ["arm", "Upper arm", "Around the middle, arm relaxed"], ["thigh", "Thigh", "Around the widest part"]];
  const measList = () => (S.measures || []).filter(m => !(S.deleted || []).includes(m.id)).sort((a, b) => a.date < b.date ? -1 : 1);
  function measCard() {
    const list = measList(), first = list[0], last = list[list.length - 1];
    if (!list.length) return emptyRow("Measurements", "Inches often drop when the scale won't. Measure once a month.", `<button class="btn small" id="addm">${I.plus} Measure</button>`, I.plus, "pink");
    const firstOf = k => list.find(m => m[k]), lastOf = k => [...list].reverse().find(m => m[k]);
    const rows = MEAS.filter(([k]) => lastOf(k)).map(([k, l]) => { const a = firstOf(k)[k], b = lastOf(k)[k], d = Math.round((a - b) * 10) / 10; return `<div class="mrow"><span>${l}</span><b>${b}"</b>${list.length > 1 && d ? `<span class="${d > 0 ? "good" : "muted"}">${d > 0 ? "-" + d : "+" + Math.abs(d)}"</span>` : "<span></span>"}</div>`; });
    const totalIn = MEAS.reduce((t, [k]) => { const a = firstOf(k), b = lastOf(k); return a && b && a !== b ? t + (a[k] - b[k]) : t; }, 0);
    return `<div class="card"><div class="row between"><h3 style="margin:0">Measurements</h3><button class="btn small" id="addm">${I.plus} Measure</button></div>
      ${rows.length ? `${totalIn > 0 ? `<p class="small" style="margin:8px 0 0"><b style="color:var(--green)">${Math.round(totalIn * 10) / 10} inches gone</b> since ${fmtDate(first.date)}.${totalIn >= 2 ? ` <button class="linkbtn small" id="sharein">Share it</button>` : ""}</p>` : ""}<div class="mgrid">${rows.join("")}</div><p class="tiny muted" style="margin:8px 0 0">Last measured ${fmtDate(last.date)}. Once a month is plenty.</p>`
        : `<p class="small muted" style="margin:8px 0 0">Inches often drop when the scale won't move. Measure once now and once a month, and you'll see changes the scale misses.</p>`}</div>`;
  }
  const healthList = () => (S.health || []).filter(m => !(S.deleted || []).includes(m.id)).sort((a, b) => a.date < b.date ? -1 : 1);
  const HEALTH = [["sys", "Blood pressure", m => `${m.sys}/${m.dia}`], ["a1c", "A1C", m => `${m.a1c}%`], ["rhr", "Resting pulse", m => `${m.rhr} bpm`]];
  // What to do about a reading that shouldn't wait. The lines are the American Heart Association's for blood pressure over 180/120.
  function healthNotes(m) {
    const out = [];
    if (m.sys >= 180 || m.dia >= 120) out.push({ stop: 1, t: `${m.sys} over ${m.dia} is very high`, b: "Sit quietly for five minutes, then check it again. If it's still that high and you feel okay, call your doctor today. Skip your workout until you've talked with them.", e: "Call 911 right away, and don't wait for it to come down, if you have chest pain, trouble breathing, back pain, numbness, weakness, a change in your vision, or trouble speaking." });
    else if (m.sys && m.sys < 90) out.push({ t: `${m.sys} over ${m.dia} is on the low side`, b: "Sit down and check it again in a few minutes. Low is normal for some people. Call your doctor today if it's new for you, if you feel dizzy, weak, or lightheaded, or if you take blood pressure medicine.", e: "Call 911 if you faint, get confused, or have chest pain." });
    if (m.rhr >= 120) out.push({ stop: 1, t: `${m.rhr} is a fast resting pulse`, b: "Rest for a few minutes and check it again. If it's still that fast, call your doctor today, and skip your workout until you've talked with them.", e: "Call 911 if you faint or have chest pain or trouble breathing." });
    else if (m.rhr > 100) out.push({ t: `${m.rhr} is a little fast`, b: "Coffee, stress, or just moving around can do that. If your resting pulse is often over 100, let your doctor know." });
    else if (m.rhr && m.rhr < 40) out.push({ t: `${m.rhr} is a slow resting pulse`, b: "Count it again to be sure. If it's right, and your doctor hasn't told you that's normal for you, call them today.", e: "Call 911 if you faint or have chest pain or trouble breathing." });
    if (m.a1c >= 9) out.push({ t: `An A1C of ${m.a1c} is worth a call`, b: "It means your blood sugar has been running high. Let your doctor know soon so they can help you bring it down. Please don't change your medicine on your own." });
    return out;
  }
  const noteHTML = n => `<div class="hnote" style="margin-bottom:14px"><h2 style="margin-bottom:6px">${esc(n.t)}</h2>${n.e ? `<div class="banner stop small">${esc(n.e)}</div>` : ""}<p style="margin:0">${esc(n.b)}</p></div>`;
  // One careful word near the top of Today when their own numbers call for it. It goes away once they've seen it.
  const heartFlag = () => [0, 5].some(i => (P().screening || []).includes(SCREEN[i]));
  function careNote() {
    const t = todayISO(), h = healthList().filter(m => m.date === t).pop(), bad = h && healthNotes(h).find(n => n.stop);
    if (bad) return { k: "h" + h.id, stop: 1, t: bad.t, b: bad.b, e: bad.e };
    const w = S.weights.filter(x => x && x.lb).sort((a, b) => a.date < b.date ? -1 : 1), a = w[w.length - 1]; if (!a || daysAgo(a.date) > 14) return null;
    const wk = w.filter(x => x !== a && dayGap(x.date, a.date) <= 7), low = Math.min(...wk.map(x => x.lb));
    if (wk.length && heartFlag() && a.lb - low >= 5) return { k: "g" + a.date, t: `Up ${Math.round((a.lb - low) * 10) / 10} pounds in a week`, b: "A lot of the time that's salt or water. But if you have heart failure, or your doctor told you to watch for sudden weight gain, call them today, especially if you're swelling or short of breath." };
    if (tooThin(a.lb) && w.length > 1) return { k: "t" + a.date, t: "Your weight is on the low side for your height", b: "Please hold off on losing any more, eat a little more at each meal, and talk with your doctor about what's healthy for you. If food or the scale has been weighing on your mind, tell somebody you trust. You don't have to sort that out by yourself." };
    const from = w.filter(x => dayGap(x.date, a.date) <= 28), f = from[0], wks = f ? dayGap(f.date, a.date) / 7 : 0, pct = wks ? (f.lb - a.lb) / f.lb * 100 / wks : 0;
    if (from.length >= 3 && wks >= 2 && pct > (dayGap(w[0].date, a.date) < 28 ? 2 : 1.5)) return { k: "f" + a.date, t: "That's coming off fast", b: `You're down ${Math.round((f.lb - a.lb) * 10) / 10} pounds in about ${Math.round(wks)} weeks. Losing that fast can cost you muscle. Make sure you're eating enough, get protein at every meal, and keep up your strength workouts. Tell your doctor how fast it's going, especially if you take medicine for diabetes, blood pressure, or weight loss, or you weren't trying to lose.` };
    return null;
  }
  const dayGap = (a, b) => Math.round((new Date(b + "T12:00:00") - new Date(a + "T12:00:00")) / 864e5);
  function careCard() { const n = careNote(); if (!n || S.settings.careSeen === n.k) return "";
    return `<div class="card" id="carec"><h3>${esc(n.t)}</h3>${n.e ? `<div class="banner stop small">${esc(n.e)}</div>` : ""}<p class="small">${esc(n.b)}</p><button class="btn small" id="careok">Okay, I've read this</button></div>`; }
  function bindCare() { if ($("#careok")) $("#careok").onclick = () => { S.settings.careSeen = careNote().k; save(); $("#carec").remove(); }; }
  function healthCard() {
    const list = healthList(), firstOf = k => list.find(m => m[k]), lastOf = k => [...list].reverse().find(m => m[k]);
    if (!list.length) return `<div class="card tight"><div class="row between" style="gap:10px"><div class="grow"><b class="small">Doctor numbers</b><div class="tiny muted">Blood pressure, A1C, and resting pulse. Only you can see these.</div></div><button class="btn small" id="addh">${I.plus} Add</button></div>
      ${S.sessions.length || S.weights.length ? `<a class="linkbtn small" href="#/docreport" style="margin-top:6px">${I.log} Report for my doctor</a>` : ""}</div>`;
    const rows = HEALTH.filter(([k]) => lastOf(k)).map(([k, l, show]) => { const a = firstOf(k), b = lastOf(k); return `<div class="mrow"><span>${l}</span><b>${show(b)}</b><span class="muted tiny">${a !== b ? "was " + show(a) : fmtDate(b.date)}</span></div>`; });
    return `<div class="card"><div class="row between"><h3 style="margin:0">Doctor numbers</h3><button class="btn small" id="addh">${I.plus} Add</button></div>
      ${rows.length ? `<div class="mgrid">${rows.join("")}</div><p class="tiny muted" style="margin:8px 0 0">Only you can see these. Your doctor is the one to tell you what they mean for you.</p>`
        : `<p class="small muted" style="margin:8px 0 0">Blood pressure, A1C, and resting heart rate often get better before the scale shows much. Add your numbers after a checkup and watch them change. Only you can see these.</p>`}
      ${S.sessions.length || S.weights.length || list.length ? `<a class="btn block" href="#/docreport" style="margin-top:12px">${I.log} Report for my doctor</a>` : ""}</div>`;
  }
  function healthModal() {
    const list = healthList();
    modal(`<h2>Doctor numbers</h2><p class="small muted">Use numbers from a checkup, a pharmacy machine, or a home cuff. Fill in whichever ones you have.</p>
      <div class="twocol"><label class="field"><span>Blood pressure, top number</span><input type="number" id="hsys" min="70" max="260" inputmode="numeric" placeholder="120"></label>
      <label class="field"><span>Bottom number</span><input type="number" id="hdia" min="40" max="160" inputmode="numeric" placeholder="80"></label></div>
      <label class="field"><span>A1C (%)</span><input type="number" id="ha1c" step="0.1" min="3" max="20" inputmode="decimal" placeholder="5.7"><span class="tiny muted">From a blood test. Your doctor's office can tell you your last one.</span></label>
      <label class="field"><span>Resting heart rate (beats a minute)</span><input type="number" id="hrhr" min="30" max="200" inputmode="numeric" placeholder="70"><span class="tiny muted">Check it in the morning before you get up. Count your pulse for 30 seconds and double it, or read it off a watch.</span></label>
      <label class="field"><span>Date</span><input type="date" id="hd" value="${todayISO()}" max="${todayISO()}"></label>
      <button class="btn primary block" id="hs">Save</button>
      ${list.length ? `<details class="tips" style="margin-top:12px"><summary>Past numbers</summary><div class="in"><ul class="list">${list.slice().reverse().map(m => `<li class="row between"><span class="small">${fmtDate(m.date)}: ${HEALTH.filter(([k]) => m[k]).map(([, l, show]) => l + " " + show(m)).join(", ")}</span><button class="btn small ghost" data-hdel="${m.id}">Delete</button></li>`).join("")}</ul></div></details>` : ""}`, (bg, close) => {
      $("#hs", bg).onclick = () => {
        const num = id => Number($(id, bg).value) || 0, m = { id: uid(), date: $("#hd", bg).value || todayISO() };
        const sys = num("#hsys"), dia = num("#hdia"), a1c = num("#ha1c"), rhr = num("#hrhr");
        if (sys || dia) { if (!(sys >= 50 && sys <= 300 && dia >= 20 && dia <= 200 && sys > dia)) return toast("Check the blood pressure. Enter both numbers, top one first."); m.sys = Math.round(sys); m.dia = Math.round(dia); }
        if (a1c) { if (a1c < 3 || a1c > 20) return toast("A1C is usually between 4 and 14."); m.a1c = Math.round(a1c * 10) / 10; }
        if (rhr) { if (rhr < 30 || rhr > 200) return toast("Check the heart rate. It's beats in one minute."); m.rhr = Math.round(rhr); }
        if (!m.sys && !m.a1c && !m.rhr) return toast("Enter at least one number.");
        S.health = (S.health || []).concat(m); save(); close(); render();
        const n = daysAgo(m.date) <= 2 ? healthNotes(m) : []; if (!n.length) toast("Saved."); else modal(`${n.map(noteHTML).join("")}<button class="btn primary block" data-close>Okay</button>`);
      };
      $$("[data-hdel]", bg).forEach(b => b.onclick = () => { if (!confirm("Delete this entry?")) return; const id = b.dataset.hdel; S.health = (S.health || []).filter(m => m.id !== id); S.deleted = [...(S.deleted || []), id]; save(); close(); render(); });
    });
  }
  function measModal() {
    const last = measList().slice(-1)[0] || {};
    modal(`<h2>Measurements</h2><p class="small muted">Use a soft tape measure, snug but not tight, at the same time of day each time. Skip any you don't want to track.</p>
      <div class="twocol">${MEAS.map(([k, l, how]) => `<label class="field"><span>${l} (in)</span><input type="number" step="0.25" min="5" max="120" inputmode="decimal" data-mk="${k}" placeholder="${last[k] || ""}"><span class="tiny muted">${how}</span></label>`).join("")}</div>
      <label class="field"><span>Date</span><input type="date" id="md" value="${todayISO()}" max="${todayISO()}"></label>
      <button class="btn primary block" id="ms">Save</button>
      ${measList().length ? `<details class="tips" style="margin-top:12px"><summary>Past measurements</summary><div class="in"><ul class="list">${measList().slice().reverse().map(m => `<li class="row between"><span class="small">${fmtDate(m.date)}: ${MEAS.filter(([k]) => m[k]).map(([k, l]) => l + " " + m[k] + '"').join(", ")}</span><button class="btn small ghost" data-mdel="${m.id}">Delete</button></li>`).join("")}</ul></div></details>` : ""}`, (bg, close) => {
      $("#ms", bg).onclick = () => {
        const m = { id: uid(), date: $("#md", bg).value || todayISO() }; let any = false;
        $$("[data-mk]", bg).forEach(i => { const v = Number(i.value); if (v > 0) { m[i.dataset.mk] = Math.round(v * 100) / 100; any = true; } });
        if (!any) return toast("Enter at least one measurement.");
        S.measures = (S.measures || []).concat(m); save(); close(); toast("Saved. Check back in a month."); render();
      };
      $$("[data-mdel]", bg).forEach(b => b.onclick = () => { if (!confirm("Delete this entry?")) return; const id = b.dataset.mdel; S.measures = (S.measures || []).filter(m => m.id !== id); S.deleted = [...(S.deleted || []), id]; save(); close(); render(); });
    });
  }

  // ---------- Progress photos, kept only on this device ----------
  const PDB = "renewed-photos";
  function photoDb() { return new Promise((res, rej) => { const r = indexedDB.open(PDB, 1); r.onupgradeneeded = () => r.result.createObjectStore("p", { keyPath: "id" }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }
  async function photoTx(mode, fn) { const db = await photoDb(); return new Promise((res, rej) => { const t = db.transaction("p", mode), st = t.objectStore("p"); const out = fn(st); t.oncomplete = () => res(out && out.result !== undefined ? out.result : out); t.onerror = () => rej(t.error); }); }
  // Photos are marked with whose they are, so nobody else who signs in on this device sees them.
  const photosAll = async () => { try { return ((await photoTx("readonly", st => st.getAll())) || []).filter(p => !p.owner || p.owner === S.owner).sort((a, b) => a.date < b.date ? -1 : 1); } catch (e) { return null; } };
  async function photosTag(owner) { const l = ((await photosAll()) || []).filter(p => !p.owner); if (l.length) try { await photoTx("readwrite", st => { l.forEach(p => { p.owner = owner; st.put(p); }); }); } catch (e) { /* no photos here */ } }
  async function photosDrop() { const l = (await photosAll()) || []; if (l.length) try { await photoTx("readwrite", st => { l.forEach(p => st.delete(p.id)); }); } catch (e) { /* no photos here */ } }
  function shrink(file) {
    return new Promise((res, rej) => { const img = new Image(), url = URL.createObjectURL(file);
      img.onload = () => { const max = 1400, k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement("canvas"); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); c.toBlob(b => b ? res(b) : rej(new Error("Couldn't read that photo.")), "image/jpeg", .85); };
      img.onerror = () => { URL.revokeObjectURL(url); rej(new Error("Couldn't read that photo.")); }; img.src = url; });
  }
  const photoUrls = [];
  const purl = b => { const u = URL.createObjectURL(b); photoUrls.push(u); return u; };
  async function drawPhotos() {
    const box = $("#photos"); if (!box) return;
    const list = await photosAll();
    if (list === null) { box.innerHTML = `<h3>Progress photos</h3><p class="small muted" style="margin:0">This browser can't store photos. Try the app from your home screen, or Safari or Chrome.</p>`; return; }
    photoUrls.splice(0).forEach(u => URL.revokeObjectURL(u));
    box.classList.toggle("tight", !list.length);
    if (!list.length) box.innerHTML = `<div class="row between" style="gap:10px"><div class="grow"><b class="small">Progress photos</b><div class="tiny muted">Same spot, same clothes, once a month. Kept only on this device, never uploaded.</div></div><label class="btn small">${I.plus} Add<input type="file" id="pfile" accept="image/*" hidden></label></div>`;
    else box.innerHTML = `<div class="row between"><h3 style="margin:0">Progress photos</h3><label class="btn small">${I.plus} Add<input type="file" id="pfile" accept="image/*" hidden></label></div>
      <p class="tiny muted" style="margin:6px 0 10px">${I.check} Only on this device. Never uploaded, never synced, and not in backups.</p>
      ${list.length ? `${list.length > 1 ? `<div class="baslide" style="--cut:50%"><img src="${purl(list[list.length - 1].blob)}" alt="Latest photo, ${fmtDate(list[list.length - 1].date)}"><div class="babefore"><img src="${purl(list[0].blob)}" alt="First photo, ${fmtDate(list[0].date)}"></div>
        <span class="batag l">${fmtDate(list[0].date)}</span><span class="batag r">${fmtDate(list[list.length - 1].date)}</span><i class="bahandle" aria-hidden="true"></i>
        <input type="range" min="0" max="100" value="50" aria-label="Slide between your first and latest photo"></div><p class="tiny muted" style="margin:-4px 0 10px;text-align:center">Slide to compare your first photo with your latest.</p>` : ""}
        <div class="pgrid">${list.slice().reverse().map(p => `<button data-ph="${p.id}" aria-label="Photo from ${fmtDate(p.date)}"><img src="${purl(p.blob)}" alt=""></button>`).join("")}</div>`
        : `<p class="small muted" style="margin:0">Same spot, same clothes, once a month. Most people say these mean more to them than the scale.</p>`}`;
    const ba = $(".baslide input", box); if (ba) ba.oninput = () => ba.parentElement.style.setProperty("--cut", ba.value + "%");
    $("#pfile", box).onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      try { const blob = await shrink(f); await photoTx("readwrite", st => st.put(Object.assign({ id: uid(), date: todayISO(), blob }, S.owner ? { owner: S.owner } : {}))); toast("Saved on this device."); drawPhotos(); }
      catch (err) { toast(err.message || "Couldn't save that photo. Your phone may be low on space."); }
    };
    $$("[data-ph]", box).forEach(b => b.onclick = () => { const p = list.find(x => x.id === b.dataset.ph);
      modal(`<img class="photoview" src="${purl(p.blob)}" alt="Progress photo"><label class="field"><span>Date taken</span><input type="date" id="phd" value="${p.date}" max="${todayISO()}"></label><div class="row"><button class="btn primary grow" id="phs">Save date</button><button class="btn danger" id="phx">Delete</button></div>`, (bg, close) => {
        $("#phs", bg).onclick = async () => { p.date = $("#phd", bg).value || p.date; await photoTx("readwrite", st => st.put(p)); close(); drawPhotos(); };
        $("#phx", bg).onclick = async () => { if (!confirm("Delete this photo? It can't be undone.")) return; await photoTx("readwrite", st => st.delete(p.id)); close(); drawPhotos(); };
      }); });
  }

  // ---------- Voice coach ----------
  const canSpeak = "speechSynthesis" in window;
  let voices = [];
  function loadVoices() { try { voices = speechSynthesis.getVoices() || []; } catch (e) { } if ($("#vname")) fillVoices(); }
  // Phones ship joke voices (Bubbles, Zarvox) and old robotic ones (Fred, Grandpa). Hide those and put the natural sounding ones first.
  const ODD_VOICE = /\b(albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|junior|ralph|fred|kathy|grandma|grandpa|eddy|flo|reed|rocko|sandy|shelley)\b/i;
  function voiceScore(v) {
    const n = v.name + " " + (v.voiceURI || ""); let sc = 0;
    if (/premium/i.test(n)) sc += 60; if (/enhanced/i.test(n)) sc += 45; if (/natural|neural/i.test(n)) sc += 50; if (/google/i.test(n)) sc += 30;
    if (/^en[-_]US/i.test(v.lang)) sc += 12; else if (/^en[-_](GB|AU|CA|IE|NZ)/i.test(v.lang)) sc += 6;
    if (/\b(ava|zoe|samantha|allison|evan|nathan|tom|joelle|noelle|susan|aaron|nicky|serena|daniel|karen|moira|aria|jenny|guy)\b/i.test(n)) sc += 8;
    return sc;
  }
  const englishVoices = () => voices.filter(v => /^en/i.test(v.lang) && !ODD_VOICE.test(v.name)).sort((a, b) => voiceScore(b) - voiceScore(a));
  function pickVoice() { const list = englishVoices(); return (S.settings.voiceName && list.find(v => v.name === S.settings.voiceName)) || list[0]; }
  const cheerOn = () => S.settings.cheer !== false;
  const CHEER = {
    set: ["That's how it's done.", "Good set. Shake it out.", "Strong work.", "You're stronger than you were last month.", "Look at you go.", "Every rep counts, and that one counted.", "Steady and strong.", "Nice and controlled. Keep that up.", "That's a deposit in the bank.", "You showed up, and now you're proving it.", "You're doing a great job. Keep at it.", "You got this.", "Keep going. You're doing great.", "Way to go. Keep it up.", "I'm proud of you. Keep pushing.", "Don't let up now. You're doing awesome.", "That's it. You're crushing it."],
    lastset: ["Last set of {n}. Give it everything you've got left.", "Final set of {n}. Make this one your best.", "One more set of {n}, and it's in the books.", "Last round of {n}. You've got this."],
    exdone: ["Nice work.", "That one's done. Well done.", "Checked off. Good job.", "Another one down.", "That's a wrap on that one.", "Great job sticking with it.", "Way to go. You're doing a great job.", "That's it. Keep at it."],
    half: ["You're halfway there. Keep that same pace.", "Halfway done. The hardest part was starting, and you already did that.", "That's half the workout behind you."],
    lastex: ["Last exercise. Finish strong.", "This is the final one. Leave it all right here.", "Last one on the list. Bring it home."],
    setdone: ["Nice work.", "Well done.", "Good set.", "That was a solid one.", "Good job.", "That one counted.", "Steady work."],
    rest: ["Let your heart rate come down. Easy breaths.", "Grab a sip of water if you need it.", "Drop your shoulders and loosen your hands.", "Rest is part of the work. Let your body recover.", "Relax your jaw and let your breathing slow down.", "Nothing to prove right now. Just breathe.", "Let the muscles you just worked go loose.", "Stand tall, breathe deep, and let it go.", "Roll your shoulders back a couple of times, nice and slow.", "You're right where you need to be. Slow, easy breaths."],
    breathe: ["Breathe in slow through your nose. Now let it out through your mouth, nice and long.", "In for four. Out for six. Let your breathing do the work.", "Take a deep breath, all the way down to your belly. And let it go.", "Slow it down. Breathe in, hold it for a second, and breathe out.", "Make your breath out a little longer than your breath in. That's what settles your heart down."],
    verse: ["Isaiah chapter 40, verse 31 says, they that wait upon the Lord shall renew their strength.", "Philippians chapter 4, verse 13 says, I can do all things through Christ which strengtheneth me.", "Nehemiah chapter 8, verse 10 says, the joy of the Lord is your strength.", "Psalm 28, verse 7 says, the Lord is my strength and my shield.", "Second Corinthians chapter 12, verse 9 says, my grace is sufficient for thee: for my strength is made perfect in weakness.", "Joshua chapter 1, verse 9 says, be strong and of a good courage.", "Psalm 73, verse 26 says, God is the strength of my heart, and my portion for ever.", "Psalm 46, verse 10 says, be still, and know that I am God.", "Matthew chapter 11, verse 28 says, come unto me, all ye that labour and are heavy laden, and I will give you rest.", "Isaiah chapter 26, verse 3 says, thou wilt keep him in perfect peace, whose mind is stayed on thee.", "Exodus chapter 33, verse 14 says, my presence shall go with thee, and I will give thee rest.", "Isaiah chapter 30, verse 15 says, in quietness and in confidence shall be your strength.", "Psalm 23 says, he leadeth me beside the still waters. He restoreth my soul.", "John chapter 14, verse 27 says, peace I leave with you, my peace I give unto you.", "Psalm 116, verse 7 says, return unto thy rest, O my soul; for the Lord hath dealt bountifully with thee."],
    during: ["You're doing great. Keep it up.", "Nice and steady. You got this.", "Keep breathing. Don't hold your breath.", "Smooth and controlled. Good form beats fast reps.", "Stay with it. You're almost there.", "Keep pushing. You're doing a great job.", "A few more. Finish this set strong.", "That's it. Keep that rhythm going.", "You're tougher than this set. Keep at it."],
    hold: ["Keep holding. You're doing great.", "Breathe through it. You got this.", "Stay tight. Almost there.", "Hold steady. Every second counts."],
    finish: ["That's a finished workout. Be proud of yourself today.", "Workout done. You kept a promise to yourself.", "You did it. Rest up, eat well, and I'll see you next time.", "All finished. That's one more day of getting stronger."]
  };
  const cheerSeen = {};
  let sinceName = 9;
  const NAMED = ["set", "setdone", "during", "hold", "exdone", "half", "lastex", "finish", "rest"];
  const firstName = () => ((P() || {}).name || "").trim().split(/\s+/)[0] || "";
  function withName(k, line) {
    sinceName++;
    const n = firstName();
    if (!n || S.settings.vname === false || !NAMED.includes(k) || sinceName < 4 || Math.random() > 0.35) return line;
    sinceName = 0;
    return `${n}, ${/^I\b|^I'/.test(line) ? line : line[0].toLowerCase() + line.slice(1)}`;
  }
  // Random, but never one of the last few lines in that group, so it doesn't sound like a recording.
  function pickCheer(k) {
    const list = CHEER[k], seen = cheerSeen[k] || (cheerSeen[k] = []), keep = Math.min(3, list.length - 1);
    const open = list.map((_, i) => i).filter(i => !seen.includes(i)), i = open[Math.floor(Math.random() * open.length)];
    seen.push(i); while (seen.length > keep) seen.shift();
    return withName(k, list[i]);
  }
  const restCheer = () => S.settings.faith !== false && Math.random() < 0.6 ? pickCheer("verse") : pickCheer("rest");
  if (canSpeak) { loadVoices(); try { speechSynthesis.addEventListener("voiceschanged", loadVoices); } catch (e) { } }
  // Phones (iPhones most of all) can drop a line that starts right after cancel(), so only cancel when something is playing and give it a beat.
  function speakNow(text, hooks) {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "en-US"; u.rate = Number(S.settings.voiceRate) || 0.95; u.pitch = 1; u.volume = 1;
    const v = pickVoice();
    if (v) { u.voice = v; u.lang = v.lang; }
    if (hooks) { u.onstart = hooks.start; u.onend = hooks.start; u.onerror = e => { if (!/interrupted|canceled/.test(e.error || "")) hooks.fail(e.error); }; }
    try { speechSynthesis.resume(); } catch (e) { }
    speechSynthesis.speak(u);
  }
  // A short buzz on phones that support it (most Android phones). iPhones ignore it, which is fine.
  const buzz = pattern => { try { if (navigator.vibrate && S.settings.buzz !== false) navigator.vibrate(pattern); } catch (e) { } };
  function say(text, force, hooks) {
    if ((!S.settings.voice && !force) || !canSpeak) return;
    try {
      // iPhone home screen apps play this fine when it's sent right away. A delay can lose the tap that allowed sound.
      if (speechSynthesis.speaking || speechSynthesis.pending) speechSynthesis.cancel();
      speakNow(text, hooks);
    } catch (e) { if (hooks) hooks.fail("blocked"); }
  }
  function testVoice(line) {
    if (!canSpeak) { toast("This browser can't speak out loud. Try Safari on iPhone or Chrome on Android."); return; }
    let heard = false;
    const fail = () => { if (heard) return; heard = true; toast("Your phone didn't play the voice. On iPhone, flip the silent switch off and turn the volume up, then try again."); };
    say(typeof line === "string" ? line : "This is your voice coach. If you can hear me, you're all set.", true, { start: () => { heard = true; }, fail });
    // Some iPhones never send the start signal, so also count it as working if the phone says it's still talking.
    setTimeout(() => { if (!heard && canSpeak && (speechSynthesis.speaking || speechSynthesis.pending)) heard = true; fail(); }, 6000);
  }
  let wakeLock = null;
  async function keepAwake(on) { try { if (on && "wakeLock" in navigator && !wakeLock) { wakeLock = await navigator.wakeLock.request("screen"); wakeLock.addEventListener("release", () => { wakeLock = null; }); } else if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; } } catch (e) { } }
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && ((S.settings.voice && location.hash.startsWith("#/workout")) || $(".circ"))) keepAwake(true); });
  const amount = it => { const r = String(it.time || it.reps); return it.time ? `${it.sets} rounds of ${r}` : `${it.sets} sets of ${/each|lower|second/.test(r) ? r : r + " reps"}`; };
  function sayItem(idx, lead) {
    const A = S.active, all = A.w.items.concat(A.w.pullup ? [A.w.pullup] : []), it = all[idx];
    if (!it) { say(A.w.cardio ? `${lead || ""} Strength work is done. Finish with ${EX[A.w.cardio.id].name}. ${A.w.cardio.note}` : `${lead || ""} That's everything. Tap finish when you're ready, and well done.`); return; }
    const started = A.items.some(r => r.sets.some(x => x.done));
    let extra = "";
    if (cheerOn() && started) {
      const live = A.items.filter(r => !r.skip), done = live.filter(itemDone).length, left = live.length - done;
      if (left === 1) extra = A.w.cardio ? "Last strength move of the day. Finish strong." : pickCheer("lastex");
      else if (!A.half && done * 2 >= live.length) { A.half = true; save(); extra = pickCheer("half"); }
    }
    const cues = EX[it.id].cues || [], tip = S.settings.vtips !== false && cues.length ? ` Tip. ${cues[(S.sessions.length + idx) % cues.length]}` : "";
    const hold = holdPlan(it), wt = helpTip(it) || weightTip(it), ns = !wt && nextStep(it), fw = !wt && !ns && firstWeight(it), heavy = wt ? ` ${wt.voice}` : ns ? ` ${ns.voice}` : fw ? (fw.bar ? " Start with just the bar." : ` Try about ${fw.lb} pounds for your first set.`) : "";
    const warm = warmups(it) ? " Do your warm-up sets first." : "";
    say(`${lead || ""} ${extra} ${started ? "Next up" : "First up"}, ${EX[it.id].name}. ${amount(it)}.${heavy}${warm}${tip}${hold ? " Tap start hold and I'll count you in." : ""}`);
    midSetCue(idx, 40);
  }
  function fillVoices() {
    const sel = $("#vname"); if (!sel) return;
    const list = englishVoices(), cur = pickVoice();
    sel.innerHTML = list.length ? list.map((v, i) => `<option value="${esc(v.name)}" ${cur && v.name === cur.name ? "selected" : ""}>${esc(v.name.replace(/\s*\(English.*\)$/, ""))}${i === 0 ? ", recommended" : ""}</option>`).join("") : `<option value="">Phone default</option>`;
  }
  function voiceCard() {
    if (!canSpeak) return "";
    const r = String(Number(S.settings.voiceRate) || 0.95);
    return `<div class="card" id="voicecard"><h3>Voice coach</h3><p class="small muted">The voice that talks you through workouts. Turn it on from the top of any workout.</p>
      <label class="field"><span>Voice</span><select id="vname"></select></label>
      <label class="field"><span>Speed</span><select id="vrate">${[["0.85", "Slower"], ["0.95", "Normal"], ["1.08", "A little faster"]].map(([v, t]) => `<option value="${v}" ${v === r ? "selected" : ""}>${t}</option>`).join("")}</select></label>
      <label class="check"><input type="checkbox" id="vcheer" ${cheerOn() ? "checked" : ""}><span><b>Encouragement along the way</b><span class="small muted" style="display:block">Cheers you on during sets, at halfway, and on your last exercise. Rest stays calm, with breathing cues${S.settings.faith !== false ? " and a Bible verse" : ""}.</span></span></label>
      <label class="check"><input type="checkbox" id="vtips" ${S.settings.vtips !== false ? "checked" : ""}><span><b>Form tips</b><span class="small muted" style="display:block">Reads one tip when each exercise comes up.</span></span></label>
      <label class="check"><input type="checkbox" id="vnm" ${S.settings.vname !== false ? "checked" : ""}><span><b>Use my first name now and then</b></span></label>
      <div class="row" style="align-items:center"><button class="btn small ghost" id="vprev">Hear it</button><a class="small" href="#/voicetest">Not working? Run a voice check</a></div>
      <details style="margin-top:10px"><summary class="small">Why don't I see more voices?</summary><p class="small muted">On iPhone, apps that run through Safari can only use Apple's standard voices. The Premium and Enhanced voices you can download in your phone's Settings only work for the phone's own features, so they won't show up here. Try a few names in the list and keep the one you like best.</p><p class="small muted">On Android, the voices come from your phone's Text to speech settings. Open Settings, search for Text to speech, and choose Speech Services by Google to hear other options.</p></details></div>`;
  }
  function bindVoiceCard() {
    if (!$("#voicecard")) return;
    fillVoices();
    $("#vname").onchange = e => { S.settings.voiceName = e.target.value; save(); testVoice("Hi there. This is how I'll sound during your workouts."); };
    $("#vrate").onchange = e => { S.settings.voiceRate = Number(e.target.value); save(); testVoice("Set one done. Strong work. Rest 60 seconds."); };
    $("#vcheer").onchange = e => { S.settings.cheer = e.target.checked; save(); };
    $("#vtips").onchange = e => { S.settings.vtips = e.target.checked; save(); };
    $("#vnm").onchange = e => { S.settings.vname = e.target.checked; save(); };
    $("#vprev").onclick = () => testVoice(`First up, Glute Bridge. 3 sets of 10 reps. ${cheerOn() ? pickCheer("set") : ""}`);
  }
  // Timed holds (planks, wall sits, stretches). Seconds only; minutes of cardio and rope rounds don't get one.
  // Timed cardio. Interval work like battle ropes counts down every round on and every rest.
  // Steady cardio gets one countdown for the whole time.
  function cardioPlan(c) {
    if (!c) return null;
    const ex = EX[c.id] || {}, txt = `${c.note || ""} ${ex.dose && ex.dose.time || ""}`, mins = Number(c.minutes) || 0;
    let m = txt.match(/(\d+) rounds of (\d+) seconds[^\d]*?(\d+) seconds/);
    if (m) { const r = +m[1], on = +m[2], off = +m[3]; return { rounds: r, on, off, onWord: "Go", offWord: "Rest", label: `Start interval timer: ${r} rounds, ${on} seconds on, ${off} off` }; }
    m = txt.match(/rounds of (\d+) seconds (\w+) and (\d+) seconds (\w+)/);
    if (m && mins) { const on = +m[1], off = +m[3], r = Math.max(1, Math.floor(mins * 60 / (on + off))); return { rounds: r, on, off, onWord: m[2] === "hard" ? "Hard" : "Go", offWord: m[4] === "easy" ? "Easy" : "Rest", label: `Start interval timer: ${r} rounds, ${on} seconds ${m[2]}, ${off} ${m[4]}` }; }
    if (mins) return { rounds: 1, on: mins * 60, off: 0, onWord: "Go", offWord: "", label: `Start ${mins} minute timer` };
    return null;
  }
  let cardioInt = null;
  function stopCardio() { clearInterval(cardioInt); cardioInt = null; const el = $(".ctimer"); if (el) el.remove(); }
  function startCardio(c) {
    const plan = cardioPlan(c); if (!plan) return;
    stopCardio(); stopHold(); clearMid(); clearInterval(timerInt); const rt = $(".timer"); if (rt) rt.remove();
    const READY = 5, RC = 2 * Math.PI * 44, fmt = n => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, "0")}`;
    let round = 1, phase = "ready", len = READY, endAt = Date.now() + READY * 1000, shown = READY, paused = 0;
    const el = document.createElement("div"); el.className = "timer ctimer"; document.body.appendChild(el);
    const left = () => Math.max(0, Math.ceil(((paused || Date.now()) <= endAt ? endAt - (paused || Date.now()) : 0) / 1000));
    const ring = () => { const a = $(".tarc", el); if (a) a.style.strokeDashoffset = (RC * (1 - Math.max(0, endAt - (paused || Date.now())) / (len * 1000))).toFixed(1); };
    const word = () => phase === "ready" ? "Get set" : phase === "on" ? plan.onWord : plan.offWord;
    const sub = () => plan.rounds > 1 ? `Round ${round} of ${plan.rounds}` : phase === "ready" ? "Starting soon" : "Keep a pace where you can still talk";
    const draw = () => {
      el.dataset.phase = phase;
      el.innerHTML = `<div class="tring"><svg viewBox="0 0 100 100" aria-hidden="true"><circle class="ttrk" cx="50" cy="50" r="44"/><circle class="tarc" cx="50" cy="50" r="44" stroke-dasharray="${RC.toFixed(1)}" transform="rotate(-90 50 50)"/></svg><b role="timer" aria-label="${esc(word())}, ${shown} seconds left">${len >= 60 ? fmt(shown) : shown}</b></div>
        <div class="grow tside"><div class="tlbl">${esc(word())}</div><div class="small muted">${esc(sub())}</div>
        <div class="tbtns"><button class="btn small" id="cpause">${paused ? "Resume" : "Pause"}</button><button class="btn small ghost" id="cstop">Stop</button></div></div>`;
      ring();
      $("#cpause", el).onclick = () => { if (paused) { endAt += Date.now() - paused; paused = 0; } else paused = Date.now(); draw(); };
      $("#cstop", el).onclick = () => stopCardio();
    };
    const next = () => {
      if (phase === "ready" || phase === "off") {
        if (phase === "off") round++;
        phase = "on"; len = plan.on;
        say(plan.rounds > 1 ? (round === plan.rounds ? `Last round. ${plan.onWord}!` : `${plan.onWord}!`) : `Go. ${Math.round(plan.on / 60)} minutes. You've got this.`);
        if (navigator.vibrate) navigator.vibrate(300);
      } else if (round < plan.rounds && plan.off) {
        phase = "off"; len = plan.off; say(plan.offWord === "Easy" ? "Ease off. Keep moving." : "Rest. Shake out your arms and breathe.");
        if (navigator.vibrate) navigator.vibrate([120, 80, 120]);
      } else {
        stopCardio(); if (navigator.vibrate) navigator.vibrate([200, 100, 200, 100, 300]);
        say("Done. That's the finisher. Great work."); toast("Finisher done.");
        const box = $("#cardioDone"); if (box && !box.checked) { box.checked = true; box.dispatchEvent(new Event("change")); }
        return;
      }
      endAt = Date.now() + len * 1000; shown = len; draw();
    };
    say("Get set."); draw();
    cardioInt = setInterval(() => {
      if (paused) return; ring(); const t = left(); if (t === shown) return; shown = t;
      if (t <= 0) return next();
      if (t <= 3 && (phase !== "on" || plan.rounds > 1 || len < 60)) say(String(t));
      else if (phase === "on" && len >= 120 && t === Math.floor(len / 2)) say("Halfway there.");
      else if (phase === "on" && len >= 120 && t === 60) say("One minute left.");
      const b = $("b", el); if (b) { b.textContent = len >= 60 ? fmt(t) : t; }
    }, 200);
  }
  function holdPlan(it) {
    const t = String(it.time || "");
    if (!t || /minute|round/.test(t)) return null;
    const nums = (t.match(/\d+/g) || []).map(Number); if (!nums.length) return null;
    const base = nums.length > 1 && S.active && Planner.phaseFor(S.active.week) > 1 ? nums[1] : nums[0];
    return { secs: holdGoal(it.id, base), base, sides: /each (side|leg|arm)/.test(t) ? 2 : 1 };
  }
  // Camera form check. Only some moves can be judged from the side with a phone camera.
  // While it's new, only admins see it. Flip FORM_EVERYONE to open it to every member.
  const FORM_EVERYONE = false;
  const FORM_IDS = new Set("sit_to_stand box_squat goblet_squat bw_squat mini_squat back_squat front_squat lm_squat reverse_lunge split_squat bulgarian_split_squat hip_hinge db_rdl bb_rdl kb_deadlift bb_deadlift glute_bridge hip_thrust pushup knee_pushup incline_pushup wall_pushup plank incline_plank side_plank side_plank_knees wall_squat standing_db_press bb_ohp".split(" "));
  const formOk = id => FORM_IDS.has(id) && (FORM_EVERYONE || !!(S.community.user && S.community.user.admin));
  let formLoad = null;
  function loadForm() {
    if (window.FormCheck) return Promise.resolve();
    if (formLoad) return formLoad;
    const me = document.querySelector('script[src*="js/app.js"]'), v = me && (me.getAttribute("src").match(/v=(\d+)/) || [])[1];
    formLoad = new Promise((ok, no) => { const el = document.createElement("script"); el.src = "js/formcheck.js" + (v ? "?v=" + v : ""); el.onload = ok; el.onerror = () => { formLoad = null; no(); }; document.head.appendChild(el); });
    return formLoad;
  }
  function openForm(id, idx) {
    const A = S.active, inWorkout = idx != null && A && A.items[idx];
    const it = inWorkout ? A.w.items.concat(A.w.pullup ? [A.w.pullup] : [])[idx] : null;
    const hp = it ? holdPlan(it) : null, nums = it ? String(it.reps || "").match(/\d+/g) : null;
    stopHold(); clearMid();
    loadForm().then(() => {
      track("form");
      FormCheck.open({
        id, name: EX[id].name, esc, icons: I, say: t => say(t, true),
        target: hp ? hp.secs : (nums ? Number(nums[nums.length - 1]) : 0),
        onLog: inWorkout ? value => {
          const rec = S.active && S.active.items[idx]; if (!rec) return;
          const si = rec.sets.findIndex(x => !x.done); if (si < 0) return toast("All your sets are already checked off.");
          rec.sets[si].reps = String(value);
          const inp = $(`.ex[data-idx="${idx}"] input[data-f=reps][data-s="${si}"]`); if (inp) inp.value = rec.sets[si].reps;
          const btn = $(`.ex[data-idx="${idx}"] [data-done="${si}"]`); if (btn) btn.click(); else save();
        } : null
      });
    }).catch(() => toast("Form check couldn't load. Check your signal and try again."));
  }
  let holdInt = null;
  function stopHold() { clearInterval(holdInt); holdInt = null; const el = $(".holdt"); if (el) el.remove(); }
  function startHold(idx) {
    const A = S.active, rec = A.items[idx], all = A.w.items.concat(A.w.pullup ? [A.w.pullup] : []), it = all[idx], plan = holdPlan(it);
    if (!plan) return;
    const si = rec.sets.findIndex(x => !x.done); if (si < 0) return;
    clearMid(); stopHold(); stopCardio(); clearInterval(timerInt); const rt = $(".timer"); if (rt) rt.remove();
    const typed = Number(rec.sets[si].reps) || 0, secs = typed >= 5 && typed <= 300 ? typed : plan.secs;
    // A few seconds to get set first. It takes a moment to grab the bar or get down into a plank.
    // Everything here runs on the real clock. Counting ticks drifted on phones, where timers can stall while the voice talks and then fire in a rush.
    const READY = 5;
    let side = 1, phase = "ready", endAt = Date.now() + READY * 1000, t = READY, holdFrom = 0, firstDone = 0;
    const left = () => Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
    const clock = n => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, "0")}`;
    const el = document.createElement("div"); el.className = "timer holdt"; document.body.appendChild(el);
    const draw = () => {
      const wait = phase !== "hold";
      el.innerHTML = `<b>${wait ? t : clock(t)}</b><div class="grow small">${phase === "switch" ? "Switch sides. Get set." : phase === "ready" ? `Get in position.${plan.sides > 1 ? " First side." : ""}` : `Hold${plan.sides > 1 ? (side === 1 ? ", first side" : ", second side") : ""}. Breathe steady.`}</div>${wait ? `<button class="btn small" id="hgo">Go now</button>` : `<button class="btn small" id="h10">+10s</button>`}<button class="btn small ghost" id="hstop">Stop</button>`;
      if (wait) $("#hgo", el).onclick = () => go1();
      else $("#h10", el).onclick = () => { endAt += 10000; t = left(); draw(); };
      $("#hstop", el).onclick = () => finish(true);
    };
    const finish = early => {
      stopHold();
      const got = early ? (phase === "hold" ? Math.floor((Date.now() - holdFrom) / 1000) : firstDone) : secs;
      if (early && got < 5) return toast("Hold stopped.");
      rec.sets[si].reps = String(got);
      const inp = $(`.ex[data-idx="${idx}"] input[data-f=reps][data-s="${si}"]`); if (inp) inp.value = rec.sets[si].reps;
      if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
      const btn = $(`.ex[data-idx="${idx}"] [data-done="${si}"]`); if (btn) btn.click();
    };
    // Start the actual hold, either when the count runs out or when they tap Go now.
    const go1 = () => {
      const second = phase === "switch";
      phase = "hold"; endAt = Date.now() + secs * 1000; holdFrom = Date.now(); t = secs;
      if (second) { side = 2; say("Go. Second side."); }
      else say(`Go. Hold for ${secs} seconds${plan.sides > 1 ? " on this side" : ""}.`);
      if (navigator.vibrate) navigator.vibrate(150);
      draw();
    };
    say("Get in position.");
    draw();
    holdInt = setInterval(() => {
      const n = left(); if (n === t) return;
      const was = t; t = n;
      if (phase !== "hold") {
        if (t <= 0) return go1();
        if (t <= 3) say(String(t));
        return draw();
      }
      const half = Math.floor(secs / 2);
      if (was > half && t <= half && secs >= 20 && cheerOn()) say(pickCheer("hold"));
      else if (was > 10 && t <= 10 && secs > 15) say("10 seconds left.");
      if (t <= 0) {
        if (plan.sides > 1 && side === 1) { firstDone = secs; phase = "switch"; endAt = Date.now() + READY * 1000; t = READY; say("Switch sides. Get set."); draw(); return; }
        return finish(false);
      }
      const b = $("b", el); if (b) b.textContent = clock(t);
    }, 200);
  }

  // One cheer partway through a set. It waits long enough for someone to get going, and stays quiet if they've already tapped done or are resting.
  let midT = null;
  const clearMid = () => { clearTimeout(midT); midT = null; };
  function midSetCue(idx, delay) {
    clearMid();
    const A = S.active; if (!A || !S.settings.voice || !cheerOn()) return;
    const it = A.w.items.concat(A.w.pullup ? [A.w.pullup] : [])[idx]; if (!it) return;
    midT = setTimeout(() => {
      midT = null;
      if (!S.active || !S.settings.voice || !location.hash.startsWith("#/workout") || $(".timer")) return;
      say(pickCheer(it.time ? "hold" : "during"));
    }, (it.time ? Math.max(8, delay - 10) : delay) * 1000);
  }
  // Voice check page. Each button plays speech a different way so we can learn which one a phone allows.
  const SILENT_WAV = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=";
  let vtCtx = null;
  routes.voicetest = () => {
    const standalone = !!(window.navigator.standalone || (window.matchMedia && matchMedia("(display-mode: standalone)").matches));
    const ios = (navigator.userAgent.match(/OS (\d+)_(\d+)/) || []).slice(1).join(".");
    const tests = [["beep", "A beep (not a voice)"], ["plain", "Voice, plain"], ["wav", "Voice after a silent sound"], ["ctx", "Voice after waking the speaker"], ["app", "Voice the way the coach does it"]];
    app.innerHTML = `${header("Voice check", "Settings", { back: "#/settings/voice" })}
      <div class="card"><p class="small">Tap each button one at a time and listen. Then take a screenshot of this page and send it over.</p>
      <p class="tiny muted">Home screen app: ${standalone ? "yes" : "no"}. iPhone software: ${ios || "not an iPhone"}. Voices found: <span id="vtn">${canSpeak ? speechSynthesis.getVoices().length : "none"}</span>.</p></div>
      ${tests.map(([k, t]) => `<div class="card tight"><button class="btn block" data-vt="${k}">${t}</button><p class="small muted" id="vt-${k}" style="margin:8px 0 0">Not tried yet</p></div>`).join("")}`;
    $$("[data-vt]").forEach(b => b.onclick = () => runVoiceTest(b.dataset.vt));
  };
  function runVoiceTest(k) {
    const out = $("#vt-" + k), log = [], show = () => { if (out) out.textContent = log.join(", ") || "Nothing happened"; };
    const text = "Testing, one, two, three.";
    const watch = u => {
      u.onstart = () => { log.push("started"); show(); };
      u.onend = () => { log.push("finished"); show(); };
      u.onerror = e => { log.push("error " + (e.error || "unknown")); show(); };
      setTimeout(() => { if (!log.length) log.push(`no start after 3 seconds (speaking ${speechSynthesis.speaking ? "yes" : "no"}, waiting ${speechSynthesis.pending ? "yes" : "no"})`); show(); }, 3000);
    };
    try {
      if (k === "beep") {
        const C = window.AudioContext || window.webkitAudioContext; if (!C) { log.push("no audio support"); return show(); }
        vtCtx = vtCtx || new C(); vtCtx.resume();
        const o = vtCtx.createOscillator(), g = vtCtx.createGain(); o.frequency.value = 660; g.gain.value = 0.2; o.connect(g); g.connect(vtCtx.destination);
        o.start(); o.stop(vtCtx.currentTime + 0.4); log.push("played, state " + vtCtx.state); return show();
      }
      if (!canSpeak) { log.push("speech not available"); return show(); }
      if (k === "wav") { const a = new Audio(SILENT_WAV); a.play().then(() => {}).catch(e => { log.push("sound blocked " + e.name); show(); }); }
      if (k === "ctx") { const C = window.AudioContext || window.webkitAudioContext; if (C) { vtCtx = vtCtx || new C(); vtCtx.resume(); const b = vtCtx.createBuffer(1, 1, 22050), src = vtCtx.createBufferSource(); src.buffer = b; src.connect(vtCtx.destination); src.start(0); } }
      if (k === "app") { const u = new SpeechSynthesisUtterance(text); u.lang = "en-US"; u.rate = Number(S.settings.voiceRate) || 0.95; const v = pickVoice(); if (v) { u.voice = v; u.lang = v.lang; } watch(u); speechSynthesis.cancel(); speechSynthesis.resume(); speechSynthesis.speak(u); }
      else { const u = new SpeechSynthesisUtterance(text); watch(u); speechSynthesis.speak(u); }
      log.push("sent"); show();
    } catch (e) { log.push("crashed " + e.message); show(); }
  }
  const doneLead = () => cheerOn() ? pickCheer("exdone") : "Nice work.";
  // Supersets: exercises 1 and 2 are a pair, then 3 and 4, and so on. One set of each back to back, then one rest.
  // Saves time without making the workout easier. Pull up practice and cardio stay on their own.
  function ssPartner(idx) {
    const A = S.active; if (!S.settings.superset || !A || A.w.comeback) return -1;
    const n = A.w.items.length; if (idx >= n) return -1;
    const j = idx % 2 ? idx - 1 : idx + 1; if (j >= n) return -1;
    return A.items[j] && !A.items[j].skip && !(A.items[idx] || {}).skip ? j : -1;
  }
  const ssTag = idx => ssPartner(idx) < 0 ? "" : `Superset ${Math.floor(idx / 2) + 1}, ${idx % 2 ? "second" : "first"}`;
  function goToEx(i) {
    if (isFocus()) showStep(stepOf(i));
    else { const c = $(`.ex[data-idx="${i}"]`); if (c) c.scrollIntoView({ behavior: "smooth", block: "start" }); }
  }
  // After a set in a superset. Returns true when it took care of what comes next.
  function ssAfterSet(idx, restS) {
    const j = ssPartner(idx); if (j < 0) return false;
    const A = S.active, me = A.items[idx], pr = A.items[j];
    if (itemDone(pr)) return false;
    const mine = me.sets.filter(x => x.done).length, theirs = pr.sets.filter(x => x.done).length, pname = EX[pr.id].name;
    if (theirs < mine) { say(`Set ${mine} done. Now ${pname}, set ${theirs + 1}. No rest.`); toast(`Now ${pname}. No rest.`); setTimeout(() => goToEx(j), 400); return true; }
    const first = Math.min(idx, j), nx = !itemDone(A.items[first]) ? first : first === idx ? j : idx;
    const nname = EX[A.items[nx].id].name, round = A.items[nx].sets.filter(x => x.done).length + 1;
    restTimer(restS, `Rest's up. Round ${round}. Start with ${nname}.`, () => { if (S.active) goToEx(nx); }, nname);
    say(`That's round ${mine}. ${cheerOn() ? pickCheer("setdone") : ""} Rest ${restS} seconds.`);
    return true;
  }
  // Between exercises: a real rest before the next one. The coach names what's next, keeps the rest calm,
  // and introduces the next exercise when the timer runs out (or right away if they tap Skip).
  function exerciseRest(idx) {
    const A = S.active; if (!A) return;
    const nx = nextOpen(0), more = nx < A.items.length || (A.w.cardio && !A.cardioDone);
    const feels = askFeel(idx);
    if (!more) { toast("Nice. That's the last one."); sayItem(nx, doneLead()); feelPanel(feels); return; }
    const it = A.w.items.concat(A.w.pullup ? [A.w.pullup] : [])[idx], secs = restSecs(it && it.heavy ? 150 : 90);
    const nextName = nx < A.items.length ? EX[A.items[nx].id].name : EX[A.w.cardio.id].name;
    clearMid();
    restTimer(secs, null, skipped => { if (S.active) sayItem(nextOpen(0), skipped ? "" : "Rest's up."); }, nextName, feels);
    if (!feels.length) toast(`Nice. Rest ${secs} seconds, then ${nextName}.`);
    say(`${doneLead()} Rest ${secs} seconds. ${nextName} is next.`);
  }
  function nextOpen(from) { const A = S.active; for (let i = from; i < A.items.length; i++) if (!A.items[i].skip && !itemDone(A.items[i])) return i; return A.items.length; }

  // ---------- Comeback week ----------
  function daysAway() { const ds = [...S.sessions, ...S.activities].map(x => x.date).sort(); if (!ds.length) return 0; return Math.round((new Date(todayISO() + "T12:00:00") - new Date(ds[ds.length - 1] + "T12:00:00")) / 864e5); }
  const comebackOn = () => !!(S.comeback && S.comeback.until >= todayISO() && S.comeback.start <= todayISO());
  // Every place that shows a workout goes through here, so a comeback week eases all of them the same way.
  function planWorkout(p, plan, label, wk) {
    const w = plannedWorkout(p, plan, label, wk), once = Planner.tune(p).once, all = [...w.items, w.pullup, w.cardio].filter(Boolean);
    all.forEach(it => { const e = EX[once[it.id]]; if (!e || !Planner.available(p, e) || all.some(x => x.id === e.id)) return;
      const from = it.id; it.id = e.id; delete it.gear; delete it.start; w.once = [...(w.once || []), from];
      if (it === w.cardio) it.note = `${it.minutes} minutes at a pace where you can still talk.`; else { delete it.time; delete it.reps; Object.assign(it, e.dose.time ? { time: e.dose.time } : { reps: e.dose.reps }); } });
    return w;
  }
  function plannedWorkout(p, plan, label, wk) {
    if (!comebackOn()) return Planner.workout(p, plan, label, wk);
    const t = Planner.tune(p), q = Object.assign({}, p, { tune: Object.assign({}, t, { boost: Math.min(t.boost, -1) }) });
    const w = Planner.workout(q, plan, label, wk);
    w.items = w.items.map(it => Object.assign({}, it, { sets: Math.min(it.sets, 2), rest: "as long as you need" }));
    if (w.pullup) w.pullup = Object.assign({}, w.pullup, { sets: Math.min(w.pullup.sets, 2) });
    if (w.cardio) w.cardio = Object.assign({}, w.cardio, { note: "Go easy this week. Half the usual effort is plenty. " + w.cardio.note });
    w.comeback = true; return w;
  }
  function comebackCard() {
    if (comebackOn()) {
      const day = Math.round((new Date(todayISO() + "T12:00:00") - new Date(S.comeback.start + "T12:00:00")) / 864e5) + 1;
      return `<div class="card comeback"><div class="vlabel">Comeback week, day ${Math.min(7, day)} of 7</div><h3>Easing back in</h3><p class="small">Every exercise is 2 sets this week, with easier versions where your plan has them. Rest as long as you need. The goal is to finish feeling like you could do more.</p><button class="btn small ghost" id="cbend">I'm ready for my full plan</button></div>`;
    }
    // Somebody who kept walking still needs to ease back into strength workouts.
    const lifts = liftDays().sort(), noLift = lifts.length ? daysAgo(lifts[lifts.length - 1]) : 0, walked = noLift >= 14 && noLift > daysAway();
    const gap = walked ? noLift : daysAway(), lb = lastBreak();
    const lastDay = walked ? lifts[lifts.length - 1] : [...S.sessions, ...S.activities].map(x => x.date).sort().pop();
    const justBack = lb && lb.until < todayISO() && daysAgo(lb.until) <= 3 && daysAgo(lb.from) - daysAgo(lb.until) >= 2 && gap >= 3;
    if ((gap < 7 && !justBack) || !S.plan || (S.comeback && S.comeback.declined === lastDay)) return "";
    return `<div class="card comeback glow"><div class="vlabel">Welcome back</div><h3>It's been ${gap} days${walked ? " since your last strength workout" : ""}. Let's ease in.</h3>${daveCard("comeback")}<p class="small">Jumping right back to where you left off is how people get sore, discouraged, or hurt. A comeback week gives you 2 sets of everything and easier versions, then you're back on your full plan.</p>
      <div class="row"><button class="btn primary grow" id="cbgo">Start my comeback week</button><button class="btn ghost" id="cbno">No thanks</button></div></div>`;
  }
  function bindComeback() {
    if ($("#cbgo")) $("#cbgo").onclick = () => { S.comeback = { start: todayISO(), until: isoOf(new Date(Date.now() + 6 * 864e5)) }; if (S.active && !S.active.items.some(it => it.sets.some(s => s.done))) S.active = null; save(); toast("Comeback week is on. Today's workout is lighter."); render(); };
    if ($("#cbno")) $("#cbno").onclick = () => { { const l = liftDays().sort().pop(), walked = l && daysAgo(l) >= 14 && daysAgo(l) > daysAway(); S.comeback = { declined: walked ? l : [...S.sessions, ...S.activities].map(x => x.date).sort().pop() }; } save(); render(); };
    if ($("#cbend")) $("#cbend").onclick = () => { S.comeback = null; if (S.active && !S.active.items.some(it => it.sets.some(s => s.done))) S.active = null; save(); toast("Back on your full plan."); render(); };
  }

  // ---------- Reminders ----------
  const PUSH_DEFAULTS = { remind: true, hour: 8, evening: true, missed: true, weekly: true, social: true, church: true, coach: true };
  const tz = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e) { return ""; } };
  const b64 = s => { const p = "=".repeat((4 - s.length % 4) % 4); const raw = atob((s + p).replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from([...raw].map(c => c.charCodeAt(0))); };
  const canPush = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  // Remembered on this device only, so signing in on a second phone never makes it look like that one is set up too.
  const pushHere = v => { try { if (v === undefined) return localStorage.getItem("renewed.push") === "1"; v ? localStorage.setItem("renewed.push", "1") : localStorage.removeItem("renewed.push"); } catch (e) { } return false; };
  // Phones only show the permission question right after a tap, so it's the first thing that happens here.
  async function turnOnPush() {
    if ((await Notification.requestPermission()) !== "granted") return false;
    const reg = await navigator.serviceWorker.ready, pr = Object.assign({}, PUSH_DEFAULTS, S.settings.push || {}), { key } = await api("push_key");
    const s = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(key) });
    await api("push_sub", { sub: s.toJSON(), tz: tz(), test: true });
    await api("push_prefs", { prefs: pr, tz: tz() });
    pushHere(true); S.settings.push = pr; S.settings.pushOn = true; save(); return true;
  }
  // Phones sometimes drop or replace a notification address without telling anybody. Once a day, make sure the server has the current one.
  async function keepPush() {
    if (!S.community.token || !navigator.onLine || !canPush() || Notification.permission !== "granted") return;
    try {
      const stamp = todayISO() + ":" + ((S.community.user || {}).id || ""); if (localStorage.getItem("renewed.pushday") === stamp) return;
      const reg = await navigator.serviceWorker.ready; let s = await reg.pushManager.getSubscription();
      if (!s) { if (!pushHere()) return; const { key } = await api("push_key"); s = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(key) }); }
      await api("push_sub", { sub: s.toJSON(), tz: tz() });
      pushHere(true); localStorage.setItem("renewed.pushday", stamp);
    } catch (e) { /* it tries again next time the app opens */ }
  }
  // Right after joining a challenge is when reminders make the most sense, so ask then. Nobody who has them on gets asked.
  async function joinedAsk(why, done) {
    const ios = devKind() === "ios", ok = canPush(), mail = S.community.hasEmail ? `<p class="tiny muted" style="margin:10px 0 0">If you skip this, we'll email you the big moments instead, unless you've turned emails off.</p>` : "";
    if (ok && Notification.permission === "granted") { try { if (await (await navigator.serviceWorker.ready).pushManager.getSubscription()) return false; } catch (e) { return false; } }
    if (!ok && !(ios && !isStandalone())) return false;
    const top = why === "ready" ? `<h2>Workout day reminders</h2><p>We'll send a short heads up on the days you picked, so you don't have to remember.</p>` : `<h2>You're in</h2><p>Want your phone to tell you when it starts, when we're halfway, and when we make it?</p>`;
    if (!ok) return !!modal(`${top}<p class="small"><b>On an iPhone, the app has to be on your home screen first.</b> Then open it from there, sign in, and turn on reminders in Settings.</p>${installSteps().replace('class="btn block"', 'class="btn primary block" data-close')}${mail}<button class="btn ghost block" data-close style="margin-top:8px">Not now</button>`);
    if (Notification.permission === "denied") return !!modal(`${top}<p class="small">Notifications are blocked for this app right now. Allow them in your phone or browser settings, then turn on reminders in Settings here.</p>${mail}<button class="btn block" data-close style="margin-top:10px">Got it</button>`);
    return !!modal(`${top}<button class="btn primary block" id="jaon">${I.bell} Turn on reminders</button><p class="tiny muted" style="margin:10px 0 0">${why === "ready" ? "You'll also hear about things like milestones and notes from Dave. You can change any of them in Settings." : "You'll also get workout day reminders. You can change any of them in Settings."}</p>${mail}<button class="btn ghost block" data-close style="margin-top:8px">Not now</button>`, (bg, close) => {
      $("#jaon", bg).onclick = async e => { const b = e.currentTarget; b.disabled = true;
        try { const on = await turnOnPush(); close(); if (on && done) done(); toast(on ? "Reminders are on. A test one is on its way." : "No problem. You can turn them on in Settings any time."); }
        catch (x) { b.disabled = false; toast(x.message || "Couldn't turn on reminders on this device."); } };
    });
  }
  async function drawReminders(box) {
    if (!box) return;
    const ok = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent), standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
    const head = `<h3>Reminders</h3><p class="small muted">Like a trainer checking in: a heads up on workout days, a gentle nudge if you haven't logged, and word when a partner cheers you on.</p>`;
    if (!S.community.token) { box.innerHTML = head + `<p class="small">Reminders need a free account so we know when to send them.</p><a class="btn block" href="#/account">Set up an account</a>`; return; }
    if (!ok) { box.innerHTML = head + `<p class="small">${ios && !standalone ? "On iPhone, add this app to your home screen first, then open it from the home screen and turn reminders on here." : "This browser can't do reminders. Try Chrome, Edge, Safari, or the installed app."}</p>`; return; }
    const reg = await navigator.serviceWorker.ready; const sub = await reg.pushManager.getSubscription();
    const pr = Object.assign({}, PUSH_DEFAULTS, S.settings.push || {});
    if (!sub || Notification.permission !== "granted") {
      box.innerHTML = head + (Notification.permission === "denied" ? `<div class="banner warn small">Notifications are blocked for this site. Turn them on in your phone or browser settings, then come back here.</div>` : `<button class="btn primary block" id="pon">${I.bell} Turn on reminders</button>`);
      if ($("#pon", box)) $("#pon", box).onclick = async () => {
        try {
          if (await turnOnPush()) toast("Reminders are on. A test one is on its way.");
          drawReminders(box);
        } catch (e) { toast(e.message || "Couldn't turn on reminders on this device."); }
      };
      return;
    }
    const tog = (k, l) => `<label class="check"><input type="checkbox" data-pk="${k}" ${pr[k] ? "checked" : ""}><span>${l}</span></label>`;
    box.innerHTML = head + `${tog("remind", "Workout day reminder")}
      <label class="field" style="margin:0 0 6px 36px"><span class="small">Send it at</span><select id="phour">${Array.from({ length: 17 }, (_, i) => i + 5).map(h => `<option value="${h}" ${pr.hour === h ? "selected" : ""}>${h % 12 || 12}:00 ${h < 12 ? "AM" : "PM"}</option>`).join("")}</select></label>
      ${tog("evening", "Evening check in if I haven't logged a planned workout (7 PM)")}${tog("missed", "A nudge if I've been away 3 days or more, or haven't started yet")}${tog("weekly", "Sunday evening week in review")}${tog("coach", "Coach notes: milestones, a word after a tough workout, help when the scale stalls, and when you're ready for more")}${tog("social", "When partners cheer, nudge, or message me, and replies to my forum posts")}${tog("church", "New challenges and devotionals")}
      <div class="row" style="margin-top:8px"><button class="btn small grow" id="ptest">Send a test</button><button class="btn small ghost grow" id="poff">Turn off on this device</button></div><p class="small" style="opacity:.6;margin-top:10px">App version 116</p>`;
    const savePrefs = async () => { const np = { hour: Number($("#phour", box).value) }; $$("[data-pk]", box).forEach(c => np[c.dataset.pk] = c.checked); S.settings.push = np; save(); try { await api("push_prefs", { prefs: np, tz: tz() }); toast("Saved."); } catch (e) { toast(e.message); } };
    $$("[data-pk]", box).forEach(c => c.onchange = savePrefs); $("#phour", box).onchange = savePrefs;
    $("#ptest", box).onclick = async () => { try { await api("push_sub", { sub: sub.toJSON(), tz: tz(), test: true }); toast("Sent. It should pop up in a few seconds."); } catch (e) { toast(e.message); } };
    $("#poff", box).onclick = async () => { try { await api("push_unsub", { endpoint: sub.endpoint }); } catch (e) {} await sub.unsubscribe(); pushHere(false); S.settings.pushOn = false; save(); drawReminders(box); };
  }

  // ---------- Account and sync ----------
  // One account does two jobs: it runs the accountability groups, and it keeps the same plan and history
  // on every device you sign in on (the website on a computer and the app on a phone).
  const SYNC_KEYS = ["profile", "plan", "sessions", "weights", "activities", "accepted", "settings", "deleted", "badges", "keyAt", "wins", "habit", "habitsDone", "measures", "comeback", "health", "breaks", "moves", "meals", "foods", "mealsets", "steps", "checks", "exNotes", "myWorkouts", "shop", "mile", "bal", "sleep"];
  let syncReady = false, syncing = false, pushTimer = null, lastPull = 0;
  const pack = () => { const o = {}; SYNC_KEYS.forEach(k => { if (S[k] !== undefined) o[k] = S[k]; }); return o; };
  function schedulePush() { if (!S.community.token || !syncReady) return; clearTimeout(pushTimer); pushTimer = setTimeout(() => { pushTimer = null; syncPush(); }, 2500); }

  // Workouts, activities, and weights from both sides are kept. For everything else, the newer copy wins.
  function merge(remote, remoteAt) {
    if (!remote || typeof remote !== "object") return;
    const del = new Set([...(S.deleted || []), ...(remote.deleted || [])]);
    // A device that was just set up with no workouts yet shouldn't overwrite a plan that has real history behind it.
    // That also goes for a device that has never synced, even when neither side has a workout yet.
    const mineN = (S.sessions || []).length, theirN = (remote.sessions || []).length;
    const localFresh = (!mineN && theirN > 0) || (!S.serverAt && !S.restoredAt && !!remote.profile && theirN >= mineN);
    const newer = localFresh || remoteAt > (S.changedAt || 0);
    const [o, n] = newer ? [S, remote] : [remote, S];
    const union = (a, b, key, drop) => { const m = new Map(); [...(a || []), ...(b || [])].forEach(x => { if (!x || x[key] == null) return; const y = m.get(x[key]); if (!y || (x._u || 0) >= (y._u || 0)) m.set(x[key], x); }); return [...m.values()].filter(x => !drop || !del.has(x[key])); };
    S.sessions = union(o.sessions, n.sessions, "id", true).sort((x, y) => x.date < y.date ? -1 : x.date > y.date ? 1 : 0);
    S.activities = union(o.activities, n.activities, "id", true);
    S.wins = union(o.wins, n.wins, "id", true);
    S.measures = union(o.measures, n.measures, "id", true);
    S.health = union(o.health, n.health, "id", true);
    S.breaks = union(o.breaks, n.breaks, "id", true);
    S.moves = union(o.moves, n.moves, "id", true);
    S.meals = union(o.meals, n.meals, "id", true);
    S.checks = union(o.checks, n.checks, "id", true);
    S.weights = union(o.weights, n.weights, "date", false);
    S.steps = union(o.steps, n.steps, "date", false).sort((x, y) => x.date < y.date ? -1 : 1);
    S.sleep = union(o.sleep, n.sleep, "date", false).sort((x, y) => x.date < y.date ? -1 : 1);
    S.deleted = [...del].slice(-1000);
    S.badges = [...new Set([...(S.badges || []), ...(remote.badges || [])])];
    // Deleted weigh ins are remembered by day and time, so logging that day again still works.
    const wdel = {}; S.deleted.forEach(x => { const m = /^w\|(\d{4}-\d\d-\d\d)\|(\d+)$/.exec(x); if (m) wdel[m[1]] = Math.max(wdel[m[1]] || 0, Number(m[2])); });
    S.weights = S.weights.filter(x => !(wdel[x.date] >= Math.max(x.at || 0, x._u || 0)));
    const mine = Object.assign({}, S.keyAt || {}), theirs = remote.keyAt || {};
    STAMPED.forEach(k => {
      const a = mine[k] || 0, b = theirs[k] || 0;
      // With stamps on either side, the later edit of that one setting wins. Older copies fall back to the whole document's time.
      const takeRemote = localFresh && remote[k] != null ? true : a || b ? b > a : newer;
      const pick = takeRemote ? remote : S;
      if (pick[k] != null) S[k] = pick[k]; else if (S[k] == null && (takeRemote ? S : remote)[k] != null) S[k] = (takeRemote ? S : remote)[k];
    });
    S.keyAt = {}; STAMPED.forEach(k => { const t = Math.max(mine[k] || 0, theirs[k] || 0); if (t) S.keyAt[k] = t; });
    S.settings = Object.assign(blank().settings, S.settings || {});
    if (S.profile) trimBadges();
    if (newer) S.changedAt = remoteAt;
  }

  async function syncPull(force) {
    if (!S.community.token || syncing || !navigator.onLine) return false;
    if (!force && Date.now() - lastPull < 60000) return false;
    syncing = true; lastPull = Date.now();
    const before = JSON.stringify(pack());
    try {
      const r = await api("sync_get");
      if (r.data) merge(r.data, r.at);
      S.serverAt = r.at || 0; syncReady = true; save(false);
      await syncPush(0);
      const changed = JSON.stringify(pack()) !== before;
      if (changed && !$(".modal-bg") && !$(".circ") && !location.hash.startsWith("#/workout") && !location.hash.startsWith("#/setup")) render();
      return true;
    } catch (e) { return false; } finally { syncing = false; }
  }

  async function syncPush(depth = 0) {
    if (!S.community.token || !syncReady || depth > 2) return false;
    const upTo = S.changedAt;
    try {
      const r = await api("sync_put", { data: pack(), base: S.serverAt || 0, stats: statsForServer(), tz: tz() });
      if (r.conflict) { merge(r.data, r.at); S.serverAt = r.at; save(false); return syncPush(depth + 1); }
      S.serverAt = r.at; S.syncedAt = Date.now(); S.skew = Math.max(-864e5, Math.min(864e5, r.at - Date.now())); if (S.changedAt === upTo) S.dirty = 0; save(false); return true;
    } catch (e) { return false; /* Offline or the server hiccuped. The next save or app open tries again. */ }
  }

  // The app can be open in two windows. When one saves, the other picks it up instead of writing its old copy back.
  window.addEventListener("storage", e => {
    if (e.key !== KEY) return;
    const was = S.community.user && S.community.user.id, view = () => JSON.stringify([pack(), S.active, S.community.token]), before = view(), mine = S.active;
    try { S = Object.assign(blank(), JSON.parse(e.newValue || "{}")); } catch (x) { return; }
    // The window doing the workout keeps its own copy of it, since every button on that screen is tied to it.
    const mid = mine && S.active && S.active.id === mine.id && location.hash.startsWith("#/workout"); if (mid) S.active = mine;
    lastSaved = snap(); rowSnap();
    if ((S.community.user && S.community.user.id) !== was) { syncReady = false; draft = null; if (S.community.token) syncPull(true); }
    if (!mid && view() !== before && !$(".modal-bg") && !$(".circ") && !(document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))) { applyTheme(); render(); }
  });
  window.addEventListener("online", () => syncPull(true));
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") syncPull(); });
  window.addEventListener("pagehide", () => {
    if (!pushTimer || !S.community.token) return;
    clearTimeout(pushTimer); pushTimer = null;
    try { fetch(API + "?a=sync_put", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json", "X-Token": S.community.token }, body: JSON.stringify({ data: pack(), base: S.serverAt || 0, stats: statsForServer(), tz: tz() }) }); } catch (e) {}
  });

  // A Show button on a password box, so people can see what they typed.
  function pwShow(...ins) {
    ins.filter(Boolean).forEach(i => {
      const w = document.createElement("div"), b = document.createElement("button"); w.className = "pwbox"; b.type = "button"; b.className = "pwshow"; b.textContent = "Show"; b.setAttribute("aria-label", "Show password");
      i.before(w); w.append(i, b);
      b.onclick = e => { e.preventDefault(); const on = i.type === "password"; i.type = on ? "text" : "password"; b.textContent = on ? "Hide" : "Show"; b.setAttribute("aria-label", on ? "Hide password" : "Show password"); };
    });
  }
  // Catches the common slips in an email address, like gmial.com. It only asks. They can always keep what they typed.
  const MAILS = ["gmail.com", "yahoo.com", "hotmail.com", "outlook.com", "icloud.com", "live.com", "comcast.net", "verizon.net", "sbcglobal.net", "roadrunner.com", "protonmail.com"];
  const REALMAIL = ["mail.com", "email.com", "ymail.com", "gmx.com", "aol.com", "msn.com", "me.com", "mac.com", "att.net", "cox.net", "proton.me", "rocketmail.com"];
  function near(a, b) {
    if (Math.abs(a.length - b.length) > 1) return false;
    const d = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => i ? j ? 0 : i : j));
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
    return d[a.length][b.length] <= 1;
  }
  function mailFix(v) {
    const m = /^([^\s@]+)@([^\s@]+)$/.exec(v.trim()); if (!m) return "";
    const was = m[2].toLowerCase(); if (MAILS.includes(was) || REALMAIL.includes(was)) return "";
    const dom = was.replace(/\.(con|cmo|ocm|vom|xom|comm|coom|cpm)$/, ".com").replace(/\.(nte|ner|nett)$/, ".net");
    const hit = MAILS.includes(dom) || REALMAIL.includes(dom) ? dom : MAILS.find(x => near(dom, x)) || (dom !== was ? dom : "");
    return hit ? m[1] + "@" + hit : "";
  }
  // Watches an email box. ok() is false the first time something looks off, and true once they've seen it.
  function mailWatch(i) {
    let kept = "", shown = "";
    const el = document.createElement("div"); el.className = "mailfix small"; el.style.display = "none"; el.setAttribute("role", "status"); (i.closest("label") || i).after(el);
    const look = () => {
      const v = i.value.trim(), f = v === kept ? "" : mailFix(v); el.style.display = f ? "" : "none"; if (!f) { shown = ""; return true; }
      // Already asking about this one. Drawing it again would swallow the tap on its button.
      if (shown === v) return false;
      shown = v;
      el.innerHTML = `<div>Did you mean <b translate="no">${esc(f)}</b>?</div><div class="row" style="margin-top:8px"><button type="button" class="btn small primary" data-mfy>Yes, fix it</button><button type="button" class="btn small ghost" data-mfn>No, keep mine</button></div>`;
      $("[data-mfy]", el).onclick = () => { i.value = f; look(); }; $("[data-mfn]", el).onclick = () => { kept = v; look(); };
      return false;
    };
    i.addEventListener("change", look);
    return { ok: () => { const r = look(); if (!r) { el.scrollIntoView({ block: "center" }); toast("Please check your email address."); } return r; } };
  }
  // Fills in a username from their name. It's only a start, and the moment they type their own, theirs stays.
  function namePick(cd, cu) {
    let own = false, seq = 0;
    const say = document.createElement("p"); say.className = "tiny muted"; say.style.margin = "-6px 0 14px"; say.setAttribute("role", "status"); cu.closest("label").after(say);
    const tell = (t, alt) => { say.innerHTML = esc(t) + (alt ? ` <button type="button" class="linkbtn tiny" data-alt>Use <span translate="no">${esc(alt)}</span></button>` : ""); if (alt) $("[data-alt]", say).onclick = () => { cu.value = alt; own = true; tell("That one's yours if you want it."); }; };
    tell("You'll sign in with this. Pick your own, or type your name above and we'll suggest one.");
    const suggest = async () => {
      const name = cd.value.trim(); if (own || !name) return;
      const n = ++seq; let u = "";
      try { u = (await api("name_try", { name })).username || ""; } catch (e) { u = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 19); }
      if (own || n !== seq || u.length < 3) return;
      cu.value = u; tell("You'll sign in with this. We picked it from your name, and you can change it to anything you'd like.");
    };
    cd.addEventListener("change", suggest);
    cu.addEventListener("input", () => { own = !!cu.value.trim(); seq++; tell("You'll sign in with this."); });
    cu.addEventListener("change", async () => {
      const v = cu.value.trim(); if (!v) { own = false; return suggest(); }
      const n = ++seq; let r; try { r = await api("name_try", { username: v }); } catch (e) { return; }
      if (n !== seq) return;
      if (r.free) tell("That one's open."); else if (r.why) tell(r.why); else tell("Somebody already has that one.", r.username);
    });
    if (cd.value.trim()) suggest();
    return { fill: async () => { if (!cu.value.trim()) { own = false; await suggest(); } } };
  }
  function authForm(box, mode, onDone) {
    if ($("#pcard")) $("#pcard").hidden = mode !== "in";
    box.innerHTML = `<div class="seg" style="margin-bottom:14px"><button data-m="up" class="${mode === "up" ? "on" : ""}">Create account</button><button data-m="in" class="${mode === "in" ? "on" : ""}">Sign in</button></div>
      ${mode === "up" ? `<label class="field"><span>Display name (what partners and the forum see)</span><input type="text" id="cd" maxlength="40" value="${esc(P().name || "")}"></label>` : ""}
      <label class="field"><span>Username</span><input type="text" id="cu" maxlength="24" autocapitalize="none" autocomplete="username" placeholder="letters, numbers, underscores"></label>
      ${mode === "up" ? `<label class="field"><span>Email (so we can tell you when you're approved and help if you forget your password)</span><input type="email" id="cem" maxlength="254" autocomplete="email" inputmode="email" placeholder="you@example.com"></label>` : ""}
      ${mode === "up" ? `<label class="field"><span>Your name, or how you heard about us (optional)</span><input type="text" id="cnote" maxlength="300" placeholder="It helps us approve your account"></label>` : ""}
      <label class="field"><span>Password</span><input type="password" id="cp" autocomplete="${mode === "up" ? "new-password" : "current-password"}" placeholder="at least 8 characters"></label>
      ${mode === "up" ? `<label class="check"><input type="checkbox" id="cadult"><span>I'm 18 or older and agree to the <a href="#/legal">terms, community rules, and privacy policy</a>.</span></label><p class="tiny muted">You'll get an email from us right away. If it doesn't show up, check your spam folder.</p>` : ""}
      <button class="btn primary block" id="cgo">${mode === "up" ? "Create account" : "Sign in"}</button>
      ${mode === "in" ? `<p class="small" style="text-align:center;margin:12px 0 0"><a href="#" id="forgot">Forgot your password?</a></p>` : ""}`;
    pwShow($("#cp", box));
    const mailC = mode === "up" ? mailWatch($("#cem", box)) : null, nameC = mode === "up" ? namePick($("#cd", box), $("#cu", box)) : null;
    if ($("#forgot", box)) $("#forgot", box).onclick = e => { e.preventDefault(); forgotHelp($("#cu", box).value.trim()); };
    $$("[data-m]", box).forEach(b => b.onclick = () => authForm(box, b.dataset.m, onDone));
    $("#cgo", box).onclick = async () => {
      const btn = $("#cgo", box);
      try {
        if (nameC) await nameC.fill();
        const body = { username: $("#cu", box).value.trim(), password: $("#cp", box).value };
        if (mode === "up") { body.email = $("#cem", box).value.trim(); body.display = $("#cd", box).value.trim(); body.note = $("#cnote", box).value.trim(); body.adult = $("#cadult", box).checked; body.ref = inviteRef(); if (!body.email) { $("#cem", box).focus(); return toast("Please add your email so we can tell you when you're approved."); } if (!mailC.ok()) return; if (!body.adult) return toast("Please confirm you're 18 or older."); }
        btn.disabled = true;
        const r = await api(mode === "up" ? "register" : "login", body);
        if (!(await claimDevice(r.user, r.token))) return;
        S.community = { token: r.token, user: r.user, group: null }; syncReady = false; save(false); keepPush();
        if (mode === "up") { S.settings.waiting = 1; try { localStorage.removeItem("renewed.invite"); } catch (e) {} }
        await syncPull(true);
        onDone(mode);
      } catch (e) { toast(e.message); } finally { btn.disabled = false; }
    };
  }

  // ---------- Getting back in ----------
  function forgotHelp(name) {
    modal(`<h2>Forgot your password?</h2>
      <p class="small">We'll email you a link that signs you right in. It works if you added an email to your account.</p>
      <label class="field"><span>Username or email</span><input type="text" id="fwho" autocapitalize="none" autocomplete="username" value="${esc(name || "")}"></label>
      <button class="btn primary block" id="fsend">Email me a sign-in link</button>
      <details class="card tips" style="margin-top:14px"><summary><b>I have a sign-in code</b></summary><div class="in">
        <p class="tiny muted" style="margin-top:0">It's the 6 digit number in your email or text.</p>
        <label class="field"><span>Username</span><input type="text" id="fcu" autocapitalize="none" autocomplete="username" value="${esc(name && !name.includes("@") ? name : "")}"></label>
        <label class="field"><span>Code</span><input type="text" id="fcc" inputmode="numeric" autocomplete="one-time-code" maxlength="7" placeholder="123456"></label>
        <label class="field"><span>New password (optional)</span><input type="password" id="fcp" autocomplete="new-password" placeholder="at least 8 characters"></label>
        <button class="btn block" id="fcgo">Sign in</button></div></details>
      <p class="small muted" style="margin-top:14px">No email on your account? Ask someone at His Place Church who helps run the app. They can text you a sign-in link.</p>
      <button class="btn ghost block" data-close>Close</button>`, (bg, close) => {
      $("#fsend", bg).onclick = async () => {
        const who = $("#fwho", bg).value.trim(); if (!who) return toast("Enter your username or email.");
        try { $("#fsend", bg).disabled = true; await api("forgot", { who }); $("#fsend", bg).outerHTML = `<div class="banner info small">If that account has an email, a sign-in link is on its way. It works for an hour. Check your spam folder too. If nothing shows up in a few minutes, ask someone who helps run the app for a sign-in link.</div>`; }
        catch (e) { toast(e.message); if ($("#fsend", bg)) $("#fsend", bg).disabled = false; }
      };
      $("#fcgo", bg).onclick = async () => {
        const username = $("#fcu", bg).value.trim(), code = $("#fcc", bg).value.trim(), np = $("#fcp", bg).value;
        if (!username || !code) return toast("Enter your username and the code.");
        if (np && np.length < 8) return toast("New passwords need at least 8 characters.");
        try { const r = await api("link_signin", { username, code, new_password: np }); close(); await finishLinkSignin(r); } catch (e) { toast(e.message); }
      };
    });
  }
  // Before anybody signs in: if this device still holds somebody else's data, take it off so the two never mix.
  async function claimDevice(u, token) {
    if (S.owner && u && S.owner !== u.id) {
      if (S.community.token) await syncPush();
      if (S.dirty && !confirm("Somebody else used the app on this device, and some of what they logged never saved to their account. If you sign in now, that part is gone for good. Sign in anyway?")) {
        const keep = S.community; S.community = { token, user: null, group: null }; try { await api("logout"); } catch (e) { /* that sign in just goes unused */ } S.community = keep; save(false);
        return false;
      }
      if (S.community.token) { await pushOff(); try { await api("logout"); } catch (e) { /* signed out here either way */ } }
      await photosTag(S.owner);
      localStorage.removeItem(KEY); draftDrop(); draft = null; S = blank(); applyTheme();
    }
    S.owner = u.id;
    try { if (localStorage.getItem("renewed.pushwas") === String(u.id)) { localStorage.removeItem("renewed.pushwas"); localStorage.removeItem("renewed.pushday"); pushHere(true); } } catch (e) { /* reminders can be turned on in Settings */ }
    return true;
  }
  // Signing out stops this device from getting that person's notifications.
  async function pushOff() {
    try {
      const reg = "serviceWorker" in navigator && await navigator.serviceWorker.getRegistration(), s = reg && reg.pushManager && await reg.pushManager.getSubscription();
      if (!s) return;
      try { await api("push_unsub", { endpoint: s.endpoint }); } catch (e) { /* the server drops it when a message bounces */ }
      await s.unsubscribe(); pushHere(false); if (S.owner) localStorage.setItem("renewed.pushwas", String(S.owner));
    } catch (e) { /* nothing was turned on here */ }
  }
  async function finishLinkSignin(r, to) {
    if (!(await claimDevice(r.user, r.token))) return;
    S.community = { token: r.token, user: r.user, group: null }; syncReady = false; save(false); keepPush();
    await syncPull(true);
    toast(r.changed ? "New password saved. You're signed in." : "You're signed in.");
    goIn(to);
  }
  // ---------- Coming in from the church portal ----------
  // Same website, so the portal hands over a one time pass and nobody types a second password.
  const goIn = to => go(!S.accepted ? "#/disclaimer" : !S.profile ? "#/setup" : to || "#/today");
  const signedAs = () => S.community.token && S.community.user ? S.community.user : null;
  async function portalArrive(pass, to) {
    let r; const move = to === "switch"; to = to === "challenges" ? "#/challenges" : "";
    try { r = await api("portal_check", { pass }); }
    catch (e) { return modal(`<h2>That didn't go through</h2><p>${esc(e.message)}</p><a class="btn primary block" href="/portal/fitness">Back to the portal</a><button class="btn ghost block" data-close style="margin-top:8px">Close</button>`); }
    const me = signedAs();
    if (r.linked && move) return portalMove(pass, r, me);
    if (r.linked) {
      if (me && me.id === r.linked.id) { toast("You're already signed in."); return goIn(to); }
      if (!me) return portalEnter({ pass }, to);
      return modal(`<h2>Switch accounts?</h2><p>This device is signed in as <b>@${esc(me.username)}</b>. Your portal goes with <b>@${esc(r.linked.username)}</b>.</p>${me.portal ? "" : `<p class="small">If @${esc(me.username)} is really yours, you can connect your portal to it instead.</p>`}<button class="btn primary block" id="psw">Switch to @${esc(r.linked.username)}</button><button class="btn ghost block" data-close style="margin-top:8px">Stay as @${esc(me.username)}</button>${me.portal ? "" : `<button class="btn ghost block" id="pmv" style="margin-top:8px">Connect my portal to @${esc(me.username)}</button>`}`, (bg, close) => { $("#psw", bg).onclick = async () => { try { await portalEnter({ pass }, to); close(); } catch (e) { toast(e.message); } }; if ($("#pmv", bg)) $("#pmv", bg).onclick = () => { close(); portalMove(pass, r, me); }; });
    }
    const first = (r.name || "").split(" ")[0], here = me && !me.portal ? me : null, known = !!(here || r.match);
    const have = `<details class="card tips"><summary><b>${known ? "I have a different fitness account" : "I already have a fitness account"}</b></summary><div class="in"><p class="small" style="margin-top:0">Sign in one last time and we'll connect it. You'll keep all your history.</p>
        <label class="field"><span>Username</span><input type="text" id="pu" maxlength="24" autocapitalize="none" autocomplete="username"></label><label class="field"><span>Password</span><input type="password" id="ppw" autocomplete="current-password"></label>
        <button class="btn block" data-ph="login">Connect it</button><p class="tiny muted" style="margin:8px 0 0">Don't remember it? Close this, tap Forgot your password on the sign in screen, then come back through the portal.</p></div></details>`;
    const fresh = `<details class="card tips"${here || r.match ? "" : " open"}><summary><b>I'm new here</b></summary><div class="in">
        <label class="field"><span>What should people call you?</span><input type="text" id="pdn" maxlength="40" value="${esc(first)}"></label><p class="tiny muted" style="margin:-6px 0 10px">Partners and the forum see this name.</p>
        ${r.email ? `<label class="check"><input type="checkbox" id="pem" checked><span>Use my portal email for sign-in help and a note of encouragement now and then</span></label>` : ""}
        <label class="check"><input type="checkbox" id="pad"><span>I'm 18 or older and agree to the <a href="#/legal" target="_blank">terms, community rules, and privacy policy</a>.</span></label>
        <button class="btn ${here || r.match ? "" : "primary"} block" data-ph="new">Get started</button></div></details>`;
    modal(`<h2>Welcome${first ? `, ${esc(first)}` : ""}</h2><p>You're signed in to the church portal, so you don't need another password here.</p>
      ${here ? `<div class="card tight"><b class="small">You're using @${esc(here.username)} on this device</b><p class="tiny muted" style="margin:4px 0 10px">Connect it to your portal and your history stays right where it is.</p><button class="btn primary block" data-ph="here">Connect @${esc(here.username)}</button></div>` : ""}
      ${r.match && !(here && here.username === r.match.username) ? `<div class="card tight"><b class="small">Is this you? ${esc(r.match.display)}, @${esc(r.match.username)}</b><p class="tiny muted" style="margin:4px 0 10px">This fitness account has the same email as your portal.</p><button class="btn ${here ? "" : "primary"} block" data-ph="match">Yes, that's my account</button></div>` : ""}
      ${known ? have + fresh : fresh + have}`, (bg, close) => {
      $$("[data-ph]", bg).forEach(b => b.onclick = async () => {
        const how = b.dataset.ph, o = { pass, how };
        if (how === "login") { o.username = $("#pu", bg).value.trim(); o.password = $("#ppw", bg).value; if (!o.username || !o.password) return toast("Enter your username and password."); }
        if (how === "new") { o.display = $("#pdn", bg).value.trim(); o.email = !!($("#pem", bg) && $("#pem", bg).checked); o.adult = $("#pad", bg).checked; if (!o.adult) return toast("Please confirm you're 18 or older."); }
        b.disabled = true;
        try { await portalEnter(o, to); close(); } catch (e) { toast(e.message); b.disabled = false; }
      });
    });
  }
  // They connected the wrong fitness account, or tapped I'm new here when they already had one.
  function portalMove(pass, r, me) {
    const here = me && !me.portal && me.id !== r.linked.id ? me : null, match = r.match && !(here && here.username === r.match.username) ? r.match : null;
    modal(`<h2>Use a different account</h2><p>Your portal sign in opens <b>@${esc(r.linked.username)}</b> right now. Pick the account it should open instead.</p>
      ${here ? `<button class="btn primary block" data-pm="here" style="margin-bottom:10px">Use @${esc(here.username)}, on this device</button>` : ""}
      ${match ? `<button class="btn ${here ? "" : "primary "}block" data-pm="match" style="margin-bottom:10px">Use @${esc(match.username)}, same email as my portal</button>` : ""}
      <div class="card tight"><b class="small">${here || match ? "Or sign in to another one" : "Sign in to the right one"}</b>
        <label class="field" style="margin-top:8px"><span>Username</span><input type="text" id="mu" maxlength="24" autocapitalize="none" autocomplete="username"></label><label class="field"><span>Password</span><input type="password" id="mpw" autocomplete="current-password"></label>
        <button class="btn ${here || match ? "" : "primary "}block" data-pm="login">Use this account</button></div>
      <p class="tiny muted">Anything you logged in @${esc(r.linked.username)} stays there. It doesn't move over. Don't remember your password? Ask your church admin to switch it for you.</p>
      <button class="btn ghost block" data-close>Keep @${esc(r.linked.username)}</button>`, (bg, close) => {
      $$("[data-pm]", bg).forEach(b => b.onclick = async () => {
        const o = { pass, how: b.dataset.pm, move: 1 };
        if (o.how === "login") { o.username = $("#mu", bg).value.trim(); o.password = $("#mpw", bg).value; if (!o.username || !o.password) return toast("Enter your username and password."); }
        b.disabled = true;
        try { await portalEnter(o); close(); } catch (e) { toast(e.message); b.disabled = false; }
      });
    });
  }
  async function portalEnter(o, to) {
    const old = S.community.token, same = signedAs();
    const r = await api("portal_go", o);
    // Same person, same device: keep everything as it is and just use the new sign in.
    if (same && same.id === r.user.id) { S.community.token = r.token; S.community.user = r.user; save(false); fetch(API + "?a=logout", { method: "POST", headers: { "Content-Type": "application/json", "X-Token": old }, body: "{}" }).catch(() => {}); toast("Connected. Your portal sign in works here now."); return goIn(to); }
    await finishLinkSignin(r, to);
  }
  // The home screen app keeps its own sign in, so it can't see the portal. A code from the portal bridges the two.
  function portalHelp() {
    if (!isStandalone()) { location.href = "/portal/fitness?go=1"; return; }
    modal(`<h2>Use your church portal sign in</h2><ol class="small steps"><li>Open the church portal on this phone and sign in.</li><li>Tap <b>Fitness app</b>. If it's your first time, tap <b>Open the fitness app</b> and get set up, then go back to that page.</li><li>Tap <b>Get a sign-in code</b> and type it in here.</li></ol>
      <label class="field" style="margin-top:12px"><span>Username</span><input type="text" id="phu" autocapitalize="none" autocomplete="username"></label><label class="field"><span>Code</span><input type="text" id="phc" inputmode="numeric" autocomplete="one-time-code" maxlength="7" placeholder="123456"></label>
      <button class="btn primary block" id="phgo">Sign in</button><a class="btn block" href="/portal/fitness" target="_blank" rel="noopener" style="margin-top:8px">Open the portal</a>`, (bg, close) => {
      $("#phgo", bg).onclick = async () => { const username = $("#phu", bg).value.trim(), code = $("#phc", bg).value.trim(); if (!username || !code) return toast("Enter your username and the code."); try { const r = await api("link_signin", { username, code }); close(); await finishLinkSignin(r); } catch (e) { toast(e.message); } };
    });
  }
  document.addEventListener("click", e => { if (e.target.closest && e.target.closest("[data-portalin]")) { e.preventDefault(); portalHelp(); } });
  async function linkLogin(token, to) {
    let who; const dest = to === "writeback" ? "#/writeback" : "", land = () => dest ? go(dest) : goIn(), me = signedAs();
    try { who = await api("link_check", { token }); }
    catch (e) {
      if (me) return land();
      return modal(`<h2>That link didn't work</h2><p>${esc(e.message)}</p><p class="small muted">We can email you a fresh one.</p><button class="btn primary block" id="lnew">Send me a new link</button><button class="btn ghost block" data-close style="margin-top:8px">Close</button>`, (bg, close) => { $("#lnew", bg).onclick = () => { close(); forgotHelp(""); }; });
    }
    // Already signed in here as the same person, so there's nothing to ask.
    if (me && me.username === who.username) return land();
    // The button in a personal note. It can answer the note, and that's all.
    if (who.reply) {
      if (!dest || !who.note) return modal(`<h2>Sign in to keep going</h2><p>That button opens the app now, but it doesn't sign you in anymore. That keeps your account safe if an email ever lands in the wrong place.</p><a class="btn primary block" href="#/account" data-close>Sign in</a><button class="btn block" id="lnew2" style="margin-top:8px">Email me a sign in link</button>`, (bg, close) => { $("#lnew2", bg).onclick = () => { close(); forgotHelp(""); }; });
      return modal(`<h2>Write ${esc(who.note.from)} back</h2><div class="fbreply" style="margin-top:0"><div class="tiny"><b>${esc(who.note.from)}</b></div><div class="small" style="white-space:pre-wrap">${esc(who.note.body)}</div></div>
        <label class="field" style="margin-top:14px"><span>Your answer</span><textarea id="nrb" maxlength="2000" rows="5" placeholder="Write it the way you'd say it."></textarea></label>
        <p class="tiny muted">Only the people who run the app see this. Please don't include health details you'd rather keep private.</p>
        <button class="btn primary block" id="nrs">Send it</button>`, (bg, close) => {
        $("#nrs", bg).onclick = async e => { const b = e.currentTarget, body = $("#nrb", bg).value.trim(); if (!body) return toast("Write something first."); b.disabled = true;
          try { await api("note_reply", { token, body }); close(); toast(`Sent. ${who.note.from} will see it in the app.`); } catch (x) { b.disabled = false; toast(x.message); } };
      });
    }
    // From one of our emails. One tap and they're in.
    if (to !== null) return modal(`<h2>Hi, ${esc(who.display)}</h2><p>Tap below and you're signed in as @${esc(who.username)}.</p>${me ? `<p class="small muted">@${esc(me.username)} is signed in on this device right now. This switches it to your account.</p>` : ""}<button class="btn primary block" id="lin">${dest ? "Sign in and write back" : "Sign in"}</button><button class="btn ghost block" data-close style="margin-top:8px">Not now</button>`, (bg, close) => {
      $("#lin", bg).onclick = async e => { const b = e.currentTarget; b.disabled = true; try { const r = await api("link_signin", { token }); close(); await finishLinkSignin(r, dest); if (dest) go(dest); } catch (x) { b.disabled = false; toast(x.message); } };
    });
    modal(`<h2>Welcome back, ${esc(who.display)}</h2><p class="small muted" style="margin-top:-6px">Signing in as @${esc(who.username)}</p>
      <p class="small">Want to pick a new password while you're here? It's what you'll use on your other phone or computer. You can skip it.</p>
      <label class="field"><span>New password</span><input type="password" id="lnp" autocomplete="new-password" placeholder="at least 8 characters"></label>
      <label class="field"><span>New password again</span><input type="password" id="lnp2" autocomplete="new-password"></label>
      <button class="btn primary block" id="lgo">Save password and sign in</button>
      <button class="btn ghost block" id="lskip" style="margin-top:8px">Just sign me in</button>`, (bg, close) => {
      pwShow($("#lnp", bg), $("#lnp2", bg));
      const done = async np => {
        try { const r = await api("link_signin", { token, new_password: np || "" }); close(); await finishLinkSignin(r); } catch (e) { toast(e.message); }
      };
      $("#lgo", bg).onclick = () => {
        const n = $("#lnp", bg).value; if (n.length < 8) return toast("New passwords need at least 8 characters.");
        if (n !== $("#lnp2", bg).value) return toast("The new passwords don't match.");
        done(n);
      };
      $("#lskip", bg).onclick = () => done("");
    });
  }

  routes.account = () => {
    const c = S.community, setupDone = S.accepted && S.profile;
    if (c.token) {
      app.innerHTML = `${header("Your account", "Signed in", { back: setupDone ? "#/settings" : "#/welcome", noGear: true })}
        <div class="card glow"><div class="row"><div class="avatar" style="background:${colorFor(c.user.username)}">${esc(c.user.display[0] || "?").toUpperCase()}</div><div class="grow"><b>${esc(c.user.display)}</b><div class="small muted">@${esc(c.user.username)}</div></div></div>
          <p class="small" style="margin:12px 0 0">Your plan, workouts, and weigh ins are saved to this account. ${c.user.nopass ? "On another phone or computer, come in through the church portal and everything shows up there too." : "Sign in with the same username and password on your phone or computer and everything shows up there too."}</p>
          ${c.user.portal ? `<p class="small" style="margin:8px 0 0">${I.check} Connected to your church portal sign in. <a href="/portal/fitness">Not the right account?</a></p>` : ""}
          <p class="tiny muted" style="margin:8px 0 0" id="synced">${S.syncedAt ? "Last synced " + ago(S.syncedAt / 1000) : "Not synced yet"}</p></div>
        <button class="btn primary block" id="snow">Sync now</button>
        <details class="card tips" style="margin-top:14px"><summary><b>${c.user.nopass ? "Add a password (optional)" : "Change password"}</b></summary><div class="in">
          ${c.user.nopass ? `<p class="small" style="margin-top:0">You come in through the church portal, so you don't need one. Add a password if you'd also like to sign in here with your username.</p>` : ""}<label class="field"${c.user.nopass ? " hidden" : ""}><span>Current password</span><input type="password" id="pwo" autocomplete="current-password"></label>
          <label class="field"><span>New password</span><input type="password" id="pwn" autocomplete="new-password" placeholder="at least 8 characters"></label>
          <label class="field"><span>New password again</span><input type="password" id="pwn2" autocomplete="new-password"></label>
          <button class="btn block" id="pwgo">${c.user.nopass ? "Save password" : "Change password"}</button>
          <p class="tiny muted" style="margin:8px 0 0"${c.user.nopass ? " hidden" : ""}>Got a temporary password from us? Put it in as your current password, then choose your own.</p></div></details>
        <details class="card tips" id="emcard"><summary><b>Email</b> <span class="tiny muted" id="emstate"></span></summary><div class="in">
          <p class="small" style="margin-top:0">If you ever forget your password, we'll send a sign-in link here. It's never shown to anyone.</p>
          <label class="field"><span>Email</span><input type="email" id="emv" maxlength="254" autocomplete="email" inputmode="email" placeholder="you@example.com"></label>
          <button class="btn block" id="emgo">Save email</button>
          <label class="check" style="margin-top:12px"><input type="checkbox" id="emcoach" checked><span>When reminders aren't on, email me a note of encouragement now and then. Usually about once a week, never more than once a day. A challenge you join can add up to three.</span></label></div></details>
        ${setupDone ? `<a class="btn block" href="#/today" style="margin-top:10px">Go to today</a>` : `<a class="btn block" href="#/disclaimer" style="margin-top:10px">Continue setting up</a>`}`;
      const emC = $("#emv") ? mailWatch($("#emv")) : null; pwShow($("#pwo"), $("#pwn"), $("#pwn2"));
      api("my_email").then(r => { S.community.hasEmail = r.email ? 1 : 0; save(false); if (!$("#emv")) return; $("#emv").value = r.email || ""; $("#emstate").textContent = r.email ? "(added)" : "(not added)"; $("#emcoach").checked = r.mail !== 0; if (!r.email) $("#emcard").open = true; }).catch(() => {});
      $("#emcoach").onchange = async e => { try { await api("mail_pref", { on: e.target.checked }); toast(e.target.checked ? "Encouragement emails are on." : "No more encouragement emails. Sign-in links still work."); } catch (x) { e.target.checked = !e.target.checked; toast(x.message); } };
      $("#emgo").onclick = async () => {
        try { if (emC && !emC.ok()) return; const r = await api("set_email", { email: $("#emv").value.trim() }); $("#emv").value = r.email; S.community.hasEmail = r.email ? 1 : 0; save(false); $("#emstate").textContent = r.email ? "(added)" : "(not added)"; toast(r.email ? "Saved. You can now get a sign-in link if you forget your password." : "Email removed."); } catch (e) { toast(e.message); }
      };
      $("#pwgo").onclick = async () => {
        const o = $("#pwo").value, n = $("#pwn").value;
        if (n !== $("#pwn2").value) return toast("The new passwords don't match.");
        if (n.length < 8) return toast("New passwords need at least 8 characters.");
        try { await api("change_password", { password: o, new_password: n }); if (S.community.user.nopass) { S.community.user.nopass = 0; save(false); toast("Password saved. You can sign in with it or through the portal."); return render(); } ["#pwo", "#pwn", "#pwn2"].forEach(x => $(x).value = ""); toast("Password changed. Your other devices will need to sign in again."); } catch (e) { toast(e.message); }
      };
      $("#snow").onclick = async () => { const ok = await syncPull(true); toast(ok ? "All synced." : "Couldn't reach the server. Your data is still safe on this device."); if (location.hash === "#/account") render(); };
      return;
    }
    const required = !!S.accepted;
    app.innerHTML = `${header(required ? "Create your account" : "Your account", required ? (S.profile ? "One quick step" : "Step 1 of 2") : "Phone and computer", { back: required ? null : "#/welcome", noGear: true })}
      <div class="card"><h3>Your username and password</h3><ul class="small" style="padding-left:20px;margin:0">
        <li>Keeps your plan and history safe, and in sync on your phone and your computer.</li>
        <li>Switch phones without losing a thing.</li>
        <li>Opens up accountability partners, the forum, and groups once your account is approved.</li>
        <li>Free. No ads, and we never sell your email. Your actual weight is never shown to anyone.</li></ul></div>
      <div class="card" id="authbox"></div>
      <div class="card tight" id="pcard" hidden><b class="small">Have a login for the His Place Church portal?</b><p class="tiny muted" style="margin:4px 0 10px">It works here too. No new password.</p><button class="btn block" data-portalin>Use my church portal sign in</button></div>
      <p class="tiny muted" style="text-align:center">Already have an account from another phone or computer? Tap Sign in above.</p>
      <div id="skipbox"></div>`;
    // Only offered when the server truly can't be reached, so nobody gets locked out of a workout.
    if (required) (navigator.onLine ? checkApi() : Promise.resolve(false)).then(ok => {
      if (ok || !$("#skipbox")) return;
      $("#skipbox").innerHTML = `<div class="banner warn small">We can't reach the server right now. <a href="#" id="skipacc">Continue for now</a> and we'll ask you to sign in next time.</div>`;
      $("#skipacc").onclick = e => { e.preventDefault(); skipAccount = true; go(S.profile ? "#/today" : "#/setup"); };
    });
    authForm($("#authbox"), S.community.token || !S.accepted ? "in" : "up", mode => {
      toast(mode === "up" ? "You're signed up. We just sent you an email." : "Signed in. Your plan is here.");
      go(!S.accepted ? "#/disclaimer" : !S.profile ? "#/setup" : "#/today");
    });
  };

  function exportData() {
    const data = { ...S, community: { token: null, user: null, group: null }, serverAt: 0, syncedAt: 0, owner: undefined, dirty: undefined, exportedAt: new Date().toISOString(), app: APP };
    const blob = new Blob([JSON.stringify(data, null, 1)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `renewed-strength-backup-${todayISO()}.json`; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  function importData() {
    const inp = document.createElement("input"); inp.type = "file"; inp.accept = "application/json,.json";
    inp.onchange = async () => {
      try { const d = JSON.parse(await inp.files[0].text()); if (!Array.isArray(d.sessions)) throw 0;
        await syncPull(true);
        const keepC = S.community, keepO = S.owner, gone = new Set([...(S.deleted || []), ...(d.deleted || [])]);
        // Anything in the backup that was deleted later comes back under a new id, or the next sync would delete it again.
        Object.keys(ROWS).filter(k => ROWS[k] === "id").forEach(k => { if (Array.isArray(d[k])) d[k].forEach(x => { while (x && x.id && gone.has(x.id)) x.id += "r"; }); });
        S = Object.assign(blank(), d, { community: keepC, owner: keepO, active: null, restoredAt: Date.now(), serverAt: 0 }); save(); toast("Restored."); go("#/today");
      } catch (e) { toast("That file doesn't look like a backup."); }
    };
    inp.click();
  }

  // Accent colors people can pick: [key, name, dark mode color, light mode color]. Must match the CSS.
  const ACCENTS = [["green", "Green", "#9be15d", "#2f9e44"], ["purple", "Purple", "#b794ff", "#7c3aed"], ["pink", "Pink", "#ff8cc6", "#c2185b"], ["orange", "Orange", "#ff7a1a", "#c2410c"], ["blue", "Blue", "#7f9cff", "#2952cc"], ["gold", "Gold", "#ffc542", "#946200"]];
  function applyTheme() { document.documentElement.dataset.theme = S.settings.theme; if (S.settings.accent && S.settings.accent !== "green") document.documentElement.dataset.accent = S.settings.accent; else delete document.documentElement.dataset.accent; document.documentElement.classList.toggle("easy", !!S.settings.easy); [1, 2, 3].forEach(n => document.documentElement.classList.toggle("ts" + n, Number(S.settings.textSize) === n)); const m = $('meta[name="theme-color"]'); if (m) m.content = S.settings.theme === "light" ? "#f2f2f7" : "#000000"; }

  // ---------- Opened from a notification ----------
  function showNotice(title, body) {
    if (!title && !body) return;
    modal(`<div class="bigcheck" style="background:var(--blue)">${I.bell}</div><h2 style="text-align:center">${esc(title)}</h2><p style="text-align:center">${esc(body)}</p><button class="btn primary block" data-close>Got it</button>`);
  }
  // The service worker saves the tapped notification. Check for it on open, on return, and when told to.
  async function checkNotice() {
    try {
      if (!("caches" in window)) return;
      const c = await caches.open("renewed-notice"); const r = await c.match("/fit/__notice"); if (!r) return;
      await c.delete("/fit/__notice");
      const m = await r.json(); if (!m || Date.now() - (m.at || 0) > 36e5) return;
      if (m.hash && location.hash !== m.hash && S.profile && S.community.token) location.hash = m.hash;
      setTimeout(() => showNotice(m.title, m.body), 400);
    } catch (e) { }
  }
  if ("serviceWorker" in navigator) navigator.serviceWorker.addEventListener("message", e => {
    const m = e.data || {};
    if (m.type === "notice-check") checkNotice();
    else if (m.type === "notification") { if (m.hash && location.hash !== m.hash) location.hash = m.hash; setTimeout(() => showNotice(m.title, m.body), 300); }
  });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") setTimeout(checkNotice, 300); });
  setTimeout(checkNotice, 700);
  const launch = new URLSearchParams(location.search);
  if (launch.has("login")) {
    const lt = launch.get("login"), lto = launch.get("to");
    try { history.replaceState(null, "", location.pathname + location.hash); } catch (e) {}
    setTimeout(() => linkLogin(lt, lto), 500);
  }
  const pp = /^#\/portal\/([a-f0-9]{48})(?:\/(switch|challenges))?$/.exec(location.hash);
  if (pp) {
    // Out of the address bar right away, so a one time pass doesn't sit in the history.
    try { history.replaceState(null, "", location.pathname + "#/today"); } catch (e) {}
    setTimeout(() => portalArrive(pp[1], pp[2]), 400);
  }
  if (launch.has("nt") || launch.has("nb")) {
    const nt = launch.get("nt") || "", nb = launch.get("nb") || "";
    try { history.replaceState(null, "", location.pathname + location.hash); } catch (e) {}
    setTimeout(() => showNotice(nt, nb), 600);
  }

  // ---------- Boot ----------
  applyTheme();
  if (S.plan && S.profile) { const fresh = Planner.build(S.profile, S.plan.startDate); S.plan = Object.assign(fresh, { startDate: S.plan.startDate, ...(S.plan.asOf ? { asOf: S.plan.asOf } : {}) }); }
  if (S.profile && S.plan) saveOld();
  render();
  // The year of devotionals is the biggest file, so it loads after the first screen is up, then fills in.
  (() => {
    if (typeof DAILY !== "undefined") return;
    const me = document.querySelector('script[src*="js/app.js"]'), v = me && (me.getAttribute("src").match(/v=(\d+)/) || [])[1];
    const el = document.createElement("script"); el.src = "js/devotions.js" + (v ? "?v=" + v : ""); el.async = true;
    el.onload = () => {
      const name = (location.hash.replace(/^#\/?/, "") || "today").split("/")[0], typing = document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
      if (["today", "devotions"].includes(name) && !$(".modal-bg") && !typing) render();
    };
    document.head.appendChild(el);
  })();
  if (S.community.token) syncPull(true);
  // Refresh who's signed in each time the app opens or comes back, so a new admin, an approval, or a name change shows right away.
  async function refreshMe() {
    if (!S.community.token || !navigator.onLine || Date.now() - meAt < 60000) return;
    try {
      const r = await api("me"); meAt = Date.now();
      const old = S.community.user || {}, nu = r.user || {}, mail = r.has_email ? 1 : 0;
      const changed = ["admin", "status", "suspended", "display"].some(k => old[k] !== nu[k]) || S.community.hasEmail !== mail;
      S.community.user = nu; S.community.hasEmail = mail; save(false);
      let annNew = false;
      try { const old = JSON.parse(localStorage.getItem("renewed.ann") || "null"); if (r.announce) { annNew = !old || old.id !== r.announce.id; localStorage.setItem("renewed.ann", JSON.stringify(r.announce)); } else if (old) localStorage.removeItem("renewed.ann"); } catch (e) { }
      try { const nx = JSON.stringify({ u: nu.id, reply: r.reply || null, poll: r.poll || null, note: r.note || null }); if (nx !== localStorage.getItem("renewed.inbox")) { annNew = annNew || !!(r.reply || r.poll || r.note); localStorage.setItem("renewed.inbox", nx); } } catch (e) { }
      const busy = $(".circ") || location.hash.startsWith("#/workout") || $(".modal") || (document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName));
      if ((changed || annNew) && !busy) render();
    } catch (e) {}
  }
  // Spanish is a draft. Admins can turn it on in Settings, and a reviewer can open it with ?lang=es.
  try { const l = new URLSearchParams(location.search).get("lang"); if (l === "es" || l === "en") { S.settings.lang = l; save(false); history.replaceState(null, "", location.pathname + location.hash); } } catch (e) { /* the language stays as it was */ }
  if (S.settings.lang === "es") { const s = document.createElement("script"); s.src = "js/es.js?v=" + (/v=(\d+)/.exec((document.querySelector('script[src*="app.js"]') || {}).src || "") || [0, "0"])[1]; document.head.appendChild(s); }
  refreshMe(); keepPush();
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") { refreshMe(); keepPush(); } });
  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    // When a new version takes over, reload into it, but never mid workout, in a pop up, or while typing.
    const hadSW = !!navigator.serviceWorker.controller;
    let updateReady = false;
    const safe = () => !$(".circ") && !location.hash.startsWith("#/workout") && !location.hash.startsWith("#/setup") && !location.hash.startsWith("#/prayerwalk") && !$(".modal-bg") && !(document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName));
    const tryReload = () => { if (updateReady && safe()) { updateReady = false; location.reload(); } };
    navigator.serviceWorker.addEventListener("controllerchange", () => { if (!hadSW) return; updateReady = true; tryReload(); });
    window.addEventListener("hashchange", () => setTimeout(tryReload, 50));
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") tryReload(); });
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
})();
