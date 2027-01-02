// FORGE: coaching wording (v0.55)
// ============================================
// Every word the coaching pop-ups and the welcome-back card show lives here,
// so wording can change without touching js/app.js. Approved by Jonny on
// Dec 19, 2026 from the mockup (forge/coaching-copy.md in the project files).
// Rules: no em dashes, never a count of days away, suggest only (the lifter
// always chooses). Weights come in already formatted with their unit
// ("195 lb", "BW+25 lb").

const COACH_TEXT = {

  // ----- The tour (v0.73): "Would you like us to show you around?" (Jonny, Dec 19)
  // A made-up lifter, three months in. The strip on top says one short line: two
  // lines at most at 320 wide. The sample's results are made up and never a
  // claim. Words for features that aren't built yet stay out (see BEATS). -----
  tour: {
    offer: {
      tag: 'New here?', title: 'Would you like us to show you around?',
      body: 'About a minute, with a made-up lifter three months in. You do the tapping. Nothing is saved.',
      yes: 'Show me around', no: 'Set up my plan', noOwn: 'Not now', note: 'It\u2019s in Settings any time.', wait: 'Getting it ready'
    },
    noSignal: 'The tour didn\u2019t load', noSignalBody: 'It needs a signal the first time. Try again in a moment, or find it later in Settings, under Help and privacy.',
    noRoom: 'The tour can\u2019t open on this device',
    where: (n, of) => `Sample \u00b7 ${n} of ${of}`,
    next: 'Next', leave: 'Leave the tour',
    lost: 'Look around all you like. Next picks the tour back up.',
    up: 'Two good weeks at 135. Take the step up?',
    tips: 'Not sure how? Tap Tips.',
    tipsOpen: 'Every move has one of these. Tap Next.',
    set: 'Tap Save set. RPE 7-8 means 2 or 3 reps left.',
    add: 'We filled in the other sets. Want one more? Tap Add a set.',
    trend: 'Tap Trend to see three months.',
    trendRec: 'A new record. Tap Trend to see the climb.',
    trendOpen: '95 lb to 135, one step at a time.',
    swap: 'Next move. Bench taken? Tap Swap.',
    swapOpen: 'Same muscles, different move. Pick one.',
    swapHow: 'Just today, or from now on.',
    swapped: 'Swapped. Undo is under its name.',
    turn: {
      tag: 'Your turn', title: 'That lifter was made up. You\u2019re not.',
      body: 'Your weights, your plan, your own line going up. None of the sample comes with you.',
      look: 'Pick your look', fresh: 'Set up my plan', own: 'Back to my workouts', stay: 'Keep looking around'
    },
    again: {
      btn: 'Show me around', help: 'A one-minute tour with a made-up lifter. Your own workouts aren\u2019t touched.',
      busy: 'Finish your workout first', busyBody: 'The tour will be here when you\u2019re done.'
    },
    // ----- Looking around the sample without the strip -----
    sample: {
      pill: 'Sample', line: 'Made-up workouts',
      go: (own) => own ? 'Back to mine' : 'Start my own',
      title: 'Done looking around?', no: 'Keep looking',
      fresh: 'The sample goes away and FORGE opens ready for you. None of it ends up in your workouts.',
      own: 'The sample goes away. Your own workouts are just as you left them.',
      settings: 'This lifter and these workouts are made up. Nothing you do here is saved, and it all goes away when you leave or close FORGE.',
      data: 'Backing up and restoring wait until you\u2019re out of the sample, so made-up workouts never mix with yours.'
    }
  },

  // ----- Change order (v0.66): under the main lift, once something meant for
  // later is in front of it. A note, never a block. -----
  order: {
    how: 'Drag the dots to move an exercise, or tap them for up and down.',
    main: 'Main lift. It goes best early, while you\u2019re fresh.'
  },

  // ----- Swap a move (v0.70). The line beside each move is in js/swaps.js. -----
  swap: {
    hint: 'Tap a move to swap it.',
    close: 'These train the same muscles, closest first.',
    near: 'Nothing in FORGE matches this one exactly. These come nearest.',
    none: 'Nothing else in FORGE trains this the same way. Pick any move, or leave it as it is.',
    yours: 'The one in your plan',
    last: (what) => `Your last time: <span class="nb">${what}</span>`,
    first: 'New to you',
    today: (n) => `${n} ${n === 1 ? 'set' : 'sets'} done today`,
    // ----- one move, before it goes in -----
    newWeight: 'Yours to set. It\u2019s your first time on this one',
    sameWeight: (w) => `${w}, like your last time`,
    workedOut: (w) => `${w}, worked out from your last time`,
    bodyLast: (reps) => `Body weight. Last time ${reps}`,
    todayWeight: (w) => `${w}, like your last set today`,
    bodyToday: (reps) => `Body weight. ${reps} ${reps === 1 ? 'rep' : 'reps'} on your last set today`,
    timed: 'This one is timed, not counted.',
    counted: 'This one counts reps, not time.',
    oneSide: (each) => `One ${each} at a time. A set is both.`,
    bothSides: 'Both sides at once.',
    keep: (days) => `From now on means ${days}.`,
    has: (days, n) => `${days} already ${n === 1 ? 'has it, so that one stays as it is' : 'have it, so those stay as they are'}.`,
    where: 'You can undo it in Settings, under Plan.',
    // ----- once it is in -----
    inToday: 'In just for today',
    inKept: 'In from now on',
    inFor: (how, was) => `${how}, for ${was}`,
    back: (name) => `${name} is back`,
    cut: (done, of) => `${done} of ${of} sets, then swapped`,
    // ----- off the plan -----
    offTitle: (name) => `Take ${name} off?`,
    offBody: (days) => `It leaves ${days}. Everything you logged on it stays, and you can put it back in Settings, under Plan.`,
    lastTitle: 'This one has to stay',
    lastBody: 'A workout needs at least one move at every length. Swap it for another one instead.',
    noSwaps: 'None. A move you swap from now on shows up here.',
    // ----- skipped again: n workouts in a row, today\u2019s included -----
    skip: {
      tag: 'Just an idea',
      title: 'Want a different move here?',
      body: (name, n, day) => `${name} has been skipped ${['', '', 'two', 'three', 'four', 'five'][n] || 'several'} ${day} workouts in a row. That\u2019s fine. Another move can train the same muscles.`,
      swap: 'See other moves',
      off: 'Take it off my plan',
      keep: 'Just skip it today'
    }
  },

  // ----- Your own moves: what FORGE can and can\u2019t do for one -----
  own: {
    yours: 'This one is yours.',
    missing: 'FORGE has no figure or form steps for it.',
    coached: 'It still keeps your last time, best set and history, tells you when to go up or ease off, and times your rest.',
    tracked: 'It still keeps your last time, best set and history, and times your rest. It won\u2019t tell you when to go up on this one.',
    cardio: 'It keeps your last entry and fills it in next time. Cardio has no records or chart.',
    none: 'You deleted this move. What you log today is still saved.',
    noMatch: 'You made this one, so FORGE can\u2019t match it to another. Pick any move.',
    measured: 'This one goes by distance, not reps.',
    best: (what) => `Your best set: <span class="nb">${what}</span>`,
    keep: (day) => `From now on means every ${day}. You can undo it in Settings, under Plan.`,
    locked: 'You\u2019ve logged it this way, so this part stays and your numbers keep their meaning.',
    removeTitle: (name) => `Remove ${name}?`,
    removeBody: 'It leaves your lists and your workouts. Every set you logged stays in your history and records, and you can bring it back from Add exercise.',
    removeNew: 'You haven\u2019t logged it yet, so nothing is lost.',
    noMoves: 'None yet. Tap Add exercise during a workout to make one.'
  },

  // ----- 1. Welcome back: on opening the app after time away -----
  welcome: {
    tag: 'Welcome back',
    title: 'Good to see you',
    body1: 'Coming back is the hardest rep there is, and you just did it.',
    body2: 'Your weights are right where you left them. Start there. If your first two sets come up short, you\u2019ll get the option to ease in.',
    next: (day, min) => `Up next \u00b7 ${day}${min ? ` \u00b7 ~${min} min` : ''}`,
    go: 'Let\u2019s go'
  },

  // ----- A workout left open: on coming back hours after the last set (v0.61.3) -----
  stale: {
    tag: 'Still open',
    title: 'Done with this one?',
    body: (day, date, time) => `Your last set of ${day} was ${date} at ${time}.`,
    finish: (time) => `Finish it at ${time}`,
    finishSub: (date) => `Saves it for ${date}, without the hours since`,
    keep: 'Keep going',
    keepSub: 'The time away isn\u2019t counted'
  },

  // ----- 2. Two working sets well short: suggest down (v0.66.2) -----
  down: {
    tag: 'Two sets in',
    title: 'Want to ease in?',
    // a, b: the reps of both sets. weight: '' on body weight. bar: a barbell move.
    body: (a, b, lo, hi, weight, bar) => `${a === b ? `${a} reps on both sets` : `${a} and ${b} reps`}${weight ? ` at ${weight}` : ''}. The goal is ${hi > lo ? `${lo} to ${hi}` : lo}. Some days ${weight ? `the ${bar ? 'bar' : 'weight'} is` : 'are'} just heavier. Pick one for the rest of this exercise, or keep going as planned.`,
    lighter: (to) => `Drop to ${to}`,
    // kind: 'bar', 'dumbbells', 'added' or 'assist' (dips, pull-ups) or anything else
    lighterSub: (target, kind) => `Same ${target} reps, ${kind === 'bar' ? 'lighter bar' : kind === 'dumbbells' ? 'lighter dumbbells' : kind === 'added' ? 'less added weight' : kind === 'assist' ? 'more assist' : 'lighter weight'}`,
    fewerReps: (reps) => `Aim for ${reps} reps`,
    fewerRepsSub: (weight) => weight ? `Stay at ${weight}` : 'Same sets',
    fewerSets: (n, of) => `Do ${n} sets, not ${of}`,
    fewerSetsSub: 'Same weight and reps',
    why: 'Clean reps at a lighter weight build more than grinding out misses, and they\u2019re how you work back up.',
    keep: (weight, target) => weight ? `Keep ${weight} \u00d7 ${target}` : `Keep ${target} reps`
  },

  // ----- 3. Two sessions on target: suggest up (ACSM 2-for-2) -----
  up: {
    tag: 'Ready for more',
    title: 'Time to add weight',
    // at: "at 5 reps", only when the move was also run at other reps in between
    // (v0.70.2), because "in a row" would be wrong then. Empty otherwise.
    lead: (at) => at ? `Your last two sessions ${at}, you hit` : 'Two sessions in a row you hit',
    body: (reps, weight, at) => `${COACH_TEXT.up.lead(at)} all ${reps} reps on every set at ${weight}. That\u2019s the signal.`,
    bodyRange: (top, weight, at) => `${COACH_TEXT.up.lead(at)} ${top} on every set at ${weight}. That\u2019s the signal.`,
    // v0.60: the offer came from the top set, with lighter sets after it.
    bodyTop: (reps, weight, at) => `${COACH_TEXT.up.lead(at)} ${reps} reps at ${weight}, your heaviest set. That\u2019s the signal.`,
    bodyTopStrength: (reps, at) => `${COACH_TEXT.up.lead(at)} ${reps} reps at body weight, your heaviest set. On a strength day, the next step is a little weight, not more reps.`,
    why: 'Progressive overload: your muscles adapt to what you ask of them, so asking a little more is how strength keeps growing.',
    barNote: (to, perSide, unit) => `${to} is the bar plus ${perSide} ${unit} a side.`,
    yes: (to) => `Go to ${to}`,
    no: (from) => `Stay at ${from}`,
    // Dips and pull-ups at body weight: one more rep, not more weight.
    titleBw: 'Time for one more rep',
    bodyBw: (reps, at) => `${COACH_TEXT.up.lead(at)} ${reps} on every set. That\u2019s the signal.`,
    yesBw: (reps) => `Aim for ${reps} reps`,
    noBw: (reps) => `Stay at ${reps}`,
    // Dips and pull-ups at body weight on a strength day (power goal, low rep
    // target): a little weight, not more reps. Rule approved by Jonny Dec 19;
    // these words follow section 3 and he hasn't seen them yet.
    bodyStrength: (top, at) => `${COACH_TEXT.up.lead(at)} ${top} on every set. On a strength day, the next step is a little weight, not more reps.`,
    noteStrength: 'A dip belt works, or hold a dumbbell between your feet.',
    yesStrength: (step) => `Add ${step}`,
    noStrength: 'Stay at bodyweight'
  },

  // ----- 4. Reps down two sessions in a row: suggest a rebuild (v0.66.2) -----
  deload: {
    tag: 'Plateau',
    title: 'Every lifter hits one',
    body: (name, weight, t, sets) => `${name} at ${weight}: ${t[0]} reps, then ${t[1]}, then ${t[2]}${sets > 1 ? ` across ${sets} sets` : ''}. That\u2019s down two sessions in a row, and it has a known fix.`,
    why: (weight) => `A short step back lets you recover, clean up your reps and come at ${weight} fresh. It\u2019s the standard way through a stall.`,
    note: (less) => `That\u2019s ${less} lighter. You climb back from there, one step at a time.`,
    yes: (to) => `Rebuild from ${to}`,
    no: (from) => `Stay at ${from}`,
    // The next weight down is more than 15% lighter: same weight, fewer reps (v0.69.3).
    fewer: {
      why: 'A short step back lets you recover. It\u2019s the standard way through a stall.',
      note: (next, reps) => `The next weight down is ${next}, too big a drop. Get ${reps} on every set, then climb back.`,
      yes: (reps) => `Aim for ${reps} reps`,
      no: (lo, hi) => `Keep ${hi > lo ? `${lo} to ${hi}` : lo} reps`
    }
  },

  // ----- 5. Three steady sessions in range: suggest a little more (v0.66.2) -----
  steady: {
    tag: 'Ready for more',
    title: 'You own this weight',
    body: (name, weight, reps) => `${name}: ${weight} for ${reps.join(', ')}, and steady three sessions running. Ask for a little more.`,
    aim: (reps, everySet) => everySet ? `Aim for ${reps} on every set` : `Aim for ${reps} reps`,
    no: (from) => `Stay at ${from}`
  },

  // ----- 6. Last time was an easy day: back to the weight before it (v0.68.1) -----
  // Jonny said yes to this question on Dec 27. Never call the easy day a step back.
  // assist: last time used assistance, so "lighter" would read the wrong way round.
  back: {
    tag: 'Before set 1',
    title: (to, assist) => `Last time ${assist ? 'had more assist' : 'was lighter'}. Back to ${to}?`,
    body: (from) => `Set 1 is at ${from} now. If last time was an easy day, you can pick up where you were.`,
    yes: (to) => `Back to ${to}`,
    no: (from) => `Stay at ${from}`
  },

  // ----- The short line over the weight box once a pop-up is answered -----
  note: {
    topSet: (w, reps) => `Your top set: ${w} \u00d7 ${reps}. Beat it`,   // v0.60
    held: (w, reps) => `Your heaviest full set: ${w} \u00d7 ${reps}. Beat it`,   // v0.70.5
    speed: (reps, on) => `Last time ${reps} reps${on}. Keep every one fast`,   // v0.70.5
    upTaken: (to, lo, hi) => hi > lo ? `Up to ${to}. Aim for ${lo} reps and build from there` : `Up to ${to}. Same ${lo} reps`,
    repTaken: (reps) => `Aim for ${reps} reps today`,
    backTaken: (to, reps) => `Back to ${to}. Aim for ${reps} reps`,   // v0.68.1
    deloadTaken: (to) => `Rebuilding from ${to}. Climb back one step at a time`
  },

  // ----- 7. Last time card: drop sets after the working sets -----
  lastTime: {
    drop: (w, reps) => `+ drop: ${w} \u00d7 ${reps}`,
    drops: (n) => `+ ${n} drops`
  },

  // ----- Web testing: the feedback reminder at the end of a workout (v0.61.4) -----
  // Shows only while FORGE_CONFIG.feedbackEmail has an address. Change any word
  // here freely; the questions number themselves. They match the ones in the
  // welcome email. Keep them short: some mail apps cut a link past about 2,000
  // characters, and tests/v0614.spec.js fails before it gets there.
  feedback: {
    tag: 'You\u2019re testing FORGE',
    remind: 'Send your feedback while it\u2019s fresh.',
    button: 'Email feedback',
    how: 'Opens an email with the questions filled in. You see all of it before you send it.',
    backup: 'Nothing opened? The questions are in your welcome email too. Send your answers to:',
    copy: 'Copy',
    copied: 'Copied',
    copyFailed: 'Hold to copy',   // the phone said no: the address is selected instead

    subject: (day, version) => `FORGE feedback: ${day} (${version})`,
    intro: 'One line each is plenty, and "nothing" is a fine answer.',
    // phone: 'iPhone', 'iPad', 'iPhone or iPad', 'Android', or '' when the app can't tell.
    questions: (phone) => [
      phone ? `FORGE detected that your phone is an ${phone}. Is that correct, and which model is it?`
            : 'Which phone do you have, iPhone or Android, and which model is it?',
      'How long have you been lifting, and have you used another workout app before? Which one?',
      'Setting it up: was anything unclear before you got to your first workout?',
      'During the workout: where did you get stuck or confused? Which screen, what did you tap, and what did you expect?',
      'Did anything look broken, hard to read or slow?',
      'FORGE has two looks, Classic View and EZ View. You can switch in Settings, under Look. Which do you like better, and why?',
      'Would you use it for your next workout? Why or why not?',
      'Now that you have finished a workout, which features surprised you, or were you really glad the app had? Why?'
    ],
    outro: 'Screenshots help a lot if something looks wrong. Be blunt.',
    filled: 'Filled in by the app:',
    facts: (version, view, day, moves, sets, min) => `FORGE ${version}, ${view}, ${day}, ${moves}, ${sets}${min ? `, ${min} min` : ''}`
  },

  // ----- Settings: smallest plate -----
  plates: {
    label: 'Smallest plate',
    help: (pair, unit, bar, step) => `The lightest plates you can load, in pairs. Barbell suggestions stay on weights you can make with them, so the smallest barbell jump is ${pair} ${unit}. Below the ${bar} ${unit} bar it\u2019s ${step} ${unit}. Dumbbells and machines keep their usual steps, and a weight you type is kept as you typed it.`
  },
  // The EZ bar's weight (v0.72). The range is from makers' own pages (Body-Solid's
  // standard curl bar 11 lb, Rogue's 30) and a list of 14 bars, 11 to 35 lb.
  ez: {
    label: 'EZ bar',
    picture: 'An EZ bar: a short bar with a zigzag grip in the middle and a straight end on each side for plates',
    what: (range) => `A short bar with a zigzag grip, easier on the wrists. They weigh from about ${range}, so FORGE asks instead of guessing.`,
    how: 'Look for a number on the end, or ask the gym. Nobody knows? Weigh yourself with it and without it.',
    ask: 'What does yours weigh?',
    need: (lo, hi, unit) => `Type a weight from ${lo} to ${hi} ${unit}.`,
    help: 'What the EZ bar you use weighs. Plates and weight suggestions on EZ bar moves go by it. Sets you already logged stay as they are.'
  }
};

if (typeof window !== 'undefined') window.COACH_TEXT = COACH_TEXT;
