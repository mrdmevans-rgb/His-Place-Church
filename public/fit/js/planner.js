/* Builds a personal plan from the profile. Pure functions, no DOM.
   profile.tune = { routine: "AB" | "ABC", boost: -1..2, mix: 0.., avoid: [exercise ids], swap: { planned id: chosen id } } */
const Planner = (() => {
  // Easiest and most joint friendly first. Within a level, later entries win.
  const LADDERS = {
    squat: ["seated_knee_ext", "mini_squat", "sit_to_stand", "box_squat", "leg_press", "goblet_squat", "back_squat"],
    squatAlt: ["seated_knee_ext", "wall_squat", "mini_squat", "sit_to_stand", "leg_press", "step_up", "goblet_squat", "reverse_lunge"],
    hinge: ["seated_leg_raise", "hip_hinge", "glute_bridge", "kb_deadlift", "db_rdl"],
    push: ["seated_band_press", "wall_pushup", "band_chest_press", "incline_pushup", "knee_pushup", "chest_press_machine", "db_floor_press", "db_bench"],
    pushAlt: ["seated_band_press", "wall_pushup", "band_chest_press", "incline_pushup", "chest_press_machine", "db_bench", "db_shoulder_press", "incline_db_press"],
    pull: ["seated_band_row", "band_row", "lat_pulldown", "cable_row", "db_row"],
    pullAlt: ["seated_band_row", "band_row", "cable_row", "lat_pulldown", "db_row"],
    core: ["seated_march", "seated_twist", "standing_march", "incline_plank", "bird_dog", "dead_bug", "plank"],
    coreAlt: ["seated_twist", "seated_hip_abd", "standing_march", "standing_hip_abd", "incline_plank", "clamshell", "dead_bug", "bird_dog", "side_plank_knees"],
    extra: ["seated_calf_raise", "calf_raise", "farmer_carry", "band_pull_apart", "db_curl", "lateral_raise"],
    cardio: ["chair_cardio", "walking", "bike", "elliptical", "rower", "battle_waves"],
    pullup: ["dead_hang", "scap_pull", "negative_pullup"]
  };
  const ORDER = {
    A: ["squat", "push", "pull", "core", "extra", "hinge"],
    B: ["hinge", "pushAlt", "pullAlt", "coreAlt", "squatAlt", "extra"],
    C: ["squatAlt", "push", "pullAlt", "core", "hinge", "extra"]
  };
  const GROUPS = { squat: ["squat", "lunge"], lunge: ["squat", "lunge"], hinge: ["hinge"], push: ["push", "shoulders"], shoulders: ["push", "shoulders"], pull: ["pull"],
    core: ["core"], carry: ["carry", "calves", "arms"], calves: ["carry", "calves", "arms"], arms: ["arms", "shoulders"], cardio: ["cardio"], pullup: ["pullup", "pull"], mobility: ["mobility"], skill: ["skill"] };

  const tune = p => Object.assign({ routine: "AB", boost: 0, mix: 0, avoid: [], swap: {}, program: "", extras: false }, p.tune || {});
  const program = p => PROGRAMS[tune(p).program] || null;
  const labels = p => program(p) ? program(p).labels : tune(p).routine === "ABC" ? ["A", "B", "C"] : ["A", "B"];

  // Set programs people can follow exactly instead of the plan built from their answers.
  const it = (id, sets, amount, start, rest = "60 seconds") => ({ id, sets, ...(/second/.test(amount) ? { time: amount } : { reps: amount }), start, rest });
  const ROPE = "4 rounds of 15 seconds on, 45 seconds off. Add 5 seconds on each week you feel good.";
  const PULL_REST = "as long as you need. Stop each set with a rep or two to spare";
  const PROGRAMS = {
    fullbody_pullup: {
      name: "Full Body and First Pull Up",
      blurb: "Two full body workouts, A and B, that you alternate three days a week. Each one finishes with pull up practice and a short battle rope round.",
      labels: ["A", "B"], minutes: 30, warmupMinutes: 4,
      days: {
        A: [it("goblet_squat", 3, "10", "15 to 20 lb dumbbell or kettlebell"), it("db_bench", 3, "10", "15 lb each hand"), it("db_row", 3, "10 each arm", "15 to 20 lb"), it("plank", 3, "20 seconds", "Bodyweight")],
        B: [it("db_rdl", 3, "10", "15 lb each hand"), it("incline_db_press", 3, "10", "10 to 15 lb each hand"), it("lat_pulldown", 3, "10", "The lightest load that lets you do 10 smooth reps"), it("dead_bug", 3, "8 each side", "Bodyweight")]
      },
      // Extras once the basics feel solid, after week 4. The barbell squat takes the goblet squat's place.
      extras: { A: [it("reverse_lunge", 3, "8 each leg", "Bodyweight first")], B: [it("db_curl", 2, "10", "10 lb each hand"), it("lateral_raise", 2, "12", "5 lb each hand")], replace: { goblet_squat: it("back_squat", 3, "8", "Empty bar. Set the safety arms just below your lowest squat depth.") } },
      pullup: week => week <= 3
        ? [it("dead_hang", 3, "10 to 20 seconds", "Bodyweight. Move on when you can hold 20 seconds, 3 times.", PULL_REST), it("scap_pull", 3, "5", "Bodyweight. Move on when 3 sets of 5 don't feel shaky.", PULL_REST)]
        : week <= 8
        ? [it("negative_pullup", 3, "3, lowering for 3 to 5 seconds", "Step or bench to start at the top.", PULL_REST), it("band_pullup", 3, "3 to 5", "Thick band to start.", PULL_REST)]
        : [it("band_pullup", 3, "3 to 5", "Use a thinner band each week. Start the block with one unassisted attempt while you're fresh.", PULL_REST), it("negative_pullup", 3, "3, lowering for 3 to 5 seconds", "Keep these going. They build the strength you need at the top.", PULL_REST)],
      rope: (label, week) => ({ id: label === "A" ? "battle_waves" : week >= 4 ? "rope_slam" : "rope_double", minutes: 4, note: (label === "A" ? "Alternating waves. " : week >= 4 ? "Power slams. " : "Double arm waves. ") + ROPE })
    }
  };

  function programDay(p, label, week) {
    const pr = program(p), t = tune(p), ex = t.extras && week >= 5 ? pr.extras : null;
    let items = (pr.days[label] || pr.days[pr.labels[0]]).map(x => Object.assign({}, ex && ex.replace[x.id] ? ex.replace[x.id] : x));
    if (ex) items = items.concat((ex[label] || []).map(x => Object.assign({}, x)));
    items.forEach(x => { const c = EX[t.swap[x.id]]; if (c) { x.id = c.id; delete x.start; delete x.time; delete x.reps; Object.assign(x, c.dose.time ? { time: c.dose.time } : { reps: c.dose.reps }); } });
    items = items.concat(pr.pullup(week).map(x => Object.assign({ pull: true }, x)));
    return { label, warmupMinutes: pr.warmupMinutes, items, pullup: null, cardio: pr.rope(label, week), program: pr.name };
  }

  function bmi(p) {
    const h = Number(p.heightIn), w = Number(p.weightLb);
    if (!h || !w) return null;
    return Math.round((703 * w / (h * h)) * 10) / 10;
  }

  function has(p, opt) { return opt.every(k => k === "chair" ? true : (p.equipment || []).includes(k)); }

  function available(p, ex) {
    if (!ex) return false;
    const lim = p.limits || [];
    if (!ex.eq.some(opt => has(p, opt))) return false;
    if (ex.floor && (lim.includes("floor") || lim.includes("seated"))) return false;
    if (lim.includes("seated") && !ex.seat) return false;
    if (ex.seatOnly && !lim.includes("seated") && !lim.includes("balance")) return false;
    if (lim.some(l => ex.stress.includes(l))) return false;
    if (tune(p).avoid.includes(ex.id)) return false;
    return true;
  }

  function startTier(p) {
    const b = bmi(p) || 0;
    if (p.experience === "new" || b >= 40 || Number(p.age) >= 65 || (p.screening || []).length) return 1;
    if (p.experience === "some") return 1.5;
    return 2;
  }

  function weekNumber(plan, date = new Date()) {
    const start = new Date(plan.startDate + "T00:00:00");
    return Math.max(1, Math.floor((date - start) / (7 * 864e5)) + 1);
  }

  function phaseFor(week) { return week <= 4 ? 1 : week <= 8 ? 2 : 3; }

  function maxLevel(p, phase) {
    const t = startTier(p);
    const base = Math.floor(t + (phase - 1) * (t < 2 ? 0.75 : 1));
    return Math.max(1, Math.min(3, base + tune(p).boost));
  }

  // Highest level allowed wins. "mix" rotates through other good options at or near that level.
  function pick(p, ladder, lvl, avoid, salt) {
    const opts = LADDERS[ladder].map(id => EX[id]).filter(e => available(p, e) && e.lvl <= lvl && !avoid.includes(e.id));
    if (!opts.length) return null;
    const top = Math.max(...opts.map(e => e.lvl));
    const mix = tune(p).mix;
    if (!mix) { const best = opts.filter(e => e.lvl === top); return best[best.length - 1]; }
    const pool = opts.filter(e => e.lvl >= top - 1).sort((a, b) => b.lvl - a.lvl);
    return pool[(mix + salt) % pool.length];
  }

  function dose(p, ex, phase, minutes) {
    const sets = minutes <= 15 ? 2 : (tune(p).boost < 0 || (phase === 1 && startTier(p) === 1 && tune(p).boost <= 0) ? 2 : 3);
    const d = ex.dose.time ? { sets, time: ex.dose.time } : { sets, reps: ex.dose.reps };
    d.rest = phase === 1 ? "60 to 90 seconds" : "60 seconds";
    return d;
  }

  function slotsFor(minutes) {
    if (minutes <= 10) return { strength: 2, cardio: 0, warm: 2 };
    if (minutes <= 15) return { strength: 3, cardio: 0, warm: 3 };
    if (minutes <= 20) return { strength: 4, cardio: 0, warm: 4 };
    if (minutes <= 30) return { strength: 4, cardio: 5, warm: 5 };
    if (minutes <= 45) return { strength: 5, cardio: 10, warm: 5 };
    return { strength: 6, cardio: 15, warm: 5 };
  }

  function buildDay(p, label, phase, minutes, prefer = []) {
    const lvl = maxLevel(p, phase);
    const s = slotsFor(minutes);
    const used = [], items = [];
    ORDER[label].forEach((slot, i) => {
      if (items.length >= s.strength) return;
      const salt = i + label.charCodeAt(0);
      let ex = pick(p, slot, lvl, used.concat(prefer), salt) || pick(p, slot, lvl, used, salt);
      if (!ex) return;
      const chosen = EX[tune(p).swap[ex.id]];
      if (chosen && (available(p, chosen) || (chosen.seatOnly && available(Object.assign({}, p, { limits: [...(p.limits || []), "balance"] }), chosen))) && !used.includes(chosen.id)) ex = chosen;
      used.push(ex.id);
      items.push({ id: ex.id, ...dose(p, ex, phase, minutes) });
    });
    let pullup = null;
    if ((p.goals || []).includes("pullup") && minutes >= 20) {
      const pid = LADDERS.pullup[Math.max(1, Math.min(3, phase + tune(p).boost)) - 1];
      const ex = EX[pid];
      if (available(p, ex)) pullup = { id: pid, sets: 3, ...(ex.dose.time ? { time: ex.dose.time } : { reps: ex.dose.reps }), rest: "90 seconds" };
    }
    let cardio = null;
    if (s.cardio) {
      const opts = LADDERS.cardio.map(id => EX[id]).filter(e => available(p, e) && e.lvl <= lvl);
      const ex = opts.length ? opts[(label.charCodeAt(0) - 65 + tune(p).mix) % opts.length] : null;
      if (ex) cardio = { id: ex.id, minutes: s.cardio, note: ex.id === "battle_waves" ? ex.dose.time : `${s.cardio} minutes at a talk test pace` };
    }
    return { label, warmupMinutes: s.warm, items, pullup, cardio };
  }

  function walkMinutes(p, week) {
    const base = startTier(p) === 1 ? 10 : 15;
    return Math.min(45, base + (week - 1) * 3);
  }

  function build(p, startDate) {
    const days = Math.max(2, Math.min(6, Number(p.days) || 3));
    const strengthDays = Math.min(days, 3);
    return { version: 2, startDate: startDate || new Date().toISOString().slice(0, 10), strengthDays, moveDays: days - strengthDays,
      minutes: Number(p.minutes) || 30, bmi: bmi(p), tier: startTier(p) };
  }

  // Each day avoids the exercises already used on the days before it, so routines stay different.
  function workout(p, plan, label, week) {
    if (program(p)) return programDay(p, label, week);
    const phase = phaseFor(week);
    const before = [];
    for (const l of labels(p)) {
      const w = buildDay(p, l, phase, plan.minutes, before);
      if (l === label) return w;
      before.push(...w.items.map(i => i.id));
    }
    return buildDay(p, "A", phase, plan.minutes);
  }

  // Other exercises for the same muscles that fit this person, easiest first.
  // With a body part, only moves that go easy on it. Seated versions count as options there even for people who usually stand.
  function alternatives(p, id, part) {
    const ex = EX[id]; const g = GROUPS[ex.pattern] || [ex.pattern];
    const q = part ? Object.assign({}, p, { limits: [...new Set([...(p.limits || []), part])] }) : p;
    const ok = e => available(q, e) || (!!part && e.seatOnly && available(Object.assign({}, q, { limits: [...q.limits, "balance"] }), e));
    return EXERCISES.filter(e => e.id !== id && g.includes(e.pattern) && ok(e)).sort((a, b) => a.lvl - b.lvl);
  }

  // Would this exercise be allowed if we ignored one body part limit? Used to explain swaps.
  function avoidsPart(ex, part) { return !ex.stress.includes(part) && !(part === "floor" && ex.floor); }

  const WARMUP = [
    "March in place or walk around the house for 1 to 2 minutes.",
    "Arm circles, 10 forward and 10 back.",
    "5 to 10 sit to stands or bodyweight squats to a chair.",
    "10 slow hip hinges with your hands on your hips.",
    "One very light practice set of your first exercise."
  ];
  const WARMUP_SEATED = [
    "Seated march for 1 to 2 minutes.",
    "Arm circles, 10 forward and 10 back.",
    "Shoulder rolls, 10 each way.",
    "Gentle seated twists, 5 each side.",
    "One very light practice set of your first exercise."
  ];
  const COOLDOWN = ["Move slowly for 2 minutes and let your breathing settle.", "Seated hamstring stretch, 20 seconds each leg.", "A few deep breaths. You showed up today. That's the win."];

  return { build, workout, PROGRAMS, program, weekNumber, phaseFor, bmi, available, walkMinutes, alternatives, avoidsPart, labels, tune, maxLevel, WARMUP, WARMUP_SEATED, COOLDOWN, startTier };
})();
