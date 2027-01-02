// FORGE your own moves (backlog 139): the rules that need no screen.
// What a saved move holds, how it turns into a move like the ones in js/data.js,
// what FORGE fills in from a name, and which of its own moves are the same one.
// The screens are in js/app.js, under YOUR OWN MOVES.
//
// Saved under forge_ownMoves as { id: move }:
//   id      own-<something>, never made from the name, so a new name keeps the history
//   name    cleaned by ownClean()
//   way     how a set is logged, one of OWN_WAY_KEYS
//   cat     main muscle, a key of CAT_LABELS in app.js, or ''
//   load    what is lifted, one of OWN_LOAD_KEYS (only where the way has a weight)
//   each    '' both at once, 'leg' or 'side'
//   big     rests like a big lift
//   sets, lo, hi   the goal: sets, and reps or seconds from and to
//   far     the goal in METERS, long: true for miles and kilometers
//   boxes   what a cardio machine shows: dist, incline, speed, level
//   video   a web address, or ''
//   days    the workouts it comes up in every time
//   off     removed. Hidden everywhere it could be picked, kept for the history
//
const OWN_MAX = 40;
// A name is printed inside the app's markup in 20 or more places, so nothing that could act as markup gets in.
const ownClean = t => [...String(t || '').replace(/[<>"`\\\u0000-\u001f]/g, '').replace(/\s+/g, ' ').trim()].slice(0, OWN_MAX).join('').replace(/[\uD800-\uDBFF]$/, '').trim();

const OWN_WAY_KEYS = ['weight', 'reps', 'added', 'time', 'weighttime', 'dist', 'disttime', 'weightdist', 'cardio'];
const OWN_LOAD_KEYS = ['barbell', 'dumbbells', 'dumbbell', 'kettlebell', 'machine', 'other'];
const OWN_CATS = ['chest', 'back', 'shoulders', 'arms', 'quads', 'glutes', 'calves', 'core', 'neck', 'fullbody'];
const isOwn = id => /^own-[\w-]{1,60}$/.test(String(id || ''));
const ownHasLoad = way => way === 'weight' || way === 'weighttime' || way === 'weightdist';
const ownHasFar = way => way === 'dist' || way === 'disttime' || way === 'weightdist';
const M_YD = 0.9144, M_MI = 1609.344;

// The goal a way starts on.
function ownAimFor(way, small, long) {
  const r = { weight: small ? [12, 15] : [8, 12], reps: [8, 15], added: [6, 10], time: [30, 60], weighttime: [30, 60] }[way] || [0, 0];
  return { sets: 3, lo: r[0], hi: r[1], far: long ? M_MI : 40 * M_YD };
}
// Only a web address: a link from a backup file could be anything.
const ownLink = v => { v = String(v || '').trim().slice(0, 500); return /^https?:\/\/[^\s"'<>`\\]+$/i.test(v) ? v : /^[\w-]+(\.[\w-]+)+(\/[^\s"'<>`\\]*)?$/.test(v) ? 'https://' + v : ''; };

// One saved move made whole: from this phone, a backup, or an import that knows
// only the name and the way. Parts that make no sense go back to a default, so
// nothing in a file can end up on screen as markup or break a screen. null = no use.
function ownTidy(o, id) {
  if (!o || typeof o !== 'object' || !isOwn(id)) return null;
  const name = ownClean(o.name);
  if (!name) return null;
  const pick = (v, list, not) => (list.includes(v) ? v : not), num = (v, lo, hi, not) => (typeof v === 'number' && isFinite(v) && v > 0 ? Math.min(hi, Math.max(lo, v)) : not);
  const way = pick(o.way, OWN_WAY_KEYS, 'weight'), long = !!o.long && ownHasFar(way), aim = ownAimFor(way, false, long);
  const lo = Math.round(num(o.lo, 1, 9999, aim.lo)), b = o.boxes && typeof o.boxes === 'object' ? o.boxes : { dist: true, level: true };
  const out = { id: id, name: name, way: way, cat: pick(o.cat, OWN_CATS, ''), load: pick(o.load, OWN_LOAD_KEYS, 'other'), each: pick(o.each, ['leg', 'side'], ''), big: o.big === true,
    sets: Math.round(num(o.sets, 1, 10, aim.sets)), lo: lo, hi: Math.max(lo, Math.round(num(o.hi, 1, 9999, aim.hi))), far: num(o.far, 0.5, 1e6, aim.far), long: long,
    boxes: { dist: !!b.dist, incline: !!b.incline, speed: !!b.speed, level: !!b.level }, video: ownLink(o.video),
    days: [...new Set((Array.isArray(o.days) ? o.days : []).filter(d => typeof d === 'string' && /^[\w-]{1,60}$/.test(d)))] };
  if (o.off === true) out.off = true;
  return out;
}

// ----- Distance -----
// Stored in meters, shown by the Distance setting: yards and miles, or meters and kilometers.
const farUnit = (long, km) => km ? (long ? { u: 'km', m: 1000, name: 'Kilometers' } : { u: 'm', m: 1, name: 'Meters' }) : long ? { u: 'mi', m: M_MI, name: 'Miles' } : { u: 'yd', m: M_YD, name: 'Yards' };
const farNum = (m, long, km) => { const v = m / farUnit(long, km).m; return long ? Math.round(v * 100) / 100 : Math.round(v); };
const farWords = (m, long, km) => farNum(m, long, km) + ' ' + farUnit(long, km).u;
// A goal such as "40 yd" or "1.5 km", or null for anything that isn't a distance.
function farGoal(text) {
  const m = /^\s*(\d+(?:\.\d+)?)\s?(yd|mi|km|m)\s*$/.exec(String(text == null ? '' : text));
  return m ? { m: parseFloat(m[1]) * { yd: M_YD, mi: M_MI, km: 1000, m: 1 }[m[2]], long: m[2] === 'mi' || m[2] === 'km' } : null;
}

// ----- As a move of the app -----
// The goal as js/data.js writes one: "8-12", "30-60s", "40 yd".
function ownAim(o, km) {
  if (o.way === 'cardio') return '-';
  if (ownHasFar(o.way)) return farWords(o.far, o.long, km);
  return (o.lo === o.hi ? String(o.lo) : o.lo + '-' + o.hi) + (o.way === 'time' || o.way === 'weighttime' ? 's' : '');
}
function ownDef(o) {
  const m = { name: o.name, own: true, cats: o.cat ? [o.cat] : [], video: o.video,
    equip: { barbell: ['barbell'], dumbbells: ['dumbbell'], dumbbell: ['dumbbell'], kettlebell: ['kettlebell'], machine: ['machine'] }[ownHasLoad(o.way) ? o.load : ''] || [] };
  if (o.way === 'cardio') return Object.assign(m, { trackMode: 'cardio', weightMode: 'free', boxes: o.boxes, dist: o.boxes.dist ? { label: 'Distance', unit: 'mi' } : null, level: o.boxes.level ? { label: 'Level', unit: 'level' } : null });
  if (o.each) m.each = o.each;
  m.weightMode = ownHasLoad(o.way) ? 'free' : o.way === 'added' ? 'bw-plus' : 'bw';
  if (ownHasLoad(o.way) && o.load === 'dumbbells') m.pair = true;
  if (ownHasLoad(o.way) && o.load === 'kettlebell') m.kb = true;
  if (o.way === 'time') m.trackMode = 'time';
  if (o.way === 'weighttime') m.timed = true;
  // timed keeps everything that counts reps off it: 40 yards is not 40 reps.
  if (ownHasFar(o.way)) { m.timed = true; m.far = o.way; m.long = o.long; }
  return m;
}
// The library entry: the move with its goal and its rest.
function ownEntry(o, km) {
  const rest = o.way === 'cardio' ? 0 : o.big ? 60 : 45;
  return Object.assign({ id: o.id }, ownDef(o), { tier: 1, sets: o.way === 'cardio' ? 1 : o.sets, reps: ownAim(o, km), rpe: '-', rest: rest, restLabel: rest + ' sec' });
}

// ----- A move that is in the log but not saved -----
// From a backup made before its move was, or a phone that ran an older FORGE for
// a while. logged: its entries, oldest first. The sets say how it was logged.
function ownFromLog(id, logged) {
  const sets = logged.flatMap(e => e.sets || []).filter(Boolean), last = logged[logged.length - 1] || {}, text = x => String(x.display || '');
  if (!sets.length) return null;
  const some = f => sets.some(f), o = { name: ownClean(last.name) || 'Your move', load: some(x => x.perHand) ? 'dumbbells' : 'other' };
  const far = sets.find(x => x.far > 0);
  if (some(x => x.cardio)) {
    const has = k => some(x => x.cardio && x.cardio[k] > 0);
    o.way = 'cardio'; o.boxes = { dist: has('dist'), incline: has('incline'), speed: has('speed'), level: has('level') };
  } else if (far) {
    o.way = some(x => x.far > 0 && typeof x.entered === 'number') ? 'weightdist' : some(x => x.far > 0 && x.secs > 0) ? 'disttime' : 'dist';
    o.long = !!far.long;
    const goal = farGoal(last.target); if (goal) o.far = goal.m;
  } else if (some(x => typeof x.secs === 'number')) o.way = 'weighttime';
  else if (some(x => /^BW \u00b7 \d+s$/.test(text(x)))) o.way = 'time';
  else if (some(x => /^BW[+-]\d/.test(text(x)))) o.way = 'added';
  else if (sets.every(x => /^BW \u00d7/.test(text(x)))) o.way = 'reps';
  else o.way = 'weight';
  const r = /^(\d+)(?:-(\d+))?s?$/.exec(String(last.target || ''));
  if (r && !ownHasFar(o.way)) { o.lo = +r[1]; o.hi = +(r[2] || r[1]); }
  return ownTidy(o, id);
}

// ----- The same move under another name -----
const OWN_SAY = { db: 'dumbbell', dbs: 'dumbbell', dumbell: 'dumbbell', bb: 'barbell', barbel: 'barbell', kb: 'kettlebell', bw: 'bodyweight', ohp: 'overhead press', rdl: 'romanian deadlift',
  pullup: 'pull up', chinup: 'chin up', pushup: 'push up', situp: 'sit up', stepup: 'step up', pressup: 'push up', pulldown: 'pull down', pushdown: 'push down', skullcrusher: 'skull crusher', flye: 'fly', flyes: 'fly', flies: 'fly', flys: 'fly',
  triceps: 'tricep', biceps: 'bicep', delts: 'delt', military: 'overhead', farmers: 'farmer', walk: 'carry', benchpress: 'bench press', legs: 'leg', ups: 'up', abs: 'ab', raises: 'raise', presses: 'press' };
const OWN_SKIP = { the: 1, with: 1, and: 1, a: 1, on: 1, of: 1, my: 1, for: 1, flat: 1, standing: 1 };
function ownWords(name) {
  return [...new Set(String(name).toLowerCase().replace(/['\u2019.]/g, '').replace(/[^a-z0-9]+/g, ' ').trim().split(' ')
    .flatMap(w => (OWN_SAY[w] || OWN_SAY[w.replace(/s$/, '')] || w).split(' '))
    .map(w => (w.length > 3 && !/ss$/.test(w) ? w.replace(/s$/, '') : w)).filter(w => w && !OWN_SKIP[w]))];
}
// One letter wrong, missing, extra or swapped, in a word of five letters or more.
function ownNearWord(a, b) {
  if (a === b) return true;
  if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while (a[i] === b[i] && i < a.length) i++;
  let j = 0; while (j < Math.min(a.length, b.length) - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
  const x = a.length - i - j, y = b.length - i - j;
  return Math.max(x, y) <= 1 || (x === 2 && y === 2 && a[i] === b[i + 1] && a[i + 1] === b[i]);
}
// list: [{ id, name, fullName }]. Best first: { id, name, same }. same = the same words, in any order.
function ownMatches(name, list) {
  const q = ownWords(name);
  if (!q.length) return [];
  const out = [];
  list.forEach(m => {
    let best = 0, same = false;
    [m.name, m.fullName].filter(Boolean).forEach(n => {
      const w = ownWords(n), hit = q.filter(x => w.some(y => ownNearWord(x, y))).length;
      const all = q.length + w.length - hit;
      if (hit === q.length && hit === w.length) same = true;
      // Two words in common at least, unless the whole name is one word.
      if (hit >= 2) best = Math.max(best, hit / all, hit === q.length ? 0.6 : 0);
    });
    if (same || best >= 0.6) out.push({ id: m.id, name: m.name, same: same, n: same ? 2 : best });
  });
  return out.sort((a, b) => b.n - a.n || a.name.length - b.name.length).slice(0, 3);
}

// ----- What the name says -----
const says = (n, re) => re.test(n);
function ownGuess(name) {
  const n = ' ' + ownWords(name).join(' ') + ' ' + String(name).toLowerCase() + ' ';
  const g = { way: 'weight', cat: '', load: 'other', each: '', big: false, small: false };
  // How it's logged
  if (says(n, /\b(treadmill|elliptical|bike|cycl\w*|row(er|ing) machine|ski (erg|machine)|stair ?(master|climber|stepper|mill)?|jog\w*|swim\w*|incline walk|jump rope|cardio)\b/)) g.way = 'cardio';
  else if (says(n, /\b(sled|prowler|yoke|tire drag)\b/)) g.way = 'weightdist';
  else if (says(n, /\b(sprints?|shuttles?|dash|intervals?)\b/)) g.way = 'disttime';
  else if (says(n, /\b(bear crawl|crab walk|crawl)\b/)) g.way = 'dist';
  else if (says(n, /\bcarry\b/) || says(n, /\b(sandbag|plate|bar|weighted|pinch) .*\b(hold|hang)\b/)) g.way = 'weighttime';
  else if (says(n, /\b(plank|hold|hang|wall sit|isometric|l sit|l-sit|stretch|bridge hold|lever)\b/)) g.way = 'time';
  else if (says(n, /\b(dip|pull up|chin up|muscle up)\b/)) g.way = 'added';
  else if (says(n, /\b(push up|sit up|crunch|burpee|jump|jumping|flag|nordic|sissy|pistol|v up|mountain climber|bodyweight|handstand|flutter|toe touch|inverted|leg raise|knee raise|dead bug|bird dog|glute bridge|tibialis|air squat)\b/) && !says(n, /\b(machine|cable|barbell|dumbbell|kettlebell|weighted)\b/)) g.way = 'reps';
  // What's loaded
  if (says(n, /\b(dumbbell)\b/)) g.load = says(n, /\b(single|one|goblet|1)\b/) ? 'dumbbell' : 'dumbbells';
  else if (says(n, /\bkettlebell\b/)) g.load = 'kettlebell';
  else if (says(n, /\b(barbell|deadlift|good morning|zercher|pin press|clean|snatch|jerk|landmine|rack pull|floor press)\b/)) g.load = 'barbell';
  else if (says(n, /\b(machine|cable|smith|pull ?down|push ?down|lever|belt squat|pendulum|hack|pec deck|glute drive)\b/)) g.load = 'machine';
  // One side at a time
  if (says(n, /\b(single|one|1) ?-?(leg|legged)\b|\b(lunge|split squat|step up|pistol|copenhagen)\b/)) g.each = 'leg';
  else if (says(n, /\b(single|one|1) ?-?(arm|armed)\b|\b(side plank|unilateral|suitcase)\b/)) g.each = 'side';
  // Main muscle: the first that fits
  const cats = [
    ['calves', /\b(calf|calves|tibialis|shin)\b/], ['neck', /^(?!.*\bbehind\b).*\bneck\b/],
    ['fullbody', /\b(clean|snatch|jerk|thruster|burpee|sled|prowler|yoke|tire|carry|crawl|getup|get up|jump|sprint)\b/],
    ['core', /\b(plank|crunch|sit up|ab|core|oblique|twist|woodchop\w*|rollout|leg raise|knee raise|flag|hollow|v up|copenhagen|l sit|jefferson situp)\b/],
    ['glutes', /\b(deadlift|glute|hip|good morning|hamstring|leg curl|nordic|kickback|rack pull|swing|abduct\w*|adduct\w*|jefferson curl)\b/],
    ['quads', /\b(squat|lunge|leg press|leg extension|step up|quad|pendulum)\b/],
    ['shoulders', /\b(behind neck|overhead|shoulder|lateral raise|front raise|delt|arnold|upright row|z press|face pull|handstand)\b/],
    ['arms', /\b(curl|tricep|bicep|skull|push down|wrist|forearm|dip|jm press|tate|close grip)\b/],
    ['chest', /\b(bench|chest|push up|fly|pec|floor press|press)\b/],
    ['back', /\b(row|pull up|chin up|pull down|lat|back|shrug|pullover|muscle up|trap)\b/]
  ];
  const c = cats.find(x => x[1].test(n));   // "behind the neck" is a press or a pulldown, not a neck move
  if (c) g.cat = c[0];
  if (g.way === 'cardio') { g.cat = 'cardio'; g.each = ''; }
  // Big lifts rest longer; small ones get the wider rep range, as FORGE's own do.
  g.small = says(n, /\b(curl|raise|fly|extension|push down|kickback|skull|wrist|shrug|face pull|delt)\b/) && !says(n, /\b(row|press|squat)\b/);
  g.big = !g.small && says(n, /\b(squat|press|deadlift|row|pull up|chin up|pull down|dip|push up|lunge|clean|snatch|jerk|thruster|good morning|rack pull|muscle up|step up)\b/);
  return g;
}

if (typeof module !== 'undefined') module.exports = { OWN_MAX, OWN_WAY_KEYS, ownClean, ownWords, ownMatches, ownGuess, ownTidy, ownLink, ownAim, ownDef, ownEntry, ownFromLog, ownAimFor, isOwn, farGoal, farNum, farWords, farUnit };   // the tests
