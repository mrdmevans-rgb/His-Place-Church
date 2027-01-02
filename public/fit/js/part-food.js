/* Renewed Strength: food: the log, the week, recipes, and ideas. app.js asks for this file after the first screen is up, or right away if somebody opens one of these pages.
   K is what app.js shares. Things that change while the app runs, like K.S, are read from K each time. */
RS_PART("food", 123, K => {
  "use strict";
  const {
    app, save, esc, $, $$, todayISO, uid, I, toast, modal, isoOf, urgeHelp, roughDay, routes, go, render, header, inHolidaySeason, restingPerDay,
    dayBurn, calTxt, andList, api, isApproved, fold, HABITS, HB, MACS, MAC, DIETS, dietKey, macShown, macVal, macTxt, mealsList, dayTotals, dayAdd, P, goalIdea, SCREEN,
    foodDay, bindMeal, mealOf, LIMIT, foodSummary, calFloor, foodSettings, shareText, buzz
  } = K;

  // ---------- Simple recipes and the shopping list ----------
  // S.shop = { picks: { recipeId: servings }, have: [checked item keys], extra: [their own items] }
  const shop = () => Object.assign({ picks: {}, have: [], extra: [] }, K.S.shop || {});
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
      $$("#rsv [data-n]", bg).forEach(b => b.onclick = () => { sv = Number(b.dataset.n); const s = shop(); if (s.picks[id]) { K.S.shop = Object.assign(s, { picks: Object.assign({}, s.picks, { [id]: sv }) }); save(); } draw(); });
      $("#radd", bg).onclick = () => { const s = shop(), picks = Object.assign({}, s.picks), had = picks[id]; if (had) delete picks[id]; else picks[id] = sv; const x = Object.assign(s, { picks });
        // Something they'd already checked off may be needed again for a new recipe.
        if (!had) x.have = x.have.filter(k => !r.ing.some(i => k.startsWith(i[2] + "|"))); K.S.shop = x; save(); close(); toast(had ? "Taken off your list." : "Added to your shopping list."); render(); };
      draw();
    });
  }

  function shopModal() {
    modal(`<h2>Shopping list</h2><div id="shopb"></div>`, bg => {
      const box = $("#shopb", bg), put = o => { K.S.shop = Object.assign(shop(), o); save(); draw(); };
      const draw = () => {
        const s = shop(), items = shopItems(), names = Object.keys(s.picks).map(id => RECIPES.find(r => r.id === id)).filter(Boolean), any = items.length || s.extra.length;
        const row = (k, t, own) => `<li class="row between" style="gap:8px"><label class="check grow" style="margin:0"><input type="checkbox" data-hv="${esc(k)}" ${s.have.includes(k) ? "checked" : ""}><span class="shopt">${esc(t)}</span></label>${own ? `<button class="iconbtn" data-xd="${esc(k)}" aria-label="Remove ${esc(t)}">${I.close}</button>` : ""}</li>`;
        box.innerHTML = `${names.length ? `<p class="small muted">For ${esc(andList(names.map(r => r.name)))}.</p>` : any ? "" : `<p class="small muted">Nothing here yet. Open a recipe and add it, or type in your own items.</p>`}
          ${AISLES.map(([a, l]) => { const x = items.filter(i => i.a === a); return x.length ? `<p class="lbl">${l}</p><ul class="list">${x.map(i => row(i.k, i.t)).join("")}</ul>` : ""; }).join("")}
          ${s.extra.length ? `<p class="lbl">My items</p><ul class="list">${s.extra.map(e => row("x" + e.id, e.t, true)).join("")}</ul>` : ""}
          <form class="row" id="xf" style="gap:8px;margin-top:12px"><input type="text" id="xt" maxlength="60" placeholder="Add something else" aria-label="Add something else" class="grow"><button class="btn">Add</button></form>
          ${any ? `<div class="row" style="gap:8px;margin-top:12px"><button class="btn grow" id="shsend">${I.share} Send it</button><button class="btn ghost grow" id="shclr">Clear list</button></div>` : ""}`;
        $$("[data-hv]", box).forEach(c => c.onchange = () => { const h = shop().have, k = c.dataset.hv; K.S.shop = Object.assign(shop(), { have: c.checked ? [...h, k] : h.filter(x => x !== k) }); save(); });
        $$("[data-xd]", box).forEach(b => b.onclick = () => put({ extra: s.extra.filter(e => "x" + e.id !== b.dataset.xd), have: s.have.filter(k => k !== b.dataset.xd) }));
        $("#xf", box).onsubmit = e => { e.preventDefault(); const t = $("#xt", box).value.trim(); if (!t) return; put({ extra: [...shop().extra, { id: uid(), t }].slice(-60) }); $("#xt", box).focus(); };
        if ($("#shsend", box)) $("#shsend", box).onclick = () => { const h = shop().have, left = [...items.filter(i => !h.includes(i.k)).map(i => i.t), ...shop().extra.filter(e => !h.includes("x" + e.id)).map(e => e.t)]; if (!left.length) return toast("Everything's checked off."); shareText("Shopping list\n" + left.join("\n"), "Shopping list"); };
        if ($("#shclr", box)) $("#shclr", box).onclick = () => { if (confirm("Clear the whole list?")) put({ picks: {}, have: [], extra: [] }); };
      };
      bg.addEventListener("click", e => { if ((e.target === bg || e.target.closest("[data-close]")) && location.hash.startsWith("#/recipes")) setTimeout(render, 0); });
      draw();
    });
  }

  // ---------- Menus at 1,200, 1,500 and 2,000 calories ----------
  const MKEY = ["cal", "p", "c", "f", "fib", "sug", "na"], MEALN = ["Breakfast", "Lunch", "Dinner", "Snack"];
  const mObj = a => Object.fromEntries(MKEY.map((k, i) => [k, a[i]]));
  const mItems = ([id, sv, sides]) => (id ? [{ name: MENU_REC[id].name, unit: MENU_REC[id].unit === "1 serving" ? "serving" : `serving (${MENU_REC[id].unit})`, servings: sv, n: mObj(MENU_REC[id].n) }] : []).concat(sides.map(s => ({ name: MENU_SIDE[s][0], unit: "1 serving", servings: 1, n: mObj(MENU_SIDE[s][1]) })));
  const mSum = items => items.reduce((t, x) => { MKEY.forEach(k => { t[k] += x.n[k] * x.servings; }); return t; }, mObj([0, 0, 0, 0, 0, 0, 0]));
  routes.menus = () => {
    const p = P() || {}, scr = p.screening || [], idea = goalIdea() || {}, hold = idea.ask, man = p.sex === "male", mine = (K.S.settings.macGoal || {}).cal || idea.cal || 0;
    // Nobody who should be eating more gets shown a menu for eating less.
    const levels = hold ? [2000] : [1200, 1500, 2000], low = man ? 1500 : 1200;
    const near = mine ? levels.filter(l => l >= low).reduce((a, b) => Math.abs(b - mine) < Math.abs(a - mine) ? b : a) : levels.includes(1500) ? 1500 : 2000;
    let lv = Number(sessionStorage.getItem("menulv")); if (!levels.includes(lv)) lv = near;
    let day = Math.min(4, Number(sessionStorage.getItem("menuday")) || 0);
    const n0 = v => Math.round(v).toLocaleString();
    app.innerHTML = `${header("Menu ideas", "High protein and filling", { back: "#/foodlog" })}
      ${hold ? `<div class="banner warn small">${esc(hold)}</div>` : `<div class="seg" id="mlv" role="group" aria-label="Calories a day" style="margin-bottom:12px">${levels.map(l => `<button data-lv="${l}">${n0(l)}</button>`).join("")}</div>`}
      <div id="mbody"></div>`;
    const draw = () => {
      const box = $("#mbody"), set = K.S.settings;
      $$("#mlv [data-lv]").forEach(b => { const on = Number(b.dataset.lv) === lv; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
      if (lv === 1200 && !set.menu1200) {
        box.innerHTML = `<div class="card"><h3>Before you pick 1,200</h3>
          <p class="small">${man ? "1,200 calories is too low for most men. The usual floor is about 1,500 unless a doctor is keeping an eye on you." : "1,200 calories is about as low as anybody should go without a doctor's help, and it's too low for a lot of people. That's especially true if you're tall, active, or have a lot of weight to lose."}</p>
          <p class="small">Talk with your doctor first, and don't wait on that if you take medicine for diabetes or blood pressure. Eating a lot less can change how much you need.</p>
          ${mine > 1350 ? `<p class="small"><b>Your number is closer to ${n0(mine)} calories a day.</b> A little less food that you can stick with beats a lot less that you can't.</p>` : ""}
          <button class="btn primary block" id="m15">Show me 1,500 instead</button>
          <button class="btn ghost block" id="m12" style="margin-top:8px">My doctor or dietitian said 1,200 is okay</button></div>`;
        $("#m15").onclick = () => { lv = 1500; sessionStorage.setItem("menulv", lv); draw(); };
        $("#m12").onclick = () => { set.menu1200 = todayISO(); save(); draw(); };
        return;
      }
      const meals = MENUS[lv][day], t = mSum(meals.flatMap(mItems));
      const fit = hold || !mine ? "" : mine - lv >= 250 ? `Your number is closer to <b>${n0(mine)}</b> a day, so this may leave you hungry. ${lv === 2000 ? "Add a bigger portion or another snack." : "Try the next one up."}` : lv === near ? `This is the closest fit to your number, about <b>${n0(mine)}</b> a day.` : "";
      const med = [3, 5].some(i => scr.includes(SCREEN[i]));
      box.innerHTML = `${fit ? `<p class="small" style="margin:0 0 12px">${fit}</p>` : ""}
        ${med ? `<div class="banner info small">Your health check mentions a condition or medicine that food can affect. These menus are high in protein, so show one to your doctor before you start, especially with kidney disease or diabetes medicine.</div>` : ""}
        <div class="lfilt" id="mday">${MENUS[lv].map((_, i) => `<button data-d="${i}" class="${i === day ? "on" : ""}" aria-pressed="${i === day}">Day ${i + 1}</button>`).join("")}</div>
        <div class="card tight mtot"><div><b>${n0(t.cal)}</b><small>calories</small></div><div><b>${n0(t.p)} g</b><small>protein</small></div><div><b>${n0(t.fib)} g</b><small>fiber</small></div><div><b>${n0(t.na)}</b><small>mg sodium</small></div></div>
        ${meals.map((m, i) => { const r = m[0] && MENU_REC[m[0]], it = mItems(m), x = mSum(it), left = i === 1 && day > 0;
          return `<section class="card mmeal"><div class="row between mhead"><h3 style="margin:0">${MEALN[i]}</h3><span class="small muted">${n0(x.cal)} cal, ${n0(x.p)} g protein</span></div>
            ${r ? `<a class="mrec" href="${MENU_FROM}${m[0]}/" target="_blank" rel="noopener"><span class="grow"><b>${esc(r.name)}</b><span class="tiny muted">${left ? "Leftovers from last night" : esc(r.time)}</span><span class="tiny mstar">${I.star}${r.stars.toFixed(1)} from ${r.votes} reviews</span></span><span class="btn small ghost">Recipe</span></a>
            <p class="tiny muted" style="margin:6px 0 0">Your portion: ${m[1] === 1 ? "" : "1 1/2 servings, each "}${esc(r.unit)}</p>` : ""}
            ${m[2].length ? `<ul class="small mside">${m[2].map(s => `<li>${esc(MENU_SIDE[s][0])}</li>`).join("")}</ul>` : ""}
            <button class="linkbtn small" data-mlog="${i}">${I.plus} Add to today's food log</button></section>`; }).join("")}
        ${fold("menuabout", "About these menus", "Who made the recipes, and how we picked them", `
          <p class="small" style="margin-top:0">The recipes come from <a href="${MENU_FROM}" target="_blank" rel="noopener">The Real Food Dietitians</a>, a site started by registered dietitian nutritionists. They aren't connected with this app. Each one had at least 4.8 stars when we checked on January 2, 2027.</p>
          <p class="small">We put the days together ourselves from their numbers and plain sides. Every day stays under the national limits for sodium (2,300 mg) and saturated fat (10% of calories), and has plenty of protein and fiber to keep you full.</p>
          <p class="small">Most lunches are the night before's dinner, so you only cook once. Freeze whatever you won't eat in three or four days.</p>
          <p class="small" style="margin-bottom:0">Numbers are close, not exact. Brands and portions change them. If you have a food allergy, check every recipe and label. This isn't a plan from your own dietitian, so if you have one, follow theirs.</p>`, "card")}
        <p class="tiny muted">Still hungry? Add more vegetables first, then protein. If you feel dizzy, weak, or worn out, eat more and call your doctor.</p>`;
      $$("#mday [data-d]").forEach(b => b.onclick = () => { day = Number(b.dataset.d); sessionStorage.setItem("menuday", day); draw(); });
      $$("[data-mlog]").forEach(b => b.onclick = () => { const i = Number(b.dataset.mlog); logFoods(mItems(meals[i]), todayISO(), ["breakfast", "lunch", "dinner", "snack"][i], "menu"); b.disabled = true; b.textContent = "Added to today"; toast("Added. You can change the amounts in your food log."); });
    };
    $$("#mlv [data-lv]").forEach(b => b.onclick = () => { lv = Number(b.dataset.lv); sessionStorage.setItem("menulv", lv); draw(); });
    draw();
  };

  // ---------- Food from another app ----------
  // Adds the foods in a prepared file to the log and touches nothing else. Every row has its own fixed id, so using the
  // same file twice never doubles anything, and something deleted on purpose stays deleted.
  function readFoodFile(text) {
    const d = JSON.parse(text); if (!d || d.kind !== "renewed-food" || !Array.isArray(d.items)) throw new Error("kind");
    const today = todayISO(), first = dayAdd(today, -549), ok = new Set(MEALS.map(m => m[0])), seen = new Set(), txt = (v, n) => String(v || "").replace(/\s+/g, " ").trim().slice(0, n);
    const items = d.items.filter(x => x && /^[\w-]{6,40}$/.test(x.id || "") && /^\d{4}-\d\d-\d\d$/.test(x.date || "") && x.date >= first && x.date <= today && ok.has(x.meal) && txt(x.name, 90) && !seen.has(x.id) && seen.add(x.id))
      .map(x => ({ id: x.id, date: x.date, meal: x.meal, name: txt(x.name, 90), unit: txt(x.unit, 60) || "1 serving", srv: 1, n: cleanN(x.n), src: "file" }));
    return { from: txt(d.from, 40) || "another app", items, left: d.items.length - items.length };
  }
  routes.foodin = () => {
    app.innerHTML = `${header("Bring in food", "From another app", { back: "#/settings/data" })}
      <div class="card"><p class="small" style="margin-top:0">This adds foods from a file to your food log. It won't change your workouts, weight, or anything you've already logged.</p>
        <label class="btn primary block" for="finf">Choose the file</label><input type="file" id="finf" accept="application/json,.json" class="sr"></div>
      <div id="finb"></div>`;
    $("#finf").onchange = async e => {
      const box = $("#finb"), file = e.target.files[0]; if (!file) return; e.target.value = "";
      let r; try { if (file.size > 3e6) throw 0; r = readFoodFile(await file.text()); if (!r.items.length) throw 0; } catch (x) { box.innerHTML = `<div class="banner warn small">That file doesn't have any food we can read. Make sure you picked the right one.</div>`; return; }
      const had = new Set(mealsList().map(x => x.id)), gone = new Set(K.S.deleted || []), fresh = r.items.filter(x => !had.has(x.id) && !gone.has(x.id));
      if (!fresh.length) { box.innerHTML = `<div class="banner info small">You already brought this file in. There's nothing new to add.</div>`; return; }
      const mine = new Set(mealsList().filter(x => x.src !== "file").map(x => x.date)), days = [...new Set(fresh.map(x => x.date))].sort(), both = days.filter(d => mine.has(d));
      const day = d => new Date(d + "T12:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
      const avg = Math.round(fresh.reduce((t, x) => t + x.n.cal, 0) / days.length);
      box.innerHTML = `<div class="card"><h3>Ready to add</h3><p class="small">${fresh.length.toLocaleString()} foods from ${esc(r.from)} over ${days.length} ${days.length === 1 ? "day" : "days"}, ${day(days[0])} to ${day(days[days.length - 1])}. That's about ${avg.toLocaleString()} calories a day.</p>
        ${both.length ? `<label class="check"><input type="checkbox" id="finskip" checked><span>Skip ${both.length === 1 ? "the day" : `the ${both.length} days`} I already logged food here, so nothing counts twice</span></label>` : ""}
        <button class="btn primary block" id="fingo">Add to my food log</button></div>`;
      $("#fingo").onclick = () => {
        const skip = $("#finskip") && $("#finskip").checked, now = new Set(mealsList().map(x => x.id)), add = fresh.filter(x => !now.has(x.id) && !(skip && mine.has(x.date)));
        if (!add.length) { toast("Nothing left to add."); return; }
        // The log holds 3,000 foods. What's already here always stays, and the oldest from the file go first.
        const room = Math.max(0, 3000 - mealsList().length), put = add.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0).slice(-room || add.length);
        if (!room) { toast("Your food log is full."); return; }
        K.S.meals = put.concat(mealsList());
        // Foods from the file show up when searching, behind anything used here more recently.
        const foods = Object.assign({}, K.S.foods || {});
        put.forEach(x => { const k = foodKey(x), h = foods[k], at = new Date(x.date + "T12:00:00").getTime(); foods[k] = h && h.at > at ? { ...h, uses: (h.uses || 0) + 1 } : { ...(h || { fav: 0 }), name: x.name, unit: x.unit, n: x.n, uses: ((h && h.uses) || 0) + 1, at }; });
        const keys = Object.keys(foods); if (keys.length > 400) keys.sort((a, b) => (foods[a].fav - foods[b].fav) || (foods[a].at - foods[b].at)).slice(0, keys.length - 400).forEach(x => delete foods[x]);
        K.S.foods = foods; save();
        const end = put[put.length - 1].date;
        box.innerHTML = `<div class="card"><h3>${I.check} Added ${put.length.toLocaleString()} foods</h3><p class="small">They're in your food log on the days you ate them${K.S.community.token ? ", and they'll sync to your other devices" : ""}.</p><a class="btn primary block" href="#/foodlog/${end}">See ${day(end)}</a></div>`;
      };
    };
  };

  routes.food = () => {
    const cur = K.S.habit && K.S.habit.id, done = new Set(K.S.habitsDone || []);
    app.innerHTML = `${header("Food and health", "One small change at a time", { back: "#/foodlog" })}
      <div class="card tight"><b class="small">Food on your mind?</b><div class="row wrap" style="gap:8px;margin-top:8px"><button class="btn small primary grow" id="urge2">I'm about to give in</button><button class="btn small ghost grow" id="rough2">I already did</button></div></div>
      <div class="card tight row between" style="gap:10px"><span class="small">${inHolidaySeason() ? "Parties, potlucks, and eating out" : "Eating out, travel, and the holidays"}</span><a class="btn small ghost" href="#/holiday">See the tips</a></div>
      <a class="card tight row between" href="#/menus" style="text-decoration:none;color:inherit;gap:10px"><div><b class="small">Menu ideas</b><div class="tiny muted">High protein days at 1,200, 1,500, and 2,000 calories</div></div><span class="btn small ghost">Open</span></a>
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
    $$("[data-hpick]").forEach(b => b.onclick = () => { if (K.S.habit && K.S.habit.id) K.S.habitsDone = [...new Set([...(K.S.habitsDone || []), K.S.habit.id])]; K.S.habit = { id: b.dataset.hpick, start: todayISO(), days: [] }; save(); toast("Got it. One week, one habit."); go("#/today"); });
  };

  const MEALS = [["breakfast", "Breakfast"], ["lunch", "Lunch"], ["dinner", "Dinner"], ["snack", "Snacks"]];
  const macLine = (n, mult = 1) => MACS.filter(m => macShown(m[0])).map(m => `${m[0] === "cal" ? "" : m[1] + " "}${macTxt(m[0], macVal(n, m[0]) * mult)}${m[0] === "cal" ? " cal" : ""}`).join(", ");
  const guessMeal = () => { const h = new Date().getHours() + new Date().getMinutes() / 60; return h < 10.5 ? "breakfast" : h < 15.5 ? "lunch" : h < 21 ? "dinner" : "snack"; };
  const foodKey = f => f.upc ? "u" + f.upc : "n" + String(f.name || "").trim().toLowerCase().replace(/\s+/g, " ").slice(0, 60);
  const cleanN = n => Object.fromEntries(["cal", "p", "c", "f", "fib", "sug", "na"].map(k => [k, Math.max(0, Number((n || {})[k]) || 0)]));
  function rememberFood(f) {
    const foods = Object.assign({}, K.S.foods || {}), k = foodKey(f), had = foods[k] || {};
    foods[k] = { name: f.name, unit: f.unit || "1 serving", n: cleanN(f.n), upc: f.upc || had.upc || undefined, uses: (had.uses || 0) + 1, at: Date.now(), fav: had.fav || 0, ...keepG(f) };
    const keys = Object.keys(foods);
    if (keys.length > 400) keys.sort((a, b) => (foods[a].fav - foods[b].fav) || (foods[a].at - foods[b].at)).slice(0, keys.length - 400).forEach(x => delete foods[x]);
    K.S.foods = foods;
  }

  // Grams in one unit and nutrition per 100 g ride along when we know them, so the amount can be changed later.
  const keepG = it => Object.assign({}, it.upc ? { upc: it.upc } : {}, it.g > 0 && it.per100 ? { g: Math.round(it.g * 100) / 100, per100: cleanN(it.per100) } : {});
  function logFoods(items, date, meal, src) {
    K.S.meals = mealsList().concat(items.map(it => ({ id: uid(), date, meal: it.meal || meal, name: it.name, unit: it.unit || "1 serving", srv: it.servings || 1, n: cleanN(it.n), src, ...keepG(it) })));
    // Keep about a year and a half of history so syncing stays light.
    const cut = isoOf(new Date(Date.now() - 550 * 864e5));
    if (K.S.meals.length > 3000 || K.S.meals.some(e => e.date < cut)) K.S.meals = K.S.meals.filter(e => e.date >= cut).slice(-3000);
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

  const asItem = e => ({ name: e.name, unit: e.unit, servings: e.srv || e.servings || 1, n: e.n, upc: e.upc, g: e.g, per100: e.per100, meal: e.meal });
  const mealSets = () => K.S.mealsets || [];
  const setCal = m => m.items.reduce((s, x) => s + (x.n.cal || 0) * (x.servings || 1), 0);
  const mealPick = (id, cur) => `<div class="seg mseg" id="${id}" role="radiogroup" aria-label="Meal">${MEALS.map(([k, l]) => `<button type="button" role="radio" aria-checked="${k === cur}" data-mv="${k}" class="${k === cur ? "on" : ""}">${l}</button>`).join("")}</div>`;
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
      <a class="fsame fmenus" href="#/menus">${I.fork}<span class="grow"><b class="small">Menu ideas</b><span class="tiny muted">Full days at 1,200, 1,500, and 2,000 calories</span></span></a>
      <div class="card fherocard"><div class="row between fhtop"><button class="fdiet" id="fset" aria-label="Numbers and goals: ${esc(DIETS[dietKey()][0])}">${esc(DIETS[dietKey()][0])} ${I.gear}</button>${isToday ? "" : `<a class="linkbtn small" href="#/foodlog">Back to today</a>`}</div>${foodSummary(date, true)}${(() => { const b = dayBurn(date); return restingPerDay() && b.total >= 1 ? `<div class="fburn small"><span>${I.flame}</span><span>You burned about <b>${calTxt(b.total)}</b> active calories ${isToday ? "today" : "that day"} from ${andList([b.work ? "workouts" : "", b.act ? "activity" : "", b.steps ? "steps" : ""].filter(Boolean))}.</span></div>` : ""; })()}</div>
      ${MEALS.map(card).join("")}
      <a class="card tight row between" href="#/food" style="text-decoration:none;color:inherit;gap:10px"><div><b class="small">Food habits and tips</b><div class="tiny muted">Menu ideas, recipes, one small change a week, eating out, a rough day reset, and health notes</div></div><span class="btn small ghost">Open</span></a>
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
    const tots = Object.fromEntries(logged.map(d => [d, dayTotals(d)])), g = K.S.settings.macGoal || {};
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
        K.S.mealsets = [{ id: uid(), name, items: xs.map(e => { const it = asItem(e); delete it.meal; return JSON.parse(JSON.stringify(it)); }), uses: 0, at: Date.now() }, ...mealSets().filter(m => m.name.toLowerCase() !== name.toLowerCase())].slice(0, 60);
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
        K.S.mealsets = mealSets().filter(m => !gone.has(m.id)).map(m => { const inp = $(`[data-ms="${m.id}"] input`, bg), v = inp ? inp.value.trim().slice(0, 40) : ""; return v ? Object.assign({}, m, { name: v }) : m; });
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
      <div class="row" style="margin-top:10px"><button class="btn ghost grow" id="efav">${(K.S.foods || {})[foodKey(e)] && K.S.foods[foodKey(e)].fav ? "Remove from favorites" : I.star + " Favorite"}</button><button class="btn ghost danger grow" id="edel">Delete</button></div>`, (bg, close) => {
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
      $("#edel", bg).onclick = () => { K.S.meals = mealsList().filter(x => x.id !== id); K.S.deleted = [...(K.S.deleted || []), id]; save(); close(); render(); toast("Deleted."); };
      $("#efav", bg).onclick = () => { const k = foodKey(e); if (!(K.S.foods || {})[k]) rememberFood({ ...e }); K.S.foods[k].fav = K.S.foods[k].fav ? 0 : 1; save(); close(); toast(K.S.foods[k].fav ? "Saved to your favorites." : "Removed from favorites."); };
    });
  }

  // Search your own foods and the USDA food database together, or use one of the other ways in.
  let fdcCache = {};
  function addFood(date, meal) {
    const foods = Object.values(K.S.foods || {}).sort((a, b) => (b.fav - a.fav) || (b.uses - a.uses) || (b.at - a.at));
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
        $$("[data-mset]", bg).forEach(b => b.onclick = () => { const x = sets[+b.dataset.mset]; x.uses = (x.uses || 0) + 1; x.at = Date.now(); K.S.mealsets = mealSets().slice(); close(); confirmFoods(x.items.map(it => Object.assign({}, it)), date, m(), "saved"); });
        const me = $("#msedit", bg); if (me) me.onclick = () => { close(); manageSets(); };
      };
      const draw = (q, state) => {
        const mineHits = foods.map((f, i) => [f, i]).filter(([f]) => !q || f.name.toLowerCase().includes(q.toLowerCase())).slice(0, q ? 6 : 12);
        const gen = found.map((f, i) => [f, i]).filter(([f]) => f.kind === "generic"), br = found.map((f, i) => [f, i]).filter(([f]) => f.kind === "brand");
        const setHits = sets.map((x, i) => [x, i]).filter(([x]) => !q || x.name.toLowerCase().includes(q.toLowerCase())).slice(0, q ? 3 : 6);
        res.innerHTML = (setHits.length ? `<div class="row between"><p class="lbl">Your meals</p><button class="linkbtn small" id="msedit">Edit</button></div><ul class="list">${setHits.map(([x, i]) => `<li><button class="fentry" data-mset="${i}"><span class="grow"><b class="small">${I.star} ${esc(x.name)}</b><span class="tiny muted">${esc(x.items.map(it => it.name).join(", "))}</span></span>${macShown("cal") ? `<span class="tiny muted">${Math.round(setCal(x)).toLocaleString()} cal</span>` : ""}</button></li>`).join("")}</ul>` : "")
          + (mineHits.length ? `<p class="lbl">Your foods</p><ul class="list">${mineHits.map(([f, i]) => mine(f, i)).join("")}</ul>` : "")
          + (state === "loading" ? `<div class="thinking"><i></i><span>Searching the food database...</span></div>` : "")
          + (state === "error" ? `<div class="banner warn small" style="margin-top:10px">${esc(found.err || "The food database didn't answer.")} You can describe it or type it in below.<div><button class="btn small" id="fsagain" style="margin-top:8px">Try again</button></div></div>` : "")
          + (gen.length ? `<p class="lbl">Common foods</p><ul class="list">${gen.map(([f, i]) => usda(f, i)).join("")}</ul>` : "")
          + (br.length ? `<p class="lbl">Brands</p><ul class="list">${br.map(([f, i]) => usda(f, i)).join("")}</ul>` : "")
          + (state === "done" && !found.length && !mineHits.length ? `<p class="small muted" style="margin-top:10px">No matches for that. Try fewer words, like "strawberries frozen", or describe it below.</p>` : "")
          + (found.length ? `<p class="tiny muted" style="margin-top:8px">Nutrition from USDA FoodData Central.</p>` : "")
          + (!q && !setHits.length && !mineHits.length ? `<p class="small muted" style="margin-top:12px">Type a food above and pick the closest match. You'll choose how much, and the nutrition fills in for you.</p>` : "");
        bind();
      };
      draw("", "");
      bg.addEventListener("click", e => { if (e.target.id === "fsagain") $("#asrch", bg).dispatchEvent(new Event("input")); });
      $("#asrch", bg).oninput = e => {
        const q = e.target.value.trim(); clearTimeout(timer); found = [];
        if (q.length < 3) return draw(q, "");
        if (!K.S.community.token || !navigator.onLine) return draw(q, "");
        const key = q.toLowerCase();
        if (fdcCache[key]) { found = fdcCache[key]; return draw(q, "done"); }
        draw(q, "loading");
        timer = setTimeout(async () => {
          const my = ++seq;
          try { const r = await api("food_search", { q }); if (my !== seq) return; found = r.foods || []; if (!r.part) fdcCache[key] = found; draw(q, "done"); }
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
      const mine = Object.values(K.S.foods || {}).find(f => f.upc === code);
      if (mine) return confirmFoods([{ name: mine.name, unit: mine.unit, servings: 1, n: mine.n, upc: code }], date, meal, "upc");
      if (!K.S.community.token) return toast("Sign in to look up barcodes. You can still type foods in.");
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

  const aiReady = () => { if (!K.S.community.token) { toast("Sign in to use photo help. It's free with an account."); go("#/community"); return false; } if (!isApproved()) { toast("Photo help opens up once your account is approved."); return false; } return true; };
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
      ${mode === "menu" ? `<label class="field"><span>Anything to avoid? (optional)</span><input type="text" id="pha" maxlength="200" value="${esc(K.S.settings.foodAvoid || "")}" placeholder="Shellfish allergy, no pork, spicy food"></label>
        <label class="field"><span>Where are you? (optional)</span><input type="text" id="phw" maxlength="80" placeholder="Mexican restaurant, ballgame, Grandma's"></label>` : ""}
      <label class="btn primary block big filebtn">${I.camera || ""} ${h[2]}<input type="file" accept="image/*" capture="environment" id="phc"></label>
      <label class="btn block filebtn" style="margin-top:10px">Choose a photo I already took<input type="file" accept="image/*" id="php"></label>
      <div id="phout" aria-live="polite"></div>
      <p class="tiny muted" style="margin-top:12px">Estimates are rough and not medical advice. With allergies, always check with your server or the package.</p>`, (bg, close) => {
      const out = $("#phout", bg);
      const run = async file => {
        if (!file) return;
        const diet = $("#phd", bg) ? $("#phd", bg).value : dietKey(), avoid = $("#pha", bg) ? $("#pha", bg).value.trim() : "", where = $("#phw", bg) ? $("#phw", bg).value.trim() : "";
        if ($("#pha", bg)) { K.S.settings.foodAvoid = avoid; save(); }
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
});
