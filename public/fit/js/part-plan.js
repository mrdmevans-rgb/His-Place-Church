/* Renewed Strength: the plan, the exercise library, and progress. app.js asks for this file after the first screen is up, or right away if somebody opens one of these pages.
   K is what app.js shares. Things that change while the app runs, like K.S, are read from K each time. */
RS_PART("plan", 118, K => {
  "use strict";
  const {
    stallNow, bindStall,
    app, save, esc, $, $$, todayISO, fmtDate, uid, weekStart, thumb, I, toast, modal, P, currentWeight, strengthCount, week, labelsList, nextLabel,
    wName, pat, chip, LVL, PUSH_OPTS, isoOf, repsTxt, partName, PHASES, phaseBar, tracker, bindTracker, readyBanner, bindReady, tuneSet, daysAgo,
    BADGES, pctLost, weighsLike, badgeProgress, medal, streakWeeks, keepNow, keepState, bindKeep, calendarModal, plusDays, routes, render, header,
    extraNow, checksList, checkModal, exNote, myWorkouts, myWorkoutsModal, stepUp, ownedFor, weightTip, myWeightsModal, exHistory, historyModal, topLb,
    liftLog, ymOf, monthName, prevYm, monthStats, recapLines, yearOf, poundsAll, HEAVY, poundsLike, GOAL_REPS, best5, liftGoal, lbTxt, goalHit,
    circuitModal, awayModal, stretchModal, startWords, firstText, tips, playVideo, adjustModal, quickLog, lostLb, restingPerDay, actCal, sessCal,
    dayBurn, calTxt, burnHow, logActivity, logSteps, activeSafe, MUSCLE_NAME, musclesIn, bodySvg, journeyNums, WIN_TEXT, winsList, eart, emptyBox,
    bindWins, fold, logWeight, dayAdd, foodDay, shareCard, badgeCard, MEAS, measList, healthList, HEALTH, healthModal, measModal, photoTx, photosAll,
    FORM_EVERYONE, formOk, openForm, comebackOn, planWorkout
  } = K;

  function badgeShelf() {
    const pr = badgeProgress(), have = new Set(K.S.badges || []);
    const kinds = [["w", "Workouts"], ["p", "Full weeks"], ["s", "Streaks"], ["v", "Wins"], ["l", "Weight"], ["c", "Share of starting weight"]];
    return kinds.map(([k, label]) => {
      const list = BADGES.filter(b => b.kind === k); const next = list.find(b => !have.has(b.id) && pr[k] < b.n);
      if ((k === "l" || k === "c") && !P().startLb) return "";
      return `<div class="shelf"><div class="row between"><b class="small">${label}</b>${next ? `<span class="tiny muted">Next: ${esc(next.t)}, ${Math.max(0, Math.ceil(next.n - pr[k]))} to go</span>` : `<span class="tiny" style="color:var(--green)">All earned</span>`}</div>
        <div class="medals">${list.map(b => `<div class="mwrap" title="${esc(b.t)}" ${have.has(b.id) ? `data-sharebadge="${b.id}" role="button" tabindex="0" aria-label="Share ${esc(b.t)}"` : ""}>${medal(b, !have.has(b.id))}<span>${esc(b.t.replace(" workouts", "").replace(" pounds down", " lb").replace(" week streak", " wk").replace(" full weeks", " wk").replace(" wins", "").replace("First win", "1"))}</span></div>`).join("")}</div></div>`;
    }).join("");
  }

  function keepRow() {
    const x = keepState(); if (!x) return lostLb() >= 5 ? `<button class="linkbtn small" id="keepset" style="margin-top:8px">Happy where you are? Switch to keeping it off</button>` : "";
    const msg = { none: "Log your weight to see where you are.", in: "You're right in your range. That's a win.", high1: "A little over this time. It could just be water. See what next week says.", low1: "A little under this time. See what next week says.", high: "Above your range two times in a row. Pick one small change this week.", low: "Below your range two times in a row. Eat a little more, and call your doctor if you don't know why." }[x.s];
    return `<div class="keeprow"><div class="row between"><b class="small">Keeping it off: ${x.k.lo} to ${x.k.hi} lb</b><button class="linkbtn small" id="keepset">Change</button></div><p class="small muted" style="margin:2px 0 0">${msg}${x.late ? " It's been a while since you weighed in." : ""}</p></div>`;
  }

  // ---------- Muscle balance ----------
  // Looks at the last two weeks. Only speaks up when there's enough logged and the gap is real.
  function balance() {
    const from = plusDays(todayISO(), -13), n = { push: 0, pull: 0, upper: 0, lower: 0, front: 0, back: 0 };
    K.S.sessions.filter(ss => ss.date >= from && ss.type === "strength").forEach(ss => (ss.items || []).forEach(it => {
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
    const p = P(), cap = Math.min(3, Math.max(1, Planner.maxLevel(p, Planner.phaseFor(week())))), next = planWorkout(p, K.S.plan, nextLabel(), week()).items.map(i => i.id);
    for (const pa of FIX[low] || []) {
      const L = EXERCISES.filter(e => e.pattern === pa && e.lvl <= cap && !e.dose.time && Planner.available(p, e) && !next.includes(e.id));
      if (L.length) return L.sort((a, b) => (exHistory(b.id).length > 0) - (exHistory(a.id).length > 0) || b.lvl - a.lvl)[0];
    }
    return null;
  }

  const setExtra = x => { if (x) K.S.settings.extra = x; else delete K.S.settings.extra; if (K.S.active && !K.S.active.custom && !K.S.active.items.some(r => r.skip || r.sets.some(s => s.done))) K.S.active = null; save(); };
  function balanceBlock() {
    const b = balance(); if (!b.rows.length) return "";
    const bar = g => { const pc = Math.round(g.x / (g.x + g.y) * 100); return `<div class="balrow"><div class="row between tiny"><span><b>${g.la}</b> ${g.x} sets</span><span>${g.y} sets <b>${g.lb}</b></span></div><div class="balbar${g.off ? " off" : ""}" role="img" aria-label="${g.la} ${g.x} sets, ${g.lb} ${g.y} sets"><i style="width:${pc}%"></i><i style="width:${100 - pc}%"></i></div></div>`; };
    const w = b.worst, on = extraNow(), m = w && !on ? fixMove(w.low) : null, times = w ? w.r >= 10 || !Math.min(w.x, w.y) ? "a lot more" : `about ${Math.round(w.r * 2) / 2} times as much` : "";
    return `<div class="balbox"><b>Balance, last 2 weeks</b>${b.rows.map(bar).join("")}
      ${on ? `<p class="small" style="margin:8px 0 0">${esc(EX[on.id].name)} is added to your next workout. <button class="linkbtn small" id="balundo">Take it off</button></p>`
      : w ? `<p class="small" style="margin:8px 0 0">You've done ${times} ${w.hiName.toLowerCase()} ${times === "a lot more" ? "than" : "as"} ${w.lowName.toLowerCase()}. ${m ? "One extra move will help even that out." : "Your current equipment doesn't leave many ways to even that out. A set of resistance bands would open some up."}</p>${m ? `<button class="btn primary block" id="baladd" data-id="${m.id}" data-low="${w.lowName.toLowerCase()}" style="margin-top:8px">${I.plus} Add ${esc(m.name)} to my next workout</button>` : ""}`
      : `<p class="small" style="margin:8px 0 0">You're keeping things nice and even.</p>`}</div>`;
  }

  const checkDue = () => { const L = checksList(), last = L[L.length - 1]; return last ? daysAgo(last.date) >= 56 : strengthCount() >= 4; };
  function monthsCard() {
    const t = todayISO(), out = []; let ym = ymOf(t);
    for (let i = 0; i < 6; i++) { const m = monthStats(ym); if (m.any) out.push(m); ym = prevYm(ym); }
    if (!out.length) return "";
    return `<div class="card"><div class="row between"><h3 style="margin:0">Month by month</h3><button class="btn small ghost" data-year>${I.star} Your ${yearOf()}</button></div><ul class="list" style="margin-top:8px">${out.map(m => `<li class="row between" style="gap:10px"><div class="grow"><b class="small">${monthName(m.ym)}${m.ym === ymOf(t) ? " so far" : ""}</b>
      <div class="tiny muted">${[m.workouts ? `${m.workouts} workout${m.workouts > 1 ? "s" : ""}` : "", ...recapLines(m)].filter(Boolean).slice(0, 4).join(", ")}</div></div>
      <button class="btn small ghost" data-recap="${m.ym}" aria-label="Share ${monthName(m.ym)}">${I.up}</button></li>`).join("")}</ul></div>`;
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

  function poundsBox() {
    const n = poundsAll(); if (!n) return "";
    const b = poundsLike(n), nx = b ? b.next : HEAVY[0];
    return `<div class="lbbox"><b class="bignum">${n.toLocaleString()}</b><span class="small"><span>pounds lifted since you started.</span>${b ? ` <span>That's about ${esc(b.txt)}.</span>` : ""}</span>${nx ? `<div class="tiny muted" style="margin-top:4px">${(nx[0] - n).toLocaleString()} more and you've lifted ${esc(nx[1])}.</div>` : ""}</div>`;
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
          K.S.settings.liftGoal = { id, lb, from: b, at: todayISO() }; save(); close(); toast("Goal saved. One rep at a time."); render();
        };
      }
      if ($("#gdel", bg)) $("#gdel", bg).onclick = () => { delete K.S.settings.liftGoal; save(); close(); toast("Goal removed."); render(); };
    });
  }

  const circLine = h => `${h.circuit.done} station${h.circuit.done === 1 ? "" : "s"} finished: ${h.circuit.st.map(id => EX[id] ? esc(EX[id].name) : "").filter(Boolean).join(", ")}`;
  // ---------- Fix a workout after it's saved ----------
  // Personal bests and lift goals are worked out again afterward, so a typo doesn't leave a record nobody can beat.
  function rebuildBests(ids, from) {
    const old = (K.S.wins || []).filter(w => w.key === "pb" && ids.includes(w.ex) && w.date >= from), best = {}, nu = [];
    K.S.sessions.filter(ss => ss.type === "strength").slice().sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0).forEach(ss => (ss.items || []).forEach(it => {
      const lb = topLb(it); if (!ids.includes(it.id) || !lb || !EX[it.id]) return;
      if (best[it.id] && lb > best[it.id] && ss.date >= from) nu.push({ date: ss.date, key: "pb", ex: it.id, text: `New best: ${EX[it.id].name} at ${lb} lb, up from ${best[it.id]} lb` });
      best[it.id] = Math.max(best[it.id] || 0, lb);
    }));
    const same = (a, b) => a.date === b.date && a.ex === b.ex && a.text === b.text, gone = old.filter(w => !nu.some(n => same(n, w)));
    K.S.wins = (K.S.wins || []).filter(w => !gone.includes(w)).concat(nu.filter(n => !old.some(w => same(n, w))).map(n => Object.assign({ id: uid() }, n)));
    K.S.deleted = [...(K.S.deleted || []), ...gone.map(w => w.id)];
    const g = liftGoal();
    if (g && ids.includes(g.id)) {
      const b = best5(g.id);
      if (g.hit && b < g.lb) {
        const w = (K.S.wins || []).filter(x => x.key === "liftgoal" && x.date === g.hit); K.S.wins = K.S.wins.filter(x => !w.includes(x)); K.S.deleted = [...K.S.deleted, ...w.map(x => x.id)]; delete g.hit;
      } else if (!g.hit) { const ss = K.S.sessions.filter(x => x.date >= g.at && best5(g.id, [x]) >= g.lb)[0]; if (ss) goalHit(ss); }
    }
  }

  function fixEntry(k, id) {
    const src = (k === "s" ? K.S.sessions : K.S.activities).find(x => x.id === id); if (!src) return;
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
        if (k === "s") { K.S.sessions = K.S.sessions.map(x => x.id === id ? d : x).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0); if (ids.length) rebuildBests(ids, from); }
        else K.S.activities = K.S.activities.map(x => { if (x.id !== id) return x; if (d.cal && src.minutes !== m) delete d.cal; return d; });
        save(); close(); toast("Fixed. Your totals are up to date."); render();
      };
    });
  }

  function videos(ex) {
    return `<div class="vids">${ex.videos.map((v, i) => `<button class="vid" data-vid="${v.id}" data-ex="${ex.id}"><img loading="lazy" src="${thumb(v.id)}" alt=""><div class="grow"><div class="t">${i ? "Backup: " : "Watch: "}${esc(v.title)}</div><div class="c">${esc(v.ch)}</div></div></button>`).join("")}</div>`;
  }
  const PROG_ICON = { "": I.bolt, my_gear: I.flame, fullbody_pullup: I.dumbbell, chair_start: I.heart, grandkid_ready: I.group, walk_with_me: I.walk };
  // Progress: the last 7 days of steps and calories burned.
  function moveWeekCard() {
    const t = todayISO(), days = [6, 5, 4, 3, 2, 1, 0].map(i => dayAdd(t, -i)), burns = days.map(dayBurn), rest = restingPerDay(), goal = Number(K.S.settings.stepGoal) || 0;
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
    const ws = L.map(l => planWorkout(p, K.S.plan, l, wk));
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
      ${comebackOn() ? `<div class="banner info small"><b>Comeback week</b> until ${fmtDate(K.S.comeback.until)}. Everything below is 2 sets and a little easier. Your full plan comes back after.</div>` : ""}
      ${readyBanner()}
      <div class="card"><div class="row between"><h3 style="margin:0">This week</h3><button class="btn small" id="qlog">${I.check} Log a workout</button></div>${tracker()}
        <details class="tips" id="diffday" style="margin-top:12px"><summary>Do something different today</summary><div class="in"><button class="btn small ghost block" id="myw">${I.dumbbell} My workouts${myWorkouts().length ? ` (${myWorkouts().length})` : ", build your own"}</button><div class="planbtns"><button class="btn small ghost" id="circgo">${I.bolt} Circuit day</button><button class="btn small ghost" id="strgo">${I.heart} Guided stretch</button><button class="btn small ghost" id="awaygo">${I.walk} Somewhere else today</button></div></div></details>
        <div class="row wrap" style="margin-top:12px"><span class="pill green">${K.S.plan.strengthDays} strength days</span>${K.S.plan.moveDays ? `<span class="pill blue">${K.S.plan.moveDays} move day${K.S.plan.moveDays > 1 ? "s" : ""}</span>` : ""}<span class="pill">${K.S.plan.minutes} min</span>${K.S.plan.bmi ? `<span class="pill">BMI ${K.S.plan.bmi}</span>` : ""}</div></div>
      ${fold("prog", "Program", `${esc(prog ? prog.name : "Built for me")}${prog && t.program === "my_gear" ? `, ${Planner.gearOwned(p).length - (t.gearOff || []).filter(k => Planner.gearOwned(p).includes(k)).length} of ${Planner.gearOwned(p).length} pieces of equipment` : ""}`, `<div class="row between"><p class="lbl" style="margin:0">Your program</p><button class="btn small ghost" id="progmore" aria-expanded="false">Change</button></div>
        <div class="progpick closed" id="progseg" role="radiogroup" aria-label="Program">${[["", { name: "Built for me" }], ...Planner.programsFor(p)].map(([k, v]) => { const on = k ? !!prog && t.program === k : !prog, ic = PROG_ICON[k] || I.star;
          const meta = !k ? "Adapts to you as you grow" : [v.weeks ? v.weeks + " weeks" : "Ongoing", v.seated ? "seated" : ""].filter(Boolean).join(", ");
          return `<button data-pv="${k}" class="ptile${on ? " on" : ""}${k ? "" : " wide"}" role="radio" aria-checked="${on}"><span class="pic">${ic}</span><span class="ptxt"><b>${esc(v.short || v.name)}</b><small>${esc(meta)}</small></span><span class="pchk" aria-hidden="true">${I.check}</span></button>`; }).join("")}</div>
        <p class="tiny muted">${prog ? esc(prog.blurb) : "Your workouts are picked from your answers, equipment, and anything you're working around, and they step up on their own."}</p>
        ${gearBox(p, prog, t, wk)}
        ${prog && prog.weeks && wk > prog.weeks ? `<div class="banner info small"><b>You finished ${esc(prog.name)}.</b> That's ${prog.weeks} weeks of showing up. You can keep going at this level as long as you like, or tap Built for me to get a plan that keeps growing with you.</div>` : ""}
        ${prog ? `<label class="field"><span class="lbl">Started on</span><input type="date" id="pstart" value="${esc(K.S.plan.startDate)}"></label>
        ${prog.extras ? `<label class="check"><input type="checkbox" id="pextras" ${t.extras ? "checked" : ""}><span>Add the extras after week 4: reverse lunges and the barbell squat on A, curls and lateral raises on B</span></label>` : ""}
        <p class="tiny muted" style="margin-bottom:0">${prog.note ? esc(prog.note) : "Pull up practice moves to negatives and band assisted pull ups in week 4, and to thinner bands in week 9. If you need more time in a stage, use Change on that exercise."}</p>` : ""}`, "card")}
      <div class="cols">${ws.map(w => fold("plan" + w.label, `Workout ${w.label}`, `${w.label === nx ? "Next up. " : ""}${w.items.length + (w.pullup ? 1 : 0)} exercises${w.cardio ? " and a finisher" : ""}`, `
        <ul class="list">${w.items.concat(w.pullup ? [w.pullup] : []).map(row).join("")}${w.cardio ? row(w.cardio) : ""}</ul>
        ${w.label === nx ? `<a class="btn primary block" href="#/workout" style="margin-top:10px">Start Workout ${w.label}</a>` : ""}`, "card routine" + (w.label === nx ? " isnext" : ""), w.label === nx)).join("")}</div>
      ${K.S.plan.moveDays ? `<div class="card"><h3>Move days</h3><p class="small muted" style="margin:0">Walk or do easy cardio for about ${Planner.walkMinutes(p, wk)} minutes. This grows by about 3 minutes each week up to 45.</p></div>` : ""}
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
      <div class="card"><h3>Last 8 weeks</h3>${historyBars()}<p class="tiny muted" style="margin:8px 0 0">Goal: ${K.S.plan.strengthDays} strength workouts a week. <span style="color:var(--green)">Green</span> is strength, <span style="color:var(--blue)">blue</span> is walks and cardio.</p></div></div>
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
      K.S.active = null;
      if (v) K.S.plan.startDate = todayISO();
      save(); toast(v ? "You're on " + Planner.PROGRAMS[v].name + "." : "Back to the plan built for you."); render();
    });
    if ($("#pstart")) $("#pstart").onchange = e => { if (!e.target.value) return; K.S.plan.startDate = e.target.value; K.S.plan.asOf = todayISO(); tuneSet(() => {}); toast("Start date saved."); render(); };
    if ($("#mywts")) $("#mywts").onclick = () => myWeightsModal();
    if ($("#gearshake")) $("#gearshake").onclick = () => { if (!activeSafe()) return; tuneSet(x => { x.gearShake = (x.gearShake || 0) + 1; }); K.S.active = null; save(); toast("A whole new set of exercises is in. Watch the demos before you start."); render(); };
    if ($("#gearback")) $("#gearback").onclick = () => { if (!activeSafe()) return; tuneSet(x => { x.gearShake = 0; }); K.S.active = null; save(); toast("Back to this block's original exercises."); render(); };
    $$("[data-gear]").forEach(b => b.onclick = () => { const k = b.dataset.gear, off = Planner.tune(p).gearOff || [], out = !off.includes(k);
      if (out && Planner.gearOwned(p).length - off.length <= 2) return toast("Keep at least 2 pieces so there's enough to build your workouts.");
      if (!activeSafe()) return; tuneSet(x => { x.gearOff = out ? [...off, k] : off.filter(z => z !== k); if (!out) x.noGear = x.noGear.filter(z => z !== k); }); K.S.active = null; save();
      toast(out ? `Leaving out your ${Planner.gearName(k)}. Your workouts have been rebuilt.` : `Your ${Planner.gearName(k)} is back in.`); render(); });
    if ($("#rackb")) $("#rackb").onclick = () => { if (!activeSafe()) return;
      K.S.profile.equipment = (K.S.profile.equipment || []).filter(k => k !== "pullbands").concat("rackbands"); K.S.profile.tune = Object.assign({}, K.S.profile.tune, { gearOff: (Planner.tune(p).gearOff || []).filter(k => k !== "pullbands") });
      K.S.active = null; save(); toast(Planner.available(P(), EX.rack_pullup) ? "Got it. Band pull ups are on Workout B, and band chin ups are on C." : "Got it. They'll join your workouts when your shoulders are ready."); render(); };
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
        tuneSet(x => { x.gearByDay = on; if (on) x.gearDays = d; }); if (K.S.active && !K.S.active.custom) { K.S.active = null; save(); }
        close(); toast(on ? "Saved. Your workouts have been rebuilt." : "Every workout can use all your checked equipment."); render(); };
    });
  }

  function historyBars() {
    const ws = weekStart();
    const weeks = Array.from({ length: 8 }, (_, i) => {
      const s = new Date(ws); s.setDate(s.getDate() - 7 * (7 - i)); const e = new Date(s); e.setDate(e.getDate() + 7); const a = isoOf(s), b = isoOf(e);
      return { a, n: K.S.sessions.filter(x => x.type === "strength" && x.date >= a && x.date < b).length, m: K.S.activities.filter(x => x.date >= a && x.date < b).length };
    });
    const max = Math.max(K.S.plan.strengthDays, ...weeks.map(w => w.n + w.m), 1);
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
    const doneN = {}; K.S.sessions.forEach(x => (x.items || []).forEach(i => { if ((i.sets || []).length) doneN[i.id] = (doneN[i.id] || 0) + 1; }));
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

  function weekMuscles() {
    const from = isoOf(weekStart()); return musclesIn(K.S.sessions.filter(ss => ss.date >= from));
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
    const p = P(); const ws = [...K.S.weights].sort((a, b) => a.date < b.date ? -1 : 1);
    const total = K.S.sessions.filter(s => s.type === "strength").length;
    const mins = K.S.sessions.reduce((a, s) => a + (s.minutes || 0), 0) + K.S.activities.reduce((a, s) => a + (s.minutes || 0), 0);
    const hist = [...K.S.sessions.map(s => ({ ...s, k: "s" })), ...K.S.activities.map(a => ({ ...a, k: "a" }))].sort((a, b) => a.date < b.date ? 1 : -1).slice(0, 40);
    const cur = currentWeight(); const lost = lostLb();
    app.innerHTML = `${header("Progress", "Every step counts")}
      <div class="card statgrid"><div class="stat"><b data-cnt>${total}</b><span>Workouts</span></div><div class="stat"><b data-cnt>${mins}</b><span>Minutes</span></div><div class="stat"><b data-cnt>${streakWeeks()}</b><span>Week streak</span></div></div>
      <div class="trio"><button class="jtile" id="mmapbtn" style="--hue:var(--h-orange)"><span class="pic">${I.flame}</span><b>Muscle map</b></button><button class="jtile" id="calbtn" style="--hue:var(--h-green)"><span class="pic">${I.plan}</span><b>Calendar</b></button><button class="jtile" id="ckbtn" style="--hue:var(--h-purple)"><span class="pic">${I.dumbbell}</span><b>Strength check</b>${checkDue() ? `<span class="duedot">Ready</span>` : ""}</button></div>
      <div class="card"><div class="row between"><h3 style="margin:0">Weight</h3><button class="btn small" id="addw">Log weight</button></div>
        ${cur ? `<div class="row wrap" style="margin-top:10px;gap:16px"><div><div class="tiny muted">Current</div><b style="font-size:1.4rem">${cur} lb</b></div>${lost ? `<div><div class="tiny muted">Since start</div><b style="font-size:1.4rem;color:${lost > 0 ? "var(--green)" : "var(--text)"}">${lost > 0 ? "-" : "+"}${Math.abs(lost)} lb</b>${lost >= 5 ? ` <button class="linkbtn small" id="sharelb">Share</button>` : ""}</div>` : ""}${p.goalLb && !keepNow() ? `<div><div class="tiny muted">Goal</div><b style="font-size:1.4rem">${p.goalLb} lb</b></div>` : ""}</div>` : ""}
        ${lost >= 4 ? `<p class="small" style="margin:10px 0 0">${pctLost() >= 1 ? `That's ${pctLost()}% of your starting weight. ` : ""}It's like setting down ${weighsLike(lost)} you used to carry everywhere.</p>` : ""}
        ${keepRow()}
        ${stallNow() ? `<button class="linkbtn small" data-stall style="margin-top:8px">Scale stuck? Here's what's going on</button>` : ""}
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
    bindKeep(); bindStall(); $("#mmapbtn").onclick = muscleModal; $("#calbtn").onclick = calendarModal; $("#ckbtn").onclick = checkModal;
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
    $$("[data-del]").forEach(b => b.onclick = () => { if (!confirm("Delete this entry?")) return; const [k, id] = b.dataset.del.split(":"); if (k === "s") { const ss = K.S.sessions.find(x => x.id === id); K.S.sessions = K.S.sessions.filter(x => x.id !== id); if (ss) rebuildBests((ss.items || []).map(x => x.id), ss.date); } else K.S.activities = K.S.activities.filter(x => x.id !== id); K.S.deleted = [...(K.S.deleted || []), id]; save(); render(); });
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
    const have = new Set(K.S.badges || []), got = BADGES.filter(b => have.has(b.id)), pr = badgeProgress();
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

  const emptyRow = (title, hint, btn, ic = I.star, hue = "gold") => `<div class="card tight row between" style="gap:12px">${eart(ic, hue)}<div class="grow"><b class="small">${title}</b><div class="tiny muted">${hint}</div></div>${btn}</div>`;
  function winsCard() {
    const list = winsList();
    if (!list.length) return emptyRow("Wins beyond the scale", "Things you can do now that you couldn't before", `<button class="btn small" id="addwin">${I.plus} Log a win</button>`);
    return `<div class="card"><div class="row between"><h3 style="margin:0">Wins beyond the scale</h3><button class="btn small" id="addwin">${I.plus} Log a win</button></div>
      ${list.length ? `<p class="small muted" style="margin:8px 0">${list.length} win${list.length > 1 ? "s" : ""} so far. These are the moments that tell you it's working.</p><ul class="list">${list.slice(0, 8).map(w => `<li class="row between"><div><b class="small">${esc(w.text || WIN_TEXT[w.key] || "")}</b><div class="tiny muted">${fmtDate(w.date)}</div></div><button class="btn small ghost" data-delwin="${w.id}" aria-label="Delete win">Delete</button></li>`).join("")}</ul>`
        : `<p class="small muted" style="margin:8px 0 0">Tying your shoes without sitting down. Fitting in a booth. Walking to the mailbox without stopping. Log these when they happen. On slow scale weeks, they'll remind you how far you've come.</p>`}</div>`;
  }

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

  function healthCard() {
    const list = healthList(), firstOf = k => list.find(m => m[k]), lastOf = k => [...list].reverse().find(m => m[k]);
    if (!list.length) return `<div class="card tight"><div class="row between" style="gap:10px"><div class="grow"><b class="small">Doctor numbers</b><div class="tiny muted">Blood pressure, A1C, and resting pulse. Only you can see these.</div></div><button class="btn small" id="addh">${I.plus} Add</button></div>
      ${K.S.sessions.length || K.S.weights.length ? `<a class="linkbtn small" href="#/docreport" style="margin-top:6px">${I.log} Report for my doctor</a>` : ""}</div>`;
    const rows = HEALTH.filter(([k]) => lastOf(k)).map(([k, l, show]) => { const a = firstOf(k), b = lastOf(k); return `<div class="mrow"><span>${l}</span><b>${show(b)}</b><span class="muted tiny">${a !== b ? "was " + show(a) : fmtDate(b.date)}</span></div>`; });
    return `<div class="card"><div class="row between"><h3 style="margin:0">Doctor numbers</h3><button class="btn small" id="addh">${I.plus} Add</button></div>
      ${rows.length ? `<div class="mgrid">${rows.join("")}</div><p class="tiny muted" style="margin:8px 0 0">Only you can see these. Your doctor is the one to tell you what they mean for you.</p>`
        : `<p class="small muted" style="margin:8px 0 0">Blood pressure, A1C, and resting heart rate often get better before the scale shows much. Add your numbers after a checkup and watch them change. Only you can see these.</p>`}
      ${K.S.sessions.length || K.S.weights.length || list.length ? `<a class="btn block" href="#/docreport" style="margin-top:12px">${I.log} Report for my doctor</a>` : ""}</div>`;
  }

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
      try { const blob = await shrink(f); await photoTx("readwrite", st => st.put(Object.assign({ id: uid(), date: todayISO(), blob }, K.S.owner ? { owner: K.S.owner } : {}))); toast("Saved on this device."); drawPhotos(); }
      catch (err) { toast(err.message || "Couldn't save that photo. Your phone may be low on space."); }
    };
    $$("[data-ph]", box).forEach(b => b.onclick = () => { const p = list.find(x => x.id === b.dataset.ph);
      modal(`<img class="photoview" src="${purl(p.blob)}" alt="Progress photo"><label class="field"><span>Date taken</span><input type="date" id="phd" value="${p.date}" max="${todayISO()}"></label><div class="row"><button class="btn primary grow" id="phs">Save date</button><button class="btn danger" id="phx">Delete</button></div>`, (bg, close) => {
        $("#phs", bg).onclick = async () => { p.date = $("#phd", bg).value || p.date; await photoTx("readwrite", st => st.put(p)); close(); drawPhotos(); };
        $("#phx", bg).onclick = async () => { if (!confirm("Delete this photo? It can't be undone.")) return; await photoTx("readwrite", st => st.delete(p.id)); close(); drawPhotos(); };
      }); });
  }
});
