/* Renewed Strength: main app. Vanilla JS, data stays on the device unless the user joins the community. */
(() => {
  "use strict";
  const APP = "Renewed Strength";
  const KEY = "renewed.v1";
  const API = (window.RS_CONFIG && window.RS_CONFIG.api) || "api/";
  const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const app = document.getElementById("app");
  const tabs = document.getElementById("tabs");

  // ---------- State ----------
  const blank = () => ({ profile: null, plan: null, sessions: [], weights: [], activities: [], accepted: null, active: null, settings: { theme: "dark", faith: true }, community: { token: null, user: null, group: null } });
  let S;
  try { S = Object.assign(blank(), JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) { S = blank(); }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast("Couldn't save on this device. Storage may be full or blocked."); } };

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
  const yt = id => `https://www.youtube.com/watch?v=${id}`;
  const ytSearch = name => `https://www.youtube.com/results?search_query=${encodeURIComponent(name + " proper form physical therapist")}`;
  const colorFor = s => ["#9be15d", "#3ec7e0", "#ff4f5e", "#ffc542", "#a98bff", "#ff8ad8"][[...String(s)].reduce((a, c) => a + c.charCodeAt(0), 0) % 6];

  const I = {
    today: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/></svg>',
    plan: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="17" rx="3"/><path d="M3 9h18M8 2v4M16 2v4"/></svg>',
    log: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19V5M4 19h16M8 15l4-4 3 3 5-6"/></svg>',
    lib: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 9l5 3-5 3z" fill="currentColor"/></svg>',
    group: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5"/><circle cx="17" cy="9" r="2.5"/><path d="M16.5 14.6c2.6.2 4.4 2 5 4.9"/></svg>',
    gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M15 5l-7 7 7 7"/></svg>',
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
    const close = () => { bg.remove(); document.body.style.overflow = ""; };
    bg.addEventListener("click", e => { if (e.target === bg || e.target.closest("[data-close]")) close(); });
    document.body.appendChild(bg); document.body.style.overflow = "hidden";
    if (onMount) onMount(bg, close);
    return close;
  }

  function verseCard(v, label = "Today's encouragement") {
    if (!v || !S.settings.faith) return "";
    return `<div class="card verse"><div class="tiny muted" style="text-transform:uppercase;letter-spacing:.06em;font-weight:700;margin-bottom:6px">${esc(label)}</div>
      <p style="font-size:1.05rem;font-style:italic;margin-bottom:6px">"${esc(v.text)}"</p>
      <p class="small" style="color:var(--gold);font-weight:700;margin-bottom:8px">${esc(v.ref)} (KJV)</p>
      <p class="small muted" style="margin:0">${esc(v.note)}</p></div>`;
  }

  // ---------- Profile math ----------
  const P = () => S.profile || {};
  function screeningFlags(p) { return (p.screening || []).filter(Boolean); }
  function currentWeight() { const w = [...S.weights].sort((a, b) => a.date < b.date ? -1 : 1).pop(); return w ? w.lb : Number(P().weightLb) || null; }
  function strengthCount() { return S.sessions.filter(s => s.type === "strength").length; }
  function nextLabel() { return strengthCount() % 2 === 0 ? "A" : "B"; }
  function week() { return S.plan ? Planner.weekNumber(S.plan) : 1; }

  function weekStats() {
    const ss = S.sessions.filter(s => inThisWeek(s.date));
    const acts = S.activities.filter(a => inThisWeek(a.date));
    const workouts = ss.filter(s => s.type === "strength").length;
    const minutes = ss.reduce((a, s) => a + (s.minutes || 0), 0) + acts.reduce((a, x) => a + (x.minutes || 0), 0);
    const days = new Set([...ss.map(s => s.date), ...acts.map(a => a.date)]).size;
    const plan = S.plan || { strengthDays: 3, moveDays: 0, minutes: 30 };
    return { workouts, minutes, days, tW: plan.strengthDays, tM: (plan.strengthDays + plan.moveDays) * plan.minutes, tD: plan.strengthDays + plan.moveDays };
  }

  function streakWeeks() {
    let n = 0; const ws = weekStart();
    for (let i = 0; i < 104; i++) {
      const start = new Date(ws); start.setDate(start.getDate() - 7 * i); const end = new Date(start); end.setDate(end.getDate() + 7);
      const any = [...S.sessions, ...S.activities].some(s => { const d = new Date(s.date + "T12:00:00"); return d >= start && d < end; });
      if (any) n++; else if (i > 0) break;
    }
    return n;
  }

  function rings(st) {
    const r = [{ v: st.workouts / st.tW, c: "var(--red)", rr: 58 }, { v: st.minutes / Math.max(1, st.tM), c: "var(--green)", rr: 44 }, { v: st.days / Math.max(1, st.tD), c: "var(--blue)", rr: 30 }];
    const arcs = r.map(x => { const L = 2 * Math.PI * x.rr, f = Math.min(1, x.v || 0);
      return `<circle cx="66" cy="66" r="${x.rr}" fill="none" stroke="${x.c}" stroke-opacity=".22" stroke-width="12"/>
        <circle cx="66" cy="66" r="${x.rr}" fill="none" stroke="${x.c}" stroke-width="12" stroke-linecap="round" stroke-dasharray="${L * f} ${L}" transform="rotate(-90 66 66)"/>`; }).join("");
    return `<svg viewBox="0 0 132 132" role="img" aria-label="Weekly progress rings">${arcs}</svg>`;
  }

  // ---------- Router ----------
  const routes = {};
  function go(h) { if (location.hash === h) render(); else location.hash = h; }
  function render() {
    const h = location.hash.replace(/^#\/?/, "") || "today";
    const [name, arg] = h.split("/");
    if (!S.accepted && !["welcome", "legal", "disclaimer"].includes(name)) return go("#/welcome");
    if (S.accepted && !S.profile && !["setup", "legal"].includes(name)) return go("#/setup");
    const fn = routes[name] || routes.today;
    const showTabs = !["welcome", "disclaimer", "setup", "workout"].includes(name);
    tabs.classList.toggle("hidden", !showTabs);
    $$("a", tabs).forEach(a => a.classList.toggle("on", a.dataset.r === name));
    window.scrollTo(0, 0);
    fn(arg);
  }
  window.addEventListener("hashchange", render);

  tabs.innerHTML = [["today", "Today", I.today], ["plan", "Plan", I.plan], ["log", "Progress", I.log], ["library", "Library", I.lib], ["community", "Community", I.group]]
    .map(([r, l, i]) => `<a href="#/${r}" data-r="${r}">${i}<span>${l}</span></a>`).join("");

  const header = (title, sub, opts = {}) => `<div class="top">${opts.back ? `<a class="iconbtn" href="${opts.back}" aria-label="Back">${I.back}</a>` : ""}<div class="grow"><div class="date">${esc(sub || new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" }))}</div><h1 style="margin:0">${esc(title)}</h1></div>${opts.noGear ? "" : `<a class="iconbtn" href="#/settings" aria-label="Settings">${I.gear}</a>`}</div>`;

  // ---------- Welcome & legal ----------
  routes.welcome = () => {
    app.innerHTML = `<div class="hero"><div class="brand"><img src="icons/icon-192.png" alt="">${APP}</div>
      <h1 style="margin-top:24px">Start from the ground up. You won't be doing it alone.</h1>
      <p class="muted">A free, faith based fitness coach for real beginners. Tell it about your body, your goals, your equipment, and your schedule, and it builds a plan with videos, form tips, and an optional group to keep you accountable.</p></div>
      ${verseCard(VERSES[0], "Why we're here")}
      <div class="card"><h3>What you get</h3><ul class="small" style="padding-left:20px;margin:0">
        <li>A plan built around your fitness level, limitations, equipment, and time</li>
        <li>Video demos from physical therapists and certified coaches for every move</li>
        <li>Form cues, common mistakes, and safety notes in plain language</li>
        <li>Workout logging, progress rings, and weight tracking</li>
        <li>Daily scripture and encouragement</li>
        <li>Optional accountability groups with check ins, cheers, nudges, and prayer requests</li>
        <li>No cost, no ads, and no selling your data</li></ul></div>
      <a class="btn primary block" href="#/disclaimer">Get started</a>
      <p class="tiny muted" style="text-align:center;margin-top:12px">Already have a backup? <a href="#" id="imp">Restore it</a></p>`;
    $("#imp").onclick = e => { e.preventDefault(); importData(); };
  };

  routes.disclaimer = () => {
    app.innerHTML = `${header("Before you begin", "Please read", { noGear: true, back: "#/welcome" })}
      <div class="banner stop"><b>We are not doctors.</b> ${APP} is not a medical provider and doesn't give medical advice. Everything here is general information for educational purposes.</div>
      <div class="card legal small">${disclaimerHTML()}</div>
      <div class="card"><h3>Quick health check</h3><p class="small muted">Check any that apply. This doesn't diagnose anything. It just tells us to remind you to get cleared by your doctor first.</p>
        ${SCREEN.map((q, i) => `<label class="check"><input type="checkbox" name="scr" value="${i}"><span>${esc(q)}</span></label>`).join("")}</div>
      <div class="card">
        <label class="check"><input type="checkbox" id="a1"><span>I understand ${APP} is not medical advice, and its creators are not doctors, nurses, physical therapists, or other licensed medical providers.</span></label>
        <label class="check"><input type="checkbox" id="a2"><span>I'll talk with my doctor before starting this or any exercise program, and I'll stop and get help if something feels wrong.</span></label>
        <label class="check"><input type="checkbox" id="a3"><span>I'm 18 or older, I've read the <a href="#/legal">Terms, Disclaimer, and Privacy</a>, and I take part voluntarily and at my own risk.</span></label>
        <button class="btn primary block" id="agree" disabled>I agree</button></div>`;
    const boxes = ["#a1", "#a2", "#a3"].map(s => $(s));
    boxes.forEach(b => b.onchange = () => $("#agree").disabled = !boxes.every(x => x.checked));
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

  routes.legal = () => {
    app.innerHTML = `${header("Terms and privacy", "Legal", { back: S.accepted ? "#/settings" : "#/disclaimer" })}
      <div class="card legal">${disclaimerHTML()}
      <h3>Terms of use</h3>
      <ul><li>You must be 18 or older to use ${APP}.</li><li>Use the community with kindness. No harassment, shaming, hate, sexual content, spam, selling, or medical claims. Group owners can remove posts and members, and anyone can report a post.</li><li>Don't share anything you wouldn't want your group to see. Never post private medical details about someone else.</li><li>We can remove content or accounts that break these rules.</li><li>These terms may be updated. Continuing to use the app means you accept the current version.</li></ul>
      <h3>Privacy</h3>
      <ul><li>Your profile, plan, workouts, and weight log are stored only on your device. We can't see them.</li><li>If you join the community, we store your username, display name, a scrambled (hashed) password, your group memberships, and what you post. Check ins share only the workout name, minutes, and effort. Weight progress is shared only if you turn that on, and only as pounds lost, never your actual weight.</li><li>We don't sell or rent data, run ads, or use trackers. Video thumbnails load from YouTube, and playing a video is subject to YouTube's own privacy policy.</li><li>You can delete your community account and everything you posted at any time from Settings. Clearing app data removes everything on your device.</li></ul>
      <p class="tiny">Last updated ${new Date(2026, 11, 7).toLocaleDateString()}</p></div>`;
  };

  // ---------- Setup wizard ----------
  let draft = null;
  routes.setup = step => {
    step = Number(step) || 1;
    if (!draft) draft = Object.assign({ equipment: [], goals: [], limits: [], days: 3, minutes: 30, dayList: [1, 3, 5], experience: "new", screening: S.pendingScreen || [] }, S.profile || {});
    const steps = `<div class="steps">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= step ? "on" : ""}"></i>`).join("")}</div>`;
    const ch = (name, val, label, type = "checkbox", checked) => `<label class="choice"><input type="${type}" name="${name}" value="${esc(val)}" ${checked ? "checked" : ""}><span>${esc(label)}</span></label>`;
    const views = {
      1: `<h2>About you</h2><p class="muted small">This helps set a safe starting point. It stays on your phone.</p>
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
        <p style="font-weight:650;margin-bottom:6px">Anything we should work around? Pick all that apply.</p>
        <div class="choices">${[["knees", "Knee pain or problems"], ["back", "Low back pain"], ["shoulders", "Shoulder pain"], ["wrists", "Wrist or hand pain"], ["balance", "Balance is shaky"], ["floor", "Getting down on and up off the floor is hard"]].map(([v, l]) => ch("lim", v, l, "checkbox", draft.limits.includes(v))).join("")}</div>
        ${draft.screening.length ? `<div class="banner warn" style="margin-top:16px">You checked ${draft.screening.length} item${draft.screening.length > 1 ? "s" : ""} on the health check. Please get your doctor's okay before starting. We'll also start you at the gentlest level.</div>` : ""}`,
      3: `<h2>Your goals</h2><p class="muted small">Pick as many as you like.</p>
        <div class="choices">${[["weight", "Lose weight"], ["strength", "Get stronger"], ["daily", "Move through daily life easier"], ["heart", "Heart health and energy"], ["mobility", "Less stiffness, more flexibility"], ["pullup", "Do my first pull up"], ["consistency", "Build a habit I can keep"]].map(([v, l]) => ch("goal", v, l, "checkbox", draft.goals.includes(v))).join("")}</div>`,
      4: `<h2>Your equipment</h2><p class="muted small">Check what you have access to at home or at a gym. No equipment at all? That's completely fine. A wall and a chair are enough to start.</p>
        <div class="choices">${EQUIPMENT.map(e => ch("eq", e.id, e.label, "checkbox", e.id === "chair" ? draft.equipment.includes("chair") || !S.profile : draft.equipment.includes(e.id))).join("")}</div>`,
      5: `<h2>Your schedule</h2>
        <p style="font-weight:650;margin-bottom:6px">Which days can you usually exercise?</p>
        <div class="choices" style="grid-template-columns:repeat(7,1fr);gap:6px;margin-bottom:16px">${DAYS.map((d, i) => `<label class="choice"><input type="checkbox" name="day" value="${i}" ${draft.dayList.includes(i) ? "checked" : ""}><span style="text-align:center;padding:12px 0">${d}</span></label>`).join("")}</div>
        <label class="field"><span>How much time do you have per session?</span><select id="f_min">${[10, 15, 20, 30, 45, 60].map(m => `<option value="${m}" ${Number(draft.minutes) === m ? "selected" : ""}>${m} minutes</option>`).join("")}</select></label>
        <p class="small muted">Up to 3 days become strength workouts. Any extra days become walking or cardio days. Rest days are part of the plan, not a failure of it.</p>`
    };
    app.innerHTML = `${header("Build your plan", "Step " + step + " of 5", { noGear: true })}${steps}<div class="card">${views[step]}</div>
      <div class="row">${step > 1 ? `<button class="btn grow" id="prev">Back</button>` : ""}<button class="btn primary grow" id="next">${step < 5 ? "Next" : "Build my plan"}</button></div>`;
    const collect = () => {
      if (step === 1) {
        draft.name = $("#f_name").value.trim(); draft.age = Number($("#f_age").value) || ""; draft.sex = $("#f_sex").value;
        const ft = Number($("#f_ft").value) || 0, inch = Number($("#f_in").value) || 0; draft.heightIn = ft ? ft * 12 + inch : "";
        draft.weightLb = Number($("#f_w").value) || ""; draft.goalLb = Number($("#f_gw").value) || ""; draft.startLb = Number($("#f_sw").value) || "";
      }
      if (step === 2) { draft.experience = ($("input[name=exp]:checked") || {}).value || "new"; draft.limits = $$("input[name=lim]:checked").map(x => x.value); }
      if (step === 3) draft.goals = $$("input[name=goal]:checked").map(x => x.value);
      if (step === 4) draft.equipment = $$("input[name=eq]:checked").map(x => x.value);
      if (step === 5) { draft.dayList = $$("input[name=day]:checked").map(x => Number(x.value)); draft.days = draft.dayList.length; draft.minutes = Number($("#f_min").value); }
    };
    const validate = () => {
      if (step === 1) {
        if (!draft.age || draft.age < 18) return "Please enter your age. This app is for adults 18 and older.";
        if (!draft.heightIn || draft.heightIn < 48) return "Please enter your height.";
        if (!draft.weightLb) return "Please enter your current weight.";
      }
      if (step === 5 && draft.days < 2) return "Pick at least 2 days. Even 2 short sessions a week make a real difference.";
      return null;
    };
    if ($("#prev")) $("#prev").onclick = () => { collect(); go("#/setup/" + (step - 1)); };
    $("#next").onclick = () => {
      collect(); const err = validate(); if (err) return toast(err);
      if (step < 5) return go("#/setup/" + (step + 1));
      const first = !S.profile;
      S.profile = draft; S.plan = Planner.build(draft, S.plan && !first ? S.plan.startDate : todayISO());
      if (first && draft.weightLb) S.weights.push({ date: todayISO(), lb: draft.weightLb });
      delete S.pendingScreen; draft = null; save();
      toast(first ? "Your plan is ready." : "Plan updated."); go(first ? "#/plan" : "#/today");
    };
  };

  // ---------- Today ----------
  routes.today = () => {
    const p = P(), st = weekStats(), dow = new Date().getDay();
    const isDay = (p.dayList || []).includes(dow);
    const doneToday = S.sessions.some(s => s.date === todayISO());
    const label = nextLabel(); const w = Planner.workout(p, S.plan, label, week());
    const weekDays = (p.dayList || []).slice().sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
    const moveDay = isDay && st.workouts >= S.plan.strengthDays;
    const v = doneToday ? Faith.pick("finish") : isDay ? Faith.today() : Faith.pick("rest");
    const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
    const lost = p.startLb && currentWeight() ? Math.round((p.startLb - currentWeight()) * 10) / 10 : null;
    app.innerHTML = `${header(p.name ? "Hey " + p.name : "Today")}
      ${screeningFlags(p).length ? `<div class="banner warn"><b>Doctor first.</b> Your health check flagged something worth asking about. Please get clearance before you push hard. <a href="#/legal">Safety info</a></div>` : ""}
      <div class="card"><div class="rings">${rings(st)}<div class="ring-legend">
        <div class="lg"><span style="color:var(--red)">Workouts</span><b>${st.workouts}/${st.tW}</b></div>
        <div class="lg"><span style="color:var(--green)">Active minutes</span><b>${st.minutes}/${st.tM}</b></div>
        <div class="lg" style="margin:0"><span style="color:var(--blue)">Active days</span><b>${st.days}/${st.tD}</b></div></div></div>
        <div class="row between small muted" style="margin-top:10px"><span>Week ${week()} of your plan, phase ${Planner.phaseFor(week())}</span><span>${streakWeeks()} week streak</span></div></div>
      ${doneToday ? `<div class="card"><h2>You showed up today.</h2><p class="muted">That's done and logged. Hydrate, eat something good, and rest well.</p><a class="btn block" href="#/log">See your progress</a></div>`
        : ""}
      ${!doneToday && (isDay && !moveDay) ? `<div class="card"><div class="row between"><span class="pill green">Up next</span><span class="small muted">${S.plan.minutes} min</span></div>
          <h2 style="margin-top:10px">Workout ${label}</h2><p class="muted small">${w.items.map(i => EX[i.id].name).join(", ")}${w.pullup ? ", pull up practice" : ""}${w.cardio ? ", " + EX[w.cardio.id].name.toLowerCase() + " finisher" : ""}</p>
          <a class="btn primary block" href="#/workout">Start workout</a></div>` : ""}
      ${!doneToday && moveDay ? `<div class="card"><span class="pill blue">Move day</span><h2 style="margin-top:10px">Easy walk or cardio</h2><p class="muted">You've hit your strength workouts this week. Today's an easy ${Planner.walkMinutes(p, week())} minute walk or cardio session at a talk test pace.</p><button class="btn primary block" id="logmove">Log activity</button></div>` : ""}
      ${!doneToday && !isDay ? `<div class="card"><span class="pill gold">Rest day</span><h2 style="margin-top:10px">Recover and recharge</h2><p class="muted">Your muscles get stronger while you rest. A short, easy walk is a bonus if you feel like it.</p>
          <div class="row"><button class="btn grow" id="logmove">Log a walk</button><a class="btn grow" href="#/workout">Work out anyway</a></div></div>` : ""}
      ${verseCard(v)}
      <div class="card tight"><div class="row between"><b>This week</b><span class="small muted">${weekDays.map(d => DAYS[d]).join(", ")}</span></div></div>
      ${lost > 0 ? `<div class="card tight"><div class="row between"><span>Total progress</span><b style="color:var(--green)">${lost} lb down</b></div></div>` : ""}
      ${!standalone ? `<div class="card"><h3>Put it on your home screen</h3><p class="small muted" style="margin:0">${installHint()}</p>${deferredInstall ? `<button class="btn block" id="inst" style="margin-top:10px">Install app</button>` : ""}</div>` : ""}
      <div class="card tight small muted">Not medical advice. Check with your doctor before starting, and stop if you feel chest pain, dizziness, or sharp pain. <a href="#/legal">Read more</a></div>`;
    if ($("#logmove")) $("#logmove").onclick = () => logActivity();
    if ($("#inst")) $("#inst").onclick = async () => { deferredInstall.prompt(); await deferredInstall.userChoice; deferredInstall = null; render(); };
  };

  let deferredInstall = null;
  window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferredInstall = e; });
  function installHint() {
    const ua = navigator.userAgent;
    if (/iphone|ipad|ipod/i.test(ua)) return "On iPhone: tap the Share button in Safari (the square with an arrow), scroll down, and tap Add to Home Screen.";
    if (/android/i.test(ua)) return "On Android: tap the menu in Chrome (three dots) and choose Install app or Add to Home screen.";
    return "Open this page on your phone, then use Add to Home Screen from your browser's menu.";
  }

  // ---------- Workout session ----------
  function startSession(label) {
    const w = Planner.workout(P(), S.plan, label, week());
    S.active = { id: uid(), date: todayISO(), label, week: week(), startedAt: Date.now(), warm: [], w,
      items: w.items.concat(w.pullup ? [w.pullup] : []).map(it => ({ id: it.id, sets: Array.from({ length: it.sets }, () => ({ reps: "", lb: "", done: false })) })) };
    save();
  }

  routes.workout = () => {
    if (!S.active || S.active.date !== todayISO()) startSession(nextLabel());
    const A = S.active, w = A.w;
    const all = w.items.concat(w.pullup ? [w.pullup] : []);
    const v = Faith.pick("workout", Faith.dayIndex() + 3);
    app.innerHTML = `${header("Workout " + A.label, "Week " + A.week + ", phase " + Planner.phaseFor(A.week), { back: "#/today", noGear: true })}
      ${S.settings.faith ? `<div class="card"><h3>Before you start</h3><p class="small" style="font-style:italic;margin:0">${esc(PRAYERS.before)}</p></div>` : ""}
      <div class="banner stop small"><b>Stop if you feel</b> chest pain or pressure, dizziness, unusual shortness of breath, a racing or irregular heartbeat, or sharp joint pain. Call 911 for chest pain.</div>
      <div class="card"><h3>Warm up, about ${w.warmupMinutes} minutes</h3>${Planner.WARMUP.map((x, i) => `<label class="check"><input type="checkbox" data-warm="${i}" ${A.warm.includes(i) ? "checked" : ""}><span>${esc(x)}</span></label>`).join("")}</div>
      ${all.map((it, idx) => exCard(it, idx, idx === w.items.length && w.pullup)).join("")}
      ${w.cardio ? `<div class="ex"><div class="ex-head"><span class="pill blue">Finisher</span><h3 style="margin-top:6px">${esc(EX[w.cardio.id].name)}</h3><div class="small muted">${esc(w.cardio.note)}</div></div><div class="ex-body">${videos(EX[w.cardio.id])}${tips(EX[w.cardio.id])}
        <label class="check"><input type="checkbox" id="cardioDone" ${A.cardioDone ? "checked" : ""}><span>Done</span></label></div></div>` : ""}
      <div class="card"><h3>Cool down</h3><ul class="small" style="padding-left:20px;margin:0">${Planner.COOLDOWN.map(x => `<li>${esc(x)}</li>`).join("")}</ul></div>
      ${verseCard(v, "Keep going")}
      <button class="btn primary block" id="finish">Finish workout</button>
      <button class="btn ghost block" id="discard" style="margin-top:10px">Discard this workout</button>`;
    bindSession();
  };

  function exCard(it, idx, isPull) {
    const ex = EX[it.id]; const rec = S.active.items[idx];
    const target = it.time ? it.time : it.reps + " reps";
    return `<div class="ex" data-idx="${idx}"><div class="ex-head">${isPull ? `<span class="pill gold">Pull up practice</span>` : `<span class="pill">${idx + 1}</span>`}
      <h3 style="margin-top:6px">${esc(ex.name)}</h3><div class="small"><b>${it.sets} sets of ${esc(target)}</b><span class="muted">, rest ${esc(it.rest)}</span></div>
      <div class="small muted" style="margin-top:4px">${esc(ex.start)}</div></div>
      <div class="ex-body">${videos(ex)}${tips(ex)}
      <div class="sets"><div class="sethdr"><span>Set</span><span>${it.time ? "Seconds" : "Reps"}</span><span>Weight lb</span><span>Done</span></div>
      ${rec.sets.map((s, si) => `<div class="set"><span class="n">${si + 1}</span>
        <input type="number" inputmode="numeric" aria-label="Set ${si + 1} ${it.time ? "seconds" : "reps"}" data-f="reps" data-s="${si}" value="${esc(s.reps)}" placeholder="${esc(String(it.time || it.reps).split(" ")[0])}">
        <input type="number" inputmode="decimal" aria-label="Set ${si + 1} weight" data-f="lb" data-s="${si}" value="${esc(s.lb)}" placeholder="${lastWeight(it.id) || "0"}">
        <button class="done ${s.done ? "on" : ""}" data-done="${si}" aria-label="Mark set ${si + 1} done" aria-pressed="${s.done}">${I.check}</button></div>`).join("")}</div>
      <div class="swaps">${ex.easier && Planner.available(P(), EX[ex.easier]) ? `<button class="btn small ghost" data-swap="${ex.easier}">Too hard? Try ${esc(EX[ex.easier].name)}</button>` : ""}
        ${ex.harder && Planner.available(P(), EX[ex.harder]) ? `<button class="btn small ghost" data-swap="${ex.harder}">Too easy? Try ${esc(EX[ex.harder].name)}</button>` : ""}</div>
      </div></div>`;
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

  let timerInt = null;
  function restTimer(secs) {
    clearInterval(timerInt); let t = secs; let el = $(".timer");
    if (!el) { el = document.createElement("div"); el.className = "timer"; document.body.appendChild(el); }
    const draw = () => { el.innerHTML = `<b>${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}</b><div class="grow small">Rest. Breathe slow and easy.</div><button class="btn small" id="t30">+30s</button><button class="btn small ghost" id="tskip">Skip</button>`;
      $("#t30", el).onclick = () => { t += 30; draw(); }; $("#tskip", el).onclick = () => { clearInterval(timerInt); el.remove(); }; };
    draw();
    timerInt = setInterval(() => { t--; if (t <= 0) { clearInterval(timerInt); el.remove(); if (navigator.vibrate) navigator.vibrate([200, 100, 200]); toast("Rest's up. Next set when you're ready."); } else { const b = $("b", el); if (b) b.textContent = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`; } }, 1000);
  }

  function bindSession() {
    const A = S.active;
    $$("[data-warm]").forEach(b => b.onchange = () => { const i = Number(b.dataset.warm); A.warm = b.checked ? [...new Set([...A.warm, i])] : A.warm.filter(x => x !== i); save(); });
    $$(".ex[data-idx]").forEach(card => {
      const idx = Number(card.dataset.idx); const rec = A.items[idx];
      $$("input[data-f]", card).forEach(inp => inp.oninput = () => { rec.sets[inp.dataset.s][inp.dataset.f] = inp.value; save(); });
      $$("[data-done]", card).forEach(btn => btn.onclick = () => {
        const s = rec.sets[btn.dataset.done]; s.done = !s.done;
        if (s.done && !s.reps) { const all = A.w.items.concat(A.w.pullup ? [A.w.pullup] : []); s.reps = String(all[idx].time || all[idx].reps).match(/\d+/)?.[0] || ""; $(`input[data-f=reps][data-s="${btn.dataset.done}"]`, card).value = s.reps; }
        btn.classList.toggle("on", s.done); btn.setAttribute("aria-pressed", s.done); save();
        if (s.done) restTimer(Planner.phaseFor(A.week) === 1 ? 75 : 60);
      });
      $$("[data-swap]", card).forEach(b => b.onclick = () => {
        const all = A.w.items.concat(A.w.pullup ? [A.w.pullup] : []); const it = all[idx]; const nx = EX[b.dataset.swap];
        it.id = nx.id; delete it.time; delete it.reps; Object.assign(it, nx.dose.time ? { time: nx.dose.time } : { reps: nx.dose.reps });
        rec.id = nx.id; rec.sets.forEach(s => { s.reps = ""; s.lb = ""; s.done = false; }); save(); render(); toast("Swapped to " + nx.name);
      });
    });
    $$("[data-vid]").forEach(b => b.onclick = () => playVideo(b.dataset.vid, b.dataset.ex));
    if ($("#cardioDone")) $("#cardioDone").onchange = e => { A.cardioDone = e.target.checked; save(); };
    $("#discard").onclick = () => { if (confirm("Discard this workout? Nothing will be saved.")) { S.active = null; save(); go("#/today"); } };
    $("#finish").onclick = finishFlow;
  }

  function finishFlow() {
    const A = S.active; const doneSets = A.items.reduce((a, it) => a + it.sets.filter(s => s.done).length, 0);
    const mins = Math.max(5, Math.min(180, Math.round((Date.now() - A.startedAt) / 6e4)));
    const inGroup = S.community.token;
    modal(`<h2>Nice work.</h2><p class="muted">${doneSets} sets checked off.</p>
      <label class="field"><span>Minutes</span><input type="number" id="fm" value="${mins}" min="1" max="300" inputmode="numeric"></label>
      <label class="field"><span>How hard was it? <b id="ev">6</b> out of 10</span><input type="range" id="fe" min="1" max="10" value="6" style="width:100%"><span class="tiny muted">Beginners should mostly live around 5 to 7. You should be able to talk in short sentences.</span></label>
      <p style="font-weight:650;margin-bottom:6px">How do you feel?</p>
      <div class="choices" style="grid-template-columns:repeat(3,1fr)">${["Great", "Okay", "Rough"].map((f, i) => `<label class="choice"><input type="radio" name="feel" value="${f}" ${i === 0 ? "checked" : ""}><span style="text-align:center">${f}</span></label>`).join("")}</div>
      <label class="check"><input type="checkbox" id="fp"><span>Something hurt in a joint, or felt sharp or wrong</span></label>
      <label class="field"><span>Notes (optional)</span><textarea id="fn" maxlength="500" placeholder="Weights that felt right, what to change next time..."></textarea></label>
      ${inGroup ? `<label class="check"><input type="checkbox" id="fs" ${S.community.user && S.community.user.share_workouts ? "checked" : ""}><span>Check in with my accountability group</span></label>` : ""}
      <button class="btn primary block" id="fsave">Save workout</button>`, (bg, close) => {
      $("#fe", bg).oninput = e => $("#ev", bg).textContent = e.target.value;
      $("#fsave", bg).onclick = async () => {
        const rec = { id: A.id, type: "strength", date: A.date, label: A.label, week: A.week, minutes: Number($("#fm", bg).value) || mins,
          effort: Number($("#fe", bg).value), feel: ($("input[name=feel]:checked", bg) || {}).value, pain: $("#fp", bg).checked, notes: $("#fn", bg).value.trim(),
          items: A.items.map(it => ({ id: it.id, sets: it.sets.filter(s => s.done || s.reps).map(s => ({ reps: Number(s.reps) || 0, lb: Number(s.lb) || 0 })) })) };
        S.sessions.push(rec); S.active = null; save(); close();
        if ($("#fs", bg) && $("#fs", bg).checked) api("post", { kind: "checkin", meta: { title: "Workout " + rec.label, minutes: rec.minutes, effort: rec.effort, lost: lostLb() } }).catch(() => toast("Saved, but the group check in didn't go through."));
        afterWorkout(rec);
      };
    });
  }

  function lostLb() { const p = P(); const c = currentWeight(); return p.startLb && c ? Math.round((p.startLb - c) * 10) / 10 : null; }

  function afterWorkout(rec) {
    const v = rec.feel === "Rough" || rec.pain ? Faith.random("struggle") : Faith.random("finish");
    modal(`<h2>Logged. Well done.</h2>
      ${rec.pain ? `<div class="banner stop small">You noted pain. Skip or swap that exercise next time, and if it's sharp, swelling, or sticks around more than a couple of days, check with your doctor or a physical therapist.</div>` : ""}
      ${rec.effort >= 9 ? `<div class="banner warn small">That felt very hard. Next time, try lighter weights or fewer reps. Building up slowly keeps you safe and consistent.</div>` : ""}
      ${verseCard(v, "A word for you")}
      ${S.settings.faith ? `<p class="small" style="font-style:italic">${esc(rec.feel === "Rough" ? PRAYERS.hard : PRAYERS.after)}</p>` : ""}
      <button class="btn primary block" data-close>Done</button>`);
    go("#/today");
  }

  function logActivity() {
    modal(`<h2>Log activity</h2>
      <label class="field"><span>What did you do?</span><select id="at"><option>Walk</option><option>Bike</option><option>Elliptical</option><option>Rowing</option><option>Swimming or water exercise</option><option>Stretching</option><option>Yard work or chores</option><option>Other</option></select></label>
      <div class="twocol"><label class="field"><span>Minutes</span><input type="number" id="am" min="1" max="600" value="${Planner.walkMinutes(P(), week())}" inputmode="numeric"></label>
      <label class="field"><span>Date</span><input type="date" id="ad" value="${todayISO()}" max="${todayISO()}"></label></div>
      ${S.community.token ? `<label class="check"><input type="checkbox" id="as" ${S.community.user && S.community.user.share_workouts ? "checked" : ""}><span>Check in with my group</span></label>` : ""}
      <button class="btn primary block" id="asave">Save</button>`, (bg, close) => {
      $("#asave", bg).onclick = () => {
        const a = { id: uid(), date: $("#ad", bg).value || todayISO(), kind: $("#at", bg).value, minutes: Math.max(1, Number($("#am", bg).value) || 0) };
        S.activities.push(a); save(); close(); toast("Logged. Every bit counts.");
        if ($("#as", bg) && $("#as", bg).checked) api("post", { kind: "checkin", meta: { title: a.kind, minutes: a.minutes, effort: 0, lost: lostLb() } }).catch(() => {});
        render();
      };
    });
  }

  // ---------- Plan ----------
  routes.plan = () => {
    const p = P(), wk = week(), ph = Planner.phaseFor(wk);
    const A = Planner.workout(p, S.plan, "A", wk), B = Planner.workout(p, S.plan, "B", wk);
    const list = w => `<ul class="list">${w.items.concat(w.pullup ? [w.pullup] : []).map(it => `<li><button class="libitem" data-open="${it.id}"><img loading="lazy" src="${thumb(EX[it.id].videos[0].id)}" alt=""><div class="grow"><b>${esc(EX[it.id].name)}</b><div class="small muted">${it.sets} sets of ${esc(it.time || it.reps + " reps")}</div></div></button></li>`).join("")}
      ${w.cardio ? `<li><button class="libitem" data-open="${w.cardio.id}"><img loading="lazy" src="${thumb(EX[w.cardio.id].videos[0].id)}" alt=""><div class="grow"><b>${esc(EX[w.cardio.id].name)}</b><div class="small muted">${esc(w.cardio.note)}</div></div></button></li>` : ""}</ul>`;
    const phases = [["Phase 1, weeks 1 to 4", "Learn the moves", "Light or no weight, 2 to 3 sets. You're teaching your body the patterns and letting joints and tendons adapt. Leave every session feeling like you could have done a little more."],
      ["Phase 2, weeks 5 to 8", "Build the base", "Exercises step up a level where it's safe for you. Start adding small amounts of weight when the last 2 reps still feel controlled."],
      ["Phase 3, week 9 and up", "Progress steadily", "More challenging variations unlock. Keep adding weight or reps slowly. When you finish every set with room to spare two sessions in a row, add 2.5 to 5 lb."]];
    app.innerHTML = `${header("Your plan", "Week " + wk)}
      <div class="card"><div class="row wrap"><span class="pill green">${S.plan.strengthDays} strength days</span>${S.plan.moveDays ? `<span class="pill blue">${S.plan.moveDays} move day${S.plan.moveDays > 1 ? "s" : ""}</span>` : ""}<span class="pill">${S.plan.minutes} min</span>${S.plan.bmi ? `<span class="pill">BMI ${S.plan.bmi}</span>` : ""}</div>
        <p class="small muted" style="margin:10px 0 0">You alternate Workout A and Workout B, so every major movement gets practiced two or three times a week. Miss a day? No problem. The app just gives you whichever one is next.</p></div>
      <div class="card"><div class="row between"><h2 style="margin:0">Workout A</h2>${nextLabel() === "A" ? `<span class="pill green">Next</span>` : ""}</div>${list(A)}</div>
      <div class="card"><div class="row between"><h2 style="margin:0">Workout B</h2>${nextLabel() === "B" ? `<span class="pill green">Next</span>` : ""}</div>${list(B)}</div>
      ${S.plan.moveDays ? `<div class="card"><h3>Move days</h3><p class="small muted" style="margin:0">Walk or do easy cardio for about ${Planner.walkMinutes(p, wk)} minutes. This grows by about 3 minutes each week up to 45.</p></div>` : ""}
      <div class="card"><h3>How it progresses</h3>${phases.map((x, i) => `<div style="padding:10px 0;border-bottom:1px solid var(--line);${i === 2 ? "border:0" : ""}"><div class="row between"><b>${x[1]}</b>${i + 1 === ph ? `<span class="pill gold">You're here</span>` : ""}</div><div class="tiny muted">${x[0]}</div><div class="small muted" style="margin-top:4px">${x[2]}</div></div>`).join("")}</div>
      <div class="card"><h3>Ground rules</h3><ul class="small" style="padding-left:20px;margin:0">
        <li>Pick weights where the last 2 reps are challenging but your form stays clean.</li>
        <li>Breathe out on the hard part of every rep.</li><li>Soreness the first couple of weeks is normal. Sharp or joint pain isn't. Stop and swap.</li>
        <li>Use the talk test. If you can't speak a short sentence, ease off.</li><li>Sleep, water, and real food do as much as the workouts.</li>
        ${(p.goals || []).includes("pullup") ? `<li>Pull up practice comes after your strength work. Never go to failure. Make sure the bar is anchored and rated for your bodyweight.</li>` : ""}</ul></div>
      ${![...A.items, ...B.items].some(i => EX[i.id].pattern === "pull") ? `<div class="banner info small"><b>Tip:</b> Your plan has no pulling exercises because they need some equipment. A basic set of resistance bands usually costs less than $25 and unlocks rows and pull aparts, which balance out your posture. Add them in Update my info once you have them.</div>` : ""}
      <a class="btn block" href="#/setup/1">Update my info and rebuild plan</a>`;
    $$("[data-open]").forEach(b => b.onclick = () => openExercise(b.dataset.open));
  };

  function openExercise(id) {
    const ex = EX[id];
    modal(`<span class="pill">${esc(ex.pattern)}</span><h2 style="margin-top:8px">${esc(ex.name)}</h2>
      <p class="small"><b>Start with:</b> ${esc(ex.start)}</p>${!Planner.available(P(), ex) ? `<div class="banner info small">Not in your plan right now because of your equipment, limitations, or floor setting.</div>` : ""}
      ${videos(ex)}${tips(ex).replace("<details class=\"tips\">", "<details class=\"tips\" open>")}
      <div class="swaps">${ex.easier ? `<button class="btn small ghost" data-open2="${ex.easier}">Easier: ${esc(EX[ex.easier].name)}</button>` : ""}${ex.harder ? `<button class="btn small ghost" data-open2="${ex.harder}">Harder: ${esc(EX[ex.harder].name)}</button>` : ""}</div>`, (bg, close) => {
      $$("[data-vid]", bg).forEach(b => b.onclick = () => { close(); playVideo(b.dataset.vid, b.dataset.ex); });
      $$("[data-open2]", bg).forEach(b => b.onclick = () => { close(); openExercise(b.dataset.open2); });
    });
  }

  // ---------- Library ----------
  routes.library = () => {
    const groups = [["all", "All"], ["mine", "Fits me"], ["squat", "Legs"], ["hinge", "Hips"], ["push", "Push"], ["pull", "Pull"], ["core", "Core"], ["cardio", "Cardio"], ["mobility", "Stretch"], ["pullup", "Pull up"]];
    let f = sessionStorage.getItem("libf") || "mine", qy = "";
    app.innerHTML = `${header("Exercise library", EXERCISES.length + " moves with videos")}
      <input type="text" id="lq" placeholder="Search exercises" aria-label="Search exercises" style="margin-bottom:10px">
      <div class="row wrap" id="lf" style="margin-bottom:12px;gap:6px">${groups.map(([k, l]) => `<button class="btn small ${k === f ? "primary" : "ghost"}" data-f="${k}">${l}</button>`).join("")}</div>
      <div class="card"><ul class="list" id="ll"></ul></div>`;
    const draw = () => {
      const match = e => (f === "all" || (f === "mine" ? Planner.available(P(), e) : f === "squat" ? ["squat", "lunge", "calves"].includes(e.pattern) : f === "push" ? ["push", "shoulders", "arms"].includes(e.pattern) : f === "mobility" ? ["mobility", "skill"].includes(e.pattern) : f === "core" ? ["core", "carry"].includes(e.pattern) : e.pattern === f)) && e.name.toLowerCase().includes(qy);
      const items = EXERCISES.filter(match);
      $("#ll").innerHTML = items.length ? items.map(e => `<li><button class="libitem" data-open="${e.id}"><img loading="lazy" src="${thumb(e.videos[0].id)}" alt=""><div class="grow"><b>${esc(e.name)}</b><div class="small muted">${["", "Beginner", "Building", "Progressing"][e.lvl]}${Planner.available(P(), e) ? "" : ", not in your setup"}</div></div></button></li>`).join("") : `<li class="muted">Nothing matches.</li>`;
      $$("[data-open]").forEach(b => b.onclick = () => openExercise(b.dataset.open));
    };
    $$("#lf [data-f]").forEach(b => b.onclick = () => { f = b.dataset.f; sessionStorage.setItem("libf", f); $$("#lf [data-f]").forEach(x => x.className = "btn small " + (x.dataset.f === f ? "primary" : "ghost")); draw(); });
    $("#lq").oninput = e => { qy = e.target.value.toLowerCase().trim(); draw(); };
    draw();
  };

  // ---------- Progress ----------
  routes.log = () => {
    const p = P(); const ws = [...S.weights].sort((a, b) => a.date < b.date ? -1 : 1);
    const total = S.sessions.filter(s => s.type === "strength").length;
    const mins = S.sessions.reduce((a, s) => a + (s.minutes || 0), 0) + S.activities.reduce((a, s) => a + (s.minutes || 0), 0);
    const hist = [...S.sessions.map(s => ({ ...s, k: "s" })), ...S.activities.map(a => ({ ...a, k: "a" }))].sort((a, b) => a.date < b.date ? 1 : -1).slice(0, 40);
    const cur = currentWeight(); const lost = lostLb();
    app.innerHTML = `${header("Progress", "Every step counts")}
      <div class="card statgrid"><div class="stat"><b>${total}</b><span>Workouts</span></div><div class="stat"><b>${mins}</b><span>Minutes</span></div><div class="stat"><b>${streakWeeks()}</b><span>Week streak</span></div></div>
      <div class="card"><div class="row between"><h3 style="margin:0">Weight</h3><button class="btn small" id="addw">Log weight</button></div>
        ${cur ? `<div class="row wrap" style="margin-top:10px;gap:16px"><div><div class="tiny muted">Current</div><b style="font-size:1.4rem">${cur} lb</b></div>${lost ? `<div><div class="tiny muted">Since start</div><b style="font-size:1.4rem;color:var(--green)">${lost > 0 ? "-" : "+"}${Math.abs(lost)} lb</b></div>` : ""}${p.goalLb ? `<div><div class="tiny muted">Goal</div><b style="font-size:1.4rem">${p.goalLb} lb</b></div>` : ""}</div>` : ""}
        ${ws.length > 1 ? chart(ws) : `<p class="small muted" style="margin:10px 0 0">Log your weight once a week, same time of day, to see your trend here. The scale bounces around day to day, so watch the trend, not single numbers.</p>`}</div>
      <div class="card"><div class="row between"><h3 style="margin:0">History</h3><button class="btn small" id="adda">Log activity</button></div>
        <ul class="list">${hist.length ? hist.map(h => `<li><div class="row between"><div><b>${h.k === "s" ? "Workout " + esc(h.label) : esc(h.kind)}</b><div class="small muted">${fmtDate(h.date)}, ${h.minutes || 0} min${h.effort ? ", effort " + h.effort + "/10" : ""}${h.feel ? ", felt " + esc(h.feel.toLowerCase()) : ""}</div>${h.notes ? `<div class="small" style="margin-top:4px">${esc(h.notes)}</div>` : ""}${h.pain ? `<div class="small" style="color:var(--red)">Noted pain</div>` : ""}</div>
          <button class="btn small ghost" data-del="${h.k}:${h.id}" aria-label="Delete entry">Delete</button></div>${h.k === "s" ? `<details class="tips" style="margin-top:8px"><summary>Details</summary><div class="in small">${(h.items || []).map(it => `<div><b>${esc(EX[it.id] ? EX[it.id].name : it.id)}</b>: ${it.sets.map(s => s.reps + (s.lb ? " x " + s.lb + " lb" : "")).join(", ") || "no sets logged"}</div>`).join("")}</div></details>` : ""}</li>`).join("") : `<li class="muted small">Your workouts will show up here.</li>`}</ul></div>`;
    $("#addw").onclick = () => modal(`<h2>Log weight</h2><div class="twocol"><label class="field"><span>Weight (lb)</span><input type="number" id="wv" inputmode="decimal" min="70" max="1200" value="${cur || ""}"></label><label class="field"><span>Date</span><input type="date" id="wd" value="${todayISO()}" max="${todayISO()}"></label></div><button class="btn primary block" id="ws">Save</button>`, (bg, close) => {
      $("#ws", bg).onclick = () => { const lb = Number($("#wv", bg).value); if (!lb) return toast("Enter a weight."); const d = $("#wd", bg).value || todayISO(); S.weights = S.weights.filter(x => x.date !== d).concat({ date: d, lb }); save(); close(); render(); };
    });
    $("#adda").onclick = () => logActivity();
    $$("[data-del]").forEach(b => b.onclick = () => { if (!confirm("Delete this entry?")) return; const [k, id] = b.dataset.del.split(":"); if (k === "s") S.sessions = S.sessions.filter(x => x.id !== id); else S.activities = S.activities.filter(x => x.id !== id); save(); render(); });
  };

  function chart(ws) {
    const pts = ws.slice(-26); const W = 600, H = 160, pad = 28;
    const vals = pts.map(p => p.lb); const min = Math.min(...vals) - 2, max = Math.max(...vals) + 2;
    const x = i => pad + (i * (W - pad * 2)) / Math.max(1, pts.length - 1), y = v => H - pad - ((v - min) / (max - min || 1)) * (H - pad * 2);
    const d = pts.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.lb).toFixed(1)}`).join(" ");
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Weight trend from ${pts[0].lb} to ${pts[pts.length - 1].lb} pounds">
      <path d="${d}" fill="none" stroke="var(--green)" stroke-width="3" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
      ${pts.map((p, i) => `<circle cx="${x(i)}" cy="${y(p.lb)}" r="4" fill="var(--green)"><title>${fmtDate(p.date)}: ${p.lb} lb</title></circle>`).join("")}
      <text x="${pad}" y="${H - 6}" fill="var(--faint)" font-size="12">${fmtDate(pts[0].date)}</text><text x="${W - pad}" y="${H - 6}" fill="var(--faint)" font-size="12" text-anchor="end">${fmtDate(pts[pts.length - 1].date)}</text></svg>`;
  }

  // ---------- Community ----------
  async function api(action, body = {}) {
    const r = await fetch(API + "?a=" + action, { method: "POST", headers: { "Content-Type": "application/json", ...(S.community.token ? { "X-Token": S.community.token } : {}) }, body: JSON.stringify(body) });
    let data; try { data = await r.json(); } catch (e) { throw new Error("The community server isn't reachable right now."); }
    if (r.status === 401 && action !== "login") { S.community = { token: null, user: null, group: null }; save(); }
    if (!r.ok || data.error) throw new Error(data.error || "Something went wrong.");
    return data;
  }
  let apiOk = null;
  async function checkApi() { if (apiOk !== null) return apiOk; try { const r = await fetch(API, { cache: "no-store" }); const j = await r.json(); apiOk = !!j.ok; } catch (e) { apiOk = false; } return apiOk; }

  routes.community = async gid => {
    app.innerHTML = `${header("Community", "Iron sharpens iron")}<div class="card muted">Loading...</div>`;
    if (!navigator.onLine) { app.innerHTML = `${header("Community", "Offline")}<div class="card">You're offline. The community needs an internet connection. Your workouts still log on your phone.</div>`; return; }
    if (!(await checkApi())) { app.innerHTML = `${header("Community", "Not set up")}<div class="card"><h3>The community isn't turned on for this site yet</h3><p class="muted small">Whoever hosts this copy of ${APP} needs to upload the api folder to a server that runs PHP. Everything else works without it.</p></div>`; return; }
    if (!S.community.token) return communityIntro();
    if (gid) return groupView(Number(gid));
    try {
      const { groups } = await api("my_groups");
      if (groups.length === 1 && !sessionStorage.getItem("stayList")) return go("#/community/" + groups[0].id);
      app.innerHTML = `${header("Community", "Signed in as " + S.community.user.display)}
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
    app.innerHTML = `${header("Community", "Totally optional")}
      ${verseCard(VERSES.find(v => v.ref.startsWith("Ecclesiastes")), "Better together")}
      <div class="card"><h3>Accountability, your way</h3><ul class="small" style="padding-left:20px">
        <li>Make a private group with friends, family, or your church small group. Invite only.</li>
        <li>Check in when you finish a workout, so your people see you showed up.</li>
        <li>Cheer each other on, comment, and send a friendly nudge when someone's been quiet.</li>
        <li>Share prayer requests and let your group know you're praying.</li>
        <li>You control what's shared. Your weight is never shared. Pounds lost is shared only if you turn it on.</li></ul>
        <p class="small muted" style="margin:0">Want to keep it to yourself? That's fine. The app works fully without this.</p></div>
      <div class="card"><div class="row" style="margin-bottom:12px"><button class="btn small primary" id="tsu">Create account</button><button class="btn small ghost" id="tli">Sign in</button></div>
        <div id="authf"></div></div>`;
    const form = mode => {
      $("#tsu").className = "btn small " + (mode === "up" ? "primary" : "ghost"); $("#tli").className = "btn small " + (mode === "in" ? "primary" : "ghost");
      $("#authf").innerHTML = `${mode === "up" ? `<label class="field"><span>Display name (what your group sees)</span><input type="text" id="cd" maxlength="40" value="${esc(P().name || "")}"></label>` : ""}
        <label class="field"><span>Username</span><input type="text" id="cu" maxlength="24" autocapitalize="none" autocomplete="username" placeholder="letters, numbers, underscores"></label>
        <label class="field"><span>Password</span><input type="password" id="cp" autocomplete="${mode === "up" ? "new-password" : "current-password"}" placeholder="at least 8 characters"></label>
        ${mode === "up" ? `<label class="check"><input type="checkbox" id="cadult"><span>I'm 18 or older and agree to the <a href="#/legal">community rules and privacy policy</a>.</span></label><p class="tiny muted">There's no email recovery, so write your password down somewhere safe.</p>` : ""}
        <button class="btn primary block" id="cgo">${mode === "up" ? "Create account" : "Sign in"}</button>`;
      $("#cgo").onclick = async () => {
        try {
          const body = { username: $("#cu").value.trim(), password: $("#cp").value };
          if (mode === "up") { body.display = $("#cd").value.trim(); body.adult = $("#cadult").checked; if (!body.adult) return toast("Please confirm you're 18 or older."); }
          const r = await api(mode === "up" ? "register" : "login", body);
          S.community = { token: r.token, user: r.user, group: null }; save(); toast("You're in."); render();
        } catch (e) { toast(e.message); }
      };
    };
    $("#tsu").onclick = () => form("up"); $("#tli").onclick = () => form("in"); form("up");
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
      <div class="card"><h3>Activity</h3>${d.posts.length ? d.posts.map(postHTML).join("") : `<p class="small muted">Nothing yet. Finish a workout and check in, or post some encouragement.</p>`}</div>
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
    $$("[data-rep]").forEach(b => b.onclick = async () => { const reason = prompt("What's wrong with this post? (optional)"); if (reason === null) return; try { await api("report", { post_id: Number(b.dataset.rep), reason }); toast("Thanks. It's been reported."); } catch (e) { toast(e.message); } });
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
  routes.settings = () => {
    const c = S.community;
    app.innerHTML = `${header("Settings", APP, { back: "#/today", noGear: true })}
      <div class="card"><h3>Your plan</h3><p class="small muted">Changed equipment, schedule, or goals? Update your info and the plan rebuilds around it. Your history stays.</p><a class="btn block" href="#/setup/1">Update my info</a>
        <button class="btn ghost block" id="restart" style="margin-top:8px">Restart plan at week 1</button></div>
      <div class="card"><h3>Display</h3>
        <label class="check"><input type="checkbox" id="th" ${S.settings.theme === "light" ? "checked" : ""}><span>Light mode</span></label>
        <label class="check"><input type="checkbox" id="fa" ${S.settings.faith ? "checked" : ""}><span>Show daily scripture and prayers</span></label></div>
      ${c.token ? `<div class="card"><h3>Community</h3><p class="small muted">Signed in as ${esc(c.user.display)} (@${esc(c.user.username)})</p>
        <label class="field"><span>Display name</span><input type="text" id="dn" maxlength="40" value="${esc(c.user.display)}"></label>
        <label class="check"><input type="checkbox" id="sw" ${c.user.share_workouts ? "checked" : ""}><span>Let me check in workouts with my groups</span></label>
        <label class="check"><input type="checkbox" id="sp" ${c.user.share_progress ? "checked" : ""}><span>Share pounds lost on check ins (never your actual weight)</span></label>
        <button class="btn block" id="csave">Save community settings</button>
        <div class="row" style="margin-top:8px"><button class="btn ghost grow" id="lo">Sign out</button><button class="btn danger grow" id="del">Delete account</button></div></div>` : ""}
      <div class="card"><h3>Your data</h3><p class="small muted">Your workouts live on this device only. Back them up before you switch phones or clear your browser.</p>
        <div class="row"><button class="btn grow" id="exp">Back up</button><button class="btn grow" id="imp">Restore</button></div>
        <button class="btn danger block" id="wipe" style="margin-top:8px">Erase everything on this device</button></div>
      <div class="card"><a href="#/legal">Disclaimer, terms, and privacy</a><p class="tiny muted" style="margin:8px 0 0">${APP} is free. We are not medical providers. Always check with your doctor.</p></div>`;
    $("#th").onchange = e => { S.settings.theme = e.target.checked ? "light" : "dark"; applyTheme(); save(); };
    $("#fa").onchange = e => { S.settings.faith = e.target.checked; save(); };
    $("#restart").onclick = () => { if (confirm("Start your plan over at week 1? Your history stays.")) { S.plan.startDate = todayISO(); save(); toast("Back to week 1."); } };
    $("#exp").onclick = exportData; $("#imp").onclick = importData;
    $("#wipe").onclick = () => { if (confirm("Erase all your workouts, weights, and settings on this device? This can't be undone. Back up first if you want to keep anything.")) { localStorage.removeItem(KEY); S = blank(); go("#/welcome"); } };
    if (c.token) {
      $("#csave").onclick = async () => { try { const r = await api("update_me", { display: $("#dn").value, share_workouts: $("#sw").checked, share_progress: $("#sp").checked }); S.community.user = r.user; save(); toast("Saved."); } catch (e) { toast(e.message); } };
      $("#lo").onclick = async () => { try { await api("logout"); } catch (e) {} S.community = { token: null, user: null, group: null }; save(); toast("Signed out."); render(); };
      $("#del").onclick = () => { const pw = prompt("This permanently deletes your community account, posts, and comments. Enter your password to confirm."); if (!pw) return;
        api("delete_me", { password: pw }).then(() => { S.community = { token: null, user: null, group: null }; save(); toast("Account deleted."); render(); }).catch(e => toast(e.message)); };
    }
  };

  function exportData() {
    const data = { ...S, community: { token: null, user: null, group: null }, exportedAt: new Date().toISOString(), app: APP };
    const blob = new Blob([JSON.stringify(data, null, 1)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `renewed-strength-backup-${todayISO()}.json`; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  function importData() {
    const inp = document.createElement("input"); inp.type = "file"; inp.accept = "application/json,.json";
    inp.onchange = async () => {
      try { const d = JSON.parse(await inp.files[0].text()); if (!Array.isArray(d.sessions)) throw 0;
        const keepC = S.community; S = Object.assign(blank(), d, { community: keepC, active: null }); save(); toast("Restored."); go("#/today");
      } catch (e) { toast("That file doesn't look like a backup."); }
    };
    inp.click();
  }

  function applyTheme() { document.documentElement.dataset.theme = S.settings.theme; const m = $('meta[name="theme-color"]'); if (m) m.content = S.settings.theme === "light" ? "#f2f2f7" : "#000000"; }

  // ---------- Boot ----------
  applyTheme();
  if (S.plan && S.profile) { const fresh = Planner.build(S.profile, S.plan.startDate); S.plan = Object.assign(fresh, { startDate: S.plan.startDate }); }
  render();
  if ("serviceWorker" in navigator && location.protocol !== "file:") navigator.serviceWorker.register("sw.js").catch(() => {});
})();
