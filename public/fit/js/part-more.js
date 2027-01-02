/* Renewed Strength: settings, the account page, prayer walk, printouts, and other pages people open now and then. app.js asks for this file after the first screen is up, or right away if somebody opens one of these pages.
   K is what app.js shares. Things that change while the app runs, like K.S, are read from K each time. */
RS_PART("more", 123, K => {
  "use strict";
  const {
    APP_V, canHush, hushWay, setHush, say, unhush,
    APP, KEY, DAYS, app, blank, save, esc, $, $$, todayISO, weekStart, ago, colorFor, I, toast, modal, verseCard, P, currentWeight, week, labelsList,
    isoOf, partName, calendarModal, GUIDE, plusDays, routes, go, render, simple, drawTabs, setSimple, bigTile, header, disclaimerHTML, draftDrop,
    isStandalone, restPick, restWord, restModal, myWeightsModal, liftLog, gentleRows, seasonYear, inHolidaySeason, holidayOn, holidayOnNow, api,
    checkApi, isApproved, DAVE_CLIPS, BADGE_CLIP, daveClip, daveCard, pwElapsed, pwStop, pwSpeak, pwTick, pwDraw, pwFinish, ARROW, skel, logWeight,
    logMenu, inboxDrop, devKind, track, SITE_URL, shareText, MEAS, measList, healthList, photoTx, photosAll, canSpeak, pickVoice, cheerOn, pickCheer,
    buzz, testVoice, keepAwake, fillVoices, planWorkout, PUSH_DEFAULTS, tz, pushHere, turnOnPush, syncPull, syncPush, pwShow, mailWatch, authForm,
    pushOff, goIn, importData, applyTheme
  } = K;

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
      ${K.S.community.token && isApproved() ? bigTile("", I.heart, "Prayer requests", "Ask for prayer, or pray for somebody", "pink", "prreq") : ""}</div>`;
    if ($("#prreq")) $("#prreq").onclick = () => { sessionStorage.setItem("fcat", "prayer"); go("#/forum"); };
  };

  // Answering a note from an admin. It lands with the other notes on the Admin page.
  routes.writeback = async () => {
    const home = !K.S.accepted || !K.S.profile, back = home ? "#/account" : "#/today";
    if (!K.S.community.token) { app.innerHTML = `${header("Write back", "", { back })}<div class="card"><p class="small">Sign in first so we know who it's from.</p><a class="btn primary block" href="#/account">Sign in</a></div>`; return; }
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
    const c = K.S.community, ver = Number((document.querySelector('script[src*="app.js"]') || {}).src?.match(/v=(\d+)/)?.[1]) || 0;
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
    app.innerHTML = `${header("Terms and privacy", "Legal", { back: K.S.accepted ? "#/settings" : "#/disclaimer" })}
      <div class="card legal">${disclaimerHTML()}
      <h3>Terms of use</h3>
      <ul><li>You must be 18 or older to use ${APP}.</li><li>Use the community with kindness. No harassment, shaming, hate, sexual content, spam, selling, or medical claims. Group owners can remove posts and members, and anyone can report a post.</li><li>Don't share anything you wouldn't want your group to see. Never post private medical details about someone else.</li><li>We can remove content or accounts that break these rules.</li><li>These terms may be updated. Continuing to use the app means you accept the current version.</li></ul>
      <h3>Privacy</h3>
      <ul><li>Your account stores your username, display name, and a scrambled (hashed) password. If you come in through the church portal, we use your name and, if you say so, your email from there. Your workouts, weight, and food aren't added to the portal, and they're left out of the church's weekly backup. Your email is used for sign-in links, to confirm your sign up and tell you when you're approved, for personal notes from Dave or another admin, and, unless you turn it off, an occasional note of encouragement when reminders aren't on, or when you haven't opened the app in a while. After about a month away, we ask if you still want your account and send a private link to delete it.</li><li>Your profile, plan, workouts, and weight log are saved on your device and in your account, so they can sync between your devices. Only you can see them. Accountability partners you accept see your weekly workout count, last workout day, and streak, plus pounds lost only if you turn that on.</li><li>Site admins approve new accounts and can read posts that get reported, including ones in a group. They can also see whether you've built a plan and logged anything yet, and they hear when you log your first one, so somebody can offer a hand or cheer you on. If you answer a note from an admin, the admins can read it. We also store your group memberships, forum posts, partner messages, and reminder settings. Check ins share only the workout name, minutes, and effort. Weight progress is shared only if you turn that on, and only as pounds lost, never your actual weight.</li><li>We don't sell or rent data, run ads, or use trackers. If the app breaks on your phone, it sends us the error, the page, and the kind of phone, without your name or anything you typed. Video thumbnails load from YouTube, and playing a video is subject to YouTube's own privacy policy.</li><li>You can delete your account, your synced data, and everything you posted at any time from Settings.</li></ul>
      <p class="tiny">Last updated ${new Date(2026, 11, 30).toLocaleDateString()}</p></div>`;
  };

  // Holiday game plan: late November through New Year's Day, then a gentle January handoff.
  const HOLIDAY_TIPS = [
    ["Parties and get togethers", ["Eat a normal meal or a snack with some protein before you go. Showing up starving is how one plate turns into three.", "Fill one plate. Put veggies and protein on first, then add the one or two treats you really love. Skip the ones you can get any day of the year.", "Stand or sit away from the food table. If it's within arm's reach, you'll graze without noticing.", "Keep a glass of water or sparkling water in your hand. It keeps you hydrated and gives your hands something to do."]],
    ["Church dinners and potlucks", ["Bring a dish you know is a good choice, like a veggie tray, fruit, or a lean meat. Then there's always something you can load up on.", "Take a spoonful of the dishes you want to try. You can honor the person who made it with a taste, not a mountain.", "\"No thanks, I'm full, but it looks wonderful\" is a kind answer. Nobody's keeping score."]],
    ["Cookies, candy, and desserts", ["Pick your treats on purpose. Sit down and enjoy them slowly, without guilt.", "One cookie isn't a failure. Neither is a whole plate. Your next meal is a fresh start.", "Out of sight helps. Put the candy dish in a cabinet and the fruit bowl on the counter."]],
    ["Traveling and visiting family", ["Pack snacks for the road, like nuts, jerky, fruit, or a protein bar, so gas station food isn't your only choice.", "Stretch your legs at rest stops, or take a lap around the airport.", "The 10 minute version needs no equipment. A hotel room or a relative's living room works fine.", "After a big meal, take a walk and invite the family. It helps your blood sugar and gets everyone out of the kitchen."]],
    ["Rest and stress", ["Late nights and stress make cravings louder. Protect your sleep when you can.", "Busy weeks are when short workouts matter most. Ten minutes keeps the habit alive."]],
    ["Eating out, any time of year", ["Look at the menu before you go and decide before you're hungry.", "Choose grilled, baked, or roasted instead of fried. Ask for sauce and dressing on the side.", "Swap the fries for a side salad or vegetables.", "Restaurant portions are often two meals. Ask for a box when the food comes and set half aside.", "Drink water or unsweet tea. Sweet tea and soda add up fast.", "At a drive through, go with a grilled chicken sandwich or a small burger, and skip the combo."]]
  ];
  routes.holiday = () => {
    const season = inHolidaySeason(), on = holidayOn();
    const order = season ? HOLIDAY_TIPS : [HOLIDAY_TIPS[HOLIDAY_TIPS.length - 1], ...HOLIDAY_TIPS.slice(0, -1)];
    app.innerHTML = `${header(season ? "Holiday game plan" : "Eating out and holiday tips", "Food and health", { back: "#/food" })}
      ${season ? `<div class="card"><h3>Holiday mode</h3><p class="small muted">Keeps your workouts to 20 minutes or less through New Year's Day, then your full plan comes back on its own.</p>
        ${on ? `<button class="btn ghost block" id="holoff">Turn off holiday mode</button>` : `<button class="btn primary block" id="holon">Turn on holiday mode</button>`}</div>` : ""}
      ${order.map(([h, tips]) => `<div class="card"><h3>${esc(h)}</h3><ul class="small" style="margin:0;padding-left:20px">${tips.map(x => `<li style="margin-bottom:6px">${esc(x)}</li>`).join("")}</ul></div>`).join("")}
      ${K.S.settings.faith !== false ? `<div class="card"><p class="small" style="margin:0"><i>"Whether therefore ye eat, or drink, or whatsoever ye do, do all to the glory of God."</i> 1 Corinthians 10:31</p></div>` : ""}`;
    if ($("#holon")) $("#holon").onclick = () => { holidayOnNow(); toast("Holiday mode is on."); routes.holiday(); };
    if ($("#holoff")) $("#holoff").onclick = () => { K.S.settings.holiday = null; K.S.settings.holidayNo = seasonYear(); save(); toast("Holiday mode is off. Your full plan is back."); routes.holiday(); };
  };

  // ---------- Settings ----------
  routes.settings = arg => {
    const c = K.S.community, sec = SET_SECS.find(x => x[0] === (SET_ALIAS[arg] || arg));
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
        <label class="check"><input type="checkbox" id="fo" ${K.S.settings.focus !== false ? "checked" : ""}><span>One exercise at a time<span class="small muted" style="display:block">Big buttons, swipe between exercises, and it moves on by itself when you finish one. Turn off to see the whole workout on one page.</span></span></label>
        <label class="check"><input type="checkbox" id="tg" ${K.S.settings.together !== false ? "checked" : ""}><span>Work out together<span class="small muted" style="display:block">When an accountability partner is working out at the same time, you'll see each other and can send a cheer. Needs sharing workouts turned on.</span></span></label>
        <label class="check"><input type="checkbox" id="burn" ${K.S.settings.burn && !Planner.cautious(P()) ? "checked" : ""} ${Planner.cautious(P()) ? "disabled" : ""}><span>Finisher sets<span class="small muted" style="display:block">${Planner.cautious(P()) ? "Your health answers keep this off for now." : "From week 3 on, up to two safe moves each workout end with as many clean reps as you can get. Some can add a lighter drop set too. Never on barbell lifts."}</span></span></label>
        <label class="check"><input type="checkbox" id="ssu" ${K.S.settings.superset ? "checked" : ""}><span>Supersets to save time<span class="small muted" style="display:block">Pairs your exercises, 1 with 2 and 3 with 4. Do one set of each back to back, then rest. Cuts about a third off your workout without making it easier.</span></span></label>
        <label class="check"><input type="checkbox" id="bz" ${K.S.settings.buzz !== false ? "checked" : ""}><span>Buzz when I check off a set<span class="small muted" style="display:block">On phones that can vibrate. Most iPhones can't do this from a web app.</span></span></label></div>
      ${voiceCard()}</section>
      <section class="sset" data-sec="display"><div class="card"><h3>Display</h3>
        <label class="check"><input type="checkbox" id="th" ${K.S.settings.theme === "light" ? "checked" : ""}><span>Light mode</span></label>
        ${K.S.settings.lang === "es" || (K.S.community.user || {}).admin ? `<label class="field" translate="no" style="margin:10px 0 0"><span>Language / Idioma</span><select id="lang"><option value="en">English</option><option value="es" ${K.S.settings.lang === "es" ? "selected" : ""}>Español (borrador, draft)</option></select></label>` : ""}
        <p class="lbl" style="margin-top:10px">Color</p>
        <div class="swatches" role="radiogroup" aria-label="App color">${ACCENTS.map(([k, name, d, l]) => `<button class="swatch${(K.S.settings.accent || "green") === k ? " on" : ""}" data-acc="${k}" role="radio" aria-checked="${(K.S.settings.accent || "green") === k}" style="--sw:${K.S.settings.theme === "light" ? l : d}"><i>${I.check}</i>${name}</button>`).join("")}</div>
        <p class="lbl" style="margin-top:10px">Text size</p>
        <div class="seg tsgrid" id="tsize">${[[0, "Standard"], [1, "Large"], [2, "Larger"], [3, "Largest"]].map(([v, l]) => `<button data-ts="${v}" class="${(Number(K.S.settings.textSize) || 0) === v ? "on" : ""}" style="font-size:${[0.85, 0.95, 1.05, 1.15][v]}rem">${l}</button>`).join("")}</div>
        <label class="check"><input type="checkbox" id="simv" ${simple() ? "checked" : ""}><span>Simple view: just the basics up front, with everything else under More</span></label>
        <label class="check"><input type="checkbox" id="ez" ${K.S.settings.easy ? "checked" : ""}><span>Easy Read: bigger text and buttons, stronger contrast, and less motion</span></label>
        <label class="check"><input type="checkbox" id="fa" ${K.S.settings.faith ? "checked" : ""}><span>Show daily scripture and prayers</span></label></div>
</section>
      <section class="sset" data-sec="account">${c.token ? `<div class="card"><h3>Your account</h3><p class="small muted">Signed in as ${esc(c.user.display)} (@${esc(c.user.username)}). Your plan and workouts sync to every device you sign in on. ${K.S.syncedAt ? "Last synced " + ago(K.S.syncedAt / 1000) + "." : ""}</p>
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
        <a class="btn ghost block" href="#/foodin" style="margin-top:8px">Bring in food from another app</a>
        <button class="btn danger block" id="wipe" style="margin-top:8px">Erase everything on this device</button></div>
      <div class="card"><a href="#/legal">Disclaimer, terms, and privacy</a><p class="tiny muted" style="margin:8px 0 0">${APP} is free. We are not medical providers. Always check with your doctor.</p></div></section></div>`;
    $("#whySave2").onclick = () => { P().why = $("#whyEdit").value.trim(); save(); toast("Saved."); };
    drawReminders($("#remcard"));
    $("#calbtn").onclick = calendarModal;
    bindVoiceCard();
    $("#fo").onchange = e => { K.S.settings.focus = e.target.checked; save(); };
    $("#tg").onchange = e => { K.S.settings.together = e.target.checked; save(); };
    $("#bz").onchange = e => { K.S.settings.buzz = e.target.checked; save(); if (e.target.checked) buzz(30); };
    if ($("#mywts")) $("#mywts").onclick = () => myWeightsModal();
    if ($("#burn")) $("#burn").onchange = e => { K.S.settings.burn = e.target.checked; save(); toast(e.target.checked ? "Finisher sets are on." : "Finisher sets are off."); };
    if ($("#setrest")) $("#setrest").onclick = () => restModal(render);
    $("#ssu").onchange = e => { K.S.settings.superset = e.target.checked; save(); toast(e.target.checked ? "Supersets are on for your next workout." : "Supersets are off."); };
    if (arg === "why") setTimeout(() => { const w = $("#whyEdit"); if (w) { w.scrollIntoView({ block: "center" }); w.focus(); } }, 150);
    if ($("#lang")) $("#lang").onchange = e => { K.S.settings.lang = e.target.value; save(); location.reload(); };
    $("#th").onchange = e => { K.S.settings.theme = e.target.checked ? "light" : "dark"; applyTheme(); save(); $$("[data-acc]").forEach(b => { const a = ACCENTS.find(x => x[0] === b.dataset.acc); b.style.setProperty("--sw", K.S.settings.theme === "light" ? a[3] : a[2]); }); };
    $$("[data-acc]").forEach(b => b.onclick = () => {
      K.S.settings.accent = b.dataset.acc === "green" ? undefined : b.dataset.acc; applyTheme(); save();
      $$("[data-acc]").forEach(x => { const on = x === b; x.classList.toggle("on", on); x.setAttribute("aria-checked", on); });
    });
    $$("#tsize [data-ts]").forEach(b => b.onclick = () => { K.S.settings.textSize = Number(b.dataset.ts); applyTheme(); save(); $$("#tsize [data-ts]").forEach(x => x.classList.toggle("on", x === b)); toast(`Text size: ${b.textContent}.`); });
    $("#simv").onchange = e => setSimple(e.target.checked);
    $("#ez").onchange = e => { K.S.settings.easy = e.target.checked; applyTheme(); save(); toast(e.target.checked ? "Easy Read is on." : "Easy Read is off."); };
    $("#fa").onchange = e => { K.S.settings.faith = e.target.checked; save(); drawTabs(); };
    $("#restart").onclick = () => { if (confirm("Start your plan over at week 1? Your history stays.")) { K.S.plan.startDate = todayISO(); save(); toast("Back to week 1."); } };
    $("#exp").onclick = exportData; $("#imp").onclick = importData;
    $("#wipe").onclick = () => { if (confirm("Erase all your workouts, weights, progress photos, and settings on this device? This can't be undone. Back up first if you want to keep anything. Photos aren't in the backup.")) { photosDrop(); localStorage.removeItem(KEY); draftDrop(); K.draft = null; K.S = blank(); K.syncReady = false; go("#/welcome"); } };
    if (c.token) {
      $("#csave").onclick = async () => { try { const r = await api("update_me", { display: $("#dn").value, share_workouts: $("#sw").checked, share_progress: $("#sp").checked }); K.S.community.user = r.user; save(); toast("Saved."); } catch (e) { toast(e.message); } };
      $("#lo").onclick = async () => {
        if (!K.syncReady) await syncPull(true);
        const ok = await syncPush(), safe = ok || K.S.dirty === 0;
        if (!safe && !confirm("Some of what you logged hasn't saved to your account yet. You may not have a signal. If you sign out now, it stays on this device and saves the next time you sign in here. Sign out anyway?")) return;
        await pushOff(); try { await api("logout"); } catch (e) {}
        K.S.community = { token: null, user: null, group: null }; K.syncReady = false; save(false);
        const pics = ((await photosAll()) || []).length;
        if (safe && confirm("You're signed out. Also remove your data from this device? Choose OK if other people use it. Your workouts are still saved in your account." + (pics ? ` Your ${pics === 1 ? "progress photo is" : pics + " progress photos are"} only on this device, so OK deletes ${pics === 1 ? "it" : "them"} for good.` : ""))) { await photosDrop(); localStorage.removeItem(KEY); draftDrop(); K.draft = null; K.S = blank(); save(false); applyTheme(); toast("Signed out and cleared."); return go("#/welcome"); }
        toast(safe ? "Signed out." : "Signed out. What you logged is still on this device."); render();
      };
      $("#del").onclick = () => { const pw = prompt("This permanently deletes your account, your synced plan and history, and your posts and messages. Your data on this device stays until you erase it. " + (c.user.nopass ? `Type your username, ${c.user.username}, to confirm.` : "Enter your password to confirm.")); if (!pw) return;
        api("delete_me", { password: pw }).then(() => { K.S.community = { token: null, user: null, group: null }; delete K.S.owner; save(); toast("Account deleted."); render(); }).catch(e => toast(e.message)); };
    }
  };

  // Settings opens as a short menu. Each row opens just that section. Old links like #/settings/voice still work.
  const SET_ALIAS = { voice: "workout", why: "plan", remind: "remind" };
  const SET_HUE = { plan: "green", workout: "orange", remind: "gold", display: "purple", account: "blue", data: "teal" };
  const SET_SECS = [
    ["plan", "My plan", "plan", () => `${K.S.plan ? K.S.plan.strengthDays + " workouts a week, about " + K.S.plan.minutes + " minutes" : "Your schedule and goals"}. Your why.`],
    ["workout", "Workouts and voice coach", "coach", () => `${K.S.settings.focus !== false ? "One exercise at a time" : "Whole workout on one page"}. Voice coach ${K.S.settings.voice ? "on" : "off"}.`],
    ["remind", "Reminders and calendar", "bell", "Workout reminders, nudges, and calendar alerts."],
    ["display", "Look and feel", "star", () => `${K.S.settings.theme === "light" ? "Light" : "Dark"} mode, ${(ACCENTS.find(a => a[0] === (K.S.settings.accent || "green")) || ["", "Green"])[1].toLowerCase()}${Number(K.S.settings.textSize) ? ", " + ["", "large", "larger", "largest"][K.S.settings.textSize] + " text" : ""}${K.S.settings.easy ? ", Easy Read" : ""}.`],
    ["account", "Account and sharing", "group", () => K.S.community.token && K.S.community.user ? `Signed in as ${K.S.community.user.display}.` : "Sign in to back up and sync."],
    ["data", "Your data and privacy", "shield", "Back up, restore, and the fine print."]
  ];
  // Each message is meant for a moment: a first workout, a milestone, a hard day. It's shown then, remembered,
  // and only after that does it show up in the Messages from Pastor Dave list for that person.
  function daveGot() {
    const got = new Set(["welcome", ...(K.S.settings.daveGot || [])]);
    if ((P().limits || []).includes("seated")) got.add("seated");
    (K.S.badges || []).forEach(b => { if (BADGE_CLIP[b]) got.add(BADGE_CLIP[b]); });
    return got;
  }

  // ---------- Prayer walk: spoken prompts every few minutes while you walk, roll, or sit ----------
  const PW_OPEN = { walk: "Let's begin. Take a slow breath in, and let it out. Thank God for this moment, for the breath in your lungs, and for this body, just as it is today.",
    sit: "Let's begin. Settle in and take a slow breath in, then let it out. Thank God for this moment, for the breath in your lungs, and for this body, just as it is today." };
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
  function pwPlan(mins, mode) {
    const n = Math.max(4, Math.min(12, Math.round(mins / 2.5)));
    const past = K.S.activities.filter(a => /^Prayer/.test(a.kind || "")).length;
    const off = (past * 5) % PW.length, mid = [];
    for (let i = 0; mid.length < n - 1; i++) mid.push(PW[(off + i * 4) % PW.length]);
    const vs = VERSES.filter(v => v.text.length < 190 && v.tags.some(t => t === "day" || t === "struggle")), v = vs[Math.floor(Math.random() * vs.length)] || VERSES[0];
    return { mins, mode, total: mins * 6e4, step: mins * 6e4 / n, n, items: [["Begin", PW_OPEN[mode]], ...mid.map(([t, x]) => [t, pwText(x, mode)])], verse: v, idx: -1, start: 0, pausedAt: 0, paused: 0, voice: true, done: false, timer: null };
  }

  routes.prayerwalk = () => {
    if (K.pw && !K.pw.done && K.pw.start) { pwRun(); return; }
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
      K.pw = pwPlan(mins, m); K.pw.voice = !!($("#pwvoice") && $("#pwvoice").checked); K.pw.start = Date.now(); K.pw.idx = 0;
      track("prayerwalk");
      // Speak right inside the tap so iPhones allow the voice for the rest of the walk.
      pwSpeak(K.pw.items[0][1] + " Here's a verse to carry with you. " + K.pw.verse.text + " " + K.pw.verse.ref + ".");
      pwRun();
    };
  };

  function pwRun() {
    app.innerHTML = `${header("Prayer walk", K.pw.mode === "walk" ? "Walking" : "Seated or in a wheelchair", { back: "#/today" })}
      <div class="card glow pwlive" id="pwlive"><div class="row between"><span class="pill blue" id="pwt"></span><span class="small muted" id="pwleft"></span></div>
        <p class="pwtext" id="pwtext"></p><div class="pwprog"><i id="pwbar"></i></div><p class="small muted" id="pwnext" style="margin:8px 0 0"></p></div>
      ${K.pw.idx === 0 ? `<div class="card verse"><p class="vtext">${esc(K.pw.verse.text)}</p><p class="vref">${esc(K.pw.verse.ref)} (KJV)</p></div>` : ""}
      <div class="row"><button class="btn grow" id="pwpause">Pause</button><button class="btn grow" id="pwskip">Next prompt</button></div>
      <button class="btn ghost block" id="pwend" style="margin-top:8px">End early</button>`;
    keepAwake(true);
    $("#pwpause").onclick = () => {
      if (K.pw.pausedAt) { K.pw.paused += Date.now() - K.pw.pausedAt; K.pw.pausedAt = 0; keepAwake(true); }
      else { K.pw.pausedAt = Date.now(); try { if (canSpeak) speechSynthesis.cancel(); } catch (e) { } }
      pwDraw();
    };
    $("#pwskip").onclick = () => {
      if (K.pw.idx >= K.pw.n - 1) return pwFinish(true);
      if (K.pw.pausedAt) { K.pw.paused += Date.now() - K.pw.pausedAt; K.pw.pausedAt = 0; }
      K.pw.start = Date.now() - K.pw.paused - (K.pw.idx + 1) * K.pw.step; pwTick();
    };
    $("#pwend").onclick = () => { if (pwElapsed() < 6e4) { pwStop(); K.pw = null; go("#/today"); } else pwFinish(false); };
    if (K.pw.timer) clearInterval(K.pw.timer);
    K.pw.timer = setInterval(pwTick, 1000); pwDraw();
  }

  // A one page plan to print, with boxes to check off for the next four weeks.
  routes.printplan = () => {
    if (!K.S.plan) { go("#/today"); return; }
    const p = P(), wk = week(), L = labelsList(), ws = L.map(l => planWorkout(p, K.S.plan, l, wk)), prog = Planner.program(p);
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
        <p class="psub">${esc(prog ? prog.name : APP)}, week ${wk}. Workouts on ${days.length ? days.map(d => DAYS[d]).join(", ") : K.S.plan.strengthDays + " days a week"}.${p.why ? ` My why: ${esc(p.why)}` : ""}</p>
        <h2>Warm up first, about ${ws[0].warmupMinutes} minutes</h2>
        <ul class="plist">${(seated ? Planner.WARMUP_SEATED : Planner.WARMUP).slice(0, 4).map(x => `<li><span class="pbox"></span><div>${esc(x)}</div></li>`).join("")}</ul>
        <div class="pcols">${ws.map(w => `<div><h2>Workout ${w.label}</h2><ul class="plist">${w.items.concat(w.pullup ? [w.pullup] : []).map(line).join("")}${w.cardio ? line(w.cardio) : ""}</ul></div>`).join("")}</div>
        <p class="pnote">${ws.length > 1 ? `Take turns: ${ws.map(w => w.label).join(", then ")}, then start over. ` : ""}Stop any exercise that causes sharp pain. Ending with a rep or two left in the tank is just right.</p>
        <h2>Check off each workout</h2>
        <table class="pgrid"><tr><th>Week of</th>${(days.length ? days : [0, 1, 2].slice(0, K.S.plan.strengthDays)).map(d => `<th>${days.length ? DAYS[d] : "Day"}</th>`).join("")}<th>Walk or move</th></tr>
          ${weeks.map(d => `<tr><td>${md(d)}</td>${(days.length ? days : [0, 1, 2].slice(0, K.S.plan.strengthDays)).map(() => `<td><span class="pbox"></span></td>`).join("")}<td class="pwalk"><span class="pbox"></span><span class="pbox"></span><span class="pbox"></span></td></tr>`).join("")}</table>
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
    if (!K.S.plan) { go("#/today"); return; }
    const p = P(), t = todayISO(), hl = healthList(), ml = measList();
    const wl = [...K.S.weights].sort((a, b) => a.date < b.date ? -1 : 1);
    const startLb = Number(p.startLb) || (wl[0] && wl[0].lb) || null, cur = currentWeight();
    const lowest = wl.length ? Math.min(...wl.map(w => w.lb)) : null;
    const long = iso => new Date(iso + "T12:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
    // Twelve weeks, oldest first.
    const ws0 = weekStart(), weeks = [];
    for (let i = 11; i >= 0; i--) {
      const a = new Date(ws0); a.setDate(a.getDate() - i * 7); const from = isoOf(a), to = plusDays(from, 6);
      if (to < K.S.plan.startDate) continue;
      const inW = x => x.date >= from && x.date <= to, ss = K.S.sessions.filter(inW), acts = K.S.activities.filter(inW);
      weeks.push({ from, str: ss.filter(x => x.type === "strength").length, moves: acts.length, mins: ss.reduce((q, x) => q + (x.minutes || 0), 0) + acts.reduce((q, x) => q + (Number(x.minutes) || 0), 0), now: from === isoOf(ws0) });
    }
    const full = weeks.filter(w => !w.now), avg = k => full.length ? Math.round(full.reduce((q, w) => q + w[k], 0) / full.length * 10) / 10 : 0;
    const lifts = Object.values(liftLog()).filter(e => e.best > e.first).sort((a, b) => (b.best - b.first) / b.first - (a.best - a.first) / a.first).slice(0, 6);
    const since90 = plusDays(t, -90);
    const pain = K.S.sessions.filter(x => x.date >= since90 && (x.pain || (x.skipped || []).some(k => k.why === "hurt"))).sort((a, b) => a.date < b.date ? 1 : -1).slice(0, 8);
    const efforts = K.S.sessions.filter(x => x.date >= since90 && x.effort), effAvg = efforts.length ? Math.round(efforts.reduce((q, x) => q + x.effort, 0) / efforts.length * 10) / 10 : 0;
    const limits = (p.limits || []).filter(l => l !== "seated");
    const measRows = MEAS.map(([k, l]) => { const a = ml.find(m => m[k]), b = [...ml].reverse().find(m => m[k]); return a && b ? { l, a, b, k } : null; }).filter(Boolean);
    const hRow = m => `<tr><td>${long(m.date)}</td><td>${m.sys ? m.sys + "/" + m.dia : ""}</td><td>${m.a1c ? m.a1c + "%" : ""}</td><td>${m.rhr || ""}</td></tr>`;
    app.innerHTML = `<div class="noprint">${header("Report for my doctor", "Your numbers on one page", { back: "#/log" })}
      <div class="card"><p class="small">Bring this to your next checkup. It shows your weight, your doctor numbers, how often you've been moving, and anything that hurt, so your doctor sees the whole picture in a minute or two. ${needPdf() ? "Tap the button below, then pick Print, or save it, email it, or keep it on your phone to show." : "On a phone, tap Print, then pick your printer or save it as a PDF to email or show on your phone."}</p>
      <button class="btn primary block" id="dprint">${needPdf() ? "Make a PDF to print or send" : "Print or save as PDF"}</button>
      <p class="tiny muted" style="margin:10px 0 0">Everything here comes from what you logged in the app. Nothing is sent anywhere unless you print or share it.</p></div></div>
      <div class="printpage docreport">
        <h1>Exercise and health summary${p.name ? ` for ${esc(p.name)}` : ""}</h1>
        <p class="psub">Printed ${long(t)}. Started a guided exercise plan on ${long(K.S.plan.startDate)}. ${K.S.plan.strengthDays} strength workouts a week planned, about ${K.S.plan.minutes} minutes each${K.S.plan.moveDays ? `, plus ${K.S.plan.moveDays} walking day${K.S.plan.moveDays > 1 ? "s" : ""}` : ""}. Everything below was logged by the patient in ${APP}, a free exercise app from His Place Church, and is self reported.</p>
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

  const STORY = [
    "I've battled my weight my entire life.",
    "I got all the way up to 557 pounds. I was pastoring a church at the time, and it hit me hard that I wasn't being the best role model for the people I was leading. Then something hit even harder. I have granddaughters, and at that weight I wasn't going to be able to really enjoy life with them.",
    "So I decided I needed to do something about it.",
    "In about a year and a half, I've gone from 557 pounds down to 282. I went from a 7X shirt to a 2X. And I'm not finished. I'm working on losing close to another 60 pounds.",
    "I built Renewed Strength for anyone standing where I stood. If you're starting heavy, starting late, or starting over, this is for you. You don't have to be fit to begin. You just have to begin, and you won't be doing it alone."
  ];
  routes.story = () => {
    app.innerHTML = `${header("Why this exists", "Dave's story", { back: K.S.profile ? "#/today" : "#/welcome" })}
      <div class="card glow storyhero"><div class="storynums"><div><b>557</b><span>pounds at the start</span></div><div class="arrow">${ARROW}</div><div><b>282</b><span>pounds today</span></div></div>
        <div class="row wrap" style="justify-content:center;gap:8px;margin-top:14px"><span class="pill green">275 pounds gone</span><span class="pill blue">7X shirt to 2X</span><span class="pill gold">About a year and a half</span></div></div>
      <div class="card story">${STORY.map(p => `<p>${esc(p)}</p>`).join("")}<p class="sig">Dave</p></div>
      ${(() => {
        const admin = !!(K.S.community.user && K.S.community.user.admin), got = daveGot();
        const mine = DAVE_CLIPS.filter(c => daveClip(c.id) && (admin || got.has(c.id))).map(c => daveCard(c.id, " ", true)).filter(Boolean);
        const more = DAVE_CLIPS.filter(c => daveClip(c.id) && !got.has(c.id)).length;
        if (!mine.length) return "";
        return `<div class="card"><h3>Messages from Pastor Dave</h3>${admin ? `<p class="tiny muted" style="margin-top:-4px">You can see all of these because you're an admin. Members only see the ones they've reached.</p>` : ""}${mine.join("")}
          ${!admin && more ? `<p class="small muted" style="margin:10px 0 0">Pastor Dave has more to say along the way. Each message shows up when the moment's right, like after your first workout or a big milestone, and then it's saved here for you.</p>` : ""}</div>`;
      })()}
      ${verseCard(VERSES.find(v => v.ref === "Isaiah 40:31") || VERSES[0], "The verse behind the name")}
      <a class="btn primary block" href="${K.S.profile ? "#/today" : "#/disclaimer"}">${K.S.profile ? "Back to today" : "Start where you are"}</a>`;
  };

  routes.guide = () => {
    app.innerHTML = `${header("Your first two weeks", "What to expect when you're starting out", { back: "#/library" })}
      ${GUIDE.map(([t, b], i) => `<div class="card"><div class="vlabel">Note ${i + 1}</div><h3>${esc(t)}</h3><p class="small" style="margin:0">${esc(b)}</p></div>`).join("")}`;
  };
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
    const back = K.S.profile ? "#/settings" : "#/welcome";
    app.innerHTML = `${header("Install the app", "Free, and no app store needed", { back, noGear: true })}
      ${standalone ? `<div class="banner info small"><b>You're already using the installed app.</b> Share these steps with a friend who needs them.</div>` : ""}
      ${K.deferredInstall && !standalone ? `<div class="card glow"><h3>Good news</h3><p class="small">Your phone can install it in one tap.</p><button class="btn primary block" id="inst1">Install Renewed Strength</button></div>` : ""}
      <div class="seg" style="margin-bottom:14px">${[["ios", "iPhone"], ["android", "Android"], ["desktop", "Computer"]].map(([v, l]) => `<a href="#/install/${v}" class="${v === k ? "on" : ""}" role="button">${l}</a>`).join("")}</div>
      ${SHOTS[k].map(([t, d, pic], i) => `<div class="card istep"><div class="ipic">${pic}</div><div class="itext"><span class="inum">${i + 1}</span><h3>${esc(t)}</h3><p class="small">${d}</p></div></div>`).join("")}
      <div class="card"><h3>Why install it?</h3><ul class="small" style="padding-left:20px;margin:0"><li>It opens full screen, just like an app.</li><li>Workout reminders and church notices can reach you.</li><li>It works even when you don't have a signal.</li><li>It takes almost no space on your phone.</li></ul></div>
      <button class="btn block" id="ishare">${I.share} Send these steps to someone</button>
      ${K.S.profile ? "" : `<a class="btn primary block" href="#/welcome" style="margin-top:10px">Back to the app</a>`}`;
    if ($("#inst1")) $("#inst1").onclick = async () => { K.deferredInstall.prompt(); await K.deferredInstall.userChoice; K.deferredInstall = null; render(); };
    $("#ishare").onclick = () => shareText(`Here's how to put Renewed Strength from His Place Church on your phone, with pictures: ${SITE_URL}#/install`, "Install Renewed Strength");
  };

  async function photosDrop() { const l = (await photosAll()) || []; if (l.length) try { await photoTx("readwrite", st => { l.forEach(p => st.delete(p.id)); }); } catch (e) { /* no photos here */ } }
  function voiceCard() {
    if (!canSpeak) return "";
    const r = String(Number(K.S.settings.voiceRate) || 0.95);
    return `<div class="card" id="voicecard"><h3>Voice coach</h3><p class="small muted">The voice that talks you through workouts. Turn it on from the top of any workout.</p>
      <label class="field"><span>Voice</span><select id="vname"></select></label>
      <label class="field"><span>Speed</span><select id="vrate">${[["0.85", "Slower"], ["0.95", "Normal"], ["1.08", "A little faster"]].map(([v, t]) => `<option value="${v}" ${v === r ? "selected" : ""}>${t}</option>`).join("")}</select></label>
      <label class="check"><input type="checkbox" id="vcheer" ${cheerOn() ? "checked" : ""}><span><b>Encouragement along the way</b><span class="small muted" style="display:block">Cheers you on during sets, at halfway, and on your last exercise. Rest stays calm, with breathing cues${K.S.settings.faith !== false ? " and a Bible verse" : ""}.</span></span></label>
      <label class="check"><input type="checkbox" id="vtips" ${K.S.settings.vtips !== false ? "checked" : ""}><span><b>Form tips</b><span class="small muted" style="display:block">Reads one tip when each exercise comes up.</span></span></label>
      ${canHush ? `<label class="check"><input type="checkbox" id="vhush" ${hushWay() ? "checked" : ""}><span><b>Pause my music or audiobook</b><span class="small muted" style="display:block">Stops it while the coach talks, then starts it again. We'll test it on your phone first.</span></span></label>` : ""}
      <label class="check"><input type="checkbox" id="vnm" ${K.S.settings.vname !== false ? "checked" : ""}><span><b>Use my first name now and then</b></span></label>
      <div class="row" style="align-items:center"><button class="btn small ghost" id="vprev">Hear it</button><a class="small" href="#/voicetest">Not working? Run a voice check</a></div>
      <details style="margin-top:10px"><summary class="small">Why don't I see more voices?</summary><p class="small muted">On iPhone, apps that run through Safari can only use Apple's standard voices. The Premium and Enhanced voices you can download in your phone's Settings only work for the phone's own features, so they won't show up here. Try a few names in the list and keep the one you like best.</p><p class="small muted">On Android, the voices come from your phone's Text to speech settings. Open Settings, search for Text to speech, and choose Speech Services by Google to hear other options.</p></details></div>`;
  }

  function bindVoiceCard() {
    if (!$("#voicecard")) return;
    fillVoices();
    $("#vname").onchange = e => { K.S.settings.voiceName = e.target.value; save(); testVoice("Hi there. This is how I'll sound during your workouts."); };
    $("#vrate").onchange = e => { K.S.settings.voiceRate = Number(e.target.value); save(); testVoice("Set one done. Strong work. Rest 60 seconds."); };
    $("#vcheer").onchange = e => { K.S.settings.cheer = e.target.checked; save(); };
    if ($("#vhush")) $("#vhush").onchange = e => { if (e.target.checked) { e.target.checked = false; hushModal(); } else { setHush(0); toast("Okay. The coach will talk over your music, like before."); } };
    $("#vtips").onchange = e => { K.S.settings.vtips = e.target.checked; save(); };
    $("#vnm").onchange = e => { K.S.settings.vname = e.target.checked; save(); };
    $("#vprev").onclick = () => testVoice(`First up, Glute Bridge. 3 sets of 10 reps. ${cheerOn() ? pickCheer("set") : ""}`);
  }

  // Try each way with their own music or book playing, and keep the one that pauses it and brings it back.
  const HUSHLINE = "Okay, this is your voice coach talking. Your music or book should be paused right now. When I stop talking, it should come back.";
  function hushModal() {
    let way = 0;
    modal(`<h2>Pause my music</h2><div id="hmbox"></div>`, (bg, close) => {
      const box = $("#hmbox", bg);
      const done = n => { setHush(n); close(); toast(n ? "All set. Your music or book will pause while the coach talks." : "Okay. The coach will talk over your music, like before."); render(); };
      const draw = () => {
        box.innerHTML = !way ? `<p class="small">Phones handle this differently, so let's find the way that works on yours. It takes about a minute.</p>
          <ol class="small stallt"><li>Start your music or audiobook.</li><li>Come back here with it still playing.</li><li>Tap the button and listen.</li></ol>
          <button class="btn primary block" id="hmtry" style="margin-top:14px">It's playing. Try it</button>`
        : way > 4 ? `<p class="small">None of those worked on this phone, and that's the phone's call. The coach can still talk over your music. Keeping your music a little lower can help.</p><p class="small muted">If your music or book is still stopped, press play to start it again.</p><button class="btn primary block" id="hmno">Okay</button>`
        : `<p class="lbl">Try ${way} of 4</p><p class="small">Did your music or book pause while the coach talked, then start again by itself?</p>
          <button class="btn primary block" id="hmyes">Yes, it paused and came back</button>
          <button class="btn block" id="hmnext" style="margin-top:8px">${way < 4 ? "No, try another way" : "No"}</button>
          <button class="btn ghost block" id="hmagain" style="margin-top:8px">Play that again</button>
          <p class="small muted" style="margin-top:12px">If it stopped and didn't come back, press play on your music before you try the next one.</p>`;
        const on = (id, f) => { const b = $(id, bg); if (b) b.onclick = f; };
        const go1 = n => { way = n; draw(); unhush(); if (n <= 4) { setHush(0); say(HUSHLINE, true, null, n); } };
        on("#hmtry", () => go1(1)); on("#hmnext", () => go1(way + 1)); on("#hmagain", () => go1(way)); on("#hmyes", () => done(way)); on("#hmno", () => done(0));
      };
      draw();
    });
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
      if (k === "app") { const u = new SpeechSynthesisUtterance(text); u.lang = "en-US"; u.rate = Number(K.S.settings.voiceRate) || 0.95; const v = pickVoice(); if (v) { u.voice = v; u.lang = v.lang; } watch(u); speechSynthesis.cancel(); speechSynthesis.resume(); speechSynthesis.speak(u); }
      else { const u = new SpeechSynthesisUtterance(text); watch(u); speechSynthesis.speak(u); }
      log.push("sent"); show();
    } catch (e) { log.push("crashed " + e.message); show(); }
  }

  async function drawReminders(box) {
    if (!box) return;
    const ok = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent), standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
    const head = `<h3>Reminders</h3><p class="small muted">Like a trainer checking in: a heads up on workout days, a gentle nudge if you haven't logged, and word when a partner cheers you on.</p>`;
    if (!K.S.community.token) { box.innerHTML = head + `<p class="small">Reminders need a free account so we know when to send them.</p><a class="btn block" href="#/account">Set up an account</a>`; return; }
    if (!ok) { box.innerHTML = head + `<p class="small">${ios && !standalone ? "On iPhone, add this app to your home screen first, then open it from the home screen and turn reminders on here." : "This browser can't do reminders. Try Chrome, Edge, Safari, or the installed app."}</p>`; return; }
    const reg = await navigator.serviceWorker.ready; const sub = await reg.pushManager.getSubscription();
    const pr = Object.assign({}, PUSH_DEFAULTS, K.S.settings.push || {});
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
      <div class="row" style="margin-top:8px"><button class="btn small grow" id="ptest">Send a test</button><button class="btn small ghost grow" id="poff">Turn off on this device</button></div><p class="small" style="opacity:.6;margin-top:10px">App version ${APP_V}</p>`;
    const savePrefs = async () => { const np = { hour: Number($("#phour", box).value) }; $$("[data-pk]", box).forEach(c => np[c.dataset.pk] = c.checked); K.S.settings.push = np; save(); try { await api("push_prefs", { prefs: np, tz: tz() }); toast("Saved."); } catch (e) { toast(e.message); } };
    $$("[data-pk]", box).forEach(c => c.onchange = savePrefs); $("#phour", box).onchange = savePrefs;
    $("#ptest", box).onclick = async () => { try { await api("push_sub", { sub: sub.toJSON(), tz: tz(), test: true }); toast("Sent. It should pop up in a few seconds."); } catch (e) { toast(e.message); } };
    $("#poff", box).onclick = async () => { try { await api("push_unsub", { endpoint: sub.endpoint }); } catch (e) {} await sub.unsubscribe(); pushHere(false); K.S.settings.pushOn = false; save(); drawReminders(box); };
  }

  routes.account = () => {
    const c = K.S.community, setupDone = K.S.accepted && K.S.profile;
    if (c.token) {
      app.innerHTML = `${header("Your account", "Signed in", { back: setupDone ? "#/settings" : "#/welcome", noGear: true })}
        <div class="card glow"><div class="row"><div class="avatar" style="background:${colorFor(c.user.username)}">${esc(c.user.display[0] || "?").toUpperCase()}</div><div class="grow"><b>${esc(c.user.display)}</b><div class="small muted">@${esc(c.user.username)}</div></div></div>
          <p class="small" style="margin:12px 0 0">Your plan, workouts, and weigh ins are saved to this account. ${c.user.nopass ? "On another phone or computer, come in through the church portal and everything shows up there too." : "Sign in with the same username and password on your phone or computer and everything shows up there too."}</p>
          ${c.user.portal ? `<p class="small" style="margin:8px 0 0">${I.check} Connected to your church portal sign in. <a href="/portal/fitness">Not the right account?</a></p>` : ""}
          <p class="tiny muted" style="margin:8px 0 0" id="synced">${K.S.syncedAt ? "Last synced " + ago(K.S.syncedAt / 1000) : "Not synced yet"}</p></div>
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
          <label class="check" style="margin-top:12px"><input type="checkbox" id="emcoach" checked><span>Email me a note of encouragement now and then when reminders aren't on, or when I've been away a week or more. Usually about once a week, never more than once a day. A challenge you join can add up to three.</span></label></div></details>
        ${setupDone ? `<a class="btn block" href="#/today" style="margin-top:10px">Go to today</a>` : `<a class="btn block" href="#/disclaimer" style="margin-top:10px">Continue setting up</a>`}`;
      const emC = $("#emv") ? mailWatch($("#emv")) : null; pwShow($("#pwo"), $("#pwn"), $("#pwn2"));
      api("my_email").then(r => { K.S.community.hasEmail = r.email ? 1 : 0; save(false); if (!$("#emv")) return; $("#emv").value = r.email || ""; $("#emstate").textContent = r.email ? "(added)" : "(not added)"; $("#emcoach").checked = r.mail !== 0; if (!r.email) $("#emcard").open = true; }).catch(() => {});
      $("#emcoach").onchange = async e => { try { await api("mail_pref", { on: e.target.checked }); toast(e.target.checked ? "Encouragement emails are on." : "No more encouragement emails. Sign-in links still work."); } catch (x) { e.target.checked = !e.target.checked; toast(x.message); } };
      $("#emgo").onclick = async () => {
        try { if (emC && !emC.ok()) return; const r = await api("set_email", { email: $("#emv").value.trim() }); $("#emv").value = r.email; K.S.community.hasEmail = r.email ? 1 : 0; save(false); $("#emstate").textContent = r.email ? "(added)" : "(not added)"; toast(r.email ? "Saved. You can now get a sign-in link if you forget your password." : "Email removed."); } catch (e) { toast(e.message); }
      };
      $("#pwgo").onclick = async () => {
        const o = $("#pwo").value, n = $("#pwn").value;
        if (n !== $("#pwn2").value) return toast("The new passwords don't match.");
        if (n.length < 8) return toast("New passwords need at least 8 characters.");
        try { await api("change_password", { password: o, new_password: n }); if (K.S.community.user.nopass) { K.S.community.user.nopass = 0; save(false); toast("Password saved. You can sign in with it or through the portal."); return render(); } ["#pwo", "#pwn", "#pwn2"].forEach(x => $(x).value = ""); toast("Password changed. Your other devices will need to sign in again."); } catch (e) { toast(e.message); }
      };
      $("#snow").onclick = async () => { const ok = await syncPull(true); toast(ok ? "All synced." : "Couldn't reach the server. Your data is still safe on this device."); if (location.hash === "#/account") render(); };
      return;
    }
    const required = !!K.S.accepted;
    app.innerHTML = `${header(required ? "Create your account" : "Your account", required ? (K.S.profile ? "One quick step" : "Step 1 of 2") : "Phone and computer", { back: required ? null : "#/welcome", noGear: true })}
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
      $("#skipacc").onclick = e => { e.preventDefault(); K.skipAccount = true; go(K.S.profile ? "#/today" : "#/setup"); };
    });
    authForm($("#authbox"), K.S.community.token || !K.S.accepted ? "in" : "up", mode => {
      toast(mode === "up" ? "You're signed up. We just sent you an email." : "Signed in. Your plan is here.");
      go(!K.S.accepted ? "#/disclaimer" : !K.S.profile ? "#/setup" : "#/today");
    });
  };

  function exportData() {
    const data = { ...K.S, community: { token: null, user: null, group: null }, serverAt: 0, syncedAt: 0, owner: undefined, dirty: undefined, exportedAt: new Date().toISOString(), app: APP };
    const blob = new Blob([JSON.stringify(data, null, 1)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `renewed-strength-backup-${todayISO()}.json`; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  // Accent colors people can pick: [key, name, dark mode color, light mode color]. Must match the CSS.
  const ACCENTS = [["green", "Green", "#9be15d", "#2f9e44"], ["purple", "Purple", "#b794ff", "#7c3aed"], ["pink", "Pink", "#ff8cc6", "#c2185b"], ["orange", "Orange", "#ff7a1a", "#c2410c"], ["blue", "Blue", "#7f9cff", "#2952cc"], ["gold", "Gold", "#ffc542", "#946200"]];
});
