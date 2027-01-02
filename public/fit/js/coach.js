// The coach's voice. Used by the app (notes after a workout, badge notes, Today cards) and by the
// server (reminders, emails), so both always sound like the same person.
// f is a set of facts about one person:
//   name, why, lost, streak, total, done, goal, next, mins, gap, faith, wins, n (days in), hard, rough
(function () {
  const pick = (list, seed) => { const ok = list.map(fn => fn()).filter(Boolean); return ok.length ? ok[Math.abs(Math.floor(seed || 0)) % ok.length] : null; };
  const lb = v => (Math.round(v * 10) / 10).toLocaleString("en-US");
  // Someone's why, trimmed to a short phrase that still reads naturally inside a sentence.
  const why = f => {
    const all = String(f.why || "").replace(/\s+/g, " ").trim();
    const tidy = t => t.trim().replace(/[.!?,;:]+$/, "");
    if (all.length <= 80) return tidy(all).length >= 3 ? tidy(all) : "";
    // Too long to quote whole: use the sentence that best says what they want, if one fits.
    const parts = all.split(/(?<=[.!?])\s*(?=[A-Z])/).map(tidy).filter(t => t.length >= 8 && t.length <= 80);
    const best = parts.find(t => /\b(want|to be|so I can|for my|be able)\b/i.test(t) && !/\breasons?\b/i.test(t)) || parts.find(t => !/\breasons?\b/i.test(t));
    return best || "";
  };
  const hi = f => (f.name ? ", " + f.name : "");
  const plural = (n, one, many) => (n === 1 ? one : many);

  const remind = (f, seed) => pick([
    () => [`Workout ${f.next} today${hi(f)}`, `About ${f.mins || 30} minutes. Every move has a video, so just press start and follow along.`],
    () => f.streak >= 2 && [`${f.streak} weeks strong`, `Today keeps it going. Workout ${f.next} is ready whenever you are.`],
    () => f.lost >= 5 && [`${lb(f.lost)} pounds and counting`, `That didn't happen by accident. Workout ${f.next} is on for today. Let's stack another good day.`],
    () => why(f) && [`Remember why you started`, `You said "${why(f)}." That's worth ${f.mins || 30} minutes today. Workout ${f.next} is ready.`],
    () => f.done > 0 && f.goal > f.done && [`${f.done} down, ${f.goal - f.done} to go`, `You're ${f.done} of ${f.goal} this week. Today's workout gets you closer.`],
    () => f.faith && [`Today's a workout day`, `"This is the day which the LORD hath made." Psalm 118:24. Claim some of it. Workout ${f.next} is ready.`],
    () => f.total > 0 && f.total <= 3 && [`You're just getting started`, `The first few workouts are the hardest to show up for. Show up for this one and you're building something.`],
    () => [`Ready to move${hi(f)}?`, `Short on time? The 10 minute version still counts, and it keeps the habit alive.`]
  ], seed);

  const evening = (f, seed) => pick([
    () => [`Still time today`, `No workout logged yet. Even 10 easy minutes before bed keeps the rhythm going.`],
    () => f.streak >= 2 && [`Protect the streak`, `${f.streak} weeks in a row. A short session tonight keeps it alive.`],
    () => [`Quick check in${hi(f)}`, `Already worked out? Log it so it counts. If not, the 10 minute version is right there.`],
    () => why(f) && [`One more nudge`, `You said "${why(f)}." Ten minutes tonight is a vote for that.`],
    () => f.faith && [`Finish the day strong`, `"Let us not be weary in well doing." Galatians 6:9. A short one still counts.`]
  ], seed);

  // For someone who built a plan and hasn't done anything with it yet. One note at each of these days, then no more.
  const FIRST_DAYS = [2, 5, 10, 20];
  const first = (f, n) => ({
    2: [`Your first workout's ready${hi(f)}`, `You don't have to do the whole thing. Open it, play the first video, and try one set. If that's all you've got today, finish there. It still counts.`],
    5: [`Got 10 minutes${hi(f)}?`, `Open your workout and tap "Short on time?" for a 10 minute version. Go easy and stop whenever you need to. If you're waiting on your doctor's okay, that comes first.`],
    10: f.faith ? [`Small starts count`, `"For who hath despised the day of small things?" Zechariah 4:10. Skip the workout if it feels like too much, and move for five minutes instead, on your feet or in a chair. Log it and you're on your way.`]
      : [`Small starts count`, `Skip the workout if it feels like too much, and move for five minutes instead, on your feet or in a chair. Log it and you're on your way.`],
    20: [`Your plan's still here${hi(f)}`, `This is the last note like this one. There's nothing to catch up on. Your plan's right where you left it, and if something in it isn't working for you, send Dave a note from Settings and tell him.`]
  })[n] || null;

  const missed = (f, seed) => pick([
    () => [`It's been ${f.gap} days${hi(f)}`, `No guilt here. Life gets full. The 10 minute version is the easiest way back in.`],
    () => f.lost >= 5 && [`Your ${lb(f.lost)} pounds still count`, `A few days off doesn't erase anything you've done. Pick up where you left off with a short one today.`],
    () => why(f) && [`Thinking about you`, `You started this for a reason: "${why(f)}." That reason hasn't gone anywhere, and neither have we.`],
    () => f.faith && [`Fresh start today`, `"His compassions fail not. They are new every morning." Lamentations 3:22 to 23. Today's a new one.`],
    () => f.faith && [`Back up again`, `"A just man falleth seven times, and riseth up again." Proverbs 24:16. Getting back up is the whole game.`],
    () => f.gap >= 10 && [`Start smaller than you think`, `After a break, go easy. Ten minutes today is a win, and the app will ease you back in.`],
    () => [`We saved your spot`, `Your plan is right where you left it. Open it up and do whatever you've got time for.`]
  ], seed);

  // For someone who hasn't opened the app in a week, then two weeks, then a month. One note each, then no more until they come back.
  // plan says whether they ever built one. The month note comes by email when it can, with a private link to delete the account.
  const away = (f, n, byMail) => ({
    1: [`We've missed you${hi(f)}`, f.plan
      ? `It's been a little while, and that's okay. There's nothing to catch up on. Your plan's right where you left it, so pick one small thing today. Even a ten minute walk gets you moving again.`
      : `It's been a little while, and that's okay. Your account's ready whenever you are. Answer a few quick questions and you'll have a plan that fits your body, your schedule, and the equipment you've got.`],
    2: [`Still in your corner${hi(f)}`, `${why(f) ? `You told us why you started: "${why(f)}." That still matters. ` : ""}If something got in the way, like pain, a busy stretch, or a plan that didn't fit, you can change it. Fewer days, shorter workouts, and easier moves all count. Start with whatever you can do today.`],
    3: byMail
      ? [`Do you want to keep your account${hi(f)}?`, `You haven't opened Renewed Strength in a month or more, so we wanted to check in.\n\nIf you'd like to keep going, we'd love to have you back. ${f.plan ? "Your plan and progress are" : "Your account is"} still here, and you can start small.\n\nIf you're finished with it, no hard feelings. We don't want to hold on to information you don't need us to have, so there's a link below to delete your account. If you don't do anything, it stays just as it is.`]
      : [`Your account's still here${hi(f)}`, `Come back anytime and start small. If you're finished with the app, you can delete your account under Settings, My account.`]
  })[n] || null;

  const weekly = (f, seed) => {
    if (f.done >= f.goal) return pick([
      () => [`You hit your goal this week${hi(f)}`, `${f.done} workouts. That's how change happens, one ordinary week at a time. Rest up for Monday.`],
      () => f.streak >= 2 && [`${f.streak} weeks in a row`, `Another full week. Plenty of people would've quit by now. You didn't.`],
      () => f.faith && [`Well done this week`, `${f.done} workouts. "Thou hast been faithful over a few things." Matthew 25:21. Rest well tonight.`],
      () => f.lost >= 5 && [`What a week`, `${f.done} workouts this week and ${lb(f.lost)} pounds down overall. Take a minute to be proud of that.`]
    ], seed);
    if (!f.done && f.moves > 0) return pick([
      () => [`You kept moving this week${hi(f)}`, `You logged ${f.moves} ${plural(f.moves, "walk or activity", "walks and activities")}. That's good for your heart. If you feel up to it, add one short strength workout next week.`],
      () => [`That movement counts`, `${f.moves} ${plural(f.moves, "time", "times")} this week, you got up and moved. Keep that going, and try one 10 minute workout when you're ready.`]
    ], seed);
    if (f.done > 0) return pick([
      () => [`Your week in review`, `${f.done} of ${f.goal} workouts. Every one counts. Pick your days for next week and go after it.`],
      () => [`Every workout counts`, `You showed up ${f.done} ${plural(f.done, "time", "times")} this week. Next week, aim for just one more.`],
      () => f.faith && [`Small steps count`, `"Who hath despised the day of small things?" Zechariah 4:10. ${f.done} ${plural(f.done, "workout", "workouts")} this week. Build on it.`]
    ], seed);
    return pick([
      () => [`New week tomorrow`, `This one didn't go to plan, and that's okay. Monday's a clean slate. Pick one day and start there.`],
      () => f.faith && [`A fresh week ahead`, `"He which hath begun a good work in you will perform it." Philippians 1:6. He's not done, and neither are you.`],
      () => why(f) && [`Still worth it`, `You told us why you started: "${why(f)}." A rough week doesn't change that. One workout this week is a great restart.`]
    ], seed);
  };

  // Somebody who's lifting gets told why the scale stalls, not just that it does.
  const stall = (f, seed) => pick([
    () => [`The scale's stuck. You're not.`, `Working muscles hold extra water while they repair, and that can hide what you're losing. Keep lifting. Open the app to see what's changed.`],
    () => [`Don't let the scale fool you${hi(f)}`, `It can't tell water and muscle from fat. Try a tape measure around your waist this week.`],
    () => f.faith && [`Don't grow weary`, `"Let us not be weary in well doing." Galatians 6:9. The scale's quiet right now, but the work you're putting in counts.`]
  ], seed);
  const plateau = (f, seed) => f.lift ? stall(f, seed) : pick([
    () => [`The scale's been stubborn`, `It happens to everyone, and it doesn't mean it isn't working. Keep showing up. Your body is still changing.`],
    () => [`Stalls are normal${hi(f)}`, `Weight often holds steady for a few weeks, then drops. Watch your other wins too: energy, sleep, how your clothes fit.`],
    () => f.wins > 0 && [`Look how far you've come`, `The scale's quiet lately, but you've logged ${f.wins} ${plural(f.wins, "win", "wins")} beyond it. Those are real. Add another this week.`],
    () => f.faith && [`Keep going`, `"In due season we shall reap, if we faint not." Galatians 6:9. Slow weeks are part of the harvest.`],
    () => [`Try one small change`, `When the scale stalls, small tweaks help: an extra walk, more water, or an earlier bedtime. Pick one for this week.`]
  ], seed);

  const ready = (f, seed) => pick([
    () => [`You're getting stronger${hi(f)}`, `Your last few workouts felt manageable. When you're ready, there's a next level waiting in the app.`],
    () => [`Ready for a little more?`, `Workouts that used to feel hard are getting easier. That's progress. Open the app to step it up.`],
    () => f.faith && [`Stronger than you were`, `"I can do all things through Christ which strengtheneth me." Philippians 4:13. You've earned the next step.`]
  ], seed);

  const tough = (f, seed) => pick([
    () => [`Yesterday was a tough one`, `That's okay. Hard days build you too. Go a little lighter next time and keep showing up.`],
    () => [`Proud of you for finishing`, `Rough workouts take grit. Ease off on the next one. Lighter weights are smart, not weak.`],
    () => f.faith && [`Strength in weakness`, `"My strength is made perfect in weakness." 2 Corinthians 12:9. Yesterday was hard. Rest up and come back easy.`]
  ], seed);

  const DAYS_TITLE = { 30: "One month in", 60: "Two months in", 90: "90 days in", 180: "Six months in", 365: "One year in", 730: "Two years in", 1095: "Three years in" };
  const daysIn = (f, seed) => {
    const t = (DAYS_TITLE[f.n] || `${f.n} days in`) + hi(f);
    const body = pick([
      () => f.total > 0 && `${f.total} ${plural(f.total, "workout", "workouts")} since you started${f.lost >= 3 ? ` and ${lb(f.lost)} pounds down` : ""}. Look at you go.`,
      () => why(f) && `When you started, you said "${why(f)}." ${f.days || f.n} days later, you're still at it.`,
      () => f.faith && `"Let us run with patience the race that is set before us." Hebrews 12:1. ${f.days || f.n} days of running it. Keep going.`,
      () => `${f.days || f.n} days ago you decided to start. Whatever the scale says, that decision is still paying off.`
    ], seed);
    return [t, body];
  };

  // The note on the screen right after someone logs a workout.
  const after = (f, seed) => {
    if (f.total === 1) return "Your very first workout is done. That's the hardest one, and you just did it.";
    if (f.rough || f.hard) return "That was a hard one, and you finished anyway. Next time, go a little lighter. Showing up matters more than going all out.";
    if (f.goal && f.done === f.goal) return `That's ${f.done} this week. You hit your goal, so anything else is a bonus.`;
    return pick([
      () => f.goal - f.done === 1 && `That's workout number ${f.total}. One more and you've hit your goal for the week.`,
      () => f.streak >= 2 && `That's workout number ${f.total}, and week ${f.streak} in a row. This is becoming who you are.`,
      () => f.lost >= 5 && `Workout number ${f.total}. With ${lb(f.lost)} pounds down, your body's noticing. Keep going.`,
      () => why(f) && `Workout number ${f.total}. You said "${why(f)}." Every one of these gets you closer.`,
      () => `That's workout number ${f.total}. Every one of them counts.`
    ], seed);
  };

  // A personal line under a badge someone just earned.
  const badge = (b, f, seed) => pick([
    () => why(f) && `You told us why you started: "${why(f)}." This is what getting there looks like.`,
    () => b.kind === "l" && `You did the work, and it shows. Take a second and let that sink in.`,
    () => b.kind === "c" && `That's a real share of the weight you started with, one ordinary day at a time.`,
    () => b.kind === "w" && `Every one of those was a choice to show up. Keep making it.`,
    () => (b.kind === "s" || b.kind === "p") && `Consistency beats intensity every time, and you're proving it.`,
    () => b.kind === "v" && `The scale only tells part of the story. These wins tell the rest.`,
    () => `Moments like this are worth celebrating. Well done.`
  ], seed);

  // Ready-made notes an admin can send someone who's gone quiet. n is their first name.
  const checkins = (n, faith) => [
    `Hey ${n}, I've been thinking about you. No pressure at all. Just wanted you to know you're missed and we're cheering for you.`,
    `Hi ${n}! Haven't seen you in the app for a bit. Hope you're doing well. Even one short workout this week would be a great restart.`,
    `Hey ${n}, how's it going? If something about the plan isn't working for you, tell me and we'll figure it out together.`,
    `${n}, progress isn't about being perfect. It's about coming back. Today's a great day for it, and I'm in your corner.`,
    faith ? `${n}, praying for you this week. Whatever's going on, you don't have to have it all together to come back. We're glad you're part of this.` : null
  ].filter(Boolean);

  globalThis.Coach = { remind, evening, missed, away, first, FIRST_DAYS, weekly, plateau, ready, tough, daysIn, after, badge, checkins, why, DAYS_IN: [30, 60, 90, 180, 365, 730, 1095] };
})();
