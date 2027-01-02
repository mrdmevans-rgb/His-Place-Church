/* Renewed Strength: partners, the forum, groups, challenges, walks, devotionals, and stories. app.js asks for this file after the first screen is up, or right away if somebody opens one of these pages.
   K is what app.js shares. Things that change while the app runs, like K.S, are read from K each time. */
RS_PART("people", 122, K => {
  "use strict";
  const {
    APP, app, save, esc, $, $$, todayISO, fmtDate, ago, colorFor, I, toast, modal, dailyDevo, verseCard, strengthCount, isoOf, confetti, inviteModal,
    routes, go, render, simple, header, lostLb, logActivity, api, isApproved, communityReady, loadPartners, avatar, partnerRow, bindPartnerButtons,
    skel, emptyBox, ytId, METRIC, MIN_PER_MILE, JOURNEYS, placeJourneys, challengeCard, walkDate, walkTime, track, SITE_URL, shareText, bindDevoShare,
    buzz, joinedAsk
  } = K;

  routes.community = async gid => {
    if (!(await communityReady("Groups", "community"))) return;
    if (gid) return groupView(Number(gid));
    try {
      const { groups } = await api("my_groups");
      if (groups.length === 1 && !sessionStorage.getItem("stayList")) return go("#/community/" + groups[0].id);
      app.innerHTML = `${header("Groups", "Signed in as " + K.S.community.user.display)}${commTabs("community")}
        ${verseCard(Faith.pick("community"), "Better together")}
        <div class="card"><h3>Your groups</h3><ul class="list">${groups.length ? groups.map(g => `<li><a class="row between" style="color:inherit;text-decoration:none" href="#/community/${g.id}"><div><b>${esc(g.name)}</b><div class="small muted">${g.members} member${g.members > 1 ? "s" : ""}</div></div><span class="muted">Open</span></a></li>`).join("") : `<li class="small muted">You're not in a group yet. Start one and invite a friend, your small group, or your spouse, or join one with an invite code.</li>`}</ul></div>
        <div class="row"><button class="btn primary grow" id="cg">Start a group</button><button class="btn grow" id="jg">Join with code</button></div>`;
      $("#cg").onclick = () => modal(`<h2>Start a group</h2><label class="field"><span>Group name</span><input type="text" id="gn" maxlength="50" placeholder="Tuesday Men's Group, The Smiths..."></label><label class="field"><span>My weekly goal (check ins per week)</span><input type="number" id="gg" min="1" max="7" value="${K.S.plan ? K.S.plan.strengthDays + K.S.plan.moveDays : 3}"></label><button class="btn primary block" id="gs">Create</button>`, (bg, close) => {
        $("#gs", bg).onclick = async () => { try { const { group } = await api("create_group", { name: $("#gn", bg).value, weekly_goal: Number($("#gg", bg).value) }); close(); go("#/community/" + group.id); } catch (e) { toast(e.message); } };
      });
      $("#jg").onclick = () => joinModal();
    } catch (e) { app.innerHTML = `${header("Community")}<div class="card">${esc(e.message)}</div>`; }
  };

  function joinModal() {
    modal(`<h2>Join a group</h2><label class="field"><span>Invite code</span><input type="text" id="jc" maxlength="8" autocapitalize="characters" placeholder="ABC123" style="text-transform:uppercase;letter-spacing:.2em"></label><label class="field"><span>My weekly goal (check ins per week)</span><input type="number" id="jgg" min="1" max="7" value="${K.S.plan ? K.S.plan.strengthDays + K.S.plan.moveDays : 3}"></label><button class="btn primary block" id="js">Join</button>`, (bg, close) => {
      $("#js", bg).onclick = async () => { try { const { group } = await api("join_group", { code: $("#jc", bg).value, weekly_goal: Number($("#jgg", bg).value) }); close(); toast("Welcome to " + group.name); go("#/community/" + group.id); } catch (e) { toast(e.message); } };
    });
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

  const commTabs = on => simple() ? "" : `<div class="seg commtabs">${[["partners", "Partners"], ["challenges", "Challenges"], ["forum", "Forum"], ["community", "Groups"]]
    .map(([r, l]) => `<a href="#/${r}" class="${r === on ? "on" : ""}">${l}</a>`).join("")}</div>`;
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
    $("#padd").onclick = async () => { const n = $("#pu").value.trim(); if (!n) return toast("Enter their username."); try { const r = await api("partner_request", { username: n }); toast("Request sent to " + r.display + "."); K.partnersAt = 0; render(); } catch (e) { toast(e.message); } };
    $$("[data-acc]").forEach(b => b.onclick = async () => { try { await api("partner_respond", { id: b.dataset.acc, accept: true }); toast("You're partners now."); K.partnersAt = 0; render(); } catch (e) { toast(e.message); } });
    $$("[data-dec]").forEach(b => b.onclick = async () => { try { await api("partner_respond", { id: b.dataset.dec, accept: false }); K.partnersAt = 0; render(); } catch (e) { toast(e.message); } });
    $$("[data-cancel]").forEach(b => b.onclick = async () => { try { await api("partner_end", { id: b.dataset.cancel }); K.partnersAt = 0; render(); } catch (e) { toast(e.message); } });
    if ($("#pinv")) $("#pinv").onclick = inviteModal;
    if ($("#mcancel")) $("#mcancel").onclick = async () => { try { await api("match_cancel"); K.partnersAt = 0; render(); } catch (e) { toast(e.message); } };
    if ($("#mask")) $("#mask").onclick = () => modal(`<h2>Find me a partner</h2><p class="small muted">Dave or another admin will pair you with a person who's a good fit. They'll see your display name and how your week is going, never your weight.</p>
      <label class="field"><span>Anything that would help us choose? (optional)</span><textarea id="mnote" maxlength="200" placeholder="I'm just starting out. Mornings work best for me."></textarea></label>
      <button class="btn primary block" id="mgo">Ask for a partner</button>`, (bg, close) => {
      $("#mgo", bg).onclick = async () => { try { await api("match_ask", { note: $("#mnote", bg).value.trim() }); close(); toast("Got it. We'll find you someone."); K.partnersAt = 0; render(); } catch (e) { toast(e.message); } };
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
    $("#pend").onclick = async () => { if (!confirm(`End your partnership with ${pt.user.display}? You can always add each other again.`)) return; try { await api("partner_end", { id }); K.partnersAt = 0; go("#/partners"); } catch (e) { toast(e.message); } };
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

  const devoBody = d => d.body.split(/\n{2,}/).map(p => `<p>${esc(p).replace(/\n/g, "<br>")}</p>`).join("");
  function devoForm(d = {}) {
    modal(`<h2>${d.id ? "Edit devotional" : "Write a devotional"}</h2><p class="small muted">It shows on everyone's Today screen for two weeks, and people with reminders on get a notification.</p>
      <label class="field"><span>Title</span><input type="text" id="dvt" maxlength="120" value="${esc(d.title || "")}" placeholder="Week 3: when it's hard to show up"></label>
      <label class="field"><span>Message</span><textarea id="dvb" maxlength="6000" rows="9">${esc(d.body || "")}</textarea></label>
      <label class="field"><span>YouTube video link (optional)</span><input type="url" id="dvv" maxlength="300" value="${esc(d.video || "")}" placeholder="https://youtu.be/..."></label>
      <button class="btn primary block" id="dvs">${d.id ? "Save changes" : "Post it"}</button>`, (bg, close) => {
      $("#dvs", bg).onclick = async () => { try { await api("admin_devotion_save", { id: d.id, title: $("#dvt", bg).value, body: $("#dvb", bg).value, video: $("#dvv", bg).value.trim() }); K.devoCache = null; close(); toast(d.id ? "Saved." : "Posted. It's on everyone's Today screen."); routes.devotions(location.hash.split("/")[2]); } catch (e) { toast(e.message); } };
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
    const back = K.S.profile ? "#/today" : "#/welcome";
    const visitor = !K.S.accepted ? `<div class="card glow"><h3>Want one of these every day?</h3><p class="small">Renewed Strength is a free fitness coach for beginners from His Place Church. A plan built for you, short devotionals, and people cheering you on.</p><a class="btn primary block" href="#/welcome">Take a look</a></div>` : "";
    const top = `${header("Devotionals", "Faith for the journey", { back })}${daily}${K.S.profile && K.S.settings.faith !== false ? `<div class="card"><h3>Prayer walk</h3><p class="small muted">Walk, roll, or sit while a short prayer prompt comes every few minutes. Choose 10 to 30 minutes.</p><a class="btn block" href="#/prayerwalk">Take a prayer walk</a></div>` : ""}${visitor}`;
    if (!K.S.settings.faith) app.innerHTML = `${header("Devotionals", "Faith for the journey", { back: "#/today" })}<div class="banner info small">Daily scripture is turned off. <a href="#/settings">Turn it on in Settings</a> to see a devotional here and on your Today screen.</div>`;
    else app.innerHTML = top + (K.S.community.token ? `<p class="lbl">New devotionals</p>${skel(2)}` : "");
    bindDevoShare();
    if (!K.S.community.token) return;
    let r; try { r = await api("devotions"); } catch (e) { if (location.hash.startsWith("#/devotions")) app.innerHTML = (K.S.settings.faith ? top : header("Devotionals", "", { back: "#/today" })) + `<p class="lbl">New devotionals</p><div class="card small muted">${esc(navigator.onLine ? e.message : "You're offline. Posts from the church show up here when you're back online.")}</div>`; return; }
    if (!location.hash.startsWith("#/devotions")) return;
    r.devotions = Array.isArray(r.devotions) ? r.devotions : [];
    if (r.devotions[0]) { K.S.settings.devoSeen = r.devotions[0].id; save(false); }
    app.innerHTML = (K.S.settings.faith ? top : `${header("Devotionals", "Faith for the journey", { back: "#/today" })}`) + `
      ${r.admin || r.devotions.length ? `<p class="lbl">New devotionals</p>` : ""}
      ${r.admin ? `<button class="btn primary block" id="dvnew" style="margin-bottom:14px">${I.plus} Write a devotional</button>` : ""}
      ${r.devotions.map((d, i) => `<div class="card devo"><div class="vlabel">${new Date(d.created * 1000).toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" })}${d.by ? ", " + esc(d.by) : ""}</div><h2>${esc(d.title)}</h2>
        ${ytId(d.video) ? `<div class="video-frame" style="margin:10px 0"><iframe src="https://www.youtube-nocookie.com/embed/${ytId(d.video)}?rel=0&playsinline=1" title="${esc(d.title)}" ${i ? 'loading="lazy"' : ""} allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>` : ""}
        <div class="postbody">${devoBody(d)}</div><div class="row tools"><button class="btn small ghost" data-cshare="${d.id}">${I.share} Share</button>${r.admin ? `<button class="btn small ghost" data-dved="${d.id}">Edit</button><button class="btn small ghost danger" data-dvdel="${d.id}">Delete</button>` : ""}</div></div>`).join("")}`;
    bindDevoShare();
    $$("[data-cshare]").forEach(b => b.onclick = () => { const d = r.devotions.find(x => String(x.id) === b.dataset.cshare); if (d) shareText(`${d.title}\n\n${d.body.length > 400 ? d.body.slice(0, 400).replace(/\s+\S*$/, "") + "..." : d.body}\n\nFrom Renewed Strength at His Place Church: ${SITE_URL}#/devotions`, d.title); });
    if ($("#dvnew")) $("#dvnew").onclick = () => devoForm();
    $$("[data-dved]").forEach(b => b.onclick = () => devoForm(r.devotions.find(d => String(d.id) === b.dataset.dved)));
    $$("[data-dvdel]").forEach(b => b.onclick = async () => { if (!confirm("Delete this devotional?")) return; try { await api("admin_devotion_delete", { id: b.dataset.dvdel }); K.devoCache = null; routes.devotions(arg); } catch (e) { toast(e.message); } });
  };

  function startForm(c, today) {
    const next = new Date(today + "T12:00:00"); next.setDate(next.getDate() + 1);
    modal(`<h2>Start ${esc(c.title)}</h2><p class="small muted">${c.people} ${c.people === 1 ? "person is" : "people are"} in. Others can still join after it starts.</p>
      <div class="twocol"><label class="field"><span>First day</span><input type="date" id="sts" min="${today}" value="${isoOf(next)}"></label><label class="field"><span>How many days</span><input type="number" id="std" min="7" max="366" inputmode="numeric" value="${c.days}"></label></div>
      <p class="small" id="ste"></p>
      <button class="btn primary block" id="stgo">Start it and tell everyone</button><p class="tiny muted" style="margin:8px 0 0">Everyone with reminders on hears about it as soon as you tap this.</p>`, (bg, close) => {
      const show = () => { const v = $("#sts", bg).value, n = Number($("#std", bg).value); if (!v || !(n >= 7)) return $("#ste", bg).textContent = ""; const e = new Date(v + "T12:00:00"); e.setDate(e.getDate() + n - 1); $("#ste", bg).textContent = `The last day is ${fmtDate(isoOf(e))}.`; };
      $("#sts", bg).onchange = $("#std", bg).oninput = show; show();
      $("#stgo", bg).onclick = async e => { const b = e.currentTarget, start = $("#sts", bg).value, days = Number($("#std", bg).value); if (!start) return toast("Pick a start date."); if (!(days >= 7 && days <= 366)) return toast("Pick 7 to 366 days."); b.disabled = true;
        try { await api("admin_challenge_start", { id: c.id, start, days }); close(); K.chCache = null; confetti(); toast(start === today ? "It's on. Everyone with reminders on just heard." : `It's set for ${fmtDate(start)}. Everyone with reminders on just heard.`); routes.challenges(); } catch (x) { b.disabled = false; toast(x.message); } };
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
      $("#chsave", bg).onclick = async () => { try { await api("admin_challenge_save", { id: c.id, journey: $("#chj", bg).value, title: $("#cht", bg).value, metric: $("#chm", bg).value, goal: $("#chg", bg).value, start: $("#chs", bg).value, end: $("#che", bg).value, body: $("#chb", bg).value, waiting: wait() ? 1 : 0, days: $("#chdays", bg).value, want: $("#chwant", bg).value }); close(); K.chCache = null; toast(c.id ? "Saved." : wait() ? "It's up. Everyone with reminders on just got asked." : "It's live. Everyone with reminders on just heard about it."); routes.challenges(); } catch (e) { toast(e.message); } };
    });
  }

  routes.challenges = async () => {
    if (!(await communityReady("Challenges", "challenges"))) return;
    let r; try { r = await api("challenges"); } catch (e) { app.innerHTML = `${header("Challenges")}${commTabs("challenges")}<div class="card">${esc(e.message)}</div>`; return; }
    const live = r.challenges.filter(c => c.end >= r.today), past = r.challenges.filter(c => c.end < r.today);
    app.innerHTML = `${header("Challenges", "Stronger together")}${commTabs("challenges")}${walkLink}
      ${r.admin ? `<button class="btn primary block" id="chnew" style="margin-bottom:14px">${I.plus} Start a challenge</button>` : ""}
      ${live.length ? live.map(c => challengeCard(c, r.today)).join("") : `<div class="card"><h3>No challenge running right now</h3><p class="small muted" style="margin:0">${r.admin ? "When the church is ready, start one here. Everyone who joins adds to one shared total." : "When the church starts one, it'll show up here and you'll get a heads up if reminders are on."}</p></div>`}
      ${live.some(c => !c.waiting) && !K.S.mile && strengthCount() < 3 ? `<button class="card tight gtrow" data-gt="mile" style="--hue:var(--h-green)"><span class="pic">${I.walk}</span><span class="grow"><b>New to this?</b><span class="tiny muted">Start with short, easy walks. Every minute counts.</span></span><i class="chev"></i></button>` : ""}
      ${past.length ? `<p class="lbl">Recently finished</p>${past.map(c => challengeCard(c, r.today)).join("")}` : ""}
      <p class="tiny muted">Challenges count what you log in the app between the start and end dates. Only the group total and your own part show. Nobody sees anyone else's numbers.</p>`;
    if ($("#chnew")) $("#chnew").onclick = () => challengeForm();
    $$("[data-chjoin]").forEach(b => b.onclick = async () => { try { await api("challenge_join", { id: b.dataset.chjoin }); K.chCache = null; confetti(); routes.challenges(); const w = r.challenges.some(c => String(c.id) === b.dataset.chjoin && c.waiting); if (!(await joinedAsk())) toast(w ? "You're in. Watch for the start date." : "You're in. Everything you log counts toward the church total."); } catch (e) { toast(e.message); } });
    $$("[data-chleave]").forEach(b => b.onclick = async () => { if (!confirm("Leave this challenge?")) return; try { await api("challenge_leave", { id: b.dataset.chleave }); K.chCache = null; routes.challenges(); } catch (e) { toast(e.message); } });
    $$("[data-chstart]").forEach(b => b.onclick = () => startForm(r.challenges.find(c => String(c.id) === b.dataset.chstart), r.today));
    $$("[data-ched]").forEach(b => b.onclick = () => challengeForm(r.challenges.find(c => String(c.id) === b.dataset.ched)));
    $$("[data-chdel]").forEach(b => b.onclick = async () => { if (!confirm("Delete this challenge for everyone?")) return; try { await api("admin_challenge_delete", { id: b.dataset.chdel }); K.chCache = null; routes.challenges(); } catch (e) { toast(e.message); } });
    placeJourneys(app);
  };

  const walkLink = `<a class="card tight row between wklink" href="#/walks"><span class="wkic">${I.walk}</span><span class="grow"><b>Walk together</b><span class="tiny muted" style="display:block">Meet up in person</span></span><i class="chev"></i></a>`;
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
    let r; try { r = await api("walks"); K.wkCache = r; K.wkAt = Date.now(); } catch (e) { app.innerHTML = `${top}<div class="card">${esc(e.message)}</div>`; return; }
    app.innerHTML = `${top}${r.admin ? `<button class="btn primary block" id="wknew" style="margin-bottom:14px">${I.plus} Plan a walk</button>` : ""}
      ${r.walks.length ? r.walks.map(w => walkCard(w, r.admin)).join("") : `<div class="card"><h3>No walks planned yet</h3><p class="small muted" style="margin:0">${r.admin ? "Pick a time and a place, and everyone hears about it." : "When one's on the calendar, it'll show up here. You'll get a heads up too if reminders are on."}</p></div>`}
      <p class="tiny muted">Go at your own pace, and bring water. Approved members can see where the walk is and who's coming.</p>`;
    if ($("#wknew")) $("#wknew").onclick = () => walkForm();
    $$("[data-wkgo]").forEach(b => b.onclick = async () => { const on = b.dataset.on !== "1"; b.disabled = true; try { await api("walk_go", { id: Number(b.dataset.wkgo), on }); K.wkCache = null; if (on) { confetti(); buzz(30); } toast(on ? "See you there." : "Thanks for letting us know. Catch the next one."); routes.walks(); } catch (e) { b.disabled = false; toast(e.message); } });
    $$("[data-wklog]").forEach(b => b.onclick = () => logActivity());
    $$("[data-wked]").forEach(b => b.onclick = () => walkForm(r.walks.find(w => String(w.id) === b.dataset.wked)));
    $$("[data-wkoff]").forEach(b => b.onclick = async () => { if (!confirm("Call off this walk? Everyone who's coming gets told.")) return; try { await api("admin_walk_cancel", { id: Number(b.dataset.wkoff) }); K.wkCache = null; toast("Called off. We let them know."); routes.walks(); } catch (e) { toast(e.message); } });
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
        try { await api("admin_walk_save", { id: w.id, title: $("#wkt", bg).value, place: $("#wkp", bg).value, note: $("#wkn", bg).value, at: at.toISOString(), tz }); K.wkCache = null; close(); toast(w.id ? "Saved." : "It's posted. Everyone with reminders on just heard about it."); routes.walks(); } catch (e) { b.disabled = false; toast(e.message); }
      };
    });
  }

  // ---------- Member stories ----------
  const storyBody = t => String(t).split(/\n{2,}/).map(p => `<p>${esc(p).replace(/\n/g, "<br>")}</p>`).join("");
  function storyItem(s) { return `<div class="card tstory"><div class="postbody">${storyBody(s.body)}</div><div class="row between small" style="margin-top:6px"><b>${s.name ? esc(s.name) : "A Renewed Strength member"}</b>${s.lost ? `<span class="pill green">${s.lost} lb down</span>` : ""}</div></div>`; }
  routes.stories = async () => {
    const back = K.S.profile ? "#/today" : "#/welcome";
    app.innerHTML = `${header("Their stories", "Real people, real progress", { back })}${skel()}`;
    let r; try { r = await api("stories"); } catch (e) { app.innerHTML = `${header("Their stories", "", { back })}<div class="card">${esc(navigator.onLine ? e.message : "You're offline. Stories need an internet connection.")}</div>`; return; }
    const can = K.S.community.token && isApproved();
    app.innerHTML = `${header("Their stories", "Real people, real progress", { back })}
      <a class="card storyteaser" href="#/story"><div class="grow"><b>How it started</b><p class="small muted" style="margin:4px 0 0">Dave's story, from 557 pounds to 282.</p></div><span class="small" style="color:var(--blue)">Read</span></a>
      ${can ? `<button class="btn primary block" id="tsnew" style="margin-bottom:14px">${I.plus} Share my story</button>` : K.S.community.token ? "" : `<div class="banner info small">Members can share their own story once their account is approved.</div>`}
      ${r.stories.length ? r.stories.map(storyItem).join("") : `<div class="card"><h3>The first stories are being written</h3><p class="small muted" style="margin:0">As members share how it's going, their stories will show up here to encourage the next person.</p></div>`}`;
    if ($("#tsnew")) $("#tsnew").onclick = storyForm;
  };

  async function storyForm() {
    let mine = []; try { mine = (await api("story_mine")).stories; } catch (e) { }
    const lost = lostLb();
    modal(`<h2>Share your story</h2><p class="small muted">What was life like before? What made you start? What's changed? Your story could be the reason someone else begins. Dave or another admin reads each one before it goes up.</p>
      <label class="field"><span>Your story</span><textarea id="tsb" maxlength="2000" rows="8" placeholder="I started because..."></textarea></label>
      <label class="field"><span>Pounds lost so far (optional)</span><input type="number" id="tsl" min="0" max="999" inputmode="numeric" value="${lost > 0 ? lost : ""}"></label>
      <label class="check"><input type="checkbox" id="tsn" checked><span>Show my name (${esc((K.S.community.user || {}).display || "")}). Uncheck to post as "A Renewed Strength member."</span></label>
      <button class="btn primary block" id="tss">Send it for review</button>
      ${mine.length ? `<p class="lbl" style="margin-top:16px">Your stories</p><ul class="list">${mine.map(s => `<li class="row between"><div class="grow"><span class="pill ${s.status === "approved" ? "green" : s.status === "pending" ? "gold" : ""}">${s.status === "approved" ? "Posted" : s.status === "pending" ? "Waiting for review" : "Not posted"}</span><div class="small clamp" style="margin-top:4px">${esc(s.body.slice(0, 120))}</div></div><button class="btn small ghost" data-tsdel="${s.id}">Delete</button></li>`).join("")}</ul>` : ""}`, (bg, close) => {
      $("#tss", bg).onclick = async () => { try { await api("story_submit", { body: $("#tsb", bg).value, lost: $("#tsl", bg).value, show_name: $("#tsn", bg).checked }); close(); toast("Thank you. It'll show up once it's been reviewed."); } catch (e) { toast(e.message); } };
      $$("[data-tsdel]", bg).forEach(b => b.onclick = async () => { if (!confirm("Delete this story?")) return; try { await api("story_delete", { id: b.dataset.tsdel }); close(); toast("Deleted."); } catch (e) { toast(e.message); } });
    });
  }
});
