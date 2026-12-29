// FORGE swap a move (v0.70): which moves stand in for which.
// The app's own muscle groups (cats in js/data.js) are too broad for this: "arms" holds
// curls and pushdowns, "back" holds rows and pulldowns, "hips, glutes and hams" holds the
// leg curl and the hip abduction machine. So every move gets a finer family here.
// FAMILY: key -> { near: other families that will do, in order; what: the muscle in plain words }
const FAMILY = {
  press:    { what: 'chest', near: ['incline', 'dip', 'fly'] },
  incline:  { what: 'upper chest', near: ['press', 'ohp'] },
  dip:      { what: 'chest and triceps', near: ['tripress', 'press'] },
  fly:      { what: 'chest', near: ['press'] },
  ohp:      { what: 'shoulders', near: ['incline', 'lateral'] },
  lateral:  { what: 'side of the shoulders', near: ['ohp'] },
  rear:     { what: 'back of the shoulders', near: ['row'] },
  tripress: { what: 'triceps', near: ['dip', 'triiso'] },
  triiso:   { what: 'triceps', near: ['tripress'] },
  curl:     { what: 'biceps', near: ['hammer', 'chin'] },
  hammer:   { what: 'biceps and forearms', near: ['curl'] },
  wrist:    { what: 'forearms', near: ['hang', 'hammer'] },
  row:      { what: 'middle back', near: ['pull'] },
  pull:     { what: 'lats', near: ['chin', 'pullover', 'row'] },
  chin:     { what: 'lats and biceps', near: ['pull'] },
  pullover: { what: 'lats', near: ['pull', 'chin'] },
  shrug:    { what: 'upper traps', near: [] },
  squat:    { what: 'quads and glutes', near: ['single', 'legext'] },
  legext:   { what: 'quads', near: ['squat'] },
  single:   { what: 'quads and glutes', near: ['squat'] },
  hinge:    { what: 'hamstrings and glutes', near: ['thrust', 'legcurl'] },
  thrust:   { what: 'glutes', near: ['hinge', 'single'] },
  legcurl:  { what: 'hamstrings', near: ['hinge'] },
  abduct:   { what: 'side of the hips', near: [] },
  adduct:   { what: 'inner thighs', near: [] },
  calf:     { what: 'calves', near: ['calfbent'] },
  calfbent: { what: 'calves', near: ['calf'] },
  shin:     { what: 'shins', near: [] },
  backext:  { what: 'lower back', near: ['birddog'] },
  birddog:  { what: 'lower back and core', near: ['backext', 'brace'] },
  crunch:   { what: 'abs', near: ['legraise'] },
  legraise: { what: 'abs', near: ['crunch'] },
  brace:    { what: 'core', near: ['side'] },
  side:     { what: 'side of the core', near: ['brace', 'carry'] },
  carry:    { what: 'grip and core', near: ['side'] },
  hang:     { what: 'grip', near: ['carry'] },
  neckfront:{ what: 'front of the neck', near: ['neckall'] },
  neckback: { what: 'back of the neck', near: ['neckall'] },
  neckside: { what: 'side of the neck', near: ['neckall'] },
  neckall:  { what: 'neck', near: ['neckfront', 'neckback', 'neckside'] },
  power:    { what: 'whole body', near: [] },
  swing:    { what: 'hips and hamstrings', near: ['thrust', 'hinge', 'power'] }
};
// Every move: [family, what sets it apart in a few words]. The words stand beside any move
// it could replace, so they say what THIS move is, never "easier than yours".
const SWAP = {
  'bb-flat-bench': ['press', 'Flat bench with the bar'],
  'db-bench-press': ['press', 'Flat press with dumbbells, no rack needed'],
  'machine-chest-press': ['press', 'Seated chest press, the machine keeps the path'],
  'pushup': ['press', 'Floor only. Add reps, not weight'],
  'explosive-pushup': ['press', 'Floor only, fast off the floor'],
  'archer-pushup': ['press', 'Floor only, most of the work on one arm'],
  'kb-floor-press': ['press', 'One arm, lying on the floor'],
  'incline-bb-press': ['incline', 'Bench tilted up, more upper chest'],
  'db-incline-press': ['incline', 'Dumbbells on a tilted bench, more upper chest'],
  'weighted-dips-a': ['dip', 'Chest and triceps on the dip bars'],
  'cable-flyes': ['fly', 'Arms swing in, chest does the work'],
  'pec-deck': ['fly', 'Seated fly, the machine keeps the path'],
  'bb-overhead-press': ['ohp', 'Standing press with the bar'],
  'db-shoulder-press': ['ohp', 'Seated press with dumbbells'],
  'machine-shoulder-press': ['ohp', 'Seated press, the machine keeps the path'],
  'kb-press': ['ohp', 'Standing press, one arm at a time'],
  'pike-pushup': ['ohp', 'Floor only, hips high'],
  'db-lateral-raise': ['lateral', 'Raise to the side with dumbbells'],
  'cable-lateral-raise': ['lateral', 'Raise to the side on the cable, one arm'],
  'rear-delt-flyes': ['rear', 'Bent over, with dumbbells'],
  'reverse-pec-deck': ['rear', 'Seated, chest on the pad'],
  'face-pulls': ['rear', 'Rope pull to the face on the cable'],
  'cg-bench-press': ['tripress', 'Heavy triceps press with the bar'],
  'bench-dip': ['tripress', 'Hands on a bench or bars, body weight'],
  'diamond-pushup': ['tripress', 'Floor only, hands close together'],
  'tricep-pushdown': ['triiso', 'Push down on the cable'],
  'cable-oh-tricep-ext': ['triiso', 'Arms overhead on the cable, long stretch'],
  'ez-skull-crusher': ['triiso', 'Lying down with the EZ bar'],
  'bb-curls': ['curl', 'Standing curl with the bar'],
  'db-curl': ['curl', 'Standing curl with dumbbells'],
  'cable-curl': ['curl', 'Standing curl on the cable'],
  'incline-db-curl': ['curl', 'Lying back on a bench, long stretch'],
  'preacher-curl': ['curl', 'Upper arms stay on the pad'],
  'cable-curl-behind': ['curl', 'One arm, elbow behind the body'],
  'db-hammer-curls': ['hammer', 'Palms face each other, more forearm'],
  'ez-reverse-curl': ['hammer', 'Palms down, more forearm'],
  'wrist-curl': ['wrist', 'Only the wrists move'],
  'bb-bent-row': ['row', 'Bent over with the bar'],
  'chest-supported-row': ['row', 'Chest on the bench, which holds you up'],
  'seated-cable-row': ['row', 'Seated row on the cable'],
  'tbar-row': ['row', 'Row on the T-bar or machine'],
  'db-row': ['row', 'One arm, other hand on the bench'],
  'kb-row': ['row', 'One arm, with a kettlebell'],
  'inverted-row': ['row', 'Body weight, hanging under a bar'],
  'weighted-pullup': ['pull', 'On the bar, with added weight or assist'],
  'pullup-bw': ['pull', 'On the bar, body weight'],
  'wide-lat-pulldown': ['pull', 'Seated pulldown, wide bar'],
  'neutral-lat-pulldown': ['pull', 'Seated pulldown, palms facing each other'],
  'chinup-bw': ['chin', 'On the bar, palms toward you'],
  'straight-arm-pulldown': ['pullover', 'Standing at the cable, arms straight'],
  'bb-shrugs': ['shrug', 'Shrug with the bar'],
  'db-shrugs': ['shrug', 'Shrug with dumbbells'],
  'bb-back-squat': ['squat', 'Bar on the back'],
  'front-squat': ['squat', 'Bar in front, more upright'],
  'hack-squat': ['squat', 'Back on the pad, the machine keeps the path'],
  'leg-press': ['squat', 'Seated, no bar on your back'],
  'kb-goblet-squat': ['squat', 'One kettlebell held at the chest'],
  'bw-squat': ['squat', 'Floor only. Add reps, not weight'],
  'wall-sit': ['squat', 'A hold against a wall, for time'],
  'leg-extension': ['legext', 'Seated, quads alone'],
  'bulgarian-split-squat': ['single', 'Back foot on a bench, dumbbells'],
  'walking-lunges': ['single', 'Step forward with dumbbells'],
  'db-reverse-lunge': ['single', 'Step back with dumbbells, needs less room'],
  'kb-reverse-lunge': ['single', 'Step back, kettlebell at the shoulder'],
  'bw-lunge': ['single', 'Step forward, body weight'],
  'step-up': ['single', 'Step onto a bench, body weight'],
  'assisted-pistol-squat': ['single', 'One leg, holding on for help'],
  'romanian-deadlift': ['hinge', 'Hips back, bar close to the legs'],
  'conventional-deadlift': ['hinge', 'Bar from the floor'],
  'single-leg-rdl': ['hinge', 'One leg, body weight'],
  'kb-swings': ['swing', 'Fast hips with a kettlebell'],
  'hip-thrust': ['thrust', 'Glutes on the machine'],
  'glute-bridge': ['thrust', 'Floor only, one leg'],
  'cable-glute-kickback': ['thrust', 'One leg back on the cable'],
  'lying-leg-curl': ['legcurl', 'Face down on the machine'],
  'seated-leg-curl': ['legcurl', 'Seated on the machine'],
  'hip-abduction': ['abduct', 'Knees push out on the machine'],
  'hip-adduction': ['adduct', 'Knees squeeze in on the machine'],
  'standing-calf-raise': ['calf', 'Standing, legs straight'],
  'leg-press-calf-raise': ['calf', 'Legs straight, seated on the leg press'],
  'bw-calf-raise': ['calf', 'One leg on a step, no machine'],
  'seated-calf-raise': ['calfbent', 'Knees bent, so it works the lower calf more'],
  'tibialis-raise': ['shin', 'Back on a wall, toes up'],
  'back-extension': ['backext', 'On the bench, slow and controlled'],
  'superman': ['backext', 'Face down on the floor, a hold for time'],
  'bird-dog': ['birddog', 'On hands and knees, opposite arm and leg'],
  'crunch-machine': ['crunch', 'Seated on the machine'],
  'decline-plate-crunch': ['crunch', 'On the decline bench with a plate'],
  'reverse-crunch': ['legraise', 'Floor only, hips curl up'],
  'hanging-leg-raise': ['legraise', 'Hanging from the bar'],
  'plank': ['brace', 'On the forearms, a hold for time'],
  'hollow-hold': ['brace', 'On the back, a hold for time'],
  'dead-bug': ['brace', 'On the back, slow reps'],
  'side-plank': ['side', 'On one forearm, a hold for time'],
  'pallof-press': ['side', 'Resist the cable pulling you around'],
  'suitcase-carry': ['side', 'Walk with one dumbbell, stay tall'],
  'kb-windmill': ['side', 'Kettlebell overhead, bend to the side'],
  'farmer-carry': ['carry', 'Walk with two heavy dumbbells'],
  'dead-hang': ['hang', 'Hang from the bar for time'],
  'supine-neck-flexion': ['neckfront', 'On your back, chin to chest'],
  'prone-neck-extension': ['neckback', 'Face down, head lifts'],
  'side-neck-raise': ['neckside', 'On your side, head lifts'],
  'neck-isometrics': ['neckall', 'Push into your hand, no movement'],
  'burpee': ['power', 'Floor only, whole body'],
  'broad-jump': ['power', 'Jump forward, soft landing'],
  'kb-clean': ['power', 'Kettlebell from the floor to the shoulder'],
  'kb-getup': ['power', 'From lying to standing, bell overhead']
};

