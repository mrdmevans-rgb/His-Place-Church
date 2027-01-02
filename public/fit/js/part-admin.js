/* Renewed Strength: the admin pages. app.js asks for this file after the first screen is up, or right away if somebody opens one of these pages.
   K is what app.js shares. Things that change while the app runs, like K.S, are read from K each time. */
RS_PART("admin", 122, K => {
  "use strict";
  const {
    APP, app, esc, $, $$, fmtDate, ago, I, toast, modal, isoOf, routes, go, header, api, communityReady, skel, ANN_LINKS, FORM_EVERYONE, refreshMe
  } = K;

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
    if (!K.S.community.user.admin) return go("#/partners");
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
      <div class="card"><h3>Members (${d.members.length})</h3>${d.members.length > 6 ? `<input type="search" id="msearch" placeholder="Search by name or username" style="margin:4px 0 8px">` : ""}${reachLine(d.members)}<ul class="list">${d.members.map(m => `<li class="row between" data-mrow="${esc((m.display + " " + m.username).toLowerCase())}"><div><b class="small">${esc(m.display)}</b> <span class="tiny muted">@${esc(m.username)}${m.admin ? ", admin" : ""}${m.suspended ? ", paused" : ""}</span>${m.reach && !m.suspended ? `<div class="tiny" style="color:${{ phone: "var(--green)", none: "var(--red)" }[m.reach] || "var(--muted)"}">${REACH[m.reach]}</div>` : ""}${m.portal ? `<div class="tiny muted">Uses the church portal</div>` : ""}</div>${m.id === K.S.community.user.id ? `<span class="tiny muted">You</span>` : `<button class="btn small ghost" data-manage="${m.id}">Manage</button>`}</li>`).join("")}</ul>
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
        try { const r = await api("admin_broadcast", { title, body, link: $("#bcl", bg).value }); close(); toast(`Sent. ${r.push} by notification, ${r.emailed} by email, and it's on everyone's Today screen.`); K.meAt = 0; refreshMe(); }
        catch (e) { $("#bcsend", bg).disabled = false; toast(e.message); }
      };
    });
  }

  routes.activity = async arg => {
    if (!(await communityReady("Activity", "admin"))) return;
    if (!K.S.community.user.admin) return go("#/partners");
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
        ${r.quiet.length ? `<p class="small muted" style="margin-top:-4px">A short note from you can mean a lot. Check in sends it as a notification, or by email if that's all they have. After you send one, there's a week's wait before the next. The app also writes to people on its own after a week, two weeks, and a month away. The month email has a link to delete their account.</p><ul class="list">${r.quiet.map(q => `<li class="row between" style="gap:10px"><div class="grow"><b class="small">${esc(q.display)}</b> <span class="tiny muted">@${esc(q.username)}</span><div class="tiny muted">Last on ${esc(ago(q.last_seen))}</div>${q.auto ? `<div class="tiny muted">${q.autoN === 3 ? "App asked about keeping the account" : "App sent a nudge"} ${fmtDate(q.auto)}</div>` : ""}</div>${q.again ? notedTag(q) : q.push || q.email ? `<button class="btn small" data-checkin="${q.id}" data-name="${esc(q.display)}">Check in</button>` : `<span class="tiny muted" style="text-align:right;max-width:120px">No reminders or email yet</span>`}</li>`).join("")}</ul>` : `<p class="small muted" style="margin:0">Everyone's been on in the last two weeks.</p>`}</div>
      <p class="tiny muted">Counts are people and totals only. Nobody's weight, food, posts, or devotional reading shows by name here.</p>`;
    $$("[data-checkin]").forEach(b => b.onclick = () => checkIn(b));
    $$(".chart").forEach(c => { const tip = $(".ctip", c); $$(".bhit", c).forEach(g => { const show = () => { tip.textContent = g.dataset.tip; $$(".bhit.on", c).forEach(x => x.classList.remove("on")); g.classList.add("on"); }; g.addEventListener("mouseenter", show); g.addEventListener("click", show); }); });
  };
});
