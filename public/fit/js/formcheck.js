// Camera form check. The phone finds points on the body (shoulders, hips, knees and so on) with an on-device pose
// model, measures a few angles, and the voice coach gives short pointers. Video never leaves the phone: nothing is
// recorded, saved, or uploaded. Loaded only when someone taps "Check my form".
(function () {
  "use strict";
  const VER = "mediapipe-0.10.14";

  // Which exercises it can coach, grouped by how they're judged.
  const FAM = {
    sit_to_stand: "squat", box_squat: "squat", goblet_squat: "squat", bw_squat: "squat", mini_squat: "squat",
    back_squat: "squat", front_squat: "squat", lm_squat: "squat",
    reverse_lunge: "lunge", split_squat: "lunge", bulgarian_split_squat: "lunge",
    hip_hinge: "hinge", db_rdl: "hinge", bb_rdl: "hinge", kb_deadlift: "hinge", bb_deadlift: "hinge",
    glute_bridge: "bridge", hip_thrust: "bridge",
    pushup: "pushup", knee_pushup: "pushup", incline_pushup: "pushup", wall_pushup: "pushup",
    plank: "plank", incline_plank: "plank", side_plank: "plank", side_plank_knees: "plank",
    wall_squat: "wall",
    standing_db_press: "press", bb_ohp: "press"
  };
  const HOLD = { plank: 1, wall: 1 };

  const SAY = {
    deep: "Sit back a little deeper if your knees feel good.",
    lean: "Lift your chest a little.",
    stsLean: "Lean your chest forward first, then stand.",
    cave: "Push your knees out so they stay over your toes.",
    lungeDeep: "Sink a little lower, only as far as feels good.",
    lungeLean: "Stay tall through your chest.",
    rdlKnees: "Keep your knees soft and still. Send your hips back instead.",
    leanBack: "At the top, just stand tall. No need to lean back.",
    bridgeHigh: "Squeeze your glutes and lift your hips a little higher.",
    arch: "Stop when you're in a straight line. Keep your ribs down.",
    pushDeep: "Lower your chest a little closer each rep.",
    sag: "Tighten your belly so your hips don't sag.",
    pike: "Bring your hips down into one straight line.",
    plankSag: "Your hips are dipping. Tighten your belly and lift them a touch.",
    plankPike: "Lower your hips a little into a straight line.",
    wallLow: "Come up a little. Thighs level with the floor is as low as you need.",
    wallLean: "Press your back flat against the wall.",
    lock: "Press all the way up until your arms are straight.",
    pressLean: "Squeeze your glutes and belly so you don't lean back."
  };
  const LABEL = {
    deep: "sitting a little deeper", lean: "keeping your chest up", stsLean: "leaning forward before you stand",
    cave: "keeping your knees over your toes", lungeDeep: "sinking a little lower", lungeLean: "staying tall",
    rdlKnees: "keeping your knees soft and still", leanBack: "standing tall without leaning back", bridgeHigh: "lifting your hips a little higher",
    arch: "stopping at a straight line", pushDeep: "lowering a little farther", sag: "keeping your hips from sagging", pike: "keeping your hips down",
    plankSag: "keeping your hips up", plankPike: "keeping your hips down", wallLow: "not sitting quite so low", wallLean: "keeping your back on the wall",
    lock: "pressing all the way up", pressLean: "staying tall without leaning back"
  };
  const PRAISE = ["That one looked good.", "Nice and smooth.", "Good form.", "That's it.", "Strong rep.", "Right on."];

  // ---------- geometry ----------
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, v: Math.min(a.v, b.v) });
  function angle(a, b, c) {
    const u = { x: a.x - b.x, y: a.y - b.y }, w = { x: c.x - b.x, y: c.y - b.y };
    const d = Math.hypot(u.x, u.y) * Math.hypot(w.x, w.y); if (!d) return 180;
    return Math.acos(Math.max(-1, Math.min(1, (u.x * w.x + u.y * w.y) / d))) * 180 / Math.PI;
  }
  // How far the torso tips from straight up, 0 standing tall, 90 flat.
  const lean = (sh, hip) => Math.atan2(Math.abs(sh.x - hip.x), hip.y - sh.y) * 180 / Math.PI;
  // Offset of p from the line a to b, as a share of the line's length, plus the offset direction.
  function off(a, b, p) {
    const dx = b.x - a.x, dy = b.y - a.y, L2 = dx * dx + dy * dy || 1, t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / L2;
    const q = { x: a.x + t * dx, y: a.y + t * dy }, L = Math.sqrt(L2);
    return { x: (p.x - q.x) / L, y: (p.y - q.y) / L };
  }

  const SIDES = { L: { sh: 11, el: 13, wr: 15, hip: 23, kn: 25, an: 27, heel: 29, toe: 31 }, R: { sh: 12, el: 14, wr: 16, hip: 24, kn: 26, an: 28, heel: 30, toe: 32 } };
  const NEED = { squat: ["sh", "hip", "kn", "an"], lunge: ["sh", "hip", "kn", "an"], hinge: ["sh", "hip", "kn", "an"], bridge: ["sh", "hip", "kn"],
    pushup: ["sh", "el", "wr", "hip", "an"], plank: ["sh", "hip", "an"], wall: ["sh", "hip", "kn", "an"], press: ["sh", "el", "wr", "hip"] };
  const WANT_SIDE = { lunge: 1, hinge: 1, bridge: 1, pushup: 1, wall: 1, press: 0, squat: 0, plank: 1 };

  // Turns raw landmarks into the handful of numbers the rules use.
  function measure(lm, W, H, id, fam) {
    const P = i => lm[i] ? { x: lm[i].x * W, y: lm[i].y * H, v: lm[i].visibility == null ? 1 : lm[i].visibility } : { x: 0, y: 0, v: 0 };
    const pick = s => { const o = {}; for (const k in SIDES[s]) o[k] = P(SIDES[s][k]); return o; };
    const L = pick("L"), R = pick("R");
    const need = NEED[fam].map(k => k === "an" && /knee/.test(id) ? "kn" : k);
    const vis = s => need.reduce((t, k) => t + s[k].v, 0);
    const s = vis(L) >= vis(R) ? L : R, o = s === L ? R : L;
    const seen = need.every(k => s[k].v > 0.5);
    const shM = mid(L.sh, R.sh), hipM = mid(L.hip, R.hip), torso = dist(shM, hipM) || 1;
    const front = dist(L.sh, R.sh) / torso > 0.45;
    const foot = /knee/.test(id) ? s.kn : s.an;
    const facing = Math.sign((s.toe.x - s.heel.x) || (s.kn.x - s.an.x) || 1);
    const tip = (s.sh.x - s.hip.x) * facing >= 0 ? 1 : -1;
    const m = {
      seen, front, s, o, torso,
      knee: angle(s.hip, s.kn, s.an), kneeO: angle(o.hip, o.kn, o.an),
      lean: lean(s.sh, s.hip), leanSigned: lean(s.sh, s.hip) * tip,
      hipAng: angle(s.sh, s.hip, s.kn), elbow: angle(s.sh, s.el, s.wr),
      legLen: dist(s.hip, s.kn) + dist(s.kn, s.an),
      drop: Math.max(L.an.y, R.an.y) - s.hip.y,
      kneeGap: Math.abs(L.kn.x - R.kn.x), ankleGap: Math.abs(L.an.x - R.an.x),
      wristUp: (s.sh.y - s.wr.y) / torso
    };
    // Body line for push ups and planks. Positive sag means the hips drop toward the floor (or the wall).
    const ln = off(s.sh, foot, s.hip), flat = Math.atan2(Math.abs(foot.y - s.sh.y), Math.abs(foot.x - s.sh.x)) * 180 / Math.PI < 50;
    if (flat) m.sag = ln.y;
    else { const w = off(s.sh, foot, s.wr), n = Math.hypot(w.x, w.y) || 1; m.sag = (ln.x * w.x + ln.y * w.y) / n; }
    const bl = off(s.sh, s.kn, s.hip); m.arch = -bl.y; // hips pushed above the shoulder to knee line
    return m;
  }

  // ---------- the coach for one exercise ----------
  function makeCoach(id) {
    const fam = FAM[id]; if (!fam) return null;
    const hold = !!HOLD[fam];
    let refLeg = 0, active = false, activeSince = 0, cur = null, reps = 0, last = [], quietUntil = {}, lastCue = -1e9, sinceTalk = 0;
    const tally = {}; let good = 0, sm = null, hiddenSince = null, frontSince = null, statusSaid = -1e9, persist = {}, holdSaid = {};
    const st = { reps: 0 };
    const isSts = id === "sit_to_stand" || id === "box_squat", noDepth = isSts || id === "mini_squat";
    const leanMax = id === "goblet_squat" || id === "front_squat" ? 45 : 55;
    const rdl = /rdl|hip_hinge/.test(id);

    // Signal that tells a rep is under way, and what to watch while it is.
    function inRep(m) {
      if (fam === "squat" || fam === "lunge") { const r = m.drop / refLeg, mini = id === "mini_squat"; return active ? r < (mini ? 0.98 : 0.95) : r < (mini ? 0.96 : 0.9); }
      if (fam === "hinge") return active ? m.lean > 20 : m.lean > 40;
      if (fam === "bridge") return active ? m.hipAng > 145 : m.hipAng > 155;
      if (fam === "pushup") return active ? m.elbow < 150 : m.elbow < 120;
      if (fam === "press") return active ? m.wristUp > 0.3 : m.wristUp > 0.7;
      return false;
    }
    function collect(m) {
      const c = cur;
      c.minKnee = Math.min(c.minKnee, m.knee); c.minKneeAny = Math.min(c.minKneeAny, m.knee, m.kneeO);
      c.maxLean = Math.max(c.maxLean, m.lean); c.maxHip = Math.max(c.maxHip, m.hipAng); c.minElbow = Math.min(c.minElbow, m.elbow);
      if (m.wristUp > c.topUp) { c.topUp = m.wristUp; c.topElbow = m.elbow; } c.maxSag = Math.max(c.maxSag, m.sag); c.minSag = Math.min(c.minSag, m.sag);
      c.maxArch = Math.max(c.maxArch, m.arch); c.minLeanSigned = Math.min(c.minLeanSigned, m.leanSigned);
      if (m.front && m.ankleGap > 10) c.minGap = Math.min(c.minGap, m.kneeGap / m.ankleGap);
      c.front = c.front || m.front;
    }
    function faults(c) {
      const f = [];
      if (fam === "squat") {
        if (c.front) { if (c.minGap < 0.75) f.push("cave"); }
        else {
          if (!noDepth && c.minKnee > 115) f.push("deep");
          if (isSts) { if (c.maxLean < 15) f.push("stsLean"); } else if (c.maxLean > leanMax) f.push("lean");
        }
      }
      if (fam === "lunge" && !c.front) { if (c.minKneeAny > 115) f.push("lungeDeep"); if (c.maxLean > (id === "bulgarian_split_squat" ? 40 : 30)) f.push("lungeLean"); }
      if (fam === "hinge" && rdl && c.minKnee < 125) f.push("rdlKnees");
      if (fam === "bridge") { if (c.maxArch > 0.07) f.push("arch"); else if (c.maxHip < 165) f.push("bridgeHigh"); }
      if (fam === "pushup") { if (c.minElbow > 105) f.push("pushDeep"); if (c.maxSag > 0.07) f.push("sag"); else if (c.minSag < -0.09) f.push("pike"); }
      if (fam === "press") { if (c.topElbow < 155) f.push("lock"); if (!c.front && c.minLeanSigned < -12) f.push("pressLean"); }
      return f;
    }
    // A pointer is only spoken once it shows up twice in the last three reps, and then not again for three reps.
    function endRep(t) {
      reps++; st.reps = reps;
      const f = faults(cur); last.push(f); if (last.length > 3) last.shift();
      f.forEach(k => tally[k] = (tally[k] || 0) + 1); if (!f.length) good++;
      let cue = "";
      for (const k of f) { if (last.filter(x => x.includes(k)).length >= 2 && (quietUntil[k] || 0) <= reps) { cue = SAY[k]; quietUntil[k] = reps + 3; break; } }
      sinceTalk++;
      if (!cue && !f.length && sinceTalk >= 3) { cue = PRAISE[(reps + id.length) % PRAISE.length]; }
      if (cue) sinceTalk = 0;
      return { type: "rep", n: reps, text: `${reps}.${cue ? " " + cue : ""}`, good: !f.length };
    }
    function freshRep() { return { minKnee: 180, minKneeAny: 180, maxLean: 0, maxHip: 0, minElbow: 180, topUp: -9, topElbow: 180, maxSag: -1, minSag: 1, maxArch: -1, minLeanSigned: 90, minGap: 9, front: false }; }

    // Holds look at the position the whole time. A pointer needs the problem to last a second and a half.
    function holdCheck(m, t) {
      const now = [];
      if (fam === "plank") { if (m.sag > 0.07) now.push("plankSag"); else if (m.sag < -0.1) now.push("plankPike"); }
      if (fam === "wall") { if (m.knee < 75) now.push("wallLow"); if (m.lean > 25) now.push("wallLean"); }
      for (const k in persist) if (!now.includes(k)) delete persist[k];
      const ev = [];
      for (const k of now) {
        if (!(k in persist)) persist[k] = t;
        if (t - persist[k] > 1500 && t - lastCue > 6000 && (quietUntil[k] || 0) < t) {
          ev.push({ type: "cue", text: SAY[k] }); lastCue = t; quietUntil[k] = t + 12000; tally[k] = (tally[k] || 0) + 1;
        }
      }
      if (!now.length) { good++; if (!holdSaid.good && good > 75 && t - lastCue > 6000) { holdSaid.good = 1; lastCue = t; ev.push({ type: "cue", text: fam === "plank" ? "Good straight line. Keep breathing." : "Good. Keep breathing." }); } }
      return ev;
    }

    // Smooth the points a little so a shaky frame doesn't trigger anything.
    function smooth(lm) {
      if (!sm || sm.length !== lm.length) { sm = lm.map(p => ({ ...p })); return sm; }
      for (let i = 0; i < lm.length; i++) { const a = sm[i], b = lm[i]; a.x += (b.x - a.x) * 0.5; a.y += (b.y - a.y) * 0.5; a.visibility = b.visibility; }
      return sm;
    }

    return {
      fam, hold, st, tally, get good() { return good; }, get ref() { return refLeg; }, set ref(v) { refLeg = v || 0; },
      // One video frame. Returns a list of things to show or say.
      frame(lm, t, W, H, running) {
        const ev = [];
        if (!lm || !lm.length) { if (hiddenSince == null) hiddenSince = t; }
        let m = null;
        if (lm && lm.length) { m = measure(smooth(lm), W, H, id, fam); if (!m.seen) { if (hiddenSince == null) hiddenSince = t; } else hiddenSince = null; }
        if (hiddenSince != null && t - hiddenSince > 1200) {
          ev.push({ type: "status", ok: false, text: "I can't see your whole body. Step back or move the phone." });
          if (running && t - statusSaid > 10000) { statusSaid = t; ev.push({ type: "cue", text: "I can't see all of you. Step back a little." }); }
          return ev;
        }
        if (!m || !m.seen) return ev;
        const wrongView = WANT_SIDE[fam] && m.front && id.indexOf("side_plank") < 0;
        if (wrongView) {
          if (frontSince == null) frontSince = t;
          if (t - frontSince > 1000) {
            ev.push({ type: "status", ok: false, text: "Turn so your side faces the phone." });
            if (running && t - statusSaid > 10000) { statusSaid = t; ev.push({ type: "cue", text: "Turn so your side faces the phone." }); }
          }
          return ev;
        }
        frontSince = null;
        ev.push({ type: "status", ok: true, text: m.front ? "I can see you, facing the phone." : "I can see you." });
        ev.push({ type: "pose", m });
        refLeg = Math.max(refLeg * 0.9998, m.drop); // standing tall sets the reference
        if (!running) return ev;
        if (hold) return ev.concat(holdCheck(m, t));
        const on = inRep(m);
        if (on && !active) { active = true; activeSince = t; cur = freshRep(); }
        if (active) collect(m);
        if (!on && active) { active = false; if (t - activeSince > 400) ev.push(endRep(t)); }
        return ev;
      },
      summary() {
        const top = Object.keys(tally).sort((a, b) => tally[b] - tally[a]).slice(0, 2);
        return { reps, good, top: top.map(k => ({ k, label: LABEL[k], n: tally[k] })) };
      }
    };
  }

  const TIPS = {
    squat: "Stand sideways to the phone so it sees your side. You can also face it to check whether your knees cave in.",
    lunge: "Stand sideways to the phone so it sees your side.",
    hinge: "Stand sideways to the phone. It can't see whether your back rounds, so keep it flat on your own.",
    bridge: "Lie down sideways to the phone so it sees your side.",
    pushup: "Set up sideways to the phone so it sees your side, head to feet.",
    plank: "Set up sideways to the phone so it sees your side, head to feet.",
    wall: "Put your phone off to your side so it sees your side against the wall.",
    press: "Stand sideways to the phone so it sees your side."
  };
  const sidePlankTip = "Face the phone so it sees your front, head to feet.";

  // ---------- camera screen ----------
  let landmarker = null, loading = null;
  function load() {
    if (window.__fcFake) return Promise.resolve({ detectForVideo: (v, t) => ({ landmarks: [window.__fcFake(t)].filter(Boolean) }) });
    if (landmarker) return Promise.resolve(landmarker);
    if (loading) return loading;
    const u = p => new URL(`vendor/${VER}/${p}`, document.baseURI).href;
    loading = (async () => {
      const v = await import(u("vision_bundle.mjs"));
      const files = await v.FilesetResolver.forVisionTasks(u("wasm"));
      const make = delegate => v.PoseLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: u("pose_landmarker_lite.task"), delegate }, runningMode: "VIDEO", numPoses: 1 });
      try { landmarker = await make("GPU"); } catch (e) { landmarker = await make("CPU"); }
      return landmarker;
    })();
    loading.catch(() => { loading = null; });
    return loading;
  }

  const BONES = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28], [27, 31], [28, 32]];

  // opts: { id, name, target (reps or seconds), say(text), esc, icons, onLog(value) or null, onClose() }
  function open(opts) {
    const coachInit = makeCoach(opts.id); if (!coachInit) return;
    let coach = coachInit;
    const fam = coach.fam, hold = coach.hold, esc = opts.esc, I = opts.icons;
    let stream = null, raf = 0, facing = "user", voice = true, phase = "setup", t0 = 0, cd = 0, cdInt = 0, lastT = 0, closed = false, lastStatus = "";
    const speak = text => { if (voice) opts.say(text); };
    const el = document.createElement("div"); el.className = "fc"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true");
    el.innerHTML = `<div class="fc-top"><div class="grow"><b>${esc(opts.name)}</b><div class="tiny">Form check</div></div><button class="iconbtn" id="fcx" aria-label="Close">${I.close}</button></div>
      <div class="fc-stage"><video playsinline muted autoplay></video><canvas></canvas><div class="fc-big" aria-live="polite"></div><div class="fc-status small">Starting the camera...</div></div>
      <div class="fc-bar"></div>`;
    document.body.appendChild(el); document.body.style.overflow = "hidden";
    const video = $("video"), canvas = $("canvas"), ctx = canvas.getContext("2d"), big = $(".fc-big"), status = $(".fc-status"), bar = $(".fc-bar");
    function $(s) { return el.querySelector(s); }
    const setStatus = (text, ok) => { if (text === lastStatus) return; lastStatus = text; status.textContent = text; status.className = "fc-status small" + (ok ? " ok" : ""); };

    function close() {
      if (closed) return; closed = true;
      cancelAnimationFrame(raf); clearInterval(cdInt);
      if (stream) stream.getTracks().forEach(t => t.stop());
      el.remove(); document.body.style.overflow = "";
      window.removeEventListener("hashchange", close); document.removeEventListener("visibilitychange", onHide);
      if (opts.onClose) opts.onClose();
    }
    const onHide = () => { if (document.hidden) close(); };
    window.addEventListener("hashchange", close); document.addEventListener("visibilitychange", onHide);
    $("#fcx").onclick = close;

    function drawSetup(msg) {
      phase = "setup"; big.textContent = "";
      bar.innerHTML = `<p class="small" style="margin:0 0 6px">${msg ? `<b>${esc(msg)}</b> ` : ""}Prop your phone about waist high, 6 to 8 feet away, with your whole body on screen. ${esc(/side_plank/.test(opts.id) ? sidePlankTip : TIPS[fam])}</p>
        <p class="tiny muted" style="margin:0 0 10px">The video stays on your phone. Nothing is recorded or sent. This is a helper, not a trainer, so if something doesn't feel right, trust your body.</p>
        <div class="row" style="gap:8px"><button class="btn primary grow" id="fcgo">${I.play} Start</button><button class="btn ghost" id="fcflip">Flip camera</button><button class="btn ghost" id="fcv" aria-pressed="true">Voice on</button></div>`;
      $("#fcgo").onclick = countIn;
      $("#fcflip").onclick = () => { facing = facing === "user" ? "environment" : "user"; startCam(); };
      $("#fcv").onclick = e => { voice = !voice; e.currentTarget.textContent = voice ? "Voice on" : "Voice off"; e.currentTarget.setAttribute("aria-pressed", voice); };
    }
    // Five seconds to walk back and get set, same as the hold timer.
    function countIn() {
      phase = "ready"; cd = 5; big.textContent = cd; speak(`Get set. ${cd}`);
      bar.innerHTML = `<div class="row" style="gap:8px"><div class="grow small">Get in position.</div><button class="btn ghost" id="fcstop">Stop</button></div>`;
      $("#fcstop").onclick = () => { clearInterval(cdInt); drawSetup(); };
      cdInt = setInterval(() => {
        cd--;
        if (cd > 0) { big.textContent = cd; speak(String(cd)); return; }
        clearInterval(cdInt); go();
      }, 1000);
    }
    function go() {
      const ref = coach.ref; coach = makeCoach(opts.id); coach.ref = ref; phase = "run"; t0 = performance.now();
      speak(hold ? (opts.target ? `Go. Hold for ${opts.target} seconds.` : "Go. Hold steady and breathe.") : "Go. I'll count your reps.");
      big.textContent = hold ? "0:00" : "0";
      bar.innerHTML = `<div class="row" style="gap:8px"><div class="grow small" id="fcnote">${hold ? "Hold steady." : "Reps counted"}</div><button class="btn primary" id="fcdone">Done</button></div>`;
      $("#fcdone").onclick = finish;
      if (hold) cdInt = setInterval(() => {
        const s = Math.floor((performance.now() - t0) / 1000);
        big.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
        const left = (opts.target || 0) - s;
        if (left === 10 && opts.target > 15) speak("10 seconds left.");
        if (opts.target && left <= 0) { speak("Time. Nice work."); finish(); }
      }, 1000);
    }
    function finish() {
      clearInterval(cdInt); phase = "done";
      const r = coach.summary(), secs = Math.round((performance.now() - t0) / 1000);
      const value = hold ? secs : r.reps;
      const head = hold ? `${secs} second${secs === 1 ? "" : "s"} held.` : `${r.reps} rep${r.reps === 1 ? "" : "s"} counted${r.reps && r.good ? `, ${r.good} looked good` : ""}.`;
      const watch = r.top.length ? `Next time, work on ${r.top.map(x => x.label).join(" and ")}.` : (hold ? "Your position looked good." : r.reps ? "Your form looked good." : "");
      if (!hold) speak(`${head} ${watch}`);
      big.textContent = "";
      bar.innerHTML = `<p style="margin:0 0 4px"><b>${esc(head)}</b></p>${watch ? `<p class="small" style="margin:0 0 10px">${esc(watch)}</p>` : ""}
        <div class="row" style="gap:8px">${opts.onLog && value > 0 ? `<button class="btn primary grow" id="fclog">${I.check} Log ${value} ${hold ? "seconds" : "reps"}</button>` : ""}<button class="btn ghost${opts.onLog && value > 0 ? "" : " grow"}" id="fcagain">Go again</button><button class="btn ghost" id="fcclose">Close</button></div>`;
      if ($("#fclog")) $("#fclog").onclick = () => { close(); opts.onLog(value); };
      $("#fcagain").onclick = () => drawSetup();
      $("#fcclose").onclick = close;
    }

    function drawPose(lm) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (!lm) return;
      const W = canvas.width, H = canvas.height, col = getComputedStyle(el).getPropertyValue("--green").trim() || "#3fb950";
      ctx.lineWidth = Math.max(3, W / 160); ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineCap = "round";
      for (const [a, b] of BONES) { const p = lm[a], q = lm[b]; if (!p || !q || (p.visibility || 1) < 0.4 || (q.visibility || 1) < 0.4) continue; ctx.beginPath(); ctx.moveTo(p.x * W, p.y * H); ctx.lineTo(q.x * W, q.y * H); ctx.stroke(); }
      for (const i of [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]) { const p = lm[i]; if (!p || (p.visibility || 1) < 0.4) continue; ctx.beginPath(); ctx.arc(p.x * W, p.y * H, ctx.lineWidth * 1.3, 0, 7); ctx.fill(); }
    }
    function loop() {
      if (closed) return;
      raf = requestAnimationFrame(loop);
      const now = performance.now();
      if (!landmarker && !window.__fcFake) return;
      if (now - lastT < 66 || video.readyState < 2 || !video.videoWidth) return;
      lastT = now;
      if (canvas.width !== video.videoWidth) { canvas.width = video.videoWidth; canvas.height = video.videoHeight; }
      let res; try { res = (window.__fcFake ? fake : landmarker).detectForVideo(video, now); } catch (e) { return; }
      const lm = res && res.landmarks && res.landmarks[0];
      drawPose(lm);
      for (const ev of coach.frame(lm, now, canvas.width, canvas.height, phase === "run")) {
        if (ev.type === "status") setStatus(ev.text, ev.ok);
        else if (ev.type === "cue") speak(ev.text);
        else if (ev.type === "rep") { speak(ev.text); big.textContent = ev.n; const n = $("#fcnote"); if (n) n.textContent = ev.good ? "Good rep" : "Reps counted"; }
      }
    }
    let fake = null;
    async function startCam() {
      if (stream) stream.getTracks().forEach(t => t.stop());
      setStatus("Starting the camera...", false);
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
      } catch (e) {
        setStatus("", false);
        bar.innerHTML = `<p class="small" style="margin:0 0 10px"><b>The camera's turned off for this app.</b> To use form check, allow the camera for this site in your phone's settings, then try again.</p><button class="btn block" id="fcclose">Close</button>`;
        $("#fcclose").onclick = close; return;
      }
      if (closed) { stream.getTracks().forEach(t => t.stop()); return; }
      video.srcObject = stream; el.classList.toggle("mirror", facing === "user");
      try { await video.play(); } catch (e) { }
    }

    drawSetup();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      bar.innerHTML = `<p class="small" style="margin:0 0 10px">This browser can't use the camera. Try Safari on iPhone or Chrome on Android.</p><button class="btn block" id="fcclose">Close</button>`;
      $("#fcclose").onclick = close; return close;
    }
    startCam();
    setStatus("Loading the form coach. The first time can take a minute.", false);
    load().then(lmk => { if (window.__fcFake) fake = lmk; if (!closed) { setStatus("Step into view.", false); loop(); } })
      .catch(() => { if (!closed) setStatus("The form coach couldn't load. Check your signal and try again.", false); });
    return close;
  }

  window.FormCheck = { FAM, HOLD, makeCoach, measure, open };
})();
