/* Builds a personal plan from the profile. Pure functions, no DOM.
   profile.tune = { routine: "AB" | "ABC", boost: -1..2, mix: 0.., avoid: [exercise ids], swap: { planned id: chosen id },
     noFit: { exercise id: the piece of theirs that doesn't work for it }, noGear: [pieces to leave out everywhere], once: { planned id: chosen id, next time only } } */
const Planner = (() => {
  // Easiest and most joint friendly first. Within a level, later entries win.
  const LADDERS = {
    squat: ["seated_knee_ext", "mini_squat", "sit_to_stand", "box_squat", "bw_squat", "lm_squat", "leg_press", "goblet_squat", "back_squat", "front_squat"],
    squatAlt: ["seated_knee_ext", "wall_squat", "mini_squat", "sit_to_stand", "leg_extension", "leg_press", "step_up", "split_squat", "goblet_squat", "reverse_lunge", "walking_lunge", "bulgarian_split_squat"],
    hinge: ["seated_leg_raise", "hip_hinge", "glute_bridge", "leg_curl", "hip_thrust", "kb_deadlift", "db_rdl", "bb_rdl", "sl_rdl", "kb_swing", "bb_deadlift"],
    push: ["seated_band_press", "wall_pushup", "band_chest_press", "incline_pushup", "knee_pushup", "chest_press_machine", "db_floor_press", "db_bench", "pushup", "bb_bench"],
    pushAlt: ["seated_band_press", "wall_pushup", "band_chest_press", "incline_pushup", "db_floor_press", "chest_press_machine", "lm_press", "assisted_dip", "db_bench", "db_shoulder_press", "dip", "standing_db_press", "incline_db_press", "bb_ohp"],
    pull: ["seated_band_row", "band_row", "lat_pulldown", "inverted_row", "cable_row", "db_row", "lm_row", "db_bent_row", "bb_row"],
    pullAlt: ["seated_band_row", "band_row", "cable_row", "inverted_row", "lat_pulldown", "db_row", "lm_row", "db_bent_row", "bb_row"],
    core: ["seated_march", "seated_twist", "standing_march", "incline_plank", "bird_dog", "dead_bug", "plank", "side_plank", "hanging_knee_raise"],
    coreAlt: ["seated_twist", "seated_hip_abd", "standing_march", "standing_hip_abd", "incline_plank", "clamshell", "dead_bug", "bird_dog", "pallof", "side_plank_knees"],
    extra: ["seated_calf_raise", "calf_raise", "farmer_carry", "band_pull_apart", "db_curl", "hammer_curl", "ez_curl", "preacher_curl", "pushdown", "oh_tri_ext", "face_pull", "lateral_raise", "bench_dip", "skull_crusher"],
    cardio: ["chair_cardio", "walking", "bike", "elliptical", "incline_walk", "rower", "battle_waves", "stair_climber", "bike_intervals", "jump_rope"],
    pullup: ["dead_hang", "scap_pull", "negative_pullup", "full_pullup"]
  };
  const ORDER = {
    A: ["squat", "push", "pull", "core", "extra", "hinge"],
    B: ["hinge", "pushAlt", "pullAlt", "coreAlt", "squatAlt", "extra"],
    C: ["squatAlt", "push", "pullAlt", "core", "hinge", "extra"]
  };
  const GROUPS = { squat: ["squat", "lunge"], lunge: ["squat", "lunge"], hinge: ["hinge"], push: ["push", "shoulders"], shoulders: ["push", "shoulders"], pull: ["pull"],
    core: ["core"], carry: ["carry", "calves", "arms"], calves: ["carry", "calves", "arms"], arms: ["arms", "shoulders"], cardio: ["cardio"], pullup: ["pullup", "pull"], mobility: ["mobility"], skill: ["skill"] };

  // What each move really works. The first list is the main job, the second gets some of the work too.
  // Patterns alone aren't enough: a curl and a pushdown are both arms, and a clamshell sits with the core moves.
  const SIDES = [["obliques"], ["brace"]], HIPS = [["side hips"], []], REAR = [["rear shoulders"], ["back"]], TRI = [["triceps"], []], GLUTE = [["glutes"], ["hamstrings"]];
  const WORKS_BY = { squat: [["quads"], ["glutes"]], lunge: [["quads"], ["glutes"]], hinge: [["hamstrings", "glutes"], []], push: [["chest"], ["triceps", "shoulders"]], shoulders: [["shoulders"], ["triceps"]],
    pull: [["back"], ["biceps", "rear shoulders"]], pullup: [["back"], ["biceps", "grip"]], arms: [["biceps"], []], core: [["brace"], []] };
  const WORKS = { pallof: SIDES, seated_twist: SIDES, side_plank: SIDES, side_plank_knees: SIDES, wood_chop: SIDES, lm_rotation: SIDES, suitcase_carry: [["obliques"], ["brace", "grip"]],
    bird_dog: [["brace"], ["obliques"]], dead_bug: [["brace"], ["obliques"]], hanging_knee_raise: [["brace", "hip flexors"], []],
    standing_march: [["hip flexors"], ["brace"]], seated_march: [["hip flexors"], ["brace"]], seated_leg_raise: [["hip flexors"], ["quads"]],
    clamshell: HIPS, seated_hip_abd: HIPS, standing_hip_abd: HIPS, leg_curl: [["hamstrings"], []], glute_bridge: GLUTE, hip_thrust: GLUTE, bb_hip_thrust: GLUTE,
    close_grip_bench: [["triceps", "chest"], []], dip: [["triceps", "chest"], []], assisted_dip: [["triceps", "chest"], []], db_fly: [["chest"], []],
    rear_delt_fly: REAR, face_pull: REAR, band_pull_apart: REAR, lateral_raise: [["shoulders"], []], kb_halo: [["shoulders"], ["obliques"]], lm_press: [["shoulders"], ["chest", "triceps"]],
    pushdown: TRI, oh_tri_ext: TRI, tri_kickback: TRI, skull_crusher: TRI, bench_dip: [["triceps"], ["chest"]], hammer_curl: [["biceps"], ["grip"]],
    farmer_carry: [["grip"], ["traps"]], shrug: [["traps"], ["grip"]], dead_hang: [["grip"], ["back"]] };
  const works = e => WORKS[e.id] || WORKS_BY[e.pattern] || [[e.pattern], []];
  // How close two moves are: 0 for the same main muscles, 1 for some of the same, 2 for a different job.
  function likeness(a, b) {
    const [m, s] = works(EX[a]), [n, t] = works(EX[b]), hit = (x, y) => x.some(k => y.includes(k));
    return hit(m, n) ? 0 : hit(m, t) || hit(s, n) ? 1 : 2;
  }

  const tune = p => Object.assign({ routine: "AB", boost: 0, mix: 0, avoid: [], swap: {}, noFit: {}, noGear: [], once: {}, program: "", extras: false }, p.tune || {});
  const program = p => { const pr = PROGRAMS[tune(p).program]; return pr && !(pr.hideIf && pr.hideIf(p)) ? pr : null; };
  // Programs this person can pick. Walk With Me is left out for people who work out seated.
  const programsFor = p => Object.entries(PROGRAMS).filter(([, v]) => !(v.hideIf && v.hideIf(p)));
  const labels = p => program(p) ? program(p).labels : tune(p).routine === "ABC" ? ["A", "B", "C"] : ["A", "B"];

  // Set programs people can follow exactly instead of the plan built from their answers.
  const it = (id, sets, amount, start, rest = "60 seconds") => ({ id, sets, ...(/second/.test(amount) ? { time: amount } : { reps: amount }), start, rest });
  const ROPE = "4 rounds of 15 seconds on, 45 seconds off. Add 5 seconds on each week you feel good.";
  const PULL_REST = "as long as you need. Stop each set with a rep or two to spare";
  const PROGRAMS = {
    fullbody_pullup: {
      name: "Full Body and First Pull Up",
      blurb: "Two full body workouts, A and B, that you alternate three days a week. Each one finishes with pull up practice and a short battle rope round.",
      labels: ["A", "B"], minutes: 30, warmupMinutes: 4, fixed: true,
      hideIf: p => (p.limits || []).includes("seated") || !(p.equipment || []).includes("pullupbar"),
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
    },
    // 30 days, all from a chair. Works for wheelchair users. Anyone who can stand safely adds sit to stands in week 3.
    chair_start: {
      name: "Chair Start", short: "Chair Start", weeks: 4, seated: true,
      blurb: "30 days, all from a chair, three days a week. It works in a wheelchair too. Each week adds a little, and if you can stand safely, sit to stands join in at week 3.",
      note: "Week 1 is 2 easy sets. Week 2 adds a few reps, week 3 goes to 3 sets, and week 4 adds a little more chair cardio. A resistance band set opens up the push and pull moves. They cost about $10 to $15.",
      labels: ["A", "B"], minutes: 20, warmupMinutes: 4,
      days: (p, week) => {
        const sets = week <= 2 ? 2 : 3, rest = week <= 1 ? "60 to 90 seconds" : "60 seconds";
        const first = week <= 1 ? "Go easy. Week one is about learning the move." : undefined;
        const c = (ids, amount) => { const id = choose(p, ids); return id ? { id, sets, ...(amount ? (/second/.test(amount) ? { time: amount } : { reps: amount }) : (EX[id].dose.time ? { time: EX[id].dose.time } : { reps: EX[id].dose.reps })), rest, ...(first ? { start: first } : {}) } : null; };
        const more = week >= 2;
        const stand = week >= 3 && !(p.limits || []).includes("seated") ? c(["sit_to_stand"], "5 to 8. Use your hands on the chair if you need to.") : null;
        return {
          A: [stand, c(["seated_knee_ext"], more ? "12 each leg" : "8 each leg"), c(["seated_band_press", "db_shoulder_press"]), c(["seated_band_row", "band_row"]), c(["seated_twist"], more ? "10 each side" : "6 each side"), c(["seated_calf_raise"], more ? "20" : "12")],
          B: [c(["seated_leg_raise"], more ? "10 each leg" : "6 each leg"), c(["db_shoulder_press", "seated_band_press"]), c(["band_pull_apart", "seated_band_row"]), c(["seated_march"], more ? "45 seconds" : "30 seconds"), c(["seated_hip_abd", "seated_calf_raise"])]
        };
      },
      cardio: (p, label, week) => { const m = [5, 6, 8, 10][Math.min(3, week - 1)]; return { id: "chair_cardio", minutes: m, note: `${m} minutes of chair cardio at a pace where you can still talk.` }; }
    },
    // 8 weeks of the moves that playing with grandkids takes. Each exercise says what it's for.
    grandkid_ready: {
      name: "Grandkid Ready", short: "Grandkid Ready", weeks: 8, hideIf: p => (p.limits || []).includes("seated"),
      blurb: "Eight weeks of the moves it takes to keep up with the grandkids: getting down on the floor and back up, picking up a little one safely, carrying, bending, and keeping pace at the park. Three days a week.",
      note: "Every exercise tells you what it helps with. Weeks 1 and 2 are 2 sets. From week 3 on it's 3 sets, and the reps grow a little every couple of weeks. The walk ends each day with a few quick bursts, like chasing someone small.",
      labels: ["A", "B"], minutes: 30, warmupMinutes: 4,
      days: (p, week) => {
        const sets = week <= 2 ? 2 : 3, rest = week <= 2 ? "60 to 90 seconds" : "60 seconds", step = week <= 2 ? 0 : week <= 5 ? 1 : 2;
        const c = (ids, amount, play) => {
          const id = choose(p, ids); if (!id) return null;
          const d = amount ? (Array.isArray(amount) ? amount[step] : amount) : null;
          return { id, sets, rest, play, ...(d ? (/second/.test(d) ? { time: d } : { reps: d }) : (EX[id].dose.time ? { time: EX[id].dose.time } : { reps: EX[id].dose.reps })) };
        };
        return {
          A: [
            c(["floor_transfer"], ["2 slow practice runs", "3 practice runs", "4 practice runs"], "Getting down on the floor to play, and back up again."),
            c(["goblet_squat", "bw_squat", "sit_to_stand"], ["8", "10", "12"], "Squatting down to pick up a little one, the safe way."),
            c(["farmer_carry"], ["20 seconds walking", "30 seconds walking", "40 seconds walking"], "Carrying a toddler, a car seat, or the diaper bag."),
            c(["standing_march"], ["20 seconds", "30 seconds", "45 seconds"], "Steady balance on grass, sand, and playground mulch.")
          ],
          B: [
            c(["hip_hinge", "kb_deadlift"], ["8", "10", "12"], "Bending to tie shoes and buckle car seats without hurting your back."),
            c(["split_squat", "reverse_lunge", "sit_to_stand"], ["5 each leg", "6 each leg", "8 each leg"], "Kneeling down for a hug and getting back up."),
            c(["incline_pushup", "wall_pushup"], ["8", "10", "12"], "Pushing swings and strollers."),
            c(["db_row", "band_row", "db_bent_row"], ["8 each arm", "10 each arm", "12 each arm"], "Pulling a wagon and lifting a little one up for a hug."),
            c(["glute_bridge"], ["10", "12", "15"], "Strong hips for lifting and carrying.")
          ]
        };
      },
      cardio: (p, label, week) => { const m = [8, 10, 12, 14, 16, 18, 20, 20][Math.min(7, week - 1)], b = week <= 2 ? 3 : week <= 5 ? 4 : 5;
        return { id: "walking", minutes: m, note: `Park pace for ${m} minutes. Walk easy, and ${b} times along the way pick it up for 20 to 30 seconds, like you're chasing someone small, then ease back.` }; }
    },
    // 8 weeks from 5 minutes of walking to 30, with two quick strength moves to keep the legs and arms strong.
    walk_with_me: {
      name: "Walk With Me", short: "Walk With Me", weeks: 8, hideIf: p => (p.limits || []).includes("seated"),
      blurb: "Eight weeks from a 5 minute walk to a 30 minute walk, three days a week. Each day also has two quick strength moves. Walk anywhere: outside, a store, a hallway, or a treadmill.",
      note: "The walk grows each week: 5, 8, 10, 13, 16, 20, 25, then 30 minutes. If a week felt hard, use Started on to repeat it. You can break any walk into two shorter ones.",
      labels: ["A", "B"], minutes: 30, warmupMinutes: 3,
      days: (p, week) => {
        const sets = week <= 3 ? 2 : 3, rest = "60 seconds";
        const c = (ids, reps) => { const id = choose(p, ids); return id ? { id, sets, reps, rest } : null; };
        return {
          A: [c(["sit_to_stand"], week <= 3 ? "6 to 8" : "10"), c(["wall_pushup"], week <= 3 ? "8" : "12")],
          B: [c(["calf_raise"], week <= 3 ? "10" : "15"), c(["standing_hip_abd", "seated_hip_abd"], week <= 3 ? "6 each leg" : "10 each leg")]
        };
      },
      cardio: (p, label, week) => { const m = [5, 8, 10, 13, 16, 20, 25, 30][Math.min(7, week - 1)]; return { id: "walking", minutes: m, note: `Walk ${m} minutes at a pace where you could still hold a conversation. Two shorter walks count too.` }; }
    },
    // Built only from the equipment they own. Three different workouts that spread across all their gear,
    // a cardio finisher that rotates through their machines, and fresh exercises every 4 weeks or on demand.
    my_gear: {
      name: "My Gear", short: "My Gear", hideIf: p => (p.limits || []).includes("seated") || gearOwned(p).length < 3,
      blurb: "Three different workouts, A, B, and C, built only from the equipment you own. Each one leans on gear the others don't, and a cardio finisher rotates through your machines. Every 4 weeks the exercises rotate on their own.",
      note: "Weeks 1 and 2 are 2 sets while you learn the new moves, then 3 sets. Start every new exercise light. Tap Shake it up any time for a completely new set of exercises.",
      labels: ["A", "B", "C"], minutes: 40, warmupMinutes: 5,
      days: (p, week) => gearWeek(p, week).days,
      cardio: (p, label, week) => gearWeek(p, week).cardio[label] || null
    }
  };
  // Equipment this person owns that real exercises use. The chair and a step don't count as gear here.
  function gearOwned(p) { return (p.equipment || []).filter(k => k !== "chair" && k !== "step" && EXERCISES.some(e => e.eq.some(o => o.includes(k)))); }
  // Can they do this one without that piece of equipment?
  const without = (p, e, k) => available(Object.assign({}, p, { equipment: (p.equipment || []).filter(x => x !== k) }), e);
  // The gear an exercise would use for this person: the first equipment option they fully own.
  function gearOf(p0, e) { const p = asOwned(p0, e), o = e.eq.find(opt => opt.length && has(p, opt) && opt.some(k => k !== "chair")); return o ? o.filter(k => k !== "chair") : []; }
  const GEAR_DAYS = {
    A: ["squat", "push", "pull", "hinge", "arms", "core", "carry"],
    B: ["hinge", "shoulders", "pull", "lunge", "arms", "core", "push"],
    C: ["squat", "push", "pull", "lunge", "shoulders", "arms", "core"]
  };
  const gearName = k => { const e = (typeof EQUIPMENT !== "undefined" ? EQUIPMENT : []).find(x => x.id === k); return e ? e.label.replace(/ \(.*\)$/, "").replace(/ and squat rack with safety arms$/, "").replace(/^Gym machines$/, "machines").replace(/^Pull up assistance bands that strap.*$/, "rack assistance bands").toLowerCase() : k; };
  // Newer moves that show up as swaps and in the library, so adding them doesn't reshuffle anybody's plan.
  const SWAP_ONLY = ["wood_chop", "suitcase_carry", "lm_rotation"];
  function gearWeek(p0, week) {
    const t = tune(p0), off = t.gearOff || [], p = Object.assign({}, p0, { equipment: (p0.equipment || []).filter(k => !off.includes(k)) }), block = Math.floor((week - 1) / 4) + (t.gearShake || 0), phase = phaseFor(week);
    const soft = gentleStart(p, week), cap = Math.min(4, Math.max(cautious(p) ? 1 : 2, maxLevel(p, phase))), sets = week <= 2 ? 2 : 3, rest = week <= 2 ? "60 to 90 seconds" : "60 seconds";
    const m = Number(p.minutes) || 30, count = m <= 20 ? 4 : m <= 30 ? 5 : m <= 45 ? 6 : 7;
    const usedEx = [], usedGear = new Set(), days = {}, cardio = {};
    // Optional: a different set of gear for each workout. With it off, every workout draws from everything they've checked.
    const dayP = {}; ["A", "B", "C"].forEach(l => { const only = t.gearByDay && t.gearDays && t.gearDays[l];
      const list = only ? p.equipment.filter(k => k === "chair" || k === "step" || only.includes(k)) : null;
      dayP[l] = list && list.some(k => k !== "chair" && k !== "step") ? Object.assign({}, p, { equipment: list }) : p; });
    const ok = (e, p) => !SWAP_ONLY.includes(e.id) && can(p, e, usedEx) && e.lvl <= cap && !usedEx.includes(e.id) && !(e.intervals && cautious(p)) && !(soft && HARDER.includes(e.id));
    const rot = (arr, n) => arr.length ? arr.slice(n % arr.length).concat(arr.slice(0, n % arr.length)) : arr;
    ["A", "B", "C"].forEach((label, li) => {
      const items = [], p = dayP[label];
      GEAR_DAYS[label].forEach((pat, si) => {
        if (items.length >= count) return;
        // Rack bands make chin ups doable from day one, so they take the pulling spot on C without making it longer.
        const chin = EX.rack_chinup;
        if (label === "C" && pat === "pull" && ok(chin, p)) {
          const c = EX[t.swap.rack_chinup], use = c && available(p0, c) && !usedEx.includes(c.id) ? c : chin;
          usedEx.push(use.id); gearOf(p, use).forEach(k => usedGear.add(k));
          items.push({ id: use.id, sets, ...(use.dose.time ? { time: use.dose.time } : { reps: use.dose.reps }), rest: use === chin ? "90 seconds" : rest, ...(use === chin ? { gear: gearOf(p, chin).map(gearName).join(" and ") } : {}) });
          return;
        }
        const all = EXERCISES.filter(e => e.pattern === pat && ok(e, p)).sort((a, b) => a.id < b.id ? -1 : 1);
        const geared = all.filter(e => usesGear(p, e));
        const pool = rot(geared.length ? geared : all, block + li * 3 + si);
        if (!pool.length) return;
        const fresh = e => gearOf(p, e).some(k => !usedGear.has(k)) ? 1 : 0;
        const best = Math.max(...pool.map(fresh)), ex = pool.find(e => fresh(e) === best);
        const g = gearOf(p, ex); g.forEach(k => usedGear.add(k)); usedEx.push(ex.id);
        const c = EX[t.swap[ex.id]], use = c && available(p0, c) && !usedEx.includes(c.id) ? c : ex;
        items.push({ id: use.id, sets, ...(use.dose.time ? { time: use.dose.time } : { reps: use.dose.reps }), rest, ...(g.length && use === ex ? { gear: g.map(gearName).join(" and ") } : {}) });
      });
      // A short list of gear can leave gaps. Fill them with other moves for the same pieces.
      if (t.gearByDay && items.length < Math.min(count, 5)) {
        rot(EXERCISES.filter(e => !["cardio", "mobility", "skill", "pullup"].includes(e.pattern) && ok(e, p) && usesGear(p, e)).sort((a, b) => a.id < b.id ? -1 : 1), block + li).slice(0, Math.min(count, 5) - items.length).forEach(ex => {
          const g = gearOf(p, ex); g.forEach(k => usedGear.add(k)); usedEx.push(ex.id);
          items.push({ id: ex.id, sets, ...(ex.dose.time ? { time: ex.dose.time } : { reps: ex.dose.reps }), rest, gear: g.map(gearName).join(" and ") });
        });
      }
      // Pull up bar owners get hang and pull up practice on B.
      if (label === "B" && !soft && (p.equipment || []).includes("pullupbar")) {
        const ids = can(p, EX.rack_pullup) ? ["rack_pullup"] : week <= 3 ? ["dead_hang"] : week <= 8 ? ["negative_pullup", "scap_pull", "dead_hang"] : ["band_pullup", "negative_pullup", "scap_pull", "dead_hang"];
        const id = ids.find(x => EX[x] && can(p, EX[x]) && EX[x].lvl <= Math.max(cap, 3));
        if (id) { usedGear.add("pullupbar"); gearOf(p, EX[id]).forEach(k => usedGear.add(k)); items.push({ id, sets: 3, ...(EX[id].dose.time ? { time: EX[id].dose.time } : { reps: EX[id].dose.reps }), rest: id === "rack_pullup" ? "2 to 3 minutes" : "as long as you need. Stop each set with a rep or two to spare", pull: true, gear: gearOf(p, EX[id]).map(gearName).join(" and ") }); }
      }
      days[label] = items;
    });
    const machinesFor = p => EXERCISES.filter(e => e.pattern === "cardio" && usesGear(p, e) && can(p, e) && e.lvl <= cap && !(e.intervals && cautious(p)) && !(soft && /rope|wave|slam/.test(e.id))).sort((a, b) => a.id < b.id ? -1 : 1);
    ["A", "B", "C"].forEach((label, li) => {
      const p = dayP[label], machines = machinesFor(p), ex = machines.length ? machines[(li + block * 3) % machines.length] : EX.walking;
      if (!ex) return; gearOf(p, ex).forEach(k => usedGear.add(k));
      const mins = m <= 20 ? 6 : 10;
      cardio[label] = { id: ex.id, minutes: mins, gear: gearOf(p, ex).map(gearName).join(" and ") || undefined,
        note: ex.dose.time && /rope|wave|slam/.test(ex.id) ? ex.dose.time : ex.intervals ? `${mins} minutes, in ${ex.intervals}` : `${mins} minutes at a pace where you can still talk.` };
    });
    return { days, cardio, used: [...usedGear], owned: gearOwned(p0), off, block };
  }
  // First exercise in the list this person has the gear for and hasn't asked to avoid.
  function choose(p, ids) {
    const t = tune(p);
    return ids.find(id => EX[id] && !t.avoid.includes(id) && !(p.limits || []).some(l => EX[id].stress.includes(l)) && !(EX[id].floor && id !== "floor_transfer" && (p.limits || []).includes("floor")) && EX[id].eq.some(opt => has(p, opt))) || null;
  }

  function programDay(p, label, week) {
    const pr = program(p), t = tune(p), ex = pr.extras && t.extras && week >= 5 ? pr.extras : null;
    const days = typeof pr.days === "function" ? pr.days(p, week) : pr.days;
    let items = (days[label] || days[pr.labels[0]]).filter(Boolean).map(x => Object.assign({}, ex && ex.replace[x.id] ? ex.replace[x.id] : x));
    if (ex) items = items.concat((ex[label] || []).map(x => Object.assign({}, x)));
    items.forEach(x => { const c = EX[t.swap[x.id]]; if (c) { x.id = c.id; delete x.start; delete x.time; delete x.reps; Object.assign(x, c.dose.time ? { time: c.dose.time } : { reps: c.dose.reps }); } });
    // Bands that strap across the rack replace the loop band version wherever a program calls for one.
    if (pr.pullup) items = items.concat(pr.pullup(week).map(x => x.id === "band_pullup" && available(p, EX.rack_pullup) ? { id: "rack_pullup", sets: x.sets, reps: EX.rack_pullup.dose.reps, rest: x.rest, pull: true } : Object.assign({ pull: true }, x)));
    let cardio = pr.rope ? pr.rope(label, week) : pr.cardio ? pr.cardio(p, label, week) : null;
    // A program with a set list still has to respect what this person told us. Anything that doesn't fit gets the closest move that does.
    if (pr.fixed) {
      if (gentleStart(p, week)) { items = items.filter(x => !x.pull); if (cardio) cardio = null; }
      const taken = () => items.filter(Boolean).map(x => x.id), top = maxLevel(p, phaseFor(week));
      items = items.map((x, i) => {
        if (can(p, EX[x.id])) return x;
        if (x.pull) return null;
        const near = e => likeness(x.id, e.id) * 20 + (e.pattern === EX[x.id].pattern ? 0 : 10) + Math.abs(e.lvl - EX[x.id].lvl);
        const e = alternatives(p, x.id).filter(e => kin(x.id, e) && e.id !== "hanging_knee_raise" && e.lvl <= Math.max(1, top) && !taken().includes(e.id) && !e.intervals).sort((a, b) => near(a) - near(b))[0];
        items[i] = e ? { id: e.id, sets: x.sets, ...(e.dose.time ? { time: e.dose.time } : { reps: e.dose.reps }), rest: x.rest } : null;
        return items[i];
      }).filter(Boolean);
      if (!cardio || !available(p, EX[cardio.id])) cardio = available(p, EX.walking) ? { id: "walking", minutes: 5, note: "5 minutes at a pace where you can still talk." } : null;
    }
    return { label, warmupMinutes: pr.warmupMinutes, items, pullup: null, cardio, program: pr.name, seated: !!pr.seated };
  }

  function bmi(p) {
    const h = Number(p.heightIn), w = Number(p.weightLb);
    if (!h || !w) return null;
    return Math.round((703 * w / (h * h)) * 10) / 10;
  }

  function has(p, opt) { const out = tune(p).noGear; return opt.every(k => k === "chair" ? true : (p.equipment || []).includes(k) && !out.includes(k)); }

  // ---------- Equipment that doesn't work for an exercise ----------
  // The same person before they told us what doesn't fit.
  const unmarked = p => Object.assign({}, p, { tune: Object.assign({}, tune(p), { noFit: {}, noGear: [] }) });
  const asOwned = (p, e) => tune(p).noFit[e.id] ? unmarked(p) : p;
  // An exercise their equipment doesn't fit still holds its place in the plan when they picked something to do instead.
  function holds(p, e, used = []) {
    const t = tune(p), c = t.noFit[e.id] && EX[t.swap[e.id]];
    return !!c && available(p, c) && !used.includes(c.id) && available(unmarked(p), e);
  }
  const can = (p, e, used) => available(p, e) || holds(p, e, used);
  const blocked = (p, id) => !!tune(p).noFit[id] || (!EX[id].eq.some(o => has(p, o)) && EX[id].eq.some(o => has(unmarked(p), o)));
  // Last pass over a finished workout: their swaps reach the pull up and cardio spots too, and anything their
  // equipment doesn't fit gets the closest match.
  function settle(p, w, week) {
    const t = tune(p), all = () => [...w.items, w.pullup, w.cardio].filter(Boolean).map(x => x.id);
    const put = (x, e) => { const o = Object.assign({}, x, { id: e.id }); delete o.gear; delete o.start; delete o.why;
      if (x === w.cardio) o.note = e.dose.time && /rope|wave|slam/.test(e.id) ? e.dose.time : e.intervals ? `${x.minutes} minutes, in ${e.intervals}` : `${x.minutes} minutes at a pace where you can still talk.`;
      else { delete o.time; delete o.reps; Object.assign(o, e.dose.time ? { time: e.dose.time } : { reps: e.dose.reps }); }
      return o; };
    const fix = (x, spot) => {
      if (!x || !EX[x.id]) return x;
      const c = EX[t.swap[x.id]];
      if (spot && c && available(p, c) && !all().includes(c.id)) return put(x, c);
      if (!blocked(p, x.id)) return x;
      const top = Math.max(EX[x.id].lvl, maxLevel(p, phaseFor(week))), opts = alternatives(p, x.id).filter(e => kin(x.id, e) && e.id !== "hanging_knee_raise" && e.lvl <= top && !all().includes(e.id) && !(e.intervals && cautious(p)));
      const near = e => likeness(x.id, e.id) * 20 + (e.pattern === EX[x.id].pattern ? 0 : 10) + Math.abs(e.lvl - EX[x.id].lvl);
      const e = opts.sort((a, b) => near(a) - near(b))[0];
      return e ? put(x, e) : null;
    };
    w.items.slice().forEach(x => { const y = fix(x, !!x.pull), i = w.items.indexOf(x); if (y) w.items[i] = y; else w.items.splice(i, 1); });
    w.pullup = fix(w.pullup, true); w.cardio = fix(w.cardio, true);
    return w;
  }

  function available(p, ex) {
    if (!ex) return false;
    const lim = p.limits || [];
    if (!ex.eq.some(opt => has(p, opt))) return false;
    if (ex.floor && (lim.includes("floor") || lim.includes("seated"))) return false;
    if (lim.includes("seated") && !ex.seat) return false;
    if (ex.seatOnly && !lim.includes("seated") && !lim.includes("balance")) return false;
    if (lim.some(l => ex.stress.includes(l))) return false;
    if (tune(p).avoid.includes(ex.id)) return false;
    if (ex.impact && (bmi(p) || 0) >= 40) return false;
    return true;
  }

  // Health flags that keep someone on the gentle start no matter how hard they want to push.
  function cautious(p) { return (bmi(p) || 0) >= 40 || Number(p.age) >= 65 || (p.screening || []).length > 0; }
  // Newer people with a health flag get a first month with no hanging, dips, or ropes, unless they've turned the difficulty up themselves.
  function gentleStart(p, week) { return cautious(p) && phaseFor(week) === 1 && p.experience !== "regular" && tune(p).boost <= 0; }
  const HARDER = ["rack_pullup", "rack_chinup", "band_pullup", "negative_pullup", "dead_hang", "scap_pull", "assisted_dip", "dip", "bench_dip", "battle_waves", "rope_slam", "rope_double"];
  // How hard they want to push: "ease", "steady" (default) or "all". All in only counts without health flags.
  function drive(p) { return p.push === "ease" ? "ease" : p.push === "all" && !cautious(p) ? "all" : "steady"; }
  // Serious lifting: heavier main lifts for people who already know their way around a barbell or dumbbells.
  // Never with health flags, and only on Built for me plans. The named programs keep their own design.
  function lifter(p) { return !!tune(p).lifter && !cautious(p) && !program(p); }

  function startTier(p) {
    if (cautious(p)) return 1;
    const base = p.experience === "new" ? 1 : p.experience === "some" ? 1.5 : 2;
    const d = drive(p);
    return d === "all" ? base + 0.5 : d === "ease" ? Math.max(1, base - 0.5) : base;
  }

  // Which week of the plan somebody is on. With the days they've worked out, only time spent training moves it along:
  // it waits for the first workout, holds still while they're away, and starts over after 8 weeks off.
  // asOf is the day they told us which week they're on, so nothing before it counts as time away.
  function weekNumber(plan, date = new Date(), days) {
    const start = new Date(plan.startDate + "T00:00:00");
    if (!days) return Math.max(1, Math.floor((date - start) / (7 * 864e5)) + 1);
    const n = s => Math.round(Date.parse(s + "T00:00:00Z") / 864e5), t = Math.round((date - date.getTimezoneOffset() * 6e4) / 864e5 - 0.5), s0 = n(plan.startDate);
    const asOf = plan.asOf && plan.asOf >= plan.startDate && n(plan.asOf) <= t ? n(plan.asOf) : null;
    const l = [...new Set(days)].map(n).filter(d => d >= (asOf === null ? s0 : asOf) && d <= t).sort((a, b) => a - b);
    let prev = asOf !== null ? asOf : l[0], on = asOf !== null ? asOf - s0 : 0;
    if (prev === undefined) return 1;
    [...l, t].forEach(d => { const gap = d - prev; if (gap <= 0) return; on = gap >= 56 ? 0 : on + Math.min(gap, 7); prev = d; });
    return Math.max(1, Math.floor(on / 7) + 1);
  }

  function phaseFor(week) { return week <= 4 ? 1 : week <= 8 ? 2 : 3; }

  // Level 4 (advanced barbell work and the like) opens only for regulars who chose All in, after the first month.
  function maxLevel(p, phase) {
    const t = startTier(p), d = drive(p);
    const step = d === "all" ? 1 : d === "ease" ? 0.5 : t < 2 ? 0.75 : 1;
    const base = Math.floor(t + (phase - 1) * step);
    const cap = lifter(p) || (d === "all" && p.experience === "regular" && phase >= 2) ? 4 : 3;
    const lvl = Math.max(1, Math.min(cap, base + (cautious(p) ? Math.min(tune(p).boost, phase === 1 ? 1 : 2) : tune(p).boost)));
    // Lifters start where their experience says, not at the beginner level.
    return lifter(p) ? Math.min(4, Math.max(lvl, p.experience === "regular" ? 4 : p.experience === "some" ? 3 : 2)) : lvl;
  }

  // Does this exercise need real equipment the person owns? Moves that can also be done with just a chair or
  // nothing at all don't count. People who bought gear should get to use it.
  function usesGear(p0, e) { const p = asOwned(p0, e); return e.eq.every(opt => opt.length && !opt.every(k => k === "chair")) && e.eq.some(opt => has(p, opt)); }
  // Highest level allowed wins, and a move that uses their own equipment counts as one level higher than a
  // bodyweight move, so it wins a tie and beats a bodyweight move one level up. Never past the level they're allowed.
  // "mix" rotates through other good options at or near that level.
  function pick(p, ladder, lvl, avoid, salt) {
    // From a chair there aren't many ways to press, so the seated dumbbell press is open from the start.
    const sit = (p.limits || []).includes("seated"), lv = e => sit && e.id === "db_shoulder_press" ? 1 : e.lvl;
    const opts = (sit && ladder === "push" ? [...LADDERS.push, "db_shoulder_press"] : LADDERS[ladder]).map(id => EX[id]).filter(e => can(p, e, avoid) && lv(e) <= lvl && !avoid.includes(e.id));
    if (!opts.length) return null;
    const score = e => e.lvl + (usesGear(p, e) ? 1 : 0);
    const top = Math.max(...opts.map(score));
    const mix = tune(p).mix;
    if (!mix) { const best = opts.filter(e => score(e) === top); return best[best.length - 1]; }
    const pool = opts.filter(e => score(e) >= top - 1).sort((a, b) => score(b) - score(a));
    return pool[(mix + salt) % pool.length];
  }

  const MAIN = ["squat", "squatAlt", "hinge", "push", "pushAlt", "pull", "pullAlt"];
  const LOADED = ["dumbbells", "kettlebell", "barbell", "landmine", "ezbar", "machines", "legmachine", "cable"];
  const loaded = ex => ex.eq.every(opt => opt.some(k => LOADED.includes(k)));
  function dose(p, ex, phase, minutes, slot) {
    let sets = minutes <= 15 ? 2 : (tune(p).boost < 0 || (phase === 1 && startTier(p) === 1 && tune(p).boost <= 0) ? 2 : 3);
    // All in: a fourth set on the main lifts once the first month is done, when there's time for it.
    if (sets === 3 && drive(p) === "all" && phase >= 2 && minutes >= 30 && MAIN.includes(slot)) sets = 4;
    const d = ex.dose.time ? { sets, time: ex.dose.time } : { sets, reps: ex.dose.reps };
    d.rest = ex.lvl >= 4 ? "90 seconds to 2 minutes" : phase === 1 ? "60 to 90 seconds" : "60 seconds";
    // Lifters: the big weighted lifts go heavier for fewer reps, with a fourth set and a full rest.
    if (lifter(p) && MAIN.includes(slot) && !ex.dose.time && ex.lvl >= 3 && loaded(ex)) {
      d.sets = minutes >= 30 ? 4 : sets; d.reps = "6 to 8"; d.rest = "2 to 3 minutes"; d.heavy = true;
    }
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
      items.push({ id: ex.id, ...dose(p, ex, phase, minutes, slot) });
    });
    let pullup = null;
    if ((p.goals || []).includes("pullup") && minutes >= 20) {
      const pid = LADDERS.pullup[Math.max(1, Math.min(drive(p) === "all" ? 4 : 3, phase + tune(p).boost + (drive(p) === "all" ? 1 : 0))) - 1];
      // With assistance bands, the negative pull up stage trades off with band assisted pull ups: negatives on A, band work on the other days.
      const pick2 = ["scap_pull", "negative_pullup"].includes(pid) && label !== "A" && can(p, EX.rack_pullup) ? "rack_pullup" : pid === "negative_pullup" && label !== "A" && can(p, EX.band_pullup) ? "band_pullup" : pid;
      const ex = EX[pick2];
      if (can(p, ex)) pullup = { id: pick2, sets: 3, ...(ex.dose.time ? { time: ex.dose.time } : { reps: ex.dose.reps }), rest: "90 seconds" };
    }
    let cardio = null;
    if (s.cardio) {
      // Hard intervals stay out of plans when a health flag is set. They're still in the library.
      let opts = LADDERS.cardio.map(id => EX[id]).filter(e => can(p, e) && e.lvl <= lvl && !(e.intervals && cautious(p)));
      // Use their cardio machines first when they have any at this level.
      if (opts.some(e => usesGear(p, e))) opts = opts.filter(e => usesGear(p, e));
      // All in: rotate through the tougher options they have once they've moved up.
      if (drive(p) === "all" && lvl >= 3 && opts.some(e => e.lvl >= 2)) opts = opts.filter(e => e.lvl >= 2);
      const ex = opts.length ? opts[(label.charCodeAt(0) - 65 + tune(p).mix) % opts.length] : null;
      if (ex) cardio = { id: ex.id, minutes: s.cardio, note: ex.id === "battle_waves" ? ex.dose.time : ex.intervals ? `${s.cardio} minutes, in ${ex.intervals}` : `${s.cardio} minutes at a talk test pace${ex.id === "walking" && (p.equipment || []).includes("treadmill") ? ". Your treadmill works great for this" : ""}` };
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
    if (program(p)) return settle(p, programDay(p, label, week), week);
    const phase = phaseFor(week);
    const before = [];
    for (const l of labels(p)) {
      const w = buildDay(p, l, phase, plan.minutes, before);
      if (l === label) return settle(p, w, week);
      before.push(...w.items.map(i => i.id));
    }
    return settle(p, buildDay(p, "A", phase, plan.minutes), week);
  }

  const kin = (id, e) => (GROUPS[EX[id].pattern] || [EX[id].pattern]).includes(e.pattern);
  // Other exercises that fit this person: the same main muscles first, then some of the same, then the rest of that spot in
  // the workout. Easiest first within each. Moves from another part of the library only count when the main muscles match.
  // With a body part, only moves that go easy on it. Seated versions count as options there even for people who usually stand.
  function alternatives(p, id, part) {
    const near = e => likeness(id, e.id);
    const q = part ? Object.assign({}, p, { limits: [...new Set([...(p.limits || []), part])] }) : p;
    const ok = e => available(q, e) || (!!part && e.seatOnly && available(Object.assign({}, q, { limits: [...q.limits, "balance"] }), e));
    return EXERCISES.filter(e => e.id !== id && (kin(id, e) || near(e) === 0 && !(cautious(p) && HARDER.includes(e.id))) && ok(e)).sort((a, b) => near(a) - near(b) || a.lvl - b.lvl);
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

  return { gearWeek, gearOwned, gearOf, without, gearName, build, workout, PROGRAMS, program, programsFor, weekNumber, phaseFor, bmi, available, walkMinutes, alternatives, likeness, avoidsPart, labels, tune, maxLevel, WARMUP, WARMUP_SEATED, COOLDOWN, startTier, drive, cautious, lifter };
})();