// Best match first. Same family beats a near one. Then: loaded for loaded, one leg for one leg,
// a hold for a hold, and a kettlebell only where the move or the day already uses one.
// moves = MOVES from js/data.js. on = ids already in today's workout. Returns [{ id, n, same, why, what, on }].
// The same move twice under two names: never offered for each other, or side by side.
const SAME = [['weighted-pullup', 'pullup-bw']];
function swapsFor(id, moves, on, kbDay) {
  const me = SWAP[id], m = moves[id];
  if (!me || !m) return [];
  const near = FAMILY[me[0]].near;
  const hold = x => x.trackMode === 'time' || !!x.timed;
  const plain = x => x.weightMode === 'bw';
  return Object.keys(SWAP).filter(k => k !== id && moves[k] && !SAME.some(p => p.includes(k) && p.includes(id))).map(k => {
    const s = SWAP[k], x = moves[k], at = near.indexOf(s[0]);
    const same = s[0] === me[0];
    if (!same && at < 0) return null;
    let n = same ? 10 : 6 - at * 1.5;
    if (plain(x) !== plain(m)) n -= plain(m) && same ? 3 : 1.5;   // someone training with no weight sees the no-weight ones first
    if (hold(x) !== hold(m)) n -= 2;
    if (!!x.each !== !!m.each) n -= 0.4;
    if (!!x.small !== !!m.small) n -= 0.3;
    if ((x.equip || []).includes('kettlebell') && !(m.equip || []).includes('kettlebell') && !kbDay) n -= 2.5;
    if ((x.equip || []).join() === (m.equip || []).join() && (m.equip || []).length && !/^machine$/.test(m.equip.join())) n -= 0.5;   // the rack is taken: one that doesn't need it first
    if (k === 'explosive-pushup' && !plain(m)) n -= 2;   // a speed move, not a stand-in for a heavy press
    if ((x.equip || []).includes('machine') && (m.equip || []).includes('machine')) n += 0.3;
    if (n < 3.5) return null;   // too far off to suggest: it's still under All moves
    return { id: k, n: n, same: same, why: s[1], what: FAMILY[s[0]].what, on: (on || []).includes(k) };
  }).filter(Boolean).sort((a, b) => b.n - a.n)
    .filter((x, i, all) => !SAME.some(p => p.includes(x.id) && all.slice(0, i).some(y => p.includes(y.id))));
}
// The small pictures beside the moves: one sheet of stills per look in figs/, 12 across, in this
// order. Built by claude/figs-src/thumbs.py; read there before adding a move.
const SWAP_PICS = { file: 'swap-1', across: 12, ids: [
  'bb-flat-bench', 'db-bench-press', 'machine-chest-press', 'pushup', 'explosive-pushup', 'archer-pushup', 'kb-floor-press', 'incline-bb-press',
  'db-incline-press', 'weighted-dips-a', 'cable-flyes', 'pec-deck', 'bb-overhead-press', 'db-shoulder-press', 'machine-shoulder-press', 'kb-press',
  'pike-pushup', 'db-lateral-raise', 'cable-lateral-raise', 'rear-delt-flyes', 'reverse-pec-deck', 'face-pulls', 'cg-bench-press', 'bench-dip',
  'diamond-pushup', 'tricep-pushdown', 'cable-oh-tricep-ext', 'ez-skull-crusher', 'bb-curls', 'db-curl', 'cable-curl', 'incline-db-curl',
  'preacher-curl', 'cable-curl-behind', 'db-hammer-curls', 'ez-reverse-curl', 'wrist-curl', 'bb-bent-row', 'chest-supported-row', 'seated-cable-row',
  'tbar-row', 'db-row', 'kb-row', 'inverted-row', 'weighted-pullup', 'pullup-bw', 'wide-lat-pulldown', 'neutral-lat-pulldown', 'chinup-bw',
  'straight-arm-pulldown', 'bb-shrugs', 'db-shrugs', 'bb-back-squat', 'front-squat', 'hack-squat', 'leg-press', 'kb-goblet-squat', 'bw-squat',
  'wall-sit', 'leg-extension', 'bulgarian-split-squat', 'walking-lunges', 'db-reverse-lunge', 'kb-reverse-lunge', 'bw-lunge', 'step-up',
  'assisted-pistol-squat', 'romanian-deadlift', 'conventional-deadlift', 'single-leg-rdl', 'kb-swings', 'hip-thrust', 'glute-bridge',
  'cable-glute-kickback', 'lying-leg-curl', 'seated-leg-curl', 'hip-abduction', 'hip-adduction', 'standing-calf-raise', 'leg-press-calf-raise',
  'bw-calf-raise', 'seated-calf-raise', 'tibialis-raise', 'back-extension', 'superman', 'bird-dog', 'crunch-machine', 'decline-plate-crunch',
  'reverse-crunch', 'hanging-leg-raise', 'plank', 'hollow-hold', 'dead-bug', 'side-plank', 'pallof-press', 'suitcase-carry', 'kb-windmill',
  'farmer-carry', 'dead-hang', 'supine-neck-flexion', 'prone-neck-extension', 'side-neck-raise', 'neck-isometrics', 'burpee', 'broad-jump', 'kb-clean',
  'kb-getup'
] };
if (typeof module !== 'undefined') module.exports = { SWAP: SWAP, FAMILY: FAMILY, swapsFor: swapsFor, SWAP_PICS: SWAP_PICS };   // the tests
