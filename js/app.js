// FORGE — Main Application Logic
// ================================

(function() {
  'use strict';

  const BW_ASSUMED = 180;   // lb, for load math when no body weight is set

  // ===== STATE =====
  const state = {
    currentTab: 'home',
    cycleIndex: 0,          // DERIVED from completedDays, never stored. See deriveCycleIndex().
    workoutActive: false,
    moves: [],              // rows moved in Change order, newest last, for Undo
    workoutPhase: 'overview', // overview | warmup | exercise | complete
    currentExerciseIndex: 0,
    currentSetIndex: 0,
    editingSetIndex: null,
    savedAt: null,           // when a set was last saved (performance.now), for the double-tap guard
    activeWorkoutLog: null,
    timerInterval: null,
    timerRemaining: 0,
    timerEndAt: 0,
    timerRunning: false,
    timerTotal: 0,           // full length of the current rest, for the progress bar
    bodyWeight: BW_ASSUMED,  // what load math uses; see bwForMath()
    workoutSize: 'normal',   // light | normal | extended -> which tiers load
    pickedDayId: null,       // an alternate chosen from the picker; null = scheduled
    countsAsSlot: null,      // true/false override for "counts toward the cycle"
    weightUnit: 'lbs',      // 'lbs' or 'kg': how weights show (storage is always lb), v0.45
    distUnit: 'mi',         // 'mi' or 'km': how cardio distance shows (v0.45; rower too from v0.46)
    inputDraft: null,       // typed values kept across a tab switch, v0.46
    carried: {},            // exact stored values behind converted boxes, v0.47
    workoutStartTime: null,
    workoutSaved: 0,        // when this copy's version of the workout was last saved (v0.69.3)
    calendarMonth: new Date().getMonth(),
    calendarYear: new Date().getFullYear(),
    stopwatchRunning: false,
    stopwatchStart: 0,
    stopwatchInterval: null,
    stopwatchElapsed: 0,
    plateCalc: { bar: 45, ez: false, plates: [], target: null, move: null }
  };

  // ===== SANDBOX =====
  // A throwaway copy of your data for showing the app off. While it's on, every
  // read and write goes to the copy, held in sessionStorage: it survives a reload
  // but dies when the app is closed. Real localStorage is never touched.
  // On or off is decided once, at boot.
  const Sandbox = {
    on: false,
    data: null,      // { key: JSON string }, mirrors how localStorage holds it
    frozen: false,   // set just before a reload so nothing writes on the way out
    tryIt: false,    // opened from a ?try link: ask "show you around?" (v0.73)
    load() {
      try {
        const raw = sessionStorage.getItem('forge_sandbox');
        if (raw) { this.data = JSON.parse(raw); this.on = true; }
      } catch (e) {}
      this.fromLink();
    },
    // Front door (v0.42): opening index.html?sandbox (the home screen shortcut)
    // starts the sandbox with no confirm. Nothing has run yet, so localStorage
    // already holds the real state, a live workout included. The address is
    // cleaned straight away so a reload or a shared link doesn't re-trigger it.
    fromLink() {
      let asked = false;
      try { const q = new URLSearchParams(location.search); asked = q.has('sandbox'); this.tryIt = !asked && q.has('try'); } catch (e) {}
      if (!asked && !this.tryIt) return;
      try { history.replaceState(history.state, '', location.pathname + location.hash); } catch (e) {}
      if (this.on || this.tryIt) return;   // already in: keep the copy you were playing with
      const copy = {};
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.indexOf('forge_') === 0) copy[k.slice(6)] = localStorage.getItem(k);
      }
      try { sessionStorage.setItem('forge_sandbox', JSON.stringify(copy)); }
      catch (e) { return; }   // no session storage: open normally, real data untouched
      this.data = copy;
      this.on = true;
    },
    save() {
      try { sessionStorage.setItem('forge_sandbox', JSON.stringify(this.data)); } catch (e) {}
    }
  };
  Sandbox.load();

  // ===== STORAGE =====
  // v0.52: a key that can't be read is never mistaken for an empty one. Its
  // raw text is copied aside (forge_<key>_unreadable_<time>) before anything
  // can write over it; if even that copy fails, the key is locked and every
  // write to it is refused, so the next save can't replace a whole history
  // with one workout. set() says whether the write landed (a full phone
  // throws), so callers can keep what they were saving.
  const Store = {
    locked: {},
    unsaved: new Set(),   // v0.61.3: keys whose last write didn't land; showFull() says so
    moved: [],   // keys copied aside this launch: the app says so once
    // v0.69.3: two open copies of FORGE (the installed app and a browser tab,
    // or two tabs) share this storage. `seen` is the text of each shared key as
    // this copy last read or wrote it: other text there now means the other
    // copy has written since. Filled by look() at the end of init().
    seen: {},
    raw(key) {
      try { return (Sandbox.on ? Sandbox.data[key] : localStorage.getItem('forge_' + key)) || null; }
      catch (e) { return this.seen[key] || null; }   // unreadable just now: nothing new to say
    },
    look() { ['activeWorkout', 'settings', 'swaps', 'todaySwaps', 'ownMoves', 'activities'].forEach(k => { this.seen[k] = this.raw(k); }); },
    changed(key) { return key in this.seen && this.raw(key) !== this.seen[key]; },
    get(key) {
      let raw;
      try { raw = Sandbox.on ? Sandbox.data[key] : localStorage.getItem('forge_' + key); }
      catch (e) { this.locked[key] = true; return null; }
      if (raw == null) return null;
      try { return JSON.parse(raw); }
      catch (e) { this.quarantine(key, raw); return null; }
    },
    quarantine(key, raw) {
      if (this.locked[key] === 'moved') return;
      const aside = key + '_unreadable_' + Date.now();
      try {
        if (Sandbox.on) { Sandbox.data[aside] = raw; Sandbox.save(); }
        else localStorage.setItem('forge_' + aside, raw);
        this.locked[key] = 'moved';   // the original text is safe; writes may go ahead
        this.moved.push(aside);
      } catch (e) { this.locked[key] = true; }
    },
    set(key, val) {
      if (Sandbox.frozen) return false;
      const ok = this.write(key, val);
      // preRestore has its own message and nothing on the phone hangs on it.
      if (key !== 'preRestore') { if (ok) this.unsaved.delete(key); else this.unsaved.add(key); showFull(); }
      return ok;
    },
    write(key, val) {
      if (this.locked[key] === true) return false;
      try {
        const json = JSON.stringify(val);
        if (Sandbox.on) { Sandbox.data[key] = json; Sandbox.save(); }
        else localStorage.setItem('forge_' + key, json);
        if (key in this.seen) this.seen[key] = json;
        if (Sandbox.on) return true;
        if (this.locked[key] === 'moved') delete this.locked[key];   // readable again
        return true;
      } catch (e) { return false; }
    },
    remove(key) {
      if (Sandbox.frozen) return;
      if (this.unsaved.delete(key)) showFull();
      if (key in this.seen) this.seen[key] = null;
      if (Sandbox.on) { delete Sandbox.data[key]; Sandbox.save(); return; }
      localStorage.removeItem('forge_' + key);
    },
    clearAll() {
      if (Sandbox.frozen) return;
      this.unsaved.clear();
      showFull();
      Object.keys(this.seen).forEach(k => { this.seen[k] = null; });
      if (Sandbox.on) { Sandbox.data = {}; Sandbox.save(); return; }
      // Only FORGE's own keys: every copy on this account shares one web address,
      // and localStorage.clear() would empty the whole address.
      Object.keys(localStorage).filter(k => k.indexOf('forge_') === 0).forEach(k => localStorage.removeItem(k));
    },
    getLogs() { return this.get('logs') || {}; },
    saveLogs(logs) { return this.set('logs', logs); },
    getPRs() { return this.get('prs') || {}; },
    savePRs(prs) { return this.set('prs', prs); },
    getSettings() {
      return this.get('settings') || {
        workoutSize: 'normal',   // no body weight here: none given is none saved (v0.67.1)
        weightUnit: 'lbs',
        sizeShift: 33,  // a phone with no saved settings never had the old sizes
        restPreset: 'recommended'   // v0.59: a new lifter's default; stampRestPreset() keeps older phones on Short
      };
    },
    saveSettings(s) { return this.set('settings', s); },
    getCompletedDays() { return this.get('completedDays') || []; },
    // v0.62: one pinned note per move, { move id: text }.
    getNotes() { const n = this.get('notes'); return n && typeof n === 'object' && !Array.isArray(n) ? n : {}; },
    // v0.66: the lifter's own order for a workout, { day id: [slot keys] }.
    getDayOrder() { const o = this.get('dayOrder'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; },
    // v0.70.3: what the lifter answered FORGE, see WHAT THEY ANSWERED.
    getAnswers() { return cleanAnswers(this.get('answers')); },
    // v0.70: moves swapped from now on, { day id: { slot key: { id, from } } }.
    // from = the move the program has there; id null = taken off the plan.
    getSwaps() { const s = this.get('swaps'); return s && typeof s === 'object' && !Array.isArray(s) ? s : {}; },
    // Moves the lifter added, { id: move }, as saved. ownAll() has them checked (js/own.js).
    getOwnMoves() { const o = this.get('ownMoves'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; },
    // v0.71: hikes, runs and the like, see ACTIVITIES.
    getActivities() { return cleanActivities(this.get('activities')); },
    getActiveWorkout() { return this.get('activeWorkout'); },
    saveActiveWorkout(data) {
      if (data) this.set('activeWorkout', data);
      else this.remove('activeWorkout');
    }
  };

  // v0.61.3 (ledger 66): a full phone used to drop sets without a word until
  // the workout was finished. The line stays on every screen until what didn't
  // save has saved.
  function showFull() {
    const bar = document.getElementById('full-warning');
    if (!Store.unsaved.size) { if (bar) bar.remove(); return; }
    const page = document.querySelector('.main-wrap');
    if (bar || !page) return;
    const el = document.createElement('div');
    el.id = 'full-warning';
    el.className = 'full-warning';
    el.setAttribute('role', 'alert');
    el.innerHTML = `<span><b>Not saved.</b> This phone\u2019s storage is full, so FORGE can\u2019t keep what you just did. Keep the app open, free up some space, then tap Try again.</span>
      <button class="action-btn" id="full-retry" onclick="FORGE.retryFull()">Try again</button>`;
    page.parentNode.insertBefore(el, page);
  }
  // Only the workout in progress is held in memory; anything else that failed
  // is saved again by doing it again.
  function retryFull() {
    const live = Store.unsaved.has('activeWorkout');
    Store.unsaved.clear();
    if (live) persistWorkoutState();
    showFull();
  }

  function todayLocal() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  }

  // Converts any stored ISO timestamp (UTC) to the LOCAL calendar date it happened on.
  // Fixes the family of bugs where evening workouts got stamped with tomorrow's date.
  function localDateOf(isoString) {
    const d = new Date(isoString);
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  }

  // The moment that says which day a workout belongs to (v0.70.6): when it was
  // started, so 11:30 PM to 12:20 AM is on the first day, the one they call it
  // by. One left open for hours, and logs with no start, go by when it ended.
  function workoutDay(log) {
    const end = Date.parse(log.completedAt), start = Number(log.startedAt);
    return start > 0 && end >= start && end - start <= 6 * 3600 * 1000 ? start : end;
  }

  // ===== CYCLE DERIVATION =====
  // Cycle position is no longer a stored counter. It is recomputed from what
  // you actually logged, so it self-heals after a cache clear, a
  // restore, or a manual calendar edit. Nothing to count, nothing to drift.


  function cycleLen() { return FORGE_DATA.cycleDays.length; }

  // ===== WORKOUT SIZE =====
  // Every exercise carries tier 1, 2 or 3 and the sizes are cumulative:
  // light = tier 1, normal = 1+2, extended = everything (v0.33: on the six cycle days
  // tier 1 is the old 1+2, tier 2 the old 3, tier 3 the new moves). One list per day,
  // three views of it, so nothing is authored twice.
  const SIZE_TIERS = { light: 1, normal: 2, extended: 3 };
  const SIZE_ORDER = ['light', 'normal', 'extended'];

  function exercisesFor(workout, size) {
    if (!workout || !workout.exercises) return [];
    const max = SIZE_TIERS[size] || 2;
    const filtered = workout.exercises.filter(ex => (ex.tier || 1) <= max);
    return filtered.length ? filtered : workout.exercises;   // never serve an empty day
  }

  // rest: a rest preset other than the one in Settings (a past workout's).
  function minutesFor(workout, size, rest) {
    const base = (workout && workout.minutesBySize && workout.minutesBySize[size]) || 0;
    return base ? base + restExtraMinutes(exercisesFor(workout, size), rest || restPreset()) : 0;
  }

  // ===== THE ORDER OF A WORKOUT (v0.66) =====
  // A slot's key is its move's id, or id#2 for a second copy of a move on the
  // same day. Keys are counted over the whole day, every size included, so a
  // move has the same key in Light and in Extended.
  function slotKeys(list) {
    const seen = {};
    return list.map(x => {
      const n = seen[x.id] = (seen[x.id] || 0) + 1;
      return n > 1 ? x.id + '#' + n : x.id;
    });
  }

  // Every slot of a day in the lifter's own order: [{ key, base, ex }]. base is
  // the program's move, ex the one the lifter has there (v0.70: the same object
  // unless it was swapped, null when it was taken off). A slot the saved order
  // doesn't know (new in an update) goes after the one it follows in the
  // program; a key the day no longer has is passed over.
  function daySlots(workout) {
    const list = dayMoves(workout);
    const keys = slotKeys(list), mine = workout ? Store.getDayOrder()[workout.id] : null;
    const order = Array.isArray(mine) ? mine.filter((k, i) => keys.includes(k) && mine.indexOf(k) === i) : [];
    keys.forEach((k, i) => { if (!order.includes(k)) order.splice(i ? order.indexOf(keys[i - 1]) + 1 : 0, 0, k); });
    return order.map(k => { const base = list[keys.indexOf(k)]; return { key: k, base: base, ex: slotNow(workout.id, k, base) }; });
  }

  // The same for one size, the way Home lists it and Start runs it.
  // v0.70: never empty, and a move is in it once. If an update, or a longer size,
  // brings a move that already stands in for another one, that swap waits.
  function planFor(workout, size) {
    const inSize = exercisesFor(workout, size), all = daySlots(workout).filter(x => inSize.includes(x.base) || isOwn(x.base.id));
    let plan = all.filter(x => x.ex);
    if (!plan.length) plan = all.map(x => Object.assign({}, x, { ex: x.base }));
    const twice = () => plan.find((x, i) => x.ex !== x.base && plan.some((y, j) => j !== i && y.ex.id === x.ex.id && (y.ex === y.base || j < i)));
    for (let x = twice(); x; x = twice()) x.ex = x.base;
    return plan;
  }
  // Minutes for the moves that are left once some were taken off (v0.70), or with
  // the lifter's own ones on top.
  function minutesNow(workout, size) {
    const all = exercisesFor(workout, size), left = planFor(workout, size), m = minutesFor(workout, size);
    const sets = list => list.reduce((n, x) => n + x.sets, 0);
    return left.length < all.length || left.some(x => isOwn(x.base.id)) ? Math.round(m * sets(left.map(x => x.ex)) / sets(all)) : m;
  }

  // The exercise list the ACTIVE session is running, one for each entry of the
  // log and in the log's order. The log is the record: each entry is matched to
  // its slot by key (v0.66, by position before), so moving a row, changing size
  // or an update that rewrites the day can't put a set on another move.
  function activeExercises() {
    const workout = FORGE_DATA.workouts[activeDay().id];
    const log = state.activeWorkoutLog;
    if (!log) return planFor(workout, state.workoutSize).map(x => x.ex);
    const slots = baseSlots(workout);
    return log.exercises.map(x => {
      const e = x || {};
      if (e.swap && exDef(e.id)) return swapEx(swapBase(slots, e), e.id, e.swap.sets);   // v0.70
      const slot = e.added ? null : slots.find(p => p.key === e.key) || slots.find(p => p.ex.id === e.id);
      return (slot && slot.ex) || exDef(e.id) || {
        // An id the app no longer knows still gets a row, built from the log.
        id: e.id, name: e.name || e.id || 'Exercise', sets: 1, reps: e.target || '-', rpe: '-', rest: 60, restLabel: '60 sec', weightMode: 'free', video: ''
      };
    });
  }

  // The key of the move on screen.
  function currentKey() {
    const log = state.activeWorkoutLog && state.activeWorkoutLog.exercises[state.currentExerciseIndex];
    return log ? log.key : null;
  }

  // A workout started before v0.66 kept its skipped moves as positions, and its
  // added moves as "the last few". Its order hasn't changed since it started, so
  // the positions still hold: write them on the moves themselves, once.
  function keyActiveLog(saved) {
    const log = saved.activeWorkoutLog, list = log.exercises;
    const keys = slotKeys(list);
    list.forEach((e, i) => { if (!e.key) e.key = keys[i]; });
    (saved.skippedExercises || []).forEach(i => { if (list[i]) list[i].skipped = true; });
    if (Array.isArray(log.extras)) list.slice(Math.max(0, list.length - log.extras.length)).forEach(e => { if (log.extras.includes(e.id)) e.added = true; });
    delete log.extras;
  }

  // ===== ADDED EXERCISES AND CARDIO (v0.32) =====
  function isCardio(ex) { return !!ex && ex.trackMode === 'cardio'; }

  // Every exercise object the app knows: each day's list in turn, then the
  // library (moves on no day, v0.38). A move on several days appears once
  // per day; the first one found is the one exDef() hands back.
  function allMoveDefs() {
    const out = [];
    Object.keys(FORGE_DATA.workouts).forEach(wid => {
      (FORGE_DATA.workouts[wid].exercises || []).forEach(ex => out.push(ex));
    });
    return out.concat(FORGE_DATA.library || []);
  }

  // Every move the app knows, once each: cardio first, then grouped under
  // the first workout that uses it, then the library as "More moves".
  function addCatalog() {
    const seen = {};
    const groups = [];
    const cardio = FORGE_DATA.cardio || [];
    if (cardio.length) groups.push({ label: 'Cardio', items: cardio });
    cardio.forEach(e => { seen[e.id] = true; });
    Object.keys(ownAll()).forEach(id => { seen[id] = true; });
    const mine = ownShown().map(o => exDef(o.id)).filter(Boolean);
    if (mine.length) groups.unshift({ label: 'Your moves', items: mine });
    FORGE_DATA.cycleDays.concat(Object.values(FORGE_DATA.alternates || {})).forEach(d => {
      const w = FORGE_DATA.workouts[d.id];
      if (!w) return;
      const items = (w.exercises || []).filter(e => {
        if (seen[e.id]) return false;
        seen[e.id] = true;
        return true;
      });
      if (items.length) groups.push({ label: d.name, items: items });
    });
    const more = (FORGE_DATA.library || []).filter(e => !seen[e.id]);
    if (more.length) groups.push({ label: 'More moves', items: more });
    return groups;
  }

  // ===== ADD EXERCISE SHEET: search, muscle group and workout filters (v0.40) =====
  // Muscle groups come from `cats` on each move in data.js (a move can carry
  // two, so dips turn up under Chest and Arms). Cardio is its own group, made
  // here. A move with no tag falls into "Other", so it can't hide.
  const CAT_LABELS = [
    ['chest', 'Chest'], ['back', 'Back'], ['shoulders', 'Shoulders'], ['arms', 'Arms'],
    ['quads', 'Quads'], ['glutes', 'Hips, glutes & hams'], ['calves', 'Calves & shins'],
    ['core', 'Core'], ['neck', 'Neck'], ['fullbody', 'Full body'], ['cardio', 'Cardio'],
    ['other', 'Other']
  ];
  const LIBRARY_DAY = 'more-moves';
  let addFilter = { cat: '', day: '', q: '' };

  function catsOf(ex) {
    return isCardio(ex) ? ['cardio'] : (ex.cats && ex.cats.length ? ex.cats : ['other']);
  }

  // Every move once, as exDef() gives it (so the numbers shown are the numbers
  // an added copy starts with): cardio, then every day's list, then the library.
  function allAddMoves() {
    const seen = {};
    const out = [];
    const take = e => { if (e && !seen[e.id]) { seen[e.id] = true; out.push(e); } };
    (FORGE_DATA.cardio || []).forEach(take);
    const mine = ownAll();
    allMoveDefs().forEach(e => { if (!(mine[e.id] && mine[e.id].off)) take(exDef(e.id)); });
    return out;
  }

  // One entry per workout, with every move on it at every size, then the
  // library as "More moves". A move on several days is on each of them.
  function addDays() {
    const uniq = ids => ids.filter((id, i) => ids.indexOf(id) === i);
    const days = FORGE_DATA.cycleDays.concat(Object.values(FORGE_DATA.alternates || {})).map(d => {
      const w = FORGE_DATA.workouts[d.id];
      return { id: d.id, name: d.name, ids: w ? uniq(w.exercises.map(e => e.id)) : [] };
    }).filter(d => d.ids.length);
    if (ownShown().length) days.unshift({ id: 'own-moves', name: 'Your moves', ids: ownShown().map(o => o.id) });
    const lib = uniq((FORGE_DATA.library || []).map(e => e.id)).filter(id => !isOwn(id));
    if (lib.length) days.push({ id: LIBRARY_DAY, name: 'More moves', ids: lib });
    return days;
  }

  const addEsc = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;');

  function addRowHtml(ex, inPlan) {
    if (isOwn(ex.id)) return ownRow(ex, inPlan);
    const taken = inPlan[ex.id];
    const sub = isCardio(ex) ? 'Time · distance · level' : `${ex.sets} × ${shortReps(ex)}`;
    return `
        <button class="pick-row add-row${taken ? ' taken' : ''}"
                ${taken ? 'disabled' : `onclick="FORGE.addExercise('${ex.id}')"`}>
          <span class="pick-body">
            <span class="pick-name">${ex.name}</span>
            <span class="pick-sub">${taken ? 'Already in today’s list' : sub}</span>
          </span>
          <i class="ti ti-${taken ? 'check' : 'plus'}"></i>
        </button>`;
  }

  // Redraws only the list, so the search box keeps its focus and the keyboard
  // stays up while typing.
  function renderAddList() {
    const box = document.getElementById('add-list');
    if (!box) return;
    const f = addFilter;
    const needle = f.q.trim().toLowerCase();
    const inPlan = {};
    activeExercises().forEach(e => { inPlan[e.id] = true; });
    const hit = ex => !needle || ex.name.toLowerCase().indexOf(needle) !== -1;
    let html = '';
    let any = false;
    if (f.cat || f.day) {
      // A filtered list is flat. By workout it keeps the workout's order; by
      // muscle group alone it is A to Z.
      let list;
      const day = f.day ? addDays().find(d => d.id === f.day) : null;
      if (day) list = day.ids.map(exDef).filter(Boolean);
      else list = allAddMoves().slice().sort((a, b) => a.name.localeCompare(b.name));
      list = list.filter(ex => (!f.cat || catsOf(ex).indexOf(f.cat) !== -1) && hit(ex));
      const catName = (CAT_LABELS.find(c => c[0] === f.cat) || [])[1];
      const label = [day && day.name, catName].filter(Boolean).join(' · ');
      if (list.length) {
        any = true;
        html = `<div class="add-group"><div class="sheet-section-label">${label}</div>${list.map(ex => addRowHtml(ex, inPlan)).join('')}</div>`;
      }
    } else {
      addCatalog().forEach(g => {
        const items = g.items.filter(hit);
        if (!items.length) return;
        any = true;
        html += `<div class="add-group"><div class="sheet-section-label">${g.label}</div>${items.map(ex => addRowHtml(ex, inPlan)).join('')}</div>`;
      });
    }
    box.innerHTML = ownAround(html, any);
  }

  function openAddSheet() {
    if (!state.activeWorkoutLog) return;
    addFilter = { cat: '', day: '', q: '' };
    const moves = allAddMoves();
    const catOpts = CAT_LABELS.map(([key, label]) => {
      const n = moves.filter(e => catsOf(e).indexOf(key) !== -1).length;
      return n ? `<option value="${key}">${label} (${n})</option>` : '';
    }).join('');
    const dayOpts = addDays().map(d => `<option value="${d.id}">${addEsc(d.name)} (${d.ids.length})</option>`).join('');
    document.getElementById('info-panel-content').innerHTML = `
      <div class="info-panel-title">Add to today</div>
      <div class="add-head">
        <input type="search" class="add-search" id="add-search" placeholder="Search moves" autocomplete="off"
               enterkeyhint="search" oninput="FORGE.filterAdd(this.value)" aria-label="Search moves">
        <div class="add-filters">
          <select class="add-select" id="add-cat" onchange="FORGE.setAddFilter()" aria-label="Filter by muscle group">
            <option value="">All muscle groups</option>${catOpts}
          </select>
          <select class="add-select" id="add-day" onchange="FORGE.setAddFilter()" aria-label="Filter by workout">
            <option value="">All workouts</option>${dayOpts}
          </select>
        </div>
      </div>
      <div id="add-list"></div>
    `;
    renderAddList();
    showPanel('info-panel', activeDay());
  }

  function filterAdd(q) {
    addFilter.q = String(q || '');
    renderAddList();
  }

  function setAddFilter() {
    const cat = document.getElementById('add-cat');
    const day = document.getElementById('add-day');
    addFilter.cat = cat ? cat.value : '';
    addFilter.day = day ? day.value : '';
    renderAddList();
    const panel = document.getElementById('info-panel');
    if (panel) panel.scrollTop = 0;
  }

  function addExercise(id) {
    const log = state.activeWorkoutLog;
    const ex = exDef(id);
    if (!log || !ex || activeExercises().some(e => e.id === id)) return;
    let key = ex.id;
    while (log.exercises.some(e => e.key === key)) key += '+';   // v0.70: the slot it was swapped out of still has that key
    log.exercises.push({ key: key, id: ex.id, name: ex.name, target: ex.reps, sets: [], completed: false, added: true });
    persistWorkoutState();
    dismissPanel();
    state.workoutPhase = 'overview';
    renderWorkoutView();
  }

  // Take back an added move, only while it has no sets.
  function removeAdded(index) {
    const log = state.activeWorkoutLog;
    const entry = log && log.exercises[index];
    if (!entry || !entry.added || entry.sets.length) return;
    log.exercises.splice(index, 1);
    state.moves = state.moves.filter(m => m.key !== entry.key);
    state.currentExerciseIndex = 0;
    state.currentSetIndex = log.exercises[0] ? log.exercises[0].sets.length : 0;
    persistWorkoutState();
    renderWorkoutView();
  }

  // The second and third cardio boxes are named per machine in data.js.
  function cardioNum(n) { return Math.round((Number(n) || 0) * 100) / 100; }
  // shown = in the current units; otherwise the stored text (machine units).
  function cardioDisplay(ex, c, shown) {
    const parts = [];
    const d = shown ? distOf(ex) : { unit: (ex && ex.dist && ex.dist.unit) || 'mi', f: 1 };
    if (c.min) parts.push(cardioNum(c.min) + ' min');
    if (c.dist) parts.push(distNum(c.dist * d.f, d.unit) + ' ' + d.unit);
    if (c.incline) parts.push(cardioNum(c.incline) + '%');   // incline and speed: the lifter's own machines
    if (c.speed) parts.push(cardioNum(shown && kmOn() ? c.speed * KM_PER_MI : c.speed) + (shown && kmOn() ? ' km/h' : ' mph'));
    if (c.level) parts.push(ex.level && ex.level.unit === '%' ? cardioNum(c.level) + '%' : 'L' + cardioNum(c.level));
    return parts.join(' \u00b7 ');
  }

  function renderCardio(el, ex, log, day, typeClass, plan) {
    const editing = state.editingSetIndex !== null ? log.sets[state.editingSetIndex] : null;
    const done = log.sets.length >= ex.sets && !editing;
    const lastLog = lastExLog(ex.id, day.id, ex);
    const lastSet = lastLog ? lastLog.sets[lastLog.sets.length - 1] : null;
    const draft = takeDraft();
    const pre = (draft && draft.cardio) || (editing && editing.cardio) || (lastSet && lastSet.cardio) || {};
    const dist = distOf(ex);
    state.carried = draft && draft.cardio && draft.cardio.dist
      ? { 'cardio-dist': { shown: distNum(draft.cardio.dist * dist.f, dist.unit), v: draft.cardio.dist } } : {};
    const level = ex.level || { label: 'Resistance', unit: 'level' };
    const ticks = plan.map((p, i) => {
      const d = state.activeWorkoutLog.exercises[i] && state.activeWorkoutLog.exercises[i].completed;
      return `<span class="${d ? 'done' : i === state.currentExerciseIndex ? 'current' : ''}"></span>`;
    }).join('');
    const box = (id, label, unit, val, mode) => `
            <div class="cardio-row">
              <label class="load-label" for="${id}">${label}</label>
              <input type="number" class="reps-input cardio-input" id="${id}" value="${val || ''}" inputmode="${mode}" enterkeyhint="done" placeholder="0" min="0" step="any">
              <span class="cardio-unit">${unit}</span>
            </div>`;

    el.innerHTML = `
      <div class="${typeClass}">
        <div class="exercise-header">
          <button class="back-btn" onclick="FORGE.backToOverview()" aria-label="Back to the list"><i class="ti ti-chevron-left"></i> List</button>
          <div class="exercise-header-mid">
            <div class="exercise-day-label">${day.name} \u00b7 ${day.label}</div>
            <div class="exercise-position">Exercise ${state.currentExerciseIndex + 1} of ${plan.length}</div>
          </div>
          <button class="skip-btn" onclick="FORGE.skipExercise()">Skip <i class="ti ti-arrow-right"></i></button>
        </div>
        <div class="ex-progress">${ticks}</div>
      </div>

      <div class="${typeClass}">
        <h1 class="exercise-name">${ex.name}</h1>
        <div class="exercise-params">Cardio \u00b7 log what the machine shows</div>
        <div id="ex-note-slot">${noteLine(ex)}</div>
      </div>

      ${ex.tip ? `<div class="cardio-tip">${ex.tip}</div>` : ''}

      <div class="cardio-last">
        <span class="stat-label">Last time</span>
        <span class="cardio-last-v">${lastSet ? showSet(lastSet, ex) : '\u2014'}</span>
      </div>

      <div class="exercise-actions">
        <button class="action-btn" id="note-btn" onclick="FORGE.openNote()"><i class="ti ti-pin"></i> Note</button>
        ${ex.own ? `<button class="action-btn" id="own-tips" onclick="FORGE.showInfo()"><i class="ti ti-info-circle"></i> Tips</button>` : ''}
      </div>

      ${done ? `
        <div class="set-indicators ${typeClass}">
          ${log.sets.map((s, i) => `
          <div class="set-indicator done" onclick="FORGE.editSet(${i})" style="cursor:pointer;">
            <div class="si-label">Logged \u2713 \u00b7 tap to edit</div>
            <div class="si-data">${showSet(s, ex)}</div>
          </div>`).join('')}
        </div>
        <button class="save-set-btn ${typeClass}" onclick="FORGE.finishExercise()">
          ${findNextExercise() !== -1 && findNextExercise() !== state.currentExerciseIndex ? 'Next exercise' : 'Back to the list'} <i class="ti ti-arrow-right"></i>
        </button>
      ` : `
        <div class="load-block cardio-block ${typeClass}">
          ${box('cardio-min', 'Time', 'min', pre.min, 'decimal')}
          ${ex.own && !ex.dist ? '' : box('cardio-dist', dist.label, dist.unit, pre.dist ? distNum(pre.dist * dist.f, dist.unit) : pre.dist, 'decimal')}
          ${ex.own && ex.boxes.incline ? box('cardio-incline', 'Incline', '%', pre.incline, 'decimal') : ''}
          ${ex.own && ex.boxes.speed ? box('cardio-speed', 'Speed', kmOn() ? 'km/h' : 'mph', pre.speed && cardioNum(kmOn() ? pre.speed * KM_PER_MI : pre.speed), 'decimal') : ''}
          ${ex.own && !ex.level ? '' : box('cardio-level', level.label, level.unit, pre.level, 'decimal')}
        </div>
        <button class="save-set-btn ${typeClass}" onclick="${editing ? 'FORGE.updateSet()' : 'FORGE.saveSet()'}">
          ${editing ? 'Update' : 'Save'} ${ex.own ? 'entry' : ex.name.toLowerCase()}
        </button>
        ${editing ? `<div class="edit-row"><button class="skip-btn" onclick="FORGE.cancelEdit()">Cancel edit</button><button class="skip-btn delete-set-btn" id="delete-set" onclick="FORGE.deleteSet()"><i class="ti ti-trash"></i> Delete</button></div>` : ''}
      `}
    `;
  }

  // One cardio entry: time, distance, level. No reps and no load, so it stays
  // out of records and out of the rep totals. idx null = new, else the edit.
  function saveCardio(ex, log, idx) {
    const read = id => {
      const el = document.getElementById(id);
      const v = el ? parseFloat(el.value) : NaN;
      return isFinite(v) && v > 0 ? cardioNum(v) : 0;
    };
    const c = { min: read('cardio-min'), dist: read('cardio-dist'), level: read('cardio-level') };
    if (ex.own) {
      c.incline = read('cardio-incline');
      c.speed = read('cardio-speed') / (kmOn() ? KM_PER_MI : 1);   // stored in mph, unrounded
    }
    // Typed in km or yards: store the machine's unit, unrounded, so it reads
    // back as typed.
    const df = distOf(ex).f;
    if (df !== 1 && c.dist) {
      const el = document.getElementById('cardio-dist');
      c.dist = (parseFloat(el.value) || 0) / df;
    }
    const exact = carriedValue('cardio-dist');
    if (exact !== null && c.dist) c.dist = exact;
    if (!c.min && !c.dist) {
      const first = document.getElementById('cardio-min');
      if (first) first.focus();
      return;
    }
    const set = { weight: 0, entered: null, reps: 0, repsDisplay: '', display: cardioDisplay(ex, c), timestamp: Date.now(), cardio: c };
    if (idx === null) { log.sets.push(set); state.currentSetIndex++; }
    else { log.sets[idx] = set; state.editingSetIndex = null; }
    renderExercise(document.getElementById('main-content'));
    persistWorkoutState();
  }

  function setWorkoutSize(size) {
    if (!SIZE_TIERS[size]) return;
    state.workoutSize = size;
    const settings = Store.getSettings();
    settings.workoutSize = size;
    Store.saveSettings(settings);
    renderHome(document.getElementById('main-content'));
  }

  // v0.43: then the days of every other program (allDays), so the calendar,
  // recaps and history keep reading a program you switched away from.
  function dayById(id) {
    return FORGE_DATA.cycleDays.find(d => d.id === id)
        || (FORGE_DATA.alternates && FORGE_DATA.alternates[id])
        || (FORGE_DATA.allDays && FORGE_DATA.allDays[id])
        || null;
  }

  // The day the ACTIVE workout belongs to. Every render used to look this up
  // via cycleDays[cycleIndex], which silently renders the wrong exercises the
  // moment the cycle moves mid-session or an alternate is chosen.
  function activeDay() {
    if (state.activeWorkoutLog) {
      const d = dayById(state.activeWorkoutLog.dayId);
      if (d) return d;
    }
    return FORGE_DATA.cycleDays[state.cycleIndex] || FORGE_DATA.cycleDays[0];
  }

  function nextDay() {
    return FORGE_DATA.cycleDays[state.cycleIndex] || FORGE_DATA.cycleDays[0];
  }

  // What the START button will actually run: the scheduled day, unless an
  // alternate has been picked. The scheduled slot is unchanged either way.
  function selectedDay() {
    if (state.pickedDayId) {
      const d = dayById(state.pickedDayId);
      if (d) return d;
    }
    return nextDay();
  }

  // Does finishing this count as the scheduled slot? The alternate's own
  // default unless the toggle has overridden it this session.
  function selectedAdvances() {
    if (state.countsAsSlot !== null) return state.countsAsSlot;
    if (!state.pickedDayId) return true;                 // the scheduled day always does
    const d = dayById(state.pickedDayId);
    return d && d.advancesByDefault !== false;
  }

  function pickDay(dayId) {
    state.pickedDayId = (dayId === 'scheduled') ? null : dayId;
    state.countsAsSlot = null;                           // reset to the new day's default
    closeInfoPanel();
    renderHome(document.getElementById('main-content'));
  }

  function toggleCountsAs() {
    state.countsAsSlot = !selectedAdvances();
    renderHome(document.getElementById('main-content'));
  }

  // Calisthenics days get their own colour so they read apart from the
  // amber/cyan power-vs-hypertrophy split at a glance.
  const COLOR_TONE = { green: 'cal', violet: 'core', rose: 'kb', cyan: 'hyp', amber: 'pwr', gray: 'rest' };

  function toneOf(typeOrEntry) {
    if (typeOrEntry && typeof typeOrEntry === 'object') {
      // A calendar entry stores only dayId and type, so look the day up to
      // recover its colour. Back & Core is type "power" but reads violet.
      const d = typeOrEntry.color ? typeOrEntry : (typeOrEntry.dayId ? dayById(typeOrEntry.dayId) : null);
      if (d && d.color && COLOR_TONE[d.color]) return COLOR_TONE[d.color];
    }
    const t = typeof typeOrEntry === 'string' ? typeOrEntry : (typeOrEntry && typeOrEntry.type);
    if (t === 'rest') return 'rest';
    if (t === 'calisthenics') return 'cal';
    if (t === 'kettlebell') return 'kb';
    if (t === 'hypertrophy') return 'hyp';
    return 'pwr';
  }

  // The calendar's one marker (v0.48): a check in the day's colour for a day
  // worked out. Rest marks aren't shown (Jonny, December 17); any stored ones
  // stay in the data, untouched. The cycle codes stay off the calendar.
  function workEntries(entries) { return entries.filter(c => c.type !== 'rest'); }
  function dayMark(entries) {
    const work = workEntries(entries);
    if (work.length) return { cls: ' worked', html: `<span class="day-mark ${toneOf(work[0])}" aria-label="Worked out"><i class="ti ti-check"></i></span>` };
    return { cls: '', html: '' };
  }
  function entryName(c) {
    if (c.type === 'rest') return 'Rest day';
    const d = dayById(c.dayId);
    return d ? d.name : c.dayId;
  }


  // Sortable timestamp. Manual calendar entries get noon on their date so they
  // order sanely against real workouts logged the same day.
  function sortKey(c) {
    return c.completedAt || (c.date + 'T12:00:00.000Z');
  }

  function entryUid(c) {
    return (c.dayId || 'x') + '|' + sortKey(c);
  }

  // Walks forward through the cycle slots you have done (v0.52; it used to
  // read only the newest one). Rest days and bonus workouts carry
  // slotId === null and are stepped over, and so is anything from before the
  // current program was picked: a program you switch to, even one you ran
  // before, starts at its first day.
  //
  // A swap: doing day B in day A's slot leaves A due next, and once A is done
  // B is stepped over, since it's already done. So swapping Day 1 for Day 2
  // runs Day 2, Day 1, Day 3. A pulled-forward day that isn't reached within
  // one cycle is forgotten.
  function deriveCycleIndex() {
    const len = cycleLen();
    if (!len) return 0;
    const prog = Store.getSettings().program;
    const since = prog && prog.startedAt ? Date.parse(prog.startedAt) : -Infinity;
    const idxOf = id => FORGE_DATA.cycleDays.findIndex(d => d.id === id);
    const entries = Store.getCompletedDays()
      .filter(c => c.type !== 'rest' && c.slotId !== null)
      .filter(c => !(Date.parse(sortKey(c)) < since))
      .sort((a, b) => (sortKey(a) < sortKey(b) ? -1 : 1));

    let pos = 0;
    const pulled = {};   // cycle index -> slot entries left before it's forgotten
    entries.forEach(c => {
      const slot = idxOf(c.slotId || c.dayId);   // legacy entries have no slotId
      if (slot === -1) return;
      Object.keys(pulled).forEach(k => { if (--pulled[k] < 0) delete pulled[k]; });
      const did = idxOf(c.dayId);
      if (did !== -1 && did !== slot) {   // a swap: the slot's own day is still due
        pulled[did] = len;
        delete pulled[slot];
        pos = slot;
        return;
      }
      delete pulled[slot];
      pos = (slot + 1) % len;
      let guard = len;
      while (pulled[pos] !== undefined && guard-- > 0) { delete pulled[pos]; pos = (pos + 1) % len; }
    });
    return pos;
  }

  function refreshCycle() {
    state.cycleIndex = deriveCycleIndex();
  }

  // Rebuilds the calendar from logs on every launch. Two changes from the old
  // version: entries are no longer collapsed one-per-date (so two workouts in
  // one day both survive), and anything flagged manual:true is preserved
  // because no log backs it.
  function migrateCompletedDays() {
    const logs = Store.getLogs();
    // v0.52: unreadable workouts are not "no workouts". Leave the calendar be.
    if (Store.locked.logs) return;
    const existing = Store.getCompletedDays();
    const todayStr = todayLocal();
    const byUid = {};

    // 1. Rebuild workout entries from logs, one entry per logged session
    Object.keys(logs).forEach(dayId => {
      const dayInfo = dayById(dayId);
      if (!dayInfo) return;
      logs[dayId].forEach(log => {
        if (!log.completedAt) return;
        const entry = {
          date: localDateOf(workoutDay(log)),
          type: dayInfo.type,
          dayId: dayId,
          size: log.size || 'normal',
          completedAt: log.completedAt
        };
        if (log.slotId !== undefined) entry.slotId = log.slotId;
        byUid[entryUid(entry)] = entry;
      });
    });

    // 2. Preserve manual entries and legacy rest marks. Nothing in logs backs
    //    these, so without this they would vanish on next launch.
    existing.forEach(c => {
      if (c.manual || c.dayId === 'rest' || c.type === 'rest') {
        const entry = {
          date: c.date,
          type: c.type === 'rest' ? 'rest' : c.type,
          dayId: c.dayId || 'rest',
          size: c.size || 'normal',
          completedAt: sortKey(c),
          manual: true
        };
        if (c.slotId !== undefined) entry.slotId = c.slotId;
        else if (entry.type === 'rest') entry.slotId = null;
        const uid = entryUid(entry);
        if (!byUid[uid]) byUid[uid] = entry;
      }
    });

    // 3. Drop future-dated ghosts and save, ordered by time
    const rebuilt = Object.values(byUid)
      .filter(c => c.date <= todayStr)
      .sort((a, b) => (sortKey(a) < sortKey(b) ? -1 : 1));

    Store.set('completedDays', rebuilt);
  }

  // ===== SIZE SHIFT (v0.33) =====
  // On the six cycle days the old Normal became Light and the old Extended became
  // Normal, with a new, bigger Extended on top. Run once per phone: move the saved
  // default down one step so the daily workout stays the same list of moves, and do
  // the same for a workout that was in progress when the update landed (its log is
  // positional, and the old Extended list is exactly the new Normal list).
  // Alternates kept their sizes, so a workout in progress on one is left alone.
  function migrateSizeShift() {
    var s = Store.getSettings();
    if (s.sizeShift) return;
    var down = { extended: 'normal', normal: 'light' };
    // Only a phone with saved settings has a size to move. A fresh install has
    // none (getSettings() hands back defaults) and keeps the default, Normal.
    var had = !!Store.get('settings');
    var cur = s.workoutSize || 'normal';   // saved settings with no size were running on Normal
    if (had && down[cur]) s.workoutSize = down[cur];
    s.sizeShift = 33;
    Store.saveSettings(s);
    var saved = Store.getActiveWorkout();
    var log = saved && saved.activeWorkoutLog;
    if (log && down[log.size] && FORGE_DATA.cycleDays.some(function(d) { return d.id === log.dayId; })) {
      log.size = down[log.size];
      Store.saveActiveWorkout(saved);
    }
  }

  // ===== EMPTY SETS (v0.61.1) =====
  // Before v0.61.1, Skip during an edit could save an empty set into the next
  // move, and Tracker, PRs and the recap then failed to open. Takes them out of
  // the log and of a workout in progress, on every launch and after a restore,
  // before anything else reads the sets. Real sets are never changed, and
  // nothing is written when there is nothing to fix. Returns the ids of the
  // moves it fixed: their broken set may have missed its record.
  function dropEmptySets() {
    const ids = [];
    const real = x => !!x && typeof x === 'object';
    const clean = exercises => (exercises || []).forEach(x => {
      if (!x || !Array.isArray(x.sets) || x.sets.every(real)) return;
      x.sets = x.sets.filter(real);
      ids.push(x.id);
    });
    const logs = Store.getLogs();
    Object.keys(logs).forEach(d => [].concat(logs[d] || []).forEach(e => { if (e) clean(e.exercises); }));
    if (ids.length) Store.saveLogs(logs);
    const inLogs = ids.length;
    const saved = Store.getActiveWorkout();
    const live = saved && saved.activeWorkoutLog;
    if (live) clean(live.exercises);
    if (ids.length > inLogs) {
      const cur = live.exercises[saved.currentExerciseIndex || 0];
      saved.currentSetIndex = cur && cur.sets ? cur.sets.length : 0;
      Store.saveActiveWorkout(saved);
    }
    return ids;
  }

  // ===== BODY WEIGHT (v0.67.1) =====
  // Not set is a real answer: settings then has no bodyWeight at all. Screens
  // read bwGiven(); only load math on bodyweight moves needs a number, and
  // gets BW_ASSUMED, which is never saved as theirs or shown as theirs.
  // Until v0.67.1 a skipped quiz saved 180 with no mark (bwSet, v0.57), and a
  // quiz before v0.57 saved age and weight together: a bare 180 with no age is
  // that default, anything else was typed.
  function bwGiven(s) {
    const bw = s && s.bodyWeight;
    if (!(bw > 0)) return 0;
    return s.bwSet || s.age > 0 || bw !== BW_ASSUMED ? bw : 0;
  }
  function bwForMath(s) { return bwGiven(s) || BW_ASSUMED; }
  // Every save of a body weight goes through here: typed is marked, blank
  // leaves nothing behind for a later age to vouch for.
  function keepBodyWeight(s, lb) {
    if (lb > 0) { s.bodyWeight = lb; s.bwSet = true; }
    else { delete s.bodyWeight; delete s.bwSet; }
    state.bodyWeight = bwForMath(s);
  }
  // Said wherever a total leans on it: the Volume chart, and Load moved (v0.68).
  function assumedBwNote(what) {
    return `${what} counts your body weight as ${fmtLoad(shownW(BW_ASSUMED))} ${wUnit()}, because none ${bwGiven(Store.getSettings()) ? 'was set that day.' : 'is set. You can add yours in Settings, under You.'}`;
  }
  function bwShown(s) { return bwGiven(s) ? shownW(bwGiven(s)) : ''; }
  // A number box holding something that isn't a number reads as '' to a page.
  // '?' keeps it from passing for a blank one.
  function boxText(el) { return el.validity && el.validity.badInput ? '?' : el.value; }

  // ===== INIT =====
  function init() {
    // v0.73: the tour opens FORGE again on its way in and out. No second and third
    // logo for that: index.html hides it before the first frame.
    if (document.documentElement.hasAttribute('data-quiet')) { closeCoach('splash'); splashOver = true; }
    else playSplash();   // start the logo strike right away
    backFromTour();
    fitInstalled();
    // v0.43: a phone with history and no program choice ran PH-PPL: say so,
    // so nothing about it ever changes. A phone with nothing gets the quiz.
    state.needsQuiz = isFreshPhone();
    stampRestPreset();
    stampLegacyProgram();
    migrateSizeShift();
    var healed = dropEmptySets();   // v0.61.1: before anything reads the sets
    var settings = Store.getSettings();
    state.bodyWeight = bwForMath(settings);
    state.workoutSize = settings.workoutSize || 'normal';
    state.weightUnit = settings.weightUnit || 'lbs';
    state.distUnit = settings.distUnit === 'km' ? 'km' : 'mi';
    ownRegister();   // the lifter's own moves, before anything looks a move up
    ownHeal();
    applyTheme();
    setupSandboxChrome();
    requestPersist();

    // Rebuild calendar data from logs, then derive cycle position from it
    migrateCompletedDays();
    applyBwModes();
    migratePRs();
    rebuildBwPRs();
    restoreSecondRecords();
    migratePerHand();
    refreshCycle();

    setupNavigation();
    restoreActiveWorkout();
    if (healed.length) rebuildRecords(healed, true);
    Store.look();   // v0.69.3: from here on, anything else in there is another copy's
    renderTab(tabToOpen());
    hideSplash();
    registerSW();
  }

  // v0.69.1: on an iPhone's home screen, whether the page got the whole screen
  // (css/styles.css, data-app). iOS opens it short and makes it taller within a
  // second, so the first look waits, behind the splash. What's missing is counted
  // against the screen only when the page runs under the status bar.
  function fitInstalled() {
    if (navigator.standalone !== true) return;
    const root = document.documentElement, probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;top:0;left:0;width:0;height:100vh;padding-top:env(safe-area-inset-top,0px);visibility:hidden;pointer-events:none';
    document.body.appendChild(probe);
    const look = () => {
      if (parseFloat(root.style.getPropertyValue('--kb')) > 0) return;   // that's the keyboard
      const w = window.innerWidth, h = window.innerHeight, under = parseFloat(getComputedStyle(probe).paddingTop) > 0;
      const whole = h >= w ? Math.max(screen.width, screen.height) : Math.min(screen.width, screen.height);
      root.toggleAttribute('data-short', Math.max(probe.offsetHeight, under ? whole : 0) - h > 8);
    };
    let t = setTimeout(look, 1500);
    window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(look, 1000); });
  }

  // v0.22: ask the browser to keep FORGE's storage when the phone runs low on
  // space. Without this the data sits in the "best effort" bin, which Chrome
  // may clear on its own. Installed apps are usually granted it silently.
  function requestPersist() {
    try {
      if (!navigator.storage || !navigator.storage.persist) return;
      navigator.storage.persisted().then(function(p) {
        if (!p) navigator.storage.persist();
      }).catch(function() {});
    } catch (e) {}
  }

  // Safety net: persist the active workout the instant the app is backgrounded
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') persistWorkoutState();
    else if (!takeNewer()) {
      syncRestSounds();   // v0.66.2: the rest beeps, if the sound was paused
      if (Store.unsaved.has('activeWorkout')) persistWorkoutState();   // v0.61.3: back from making room?
      // v0.55: an app left open in the background still says welcome back.
      if (!document.getElementById('splash')) maybeShowWelcome();
    }
  });

  function restoreActiveWorkout() {
    const saved = Store.getActiveWorkout();
    if (!saved || !saved.activeWorkoutLog) return;
    // Verify the saved workout still points at a day that exists. Comparing
    // against cycle position was wrong: an alternate or a bonus workout is
    // legitimately not the scheduled day.
    if (!dayById(saved.activeWorkoutLog.dayId)) {
      Store.saveActiveWorkout(null);
      return;
    }
    // v0.69.3: finished already, and put back as open by another copy of FORGE.
    // With sets done after that it stays open, and Complete adds them.
    const done = loggedAt(saved.workoutStartTime, saved.activeWorkoutLog.dayId);
    if (done && !setsAfter(done, saved.activeWorkoutLog.exercises)) {
      Store.saveActiveWorkout(null);
      return;
    }
    state.workoutActive = true;
    state.workoutPhase = saved.workoutPhase || 'overview';
    state.currentExerciseIndex = saved.currentExerciseIndex || 0;
    state.currentSetIndex = saved.currentSetIndex || 0;
    keyActiveLog(saved);
    state.activeWorkoutLog = saved.activeWorkoutLog;
    state.workoutStartTime = saved.workoutStartTime || null;
    state.workoutSaved = savedStamp(saved);
  }

  // ===== TWO COPIES OF FORGE OPEN AT ONCE (v0.69.3) =====
  // The installed app and a browser tab, or two tabs, share one storage. A copy
  // used to write whatever it held each time it went to the background: one
  // sitting on Home erased the workout in progress in the other, one opened
  // earlier put back an older version of it, and a finished workout came back
  // as open. Now:
  //   - a copy only saves or clears the workout it has, and never over a newer
  //     version of it (workoutMovedOn)
  //   - a copy that is used again after the other one changed something opens
  //     afresh first, so what is on screen is what is saved (takeNewer)
  function liveWorkout() { return state.workoutActive && state.workoutPhase !== 'complete'; }

  // When a saved workout was last written. One written by FORGE before v0.69.3
  // has no mark, so its newest set says.
  function savedStamp(w) {
    if (!w) return 0;
    if (w.saved > 0) return w.saved;
    const sets = ((w.activeWorkoutLog && w.activeWorkoutLog.exercises) || []).flatMap(x => (x && x.sets) || []);
    return Math.max(w.workoutStartTime || 0, ...sets.map(x => (x && x.timestamp) || 0));
  }

  // The logged workout that started at `start`, or null. The start time is a
  // workout's identity (v0.52).
  function loggedAt(start, dayId) {
    return !start ? null : [].concat(Store.getLogs()[dayId] || []).find(l => l && l.startedAt === start) || null;
  }
  // Sets done after a workout was finished: it was open again and they went on.
  function setsAfter(entry, exercises) {
    const done = Date.parse(entry.completedAt) || 0;
    return (exercises || []).reduce((n, x) => n + ((x && x.sets) || []).filter(y => y && y.timestamp > done).length, 0);
  }

  // Has another copy of FORGE saved, finished or ended the workout since this
  // copy last read or wrote it? Then this copy must not write its own.
  function workoutMovedOn() {
    // Sets that never reached the storage (a full phone) are only here.
    if (!Store.changed('activeWorkout') || Store.unsaved.has('activeWorkout')) return false;
    const now = Store.raw('activeWorkout');
    if (!liveWorkout()) return now !== null;
    // Gone, but neither finished nor ended: a FORGE from before v0.69.3 in
    // another tab still clears workouts it doesn't have. This one stays.
    if (now === null) return Store.get('endedWorkout') === state.workoutStartTime || !!loggedAt(state.workoutStartTime, state.activeWorkoutLog.dayId);
    try { return savedStamp(JSON.parse(now)) > state.workoutSaved; } catch (e) { return false; }
  }

  // Runs when this copy is looked at or touched. True = it is opening afresh,
  // and the tap that got here must do nothing: it was aimed at an old screen.
  function takeNewer(e) {
    const stop = () => { if (e && e.type !== 'focus' && e.type !== 'pageshow') { e.preventDefault(); e.stopImmediatePropagation(); } return true; };
    if (state.reopening) return stop();
    if (Sandbox.frozen || state.needsQuiz || document.getElementById('quiz-overlay')) return false;
    if (!workoutMovedOn() && !['settings', 'swaps', 'todaySwaps', 'ownMoves'].some(k => Store.changed(k))) {
      if (Store.changed('activeWorkout')) persistWorkoutState();   // an older version was written over this one
      // v0.71: an activity added in the other copy only changes the calendar's
      // marks and the Tracker's list. Not on a tap: what is being tapped would be drawn again under it.
      if (Store.changed('activities') && !(e && /^(pointerdown|click)$/.test(e.type))) { Store.seen.activities = Store.raw('activities'); redrawMarks(); }
      return false;
    }
    state.reopening = Sandbox.frozen = true;   // nothing writes on the way out
    location.reload();
    return stop();
  }
  window.addEventListener('focus', takeNewer);
  window.addEventListener('pageshow', takeNewer);
  document.addEventListener('pointerdown', takeNewer, true);
  document.addEventListener('click', takeNewer, true);

  function persistWorkoutState() {
    if (workoutMovedOn()) return;
    // A finished workout (the FORGED screen) is already saved to the log, so it
    // is no longer in progress even before Done is tapped.
    if (!liveWorkout()) {
      if (!Store.seen.activeWorkout) return;   // this copy has none, so there is none to clear
      let start = null;
      try { start = JSON.parse(Store.seen.activeWorkout).workoutStartTime; } catch (e) {}
      Store.saveActiveWorkout(null);
      if (start) Store.write('endedWorkout', start);   // so another copy that has it lets go of it too
      return;
    }
    const w = {
      dayId: state.activeWorkoutLog ? state.activeWorkoutLog.dayId : null,
      workoutPhase: state.workoutPhase,
      currentExerciseIndex: state.currentExerciseIndex,
      currentSetIndex: state.currentSetIndex,
      activeWorkoutLog: state.activeWorkoutLog,
      workoutStartTime: state.workoutStartTime,
      saved: state.workoutSaved
    };
    // Nothing new to save: leave the mark alone, or the other copy would take
    // this for a newer version.
    if (!Store.unsaved.has('activeWorkout') && JSON.stringify(w) === Store.raw('activeWorkout')) return;
    w.saved = state.workoutSaved = Math.max(Date.now(), state.workoutSaved + 1);
    Store.saveActiveWorkout(w);
  }

  // The strike's own clock ends the splash (v0.69.1): it used to be 2 s after the
  // app was ready, and a slow phone that drew its first frame late lost that much
  // of the strike. The timer is for a page that draws nothing, like a hidden tab.
  let splashOver = false, leaveSplash = null;
  function endSplash() { splashOver = true; if (leaveSplash) leaveSplash(); }
  function hideSplash() {
    let left = false;
    leaveSplash = () => {
      if (left) return;
      left = true;
      const splash = document.getElementById('splash');
      if (splash) { splash.classList.add('hidden'); setTimeout(() => { splash.remove(); applyTheme(); }, 600); }
      // v0.52: never let unreadable history look like no history.
      // v0.61.8: the message comes first, and the rest waits until it's read.
      const open = () => {
        const s = sampleState();
        if (s && s.at !== null) { beginTour(s.at); return; }
        if (state.needsQuiz) {
          Store.set('seenRelease', RELEASE.id);
          if (Store.get('tour') && !Sandbox.tryIt) showQuiz(fromTour && fromTour.view); else showOffer();   // v0.73
        }
        else if (Sandbox.tryIt && !s && !state.workoutActive) showOffer(() => { maybeShowRelease(); maybeShowWelcome(); });
        else { maybeShowRelease(); maybeShowWelcome(); }   // v0.55: welcome waits for What's new, and so does a workout left open (v0.61.3)
      };
      if (Store.moved.length) tell('FORGE couldn\u2019t read some of your saved data', 'It kept a copy and set it aside. Back up data at the top of Settings now: the backup includes that copy. If you have an earlier backup, Restore from backup brings your history back.', open);
      else open();
    };
    if (splashOver) leaveSplash();
    else setTimeout(leaveSplash, 6000);
  }

  // ===== PROGRAMS: QUIZ AND SWITCHING (v0.43) =====
  // The programs, the goals and applyProgram() live in programs.js. The choice
  // is settings.program = { id, goal, days, experience }; settings.figure is
  // 'male' or 'female' (who does the moves in Tips and the warm-up).

  // Nothing on this phone at all: no choice, no history, no calendar marks,
  // no workout in progress.
  function isFreshPhone() {
    const s = Store.get('settings');
    if (s && s.program) return false;
    return Object.keys(Store.getLogs()).length === 0
        && Store.getCompletedDays().length === 0
        && !Store.getActiveWorkout();
  }

  // Phones from before v0.43 ran PH-PPL with no choice saved. Write it down.
  function stampLegacyProgram() {
    const s = Store.get('settings');
    if (s && s.program) return;
    if (isFreshPhone()) return;
    const settings = Store.getSettings();
    settings.program = { id: 'ph-ppl' };
    Store.saveSettings(settings);
  }

  // ===== REST PRESET (v0.59) =====
  // 'short' | 'recommended' | 'long'. A set-and-forget preference, separate from
  // the session length (Jonny, Dec 21). The numbers are in programs.js. No
  // choice saved reads as Short: those are the timers FORGE always had.
  function restPreset() {
    const p = Store.getSettings().restPreset;
    return REST_PRESETS.indexOf(p) >= 0 ? p : 'short';
  }
  // First boot on v0.59: a phone in use stays on Short, a new one starts on Recommended.
  function stampRestPreset() {
    const s = Store.get('settings');
    if (s && s.restPreset) return;
    // Nothing saved yet: getSettings() already hands back Recommended.
    if (!s && isFreshPhone()) return;
    const settings = Store.getSettings();
    settings.restPreset = isFreshPhone() ? 'recommended' : 'short';
    Store.saveSettings(settings);
  }
  function setRestPreset(p) {
    if (REST_PRESETS.indexOf(p) < 0 || p === restPreset()) return;
    const settings = Store.getSettings();
    settings.restPreset = p;
    Store.saveSettings(settings);
    // A workout that ran on two presets matches neither when stalls are read.
    if (state.workoutActive && state.activeWorkoutLog) {
      state.activeWorkoutLog.rest = state.activeWorkoutLog.exercises.some(e => e && e.sets && e.sets.length) ? 'mixed' : p;
      persistWorkoutState();
    }
    if (state.currentTab === 'settings') redrawSettingsInPlace();
  }
  function restOf(ex) { return restSeconds(ex, restPreset()); }
  function restLabelOf(ex) {
    const s = restOf(ex);
    return s === (ex.rest || 0) ? ex.restLabel : s >= 120 && s % 60 === 0 ? s / 60 + ' min' : s + ' sec';
  }
  const REST_HELP = {
    short: 'Quick timers, 30 to 70 seconds. The shortest workouts, but expect fewer reps on your later sets.',
    recommended: 'The low end of what research recommends: 2 minutes on heavy lifts (6 reps or fewer), 90 seconds on other big lifts, 60 seconds on small ones.',
    long: 'The top of what research recommends: 5 minutes on heavy lifts (6 reps or fewer), 3 minutes on other big lifts, 2 minutes on small ones. Workouts run a lot longer.'
  };
  function renderRestPreset() {
    const now = restPreset();
    const btn = (val, label) => `<button class="action-btn vol-test vib-toggle${now === val ? ' on' : ''}" onclick="FORGE.setRestPreset('${val}')" aria-pressed="${now === val}">${label}</button>`;
    return `
          <span class="settings-k">Rest between sets</span>
          <span class="fig-pick theme-pick" id="rest-pick">${btn('short', 'Short')}${btn('recommended', 'Recommended')}${btn('long', 'Long')}</span>
          <div class="settings-help" id="rest-pick-help">${REST_HELP[now]}</div>`;
  }

  // Days a week and experience pick the split; the goal picks the rep ranges.
  function quizProgram(days, exp) {
    if (days <= 2) return 'fb-restart';
    // v0.52: at 3 days a new lifter starts on the machine restart and a
    // returning one on Full Body 3 (it was the other way round).
    if (days === 3) return exp === 'experienced' ? 'ulf' : exp === 'new' ? 'fb-restart' : 'fb3';
    if (days === 4) return 'ul4';
    return exp === 'new' ? 'ul4' : 'rppl';
  }

  // v0.65: which view comes first, so the rest of setup is already in it. A
  // retake skips it: the switch is in Settings, under Look.
  const VIEW_STEP = { key: 'view', view: true, title: 'Pick your view', sub: 'Swipe to compare. You can switch any time in Settings.' };
  const quizSteps = () => state.quiz && state.quiz.retake ? QUIZ_STEPS : [VIEW_STEP].concat(QUIZ_STEPS);
  const QUIZ_STEPS = [
    { key: 'figure', title: 'Who\u2019s training?', sub: 'Picks the figure that demonstrates each move. You can change it in Settings.',
      opts: [['male', 'Male', ''], ['female', 'Female', '']] },
    // v0.55 (Jonny, Dec 19: "imperative to learning what kind of goals and
    // coaching someone needs"): age and body weight, typed, not tapped.
    // Stored for later coaching; no rule reads age yet.
    { key: 'about', about: true, title: 'About you', sub: 'Your age and body weight help FORGE learn what kind of coaching fits you. Body weight also counts on dips and pull-ups. Both are optional, stay on this phone, and can be changed in Settings.' },
    { key: 'days', title: 'Days a week?', sub: 'How many days you can usually get to the gym.',
      opts: [[2, '2', ''], [3, '3', ''], [4, '4', ''], [5, '5', ''], [6, '6', '']] },
    { key: 'experience', title: 'Lifting experience?', sub: '',
      opts: [['new', 'New to it', 'Just starting, or under a year in'], ['returning', 'Coming back', 'Lifted before, time off since'], ['experienced', 'Experienced', 'A year or more, at home with the barbell lifts']] },
    { key: 'goal', title: 'Main goal?', sub: '',
      opts: QUIZ_GOALS.map(g => [g.id, g.label, g.sub]) }
  ];

  // view: picked at the end of the tour already, so setup starts after that step (v0.73).
  function showQuiz(view) {
    if (document.getElementById('quiz-overlay')) return;
    // v0.55: a retake starts from the age and body weight already saved.
    const saved = Store.get('settings') || {};
    state.quiz = { step: 0, retake: !!saved.program, answers: { unit: saved.weightUnit === 'kg' ? 'kg' : 'lb', age: saved.age > 0 ? saved.age : undefined, bodyWeight: bwGiven(saved) || undefined } };
    if (view && !state.quiz.retake) { state.quiz.answers.view = view; state.quiz.step = 1; applyTheme(); }
    const el = document.createElement('div');
    el.className = 'release-overlay quiz-overlay';
    el.id = 'quiz-overlay';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-labelledby', 'quiz-title');
    document.body.appendChild(el);
    renderQuiz();
  }

  function renderQuiz() {
    const el = document.getElementById('quiz-overlay');
    if (!el || !state.quiz) return;
    const q = state.quiz;
    const total = quizSteps().length + 1;
    // v0.61.1: with a program already running, the way out changes nothing.
    // Skip is only for a phone that has none.
    const leave = q.retake ? '<button class="quiz-skip" onclick="FORGE.quizCancel()">Cancel</button>'
      : '<button class="quiz-skip" onclick="FORGE.quizSkip()">Skip</button>';
    const dots = Array.from({ length: total }, (_, i) => `<span class="quiz-dot${i <= q.step ? ' on' : ''}"></span>`).join('');
    let body;
    if (q.picking) {
      // v0.44: the whole list, for anyone who'd rather choose. The goal from
      // the quiz still sets the reps.
      const suggested = quizProgram(q.answers.days, q.answers.experience);
      body = `
        <div class="release-tag">Pick your own</div>
        <h2 class="release-title" id="quiz-title">Programs</h2>
        <p class="quiz-sub">${goalLabel(q.answers.goal)} sets the reps, except on ${ownRepsNames()}.</p>
        <div class="quiz-opts">
          ${Object.values(PROGRAMS).map(p => `
          <button class="quiz-opt" onclick="FORGE.quizPick('${p.id}')">
            <span class="quiz-opt-label">${p.title || p.name}${p.id === suggested ? ' <span class="quiz-suggested">Suggested</span>' : ''}</span>
            <span class="quiz-opt-sub">${p.perWeek}${p.note ? ' \u00b7 ' + p.note : ''}</span>${thinLine(p, q.answers.days) ? `
            <span class="quiz-opt-sub">${thinLine(p, q.answers.days)}</span>` : ''}
          </button>`).join('')}
        </div>
        <div class="quiz-foot">
          <button class="quiz-back" onclick="FORGE.quizBack()"><i class="ti ti-chevron-left"></i> Back</button>
          <span class="quiz-note">Change it any time in Settings.</span>
        </div>`;
    } else if (q.step < quizSteps().length && quizSteps()[q.step].view) {
      const st = quizSteps()[q.step];
      body = `
        <h2 class="release-title" id="quiz-title">${st.title}</h2>
        <p class="quiz-sub">${st.sub}</p>
        ${viewPickerHtml()}
        <button class="release-btn" id="view-go" onclick="FORGE.quizView()"><span id="view-go-name"></span> <i class="ti ti-arrow-right"></i></button>
        <div class="quiz-foot"><span></span>${leave}</div>`;
    } else if (q.step < quizSteps().length && quizSteps()[q.step].about) {
      const st = quizSteps()[q.step];
      const a = q.answers;
      const u = a.unit === 'kg' ? 'kg' : 'lb';
      const ub = (k, label) => `<button class="action-btn vol-test vib-toggle${u === k ? ' on' : ''}" onclick="FORGE.quizUnit('${k}')" aria-pressed="${u === k}">${label}</button>`;
      const bwBox = a.bwTyped !== undefined ? a.bwTyped : a.bodyWeight ? quizBwShown(a.bodyWeight, u) : '';
      body = `
        <h2 class="release-title" id="quiz-title">${st.title}</h2>
        <p class="quiz-sub">${st.sub}</p>
        <div class="quiz-about-fields">
          <label class="quiz-field-k" for="quiz-age">Age</label>
          <input type="number" class="weight-input quiz-field" id="quiz-age" inputmode="numeric" enterkeyhint="next" min="${AGE_MIN}" max="${AGE_MAX}" value="${a.ageTyped !== undefined ? a.ageTyped : a.age || ''}">
          <div class="settings-row quiz-field-row">
            <label class="quiz-field-k" for="quiz-bw">Body weight</label>
            <span class="fig-pick" id="quiz-unit">${ub('lb', 'lb')}${ub('kg', 'kg')}</span>
          </div>
          <input type="number" class="weight-input quiz-field" id="quiz-bw" inputmode="decimal" enterkeyhint="done" value="${bwBox}">
          <div class="quiz-reason" id="quiz-about-err" aria-live="polite">${q.aboutErr || ''}</div>
        </div>
        <button class="release-btn" id="quiz-about-go" onclick="FORGE.quizAbout()">Next <i class="ti ti-arrow-right"></i></button>
        <div class="quiz-foot">
          <button class="quiz-back" onclick="FORGE.quizBack()"><i class="ti ti-chevron-left"></i> Back</button>
          ${leave}
        </div>`;
    } else if (q.step < quizSteps().length) {
      const st = quizSteps()[q.step];
      body = `
        <h2 class="release-title" id="quiz-title">${st.title}</h2>
        ${st.sub ? `<p class="quiz-sub">${st.sub}</p>` : ''}
        <div class="quiz-opts${st.key === 'days' ? ' quiz-row' : ''}">
          ${st.opts.map((o, i) => `
          <button class="quiz-opt" onclick="FORGE.quizAnswer(${i})">
            <span class="quiz-opt-label">${o[1]}</span>${o[2] ? `<span class="quiz-opt-sub">${o[2]}</span>` : ''}
          </button>`).join('')}
        </div>
        <div class="quiz-foot">
          ${q.step > 0 ? `<button class="quiz-back" onclick="FORGE.quizBack()"><i class="ti ti-chevron-left"></i> Back</button>` : '<span></span>'}
          ${leave}
        </div>`;
    } else {
      const a = q.answers;
      const p = PROGRAMS[quizProgram(a.days, a.experience)];
      body = `
        <div class="release-tag">Your program</div>
        <h2 class="release-title" id="quiz-title">${p.name}</h2>
        <p class="quiz-sub">${p.perWeek} \u00b7 ${goalLabel(a.goal)}</p>
        ${quizReason(a.days, a.experience) ? `<p class="quiz-reason" id="quiz-reason">${quizReason(a.days, a.experience)}</p>` : ''}
        <p class="quiz-about">${p.about}</p>
        <p class="quiz-about">${p.cycle.map(d => p.days[d].name).join(' \u2192 ')}, then round again.</p>
        <button class="release-btn" id="quiz-go" onclick="FORGE.quizFinish()">Start ${p.name} <i class="ti ti-check"></i></button>
        <button class="action-btn quiz-own" id="quiz-own" onclick="FORGE.quizPickOwn()">Pick my own</button>
        <div class="quiz-foot">
          <button class="quiz-back" onclick="FORGE.quizBack()"><i class="ti ti-chevron-left"></i> Back</button>
          <span class="quiz-note">Change it any time in Settings.</span>
        </div>`;
    }
    el.innerHTML = `<div class="release-card quiz-card"><div class="quiz-dots">${dots}</div>${body}</div>`;
    openViewSlider();
  }
  // The rest of setup shows in the view picked here. Saved with the program, so a
  // setup left halfway starts over from the default.
  function quizView() {
    const q = state.quiz;
    if (!q) return;
    q.answers.view = VIEWS[viewSlideAt()][0];
    q.step++;
    applyTheme();
    renderQuiz();
  }

  function quizAnswer(i) {
    const q = state.quiz;
    if (!q || q.step >= quizSteps().length) return;
    const st = quizSteps()[q.step];
    q.answers[st.key] = st.opts[i][0];
    q.step++;
    renderQuiz();
  }

  // v0.55: the About you step. Ages AGE_MIN to AGE_MAX; body weight in the
  // unit picked here, which also becomes the app's weight unit.
  const AGE_MIN = 13, AGE_MAX = 100;
  function quizBwShown(lb, unit) { return fmtLoad(unit === 'kg' ? lb / LB_PER_KG : lb); }
  function quizKeepTyped() {
    const q = state.quiz;
    const age = document.getElementById('quiz-age'), bw = document.getElementById('quiz-bw');
    if (!q || !age || !bw) return;
    q.answers.ageTyped = boxText(age);
    q.answers.bwTyped = boxText(bw);
  }
  function quizUnit(u) {
    const q = state.quiz;
    if (!q) return;
    quizKeepTyped();
    const to = u === 'kg' ? 'kg' : 'lb', from = q.answers.unit === 'kg' ? 'kg' : 'lb';
    const n = parseFloat(q.answers.bwTyped);
    // A number already typed keeps its weight: 190 lb reads 86.2 kg. The saved
    // weight, untouched, shows again from its exact number.
    if (to !== from && q.answers.bodyWeight > 0 && q.answers.bwTyped === quizBwShown(q.answers.bodyWeight, from)) delete q.answers.bwTyped;
    else if (to !== from && isFinite(n)) q.answers.bwTyped = fmtLoad(to === 'kg' ? n / LB_PER_KG : n * LB_PER_KG);
    q.answers.unit = to;
    renderQuiz();
  }
  // What the two boxes hold: a number, or undefined for one left blank (v0.67.1:
  // blank is an answer, "not set"). err is for something typed that can't be right.
  function quizReadAbout(a) {
    const kg = a.unit === 'kg';
    let age = a.age, lb = a.bodyWeight, err = '';
    if (a.ageTyped !== undefined) {
      const n = parseInt(a.ageTyped, 10);
      age = n >= AGE_MIN && n <= AGE_MAX ? n : undefined;
      if (!age && a.ageTyped.trim()) err = `Enter your age, ${AGE_MIN} to ${AGE_MAX}, or leave it blank.`;
    }
    // The saved weight, untouched, still reads as it was shown: keep it exact (no kg drift).
    if (a.bwTyped !== undefined && !(lb > 0 && a.bwTyped === quizBwShown(lb, a.unit))) {
      const n = parseFloat(a.bwTyped) * (kg ? LB_PER_KG : 1);
      lb = n >= BW_MIN_LB - 0.5 && n <= BW_MAX_LB + 0.5 ? n : undefined;
      if (!lb && a.bwTyped.trim() && !err) err = kg
        ? `Enter your body weight in kg, between ${fmtLoad(BW_MIN_LB / LB_PER_KG)} and ${fmtLoad(BW_MAX_LB / LB_PER_KG)}, or leave it blank.`
        : `Enter your body weight in lb, between ${BW_MIN_LB} and ${BW_MAX_LB}, or leave it blank.`;
    }
    return { age: age, lb: lb, err: err };
  }
  function quizAbout() {
    const q = state.quiz;
    if (!q) return;
    quizKeepTyped();
    const got = quizReadAbout(q.answers);
    q.aboutErr = got.err;
    if (!got.err) {
      q.answers.age = got.age;
      q.answers.bodyWeight = got.lb;
      q.step++;
    }
    renderQuiz();
  }
  // Saves the view and the About you answers before the program is set. One left
  // blank is saved as not set, never as 0 or a number nobody typed (v0.67.1).
  function quizSaveAbout(a) {
    const settings = Store.getSettings();
    if (a.view) settings.view = a.view;
    if (a.age > 0) settings.age = a.age; else delete settings.age;
    keepBodyWeight(settings, a.bodyWeight);
    settings.weightUnit = a.unit === 'kg' ? 'kg' : 'lbs';
    Store.saveSettings(settings);
    state.weightUnit = settings.weightUnit;
    applyTheme();
  }

  function quizBack() {
    const q = state.quiz;
    if (!q) return;
    if (quizSteps()[q.step] && quizSteps()[q.step].about) quizKeepTyped();
    if (q.picking) q.picking = false;          // back from the list to the suggestion
    else if (q.step > 0) q.step--;
    renderQuiz();
  }

  // The two answers that get fewer days than were offered (v0.44).
  function quizReason(days, exp) {
    if (days === 3 && exp === 'new') return 'Starting at 2 days on machines while you learn.';
    if (days >= 5 && exp === 'new') return 'Starting at 4 days while you learn the lifts.';
    return '';
  }

  function quizPickOwn() {
    if (!state.quiz) return;
    state.quiz.picking = true;
    renderQuiz();
  }

  function quizPick(id) {
    if (!state.quiz || !PROGRAMS[id]) return;
    const a = state.quiz.answers;
    closeQuiz();
    quizSaveAbout(a);
    setProgram(id === 'ph-ppl' ? { id: id } : { id: id, goal: a.goal, days: a.days, experience: a.experience }, a.figure);
  }

  function closeQuiz() {
    state.quiz = null;
    state.needsQuiz = false;
    const el = document.getElementById('quiz-overlay');
    if (el) el.remove();
  }

  function quizFinish() {
    const a = state.quiz.answers;
    closeQuiz();
    quizSaveAbout(a);
    setProgram({ id: quizProgram(a.days, a.experience), goal: a.goal, days: a.days, experience: a.experience }, a.figure);
  }

  // Cancel on a retake (v0.61.1): the program, the age and the body weight stay.
  function quizCancel() { closeQuiz(); }

  // Skip (v0.67.1): every answer already given stays, SKIP_ANSWERS fills in the
  // rest, and it ends like a normal finish. An age or weight typed but not yet
  // sent with Next counts; one that can't be right is left out, never asked about.
  function quizSkip() {
    if (!state.quiz) return;
    quizKeepTyped();
    const a = state.quiz.answers, got = quizReadAbout(a);
    state.quiz.answers = Object.assign({ figure: Store.getSettings().figure || 'male' }, SKIP_ANSWERS, a, { age: got.age, bodyWeight: got.lb });
    quizFinish();
  }

  // Saves a choice and rebuilds the program in place. History is untouched:
  // logs are keyed by day and move, and every program's days stay known.
  function setProgram(choice, figure) {
    const settings = Store.getSettings();
    // v0.52: a different program starts at its first day, also one run before.
    // A new goal on the same program keeps its place.
    const was = settings.program;
    if (was && was.id === choice.id && was.startedAt) choice.startedAt = was.startedAt;
    else if (!was || was.id !== choice.id) choice.startedAt = new Date().toISOString();
    settings.program = choice;
    if (figure) settings.figure = figure;
    Store.saveSettings(settings);
    // v0.70.3: the day the plan changed. Picking the same one again is no change.
    if (!was || ['id', 'goal', 'days', 'experience'].some(k => was[k] !== choice[k])) {
      keepAnswer('plans', { id: choice.id, goal: choice.goal, days: choice.days, experience: choice.experience, was: was ? was.id : null });
    }
    useProgram(choice);
    applyBwModes();   // v0.61.3: the rebuilt program forgot which moves run weighted
    state.pickedDayId = null;
    state.countsAsSlot = null;
    migrateCompletedDays();
    refreshCycle();
    renderTab(state.currentTab === 'settings' ? 'settings' : 'home');
  }

  function programChoice() {
    return Store.getSettings().program || { id: 'ph-ppl' };
  }

  function goalLabel(id) {
    const g = QUIZ_GOALS.find(x => x.id === id);
    return g ? g.label : '';
  }

  // What a program's reps run on: the goal picked, or its own (Bro Split).
  function repsLabel(p, goal) { return ownReps(p) ? goalLabel(p.days[p.cycle[0]].goal) : goalLabel(goal); }
  function ownRepsNames() { return Object.values(PROGRAMS).filter(ownReps).map(p => p.title || p.name).join(' and '); }
  // v0.61: a body-part split at few days a week leaves each muscle waiting.
  function thinLine(p, days) {
    if (!p.thinDays || !days || days > p.thinDays) return '';
    return `At ${days} days a week, each muscle comes round about every ${daysBetween(p, days)} days.`;
  }

  // ===== DARK OR LIGHT (v0.56) =====
  // Dark (the default) or Light. Saves at once and repaints in place.
  function themeSetting() { return Store.getSettings().theme === 'light' ? 'light' : 'dark'; }
  // Match phone went in v0.66 (Jonny: "Yes, cut it"). A phone or a backup still
  // on it keeps the look it has right now, saved as Dark or Light.
  function settleTheme() {
    const s = Store.get('settings');
    if (!s || s.theme !== 'system') return;
    s.theme = window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
    Store.saveSettings(s);
  }
  function applyTheme() {
    settleTheme();
    const light = themeSetting() === 'light';
    const root = document.documentElement;
    if (light) root.setAttribute('data-theme', 'light'); else root.removeAttribute('data-theme');
    if (viewSetting() === 'ez') root.setAttribute('data-view', 'ez'); else root.removeAttribute('data-view');
    paintStatusBar();
  }

  // ===== CLASSIC VIEW AND EZ VIEW (v0.65) =====
  // One layout, two coats of paint. Classic is the default; EZ View (css/ez.css)
  // has bigger text and rounder shapes and may not move or hide anything. Picked
  // first thing in setup, on the v0.65 What's new card, or in Settings.
  const VIEWS = [['classic', 'Classic View'], ['ez', 'EZ View']];
  function viewSetting() {
    // In setup the pick shows at once; it is saved when setup ends.
    const v = (state.quiz && state.quiz.answers.view) || Store.getSettings().view;
    return v === 'ez' ? 'ez' : 'classic';
  }
  function viewPickerHtml() {
    return `
        <div class="view-tabs">${VIEWS.map(([k, name], i) => `<button class="action-btn vib-toggle" onclick="FORGE.viewSlide(${i})">${name}</button>`).join('')}</div>
        <div class="view-slider" id="view-slider" onscroll="FORGE.viewSlid()">${VIEWS.map(([k, name]) => `<img src="img/view-${k}.webp" alt="A workout in ${name}">`).join('')}</div>`;
  }
  // Opens on the view in use, so tapping straight through changes nothing.
  function openViewSlider() {
    if (!document.getElementById('view-slider')) return;
    viewSlide(VIEWS.findIndex(v => v[0] === viewSetting()), true);
    viewSlid();
  }
  function viewSlide(i, atOnce) {
    const s = document.getElementById('view-slider'), pic = s && s.children[i];
    if (pic) s.scrollTo({ left: pic.offsetLeft - s.offsetLeft - (s.clientWidth - pic.offsetWidth) / 2, behavior: atOnce ? 'instant' : 'smooth' });
  }
  function viewSlideAt() {
    const s = document.getElementById('view-slider');
    if (!s) return 0;
    const box = s.getBoundingClientRect(), mid = box.left + box.width / 2;
    const off = [...s.children].map(p => { const r = p.getBoundingClientRect(); return Math.abs(r.left + r.width / 2 - mid); });
    return off[1] < off[0] ? 1 : 0;
  }
  // The picture in the middle is the one the button picks.
  function viewSlid() {
    const i = viewSlideAt(), name = document.getElementById('view-go-name');
    document.querySelectorAll('.view-tabs button').forEach((b, k) => { b.classList.toggle('on', k === i); b.setAttribute('aria-pressed', String(k === i)); });
    if (name) name.textContent = 'Use ' + VIEWS[i][1];
  }
  function setView(v) {
    const settings = Store.getSettings();
    settings.view = v === 'ez' ? 'ez' : 'classic';
    Store.saveSettings(settings);
    applyTheme();
    if (state.currentTab === 'settings') redrawSettingsInPlace();
  }
  // Android paints the phone's status bar in this color, so it has to match the
  // top of the page under it. On Home that is the glow (v0.63): the share of the
  // workout's color in it is what .bg-glow has along the top edge.
  // The splash and the PR celebration are dark in both themes: so is the bar.
  const BAR_GLOW = { dark: 0.11, light: 0.17 };
  const BAR_GLOW_EZ = { dark: 0.35, light: 0.28 };
  function paintStatusBar() {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) return;
    const darkOver = document.getElementById('splash') || document.querySelector('#pr-overlay.active');
    const light = document.documentElement.getAttribute('data-theme') === 'light' && !darkOver;
    const base = light ? '#D6DADF' : '#0E0F11';
    const bg = document.getElementById('app-bg');
    // v0.65: in EZ View it is the workout that glows along the top edge, not Home.
    const ez = document.documentElement.getAttribute('data-view') === 'ez';
    const acc = !darkOver && bg && bg.dataset.look === (ez ? 'color' : 'glow') ? getComputedStyle(bg).getPropertyValue('--acc').trim() : '';
    if (!/^#[0-9a-f]{6}$/i.test(acc)) { meta.setAttribute('content', base); return; }
    const part = (hex, i) => parseInt(hex.slice(i, i + 2), 16), k = (ez ? BAR_GLOW_EZ : BAR_GLOW)[light ? 'light' : 'dark'];
    meta.setAttribute('content', '#' + [1, 3, 5].map(i => Math.round(part(base, i) + (part(acc, i) - part(base, i)) * k).toString(16).padStart(2, '0')).join('').toUpperCase());
  }
  function setTheme(t) {
    const settings = Store.getSettings();
    settings.theme = t === 'light' ? 'light' : 'dark';
    Store.saveSettings(settings);
    applyTheme();
    if (state.currentTab === 'settings') redrawSettingsInPlace();
  }

  // ===== UNITS SETTING (v0.45) =====
  // Two switches, because plenty of people lift in kg and run in miles. Each
  // saves at once and changes only what the screens show.
  // One button of a pair or a row, lit when it is the pick.
  function pickBtn(on, call, label) {
    return `<button class="action-btn vol-test vib-toggle${on ? ' on' : ''}" onclick="${call}" aria-pressed="${on}">${label}</button>`;
  }
  function unitsBody() {
    return `
          <div class="settings-row">
            <span class="settings-k">Weight</span>
            <span class="fig-pick" id="units-weight">
              ${pickBtn(!isKg(), "FORGE.setUnits('weight','lbs')", 'lb')}
              ${pickBtn(isKg(), "FORGE.setUnits('weight','kg')", 'kg')}
            </span>
          </div>
          <div class="settings-row">
            <span class="settings-k">Distance</span>
            <span class="fig-pick" id="units-dist">
              ${pickBtn(state.distUnit !== 'km', "FORGE.setUnits('dist','mi')", 'mi')}
              ${pickBtn(state.distUnit === 'km', "FORGE.setUnits('dist','km')", 'km')}
            </span>
          </div>
          <div class="settings-help">
            Switch any time, even mid-workout: your history and records are stored once and shown in whichever you pick. Distance covers the rower too (yards or meters). The stair stepper stays in floors.
          </div>
          <div class="settings-row plate-sizes">
            <span class="settings-k">${COACH_TEXT.plates.label}</span>
            <span class="fig-pick" id="units-plate">
              ${SMALL_PLATES[wUnit()].map(v => pickBtn(smallestPlate() === v, `FORGE.setSmallestPlate(${v})`, `${v} ${wUnit()}`)).join('')}
            </span>
          </div>
          <div class="settings-help" id="units-plate-help">${COACH_TEXT.plates.help(fmtLoad(2 * smallestPlate()), wUnit(), PLATE_SETS[wUnit()].bar, addStep())}</div>
          <div class="settings-row">
            <span class="settings-k">${COACH_TEXT.ez.label}</span>
            <button class="action-btn vol-test" id="units-ez" onclick="FORGE.openEzBar()"${ezBar() === null ? '' : ` aria-label="${COACH_TEXT.ez.label}, ${fmtLoad(ezBar())} ${wUnit()}. Change"`}>${ezBar() === null ? 'Add weight' : `${fmtLoad(ezBar())} ${wUnit()}`}</button>
          </div>
          <div class="settings-help">${COACH_TEXT.ez.help}</div>`;
  }

  function setUnits(kind, val) {
    const settings = Store.getSettings();
    if (kind === 'weight') {
      // Body weight typed but not saved yet would be read in the wrong unit.
      // v0.52: only a number that differs from what the box showed counts as
      // typed, so 180 lb shown as 81.6 kg stays 180, not 179.897.
      const box = document.getElementById('settings-bw');
      const typed = box ? bodyWeightTyped(boxText(box), bwGiven(settings)) : null;
      if (typed > 0) keepBodyWeight(settings, typed);
      state.weightUnit = val === 'kg' ? 'kg' : 'lbs';
      settings.weightUnit = state.weightUnit;
    } else {
      state.distUnit = val === 'km' ? 'km' : 'mi';
      settings.distUnit = state.distUnit;
      ownChanged();   // a goal in yards reads in meters
    }
    Store.saveSettings(settings);
    if (state.currentTab === 'settings') redrawSettingsInPlace(kind !== 'weight');
  }

  function setFigure(f) {
    const settings = Store.getSettings();
    settings.figure = f === 'female' ? 'female' : 'male';
    Store.saveSettings(settings);
    if (state.currentTab === 'settings') redrawSettingsInPlace();
  }

  // v0.55.1: redraw Settings where you are, keeping a typed but unsaved age and
  // body weight (renderTab() scrolls to the top, which made a tap look like a
  // jump). keepWeight false: the unit changed, so the typed number would be wrong.
  function redrawSettingsInPlace(keepWeight = true) {
    const main = document.getElementById('main-content'), top = main.scrollTop;
    const box = id => document.getElementById(id);
    const kept = youTyped() ? { bw: box('settings-bw').value, age: box('settings-age').value } : null;
    renderTab('settings');
    if (kept) {
      if (keepWeight || !kept.bw) box('settings-bw').value = kept.bw;   // emptied is empty in any unit
      box('settings-age').value = kept.age;
      paintLines();
    }
    main.scrollTop = top;
  }

  function openProgramSheet(keepGoal) {
    const c = programChoice();
    if (keepGoal !== true || !state.programSheetGoal) state.programSheetGoal = c.goal || 'general';
    const rows = Object.values(PROGRAMS).map(p => `
        <button class="pick-row ${p.id === c.id ? 'selected' : ''}" onclick="FORGE.pickProgram('${p.id}')">
          <span class="pick-body">
            <span class="pick-name">${p.title || p.name}</span>
            <span class="pick-sub">${p.perWeek} \u00b7 ${p.note || p.cycle.length + ' days in the cycle'}</span>
          </span>
          ${p.id === c.id ? '<i class="ti ti-check"></i>' : ''}
        </button>`).join('');
    document.getElementById('info-panel-content').innerHTML = `
      <div class="info-panel-title">Program</div>
      <div class="sheet-section-label">Goal</div>
      <div class="program-goals" id="program-goal-row">${programGoalButtons(state.programSheetGoal)}</div>
      <div class="sheet-note">Sets the reps on every program except ${ownRepsNames()}.</div>
      <div class="sheet-section-label">Programs</div>
      ${rows}
      <button class="action-btn" onclick="FORGE.retakeQuiz()"><i class="ti ti-rotate-2"></i> Retake the quiz</button>
      <div class="sheet-note">Switching keeps all your history and records. The new program starts at its first day.</div>`;
    showPanel('info-panel');
  }

  function programGoalButtons(goal) {
    return QUIZ_GOALS.map(g => `<button class="action-btn vol-test vib-toggle${g.id === goal ? ' on' : ''}" onclick="FORGE.pickProgramGoal('${g.id}')">${g.label}</button>`).join('');
  }

  function pickProgramGoal(g) {
    state.programSheetGoal = g;
    const row = document.getElementById('program-goal-row');
    if (row) row.innerHTML = programGoalButtons(g);
  }

  function pickProgram(id) {
    if (state.workoutActive) { tell('Workout in progress', 'Finish or end it first, then try again.'); return; }
    const c = programChoice();
    const goal = state.programSheetGoal || 'general';
    const p = PROGRAMS[id];
    if (!p) return;
    if (p.askDays) { openProgramDays(id); return; }
    if (id === c.id && (id === 'ph-ppl' || goal === c.goal)) { closeInfoPanel(); return; }
    const what = (p.title || p.name) + (id === 'ph-ppl' ? '' : ' (' + goalLabel(goal) + ')');
    askFirst({
      title: 'Switch to ' + what + '?', body: 'Your history and records stay as they are.', ok: 'Switch',
      yes: () => {
        closeInfoPanel();
        setProgram(id === 'ph-ppl' ? { id: id } : { id: id, goal: goal, days: c.days, experience: c.experience });
      }
    });
  }

  // v0.61: the body-part splits ask how many days a week before they start. The
  // last answer is filled in; a phone with none (quiz skipped, or PH-PPL, which
  // saves only its id) has to pick.
  function openProgramDays(id) {
    const days = programChoice().days;
    state.programDays = { id: id, days: days >= 2 && days <= 6 ? days : null };
    renderProgramDays();
  }

  function renderProgramDays() {
    const pd = state.programDays;
    const c = programChoice();
    const p = PROGRAMS[pd.id];
    const thin = thinLine(p, pd.days);
    const better = thin ? PROGRAMS[quizProgram(pd.days, c.experience)] : null;
    const same = c.id === p.id;
    document.getElementById('info-panel-content').innerHTML = `
      <div class="info-panel-title">${p.name}</div>
      <div class="sheet-note">${p.about}</div>
      <div class="sheet-note">${p.cycle.map(d => p.days[d].name).join(' \u2192 ')}, then round again. Reps: ${repsLabel(p, state.programSheetGoal || 'general')}${ownReps(p) ? ', whatever goal you pick' : ''}.</div>
      <div class="sheet-section-label">How many days a week?</div>
      <div class="program-goals" id="program-days-row">${[2, 3, 4, 5, 6].map(n => `<button class="action-btn vol-test vib-toggle${n === pd.days ? ' on' : ''}" onclick="FORGE.pickProgramDays(${n})" aria-pressed="${n === pd.days}">${n}</button>`).join('')}</div>
      <div class="sheet-note" id="program-days-line" aria-live="polite">${thin ? `${thin} ${better.title || better.name} fits ${pd.days} days better.` : pd.days ? 'Miss a day and it waits for you. Nothing gets skipped.' : 'Pick the number you can usually make.'}</div>
      <button class="release-btn" id="program-days-go" onclick="FORGE.startProgramDays()" ${pd.days ? '' : 'disabled'}>${same ? 'Save' : 'Start ' + p.name} <i class="ti ti-check"></i></button>
      <button class="action-btn" onclick="FORGE.openProgramSheet(true)"><i class="ti ti-chevron-left"></i> All programs</button>
      <div class="sheet-note">Your history and records stay as they are.${same ? '' : ' The new program starts at its first day.'}</div>`;
  }

  function pickProgramDays(n) {
    if (!state.programDays) return;
    state.programDays.days = n;
    renderProgramDays();
  }

  function startProgramDays() {
    const pd = state.programDays;
    if (!pd || !pd.days) return;
    if (state.workoutActive) { tell('Workout in progress', 'Finish or end it first, then try again.'); return; }
    const c = programChoice();
    state.programDays = null;
    closeInfoPanel();
    setProgram({ id: pd.id, goal: state.programSheetGoal || 'general', days: pd.days, experience: c.experience });
  }

  function retakeQuiz() {
    if (state.workoutActive) { tell('Workout in progress', 'Finish or end it first, then try again.'); return; }
    closeInfoPanel();
    showQuiz();
  }

  // ===== WHAT'S NEW (v0.26, history since v0.29) =====
  // Shown once per release, as the splash fades, to anyone who already has
  // data. Only its button closes it (no backdrop tap), so a stray thumb can't
  // skip it. A fresh install stamps the release silently: nothing is "new" to
  // someone who never saw the old version.
  // RELEASES is newest first. A phone that skipped updates sees every release
  // since the one it last acknowledged (up to RELEASE_SHOW_MAX), so a note that
  // changes how you log, like v0.28's one-dumbbell rule, can't be lost by
  // jumping a version. Add a new entry at the top for every release that has
  // notes; a release without notes adds nothing and shows nothing.
  // v0.61.4 and v0.61.5 are about web testing only, so a copy with the feedback button off
  // doesn't get a note about something it doesn't have.
  const RELEASES = [
    { id: 'v0.73', items: [
      ['A one-minute tour', 'See what FORGE can do, with a made-up lifter. It\u2019s in Settings any time, under Help and privacy.'],
    ], tour: true },
    { id: 'v0.72.1', items: [
      ['Activity icons', 'Hikes, runs, yoga and the rest each have their own icon on the calendar and in the Tracker list.'],
      ['Busy days', '+2 means two more activities that day.'],
    ] },
    { id: 'v0.72', items: [
      ['New plate calculator', 'Round plates, with the weight on every one. Tap a plate to take it off both sides.'],
      ['Your EZ bar', 'Tap EZ bar and type what yours weighs. FORGE remembers it.'],
    ] },
    { id: 'v0.71.1', items: [
      ['Tracker list', 'Your hikes, runs and other activities now show under the calendar too.'],
    ] },
    { id: 'v0.71', items: [
      ['Hikes, runs and more', 'Tap today or a past day on the calendar to add an activity, or type your own.'],
      ['Your plan stays put', 'Activities have their own mark and never count as a workout.'],
    ] },
    { id: 'v0.70.9', items: [
      ['PR screen', 'The logo shows on every new record again.'],
    ] },
    { id: 'v0.70.8', items: [
      ['Quicker updates', 'FORGE now opens the newest version when you come back to any tab, not only Home.'],
    ] },
    { id: 'v0.70.7', items: [
      ['Fairer ups and downs', 'More weight for a rep or two less no longer shows as a drop. Neither does an easy day.'],
    ] },
    { id: 'v0.70.6', items: [
      ['Late workouts', 'A workout that runs past midnight now counts on the day you started it.'],
      ['Plates', 'Shows only on moves you load with plates.'],
    ] },
    { id: 'v0.70.5', items: [
      ['Safer starting weights', 'Build up to a heavy set you miss, and next time starts at the weight you hit. Moving to higher reps starts lighter.'],
      ['Explosive push-ups', 'Now 2 sets of 5 fast reps, not to failure.'],
    ] },
    { id: 'v0.70.4', items: [
      ['Quicker updates', 'When you come back to Home, FORGE opens the newest version by itself. Never during a workout.'],
    ] },
    { id: 'v0.70.3', items: [
      ['Your answers are kept', 'FORGE now saves your yes or no to its suggestions. They stay on your phone and go in your backups.'],
    ] },
    { id: 'v0.70.2', items: [
      ['Heavy and light days', 'If you do a move heavy one day and light another, each now earns its own step up in weight.'],
    ] },
    { id: 'v0.70.1', items: [
      ['Fairer trends', 'Trend now compares only the same reps. A heavy day is measured against your last heavy days, never against a lighter day with more reps.'],
    ] },
    { id: 'v0.70', items: [
      ['Swap a move', 'Machine taken, or a move you don\u2019t like? Tap Swap during a workout, or tap a move on Home, and pick one that trains the same muscles.'],
      ['Today or for good', 'Keep a swap just for today or from now on. Undo it in Settings, under Plan.'],
      ['Demo videos', 'The video for a move is now at the bottom of its Tips.'],
    ] },
    { id: 'v0.69.4', items: [
      ['Colors that match', 'The check mark on your workout pick, Done in Change order and Save note now take the color of that workout.'],
      ['Small phones', 'The buttons under a long message are full size again.'],
    ] },
    { id: 'v0.69.3', items: [
      ['Workouts are safer', 'With FORGE open twice on one phone, like the app and a browser tab, one could erase the workout in the other. Fixed. Undo last restore now goes away once you finish a workout, so it can\u2019t take that workout with it.'],
      ['Fairer coaching', 'After time off, FORGE waits for one session at your old weight before it suggests more. The plateau pop-up stays quiet while every set is in range, and never suggests a big drop.'],
      ['Light bars', 'A barbell move lighter than the bar itself goes up 5 lb (2.5 kg) at a time. It used to jump straight to 45 lb.'],
    ] },
    ...(feedbackTo() ? [{ id: 'v0.69.2', items: [
      ['Your phone, by its right name', 'The feedback email at the end of a workout could call an iPhone an iPad. Fixed.'],
    ] }] : []),
    { id: 'v0.69.1', items: [
      ['Better on iPhone', 'On the home screen, the tabs sit at the bottom instead of floating above it. The opening logo no longer rushes.'],
      ['Low Power Mode', 'The figure in Tips starts when you open it. If your phone still holds it back, TAP TO PLAY is easier to see.'],
    ] },
    { id: 'v0.69', items: [
      ['New figures', 'Every exercise and warm-up has a new figure: a real-looking man or woman doing the move, with the muscles that work lit in the color of the day. Pick him or her in Settings, under Look.'],
      ['They stay on your phone', 'Starting a workout saves its figures, so they play with no signal later on. Each one shows a single angle for now.'],
    ] },
    { id: 'v0.68.1', items: [
      ['Back up after an easy day', 'If you went a lot lighter last time, FORGE asks before set 1 whether you want the weight from before it. Say no and it stays where it is.'],
    ] },
    { id: 'v0.68', items: [
      ['New tips for every move', 'Tips are now short numbered steps: Setup, The move and Common mistakes. Most moves also say how to make them easier or harder, and when to stop.'],
      ['How to breathe', 'The top of every warm-up has a line on breathing. Tap it for the whole page. It is also in Settings, under Help and privacy.'],
    ] },
    { id: 'v0.67.1', items: [
      ['Skip keeps your answers', 'Skip in the setup quiz keeps what you already answered. Skip right away and you start with two full-body days on machines and cables.'],
      ['Age and body weight are optional', 'Leave either one blank, in setup or in Settings. With no body weight, the recap leaves out the calorie estimate.'],
      ['Under a year of lifting', 'New to it in the quiz now covers just starting, or under a year in.'],
    ] },
    { id: 'v0.67', items: [
      ['Settings in folders', 'Settings is shorter. Tap a folder to open it: You, Units and plates, Plan, Look, Rest and sound, Help and privacy. The line under each name shows what is set now.'],
      ['Back up on top', 'Back up, Restore and the date of your last backup are at the top of Settings, always open.'],
      ['Start over', 'Clear all data is now called Erase everything and start over, at the bottom of Settings. It offers a backup first.'],
      ['Saving age and weight', 'Save shows up under You once you change your age or body weight. Everything else saves as you tap it.'],
    ] },
    { id: 'v0.66.2', items: [
      ['Rest beeps on time', 'Open another app during a rest and the beeps could come late. Now they line up with the timer again when you come back, or stay quiet if the rest is over.'],
      ['Easing in, asked less', 'FORGE only asks if you want to ease in after your second working set, and only when both came up 2 or more reps under the range.'],
      ['Steady isn\u2019t stuck', 'Three steady sessions now get a nudge to add a rep or some weight. A lighter rebuild is offered only when your reps drop two sessions in a row.'],
      ['Each leg, each side', 'Moves you do one side at a time say so in full. Do both, then tap Save set. That\u2019s one set.'],
    ] },
    { id: 'v0.66.1', items: [
      ['Change order in a workout', 'The workout list scrolls without moving anything. Tap Change order beside Add exercise and the dots appear. Tap Done and they go away.'],
      ['Undo a move', 'After each move, on Home and in a workout, FORGE says what moved and where to, with an Undo button.'],
      ['Reps read right', 'A move you do one side at a time now says 10-12 each in the lists. The space was missing.'],
    ] },
    { id: 'v0.66', items: [
      ['Change the order', 'Change order is a new button on Home. Drag a move by the dots on its right, or tap the dots for up and down. FORGE keeps that order for that workout until you tap Reset order.'],
      ['During a workout too', 'You can change the order there too. A move there is for that day only, and every set you logged stays with its own exercise.'],
      ['List', 'The back arrow on an exercise now says List, because that is where it goes.'],
      ['Dark or Light', 'Match phone is gone from Settings, Appearance. If you used it, FORGE stays the way it looks now.'],
    ] },
    { id: 'v0.65', items: [
      ['Two ways to see FORGE', 'EZ View is new: bigger text, rounder buttons, everything in the same place. Classic View is the one you know. Swipe below to compare and pick one. You can switch any time in Settings, under Look.'],
      ['Save set stays put', 'During a workout, Save set is always at the bottom of the screen. On a shorter phone everything above it is a little tighter, so the timer shows too.'],
      ['Change workout', 'The button on Home that lets you pick another workout now says so.'],
    ], pickView: true },
    { id: 'v0.64', items: [
      ['Pick any workout', 'Tap Change workout on Home. Your plan is listed first, then every other workout in FORGE, bodyweight ones included. It counts as that day\u2019s workout in your plan unless you switch that off before you start.'],
    ] },
    { id: 'v0.63', items: [
      ['A background with some depth', 'Faint metal triangles instead of plain black or gray. Home glows in the color of your next workout, the workout itself is tinted in its color, and the other screens stay gray.'],
    ] },
    { id: 'v0.62.4', items: [
      ['A softer background', 'When a panel slides up, like Tips or Plates, the screen behind it blurs a little. It clears as the panel goes down. The panels also move slightly slower.'],
    ] },
    { id: 'v0.62.3', items: [
      ['Plates is back on the end', 'On a move, the buttons now read Tips, Demo, Note, Plates. A move with no Plates button still ends with Note.'],
    ] },
    { id: 'v0.62.2', items: [
      ['Timed moves use the timer', 'Carries, hangs, planks and other holds no longer open with a number already filled in. Tap the timer to start and again to stop, and that\u2019s your time. You can still fix it before you save.'],
    ] },
    { id: 'v0.62.1', items: [
      ['More room for a note', 'The box you type a move\u2019s note in is taller, so you can see all of it as you write.'],
    ] },
    { id: 'v0.62', items: [
      ['Pin a note to a move', 'Seat height, or which of two machines you like: tap Note during a workout. It shows under the name every time you do that move, and it goes in your backups.'],
      ['New look', 'A new FORGE logo, with a new hammer strike when the app opens and when you set a record. Your home screen icon can take longer to change, or stay the old one.'],
    ] },
    { id: 'v0.61.10', items: [
      ['New demo videos', 'Nearly every move has a new demo video. They come from the same few channels now, and most run a minute or less.'],
    ] },
    { id: 'v0.61.9', items: [
      ['The button says where it goes', 'After your last set, the button says Next exercise only when there\u2019s a move left to do, even one earlier in the list. When there isn\u2019t, it says Finish last exercise.'],
    ] },
    { id: 'v0.61.8', items: [
      ['Messages always show', 'Inside another app, like from a link in an email, FORGE\u2019s messages could be blocked, even \u201ccouldn\u2019t save this workout\u201d. They\u2019re FORGE\u2019s own pop-ups now.'],
      ['Every record counts', 'The recap now counts a new push-up record without weight on a move you\u2019ve also done with weight.'],
      ['Up next is right', 'It names the move you really go to next, not one you skipped or finished.'],
      ['Smaller fixes', 'Assisted Pistol Squats on Calisthenics Legs open on 8 reps, not 0. The finish banner on the recap moves on every phone.'],
    ] },
    { id: 'v0.61.7', items: [
      ['Easier to read', 'Small print is bigger on every screen, in dark and light. The greys in dark mode are brighter too.'],
      ['Start is always there', 'Start workout stays above the bottom tabs, however long the list is. So does Resume.'],
      ['Sizes on top', 'Light, Normal and Extended moved above the list on Home.'],
      ['More below', 'A slim bar on the right of Home shows how far down you are, whenever there\u2019s more to see.'],
    ] },
    { id: 'v0.61.6', items: [
      ['End works everywhere', 'End did nothing when FORGE was opened inside another app, like from a link in an email. FORGE now asks with its own pop-up, there and for every other button that asks first.'],
    ] },
    ...(feedbackTo() ? [{ id: 'v0.61.5', items: [
      ['Clearer phone question', 'The feedback email now tells you which phone FORGE detected and asks if that\u2019s correct.'],
    ] }, { id: 'v0.61.4', items: [
      ['Send feedback from the recap', 'Finish a workout and there\u2019s an Email feedback button above Done. It opens an email with the questions already in it. Answer what you can and send it.'],
    ] }] : []),
    { id: 'v0.61.3', items: [
      ['Skip a move, still finish', 'Skip the moves you don\u2019t want and Complete workout still shows up. It counts as a finished workout, and the recap lists what you skipped.'],
      ['Forgot to finish?', 'Come back hours after your last set and FORGE asks: finish the workout at that set\u2019s time and date, or keep going. The time away isn\u2019t counted.'],
      ['Both your records', 'Push-ups and other body weight moves keep two records, one with weight and one without. If a plain set wiped your weighted one, it\u2019s back.'],
      ['Delete a set', 'Logged one by mistake? Tap it, then Delete set. Blank reps and weights below 0 can\u2019t be saved any more.'],
      ['Smaller fixes', 'You can pinch to zoom. Long records fit on the Best set card. Clear today\u2019s workout lists what it deletes. If the phone runs out of space, FORGE tells you right away.'],
    ] },
    { id: 'v0.61.2', items: [
      ['Everything moves', 'The demo figures, the opening logo and the PR hammer strike now play on every phone. On some iPhones they stood still.'],
      ['Swipe to close', 'Swipe down on Tips, the plate calculator or any sheet to close it. Tapping above it and Back still work.'],
      ['Fast taps', 'Tapping + or \u2212 quickly no longer zooms the page on iPhone.'],
      ['Easier to read', 'Bigger small print during a workout, and the camera angles on a figure are now real buttons.'],
      ['Demo videos', 'Six moves had a video that was gone, Explosive Push-Ups among them. They have new ones.'],
    ] },
    { id: 'v0.61.1', items: [
      ['Opens on a weak signal', 'FORGE now opens straight from the copy on your phone, so one bar at the gym can\u2019t hold it up. A new version downloads in the background and shows the next time you open FORGE.'],
      ['Skip during an edit', 'Tapping Skip while you were changing a set could break the next move, Tracker and PRs. That\u2019s fixed, and a phone it already happened to repairs itself.'],
      ['Old programs, current weights', 'Go back to a program you ran before and each move opens on the last weight you used for those reps, whichever program that was in.'],
      ['Your No sticks', 'Turn down a new weight and FORGE won\u2019t ask again for your next 3 workouts of that move.'],
      ['Smaller fixes', 'Two quick taps on Save set log one set. An empty weight box asks for a number. Retaking the quiz has a Cancel. Leaving a finished workout by the bottom tabs ends it.'],
    ] },
    { id: 'v0.61', items: [
      ['Arnold Split', 'Chest and back, shoulders and arms, legs, then round again. Find it in Settings under Change program.'],
      ['Bro Split', 'One muscle group a day over five days. It always runs muscle-building reps, whatever goal you pick.'],
      ['You set the pace', 'Both ask how many days a week you train. The workouts stay the same and come round faster or slower. A missed day waits for you.'],
    ] },
    { id: 'v0.60', items: [
      ['Set 1 opens on your top set', 'If you open heavy and back off, set 1 now opens on the heaviest weight you hit for your target reps in at least 2 of your last 3 sessions. One rough day or one lucky set doesn\u2019t change it. Straight sets work as before.'],
      ['Your top set can move up', 'Hit the top of the rep range at that weight two sessions in a row and you get the offer to go up, even if your other sets are lighter.'],
      ['Back off when you need it', 'Set 2 stays at your top weight. If you miss your target reps, you get the option to drop to your usual back-off weight.'],
    ] },
    { id: 'v0.59', items: [
      ['Pick your rest', 'Settings has Short, Recommended and Long rest, above the rest alert volume. You\u2019re on Short: the same timers as before, so nothing changes unless you tap another.'],
      ['Matched to the lift', 'Recommended and Long follow the research for each kind of lift: heavy lifts rest longest, small ones least. The workout time on Home adjusts too.'],
      ['Short rest isn\u2019t a stall', 'On Short, tired later sets no longer count against you: if your first set still hits the top of the range, FORGE won\u2019t suggest a lighter rebuild. Switching rest starts that count over.'],
    ] },
    { id: 'v0.57.3', items: [
      ['Planks in, dead bugs out', 'Plank replaces Dead Bug on Heavy Pull and Back & Core. Side Plank replaces it on Calisthenics Push. Both are timed.'],
      ['Dead Bug is still here', 'Find it in Add exercise, under More moves. Your past dead bug sets and records are kept.'],
    ] },
    { id: 'v0.57.2', items: [
      ['Volume Push, Extended', 'Extended now adds Machine Chest Press and Diamond Push-Ups. Before, it showed the same moves as Normal.'],
      ['Incline and decline push-ups', 'Every push-up has Standard, Incline and Decline when you log a set. Incline (hands up on a bench or box) is easier, Decline (feet up on a bench) is harder. Each set is saved and shown with its angle, and only standard sets count toward records.'],
      ['Push-up tips', 'Every push-up\u2019s Tips now say how to make it easier or harder. The Pike Push-Ups tip had it backwards: feet up makes them harder, hands up makes them easier.'],
    ] },
    { id: 'v0.57.1', items: [
      ['Cancel puts it back', 'Tapping Cancel on the Save settings pop-up now also puts your body weight and age back to what was saved, so nothing you typed is left showing.'],
    ] },
    { id: 'v0.57', items: [
      ['Finish banner', 'Every finished workout opens with a banner: FORGED stamps in with the one number worth knowing, like the weight you moved or how many lifts went up.'],
      ['PR days', 'Set a record and the banner plays the hammer strike, with sound, and names each record and what it beat.'],
      ['Calories burned', 'The recap shows about how many calories the workout burned, from the research tables for lifting, your body weight and the time. It\u2019s an estimate, so it says about.'],
      ['PR sounds switch', 'Settings, under the vibration switch: turn the record sounds off. On iPhone the silent switch mutes them too.'],
      ['See FORGE as a new user', 'At the bottom of Settings: one tap opens a practice copy from the very first screen, the way someone new sees it. Your workouts are not touched. Exit from the header.'],
      ['Save asks first', 'Tapping Save settings now asks before it saves. Cancel on that pop-up closes it and saves nothing, so a stray tap does no harm.'],
    ] },
    { id: 'v0.56.1', items: [
      ['Softer light mode', 'Light mode is now a soft grey instead of bright white, with darker, slightly thicker lines, so it\u2019s easier on the eyes and stays readable with your screen turned down. Dark mode hasn\u2019t changed.'],
      ['Cancel in Settings', 'Settings has a Cancel button under Save settings. It leaves without saving a body weight or age you typed. Everything else in Settings still saves as you tap it.'],
    ] },
    { id: 'v0.56', items: [
      ['Light mode', 'New in Settings, under Appearance: Dark, Light or Match phone. Dark stays the default, and the exercise figures get a light background in Light.'],
      ['Easier to read', 'Small grey labels in dark mode are a little brighter, so they read clearly in a dim gym.'],
      ['See FORGE as a new user', 'In the sandbox, Settings has Start as a new user: it opens FORGE from the very first screen, the way someone new sees it. Only the sandbox copy is cleared.'],
    ] },
    { id: 'v0.55.1', items: [
      ['Warm-up sets', 'Lighter sets before your planned weight count as warm-ups. FORGE only asks whether you want to ease in when your first set at the planned weight falls short.'],
      ['Settings stays put', 'Picking a smallest plate, a unit or a figure in Settings no longer jumps the page back to the top.'],
    ] },
    { id: 'v0.55', items: [
      ['Welcome back', 'Opening FORGE after ten days or more away starts with a welcome back. Your weights stay right where you left them: FORGE no longer takes weight off for time away.'],
      ['You choose when to go up', 'Each exercise opens on last time\u2019s working weight and reps. Hit the top of the range on every set two sessions in a row and FORGE asks whether you want to go up. A stall of three sessions gets the same kind of question about a lighter week. Nothing changes unless you tap it.'],
      ['A tough first set', 'If your first set comes in short of the plan, FORGE asks whether you want to go lighter, do fewer reps or drop a set today. Keep the plan if you\u2019d rather.'],
      ['Weights you can load', 'Barbell suggestions now stay on weights you can make with real plates, like 135 to 145 on lb. Set your smallest plate in Settings: 5 lb (2.5 kg) unless you have smaller.'],
      ['Dips and pull-ups', 'Added weight and assist now get the same suggestions as everything else.'],
      ['Your age', 'Setting up FORGE now asks your age and body weight. Already set up? Add your age in Settings, under body weight. It stays on this phone and goes in your backups.'],
    ] },
    { id: 'v0.54', items: [
      ['Disclaimer and privacy', 'New at the bottom of Settings: what FORGE is and isn\u2019t, when to stop and see a doctor, and where your data lives. Nothing about your workouts changed.'],
    ] },
    { id: 'v0.53', items: [
      ['Wider rep ranges on small lifts', 'Curls, raises, flyes, face pulls and tricep work now run 12 to 15 reps, and dumbbell presses and rows 8 to 12. The weight still goes up 5 lb (2.5 kg) at a time, but only once every set reaches the top of the range, so you earn each jump with reps first.'],
      ['Deload after a stall', 'If you do the same weight three sessions in a row and none of them beats the one before it on reps, FORGE takes about 10% off, rounded to a weight you can load, and you build back up from there. Lifts with a set rep count, like 5, now do this too instead of holding forever.'],
      ['Your own numbers', 'Type any weight you actually use, like 17.5 lb dumbbells. FORGE starts from what you typed: the same weight stays exact, and a jump goes to the next 5 lb (2.5 kg) mark.'],
      ['Arm work on the right days', 'On Power/Hypertrophy PPL, curls are now on pull days and tricep work on push days: Skull Crushers moved to Heavy Push, Incline Dumbbell Curls to Heavy Pull, and the cable and reverse curls to Volume Pull, in place of a second set of Pushdowns. Your history for each move is kept.'],
    ] },
    { id: 'v0.52.1', items: [
      ['Restoring an older backup', 'A backup from before programs existed now picks up the cycle where its workouts left off, instead of starting again at Day 1.'],
      ['Last time card', 'When last time\u2019s sets had different reps, the card lists them (5, 3) instead of reading like 2 sets of 3.'],
    ] },
    { id: 'v0.52', items: [
      ['Weights picked for you', 'Each exercise now starts at a suggested weight. Hit the top of the rep range on every set and FORGE adds 5 lb (2.5 kg) next time. Otherwise it keeps the weight and asks you to beat your reps. After two weeks away it takes 10% off, after four weeks 20%.'],
      ['Safer saving', 'If the phone is too full to save a workout, FORGE now says so and keeps the workout open instead of losing it. Tapping Complete twice no longer saves the workout twice.'],
      ['Safer restore', 'A damaged backup file is turned away before anything changes. After a restore, Undo last restore under Advanced puts back what was on the phone.'],
      ['Swapping days', 'Doing a different day than the one scheduled no longer skips the scheduled day. It comes next.'],
      ['Switching programs', 'Switching to a program you used before starts it at Day 1.'],
      ['Carries in history', 'Exercise history now shows carries by time instead of empty rows.'],
      ['Smaller fixes', 'New lifters who pick 3 days start on the 2 day machine plan. Body weight only changes when you type a new number. Exercise history says kg moved when you use kg.'],
    ] },
    { id: 'v0.51', items: [
      ['Back up moved', 'Back up data and Restore from backup are now under Advanced, at the bottom of Settings. Tap Advanced to open it. A backup still holds everything: workouts, records, calendar and settings, including your body weight and units.'],
      ['Version number', 'The bottom of Settings shows which version of FORGE you have, e.g. FORGE v0.51.'],
    ] },
    { id: 'v0.50', items: [
      ['New look for the demo figures', 'Every exercise demo has a new figure: shading that shows the shape of each muscle, closed fists, proper trainers, and a plain head. The moves are the same.'],
      ['Carries count time', 'The farmer and suitcase carry demos now say Walk for time and count seconds, to match how carries are logged.'],
    ] },
    { id: 'v0.49', items: [
      ['Bodyweight moves: one number', 'Pull-ups, dips, push-ups and the other bodyweight moves no longer have the BW, BW+, BW\u2212 and Free buttons. The weight box starts at 0, which means body weight. Tap + to add weight or \u2212 for assistance (a band or the assist machine). If you type a number instead, tap + Added or \u2212 Assist to say which before you save. Sets you already logged stay as they were.'],
    ] },
    { id: 'v0.48', items: [
      ['A simpler calendar', 'A day you worked out now shows a check in that day\u2019s colour, and nothing else goes on the calendar. Tap a checked day to see what you did. The list under the calendar still has every detail.'],
      ['Clearer day names', 'Days have names instead of letters and codes. Push A (P1) is now Heavy Push and Push B (P2) is Volume Push, and the same for Pull and Legs. Your history is untouched.'],
      ['No Rest button', 'The Rest button next to Start Workout is gone. Just skip the day; the next workout waits for you.'],
      ['Carries are timed', 'Farmer and suitcase carries now log the weight and how long you walked, not reps. Tap the stopwatch when you pick the weights up and again when you set them down, wherever your route goes. Aim for 30 to 60 seconds a set. Carries you already logged stay exactly as they were.'],
    ] },
    { id: 'v0.46', items: [
      ['Rowing machine in yards', 'The rower now follows the Distance setting too: yards on miles, meters on km. Your rows are still saved in meters, so switching changes nothing in your history. Most rowers count in meters, so if yours does, set Distance to km.'],
      ['Units switch at once', 'Change units in Settings in the middle of an exercise and it shows in the new units when you go back. Anything you had typed carries over, converted.'],
    ] },
    { id: 'v0.45', items: [
      ['Units, in Settings', 'Weight in lb or kg, distance in miles or km. Yours stay lb and miles unless you change them. Switching only changes how numbers are shown: your history and records stay exactly as they are.'],
    ] },
    { id: 'v0.43', items: [
      ['Your workouts stay the same', 'Nothing about your program, your history or your records has changed.'],
      ['Program, in Settings', 'Settings now shows which program you run: Power/Hypertrophy PPL. The app has five more for new people, and a short quiz that picks one. There is no need to change anything.'],
      ['Form figures', 'Also in Settings: male or female figures for the exercise demos. Only the male figure exists so far, so both show the same one for now.'],
    ] },
    { id: 'v0.41', items: [
      ['20 new moves', 'Common gym moves that were missing, all in Add exercise under More moves, each with an animated demo: Conventional Deadlift, Front Squat, Hack Squat, Dumbbell Bench Press, Machine Chest Press, Pec Deck, Seated Dumbbell Shoulder Press, Machine Shoulder Press, Reverse Pec Deck, Neutral-Grip Lat Pulldown, T-Bar / Machine Row, Single-Arm Dumbbell Row, Straight-Arm Pulldown, Dumbbell Curls, Cable Curl, Dumbbell Reverse Lunge, Cable Glute Kickback, Leg Press Calf Raise, Plank and Side Plank. Planks log time, like dead hangs.'],
      ['Rowing machine', 'A new cardio option. Log distance in meters and the damper setting.'],
      ['One rename', 'The bodyweight Walking Lunges are now Bodyweight Walking Lunges, so they don\u2019t share a name with the dumbbell version. History and records are untouched.'],
    ] },
    { id: 'v0.40', items: [
      ['Find a move by muscle group or workout', 'Add exercise has two dropdowns under the search box. One picks a muscle group (Chest, Back, Arms, Quads and so on), the other a workout (Push A, Legs A and so on), each with a count. Pick one to see just those moves. Search still works on top of either.'],
    ] },
    { id: 'v0.39', items: [
      ['Add a set', 'Done every planned set of a move and want one more? Tap Add a set under Next exercise. It starts your rest timer, and the extra set is logged like any other. Add as many as you like. Cancel extra set backs out if you change your mind. Once a move has more than four sets, the row shows the latest four.'],
    ] },
    { id: 'v0.38', items: [
      ['Neck work is out', 'No pre-made workout has neck moves now. Each slot got a move that fits its day: lateral raises on Push A (Overhead Tricep Extension takes their old Extended spot), cable lateral raises on Push B, dead bugs on Pull A, Pallof press on Pull B, tibialis raises on Legs A, reverse crunches on Legs B, core work on the calisthenics days, and rear delt flyes and hip thrusts on Back & Core.'],
      ['Neck moves still there', 'All four neck moves are in Add exercise under More moves. Your history and records for them are untouched.'],
      ['Two new moves', 'Cable Lateral Raise and Tibialis Raise, each with an animated demo.'],
    ] },
    { id: 'v0.37', items: [
      ['Kettlebell day', 'A new full-body day in the workout picker, under Extra: swings, goblet squats, presses, rows, cleans, lunges, carries and, on Extended, the Turkish get-up and windmill. It\u2019s a bonus like Back & Core, so it leaves the cycle where it is unless you flip the toggle.'],
      ['Eight new moves', 'Goblet Squat, Single-Arm KB Press, Single-Arm KB Row, Single-Arm KB Floor Press, Kettlebell Clean, Front-Rack Reverse Lunge, Turkish Get-Up and Kettlebell Windmill, each with an animated demo. All eight are also in Add exercise. Log the weight of one bell.'],
    ] },
    { id: 'v0.36', items: [
      ['Plates match your weight', 'The plate calculator opens already loaded for the weight in the box, heaviest plates first. If the plates can\u2019t make it exactly, it shows the closest weights either side.'],
      ['Reps reset each set', 'Every new set starts back on the rep target, so a short set doesn\u2019t make you forget what you were aiming for.'],
    ] },
    { id: 'v0.35', items: [
      ['Workout recap', 'The finish screen now shows how each move went against the last time you did that day: up, level or down, plus your PRs, moves and sets. Power days compare your best set; the other days compare volume, so trading weight for reps still counts, and show the total weight moved.'],
      ['End shows it too', 'Ending a workout early takes you to the recap as well, with the moves you didn\u2019t get to listed at the bottom.'],
      ['Recaps on the calendar', 'Tap a day on the calendar, then Recap beside any workout you logged, to see that session again.'],
    ] },
    { id: 'v0.34', items: [
      ['Records fix themselves', 'Edit a set or clear today\u2019s workout and that move\u2019s record is worked out again from what you logged. A typo no longer leaves a record you can\u2019t beat.'],
      ['No more e1RM', 'Records, history and the PR screen show the set you actually did. The estimated one-rep max is gone.'],
      ['Works with no signal', 'Fonts and icons are saved with the app now, so it looks the same in a dead zone.'],
    ] },
    { id: 'v0.33', items: [
      ['Sizes moved up', 'On the six main days, Light is now the old Normal and Normal is the old Extended. Your saved size was moved down one step, so your usual workout is the same moves as before. Earlier days on the calendar keep the mark they were logged with.'],
      ['New Extended', 'Extended adds two more moves to each main day (three on Legs B): extra arm and forearm work on the push and pull days, hamstrings, inner thigh and glutes on the leg days.'],
      ['Eight new moves', 'Incline Dumbbell Curl, EZ-Bar Skull Crusher, Behind-the-Body Cable Curl, EZ-Bar Reverse Curl, Wrist Curl, Seated Leg Curl, Hip Adduction Machine and Hip Thrust Machine, each with an animated demo. The skull crusher and the reverse curl have a second camera angle. All eight are also in Add exercise.'],
    ] },
    { id: 'v0.32', items: [
      ['Add an exercise', 'On the workout list, tap Add exercise to put any move in the app on today\u2019s session. It counts toward that move\u2019s history and records like any other set.'],
      ['Cardio', 'Treadmill, Stair Stepper, Bike and Elliptical are at the top of that list. Log the time, the distance and the level.'],
      ['Vibration switch', 'Settings, under the rest alert volume: turn the rest-end buzz off or back on.'],
    ] },
    { id: 'v0.31', items: [
      ['Neck work with weight', 'The hand-press isometrics are off the six main days. Neck Flexion is on both push days, Neck Extension on both pull days and a new Side Neck Raise on both leg days. Start at bodyweight, then a 5 lb plate in a towel.'],
      ['New demos', 'Reverse Crunch, Decline Plate Crunch and Side Neck Raise each have an animated demo.'],
    ] },
    { id: 'v0.30.2', items: [
      ['Cable crunch replaced', 'Three moves take its place: Reverse Crunch on Push A, Pallof Press on Legs A and Decline Plate Crunch on Back & Core.'],
    ] },
    { id: 'v0.30.1', items: [
      ['Chest-supported row', 'Now counted as a dumbbell move: enter one dumbbell and the total for both hands shows under it.'],
    ] },
    { id: 'v0.30', items: [
      ['Second camera angle', 'Some demos now have a second view. Tap SIDE, FRONT, ABOVE, BEHIND or SPOTTER in the corner of the figure: push-ups, the bench presses, overhead press, squats, pull-ups, pulldowns, face pulls, leg press and more.'],
      ['Cable attachments', 'Cable moves now say which attachment to clip on, and why, right under the demo.'],
    ] },
    { id: 'v0.29', items: [
      ['Exercise history', 'Tap any record on the PRs tab to see that move over time: top set or volume, the last 3 months, 6 months or all of it. Tap a point for that day’s sets.'],
      ['Trend box', 'During a workout, Trend now shows the change in pounds, reps or seconds over your last three sessions of that move, from any workout day. Tap it for the full history.'],
    ] },
    { id: 'v0.28', items: [
      ['Dumbbells: one hand', 'On dumbbell moves, enter the weight of one dumbbell. The total for both hands shows right under it.'],
      ['10 lb bar', 'The plate calculator has a 10 lb bar option.'],
    ] },
    { id: 'v0.27', items: [
      ['Rest alert volume', 'The alert is a little quieter now. Set it to suit you in Settings, from off to full, and tap Test to hear it.'],
    ] },
    { id: 'v0.26', items: [
      ['Warm-up demos', 'Tap any warm-up move to see it done. Lines that name two moves show both.'],
      ['Dips and Pull-Ups', 'No more "Weighted" in the names. You can still add weight with BW+. The calisthenics version is now BW Pull-Ups.'],
      ['Louder rest alert', 'Higher and louder, so it cuts through gym music, with three quick beeps on zero.'],
    ] },
  ];
  const RELEASE = RELEASES[0];
  // Shown at the bottom of Settings (v0.51). Bump with CACHE_VERSION and
  // APP_VERSION in sw.js, which takes no app.js that says something else (v0.70.4).
  const APP_VERSION = 'v0.73';
  const RELEASE_SHOW_MAX = 5;
  // Shown only on a copy whose earlier dumbbell entries were totals and just got
  // halved. It sits under v0.28, the release that explains one-dumbbell entry.
  const PAIR_FIX_NOTE = ['Your dumbbell history', 'Your earlier dumbbell entries were both hands combined, so they have been halved to one dumbbell. Records and last-time numbers now match what you enter.'];
  const PAIR_FIX_RELEASE = 'v0.28';

  // 'v0.28' -> 28, 'v1.2' -> 1002. Anything else -> -1 (unknown stamp).
  function releaseNum(id) {
    // v0.30 and v0.30.1 both parse; the patch number orders within a release.
    const m = /^v(\d+)\.(\d+)(?:\.(\d+))?$/.exec(String(id || ''));
    return m ? (Number(m[1]) * 1000 + Number(m[2])) * 1000 + Number(m[3] || 0) : -1;
  }

  // The releases this phone hasn't acknowledged, newest first. No stamp, or one
  // we can't read, means the phone predates the card: show only the newest.
  function unseenReleases(seen) {
    const n = releaseNum(seen);
    if (n < 0) return [RELEASE];
    // The one that asks which view to use never falls off the end (v0.67.1).
    return RELEASES.filter(r => releaseNum(r.id) > n).filter((r, i) => i < RELEASE_SHOW_MAX || r.pickView);
  }

  function maybeShowRelease() {
    if (Store.get('seenRelease') === RELEASE.id) return;
    const hasData = Object.keys(Store.getLogs()).length > 0 || Store.get('settings') !== null;
    if (!hasData) { Store.set('seenRelease', RELEASE.id); return; }
    if (document.getElementById('release-overlay')) return;
    const groups = unseenReleases(Store.get('seenRelease'));
    if (!groups.length) return;   // stamped with a newer release than this code knows
    const fixAt = groups.some(g => g.id === PAIR_FIX_RELEASE) ? PAIR_FIX_RELEASE : groups[0].id;
    const listFor = g => `
        <ul class="release-list">
          ${g.items.concat(state.pairFixed && g.id === fixAt ? [PAIR_FIX_NOTE] : []).map(([h, t]) => `<li><b>${h}</b><span>${t}</span></li>`).join('')}
        </ul>`;
    const el = document.createElement('div');
    el.className = 'release-overlay';
    el.id = 'release-overlay';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-labelledby', 'release-title');
    el.innerHTML = `
      <div class="release-card">
        <div class="release-tag">Updated · ${RELEASE.id}</div>
        <h2 class="release-title" id="release-title">What's new</h2>
        ${groups.length === 1 ? listFor(groups[0]) : groups.map(g => `
        <div class="release-ver">${g.id}</div>${listFor(g)}`).join('')}
        ${groups.some(g => g.pickView) ? viewPickerHtml() + `
        <button class="release-btn" id="release-ack" onclick="FORGE.ackRelease(true)"><span id="view-go-name"></span> <i class="ti ti-check"></i></button>`
          : '<button class="release-btn" id="release-ack" onclick="FORGE.ackRelease()">Got it <i class="ti ti-check"></i></button>'}
        ${groups.some(g => g.tour) && !state.workoutActive && !inSample() ? `<button class="action-btn quiz-own" id="release-tour" onclick="FORGE.startTour(this)"><span>${COACH_TEXT.tour.again.btn}</span></button>` : ''}
      </div>`;
    document.body.appendChild(el);
    openViewSlider();
  }

  function ackRelease(pickView) {
    const picked = pickView && document.getElementById('view-slider') ? VIEWS[viewSlideAt()][0] : viewSetting();
    if (picked !== viewSetting()) setView(picked);
    Store.set('seenRelease', RELEASE.id);
    const el = document.getElementById('release-overlay');
    if (el) { el.classList.add('closing'); setTimeout(() => { el.remove(); maybeShowWelcome(); }, REDUCE_MOTION ? 0 : 180); }
    else maybeShowWelcome();
  }

  // ===== NEW RELEASES (v0.61.1, v0.70.4) =====
  // The saved copy opens first, and a new release downloads behind it (sw.js).
  // Every file of this page has loaded by now, so the new release may take over:
  // the next open is all new.
  //
  // v0.70.4: phones keep an app alive for days, and one that never opens again
  // never looked for a release or showed one it had. So coming back to FORGE
  // looks too, and if a newer release is saved on the phone, whole, FORGE opens
  // again as that release. It does so only when nobody would notice more than
  // the opening logo (atRest), before anything is touched, and once for each
  // release, so it can't go round in circles. Every other time it waits for
  // the next time FORGE is opened or comes back.
  //
  // v0.70.8: that was Home only, with no card up, within 5 seconds. A phone left
  // on Settings, or with What's new never tapped away, had the release saved and
  // sat on the old one every time it came back. Now any tab will do, after a
  // minute away, and it opens on that same tab. What's new and Welcome back
  // are not in the way: both show again until their button is tapped.
  const LOOK_EVERY = 60 * 1000;    // coming back again within a minute doesn't look again
  const JUST_BACK = 15 * 1000;     // a release that lands later than this waits (a weak signal took 10 s)
  const AWAY = 60 * 1000;          // a tab other than Home is only left after this long away
  let swReg = null, lookedAt = 0, leftAt = 0, away = 0, backAt = 0;
  let handedOff = false;   // the phone's share menu has a backup, or its file picker is out for one
  const pageRelease = () => Number((/[?&]v=(\d+)/.exec((document.querySelector('script[src*="js/app.js"]') || { src: '' }).src) || [])[1]) || 0;
  const letIn = w => { if (w && w.state === 'installed') w.postMessage({ type: 'SKIP_WAITING' }); };

  function registerSW() {
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('sw.js').then(reg => {
      const watch = w => { if (w) w.addEventListener('statechange', () => letIn(w)); };
      swReg = reg;
      letIn(reg.waiting);
      watch(reg.installing);
      reg.addEventListener('updatefound', () => watch(reg.installing));
      lookForRelease();
    }).catch(() => {});
    // The new release took over while someone was coming back.
    navigator.serviceWorker.addEventListener('controllerchange', openNewer);
    ['pointerdown', 'keydown', 'wheel'].forEach(k => document.addEventListener(k, () => { backAt = 0; }, { capture: true, passive: true }));
    document.addEventListener('visibilitychange', () => {
      backAt = document.visibilityState === 'visible' ? Date.now() : 0;
      if (!backAt) { leftAt = Date.now(); return; }
      away = Math.abs(backAt - leftAt);
      openNewer();
      lookForRelease();
    });
  }

  function lookForRelease() {
    if (!swReg || Math.abs(Date.now() - lookedAt) < LOOK_EVERY) return;
    lookedAt = Date.now();
    letIn(swReg.waiting);
    swReg.update().catch(() => {});   // no signal: the next time
  }

  // Nothing open, typed, counting, half done or unsaved.
  function atRest() {
    return document.visibilityState === 'visible' && !state.reopening && !Sandbox.on && !Sandbox.frozen
      && (state.currentTab === 'home' || away >= AWAY) && !state.needsQuiz && !state.pickedDayId
      && !state.workoutActive && !Store.raw('activeWorkout') && !state.timerRunning
      && !Store.unsaved.size && !handedOff && !youTyped() && !tourComing
      // The first What's new with the two views asks for a pick (#view-slider).
      && !document.querySelector('#splash, .release-overlay:not(#release-overlay):not(#welcome-overlay), #view-slider, #pr-overlay.active, .info-panel.open')
      && !(document.activeElement && document.activeElement.matches('input:not([type="range"]), textarea, select'));
  }

  async function openNewer() {
    const ready = () => backAt > 0 && Math.abs(Date.now() - backAt) < JUST_BACK && atRest();
    try {
      if (!ready() || !navigator.serviceWorker.controller) return;
      // What would open now? The worker hands out its own release's page.
      const mine = pageRelease();
      const theirs = Number((/js\/app\.js\?v=(\d+)"/.exec(await (await fetch('index.html')).text()) || [])[1]) || 0;
      if (!mine || theirs <= mine) return;
      // Saved whole, or a phone with no signal would open on nothing.
      const saved = { cacheName: 'forge-v' + theirs, ignoreSearch: true };
      if (!(await caches.match('index.html', saved)) || !(await caches.match('js/app.js', saved))) return;
      if (!ready() || Number(sessionStorage.getItem('forge_opened')) >= theirs) return;
      sessionStorage.setItem('forge_tab', state.currentTab);
      sessionStorage.setItem('forge_opened', String(theirs));   // can't be written: no reload
      location.reload();
    } catch (e) {}   // not now: the next time FORGE is opened has it
  }

  // The tab FORGE was on when it opened itself again. Used once.
  function tabToOpen() {
    let tab = null;
    try { tab = sessionStorage.getItem('forge_tab'); sessionStorage.removeItem('forge_tab'); } catch (e) {}
    return ['tracker', 'prs', 'settings'].includes(tab) && !state.needsQuiz && !state.workoutActive ? tab : 'home';
  }

  // ===== SANDBOX: ENTER, EXIT, CHROME =====
  // Hidden door: tap the FORGE logo in the header five times, quickly.
  let brandTaps = [];
  function onBrandTap() {
    const now = Date.now();
    brandTaps = brandTaps.filter(t => now - t < 1500);
    brandTaps.push(now);
    if (brandTaps.length < 5) return;
    brandTaps = [];
    if (Sandbox.on) return;   // already in; the header pill is the way out
    askFirst({
      title: 'Enter sandbox?', body: 'A copy of your data to play with. Nothing you log is saved or synced. Exit from the header.', ok: 'Enter sandbox',
      yes: enterSandbox
    });
  }

  function enterSandbox() {
    persistWorkoutState();   // capture a live workout in the real store first
    const copy = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.indexOf('forge_') === 0) copy[k.slice(6)] = localStorage.getItem(k);
    }
    try { sessionStorage.setItem('forge_sandbox', JSON.stringify(copy)); }
    catch (e) { tell('Could not start the sandbox on this device'); return; }
    Sandbox.frozen = true;   // the reload below must not write anything
    location.reload();
  }

  function exitSandbox() {
    Sandbox.frozen = true;   // freeze first: the unload handler tries to persist
    try { sessionStorage.removeItem('forge_sandbox'); } catch (e) {}
    location.reload();       // boots clean from real data, onto Home
  }

  // v0.56: empty the sandbox copy and start over, as a new person would see
  // FORGE. Real localStorage is never read or written here.
  function sandboxNewUser() {
    if (!Sandbox.on) return;
    askFirst({
      title: 'Start as a new user?', body: 'This clears the sandbox copy and opens FORGE as a first-time user. Your real workouts are not touched.', ok: 'Start over',
      yes: () => {
        Sandbox.frozen = true;   // the reload below must not write anything
        try { sessionStorage.setItem('forge_sandbox', '{}'); }
        catch (e) { Sandbox.frozen = false; tell('Could not reset the sandbox on this device'); return; }
        location.reload();
      }
    });
  }

  function setupSandboxChrome() {
    const brand = document.querySelector('.header-brand');
    if (brand) brand.addEventListener('click', onBrandTap);
    if (!Sandbox.on) return;
    document.body.classList.add('sandbox');
    const header = document.querySelector('.header');
    if (!header || document.getElementById('sandbox-pill')) return;
    const pill = document.createElement('button');
    pill.id = 'sandbox-pill';
    pill.className = 'sandbox-pill';
    pill.innerHTML = '<i class="ti ti-flask"></i> ' + (inSample() ? COACH_TEXT.tour.sample.pill : 'Sandbox') + ' <span class="sandbox-x"><i class="ti ti-x"></i> Exit</span>';
    pill.addEventListener('click', inSample() ? leaveSample : exitSandbox);
    header.appendChild(pill);
  }

  // ===== THE TOUR, IN A SAMPLE (v0.73, backlog 26b, 31, 68 and 155c) =====
  // "Would you like us to show you around?" (Jonny, Dec 19). A yes opens a made-up
  // lifter's three months (js/sample.json) in the sandbox, so nothing of it can
  // reach the phone's own workouts, and it goes when the app is closed. The lifter
  // does every tap in the real app; a strip on top says one short thing and the
  // thing to tap glows. Nothing is ever locked: Next and the X are always there.
  //
  // In the sandbox copy, `sample` = { own, at, picked }: it is the sample and not a
  // plain sandbox; whether the phone has a plan of its own to go back to; which beat
  // the tour is on, so a reload picks it up (null once it is over); and whether the
  // look was offered at the end. In sessionStorage, forge_tour_back keeps a plain
  // sandbox that was open before, and forge_tour_after tells the next open that it
  // comes from the tour. On the phone itself only `tour` is kept: the question was
  // answered, so it isn't asked again.
  const SAMPLE_WAIT = 12000;
  const TOUR_LIFT = 'bb-back-squat', TOUR_NEXT = 'db-bench-press', TOUR_DAY = 'fb3-a';
  function sampleState() { return Sandbox.on ? Store.get('sample') : null; }
  function inSample() { return !!sampleState(); }
  function sampleNote(o) { Store.set('sample', Object.assign({}, sampleState(), o)); }
  // Something of their own to go back to: workouts, or a plan already picked.
  function hasOwn() { const s = sampleState(); return s ? !!s.own : !isFreshPhone(); }

  // The sample's dates move so its last workout was always yesterday: after ten
  // days it would open on Welcome back, and nothing would offer more weight.
  function slideSample(s, now) {
    const noon = t => { const d = new Date(t); d.setHours(12, 0, 0, 0); return d.getTime(); };
    const last = Math.max(...Object.values(s.logs).flat().map(e => Date.parse(e.completedAt)));
    const days = Math.round((noon(now) - noon(last)) / 864e5) - 1;
    const moved = t => { const d = new Date(t); d.setDate(d.getDate() + days); return d; };
    const walk = v => Array.isArray(v) ? v.map(walk)
      : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)]))
      : typeof v === 'string' && /^\d{4}-\d\d-\d\dT/.test(v) ? moved(v).toISOString()
      : typeof v === 'number' && v > 1e12 ? moved(v).getTime() : v;
    return walk(s);
  }
  async function loadSample() {
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), SAMPLE_WAIT);
    try {
      const r = await fetch('js/sample.json?v=' + pageRelease(), { signal: stop.signal });
      if (r.status !== 200) throw new Error('sample ' + r.status);
      return await r.json();
    } finally { clearTimeout(t); }
  }

  // The question, before setup on a phone with nothing on it, and from a ?try link.
  // A phone in use is never stopped by it: there the tour is a button on the
  // What's new card and in Settings.
  function showOffer(then) {
    const T = COACH_TEXT.tour.offer, own = hasOwn();
    offerThen = then || null;
    const el = coachOverlay('offer-overlay', `
      <div class="release-tag">${T.tag}</div>
      <h2 class="release-title" id="offer-overlay-title">${T.title}</h2>
      <p class="quiz-sub coach-body">${T.body}</p>
      <button class="release-btn" id="offer-yes" onclick="FORGE.startTour(this)"><span>${T.yes}</span> <i class="ti ti-arrow-right"></i></button>
      <button class="action-btn quiz-own" id="offer-no" onclick="FORGE.offerNo()">${own ? T.noOwn : T.no}</button>
      <p class="tour-note">${T.note}</p>`);
    if (el) el.classList.add('quiz-overlay');
  }
  let offerThen = null, tourComing = false;
  function offerNo() {
    if (tourComing) return;
    closeCoach('offer-overlay');
    Store.set('tour', 'seen');
    const then = offerThen;
    offerThen = null;
    if (then) then(); else if (state.needsQuiz) showQuiz();
  }

  async function startTour(btn) {
    const T = COACH_TEXT.tour, was = sampleState();
    if (tourComing) return;
    if (!was && state.workoutActive) { tell(T.again.busy, T.again.busyBody); return; }
    tourComing = true;
    const word = btn && btn.querySelector && btn.querySelector('span'), said = word && word.textContent;
    const slow = setTimeout(() => { if (word) word.textContent = T.offer.wait; }, 300);
    let s = null;
    try { s = slideSample(await loadSample(), Date.now()); } catch (e) { s = null; }
    clearTimeout(slow);
    if (word) word.textContent = said;
    // A weak signal can take seconds. If they went on to something else, that wins.
    const left = btn && btn.isConnected === false;
    if (!s || left || Sandbox.frozen || youTyped() || (!was && state.workoutActive)) {
      tourComing = false;
      if (!s && !left) tell(T.noSignal, T.noSignalBody);
      return;
    }
    // Their own look and sounds, on someone else's workouts.
    const mine = Store.getSettings();
    ['view', 'theme', 'figure', 'restVolume', 'restVibrate', 'celebrationSound'].forEach(k => { if (k in mine) s.settings[k] = mine[k]; });
    s.seenRelease = RELEASE.id;
    s.sample = { own: hasOwn(), at: 0 };
    const copy = {};
    Object.keys(s).forEach(k => { copy[k] = JSON.stringify(s[k]); });
    try {
      if (Sandbox.on && !was) sessionStorage.setItem('forge_tour_back', JSON.stringify(Sandbox.data));
      sessionStorage.setItem('forge_sandbox', JSON.stringify(copy));
    } catch (e) {
      try { if (!was) sessionStorage.removeItem('forge_tour_back'); if (!Sandbox.on) sessionStorage.removeItem('forge_sandbox'); } catch (x) {}
      tourComing = false;
      tell(T.noRoom);
      return;
    }
    if (!Sandbox.on && tourUp('release-overlay')) Store.set('seenRelease', RELEASE.id);   // from What's new: it has been read
    Sandbox.frozen = true;   // the reload below must not write anything
    location.reload();
  }

  // Out of the sample, to what was there before: a plan of their own, or setup.
  function leaveTour() {
    const s = sampleState();
    if (!s) return;
    const after = !s.own && s.picked ? { view: viewSetting(), theme: themeSetting() } : {};
    Sandbox.frozen = true;   // freeze first, as exitSandbox() does
    try {
      // Removed before anything is put back: a full sessionStorage must never keep
      // someone in the sample.
      const back = sessionStorage.getItem('forge_tour_back');
      sessionStorage.removeItem('forge_tour_back');
      sessionStorage.removeItem('forge_sandbox');
      sessionStorage.setItem('forge_tour_after', JSON.stringify(after));
      if (back !== null) sessionStorage.setItem('forge_sandbox', back);
    } catch (e) {}
    if (!document.querySelector('.info-panel.open')) { location.reload(); return; }
    dropSheets();   // its step back goes first, or the phone's Back would have one too many
    setTimeout(() => location.reload(), 150);
  }
  function leaveSample() {
    const T = COACH_TEXT.tour.sample, own = hasOwn();
    askFirst({ title: T.title, body: own ? T.own : T.fresh, ok: T.go(own), cancel: T.no, yes: leaveTour });
  }
  // The open after it, before anything reads the settings. The look picked at the
  // end is the one thing that comes along, and only to a phone with no plan yet.
  let fromTour = null;
  function backFromTour() {
    try {
      const raw = sessionStorage.getItem('forge_tour_after');
      if (raw === null) return;
      sessionStorage.removeItem('forge_tour_after');
      fromTour = JSON.parse(raw) || {};
    } catch (e) { return; }
    Store.set('tour', 'seen');
    if (!fromTour.view || !isFreshPhone()) return;
    const settings = Store.getSettings();
    settings.theme = fromTour.theme === 'light' ? 'light' : 'dark';
    settings.view = fromTour.view === 'ez' ? 'ez' : 'classic';
    Store.saveSettings(settings);
  }
  // Made up, said on Home, Tracker and PRs too while someone looks around.
  function sampleLine() {
    if (!inSample() || tour) return '';
    const T = COACH_TEXT.tour.sample;
    return `<button class="backup-nudge sample-line" onclick="FORGE.leaveSample()">
      <i class="ti ti-flask"></i><span>${T.line}</span><span class="backup-nudge-go">${T.go(hasOwn())}</span>
    </button>`;
  }

  // ----- The strip and its stops -----
  // Each beat: its stop, its line, what glows, and what the screen looks like once
  // it is done. One function looks at the screen a few times a second, so nothing
  // else in the app knows about the tour, and a sheet closed by a swipe, Back or a
  // tap above it all count the same.
  //
  // TO ADD WHEN THEY SHIP (Jonny: both must be in the tour, and it never shows what
  // isn't there):
  //   - different reps on the left and the right (backlog 161): a beat after Add a
  //     set if it fits the squat's screen, else one line on stop 5, whose move can
  //     be a one-sided one.
  //   - "My gym doesn't have this" (backlog 122): on stop 5, in swapOpen and swapHow.
  let tour = null, tourWatch = null;   // tour = { at, end, h: the strip's height, shown, till: what is being kept in view, and how long }
  const tourUp = id => !!document.getElementById(id);
  const sheetUp = () => document.getElementById('info-panel').classList.contains('open');
  const sheetHas = sel => sheetUp() && !!document.querySelector('#info-panel ' + sel);
  const prUp = () => document.getElementById('pr-overlay').classList.contains('active');
  const tourMove = () => (BEATS[tour.at].stop === 5 ? TOUR_NEXT : TOUR_LIFT);
  const tourEntry = id => state.workoutActive && state.activeWorkoutLog ? state.activeWorkoutLog.exercises.find(e => e.id === id) : null;
  const onTourMove = () => state.workoutActive && state.workoutPhase === 'exercise' && !!document.querySelector('#main-content .exercise-header')
    && (state.activeWorkoutLog.exercises[state.currentExerciseIndex] || {}).id === tourMove();
  const squat = () => tourEntry(TOUR_LIFT) || { sets: [] };
  const setRecord = () => { const p = Store.getPRs()[TOUR_LIFT]; return !!(p && p.date) && localDateOf(p.date) === todayLocal(); };
  const BEATS = [
    { stop: 1, say: 'up', ring: '#coach-yes', done: () => !tourUp('coach-overlay') },
    { stop: 2, say: 'tips', ring: '.exercise-actions [onclick*="showInfo"]', done: () => sheetHas('ol.tip-steps') },
    { stop: 2, say: 'tipsOpen', ring: '#tour-next', done: () => !sheetUp() },
    { stop: 3, say: 'set', ring: '.save-set-btn', done: () => squat().sets.length > 0 && !prUp() },
    // Add a set only shows once the last planned set is in, and someone who used
    // FORGE every day never found it. So the sets left are filled in, and this beat
    // comes up after Next too.
    { stop: 3, say: 'add', ring: '.add-set-btn', always: true, anywhere: true, before: fillSets, done: () => squat().moreSets > 0 || !!squat().completed },
    { stop: 4, say: () => setRecord() ? 'trendRec' : 'trend', ring: '.stat-tap', done: () => sheetHas('.hist-seg-btn') },
    { stop: 4, say: 'trendOpen', ring: '#tour-next', done: () => !sheetUp() },
    { stop: 5, say: 'swap', ring: '#swap-btn', done: () => sheetHas('#swap-sheet') },
    { stop: 5, say: () => tourUp('swap-today') ? 'swapHow' : 'swapOpen', ring: () => tourUp('swap-today') ? '#swap-today' : '.swap-row:not(.taken)',
      back: () => !sheetUp(), anywhere: true, done: () => { const e = tourEntry(TOUR_NEXT); return state.workoutActive && (!e || !!e.cut); } }
  ];
  const STOPS = BEATS[BEATS.length - 1].stop;

  // The rest of the squat's sets, like the one they saved, or as the box stands
  // after a Next. No record is claimed for these.
  function fillSets() {
    const ex = activeExercises()[state.currentExerciseIndex], log = squat();
    if (!ex || ex.id !== TOUR_LIFT || !log.sets) return;
    const box = id => parseFloat((document.getElementById(id) || {}).value);
    const w = box('weight-input') > 0 ? typedW() : 135, r = box('reps-input') > 0 ? box('reps-input') : 8;
    const like = log.sets[log.sets.length - 1] || { weight: w, entered: w, reps: r, repsDisplay: String(r), display: `${lbText(w)} \u00d7 ${r}` };
    while (log.sets.length < slotCount(ex, log)) log.sets.push(Object.assign({}, like, { timestamp: Date.now() }));
    state.editingSetIndex = null;
    state.inputDraft = null;
    state.currentSetIndex = log.sets.length;
    stopTimer();
    renderExercise(document.getElementById('main-content'));
    persistWorkoutState();
  }

  // Puts the app where a beat starts, whatever was tapped before.
  function tourTo(i) {
    tour.at = i;
    ['coach-down-overlay', 'ask-overlay', 'stale-overlay'].forEach(id => { if (tourUp(id)) { if (id === 'ask-overlay') askAnswer(false); else closeCoach(id); } });
    dropSheets();
    if (state.workoutPhase === 'complete') resetWorkoutState();   // they finished it on the way
    if (state.currentTab !== 'home') renderTab('home');
    if (!tourEntry(tourMove())) { if (state.workoutActive) resetWorkoutState(); pickDay(TOUR_DAY); startWorkout(); }
    const offered = () => { if (i > 0 && tourUp('coach-overlay')) coachAnswer(true); };   // Next on the offer takes it
    offered();
    if (!onTourMove()) goToExercise(state.activeWorkoutLog.exercises.indexOf(tourEntry(tourMove())));
    offered();
    if (BEATS[i].before) BEATS[i].before();
    // No rest beeps over the last two stops.
    if (BEATS[i].stop > 3 && state.timerRunning) { stopTimer(); renderExercise(document.getElementById('main-content')); }
    sampleNote({ at: i });
    paintTour();
  }
  function beginTour(at) {
    const T = COACH_TEXT.tour, el = document.createElement('div');
    el.id = 'tour';
    el.className = 'tour';
    el.setAttribute('role', 'region');
    el.setAttribute('aria-label', T.again.btn);
    el.innerHTML = `<div class="tour-top"><span class="tour-k" id="tour-k"></span>
      <button class="skip-btn" id="tour-next" onclick="FORGE.tourNext()">${T.next} <i class="ti ti-arrow-right"></i></button>
      <button class="skip-btn" id="tour-x" onclick="FORGE.leaveTour()" aria-label="${T.leave}"><i class="ti ti-x"></i></button></div>
      <p class="tour-say" id="tour-say" aria-live="polite"></p>`;
    document.body.prepend(el);   // first on the screen, so first for a screen reader
    document.body.classList.add('touring');
    tour = { at: 0, end: 0, h: 0, shown: null, till: 0 };
    tourTo(BEATS[at] ? at : 0);
    tourWatch = setInterval(watchTour, 200);
  }
  function endTour() {
    clearInterval(tourWatch);
    tour = tourWatch = null;
    unring();
    closeCoach('tour');
    document.body.classList.remove('touring');
    stopTimer();
    sampleNote({ at: null });
  }
  function unring(but) { document.querySelectorAll('.tour-ring').forEach(e => { if (e !== but) e.classList.remove('tour-ring'); }); }
  // Next goes to the next stop, or back to this one when they have wandered off.
  function tourNext() {
    if (!tour || prUp()) return;
    if (tour.end) { showTurn(); return; }
    if (tourLost()) { tourTo(tour.at); return; }
    const stop = BEATS[tour.at].stop, i = BEATS.findIndex((b, k) => k > tour.at && (b.stop > stop || b.always));
    if (i < 0) showTurn(); else tourTo(i);
  }
  const TOUR_BEAT = 2200;   // the new move is seen in its place before the last card
  function watchTour() {
    if (!tour || Sandbox.frozen) return;
    const b = BEATS[tour.at];
    if (tour.end) { if (Date.now() - tour.end > TOUR_BEAT) { showTurn(); return; } }
    else if (b.back && !b.done() && b.back()) tour.at--;   // closed the list without picking
    else if (state.workoutActive && (b.anywhere || onTourMove()) && b.done()) {   // a sheet of some other move or tab isn't it
      const next = BEATS[tour.at + 1];
      if (!next) tour.end = Date.now();
      else if (next.stop !== b.stop || next.before) {
        // Quicker than this look at the screen: the next thing is done already, and
        // setting its beat up would close the sheet they just opened.
        tour.at++;
        if (next.before || !onTourMove() || !next.done()) { tourTo(tour.at); return; }
        sampleNote({ at: tour.at });
      }
      else { tour.at++; sampleNote({ at: tour.at }); }
    }
    paintTour();
  }
  const tourVal = v => typeof v === 'function' ? v() : v;
  function tourRing() { const r = tourVal(BEATS[tour.at].ring); return document.querySelector(r); }
  function tourLost() { return !onTourMove() || !tourRing(); }
  function paintTour() {
    const T = COACH_TEXT.tour, b = BEATS[tour.at], lost = !tour.end && tourLost(), t = lost || tour.end ? null : tourRing();
    const put = (id, s) => { const e = document.getElementById(id); if (e && e.textContent !== s) e.textContent = s; };
    put('tour-say', T[tour.end ? 'swapped' : lost ? 'lost' : tourVal(b.say)]);
    put('tour-k', T.where(b.stop, STOPS));
    unring(t);
    const h = document.getElementById('tour').offsetHeight;
    if (h !== tour.h) { tour.h = h; document.body.style.setProperty('--tour-h', h + 'px'); }
    if (!t) { tour.shown = null; return; }
    t.classList.add('tour-ring');
    // Only for its first second (letters that load late can push it away again), and
    // not while a sheet is still on its way out over it.
    if (sheetUp() && !t.closest('#info-panel')) return;
    if (tour.shown !== t) { tour.shown = t; tour.till = Date.now() + 1000; }
    if (Date.now() < tour.till && t.closest('#main-content, .release-card')) t.scrollIntoView({ block: 'nearest' });
  }

  // The end: their own look, then their own plan. Light or dark is asked here and
  // not in setup (Jonny, Dec 19).
  function showTurn() {
    if (tour) endTour();
    closeCoach('coach-overlay');
    dropSheets();
    if (!hasOwn()) sampleNote({ picked: true });
    // They have had it all: closing FORGE from here on never brings the question back.
    // The one thing written past the sandbox, and not when a plain one is waiting.
    try { if (sessionStorage.getItem('forge_tour_back') === null) localStorage.setItem('forge_tour', '"seen"'); } catch (e) {}
    if (coachOverlay('turn-overlay', '')) paintTurn();
  }
  function paintTurn() {
    const T = COACH_TEXT.tour.turn, own = hasOwn(), pair = (k, now, list) => `<span class="fig-pick theme-pick" id="turn-${k}">${list.map(([v, name]) => pickBtn(now === v, `FORGE.turnLook('${k}', '${v}')`, name)).join('')}</span>`;
    document.querySelector('#turn-overlay .release-card').innerHTML = `
      <div class="release-tag">${T.tag}</div>
      <h2 class="release-title" id="turn-overlay-title">${T.title}</h2>
      <p class="quiz-sub coach-body">${T.body}</p>
      ${own ? '' : `<div class="tour-look"><span class="settings-k">${T.look}</span>
        ${pair('view', viewSetting(), VIEWS)}${pair('theme', themeSetting(), [['dark', 'Dark'], ['light', 'Light']])}</div>`}
      <button class="release-btn" id="turn-go" onclick="FORGE.leaveTour()">${own ? T.own : T.fresh} <i class="ti ti-arrow-right"></i></button>
      <button class="action-btn quiz-own" id="turn-stay" onclick="FORGE.turnStay()">${T.stay}</button>`;
  }
  function turnLook(what, v) {
    if (what === 'view') setView(v); else setTheme(v);
    paintTurn();
  }
  // Right where they were, without the strip. The header says Sample and is the way out.
  function turnStay() {
    closeCoach('turn-overlay');
    if (state.workoutActive) renderWorkoutView();
  }

  // ===== NAVIGATION =====
  // ===== PANELS & THE BACK GESTURE =====
  // Installed as a PWA there is no browser chrome, so a back-swipe with nothing
  // on the history stack closes the app outright. Opening a panel pushes one
  // history entry; the gesture pops that instead and simply dismisses the sheet.
  // Every close routes through history.back() so the two paths cannot disagree.
  let panelPushed = false;
  let panelLeaving = 0;        // when a close was asked for: the browser takes a moment to go back

  // day: the workout the sheet belongs to, for its color. Set on every open: one
  // sheet box serves them all, and it kept the last color it was given (v0.69.4).
  // A closed sheet is only slid off the screen, so it is inert too, or a screen
  // reader and the Tab key still reach its buttons (v0.69.4).
  function showPanel(panelId, day) {
    const panel = document.getElementById(panelId);
    panel.classList.remove('power', 'hypertrophy', 'calisthenics', 'core', 'kettlebell');
    if (day) panel.classList.add(toneClass(day));
    panel.removeAttribute('inert');
    // v0.64: a sheet opens at its top, not where a longer one before it was left.
    if (!panel.classList.contains('open')) panel.scrollTop = 0;
    panel.classList.add('open');
    document.getElementById('info-backdrop').classList.add('open');
    if (!panelPushed) {
      panelPushed = true;
      try { history.pushState({ forgePanel: true }, ''); } catch (e) {}
    }
  }

  // v0.72: one sheet opened from another (the EZ bar's, from the plate calculator).
  // It gets a history entry of its own, so Back, a swipe and a tap outside close
  // that one and bring back the one before it, as it was left.
  let sheetUnder = null;       // the sheet to come back to
  function showOver(panelId, underId, day) {
    sheetUnder = { id: underId, day: day };
    try { history.pushState({ forgePanel: true }, ''); } catch (e) {}
    closeSheet(underId);
    showPanel(panelId, day);
  }
  function backUnder() {
    const u = sheetUnder;
    sheetUnder = null;
    closeSheet('info-panel');
    showPanel(u.id, u.day);
  }
  function closeSheet(panelId) {
    const p = document.getElementById(panelId);
    if (!p) return;
    p.classList.remove('open');
    p.setAttribute('inert', '');
    settleSheet(p);            // from where a swipe left it, it slides the rest of the way out
  }

  let sheetGone = null;   // v0.71: what to say once the sheet has closed
  function hidePanels() {
    sheetUnder = null;
    ['info-panel', 'plate-panel'].forEach(closeSheet);
    const bd = document.getElementById('info-backdrop');
    if (bd) bd.classList.remove('open');
    if (window.ForgeFigures) window.ForgeFigures.stopAll();
    state._sheetDate = null;
    const then = sheetGone;
    sheetGone = null;
    if (then) then();
  }

  // ----- Swipe a sheet down to close it (v0.61.2) -----
  // Works from anywhere on a sheet that is scrolled to its top. It stays out of
  // the way of a scrolled sheet, a sideways or upward drag, sliders, and the
  // boxes and list under an open keyboard (there, only the strip with the
  // handle closes it). It ends in dismissPanel(), the same as Back or a tap
  // above the sheet.
  const SWIPE = { slop: 6, strip: 40, far: 110, part: 0.3, flick: 0.5, flickMin: 24 };
  function settleSheet(panel) {
    panel.style.transition = '';
    panel.style.transform = '';
    fadeBackdrop('');
  }
  // v0.62.4: the blur behind a sheet follows the finger too. '' gives it back
  // to the stylesheet, which fades it the rest of the way, in or out.
  function fadeBackdrop(shown) {
    const bd = document.getElementById('info-backdrop');
    if (!bd) return;
    bd.style.transition = shown === '' ? '' : 'none';
    bd.style.opacity = shown;
  }
  function swipeMayStart(panel, e) {
    if (e.touches.length !== 1 || !panel.classList.contains('open') || panel.scrollTop > 0) return false;
    if (window.visualViewport && window.visualViewport.scale > 1.01) return false;   // v0.61.3: zoomed in, a drag looks around
    const el = e.target;
    if (el.closest('input[type="range"], .wo-grip')) return false;   // v0.66: a grip moves its row
    for (let n = el; n && n !== panel; n = n.parentElement) if (n.scrollTop > 0) return false;
    if (e.touches[0].clientY - panel.getBoundingClientRect().top < SWIPE.strip) return true;
    if (el.closest('input, textarea, select')) return false;
    const typing = document.activeElement && panel.contains(document.activeElement)
      && document.activeElement.matches('input, textarea')
      && (!window.visualViewport || parseFloat(document.documentElement.style.getPropertyValue('--kb')) > 0);
    return !typing;
  }
  function setupSheetSwipe(panel) {
    let g = null;
    const drop = () => { if (g && g.on) settleSheet(panel); g = null; };
    panel.addEventListener('touchstart', e => {
      drop();
      if (!swipeMayStart(panel, e)) return;
      const t = e.touches[0];
      g = { x: t.clientX, y: t.clientY, dy: 0, v: 0, at: e.timeStamp, on: false };
    }, { passive: true });
    // Not passive: once it is a swipe, the browser must not scroll or bounce too.
    panel.addEventListener('touchmove', e => {
      if (!g) return;
      if (e.touches.length !== 1) { drop(); return; }
      const t = e.touches[0];
      if (!g.on) {
        const dx = Math.abs(t.clientX - g.x), dy = t.clientY - g.y;
        if (dx < SWIPE.slop && Math.abs(dy) < SWIPE.slop) return;   // still a tap
        if (dy <= dx || !e.cancelable) { g = null; return; }        // up, sideways, or already scrolling
        g.on = true;
        g.y = t.clientY;
        panel.style.transition = 'none';
      }
      if (e.cancelable) e.preventDefault();
      const dy = Math.max(0, t.clientY - g.y), dt = e.timeStamp - g.at;
      if (dt > 0) g.v = (dy - g.dy) / dt;
      g.dy = dy;
      g.at = e.timeStamp;
      panel.style.transform = 'translateY(' + dy + 'px)';
      fadeBackdrop(Math.max(0, 1 - dy / (panel.offsetHeight || 400)).toFixed(3));
    }, { passive: false });
    panel.addEventListener('touchend', e => {
      if (!g || !g.on) { g = null; return; }
      const far = g.dy > Math.min(SWIPE.far, (panel.offsetHeight || 400) * SWIPE.part);
      const flick = g.v > SWIPE.flick && g.dy > SWIPE.flickMin && e.timeStamp - g.at < 80;
      if (!far && !flick) { drop(); return; }
      g = null;
      panel.style.transition = '';
      if (document.activeElement && panel.contains(document.activeElement)) document.activeElement.blur();
      dismissPanel();
    });
    panel.addEventListener('touchcancel', drop);
  }

  function dismissPanel() {
    if (panelPushed) {
      // v0.70: a second tap before the first one has gone back went back twice,
      // and out of the app.
      if (Date.now() - panelLeaving < 500) return;
      panelLeaving = Date.now();
      history.back();          // popstate below does the hiding
    } else {
      hidePanels();
    }
  }

  // Every sheet at once, the one under another too (the EZ bar over Plates): the tour
  // goes on from wherever someone is.
  function dropSheets() {
    if (!document.querySelector('.info-panel.open')) return;
    if (!sheetUnder || !panelPushed || Date.now() - panelLeaving < 500) { dismissPanel(); return; }
    sheetUnder = null;
    panelLeaving = Date.now();
    history.go(-2);
  }

  window.addEventListener('popstate', function() {
    askAnswer(false);          // a question over the sheet goes with it, as a No
    panelLeaving = 0;
    if (sheetUnder) { backUnder(); return; }
    if (panelPushed) {
      panelPushed = false;
      hidePanels();
    }
  });

  function setupNavigation() {
    document.querySelectorAll('.nav-item').forEach(btn => {
      btn.addEventListener('click', () => {
        renderTab(btn.dataset.tab);
      });
    });
    document.getElementById('info-backdrop').addEventListener('click', () => {
      dismissPanel();
    });

    // Enter on any number input closes the phone keyboard instead of forcing a
    // swipe-back. Attached to #main-content rather than the inputs themselves
    // because every render destroys and rebuilds them.
    document.getElementById('main-content').addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target.tagName === 'INPUT') {
        e.preventDefault();
        e.target.blur();
      }
    });
    document.getElementById('main-content').addEventListener('input', (e) => {
      state.savedAt = null;
      if (['weight-input', 'reps-input', 'seconds-input'].includes(e.target.id)) numberGiven(e.target.id);
      if (e.target.id === 'seconds-input') showFixedTime();
    });

    document.getElementById('main-content').addEventListener('scroll', updateScrollCue, { passive: true });

    trackKeyboard();
    document.querySelectorAll('.info-panel').forEach(setupSheetSwipe);
  }

  // Android's keyboard slides over the page without shrinking it, so a sheet
  // pinned to the bottom ends up under the keys (Add exercise search, v0.38.2).
  // visualViewport is the part of the screen still showing; whatever it lost at
  // the bottom is keyboard. --kb holds that height and lifts open sheets by it.
  function trackKeyboard() {
    const vv = window.visualViewport;
    if (!vv) return;
    const update = () => {
      // v0.61.3: pinch zoom also shrinks the part showing. Taken back to its
      // unzoomed height, what's missing is keyboard again.
      const zoomed = vv.scale > 1.01;
      let covered = Math.round(window.innerHeight - vv.height * (zoomed ? vv.scale : 1) - (zoomed ? 0 : vv.offsetTop));
      if (covered < 80) covered = 0;   // toolbar wobble, not a keyboard
      document.documentElement.style.setProperty('--kb', covered + 'px');
    };
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    update();
  }

  function renderTab(tab) {
    // v0.61.1: a finished workout is over once its recap is left, by Done or by
    // a bottom tab. It used to stay "in progress" until Done was found.
    if (state.workoutActive && state.workoutPhase === 'complete') leaveRecap();
    if (state.currentTab !== 'settings') { state.setFolder = null; state.setMore = false; }   // Settings opens with every folder shut
    if (state.currentTab === 'settings' && tab !== 'settings') backupPicked();
    state.currentTab = tab;
    document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
    const activeBtn = document.querySelector(`.nav-item[data-tab="${tab}"]`);
    if (activeBtn) activeBtn.classList.add('active');
    updateHeaderDate();

    const main = document.getElementById('main-content');
    captureDraft();
    leaveHome();
    main.scrollTop = 0;
    if (tab !== 'home') setBackdrop('gray');
    switch(tab) {
      case 'home': renderHome(main); break;
      case 'tracker': renderTracker(main); break;
      case 'prs': renderPRs(main); break;
      case 'settings': renderSettings(main); break;
    }
  }

  // Header readout: 2026.09.29 · TUE
  function updateHeaderDate() {
    const el = document.getElementById('header-date');
    if (!el) return;
    const d = new Date();
    const dow = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'][d.getDay()];
    el.textContent = `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')} · ${dow}`;
  }

  // ===== HOME SCREEN =====
  function renderHome(el) {
    refreshCycle();
    const scheduled = nextDay();
    // While a session runs, Home describes that session, not the next pick.
    const day = state.workoutActive ? activeDay() : selectedDay();
    const workout = FORGE_DATA.workouts[day.id];
    const typeClass = toneClass(day);
    setAppTone(typeClass);
    setBackdrop('glow');
    const isAlt = !state.workoutActive && !!state.pickedDayId;
    const plan = state.workoutActive ? null : planFor(workout, state.workoutSize);
    const exs = plan ? plan.map(x => x.ex) : activeExercises();

    // Anything already logged today, so a second session shows context
    const todayStr = todayLocal();
    const todayEntries = Store.getCompletedDays().filter(c => c.date === todayStr);
    const doneLine = todayEntries.length
      ? `<div class="today-done-line">Already logged today: ${todayEntries.map(entryName).join(', ')}</div>`
      : '';
    const label = state.workoutActive ? 'In progress' : isAlt ? 'Swapped in' : todayEntries.length ? 'Next up' : 'Today';
    const pad2 = n => String(n).padStart(2, '0');

    el.innerHTML = `
      <section class="home-readout ${typeClass}">
        <div class="ro-label"><span class="ro-accent">${label}</span> · Cycle ${pad2(state.cycleIndex + 1)} / ${pad2(cycleLen())}</div>
        <div class="ro-row">
          <h1 class="ro-name${day.name.length > 12 ? ' long' : ''}">${day.name}</h1>
        </div>
        <div class="ro-meta">${day.label} · ${exs.length} movements · ~${minutesNow(workout, (state.activeWorkoutLog && state.activeWorkoutLog.size) || state.workoutSize)} min</div>
        ${doneLine}
      </section>
      ${renderBackupNudge()}${sampleLine()}
      ${renderWeekStrip(typeClass)}
      ${renderDayPicker(scheduled, day, typeClass)}
      ${renderSizePicker(workout, typeClass)}
      ${renderMoveTable(exs, typeClass, plan && plan.map(x => x.key))}
    `;
    const dock = document.getElementById('home-dock');
    dock.innerHTML = buildActionArea(typeClass);
    dock.hidden = false;
    watchHomeScroll(el);
  }

  // ===== HOME'S SCROLL BAR AND PINNED BUTTON (v0.61.7) =====
  // Start workout sits in #home-dock above the tabs, outside the page that
  // scrolls. #scroll-cue shows how far down Home is, for as long as Home is
  // taller than the screen. Both belong to Home only: every other screen is
  // drawn through renderTab() or renderWorkoutView(), which put them away here.
  let homeSizes = null;
  function leaveHome() {
    const dock = document.getElementById('home-dock');
    if (dock.hidden) return;
    if (homeSizes) homeSizes.disconnect();
    dock.innerHTML = '';   // no second Start or Resume button behind other screens
    dock.hidden = document.getElementById('scroll-cue').hidden = true;
    document.getElementById('main-content').scrollTop = 0;   // Start works from anywhere on Home; the workout opens at its top
  }

  function watchHomeScroll(main) {
    if (window.ResizeObserver) {
      if (!homeSizes) homeSizes = new ResizeObserver(updateScrollCue);
      homeSizes.disconnect();
      [main, ...main.children].forEach(n => homeSizes.observe(n));   // a font arriving late or a turned phone changes the length
    }
    updateScrollCue();
  }

  const CUE_THUMB_MIN = 32;
  function updateScrollCue() {
    const main = document.getElementById('main-content'), cue = document.getElementById('scroll-cue');
    if (document.getElementById('home-dock').hidden) return;   // not on Home
    const more = main.scrollHeight - main.clientHeight;
    cue.hidden = more < 2;
    if (cue.hidden) return;
    const track = cue.clientHeight;
    const thumb = Math.max(CUE_THUMB_MIN, Math.round(track * main.clientHeight / main.scrollHeight));
    const at = Math.min(1, Math.max(0, main.scrollTop / more));   // iPhones scroll past both ends and bounce back
    cue.firstElementChild.style.height = thumb + 'px';
    cue.firstElementChild.style.transform = `translateY(${Math.round((track - thumb) * at)}px)`;
  }

  // ===== v0.16 HOME HELPERS =====
  // One tone name per day: power (amber), hypertrophy (cyan), calisthenics
  // (green), core (violet) or kettlebell (rose). The CSS turns it into the accent colour.
  function toneClass(day) {
    const t = toneOf(day);
    return t === 'hyp' ? 'hypertrophy' : t === 'cal' ? 'calisthenics' : t === 'core' ? 'core' : t === 'kb' ? 'kettlebell' : 'power';
  }

  // Tints the whole app (nav underline, header) with the day in front of you.
  function setAppTone(tone) {
    const app = document.getElementById('app');
    if (!app) return;
    app.classList.remove('power', 'hypertrophy', 'calisthenics', 'core', 'kettlebell');
    app.classList.add(tone);
  }
  // The triangles behind the app (v0.63): 'glow' on Home, in the color of the
  // workout it shows; 'color' in a workout, warm-up to recap, in that workout's
  // own; 'gray' on the screens that aren't about one day. The color itself comes
  // from setAppTone(), so that goes first.
  function setBackdrop(look) {
    const bg = document.getElementById('app-bg');
    if (bg) bg.dataset.look = look;
    paintStatusBar();
  }

  // Which cycle slot lands on a day this many days from today. If today
  // already has a workout or a rest logged, tomorrow is the next slot;
  // if not, today is still the scheduled slot and tomorrow is the one after.
  function projectedIndex(daysAhead) {
    const len = cycleLen();
    const todayStr = todayLocal();
    const todayUsed = Store.getCompletedDays().some(c =>
      c.date === todayStr && (c.type === 'rest' || c.slotId !== null));
    const step = todayUsed ? daysAhead - 1 : daysAhead;
    return ((state.cycleIndex + step) % len + len) % len;
  }

  function entriesByDate() {
    const byDate = {};
    Store.getCompletedDays().forEach(c => {
      if (!byDate[c.date]) byDate[c.date] = [];
      byDate[c.date].push(c);
    });
    Object.keys(byDate).forEach(d => byDate[d].sort((a, b) => (sortKey(a) < sortKey(b) ? -1 : 1)));
    return byDate;
  }

  function dateStrOf(d) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  // Rolling week: two days back, today, four ahead. Past days and today open
  // the day sheet (same as the calendar). One with nothing on it has a faint
  // plus, which opens the activities (v0.71). Days ahead are blank and do nothing.
  function renderWeekStrip(typeClass) {
    const byDate = entriesByDate(), acted = actsByDate();
    const now = new Date();
    const DOW = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
    let cells = '';
    for (let off = -2; off <= 4; off++) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + off);
      const ds = dateStrOf(d);
      const entries = byDate[ds] || [];
      const mark = dayMark(entries);
      const past = off <= 0, did = past && acted[ds];
      const codes = mark.html + (did ? actMarks(did, !!mark.html) : '') || (past ? '<i class="ti ti-plus day-add"></i>' : '');
      const cls = (off === 0 ? 'wk-day today' : off > 0 ? 'wk-day future' : 'wk-day') + mark.cls + (did ? ' acted' : '');
      const inner = `<span class="wk-dow">${DOW[d.getDay()]}</span><span class="wk-date">${String(d.getDate()).padStart(2, '0')}</span><span class="wk-codes">${codes}</span>`;
      cells += past || mark.html
        ? `<button class="${cls}" onclick="FORGE.openDaySheet('${ds}')" aria-label="${ds}"${did ? ` aria-description="${noteEsc([...new Set(did.map(actName))].join(', '))}"` : ''}>${inner}</button>`
        : `<div class="${cls}" aria-label="${ds}">${inner}</div>`;
    }
    return `
      <section class="week ${typeClass}">
        <div class="week-head">
          <span class="week-head-label">This week</span>
          <span class="week-head-links">
            <button class="link-btn" onclick="FORGE.openKeySheet()"><i class="ti ti-help-circle"></i>Key</button>
            <button class="link-btn acc" onclick="FORGE.openTracker()">Month <i class="ti ti-chevron-right"></i></button>
          </span>
        </div>
        <div class="week-strip">${cells}</div>
      </section>
    `;
  }

  // v0.66.2: 'leg' or 'side' on a move done one side at a time (MOVES[id].each),
  // else ''. The screens spell it out; the "ea" typed in the programs stays as
  // it is, because saved workouts are matched on it (ranSameReps).
  function eachOf(ex) {
    const m = typeof MOVES !== 'undefined' ? MOVES[ex.id] : null;
    if (m) return m.each || '';
    return /\b(ea|each)\b/.test(String(ex.reps)) ? 'side' : '';   // a move FORGE no longer has
  }
  // The reps with "ea", "each" or "each leg" taken off the end.
  function bareReps(ex) { return String(ex.reps).replace(/\s*\b(ea|each)\b.*$/i, ''); }
  // The reps for the lists: "10-12 each leg", "30-60s each side", "MAX each leg".
  function shortReps(ex) {
    const s = bareReps(ex), each = eachOf(ex);
    const n = /fail/i.test(s) ? 'F' : /max/i.test(s) ? 'MAX'
      : ex.far ? s.replace(' ', '\u00a0') : s.replace(/\s*reps?/i, '').replace(/ dir x /i, 'D×').replace(/\s+/g, '');
    return each ? `${n} <span class="each">each ${each}</span>` : n;
  }
  function shortRest(label) {
    return String(label || '').replace(/\s*sec(onds)?/i, 's').replace(/\s*min/i, 'm');
  }
  // v0.66.2 (Jonny): a line that runs over breaks between its parts, never inside
  // one, so "Rest" and "60 sec" stay together. The dot stays with the part before it.
  // \u2060 is an invisible mark that stops a break after the hyphen in "8-9".
  function keepWords(s) { return s.replace(/ /g, '\u00a0').replace(/-(?=\d)/g, '-\u2060'); }

  // "10-12" reads "10-12 reps", on a one-sided move "10-12 reps each leg",
  // anything else as written ("to failure", "30-60s each side", "30s").
  function repsText(ex) {
    const s = bareReps(ex), each = eachOf(ex);
    return s + (/^\d+(?:-\d+)?$/.test(s) ? ' reps' : '') + (each ? ' each ' + each : '');
  }

  // Today's movements as a spec table. During a session, finished rows grey out.
  // keys: the slots, before a workout starts: a tap on a row swaps that move (v0.70).
  function renderMoveTable(exs, typeClass, keys) {
    const log = state.workoutActive && state.activeWorkoutLog ? state.activeWorkoutLog.exercises : null;
    const rows = exs.map((ex, i) => {
      const done = log && log[i] && log[i].completed;
      return `
        <div class="mt-row${done ? ' done' : ''}"${keys ? ` data-key="${keys[i]}" role="button" tabindex="0" onclick="FORGE.openSwap('${keys[i]}')" onkeydown="FORGE.rowKey(event)"` : ''}>
          <span class="mt-n">${String(i + 1).padStart(2, '0')}</span>
          <span class="mt-name"><span class="mt-name-text">${ex.name}</span>${ex.swapFor ? '<i class="ti ti-switch" role="img" aria-label="Swapped in"></i>' : ''}${roleTag(ex)}</span>
          <span class="mt-sr">${isCardio(ex) ? 'Cardio' : ex.sets + '×' + shortReps(ex)}</span>
          <span class="mt-rest">${isCardio(ex) ? '\u2014' : shortRest(restLabelOf(ex))}</span>
        </div>`;
    }).join('');
    return `${keys ? `
      <div class="order-how swap-hint">${COACH_TEXT.swap.hint}</div>` : ''}
      <section class="move-table ${typeClass}">
        <div class="mt-head"><span>#</span><span>Movement</span><span>S×R</span><span>Rest</span></div>
        ${rows}
      </section>
    `;
  }

  // Row under the today card: which workout, and whether it counts.
  function renderDayPicker(scheduled, day, typeClass) {
    if (state.workoutActive) return '';
    const advances = selectedAdvances();
    const isAlt = !!state.pickedDayId;
    return `
      <div class="day-picker-row ${typeClass}">
        <div class="dp-pair">
          <button class="day-picker-btn" onclick="FORGE.openPickerSheet()">
            <span class="dp-name">Change workout</span>
            <i class="ti ti-chevron-down"></i>
          </button>
          <button class="day-picker-btn" onclick="FORGE.openOrderSheet()">
            <span class="dp-name">Change order</span>
            <i class="ti ti-chevron-down"></i>
          </button>
        </div>
        ${isAlt ? `
        <button class="counts-toggle ${advances ? 'on' : ''}" onclick="FORGE.toggleCountsAs()">
          <i class="ti ti-${advances ? 'square-check' : 'square'}"></i>
          ${advances ? (FORGE_DATA.cycleDays.some(d => d.id === state.pickedDayId) ? `Swap · ${scheduled.name} comes next` : `Counts as ${scheduled.name}`) : `Bonus · cycle stays on ${scheduled.name}`}
        </button>` : ''}
      </div>
    `;
  }

  // v0.64: every workout in the app, on every program (Jonny, Dec 25: "Everyone
  // should be able to pick from any workout. List their plan first, but show all
  // the options."). Own plan first, the scheduled day on top, then the rest by
  // type (DAY_KINDS in programs.js) with the plan each one comes from.
  function openPickerSheet() {
    const scheduled = nextDay();
    const current = selectedDay();
    const own = FORGE_DATA.cycleDays;
    const isOwn = id => own.some(d => d.id === id);

    const row = (d, sub) => {
      const w = FORGE_DATA.workouts[d.id];
      const n = w ? planFor(w, state.workoutSize).length : 0;
      const m = w ? minutesNow(w, state.workoutSize) : 0;
      const on = d.id === current.id;
      return `
        <button class="pick-row ${toneOf(d)} ${on ? 'selected' : ''}" data-day="${d.id}"
                onclick="FORGE.pickDay('${d.id === scheduled.id ? 'scheduled' : d.id}')">
          <span class="pick-tone ${toneOf(d)}"></span>
          <span class="pick-body">
            <span class="pick-name">${d.name}</span>
            <span class="pick-sub">${sub} \u00b7 ${n} ex \u00b7 ~${m}m</span>
          </span>
          ${on ? '<i class="ti ti-check"></i>' : ''}
        </button>`;
    };
    const from = d => planOfDay(d.id) || (d.advancesByDefault === false ? 'Bonus' : d.label);

    document.getElementById('info-panel-content').innerHTML = `
      <div class="info-panel-title">Today's workout</div>
      <div class="sheet-note pick-lead">Your plan first, then every other workout in FORGE.</div>

      <div class="sheet-section-label">Your plan \u00b7 ${FORGE_DATA.program.name}</div>
      ${row(scheduled, 'Scheduled')}
      ${own.filter(d => d.id !== scheduled.id).map(d => row(d, 'Swap')).join('')}

      ${isOwn(current.id) ? '' : `<div class="sheet-section-label">Picked for today</div>
      ${row(current, from(current))}`}

      <div class="pick-more">All other workouts</div>
      <div class="sheet-note">Any of these counts as <strong>${scheduled.name}</strong>, so your plan moves on. The two under Bonus don\u2019t count. You can change that on Home before you start.</div>
      ${DAY_KINDS.map(k => {
        const days = k.days.filter(id => !isOwn(id)).map(dayById).filter(Boolean);
        return days.length ? `<div class="sheet-section-label">${k.label}</div>
      ${days.map(d => row(d, from(d))).join('')}` : '';
      }).join('')}
    `;
    showPanel('info-panel', current);
  }

  // ===== CHANGE ORDER (v0.66) =====
  // Jonny, Dec 25. On Home, Change order opens the day's list with grips, and
  // the order is kept for that workout until Reset order. In a workout the same
  // grips are on the list, and a move there is for that day only: it reorders
  // the log's own entries, so sets, skips and added moves go with their move.
  // v0.66.1 (Jonny): the workout list has no grips until Change order is tapped
  // there (state.sorting), because a thumb that meant to scroll moved a row.
  // state.moves: the moves made since the sheet opened, or in this workout, each
  // with the order before it, so the last one can always be undone.
  function openOrderSheet() {
    if (state.workoutActive) return;
    state.gripOpen = null;
    state.moves = [];
    renderOrderSheet();
    showPanel('info-panel', selectedDay());
  }

  function renderOrderSheet() {
    const day = selectedDay(), workout = FORGE_DATA.workouts[day.id];
    if (!workout) return;
    const rows = planFor(workout, state.workoutSize), low = mainMovedDown(workout, rows);
    document.getElementById('info-panel-content').innerHTML = `
      <div class="info-panel-title">Change order</div>
      <div class="sheet-section-label">${day.name} \u00b7 ${SIZE_META[state.workoutSize].label}</div>
      <div class="order-how">${COACH_TEXT.order.how}</div>
      <div class="workout-overview-list order-list ${toneClass(day)}" data-where="day">
        ${rows.map(({ key, ex }, i) => `
        <div class="wo-item" data-key="${key}">
          <div class="wo-num">${String(i + 1).padStart(2, '0')}</div>
          <div class="wo-item-info">
            <div class="wo-item-name">${ex.name}${roleTag(ex)}</div>
            <div class="wo-item-detail">${isCardio(ex) ? 'Cardio' : `${ex.sets} \u00d7 ${shortReps(ex)}`}</div>
            ${key === low ? mainNote() : ''}
          </div>
          ${gripHtml(ex, key, i, rows.length)}
        </div>`).join('')}
      </div>
      <div class="sheet-note">FORGE keeps this order for ${day.name}.</div>
      ${orderBar('<button class="release-btn" id="order-done" onclick="FORGE.dismissPanel()">Done <i class="ti ti-check"></i></button>')}
      <button class="action-btn" id="order-reset" onclick="FORGE.resetOrder()" ${Store.getDayOrder()[workout.id] ? '' : 'disabled'}><i class="ti ti-rotate-2"></i> Reset order</button>`;
  }

  // Done, and above it what moved last with its Undo. It stays in view while
  // the list scrolls.
  function orderBar(done) {
    const m = state.moves.slice(-1)[0];
    return `<div class="order-bar">${m ? `<div class="order-msg"><span>${m.name} moved to ${m.to}</span><button class="skip-btn" id="order-undo" onclick="FORGE.undoMove()">Undo</button></div>` : ''}${done}</div>`;
  }

  function saveDayOrder(workout, keys) {
    const all = Store.getDayOrder();
    if (keys && keys.join() !== slotKeys(dayMoves(workout)).join()) all[workout.id] = keys;
    else delete all[workout.id];   // the program's own order: nothing to keep
    Store.set('dayOrder', all);
    renderHome(document.getElementById('main-content'));
    renderOrderSheet();
  }

  function resetOrder() {
    const workout = FORGE_DATA.workouts[selectedDay().id];
    state.gripOpen = null;
    state.moves = [];
    saveDayOrder(workout, null);
    say('Order reset');
    document.getElementById('order-done').focus({ preventScroll: true });
  }

  // Moves on other sizes aren't on the sheet but have a place in the order too:
  // the moved one goes right beside its new neighbour and they stay as they were.
  function moveInDay(from, to) {
    const workout = FORGE_DATA.workouts[selectedDay().id];
    const shown = planFor(workout, state.workoutSize).map(x => x.key);
    const all = daySlots(workout).map(x => x.key);   // one taken off keeps its place too (v0.70)
    const key = shown.splice(from, 1)[0];
    all.splice(all.indexOf(key), 1);
    all.splice(to > from ? all.indexOf(shown[to - 1]) + 1 : all.indexOf(shown[to]), 0, key);
    saveDayOrder(workout, all);
  }

  function moveInWorkout(from, to) {
    const list = state.activeWorkoutLog.exercises, open = list[state.currentExerciseIndex];
    list.splice(to, 0, list.splice(from, 1)[0]);
    state.currentExerciseIndex = Math.max(0, list.indexOf(open));   // still the same move
    state.movedToday = true;
    persistWorkoutState();
    renderWorkoutView();
  }

  // Change order and Done on the workout list. It opens at the top, where the
  // how-to line is; Done leaves the list where it was.
  function sortWorkout(on) {
    const main = document.getElementById('main-content'), top = main.scrollTop;
    state.sorting = on;
    state.gripOpen = null;
    renderWorkoutView();
    main.scrollTop = on ? 0 : top;
    document.getElementById(on ? 'order-done' : 'order-start').focus({ preventScroll: true });
    if (on) say(COACH_TEXT.order.how);
  }

  // Puts back the order from before the last move. In a workout the log's own
  // entries go back to their places, so what was logged, skipped or added since
  // stays with its move; one added since stays behind the one it follows.
  function undoMove() {
    const m = state.moves.pop();
    if (!m) return;
    const live = state.workoutActive, box = document.getElementById(live ? 'main-content' : 'info-panel'), top = box.scrollTop;
    state.gripOpen = null;
    if (live) {
      const list = state.activeWorkoutLog.exercises, open = list[state.currentExerciseIndex];
      const was = m.before.map(k => list.find(e => e.key === k)).filter(Boolean);
      list.forEach((e, i) => { if (!was.includes(e)) was.splice(i ? was.indexOf(list[i - 1]) + 1 : 0, 0, e); });
      list.splice(0, list.length, ...was);
      state.currentExerciseIndex = Math.max(0, list.indexOf(open));
      state.movedToday = state.moves.length > 0;
      persistWorkoutState();
      renderWorkoutView();
    } else saveDayOrder(FORGE_DATA.workouts[selectedDay().id], m.before);
    box.scrollTop = top;
    const at = orderRows(document.querySelector('.order-list')).findIndex(x => x.dataset.key === m.key);
    say(`Undone. ${m.name}, back at ${at + 1}`);
    document.getElementById(state.moves.length ? 'order-undo' : 'order-done').focus({ preventScroll: true });
  }

  function roleTag(ex) {
    return ex.isFinisher ? '<span class="finisher-tag">Finisher</span>' : ex.isPrimer ? '<span class="primer-tag">Primer</span>' : '';
  }

  // The key of a main lift that now comes after something the program has
  // behind it, or null. A note, never a block (Jonny). Two main lifts may swap.
  function mainMovedDown(workout, rows) {
    const keys = slotKeys(workout.exercises);
    const at = r => { const i = r.added ? -1 : keys.indexOf(r.slot || r.key); return i < 0 ? keys.length : i; };   // added, or the lifter's own: after the program's
    const main = r => !r.added && r.ex.role === 'main';
    const low = rows.find((r, i) => main(r) && !r.started && rows.slice(0, i).some(x => !main(x) && at(x) > at(r)));
    return low ? low.key : null;
  }
  function mainNote() { return `<div class="wo-item-note">${COACH_TEXT.order.main}</div>`; }

  // The grip drags its row at once, so it never fights the scroll or waits for
  // a long press. A tap on it (or a screen reader's) shows Up and Down instead,
  // and the arrow keys work on a keyboard.
  function gripHtml(ex, key, i, n) {
    const open = state.gripOpen === key;
    const nudge = (d, dir, off) => `<button class="wo-nudge" data-dir="${d}" onclick="event.stopPropagation();FORGE.nudgeRow(this)" aria-label="Move ${ex.name} ${dir}" ${off ? 'disabled' : ''}><i class="ti ti-arrow-${dir}"></i></button>`;
    // Up and Down come after the grip for a screen reader, and before it on screen (css order).
    return `<button class="wo-grip" onpointerdown="FORGE.gripDown(event)" onclick="event.stopPropagation();FORGE.gripTap(this)" onkeydown="FORGE.gripKeys(event)" oncontextmenu="return false" aria-expanded="${open}" aria-label="Change the order. ${ex.name}, ${i + 1} of ${n}"><i class="ti ti-grip"></i></button>${open ? nudge(-1, 'up', i === 0) + nudge(1, 'down', i === n - 1) : ''}`;
  }

  const orderRows = list => [...list.querySelectorAll('.wo-item[data-key]')];

  // One way in for all three: drag, buttons, arrow keys. focus: which button of
  // the moved row to land on, since the list is drawn again.
  function moveRow(list, from, to, focus) {
    const rows = orderRows(list), where = list.dataset.where;
    if (from === to || !rows[from] || !rows[to]) return;
    const key = rows[from].dataset.key, name = rows[from].querySelector('.wo-item-name').firstChild.textContent;
    const box = where === 'day' ? document.getElementById('info-panel') : document.getElementById('main-content');
    const top = box.scrollTop;
    // Taps on Up and Down in a row are one move: Undo takes it back to where it started.
    const last = state.moves[state.moves.length - 1];
    if (focus && last && last.step && last.key === key) {
      last.to = to + 1;
      if (last.from === to) state.moves.pop();
    } else {
      const before = where === 'day' ? Store.getDayOrder()[selectedDay().id] || null : state.activeWorkoutLog.exercises.map(e => e.key);
      state.moves.push({ key, name, from, to: to + 1, before, step: !!focus });
    }
    if (where === 'day') moveInDay(from, to); else moveInWorkout(from, to);
    box.scrollTop = top;
    say(`${name}, now ${to + 1} of ${rows.length}`);
    if (!focus) return;
    const row = orderRows(document.querySelector(`.order-list[data-where="${where}"]`)).find(r => r.dataset.key === key);
    const btn = row && (row.querySelector(focus + ':not(:disabled)') || row.querySelector('.wo-grip'));
    if (btn) { btn.focus({ preventScroll: true }); row.scrollIntoView({ block: 'nearest' }); }
  }

  function nudgeRow(btn) {
    const row = btn.closest('.wo-item'), list = row.parentElement, i = orderRows(list).indexOf(row), d = Number(btn.dataset.dir);
    moveRow(list, i, i + d, `.wo-nudge[data-dir="${d}"]`);
  }
  function gripKeys(e) {
    const d = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
    if (!d) return;
    e.preventDefault();
    const row = e.currentTarget.closest('.wo-item'), i = orderRows(row.parentElement).indexOf(row);
    moveRow(row.parentElement, i, i + d, '.wo-grip');
  }
  function gripTap(btn) {
    const row = btn.closest('.wo-item'), list = row.parentElement, key = row.dataset.key, where = list.dataset.where;
    state.gripOpen = state.gripOpen === key ? null : key;
    if (where === 'day') renderOrderSheet(); else renderWorkoutView();
    const again = orderRows(document.querySelector(`.order-list[data-where="${where}"]`)).find(r => r.dataset.key === key);
    if (again) again.querySelector('.wo-grip').focus({ preventScroll: true });
  }

  // Read out by a screen reader, shown to nobody.
  let saying = 0;
  function say(text) {
    const el = document.getElementById('sr-say');
    el.textContent = '';
    clearTimeout(saying);
    saying = setTimeout(() => { el.textContent = text; }, 60);
  }

  // Dragging. The row follows the finger, the others make room, and nothing is
  // changed until it is let go. A drag the phone takes over puts it back.
  const DRAG = { slop: 5, edge: 64, speed: 12 };
  let drag = null, droppedAt = -1e9;
  function gripDown(e) {
    if (e.button || !e.isPrimary) return;
    if (drag) dragEnd({ type: 'lost' });   // a first finger down: whatever was going on is over
    const grip = e.currentTarget, row = grip.closest('.wo-item'), list = row.parentElement, rows = orderRows(list);
    const box = list.dataset.where === 'day' ? document.getElementById('info-panel') : document.getElementById('main-content');
    drag = { id: e.pointerId, grip, row, list, rows, box, from: rows.indexOf(row), y: e.clientY, now: e.clientY, scroll: box.scrollTop, on: false };
    drag.to = drag.from;
    try { grip.setPointerCapture(e.pointerId); } catch (err) {}
    // On the document, so letting go is heard wherever the finger ends up.
    document.addEventListener('pointermove', dragMove);
    ['pointerup', 'pointercancel'].forEach(t => document.addEventListener(t, dragEnd));
  }
  function dragMove(e) {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.grip.isConnected) { dragEnd({ type: 'lost' }); return; }   // the list was drawn again under it
    drag.now = e.clientY;
    if (!drag.on) {
      if (Math.abs(drag.now - drag.y) < DRAG.slop) return;   // still a tap
      drag.on = true;
      drag.tops = drag.rows.map(r => r.offsetTop);
      drag.heights = drag.rows.map(r => r.offsetHeight);
      drag.list.classList.add('sorting');
      drag.row.classList.add('lifted');
      requestAnimationFrame(dragScroll);
    }
    dragDraw();
  }
  function dragDraw() {
    const { rows, tops, heights, from, box } = drag, last = rows.length - 1;
    const dy = Math.min(tops[last] + heights[last] - tops[from] - heights[from], Math.max(tops[0] - tops[from],
      drag.now - drag.y + box.scrollTop - drag.scroll));
    const top = tops[from] + dy, bottom = top + heights[from];
    // A row makes room once the lifted one is over its middle.
    let to = from;
    while (to < last && bottom > tops[to + 1] + heights[to + 1] / 2) to++;
    if (to === from) while (to > 0 && top < tops[to - 1] + heights[to - 1] / 2) to--;
    drag.to = to;
    rows.forEach((r, k) => {
      const by = k === from ? dy : k > from && k <= to ? -heights[from] : k < from && k >= to ? heights[from] : 0;
      r.style.transform = by ? `translateY(${by}px)` : '';
    });
  }
  // Near the top or bottom edge the list scrolls along.
  function dragScroll() {
    if (!drag || !drag.on || !drag.grip.isConnected) return;
    const r = drag.box.getBoundingClientRect(), bar = drag.box.querySelector('.order-bar').getBoundingClientRect(), up = r.top + DRAG.edge - drag.now, down = drag.now - (bar.top - DRAG.edge);
    const past = up > 0 ? -up : down > 0 ? down : 0, was = drag.box.scrollTop;
    if (past) drag.box.scrollTop += Math.sign(past) * Math.ceil(DRAG.speed * Math.min(1, Math.abs(past) / DRAG.edge));
    if (drag.box.scrollTop !== was) dragDraw();
    requestAnimationFrame(dragScroll);
  }
  function dragEnd(e) {
    if (!drag || (e.type !== 'lost' && e.pointerId !== drag.id)) return;
    const d = drag;
    drag = null;
    document.removeEventListener('pointermove', dragMove);
    ['pointerup', 'pointercancel'].forEach(t => document.removeEventListener(t, dragEnd));
    if (!d.on) return;   // a tap: the click that follows opens Up and Down
    d.list.classList.remove('sorting');
    d.row.classList.remove('lifted');
    d.rows.forEach(r => { r.style.transform = ''; });
    if (e.type === 'pointerup' && d.list.isConnected) { state.gripOpen = null; moveRow(d.list, d.from, d.to); }
    if (e.pointerType && e.pointerType !== 'touch') droppedAt = performance.now();
  }
  // Letting go of a mouse can count as a click on whatever is there now. A
  // finger that dragged never clicks, so its next tap always counts.
  document.addEventListener('click', e => {
    if (performance.now() - droppedAt < 250) { e.preventDefault(); e.stopPropagation(); }
  }, true);

  const SIZE_META = {
    light:    { mark: '\u2212', label: 'Light' },
    normal:   { mark: '\u2731', label: 'Normal' },
    extended: { mark: '+',      label: 'Extended' }
  };

  function renderSizePicker(workout, typeClass, handler) {
    if (state.workoutActive) return '';   // size is locked once you start
    const fn = handler || 'FORGE.setWorkoutSize';
    return `
      <div class="size-picker">
        ${SIZE_ORDER.map(sz => {
          const m = SIZE_META[sz];
          const on = state.workoutSize === sz;
          return `
            <button class="size-btn ${on ? 'active ' + typeClass : ''}" onclick="${fn}('${sz}')">
              <span class="size-mark">${m.mark}</span>
              <span class="size-label">${m.label}</span>
              <span class="size-detail">${planFor(workout, sz).length} ex \u00b7 ~${minutesNow(workout, sz)}m</span>
            </button>`;
        }).join('')}
      </div>
    `;
  }

  // What sits in the pinned strip above the tabs on Home: a resume card if a
  // workout is in progress, otherwise the START button.
  function buildActionArea(typeClass) {
    if (state.workoutActive && state.activeWorkoutLog) {
      const wLog = state.activeWorkoutLog;
      const wDay = dayById(wLog.dayId);
      const wTone = wDay ? toneClass(wDay) : 'power';
      const doneEx = wLog.exercises.filter(e => e.completed).length;
      const setsLogged = wLog.exercises.reduce((s, e) => s + e.sets.length, 0);
      return `
        <div class="resume-card ${wTone}" onclick="FORGE.resumeWorkout()">
          <div>
            <div class="resume-label">Workout in progress</div>
            <div class="resume-name">${wDay ? wDay.name : wLog.dayId}</div>
            <div class="resume-detail">${doneEx}/${wLog.exercises.length} exercises · ${setsLogged} set${setsLogged === 1 ? '' : 's'} logged</div>
          </div>
          <div class="resume-btn">Resume</div>
        </div>
      `;
    }
    return `
      <div class="action-row ${typeClass}">
        <button class="start-btn" onclick="FORGE.openStartSheet()">
          Start workout <i class="ti ti-arrow-right"></i>
        </button>
      </div>
    `;
  }

  // Jumps back into the active workout exactly where you left off
  // (phase and exercise index live in state, restored on boot if needed)
  function resumeWorkout() {
    if (!state.workoutActive) { renderTab('home'); return; }
    state.sorting = state.gripOpen = null;   // back from another tab: a plain list
    renderWorkoutView();
    askStale();
  }

  function renderCalendar() {
    const today = new Date();
    const year = state.calendarYear;
    const month = state.calendarMonth;
    const monthName = new Date(year, month).toLocaleString('default', { month: 'short', year: 'numeric' });
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const isCurrentMonth = (year === today.getFullYear() && month === today.getMonth());
    const todayDate = today.getDate();
    const todayMidnight = new Date(today.getFullYear(), today.getMonth(), today.getDate());

    // A date can hold several entries (a workout plus a bonus core session, say).
    const byDate = entriesByDate(), acted = actsByDate();

    let grid = '<div class="calendar-grid">';
    ['S','M','T','W','T','F','S'].forEach(d => { grid += `<div class="cal-day-header">${d}</div>`; });
    for (let i = 0; i < firstDay; i++) grid += '<div class="cal-day empty"></div>';

    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${year}-${String(month+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
      const entries = byDate[dateStr] || [];
      const thisDate = new Date(year, month, d);
      const isToday = isCurrentMonth && d === todayDate;
      const isPast = thisDate < todayMidnight;
      const isFuture = !isPast && !isToday;

      let cls = 'cal-day';
      if (isToday) cls += ' today-ring';
      if (isFuture) cls += ' future';

      const mark = dayMark(entries);
      cls += mark.cls;
      const did = !isFuture && acted[dateStr];   // v0.71: today and every past day can be tapped
      if (did) cls += ' acted';
      const marks = mark.html + (did ? actMarks(did, !!mark.html) : '');
      const body = `<div class="cal-date">${d}</div>${marks ? `<div class="cal-marks">${marks}</div>` : ''}`;

      grid += marks || !isFuture
        ? `<div class="${cls}" onclick="FORGE.openDaySheet('${dateStr}')" role="button" data-date="${dateStr}">${body}</div>`
        : `<div class="${cls}" data-date="${dateStr}">${body}</div>`;
    }
    grid += '</div>';

    return `
      <div class="calendar-section">
        <div class="calendar-header">
          <button class="calendar-nav-btn" onclick="FORGE.calendarPrev()" aria-label="Previous month"><i class="ti ti-chevron-left"></i></button>
          <div class="calendar-month">${monthName}</div>
          <button class="calendar-nav-btn" onclick="FORGE.calendarNext()" aria-label="Next month"><i class="ti ti-chevron-right"></i></button>
        </div>
        ${grid}
        <div class="cal-hint">Tap a day to add a hike or other activity.</div>
        <div class="calendar-legend">
          <div><span class="legend-dot" style="background:var(--amber)"></span>Pwr</div>
          <div><span class="legend-dot" style="background:var(--cyan)"></span>Hyp</div>
          <div><span class="legend-dot" style="background:var(--green)"></span>Cal</div>
          <div><span class="legend-dot" style="background:var(--violet)"></span>Core</div>
          <div><span class="legend-dot" style="background:var(--rose)"></span>KB</div>
          <button class="legend-key-btn" onclick="FORGE.openKeySheet()">
            <i class="ti ti-help-circle"></i> Key
          </button>
        </div>
      </div>
    `;
  }

  // Full code key. Lives behind a button rather than on the home screen,
  // because a permanent nine-row legend costs more space than it earns.
  function openKeySheet() {
    document.getElementById('info-panel-content').innerHTML = `
      <div class="info-panel-title">Calendar key</div>
      <div class="key-grid">
        <div class="key-row"><span class="key-cell"><span class="day-mark pwr"><i class="ti ti-check"></i></span></span><span>Worked out</span></div>
      </div>

      <div class="sheet-section-label">Activities</div>
      <div class="key-grid" id="key-acts">
        ${Object.keys(ACT_KINDS).map(id => [ACT_KINDS[id].icon, ACT_KINDS[id].name.split(' ')[0]]).concat([['star', 'Your own']])
          .map(([icon, name]) => `<div class="key-row"><span class="key-cell"><span class="act-mark"><i class="ti ti-${icon}"></i></span></span><span>${name}</span></div>`).join('')}
      </div>

      <div class="sheet-section-label">Color</div>
      <div class="key-grid">
        <div class="key-row"><span class="key-swatch" style="background:var(--amber)"></span><span>Power</span></div>
        <div class="key-row"><span class="key-swatch" style="background:var(--cyan)"></span><span>Hypertrophy</span></div>
        <div class="key-row"><span class="key-swatch" style="background:var(--green, #10B981)"></span><span>Calisthenics</span></div>
        <div class="key-row"><span class="key-swatch" style="background:var(--violet, #8B5CF6)"></span><span>Back &amp; Core</span></div>
        <div class="key-row"><span class="key-swatch" style="background:var(--rose)"></span><span>Kettlebell</span></div>
      </div>

      <div class="sheet-note">
        Tap a day to see what you did or to add an activity. Activities never count as a workout. +2 means two more that day.
      </div>
    `;
    showPanel('info-panel');
  }

  // ===== CALENDAR DAY SHEET =====
  // A day worked out shows what was done, read only. Since v0.71 activities are
  // under it, with a way to add one, and a blank day opens straight on that.
  // Workouts still can't be added, changed or deleted from the calendar.
  function openDaySheet(dateStr) {
    const todayStr = todayLocal();
    if (dateStr > todayStr) return;   // nothing to record in the future

    state._sheetDate = dateStr;
    const entries = workEntries(Store.getCompletedDays().filter(c => c.date === dateStr))
      .sort((a, b) => (sortKey(a) < sortKey(b) ? -1 : 1));
    const acts = actsOn(dateStr);
    if (!entries.length && !acts.length) { openActivity(dateStr); return; }

    const SIZE_WORD = { light: 'Light', normal: 'Normal', extended: 'Extended' };
    const rows = entries.map(c => {
      const uid = entryUid(c).replace(/'/g, "\\'");
      const log = logForEntry(c);
      const sets = log ? log.exercises.reduce((n, e) => n + e.sets.length, 0) : 0;
      const meta = [SIZE_WORD[c.size] || 'Normal'];
      if (log && log.durationMin > 0) meta.push(`${log.durationMin} min`);
      if (log) meta.push(`${sets} set${sets === 1 ? '' : 's'}`);
      if (c.manual) meta.push('added by hand');
      const lines = log ? log.exercises.filter(e => e.sets.length).map(e => `
            <div class="day-stat-ex">
              <span class="day-stat-ex-name">${nameNow(e)}</span>
              <span class="day-stat-ex-sets">${e.sets.map(x => showSet(x, exDef(e.id))).join(', ')}</span>
            </div>`).join('') : '';
      return `
          <div class="day-stat">
            <div class="day-stat-head">${dayMark([c]).html}<span class="day-stat-name">${entryName(c)}</span></div>
            <div class="day-stat-meta">${meta.join(' \u00b7 ')}</div>
            ${lines}
            ${log ? `<button class="skip-btn day-stat-recap" onclick="FORGE.openRecap('${uid}')">Full recap <i class="ti ti-chevron-right"></i></button>` : ''}
          </div>`;
    }).join('');

    document.getElementById('info-panel-content').innerHTML = `
      <div class="info-panel-title">${prettyDay(dateStr)}</div>
      ${rows}${actRows(acts)}
      <button class="action-btn act-add" id="act-add" onclick="FORGE.openActivity('${dateStr}')"><i class="ti ti-plus"></i> Add ${acts.length ? 'another' : 'an'} activity</button>
    `;
    showPanel('info-panel');
    document.getElementById('info-panel').scrollTop = 0;
  }

  // ===== ACTIVITIES (v0.71) =====
  // A hike, a run, yoga, a game: what people do on the days between workouts
  // (backlog 164). A tap on today or a past day adds one. Kept apart from the
  // workouts in forge_activities, and read by the calendar and the Tracker's list only: the plan's
  // place, streaks, recaps, Trend, records, suggested weights and the time-off
  // rules never look here, so nothing about the training can change because of one.
  //   done: { id, on: 'YYYY-MM-DD', at: when it was saved, src: 'hand', kind, name?, secs?, dist?, up?, effort?, note? }
  //     dist and up are in meters, effort is 1 to 3, and only what was filled in is there.
  //     kind is one of ACT_KINDS or the id of one they typed. name is the sport, or
  //     the typed name, kept here too so the day still reads right once it is off their list.
  //     Anything else on a line stays on it, through a change, a backup and a restore,
  //     so a watch can fill one in some day (src says who did) with what FORGE doesn't show.
  //   own: { id, at, name, has: [what it keeps] }   the ones they typed, one tap the next time
  const ACT_KINDS = {
    hike: { icon: 'mountain', name: 'Hike', has: ['time', 'dist', 'up'] },
    walk: { icon: 'footsteps', name: 'Walk', has: ['time', 'dist'] },
    run: { icon: 'run-sprint', name: 'Run', has: ['time', 'dist'], race: true },   // seconds too, and the pace worked out
    bike: { icon: 'bike', name: 'Bike', has: ['time', 'dist'] },
    swim: { icon: 'swimming', name: 'Swim', has: ['time', 'dist'], pool: true },   // yards or meters
    yoga: { icon: 'sitting', name: 'Yoga or stretching', has: ['time'] },
    sport: { icon: 'shirt-sport', name: 'Sport', has: ['time'], which: 'Which sport?' }
  };
  const ACT_HAS = [['time', 'Time'], ['dist', 'Distance'], ['up', 'Elevation gain'], ['effort', 'Effort'], ['note', 'Note']];
  const ACT_ON_FORM = ['kind', 'name', 'secs', 'dist', 'up', 'effort', 'note'];
  const ACT_EFFORT = ['Easy', 'Medium', 'Hard'];
  const ACT_SPORTS = ['Basketball', 'Pickleball', 'Tennis', 'Soccer', 'Golf'];
  const ACT_MAX = { name: 30, note: 100, own: 20, secs: 24 * 3600, dist: 1000000, up: 15000 };
  const M_PER_MI = 1609.344, M_PER_FT = 0.3048;
  const actKind = id => (Object.prototype.hasOwnProperty.call(ACT_KINDS, id) ? ACT_KINDS[id] : null);
  const actId = () => 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  // Typed text: on screen only through noteEsc() or as a box's value.
  const actText = (t, max) => [...(typeof t === 'string' ? t : '').replace(/\s+/g, ' ').trim()].slice(0, max).join('').trim();

  // Whatever a backup or a damaged phone holds, only whole lines come out. The
  // ids go into the page, so they are letters, digits, - and _ only.
  function cleanActivities(v) {
    const ok = x => x && typeof x === 'object' && !Array.isArray(x), id = s => typeof s === 'string' && /^[\w-]{1,40}$/.test(s);
    const list = k => (ok(v) && Array.isArray(v[k]) ? v[k] : []).filter((x, i, all) => ok(x) && id(x.id) && all.findIndex(y => ok(y) && y.id === x.id) === i);
    const num = (x, k, top) => { if (!(Number.isFinite(x[k]) && x[k] > 0 && x[k] <= top)) delete x[k]; };
    const text = (x, k, max) => { const t = actText(x[k], max); if (t) x[k] = t; else delete x[k]; };
    const own = list('own').map(x => Object.assign({}, x, { has: ACT_HAS.map(h => h[0]).filter(h => Array.isArray(x.has) && x.has.includes(h)) }))
      .filter(x => { text(x, 'name', ACT_MAX.name); return x.name && !actKind(x.id); });
    const done = list('done').filter(x => /^\d{4}-\d\d-\d\d$/.test(x.on) && id(x.kind)).map(x => {
      const a = Object.assign({}, x);
      ['secs', 'dist', 'up'].forEach(k => num(a, k, ACT_MAX[k]));
      if (![1, 2, 3].includes(a.effort)) delete a.effort;
      text(a, 'name', ACT_MAX.name); text(a, 'note', ACT_MAX.note);
      return a;
    });
    return { done: done, own: own };
  }
  // In a backup at all? An older one has none, so the phone's stay.
  function hasActivities(data) { return !!data.activities && [data.activities.done, data.activities.own].some(Array.isArray); }
  // Read afresh each time, so two open copies of FORGE add to one list.
  function saveActivities(change) {
    const all = Store.getActivities();
    change(all);
    return Store.set('activities', all);
  }

  function actsOn(ds) { return Store.getActivities().done.filter(a => a.on === ds); }   // in the order they were added
  function actName(a) { const k = actKind(a.kind); return a.name || (k ? k.name : 'Activity'); }
  // Each kind has its own icon (v0.72.1), and so do the sports that have a clear
  // one at 15px. Any other sport is the jersey, any other they typed the star.
  const ACT_ICONS = [[/pickle|ping.?pong|table tennis/i, 'ping-pong'], [/tennis/i, 'ball-tennis'], [/basketball/i, 'ball-basketball'],
    [/soccer/i, 'ball-football'], [/football/i, 'ball-american-football'], [/golf/i, 'golf']];
  function actIcon(a) {
    const k = actKind(a.kind), sport = (!k || k.which) && ACT_ICONS.find(s => s[0].test(actName(a)));
    return sport ? sport[1] : k ? k.icon : 'star';
  }
  const actMarkOf = (icon, label) => `<span class="act-mark" role="img" aria-label="${noteEsc(label)}"><i class="ti ti-${icon}"></i></span>`;
  const actMark = a => actMarkOf(actIcon(a), 'Activity');   // beside its name, so the name isn't read twice
  // A day on the calendar has room for two marks. With more than that, the first
  // one stays (the workout, or what was added first) and +2 stands for the rest.
  // The same icon twice is one mark.
  function actMarks(list, worked) {
    const icons = [...new Set(list.map(actIcon))], names = of => [...new Set(list.filter(a => of.includes(actIcon(a))).map(actName))].join(', ');
    const show = icons.length + (worked ? 1 : 0) <= 2 ? icons : worked ? [] : icons.slice(0, 1), rest = list.filter(a => !show.includes(actIcon(a)));
    return show.map(i => actMarkOf(i, names([i]))).join('') + (rest.length ? `<span class="act-more" role="img" aria-label="${noteEsc(names(rest.map(actIcon)))}">${rest.length > 9 ? '9+' : '+' + rest.length}</span>` : '');
  }
  function actsByDate() {
    const by = {};
    Store.getActivities().done.forEach(a => { (by[a.on] = by[a.on] || []).push(a); });
    return by;
  }
  const prettyDay = ds => new Date(ds + 'T12:00:00').toLocaleDateString('default', { weekday: 'long', month: 'short', day: 'numeric' });

  // Distance and height in the lifter's own units. f turns the shown number into meters.
  function actUnit(has, kind) {
    const km = state.distUnit === 'km', k = actKind(kind);
    if (has === 'up') return km ? { u: 'm', f: 1 } : { u: 'ft', f: M_PER_FT };
    if (k && k.pool) return km ? { u: 'm', f: 1 } : { u: 'yd', f: M_PER_YD };
    return km ? { u: 'km', f: 1000 } : { u: 'mi', f: M_PER_MI };
  }
  function actShown(a, has) { const x = actUnit(has, a.kind); return distNum(a[has] / x.f, has === 'up' ? 'm' : x.u); }
  function actTime(secs) {
    const s = Math.round(secs), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), r = s % 60;
    return [h && `${h} hr`, m && `${m} min`, r && `${r} sec`].filter(Boolean).join(' ');
  }
  function actPace(a) {
    const k = actKind(a.kind), x = actUnit('dist', a.kind);
    if (!k || !k.race || !a.secs || !a.dist) return '';
    const s = Math.round(a.secs / (a.dist / x.f));
    return s < 3600 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} per ${x.u === 'km' ? 'km' : 'mile'}` : '';
  }
  // "1 hr 30 min · 4.2 mi · 850 ft up". Numbers and FORGE's own words only.
  function actFacts(a) {
    return [a.secs && actTime(a.secs), a.dist && `${actShown(a, 'dist').toLocaleString('en-US')} ${actUnit('dist', a.kind).u}`, actPace(a),
      a.up && `${actShown(a, 'up').toLocaleString('en-US')} ${actUnit('up').u} up`, a.effort && `${ACT_EFFORT[a.effort - 1]} effort`].filter(Boolean).join(' \u00b7 ');
  }
  function actRows(list) {
    return list.map(a => `
          <div class="day-stat act-stat" data-id="${a.id}">
            <div class="day-stat-head">${actMark(a)}<span class="day-stat-name">${noteEsc(actName(a))}</span>
              <button class="skip-btn act-change" onclick="FORGE.actChange('${a.id}')" aria-label="Change ${noteEsc(actName(a))}">Change</button></div>
            ${actFacts(a) ? `<div class="day-stat-meta">${actFacts(a)}</div>` : ''}
            ${a.note ? `<div class="act-note">${noteEsc(a.note)}</div>` : ''}
          </div>`).join('');
  }

  // ----- The sheets -----
  let act = null;   // the day being added to, and what: { on, kind, was (the one being changed), at, done }
  function actSheet(html) {
    document.getElementById('info-panel-content').innerHTML = `<div id="act-sheet">${html}</div>`;
    showPanel('info-panel');
    document.getElementById('info-panel').scrollTop = 0;
    document.querySelectorAll('#act-sheet input').forEach(box => box.addEventListener('keydown', e => {
      if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); box.blur(); }   // puts the keyboard away, Save shows
    }));
    const name = document.getElementById('act-name');
    if (name) name.addEventListener('input', () => actNeeds(''));
    if (act) act.at = performance.now();
  }
  // Every kind on one screen: FORGE's, the ones they typed, and a way to type one.
  function openActivity(ds) {
    if (!/^\d{4}-\d\d-\d\d$/.test(ds) || ds > todayLocal()) return;   // nothing to record in the future
    act = { on: ds };
    const tile = (id, name) => `<button class="sheet-add act-tile" data-kind="${id}" onclick="FORGE.actPick('${id}')"><i class="ti ti-${actIcon({ kind: id, name: name })}"></i><span>${noteEsc(name)}</span></button>`;
    actSheet(`
      <div class="info-panel-title">${prettyDay(ds)}</div>
      <div class="act-ask">What did you do?</div>
      <div class="sheet-add-grid">
        ${Object.keys(ACT_KINDS).map(id => tile(id, ACT_KINDS[id].name)).join('')}
        ${Store.getActivities().own.map(o => tile(o.id, o.name)).join('')}
        <button class="sheet-add act-tile act-else" id="act-else" onclick="FORGE.actPick('')"><i class="ti ti-plus"></i> Something else</button>
      </div>
      <div class="sheet-note">This goes on your calendar. It never counts as a workout, and your plan stays where it is. Rest days stay blank.</div>`);
  }
  function actPick(id) {
    if (!act || (id && !actKind(id) && !actOwn(id))) return;
    act = { on: act.on, kind: id };
    renderAct();
  }
  function actOwn(id) { return Store.getActivities().own.find(o => o.id === id) || null; }
  function actChange(id) {
    const was = Store.getActivities().done.find(a => a.id === id);
    if (!was) return;
    act = { on: was.on, kind: was.kind, was: was };
    renderAct();
  }

  const actNum = (id, unit, val, mode, label) => `<label class="act-box"><input type="number" class="add-search act-num" id="${id}" value="${val}" data-was="${val}" inputmode="${mode}" enterkeyhint="done" min="0" step="any" placeholder="0" aria-label="${label}" oninput="FORGE.actTyped()"><span>${unit}</span></label>`;
  const actSwitch = (on, call, label) => `<button class="action-btn vib-toggle${on ? ' on' : ''}" aria-pressed="${on}" ${call}>${label}</button>`;
  // The rows to fill in. Each one is optional. All five are drawn for one they
  // are typing, so turning one off and on again loses nothing.
  function actFields(kind, has, a) {
    const k = actKind(kind), t = a.secs ? Math.round(a.secs) : 0, sec = (k && k.race) || t % 60 > 0;
    const row = (key, label, body) => `<div class="act-row" id="act-f-${key}"${has.includes(key) ? '' : ' hidden'}><div class="load-label">${label}</div>${body}</div>`;
    const dist = actUnit('dist', kind), up = actUnit('up');
    const rows = {
      time: () => row('time', 'Time', `<div class="act-boxes">${actNum('act-hr', 'hr', t ? Math.floor(t / 3600) || '' : '', 'numeric', 'Hours')}${actNum('act-min', 'min', t ? Math.floor(t % 3600 / 60) || '' : '', 'numeric', 'Minutes')}${sec ? actNum('act-sec', 'sec', t % 60 || '', 'numeric', 'Seconds') : ''}</div>`),
      dist: () => row('dist', 'Distance', `<div class="act-boxes">${actNum('act-dist', dist.u, a.dist ? actShown(a, 'dist') : '', dist.u === 'yd' || dist.u === 'm' ? 'numeric' : 'decimal', 'Distance')}</div>${k && k.race ? '<div class="act-pace" id="act-pace" role="status"></div>' : ''}`),
      up: () => row('up', 'Elevation gain', `<div class="act-boxes">${actNum('act-up', up.u, a.up ? actShown(a, 'up') : '', 'numeric', 'Elevation gain')}</div>`),
      effort: () => row('effort', 'Effort', `<div class="act-set" id="act-effort">${ACT_EFFORT.map((w, i) => actSwitch(a.effort === i + 1, `data-v="${i + 1}" onclick="FORGE.actEffort(this)"`, w)).join('')}</div>`),
      note: () => row('note', 'Note', `<input type="text" class="add-search" id="act-note" maxlength="${ACT_MAX.note}" enterkeyhint="done" autocomplete="off" aria-label="Note">`)
    };
    return ACT_HAS.map(([key]) => (kind === '' || has.includes(key) ? rows[key]() : '')).join('');
  }
  const actToggles = has => `<div class="act-row"><div class="load-label">What to keep track of</div>
        <div class="act-has" id="act-has">${ACT_HAS.map(([key, label]) => actSwitch(has.includes(key), `data-has="${key}" onclick="FORGE.actHas(this)"`, label)).join('')}</div></div>`;
  const actNameBox = (label, hint) => `<div class="act-row"><label class="load-label" for="act-name">${label}</label>
        <input type="text" class="add-search" id="act-name" maxlength="${ACT_MAX.name}" enterkeyhint="done" autocomplete="off" placeholder="${hint}"></div>`;
  const actNeed = '<div class="load-need" id="act-need" role="alert" hidden></div>';

  function renderAct() {
    const { kind, was } = act, k = actKind(kind), own = k || !kind ? null : actOwn(kind), a = was || { kind: kind };
    // One being changed keeps every row it has, whatever the list says now.
    const has = k ? k.has : ACT_HAS.map(h => h[0]).filter(h => (own ? own.has.includes(h) : !was && h === 'time') || (was && was[h === 'time' ? 'secs' : h]));
    const loose = !!was && !k && !own;   // typed once and off the list since: its name is only here
    const title = !kind ? 'Something else' : was ? actName(was) : k ? k.name : own.name;
    actSheet(`
      ${was ? `<button class="rc-back" onclick="FORGE.openDaySheet('${act.on}')"><i class="ti ti-chevron-left"></i> Back</button>` : `<button class="rc-back" onclick="FORGE.openActivity('${act.on}')"><i class="ti ti-chevron-left"></i> All activities</button>`}
      <div class="info-panel-title act-title">${noteEsc(title)}</div>
      <div class="act-ask">${prettyDay(act.on)}</div>
      ${!kind || loose ? actNameBox('Name', 'Kayaking, gardening, dance class') : ''}
      ${!kind ? actToggles(has) : ''}
      ${k && k.which ? actNameBox(k.which, 'Type it, or pick one') + `<div class="act-has act-sports" id="act-sports"></div>` : ''}
      ${actFields(kind, has, a)}
      <div class="sheet-note act-free">${!kind ? 'FORGE remembers it for next time. Leave blank what you don\u2019t know.' : 'Leave blank what you don\u2019t know.'}</div>
      ${actNeed}
      <button class="release-btn" id="act-save" onclick="FORGE.actSave()">${was ? 'Save changes' : 'Save activity'} <i class="ti ti-check"></i></button>
      ${was ? '<button class="action-btn danger" id="act-remove" onclick="FORGE.actRemove()"><i class="ti ti-trash"></i> Remove</button>'
        : own ? '<button class="action-btn" id="act-own" onclick="FORGE.actOwnOpen()">Change its name or what it tracks</button>' : ''}`);
    const name = document.getElementById('act-name'), note = document.getElementById('act-note');
    if (name) name.value = (was && was.name) || '';
    if (note) note.value = a.note || '';
    const sports = document.getElementById('act-sports');
    if (sports) {
      // Theirs first, newest first, then the common ones.
      const seen = new Set(), mine = Store.getActivities().done.filter(x => x.kind === kind && x.name).sort((x, y) => (y.at || 0) - (x.at || 0)).map(x => x.name);
      mine.concat(ACT_SPORTS).filter(n => { const l = n.toLowerCase(); return !seen.has(l) && seen.add(l); }).slice(0, 6).forEach(n => {
        sports.insertAdjacentHTML('beforeend', actSwitch(false, 'onclick="FORGE.actSport(this)"', noteEsc(n)));
      });
      name.addEventListener('input', actSportLit);
      actSportLit();
    }
    actTyped();
    if (!kind) name.focus({ preventScroll: true });
  }
  function actSportLit() {
    const now = actText(document.getElementById('act-name').value, ACT_MAX.name).toLowerCase();
    document.querySelectorAll('#act-sports button').forEach(b => { const on = b.textContent.toLowerCase() === now; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  }
  function actSport(btn) { document.getElementById('act-name').value = btn.textContent; actSportLit(); }
  function actEffort(btn) {   // a second tap takes it off again
    document.querySelectorAll('#act-effort button').forEach(b => { const on = b === btn && !b.classList.contains('on'); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  }
  function actHas(btn) {
    const on = !btn.classList.contains('on'), row = document.getElementById('act-f-' + btn.dataset.has);
    btn.classList.toggle('on', on);
    btn.setAttribute('aria-pressed', on);
    if (row) row.hidden = !on;
    actNeeds('');
  }
  const actHasNow = () => [...document.querySelectorAll('#act-has .on')].map(b => b.dataset.has);
  function actNeeds(text) {
    const el = document.getElementById('act-need');
    if (!el) return;
    el.textContent = text;
    el.hidden = !text;
    if (text) el.scrollIntoView({ block: 'nearest' });
  }
  function actTyped() {
    actNeeds('');
    const el = document.getElementById('act-pace');
    if (!el) return;
    const pace = actPace(actRead().a);
    el.textContent = pace ? 'Pace: ' + pace : '';
  }
  // What the boxes say, in stored units. bad = what to check, or ''.
  function actRead() {
    const a = { kind: act.kind }, was = act.was;
    let bad = '';
    const box = id => { const el = document.getElementById(id); return el && !el.closest('[hidden]') ? el : null; };
    const num = (id, what) => {
      const el = box(id), t = el ? String(boxText(el)).trim() : '';
      if (t === '') return 0;
      const n = Number(t);
      if (!(n >= 0) || !isFinite(n)) { bad = bad || `Check the ${what}. It has to be a number.`; return 0; }
      return n;
    };
    // A box nobody touched keeps the exact stored value, whatever unit it shows in.
    const same = id => { const el = box(id); return !!el && el.value !== '' && el.value === el.dataset.was; };
    const secs = Math.round(num('act-hr', 'time') * 3600 + num('act-min', 'time') * 60 + num('act-sec', 'time'));
    const far = num('act-dist', 'distance'), up = num('act-up', 'elevation gain');
    if (secs) a.secs = secs;
    if (was && was.dist && same('act-dist')) a.dist = was.dist; else if (far) a.dist = far * actUnit('dist', act.kind).f;
    if (was && was.up && same('act-up')) a.up = was.up; else if (up) a.up = up * actUnit('up').f;
    if (!bad && secs > ACT_MAX.secs) bad = 'Check the time. A day has 24 hours.';
    if (!bad && a.dist > ACT_MAX.dist) bad = 'Check the distance. That\u2019s a very long way.';
    if (!bad && a.up > ACT_MAX.up) bad = 'Check the elevation gain. That\u2019s higher than Everest.';
    const eff = box('act-effort') && document.querySelector('#act-effort .on');
    if (eff) a.effort = Number(eff.dataset.v);
    const text = (id, max) => { const el = box(id); return el ? actText(el.value, max) : ''; };
    const note = text('act-note', ACT_MAX.note), name = text('act-name', ACT_MAX.name);
    if (note) a.note = note;
    if (name) a.name = name;
    return { a: a, bad: bad };
  }
  // A double tap on a tile must not land on Save, nor one on Save count twice.
  const actTooSoon = () => !act || act.done || performance.now() - act.at < ASK_WAIT_MS;
  const ACT_FULL = 'Not saved. This phone\u2019s storage is full. Free up some space and try again.';

  function actSave() {
    if (actTooSoon()) return;
    const { a, bad } = actRead(), k = actKind(act.kind), was = act.was;
    if (bad) { actNeeds(bad); return; }
    if (!k && !a.name && document.getElementById('act-name')) {
      actNeeds('Give it a name first.');
      document.getElementById('act-name').focus();
      return;
    }
    let left = false;   // typed, and the list is full
    // What isn't on the form stays as it was.
    if (was) Object.keys(was).forEach(key => { if (!ACT_ON_FORM.includes(key)) a[key] = was[key]; });
    else a.src = 'hand';
    a.id = was ? was.id : actId();
    a.on = act.on;
    a.at = Date.now();
    const ok = saveActivities(all => {
      if (!act.kind) {
        // The same name again is the same activity, with anything new it is to keep.
        const has = actHasNow(), old = all.own.find(o => o.name.toLowerCase() === a.name.toLowerCase());
        if (old) { old.has = ACT_HAS.map(h => h[0]).filter(h => old.has.includes(h) || has.includes(h)); old.at = a.at; a.name = old.name; }
        left = !old && all.own.length >= ACT_MAX.own;
        a.kind = old ? old.id : actId();
        if (!old && !left) all.own.push({ id: a.kind, at: a.at, name: a.name, has: has });
      } else if (!k && !a.name) a.name = (all.own.find(o => o.id === act.kind) || was || { name: 'Activity' }).name;
      const i = all.done.findIndex(x => x.id === a.id);
      if (i < 0) all.done.push(a); else all.done[i] = a;
    });
    if (!ok) { actNeeds(ACT_FULL); return; }
    // Going back closes any question that is up, so this one waits for the sheet.
    if (left) sheetGone = () => tell('Saved on your calendar', `FORGE remembers ${ACT_MAX.own} of your own activities, and the list is full. To make room, open one you no longer do and remove it from the list.`);
    actClose(`${actName(a)}. Saved on ${prettyDay(a.on)}.`);
  }
  function actRemove() {
    if (!act || act.done || !act.was) return;
    const { id, on } = act.was, name = actName(act.was);
    askFirst({ title: `Remove ${name}?`, body: `It goes from ${prettyDay(on)}.`, ok: 'Remove', yes: () => {
      if (!saveActivities(all => { all.done = all.done.filter(x => x.id !== id); })) { actNeeds(ACT_FULL); return; }
      actClose(`${name}. Removed.`);
    } });
  }
  function actClose(words) {
    act.done = true;
    if (document.activeElement) document.activeElement.blur();   // the keyboard goes too
    dismissPanel();
    redrawMarks();
    say(words);
  }

  // One they typed: another name, other things to keep, or off the list. Days
  // it is already on take the new name; taking it off the list leaves them be.
  function actOwnOpen() {
    const own = act && actOwn(act.kind);
    if (!own) return;
    actSheet(`
      <button class="rc-back" onclick="FORGE.actPick('${own.id}')"><i class="ti ti-chevron-left"></i> Back</button>
      <div class="info-panel-title act-title">${noteEsc(own.name)}</div>
      ${actNameBox('Name', '')}
      ${actToggles(own.has)}
      ${actNeed}
      <button class="release-btn" id="act-own-save" onclick="FORGE.actOwnSave()">Save changes <i class="ti ti-check"></i></button>
      <button class="action-btn danger" id="act-own-remove" onclick="FORGE.actOwnRemove()"><i class="ti ti-trash"></i> Remove from my list</button>`);
    document.getElementById('act-name').value = own.name;
  }
  function actOwnSave() {
    if (actTooSoon()) return;
    const id = act.kind, name = actText(document.getElementById('act-name').value, ACT_MAX.name), has = actHasNow();
    if (!name) { actNeeds('Give it a name first.'); return; }
    if (Store.getActivities().own.some(o => o.id !== id && o.name.toLowerCase() === name.toLowerCase())) { actNeeds('You already have one with that name.'); return; }
    const ok = saveActivities(all => {
      const own = all.own.find(o => o.id === id);
      if (own) { own.name = name; own.has = has; own.at = Date.now(); }
      all.done.forEach(x => { if (x.kind === id) x.name = name; });
    });
    if (!ok) { actNeeds(ACT_FULL); return; }
    if (actOwn(id)) actPick(id); else openActivity(act.on);   // another open copy may have taken it off
  }
  function actOwnRemove() {
    const own = act && actOwn(act.kind), on = act && act.on;
    if (!own) return;
    askFirst({ title: `Remove ${own.name} from your list?`, body: 'Days you already added it to keep it.', ok: 'Remove', yes: () => {
      if (!saveActivities(all => { all.own = all.own.filter(o => o.id !== own.id); })) { actNeeds(ACT_FULL); return; }
      openActivity(on);
    } });
  }

  // Only the calendar on screen and the Tracker's list are drawn again: no jump
  // to the top, the Tracker stays on the month it shows, and a workout that was
  // open in the list stays open.
  function redrawMarks() {
    const week = document.querySelector('.week'), cal = document.querySelector('.calendar-section'), hist = document.getElementById('history');
    if (week) week.outerHTML = renderWeekStrip(week.className.replace(/\bweek\b/, '').trim()).trim();
    if (cal) cal.outerHTML = renderCalendar().trim();
    if (hist) {
      const open = [...hist.querySelectorAll('.workout-detail.open')].map(e => e.id.slice('workout-detail-'.length));
      hist.outerHTML = renderRecent().trim();
      open.forEach(toggleWorkoutDetail);
    }
  }

  // None of a backup's is newer than the restore, whatever the clock of the
  // phone it came from said: Undo goes by that.
  function fromBackup(v, now) {
    const all = cleanActivities(v);
    all.done.concat(all.own).forEach(x => { x.at = x.at > 0 && x.at < now ? x.at : now; });
    return all;
  }
  // Undo last restore puts back the phone as it was. Activities saved since stay.
  function keepNewActivities(snap) {
    if (!('activities' in snap)) return;   // a copy kept before v0.71
    const taken = Date.parse(snap.takenAt), now = Store.getActivities(), old = cleanActivities(snap.activities);
    const done = now.done.filter(a => a.at > taken), twin = o => old.own.find(x => x.id !== o.id && x.name.toLowerCase() === o.name.toLowerCase());
    // One typed again since is the one that was there before, not a second with that name.
    now.own.forEach(o => { const t = twin(o); if (t) done.forEach(a => { if (a.kind === o.id) { a.kind = t.id; a.name = t.name; } }); });
    const own = now.own.filter(o => o.at > taken && !twin(o) && !old.own.some(x => x.id === o.id));
    if (done.length || own.length) snap.activities = { done: old.done.filter(a => !done.some(x => x.id === a.id)).concat(done), own: old.own.concat(own) };
  }

  function calendarPrev() {
    state.calendarMonth--;
    if (state.calendarMonth < 0) { state.calendarMonth = 11; state.calendarYear--; }
    state._calendarNavActive = true;
    renderTab('tracker');
  }

  function calendarNext() {
    state.calendarMonth++;
    if (state.calendarMonth > 11) { state.calendarMonth = 0; state.calendarYear++; }
    state._calendarNavActive = true;
    renderTab('tracker');
  }

  // ===== WORKOUT FLOW =====
  // START opens this sheet instead of starting cold. The size on Home is
  // remembered from last time, so an untouched default is exactly how a
  // session starts at the wrong size. The confirm button names the size,
  // so even a tap-through reads it.
  function openStartSheet() {
    const day = selectedDay();
    const workout = FORGE_DATA.workouts[day.id];
    if (!workout) return;
    const tone = toneClass(day);
    const m = SIZE_META[state.workoutSize];
    document.getElementById('info-panel-content').innerHTML = `
      <div class="info-panel-title">Start ${day.name}?</div>
      <div class="start-sheet-note">Check the size. It locks once you start.</div>
      ${renderSizePicker(workout, tone, 'FORGE.pickStartSize')}
      <button class="save-set-btn start-confirm ${tone}" onclick="FORGE.confirmStart()">
        <span>Start ${m.label} ${m.mark}</span> <i class="ti ti-arrow-right"></i>
      </button>
      <button class="start-cancel" onclick="FORGE.dismissPanel()">Cancel</button>
    `;
    showPanel('info-panel', day);
  }

  // Changing size inside the sheet saves it like the Home picker does,
  // then redraws the sheet so the button text follows.
  function pickStartSize(size) {
    setWorkoutSize(size);
    openStartSheet();
  }

  function confirmStart() {
    dismissPanel();
    startWorkout();
  }

  function startWorkout() {
    const day = selectedDay();
    const scheduled = nextDay();
    const advances = selectedAdvances();
    const workout = FORGE_DATA.workouts[day.id];
    if (!workout) return;

    state.workoutActive = true;
    state.gripOpen = state.movedToday = state.sorting = null;
    state.moves = [];
    state.workoutPhase = 'overview';
    state.currentExerciseIndex = 0;
    state.currentSetIndex = 0;
    state.workoutStartTime = Date.now(); // start the duration clock
    const plan = planFor(workout, state.workoutSize);   // in the lifter's own order (v0.66)
    state.activeWorkoutLog = {
      dayId: day.id,
      slotId: advances ? scheduled.id : null,   // cycle slot this counts as; null = bonus
      size: state.workoutSize,   // locked in here; the calendar code reads it
      rest: restPreset(),        // v0.59: the rest preset it ran on ('mixed' after a mid-workout switch)
      date: new Date().toISOString(),
      exercises: plan.map(({ key, ex }) => ({
        key: key,          // which slot this is, wherever it is moved to (v0.66)
        id: ex.id,
        name: ex.name,
        target: ex.reps,   // the rep range this session ran (v0.52), for next time's prefill
        sets: [],
        completed: false,
        ...(ex.swapFor ? { swap: { slot: key, from: ex.swapFor } } : {})   // v0.70: stands in for that move
      }))
    };
    renderWorkoutView();
    persistWorkoutState();
    saveDayFigures(day, workout, plan.map(({ ex }) => ex.id));
  }

  // v0.69: the figures of this workout, saved on the phone while there is
  // still a signal. Any other figure loads when its tip is opened.
  function saveDayFigures(day, workout, ids) {
    const warm = ((workout.warmup || {}).movements || []).flatMap(m => (m && m.fig) || []);
    // v0.73: the tour opens one tip and one swap list, so on a weak signal only those come.
    if (window.ForgeFigures) window.ForgeFigures.fetchDay(inSample() ? [TOUR_LIFT] : warm.concat(ids), figOpts(day));
  }

  function renderWorkoutView() {
    const main = document.getElementById('main-content');
    leaveHome();
    setAppTone(toneClass(activeDay()));
    setBackdrop('color');
    if (state.workoutPhase !== 'overview') state.gripOpen = state.movedToday = state.sorting = null;
    switch(state.workoutPhase) {
      case 'overview': renderWorkoutOverview(main); break;
      case 'warmup': renderWarmup(main); break;
      case 'exercise': renderExercise(main); break;
      case 'complete': renderComplete(main); break;
    }
  }

  function renderWorkoutOverview(el) {
    const day = activeDay();
    const workout = FORGE_DATA.workouts[day.id];
    const typeClass = toneClass(day);

    let items = `
      <div class="wo-item" onclick="FORGE.goToWarmup()">
        <div class="wo-num warmup"><i class="ti ti-flame" style="font-size:var(--t14)"></i></div>
        <div class="wo-item-info">
          <div class="wo-item-name">Warm-Up</div>
          <div class="wo-item-detail">${workout.warmup.duration} · Dynamic stretches</div>
        </div>
        <div class="wo-item-status"><i class="ti ti-chevron-right"></i></div>
      </div>
    `;

    const plan = activeExercises(), entries = state.activeWorkoutLog.exercises;
    // Only after a move made today: an order kept from Home was their choice already.
    const low = state.movedToday ? mainMovedDown(workout, entries.map((e, i) => ({ key: e.key, slot: slotKeyOf(e), added: e.added, started: e.sets.length > 0, ex: plan[i] }))) : null;
    plan.forEach((ex, i) => {
      const log = entries[i];
      const done = log.completed;
      const removable = log.added && log.sets.length === 0;
      let numCls = done ? 'wo-num done' : 'wo-num';
      let itemCls = done ? 'wo-item completed' : log.skipped ? 'wo-item skipped' : 'wo-item';

      items += `
        <div class="${itemCls}" data-key="${log.key}" onclick="FORGE.goToExercise(${i})">
          <div class="${numCls}">${done ? '<i class="ti ti-check" style="font-size:var(--t14)"></i>' : String(i + 1).padStart(2, '0')}</div>
          <div class="wo-item-info">
            <div class="wo-item-name">${ex.name}${log.added ? `<span class="primer-tag added-tag">Added</span>` : (log.swap ? '<span class="primer-tag added-tag swap-tag">Swap</span>' : '') + roleTag(ex)}</div>
            <div class="wo-item-detail">${log.cut ? COACH_TEXT.swap.cut(log.sets.length, slotCount(ex, log)) : isCardio(ex) ? (log.sets.length ? showSet(log.sets[log.sets.length - 1], ex) : cardioWhat(ex)) : `${ex.sets} × ${shortReps(ex)}\u00a0· ${keepWords('rest ' + shortRest(restLabelOf(ex)))}`}</div>
            ${log.key === low ? mainNote() : ''}
          </div>
          ${removable && !state.sorting ? `<button class="wo-remove" onclick="event.stopPropagation();FORGE.removeAdded(${i})" aria-label="Remove ${ex.name}"><i class="ti ti-x"></i></button>` : ''}
          ${state.sorting ? gripHtml(ex, log.key, i, plan.length) : '<div class="wo-item-status"><i class="ti ti-chevron-right"></i></div>'}
        </div>
      `;
    });

    const allDone = readyToComplete();

    el.innerHTML = `
      <div class="ov-head ${typeClass}">
        <div>
          <div class="exercise-day-label">${day.name} · ${day.label}</div>
          <div class="ov-goal">${workout.goal}</div>
        </div>
        <button class="skip-btn" onclick="FORGE.endWorkout()">End</button>
      </div>
      ${state.sorting ? `<div class="order-how">${COACH_TEXT.order.how}</div>` : ''}
      <div class="workout-overview-list order-list ${typeClass}" data-where="live">${items}</div>
      ${state.sorting ? orderBar(`<button class="save-set-btn ${typeClass}" id="order-done" onclick="FORGE.sortWorkout(false)">Done <i class="ti ti-check"></i></button>`) : `
      <div class="ov-pair">
        <button class="add-ex-btn" onclick="FORGE.openAddSheet()"><i class="ti ti-plus"></i> Add exercise</button>
        ${plan.length > 1 ? '<button class="add-ex-btn" id="order-start" onclick="FORGE.sortWorkout(true)"><i class="ti ti-grip"></i> Change order</button>' : ''}
      </div>`}
      ${allDone && !state.sorting ? `<button class="save-set-btn ${typeClass}" onclick="FORGE.completeWorkout()">Complete workout <i class="ti ti-check"></i></button>` : ''}
    `;
  }

  function renderWarmup(el) {
    const day = activeDay();
    const workout = FORGE_DATA.workouts[day.id];
    const typeClass = toneClass(day);

    el.innerHTML = `
      <div class="exercise-header ${typeClass}">
        <button class="back-btn" onclick="FORGE.backToOverview()" aria-label="Back to the list"><i class="ti ti-chevron-left"></i> List</button>
        <div class="exercise-header-mid">
          <div class="exercise-day-label">${day.name} · ${day.label}</div>
          <div class="exercise-position">Warm-up</div>
        </div>
        <span class="header-spacer"></span>
      </div>
      <div class="warmup-card ${typeClass}">
        <div class="warmup-title">${workout.warmup.name}</div>
        <div class="warmup-duration">${workout.warmup.duration}${workout.warmup.movements.some(m => typeof m === 'object') ? ' · tap a move to see it' : ''}</div>
        <button class="warmup-movement tappable warmup-breathe" id="breathe-link" onclick="FORGE.openBreathing()"><span class="wm-text">${BREATHING.line} <u>${BREATHING.title}</u></span><i class="ti ti-chevron-right"></i></button>
        ${workout.warmup.movements.map((m, i) => typeof m === 'object'
          ? `<button class="warmup-movement tappable" onclick="FORGE.showWarmupInfo(${i})" aria-label="Show how: ${m.name}"><span class="wm-text">${m.text}</span><i class="ti ti-info-circle"></i></button>`
          : `<div class="warmup-movement">${m}</div>`).join('')}
      </div>
      <button class="warmup-done-btn ${typeClass}" onclick="FORGE.warmupDone()">
        Warm-up complete <i class="ti ti-arrow-right"></i>
      </button>
    `;
  }

  // ===== PER-HAND DUMBBELLS (v0.28) =====
  // Moves flagged pair: true in data.js use two dumbbells. You enter the
  // weight of ONE dumbbell (the number printed on it); the screen shows the
  // total for both hands beside it. Stored weight stays per hand, so records,
  // trends and prefill all read the number you typed.
  const PAIRED_IDS = (() => {
    const ids = new Set();
    allMoveDefs().forEach(e => { if (e.pair) ids.add(e.id); });
    return ids;
  })();

  function isPaired(ex) {
    return !!(ex && ex.pair && ex.weightMode === 'free');
  }

  function fmtLoad(n) {
    return String(Math.round(n * 10) / 10);
  }

  // ===== UNITS (v0.45) =====
  // Storage never changes: weights are lb, cardio distance is the machine's
  // own unit (mi on treadmill, bike and elliptical; m on the rower; floors on
  // the stair stepper). Settings pick how numbers are SHOWN and TYPED, and
  // everything converts at the screen. Switching back and forth can't touch a
  // single stored number. On lb, every helper hands back exactly what the app
  // showed before v0.45 (stored display text, raw typed numbers).
  const LB_PER_KG = 2.20462262185;
  const KM_PER_MI = 1.609344;
  const M_PER_YD = 0.9144;
  function isKg() { return state.weightUnit === 'kg'; }
  function wUnit() { return isKg() ? 'kg' : 'lb'; }
  // lb in, the number to show out (kg to 0.1). lb passes through untouched.
  function shownW(lb) {
    if (!isKg() || typeof lb !== 'number') return lb;
    return Math.round(lb / LB_PER_KG * 10) / 10;
  }
  // A typed number in, lb to store. Kept unrounded, so 100 kg reads 100 again.
  function storedW(v) { return isKg() ? v * LB_PER_KG : v; }
  // The text a new set is stored with: lb, as before. A kg-typed number is
  // rounded to 0.1 lb for the text only; the number itself keeps full precision.
  // A long fraction (a carried-over kg value saved on lb, v0.47) rounds too;
  // a number typed in lb keeps its text exactly as before.
  function lbText(lb) {
    const long = Math.abs(lb * 100 - Math.round(lb * 100)) > 1e-6;
    return isKg() || long ? fmtLoad(lb) : String(lb);
  }
  // The +/- buttons: 5 lb, or 2.5 kg (the smallest pair of plates).
  function wStep() { return isKg() ? 2.5 : 5; }
  // Cardio distance follows the Distance switch (v0.46): miles or km for the
  // treadmill, bike and elliptical; yards or meters for the rower. Floors are
  // floors either way. Stored numbers stay in the machine's own unit.
  function distOf(ex) {
    const d = (ex && ex.dist) || { label: 'Distance', unit: 'mi' };
    if (d.unit === 'mi' && state.distUnit === 'km') return { label: d.label, unit: 'km', f: KM_PER_MI };
    if (d.unit === 'm' && state.distUnit !== 'km') return { label: d.label, unit: 'yd', f: 1 / M_PER_YD };
    return { label: d.label, unit: d.unit, f: 1 };
  }
  // What's typed on an open exercise, kept in stored units when you leave
  // for another tab, so it comes back (in the new units, if you switched
  // them in Settings) instead of being wiped. Used once, by the next render
  // of the same exercise and set. v0.46.
  function captureDraft() {
    if (!state.workoutActive || state.workoutPhase !== 'exercise') return;
    const num = id => {
      const el = document.getElementById(id);
      if (!el || el.value.trim() === '') return null;
      const v = parseFloat(el.value);
      return isFinite(v) ? v : null;
    };
    const ex = activeExercises()[state.currentExerciseIndex];
    if (!ex) return;
    const d = { key: currentKey(), set: state.currentSetIndex, edit: state.editingSetIndex };
    if (isCardio(ex)) {
      if (!document.getElementById('cardio-min')) return;
      const dist = num('cardio-dist');
      const exact = carriedValue('cardio-dist');
      d.cardio = { min: num('cardio-min') || 0, dist: exact !== null ? exact : dist ? dist / distOf(ex).f : 0, level: num('cardio-level') || 0 };
      if (ex.own) { d.cardio.incline = num('cardio-incline') || 0; d.cardio.speed = (num('cardio-speed') || 0) / (kmOn() ? KM_PER_MI : 1); }
    } else {
      const w = num('weight-input');
      d.w = w === null ? null : typedW();
      d.reps = num('reps-input');
      d.secs = num('seconds-input');
      if (num('far-input') !== null) d.far = farTyped(ex);
      if (isBwMove(ex) && state.bw) { d.bw = Object.assign({}, state.bw); if (d.w !== null) d.w = Math.abs(d.w); }
      if (d.w === null && d.reps === null && d.secs === null && !d.far) return;
    }
    state.inputDraft = d;
  }
  function takeDraft() {
    const d = state.inputDraft;
    state.inputDraft = null;
    if (!d || d.key !== currentKey() || d.set !== state.currentSetIndex || d.edit !== state.editingSetIndex) return null;
    return d;
  }
  // A carried-over number shows rounded in the new units (135 lb as 61.2 kg).
  // If the box still holds exactly that, the exact stored value is the one
  // meant, so a round trip saves 135, not 134.9. Edit it and what you typed
  // counts. v0.47.
  function carriedValue(id) {
    const el = document.getElementById(id);
    const c = state.carried[id];
    return el && c && el.value.trim() === String(c.shown) ? c.v : null;
  }
  // The weight box as lb to store.
  function typedW() {
    const exact = carriedValue('weight-input');
    if (exact !== null) return exact;
    const el = document.getElementById('weight-input');
    return storedW(parseFloat(el && el.value) || 0);
  }
  // Meters and yards read as whole numbers; miles and km to 0.01.
  function distNum(v, unit) { return unit === 'm' || unit === 'yd' ? Math.round(v) : cardioNum(v); }
  // A logged set as text in the current units. On lb (and miles) this is the
  // text it was stored with, unchanged.
  function showSet(set, ex) {
    if (!set) return '';
    if (set.cardio) {
      if (distOf(ex).f === 1) return set.display;
      return cardioDisplay(ex, set.cardio, true);
    }
    if (set.far) return farLabel(set);
    return isKg() || angleOf(set) ? readSet(set).label : set.display;
  }

  function pairDisplay(entered, reps) {
    return `2\u00d7${fmtLoad(entered)} \u00d7 ${reps}`;
  }

  function updatePairTotal() {
    numberGiven('weight-input');
    const out = document.getElementById('load-total');
    const input = document.getElementById('weight-input');
    if (!out || !input) return;
    const v = parseFloat(input.value) || 0;
    const unit = wUnit();
    out.innerHTML = `\u00d7 2 = <b>${fmtLoad(v * 2)}</b> ${unit} total`;
  }

  // One pass over stored data for the paired moves, run at boot and after a
  // restore or import. Every paired set and record gets perHand: true and the
  // "2x45 x 10" display. Unmarked data is per hand already (the app always
  // asked for one hand), except on a copy whose config.js lists the moves
  // its owner logged as both hands combined (halveDumbbellHistory). There,
  // unmarked values are halved once. The marker makes it run once per set,
  // so an old backup imported later gets fixed the same way and nothing is
  // ever halved twice.
  function migratePerHand() {
    const cfg = (typeof FORGE_CONFIG !== 'undefined' && FORGE_CONFIG.halveDumbbellHistory) || null;
    const halves = id => cfg === true || (Array.isArray(cfg) && cfg.indexOf(id) !== -1);
    const half = v => Math.round(v * 5) / 10;
    let halved = 0;

    const fixSets = (exLog) => {
      if (!exLog || !PAIRED_IDS.has(exLog.id) || !Array.isArray(exLog.sets)) return false;
      let changed = false;
      exLog.sets.forEach(set => {
        if (!set || set.perHand) return;
        if (halves(exLog.id)) {
          if (typeof set.weight === 'number') set.weight = half(set.weight);
          if (typeof set.entered === 'number') set.entered = half(set.entered);
          halved++;
        }
        const shown = typeof set.entered === 'number' ? set.entered : set.weight;
        set.display = pairDisplay(shown || 0, set.repsDisplay !== undefined ? set.repsDisplay : set.reps);
        set.perHand = true;
        changed = true;
      });
      return changed;
    };

    const logs = Store.getLogs();
    let logsChanged = false;
    Object.values(logs).forEach(list => (list || []).forEach(entry => {
      (entry.exercises || []).forEach(exLog => { if (fixSets(exLog)) logsChanged = true; });
    }));
    if (logsChanged) Store.saveLogs(logs);

    const active = Store.getActiveWorkout();
    if (active && active.activeWorkoutLog && Array.isArray(active.activeWorkoutLog.exercises)) {
      let activeChanged = false;
      active.activeWorkoutLog.exercises.forEach(exLog => { if (fixSets(exLog)) activeChanged = true; });
      if (activeChanged) Store.saveActiveWorkout(active);
    }

    const prs = Store.getPRs();
    let prsChanged = false;
    Object.keys(prs).forEach(id => {
      const pr = prs[id];
      if (!PAIRED_IDS.has(id) || !pr || pr.perHand || pr.weight === undefined) return;
      if (halves(id)) {
        pr.weight = half(pr.weight);
        if (typeof pr.entered === 'number') pr.entered = half(pr.entered);
        pr.e1rm = e1rmOf(pr.weight, pr.reps || 0);
        halved++;
      }
      pr.perHand = true;
      prsChanged = true;
    });
    if (prsChanged) Store.savePRs(prs);

    if (halved) state.pairFixed = (state.pairFixed || 0) + halved;
    return halved;
  }

  // Converts a stored set back into the number you actually typed.
  // BW+/BW- sets store TOTAL load (bodyweight +/- the added amount), but the
  // input box expects only the added amount. Without this, set 2 prefills with
  // the total and the number snowballs on every set after it.
  function enteredOf(set, ex) {
    if (!set || set.weight === undefined || set.weight === null) return '';
    if (typeof set.entered === 'number') return set.entered;
    if (ex.weightMode === 'bw-plus') return Math.max(0, set.weight - state.bodyWeight);
    if (ex.weightMode === 'bw-minus') return Math.max(0, state.bodyWeight - set.weight);
    return set.weight;
  }

  // Sets in play for a move today: the program's number plus any added with
  // Add a set (v0.39). The extra count lives on the move's entry in the active
  // log as `moreSets`; the sets themselves are saved in `sets` like any other.
  // Only the latest MAX_SET_TILES show, so a long run of extras never squeezes
  // the row.
  const MAX_SET_TILES = 4;
  // v0.55: "One less set today" on the suggest-down pop-up sets fewerSets.
  function slotCount(ex, log) { return Math.max(1, ex.sets + ((log && log.moreSets) || 0) - ((log && log.fewerSets) || 0)); }

  function renderExercise(el) {
    const day = activeDay();
    const workout = FORGE_DATA.workouts[day.id];
    const plan = activeExercises();
    const ex = plan[state.currentExerciseIndex];
    const log = state.activeWorkoutLog.exercises[state.currentExerciseIndex];
    const typeClass = toneClass(day);
    const totalExercises = plan.length;
    if (isCardio(ex)) { renderCardio(el, ex, log, day, typeClass, plan); return; }

    // Get previous data for this exercise
    const prevData = getPreviousExerciseData(ex.id, day.id, ex);
    const prData = getPR(ex.id, prModeOf(ex));
    // v0.52: today's plan for this move (progressionPlan), shown on the first set.
    const prog = progressionPlan(ex, day.id);
    // One history across every workout day (v0.29), the same one the history sheet reads.
    const trendData = historyTrend(ex, prog && prog.back ? prog.back.easyAt : null);

    // Determine number of sets (for 'to failure' exercises, use the defined sets count)
    const numSets = slotCount(ex, log);
    const currentSet = state.currentSetIndex;
    // An extra slot that is open and empty can be cancelled (v0.39)
    const openExtra = (log.moreSets || 0) > 0 && log.sets.length >= numSets - log.moreSets && log.sets.length < numSets;

    // Build set indicators (the latest MAX_SET_TILES, v0.39)
    let setIndicators = '';
    for (let s = Math.max(0, numSets - MAX_SET_TILES); s < numSets; s++) {
      const loggedSet = log.sets[s];
      let cls = 'set-indicator';
      if (loggedSet) cls += ' done';
      else if (s === currentSet) cls += ' current';
      else cls += ' upcoming';

      const isEditing = state.editingSetIndex === s;
      setIndicators += `
        <div class="${cls}${isEditing ? ' editing' : ''}" ${loggedSet ? `onclick="FORGE.editSet(${s})" style="cursor:pointer;"` : ''}>
          <div class="si-label">${loggedSet ? (isEditing ? `Set ${s+1} ✎` : `Set ${s+1} ✓`) : s === currentSet ? `Set ${s+1} · now` : `Set ${s+1}`}</div>
          <div class="si-data">${loggedSet ? (loggedSet.far ? farLabel(loggedSet, true) : showSet(loggedSet, ex)) : '—'}</div>
        </div>
      `;
    }

    // Progress ticks, one per exercise in today's plan
    const ticks = plan.map((p, i) => {
      const done = state.activeWorkoutLog.exercises[i] && state.activeWorkoutLog.exercises[i].completed;
      return `<span class="${done ? 'done' : i === state.currentExerciseIndex ? 'current' : ''}"></span>`;
    }).join('');

    // Weight input based on mode
    const isBW = ex.weightMode === 'bw';
    const isBWPlus = ex.weightMode === 'bw-plus';
    const isBWMinus = ex.weightMode === 'bw-minus';
    // First set's prefill from last session: the number typed then (assist or
    // added), not total load minus today's bodyweight, so a lighter you still
    // opens on BW-60. Falls back to the old math when the toggle has changed.
    const prevEnteredOf = (p) => (p.add !== null && ((isBWMinus && p.add < 0) || (isBWPlus && p.add >= 0)))
      ? Math.abs(p.add) : enteredOf({ weight: p.weight }, ex);
    const editingSet = state.editingSetIndex !== null ? log.sets[state.editingSetIndex] : null;
    const firstSet = !editingSet && log.sets.length === 0;
    // v0.55: what the lifter chose on a coaching pop-up. taken = the step up
    // or deload they accepted for the first set; eased = the suggest-down
    // choice after it (lighter for set 2, or fewer reps on every set left).
    const taken = prog && log.coach && log.coach.take ? log.coach : null;
    const eased = log.coachDown && log.coachDown.take ? log.coachDown : null;
    const easedW = eased && eased.w !== null && eased.w !== undefined && log.sets.length === (eased.at || 1) && !editingSet;
    const addedMove = isAddedMove(ex);
    const lastWeight = editingSet
      ? enteredOf(editingSet, ex)
      : easedW && !addedMove ? eased.w
      : (log.sets.length > 0
          ? enteredOf(log.sets[log.sets.length - 1], ex)
          : taken && !addedMove ? taken.w
          : (prog && prog.weight !== null ? prog.weight : prevData ? prevEnteredOf(prevData) : ''));
    const unit = wUnit();
    const draft = takeDraft();
    let lastShown = draft && draft.w !== null ? Math.round(shownW(draft.w) * 10) / 10
      : typeof lastWeight === 'number' ? shownW(lastWeight) : lastWeight;
    state.carried = draft && draft.w !== null ? { 'weight-input': { shown: lastShown, v: draft.w } } : {};
    // Every prefilled weight (the plan, the set before, the set being edited)
    // keeps its exact stored number behind a rounded kg box, as v0.47 does for
    // drafts, so set 2 saves 185, not 184.97.
    if (!(draft && draft.w !== null) && typeof lastWeight === 'number' && typeof lastShown === 'number') {
      lastShown = Math.round(lastShown * 10) / 10;
      state.carried = { 'weight-input': { shown: lastShown, v: lastWeight } };
    }
    const paired = isPaired(ex);
    // Bodyweight moves (v0.49): one signed number, not the BW/BW+/BW-/Free toggle.
    const bwMove = isBwMove(ex);
    let bwT = null;
    if (bwMove) {
      if (draft && draft.bw) {
        state.bw = Object.assign({}, draft.bw);
      } else {
        // v0.55: dips and pull-ups open on last time's working weight, or the
        // weight a coaching pop-up's accepted choice names.
        const signedStart = v => ({ mag: Math.abs(v), sign: Math.sign(v), pending: false });
        const start = editingSet ? bwStartOf(editingSet)
          : easedW && addedMove ? signedStart(eased.w)
          : log.sets.length > 0 ? bwStartOf(log.sets[log.sets.length - 1])
          : taken && addedMove ? signedStart(taken.w)
          : prog && prog.signed !== null ? signedStart(prog.signed)
          : prevData && prevData.add !== null ? signedStart(prevData.add)
          : { mag: 0, sign: 0, pending: false };
        state.bw = { sign: start.sign, pending: start.pending };
        lastShown = start.mag > 0 ? Math.round(shownW(start.mag) * 10) / 10 : 0;
        // The exact stored number behind a rounded kg box (as v0.47 does for drafts).
        state.carried = start.mag > 0 ? { 'weight-input': { shown: lastShown, v: start.mag } } : {};
      }
      if (!(parseFloat(lastShown) > 0)) { state.bw.sign = 0; state.bw.pending = false; }
      bwT = bwTexts(state.bw, lastShown);
    }
    // v0.57.2: the Incline switch opens on the set being edited, else this
    // session's last set, else how last time went (an incline-only session).
    let ang = '';
    if (inclineOk(ex)) {
      const key = inclineKey(ex, log);
      if (!state.angle || state.angle.at !== key) {
        state.angle = { at: key, v: editingSet ? angleOf(editingSet)
          : log.sets.length ? angleOf(log.sets[log.sets.length - 1])
          : (prog && prog.angle) || (prevData && prevData.angle) || '' };
      }
      ang = state.angle.v;
    }
    const loadLabel = isBWPlus ? `Added · ${unit}` : isBWMinus ? `Assist · ${unit}` : paired ? `Per hand · ${unit}` : `Load · ${unit}`;

    // Build rep options (or seconds for time-tracked exercises)
    const isTimeMode = ex.trackMode === 'time';
    // A carry (v0.48) logs weight and time: the weight box plus the stopwatch.
    const isCarry = !!ex.timed && !isTimeMode;
    const isFar = !!ex.far;   // one of the lifter's own, logged by distance
    // Every new set opens on the program's rep target (v0.36), so a short set
    // doesn't hide what you were aiming for. "To failure" and "max" moves have
    // no target, so they carry the last set's count instead.
    const hasRepTarget = /\d/.test(String(ex.reps));
    const lastReps = log.sets.length > 0 ? parseInt(log.sets[log.sets.length - 1].reps) : 0;
    const repsValue = isTimeMode ? 0
      : draft && draft.reps !== null ? draft.reps
      : editingSet ? (parseInt(editingSet.reps) || 0)
      : (!hasRepTarget && lastReps) ? lastReps
      : eased && eased.reps ? eased.reps
      : taken ? taken.reps
      : prog ? prog.reps
      : getDefaultReps(ex.reps);
    // v0.62.2: '' until the stopwatch has run, so a time nobody did is never there to log.
    const secsValue = isTimeMode || (isCarry && (!isFar || ex.far === 'disttime')) ? secondsShown(ex, editingSet, draft) : '';
    const swTime = !state.stopwatchRunning && secsValue !== '';
    const allSetsDone = currentSet >= numSets;
    // The stopwatch: dead hangs and planks alone, carries under the weight. The
    // seconds box under it is for fixing a time, so it waits until there is one.
    const timeRows = `
            <div class="stopwatch-widget ${state.stopwatchRunning ? 'running' : ''}" onclick="FORGE.toggleStopwatch()" id="stopwatch-widget" role="button" aria-label="Start or stop the stopwatch">
              <i class="ti ti-${state.stopwatchRunning ? 'player-stop' : 'player-play'} stopwatch-icon"></i>
              <span class="stopwatch-time" id="stopwatch-display">${state.stopwatchRunning ? formatTime(state.stopwatchElapsed) : swTime ? formatTime(secsValue) : 'Tap to time'}</span>
              <span class="load-label" id="stopwatch-again"${swTime ? '' : ' hidden'}>Start over</span>
            </div>
            <div class="reps-row" id="seconds-row"${secsValue !== '' || editingSet ? '' : ' hidden'}>
              <button class="reps-adj" onclick="FORGE.adjSeconds(-5)" aria-label="Minus 5 seconds">−5</button>
              <label class="load-label" for="seconds-input">Seconds</label>
              <input type="number" class="reps-input" id="seconds-input" value="${secsValue}" inputmode="numeric" enterkeyhint="done" placeholder="0">
              <button class="reps-adj" onclick="FORGE.adjSeconds(5)" aria-label="Plus 5 seconds">+5</button>
            </div>
            <div class="load-need reps-need" id="reps-need" aria-live="polite" hidden></div>
`;

    // Trend reads the shared history; once a move has any logged session the
    // card is a button that opens its history sheet (v0.29).
    const trendCell = (tr) => {
      const t = tr.t;
      const inner = `
          <div class="stat-label">Trend${tr.has ? ' <i class="ti ti-chevron-right"></i>' : ''}</div>
          <div class="stat-value ${t ? (t.direction === 'up' ? 'trend-up' : t.direction === 'down' ? 'trend-down' : '') : ''}">${t ? t.value : '—'}</div>
          <div class="stat-detail">${t ? t.detail : (tr.has ? 'Need 2+ logs' : 'No data')}</div>
          ${tr.at ? `<div class="stat-detail" id="trend-reps">${tr.at}</div>` : ''}`;
      return tr.has
        ? `<button class="stat-card stat-tap" onclick="FORGE.openHistory('${ex.id}', true)" aria-label="Trend. Open ${ex.name} history">${inner}</button>`
        : `<div class="stat-card">${inner}</div>`;
    };

    // v0.61.8: the move Finish and Skip really go to, so never a skipped or finished one.
    // Up next and the Finish button's label (v0.61.9) both read it.
    const nextIdx = findNextExercise();
    const nextEx = nextIdx !== -1 && nextIdx !== state.currentExerciseIndex ? plan[nextIdx] : null;
    const running = state.timerRunning;
    const restPct = running && state.timerTotal ? Math.round(100 * state.timerRemaining / state.timerTotal) : 0;

    el.innerHTML = `
      <div class="${typeClass}">
        <div class="exercise-header">
          <button class="back-btn" onclick="FORGE.backToOverview()" aria-label="Back to the list"><i class="ti ti-chevron-left"></i> List</button>
          <div class="exercise-header-mid">
            <div class="exercise-day-label">${day.name} · ${day.label}</div>
            <div class="exercise-position">Exercise ${state.currentExerciseIndex + 1} of ${totalExercises}</div>
          </div>
          <button class="skip-btn" onclick="FORGE.skipExercise()">Skip <i class="ti ti-arrow-right"></i></button>
        </div>
        <div class="ex-progress">${ticks}</div>
      </div>

      <div class="${typeClass}">
        <h1 class="exercise-name">${ex.name}</h1>
        <div class="exercise-params">${[`${ex.sets} sets`, repsText(ex), ex.rpe !== '-' ? `RPE ${ex.rpe}` : '', `Rest ${restLabelOf(ex)}`].filter(Boolean).map(keepWords).join('\u00a0\u00b7 ')}</div>
        ${swapLine(log)}
        <div id="ex-note-slot">${noteLine(ex)}</div>
      </div>

      <div class="exercise-actions">
        <button class="action-btn" onclick="FORGE.showInfo()">
          <i class="ti ti-info-circle"></i> Tips
        </button>
        <button class="action-btn" id="swap-btn" onclick="FORGE.openSwap()">
          <i class="ti ti-switch"></i> Swap
        </button>
        <button class="action-btn" id="note-btn" onclick="FORGE.openNote()">
          <i class="ti ti-pin"></i> Note
        </button>
        ${loadsPlates(ex) ? `
        <button class="action-btn" onclick="FORGE.openPlateCalc()">
          <i class="ti ti-barbell"></i> Plates
        </button>` : ''}
      </div>

      <div class="stats-row ${typeClass}">
        ${isFar ? farStats(ex) + trendCell(trendData) : isTimeMode ? `
        <div class="stat-card">
          <div class="stat-label">Last time</div>
          <div class="stat-value">${(() => { const td = getTimePreviousData(ex.id, day.id, ex); return td ? td.display : '—'; })()}</div>
          <div class="stat-detail">${(() => { const td = getTimePreviousData(ex.id, day.id, ex); return td ? td.detail : 'No data'; })()}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Best time</div>
          <div class="stat-value pr">${(() => { const tp = getTimePR(ex.id); return tp ? tp.display : '—'; })()}</div>
          <div class="stat-detail">${(() => { const tp = getTimePR(ex.id); return tp ? tp.detail : 'No data'; })()}</div>
        </div>
        ${trendCell(trendData)}
        ` : `
        <div class="stat-card">
          <div class="stat-label">Last time</div>
          <div class="stat-value">${prevData ? (prevData.label || (paired ? '2\u00d7' + fmtLoad(shownW(prevData.weight)) : shownW(prevData.weight)) + ' ' + unit) : '—'}</div>
          <div class="stat-detail">${prevData ? prevData.detail : 'No data'}</div>
          ${prevData && prevData.drop ? `<div class="stat-detail stat-drop" id="last-drop">${prevData.drop}</div>` : ''}
          ${prevData && prevData.inclineNote ? `<div class="stat-detail stat-drop" id="last-incline">${prevData.inclineNote}</div>` : ''}
        </div>
        <div class="stat-card">
          <div class="stat-label">Best set</div>
          <div class="stat-value pr">${prData ? bestSetHtml(prData.display) : '—'}</div>
          <div class="stat-detail">${prData ? prData.detail : 'No data'}</div>
        </div>
        ${trendCell(trendData)}
        `}
      </div>

      ${allSetsDone && state.editingSetIndex === null ? `
        <div class="set-indicators ${typeClass}">${setIndicators}</div>
        <button class="save-set-btn ${typeClass}" onclick="FORGE.finishExercise()">
          ${nextEx ? 'Next exercise' : 'Finish last exercise'} <i class="ti ti-arrow-right"></i>
        </button>
        <button class="skip-btn add-set-btn" onclick="FORGE.addSet()"><i class="ti ti-plus"></i> Add a set</button>
      ` : `
        <div class="load-block ${typeClass}">
          ${prog && prog.note && firstSet ? `<div class="prog-note" id="prog-note">${taken ? (taken.bwReps ? COACH_TEXT.note.repTaken(taken.reps) : taken.kind === 'back' ? COACH_TEXT.note.backTaken(coachW(ex, taken.w), taken.reps) : taken.kind === 'up' ? COACH_TEXT.note.upTaken(coachW(ex, taken.w), taken.reps, taken.hi) : COACH_TEXT.note.deloadTaken(coachW(ex, taken.w))) : prog.note}</div>` : ''}
          ${isTimeMode ? timeRows : isFar && ex.far !== 'weightdist' ? farRow(ex, log, editingSet, draft) + (ex.far === 'disttime' ? timeRows : '') : `
            <div class="load-row">
              ${bwMove ? `
                <button class="load-adj" onclick="FORGE.adjWeight(-1)" aria-label="Minus ${wStep()}: less added weight or more assistance">−${wStep()}</button>
                <div class="load-center">
                  <label class="load-label" for="weight-input" id="bw-label">${bwT.label}</label>
                  <input type="number" class="load-input" id="weight-input" value="${lastShown}" inputmode="decimal" enterkeyhint="done" placeholder="0" min="0" oninput="FORGE.bwTyped()">
                  <div class="bw-readout${bwT.need ? ' need' : ''}" id="bw-readout" aria-live="polite">${bwT.readout}</div>
                </div>
                <button class="load-adj" onclick="FORGE.adjWeight(1)" aria-label="Plus ${wStep()}: more added weight or less assistance">+${wStep()}</button>
              ` : isBW ? `
                <span style="width:56px"></span>
                <div class="load-center"><span class="load-label">Bodyweight</span><span class="load-bw">BW</span></div>
                <span style="width:56px"></span>
              ` : `
                <button class="load-adj" onclick="FORGE.adjWeight(-1)" aria-label="Minus ${wStep()}">−${wStep()}</button>
                <div class="load-center">
                  <label class="load-label" for="weight-input">${loadLabel}</label>
                  <input type="number" class="load-input" id="weight-input" value="${lastShown}" inputmode="decimal" enterkeyhint="done" placeholder="0"${paired ? ' oninput="FORGE.updatePairTotal()"' : ''}>
                  ${paired ? `<div class="load-total" id="load-total">\u00d7 2 = <b>${fmtLoad((parseFloat(lastShown) || 0) * 2)}</b> ${unit} total</div>` : ''}
                  <div class="load-need" id="load-need" aria-live="polite" hidden>Enter the weight. No weight? Type 0.</div>
                </div>
                <button class="load-adj" onclick="FORGE.adjWeight(1)" aria-label="Plus ${wStep()}">+${wStep()}</button>
              `}
            </div>
            ${bwMove ? `
            <div class="bw-sign${bwT.need ? ' need' : ''}" id="bw-sign"${bwT.need ? '' : ' hidden'}>
              <button type="button" class="bw-sign-btn" data-s="1" onpointerdown="event.preventDefault(); FORGE.bwPickSign(1)" onclick="FORGE.bwPickSign(1)" aria-label="Added weight">+ Added</button>
              <button type="button" class="bw-sign-btn" data-s="-1" onpointerdown="event.preventDefault(); FORGE.bwPickSign(-1)" onclick="FORGE.bwPickSign(-1)" aria-label="Assistance">\u2212 Assist</button>
            </div>` : ''}
            ${inclineOk(ex) ? `
            <div class="angle-row">
              <div class="angle-pick" id="angle-pick" role="group" aria-label="Push-up angle">${angleButtons(ang)}</div>
              <div class="angle-help" id="angle-help">${angleHelp(ang)}</div>
            </div>` : ''}
            ${isFar ? farRow(ex, log, editingSet, draft) : isCarry ? timeRows : `
            <div class="reps-row">
              <button class="reps-adj" onclick="FORGE.adjReps(-1)" aria-label="Minus 1 rep">−1</button>
              <label class="load-label" for="reps-input">Reps</label>
              <input type="number" class="reps-input" id="reps-input" value="${repsValue}" inputmode="numeric" enterkeyhint="done" placeholder="0">
              <button class="reps-adj" onclick="FORGE.adjReps(1)" aria-label="Plus 1 rep">+1</button>
            </div>
            <div class="load-need reps-need" id="reps-need" aria-live="polite" hidden></div>
            `}
          `}
        </div>

        <div class="set-indicators ${typeClass}">${setIndicators}</div>

        <div class="rest-timer ${running ? 'active' : ''} ${typeClass}" id="rest-timer">
          <div class="rest-timer-top">
            <span class="rest-timer-label" id="timer-label">${running ? 'Resting' : 'Rest'}</span>
            <span class="rest-timer-display" id="timer-display">${formatTime(running ? state.timerRemaining : restOf(ex))}</span>
            <span class="rest-spacer"></span>
            <button class="rest-extend" id="timer-extend" onclick="FORGE.extendTimer(15)" ${running ? '' : 'hidden'}>+15s</button>
            <button class="rest-timer-badge" id="timer-badge" data-label="Start ${restLabelOf(ex)}" onclick="FORGE.toggleTimer(${restOf(ex)})">${running ? 'Stop' : 'Start ' + restLabelOf(ex)}</button>
          </div>
          <div class="rest-bar"><div class="rest-bar-fill" id="timer-bar" style="width:${restPct}%"></div></div>
        </div>

        ${nextEx && state.editingSetIndex === null ? `
          <div class="up-next-preview">
            <span class="up-next-label">Up next ›</span>
            <span class="up-next-name">${nextEx.name}${roleTag(nextEx)}</span>
            <span class="up-next-detail${eachOf(nextEx) ? ' tight' : ''}">${isCardio(nextEx) ? 'Cardio' : `${nextEx.sets}×${shortReps(nextEx)} · ${shortRest(restLabelOf(nextEx))}`}</span>
          </div>
        ` : ''}

        <button class="save-set-btn ${typeClass}" onclick="${state.editingSetIndex !== null ? 'FORGE.updateSet()' : 'FORGE.saveSet()'}">
          ${state.editingSetIndex !== null ? 'Update set' : 'Save set'}
          <span class="save-sub">${state.editingSetIndex !== null ? `SET ${state.editingSetIndex + 1}` : `${currentSet + 1} / ${numSets}`}</span>
        </button>
        ${state.editingSetIndex !== null ? `<div class="edit-row"><button class="skip-btn" onclick="FORGE.cancelEdit()">Cancel edit</button><button class="skip-btn delete-set-btn" id="delete-set" onclick="FORGE.deleteSet()"><i class="ti ti-trash"></i> Delete set</button></div>` : ''}
        ${openExtra && state.editingSetIndex === null ? `<button class="skip-btn add-set-btn" onclick="FORGE.cancelExtraSet()">Cancel extra set</button>` : ''}
      `}
    `;
    // v0.55: a step up or a deload to offer, once per move per workout, before the first set.
    if (firstSet && prog && !log.coach && offerKind(prog) && !allSetsDone && !saidNo(ex, prog)) showCoach(ex, prog);
  }

  // ===== COACHING POP-UPS (v0.55) =====
  // FORGE suggests and the lifter chooses (Jonny, Dec 19). Nothing changes a
  // number unless its button is tapped. Each pop-up shows once per move per
  // workout: the choice is kept on the move's entry in the active log (coach
  // for the offer before set 1, coachDown for the one after working set 2) and dropped
  // when the workout is saved. The words are in js/coach-text.js.
  function coachOverlay(id, html) {
    if (document.getElementById(id)) return null;   // already up
    const el = document.createElement('div');
    el.className = 'release-overlay coach-overlay';
    el.id = id;
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-labelledby', id + '-title');
    el.innerHTML = `<div class="release-card coach-card">${html}</div>`;
    document.body.appendChild(el);
    return el;
  }
  function closeCoach(id) {
    const el = document.getElementById(id);
    if (el) el.remove();
  }

  // ===== FORGE'S OWN QUESTION (v0.61.6) =====
  // Never the browser's confirm(). The browser inside another app (a mail app,
  // say) can block it, and a blocked confirm() answers No at once: End did
  // nothing at all for a tester who opened FORGE from an email.
  // askFirst() returns right away and yes() runs only when its button is tapped.
  // Cancel, Escape, Android's Back and a question that is replaced all mean No.
  // first: { label, run } puts a filled button above the others for the safer
  // thing to do, and ok becomes a red outline under it (v0.67).
  // q: { title, body, ok, cancel, yes, no, first }. The words are put in as plain text,
  // since a day or set name can come out of a backup file.
  const ASK_WAIT_MS = 350;   // the second half of a double tap answers nothing
  let asking = null;
  // v0.61.8: a message with one button, in place of the browser's alert(), which
  // the same browsers block: "couldn't save this workout" showed nothing at all.
  // Unlike alert() it doesn't hold up the code after it, so whatever has to wait
  // until it's read goes in then. A message is never dropped: one that comes
  // while something else is up shows once that is answered.
  const toTell = [];
  function tell(title, body, then) {
    if (asking) { toTell.push([title, body, then]); return; }
    const done = then || (() => {});
    askFirst({ title: title, body: body, ok: 'OK', only: true, yes: done, no: done });
  }
  function askFirst(q) {
    if (asking && document.getElementById('ask-overlay')) return;
    const from = document.activeElement;
    const el = coachOverlay('ask-overlay', `
      <h2 class="release-title" id="ask-overlay-title"></h2>
      <p class="ask-body" id="ask-body"></p>
      <button class="release-btn" id="ask-yes" onclick="FORGE.askAnswer(true)" disabled><span></span> <i class="ti ti-check"></i></button>
      <button class="action-btn quiz-own" id="ask-no" onclick="FORGE.askAnswer(false)" disabled></button>`);
    if (!el) return;
    const part = sel => el.querySelector(sel);
    part('#ask-overlay-title').textContent = q.title;
    part('#ask-body').textContent = q.body || '';
    part('#ask-body').hidden = !q.body;
    part('#ask-yes span').textContent = q.ok;
    if (q.first) {
      part('#ask-yes').insertAdjacentHTML('beforebegin', '<button class="release-btn" id="ask-first" onclick="FORGE.askAnswer(\'first\')" disabled><span></span> <i class="ti ti-share"></i></button>');
      part('#ask-first span').textContent = q.first.label;
      part('#ask-yes').className = 'action-btn danger quiz-own';
      part('#ask-yes .ti').remove();
    }
    if (q.only) { part('#ask-no').remove(); el.setAttribute('role', 'alertdialog'); }
    else part('#ask-no').textContent = q.cancel || 'Cancel';
    el.setAttribute('aria-describedby', 'ask-body');
    asking = { q: q, from: from, watch: null, stale: false };
    setTimeout(() => el.querySelectorAll('button').forEach(b => { b.disabled = false; }), ASK_WAIT_MS);
    el.addEventListener('keydown', e => { if (e.key === 'Escape') askAnswer(false); });
    el.tabIndex = -1;
    el.focus({ preventScroll: true });   // read out, and the phone keyboard goes away
    try {
      if (window.CloseWatcher) {
        asking.watch = new CloseWatcher();   // Back on Android means No, as it did on the browser's own
        asking.watch.onclose = () => askAnswer(false);
      }
    } catch (e) {}
  }
  function askAnswer(yes) {
    if (!asking) return;
    const { q, from, watch, stale } = asking;
    asking = null;
    closeCoach('ask-overlay');   // first, so nothing below can leave it stuck on screen
    try { if (watch) { watch.onclose = null; watch.destroy(); } } catch (e) {}
    if (from && from.isConnected && from.matches('button')) from.focus({ preventScroll: true });
    try {
      if (yes === true) q.yes();
      else if (yes === 'first') q.first.run();
      else if (q.no) q.no();
    } finally {
      if (!asking && toTell.length) tell(...toTell.shift());
      if (stale) maybeShowWelcome();   // a workout left open asks now (askStale)
    }
  }

  // The boxed "why" line most pop-ups carry.
  function coachWhy(text) {
    return `<div class="coach-why"><span class="coach-why-k">Why</span>${text}</div>`;
  }

  // What a plan offers before the first set, or undefined. One at most.
  function offerKind(prog) { return ['up', 'deload', 'steady', 'back'].find(k => prog[k]); }

  // Before the first set: a 2-for-2 step up, a stall deload, a nudge on steady
  // sessions (v0.66.2), or the way back up after an easy day (v0.68.1).
  function showCoach(ex, prog) {
    const kind = offerKind(prog), s = prog[kind];
    const from = coachW(ex, prog.work), to = coachW(ex, s.to);
    state.coachOffer = { kind: kind, key: currentKey(), id: ex.id, w: s.to, reps: s.reps, hi: s.hi, bwReps: !!s.bwReps, aim: s.aim, fewer: !!s.next, work: prog.work };
    let body;
    if (kind === 'up') {
      const T = COACH_TEXT.up;
      let note = '';
      const bar = loadGrid(ex, shownW(prog.work)).base;   // 0 where the bar's weight isn't known, or that bar isn't the one in use
      if (bar) {
        const per = (Math.round(shownW(s.to) * 100) / 100 - bar) / 2;
        if (per > 0) note = T.barNote(to, String(Math.round(per * 100) / 100), wUnit());
      }
      body = s.bwStrength ? `
      <div class="release-tag">${T.tag}</div>
      <h2 class="release-title" id="coach-overlay-title">${T.title}</h2>
      <p class="quiz-sub coach-body">${s.topSet ? T.bodyTopStrength(s.hi, s.at) : T.bodyStrength(s.hi, s.at)}</p>
      ${coachWhy(T.why)}
      <p class="coach-note" id="coach-note">${T.noteStrength}</p>
      <button class="release-btn" id="coach-yes" onclick="FORGE.coachAnswer(true)">${T.yesStrength(`${fmtLoad(shownW(s.to))} ${wUnit()}`)} <i class="ti ti-check"></i></button>
      <button class="action-btn quiz-own" id="coach-no" onclick="FORGE.coachAnswer(false)">${T.noStrength}</button>` : s.bwReps ? `
      <div class="release-tag">${T.tag}</div>
      <h2 class="release-title" id="coach-overlay-title">${T.titleBw}</h2>
      <p class="quiz-sub coach-body">${s.topSet ? T.bodyTop(s.hi, from, s.at) : T.bodyBw(s.hi, s.at)}</p>
      ${coachWhy(T.why)}
      <button class="release-btn" id="coach-yes" onclick="FORGE.coachAnswer(true)">${T.yesBw(s.reps)} <i class="ti ti-check"></i></button>
      <button class="action-btn quiz-own" id="coach-no" onclick="FORGE.coachAnswer(false)">${T.noBw(s.hi)}</button>` : `
      <div class="release-tag">${T.tag}</div>
      <h2 class="release-title" id="coach-overlay-title">${T.title}</h2>
      <p class="quiz-sub coach-body">${s.topSet ? T.bodyTop(s.hi, from, s.at) : s.hi > s.lo ? T.bodyRange(s.hi, from, s.at) : T.body(s.hi, from, s.at)}</p>
      ${coachWhy(T.why)}
      ${note ? `<p class="coach-note" id="coach-note">${note}</p>` : ''}
      <button class="release-btn" id="coach-yes" onclick="FORGE.coachAnswer(true)">${T.yes(to)} <i class="ti ti-check"></i></button>
      <button class="action-btn quiz-own" id="coach-no" onclick="FORGE.coachAnswer(false)">${T.no(from)}</button>`;
    } else if (kind === 'steady') {
      // v0.66.2: one more rep first, the next weight second. With every set at
      // the top already there is no rep to add, so the weight is the only step.
      const T = COACH_TEXT.steady;
      const aim = s.aim ? T.aim(s.aim, s.everySet) : '';
      body = `
      <div class="release-tag">${T.tag}</div>
      <h2 class="release-title" id="coach-overlay-title">${T.title}</h2>
      <p class="quiz-sub coach-body">${T.body(ex.name, from, s.last)}</p>
      ${coachWhy(COACH_TEXT.up.why)}
      ${aim ? `<button class="release-btn" id="coach-yes" onclick="FORGE.coachAnswer('reps')">${aim} <i class="ti ti-check"></i></button>
      <button class="action-btn quiz-own" id="coach-weight" onclick="FORGE.coachAnswer(true)">${COACH_TEXT.up.yes(to)}</button>`
        : `<button class="release-btn" id="coach-yes" onclick="FORGE.coachAnswer(true)">${COACH_TEXT.up.yes(to)} <i class="ti ti-check"></i></button>`}
      <button class="action-btn quiz-own" id="coach-no" onclick="FORGE.coachAnswer(false)">${T.no(from)}</button>`;
    } else if (kind === 'back') {
      const T = COACH_TEXT.back;
      body = `
      <div class="release-tag">${T.tag}</div>
      <h2 class="release-title" id="coach-overlay-title">${T.title(to.replace(/ /g, '\u00a0'), isAddedMove(ex) && prog.work < -0.01)}</h2>
      <p class="quiz-sub coach-body">${T.body(from)}</p>
      <button class="release-btn" id="coach-yes" onclick="FORGE.coachAnswer(true)">${T.yes(to)} <i class="ti ti-check"></i></button>
      <button class="action-btn quiz-own" id="coach-no" onclick="FORGE.coachAnswer(false)">${T.no(from)}</button>`;
    } else {
      const T = COACH_TEXT.deload;
      const few = s.next ? T.fewer : null;   // same weight, fewer reps (v0.69.3)
      const less = `${fmtLoad(Math.round((shownW(prog.work) - shownW(s.to)) * 10) / 10)} ${wUnit()}`;
      body = `
      <div class="release-tag">${T.tag}</div>
      <h2 class="release-title" id="coach-overlay-title">${T.title}</h2>
      <p class="quiz-sub coach-body">${T.body(ex.name, from, s.totals, s.sets)}</p>
      ${coachWhy(few ? few.why : T.why(from))}
      <p class="coach-note" id="coach-note">${few ? few.note(coachW(ex, s.next), s.reps) : T.note(less)}</p>
      <button class="release-btn" id="coach-yes" onclick="FORGE.coachAnswer(true)">${few ? few.yes(s.reps) : T.yes(to)} <i class="ti ti-check"></i></button>
      <button class="action-btn quiz-own" id="coach-no" onclick="FORGE.coachAnswer(false)">${few ? few.no(s.lo, s.hi) : T.no(from)}</button>`;
    }
    coachOverlay('coach-overlay', body);
  }

  // ===== WHAT THEY ANSWERED (v0.70.3) =====
  // Every answer to a coaching pop-up and every change of plan, with its time,
  // for a coach that learns later on. Nothing reads it yet and nothing shows it.
  // Kept on the phone and in backups like the rest (forge_answers):
  // offers, before set 1: { at, ex, why, from, to, reps, took: yes, no or reps }
  //   why = up (every set at the top twice), steady (same weight for a while),
  //   deload (stalled), fewer (stalled, same weight for fewer reps) or back
  //   (after an easy day).
  // offers, after set 2: { at, ex, why: short, from, to, reps, could, took }
  //   could = the ways to ease in that were on the card, took = one or keep.
  // plans: { at, id, goal, days, experience, was } was = the program before it.
  // Weights are in lb the way the log has them, below 0 for help on a
  // bodyweight move, null where the offer had none.
  const ANSWERS_MAX = { offers: 600, plans: 60 };   // about 80 KB when full
  function cleanAnswers(v) {
    const fine = x => x && typeof x === 'object' && !Array.isArray(x) && isFinite(x.at) && x.at > 0;
    const part = (k, id) => (v && Array.isArray(v[k]) ? v[k] : []).filter(x => fine(x) && typeof x[id] === 'string').slice(-ANSWERS_MAX[k]);
    return { offers: part('offers', 'ex'), plans: part('plans', 'id') };
  }
  // In a backup at all? An older one has none, so the phone's stay.
  function hasAnswers(data) { return !!data.answers && [data.answers.offers, data.answers.plans].some(Array.isArray); }
  // Read afresh each time, so two open copies of FORGE add to one list. A full
  // phone keeps the newer half, and if even that won't fit it stays as it was:
  // no warning, since nothing the lifter logged is missing.
  const numOr = n => (Number.isFinite(n) ? Math.round(n * 100) / 100 : null);
  function keepAnswer(part, entry) {
    if (Sandbox.frozen) return;
    try {
      const all = Store.getAnswers();
      all[part] = all[part].concat(Object.assign({ at: Date.now() }, entry)).slice(-ANSWERS_MAX[part]);
      if (Store.write('answers', all)) return;
      all.offers = all.offers.slice(-Math.ceil(all.offers.length / 2));
      Store.write('answers', all);
    } catch (e) {}   // never in the way of the answer itself
  }

  // v0.61.1: a No sticks. It is kept per move with the weight that was offered
  // (forge_coachNo), and the same offer stays away for the next
  // PROGRESSION.noSessions workouts of that move. Another weight is a new offer.
  function saidNo(ex, prog) {
    const kind = offerKind(prog), s = prog[kind];
    const no = (Store.get('coachNo') || {})[ex.id];
    if (!no || no.kind !== kind || Math.abs(no.w - s.to) >= 0.25 || (s.bwReps && no.reps !== s.reps)) return false;
    // The workout the No was given in is the first one logged after it.
    return moveSessions(ex.id).filter(x => x.at > no.at).length <= PROGRESSION.noSessions;
  }
  function keepNo(o, take) {
    const all = Store.get('coachNo') || {};
    // A Yes to going back up leaves a No to something else standing (v0.68.1).
    if (take && o.kind === 'back' && (all[o.id] || {}).kind !== 'back') return;
    if (take) delete all[o.id];
    else all[o.id] = { kind: o.kind, w: o.w, reps: o.reps, at: Date.now() };
    Store.set('coachNo', all);
  }

  function coachAnswer(take) {
    const o = state.coachOffer;
    closeCoach('coach-overlay');
    state.coachOffer = null;
    if (!o || !state.workoutActive || !state.activeWorkoutLog) return;
    const log = state.activeWorkoutLog.exercises.find(e => e.key === o.key);
    if (!log || log.id !== o.id) return;
    // One more rep on a steady move keeps the weight, and like a No it isn't
    // asked again for a few workouts. The next weight is a step up like any other.
    const more = take === 'reps' && !!o.aim;
    keepNo(o, take && !more);
    log.coach = more ? { kind: 'reps', take: true, w: o.work, reps: o.aim, hi: o.hi, bwReps: true }
      : { kind: o.kind === 'steady' ? 'up' : o.fewer ? 'fewer' : o.kind, take: !!take, w: o.w, reps: o.reps, hi: o.hi, bwReps: o.bwReps || o.fewer };
    if (state.workoutPhase === 'exercise' && currentKey() === o.key) renderExercise(document.getElementById('main-content'));
    persistWorkoutState();   // the workout first: on a full phone it matters more
    keepAnswer('offers', { ex: o.id, why: o.fewer ? 'fewer' : o.kind, from: numOr(o.work), to: more ? numOr(o.work) : numOr(o.w), reps: numOr(more ? o.aim : o.reps), took: more ? 'reps' : take ? 'yes' : 'no' });
  }

  // After working set 2 (rule 5; v0.66.2, Jonny Dec 28): both sets came in 2 or
  // more reps under the bottom of the range, at the planned weight. Never after
  // set 1, never later. Lighter warm-ups don't count as working sets, and a
  // heavier set that missed is the lifter's call, so it gets nothing. Offers:
  // their usual back-off weight (v0.60), else one loadable step lighter, at the
  // same reps (not below body weight on dips and pull-ups; none on other
  // bodyweight moves), the bottom of the range when the plan is above it, one
  // less set (only while a set is still left after that), or keep the plan.
  const EASE_SHORT = 2;
  function coachAfterSecondSet(ex, log, dayId) {
    if (!log || log.sets.length < 2 || log.coachDown) return;
    const prog = progressionPlan(ex, dayId), range = repRange(ex.reps);
    if (!prog || !range) return;
    const taken = log.coach && log.coach.take ? log.coach : null;
    const added = isAddedMove(ex);
    const bwOnly = !added && (ex.weightMode === 'bw' || isBwMove(ex));
    const planReps = taken ? taken.reps : prog.reps;
    const wantW = bwOnly ? null : taken ? taken.w : added ? prog.signed : prog.weight;
    const loadOf = x => bwOnly ? 0 : added ? signedLoadOf(x) : (Number(enteredOf(x, ex)) || 0);
    const working = log.sets.filter(x => wantW === null || !warmUpLighter(ex, loadOf(x), wantW, added));
    const set = log.sets[log.sets.length - 1];
    if (working.length !== 2 || working[1] !== set) return;
    const repsOf = x => parseInt(x.reps) || 0;
    // v0.69.3: a rebuild on fewer reps is weighed against those.
    const goal = planReps < range.lo ? { lo: planReps, hi: planReps } : range;
    const short = x => repsOf(x) > 0 && goal.lo - repsOf(x) >= EASE_SHORT
      && (wantW === null || loadOf(x) <= wantW + 0.25)
      && angleOf(x) === (prog.angle || '');   // v0.57.2: only weighed against a plan on the same angle
    if (!working.every(short)) return;
    const total = slotCount(ex, log);
    if (total - log.sets.length < 1) return;
    const gotW = loadOf(set);
    const shownGot = Math.round(shownW(gotW) * 10) / 10;
    let lighter = null;
    if (added) { if (gotW > 0.01) lighter = Math.max(0, signedDown(shownGot)); }
    else if (!bwOnly && gotW > 0) lighter = loadDown(ex, shownGot);
    // v0.60: their own back-off weight beats one step down, assist included.
    let toW = lighter !== null ? storedW(lighter) : null;
    if (prog.backOff !== null && warmUpLighter(ex, prog.backOff, gotW, added)) toW = prog.backOff;
    const fewer = range.lo < planReps, dropSet = total - 1 > log.sets.length;
    if (toW === null && !fewer && !dropSet) return;   // nothing to offer (v0.55, Neon review)
    const T = COACH_TEXT.down;
    const showW = !bwOnly && !(added && Math.abs(gotW) < 0.01) ? coachW(ex, gotW) : null;
    const kind = isBarbell(ex) ? 'bar' : isPaired(ex) || ((MOVES[ex.id] || {}).equip || []).indexOf('dumbbell') >= 0 ? 'dumbbells' : added ? (toW !== null && toW < -0.01 ? 'assist' : 'added') : 'other';
    state.coachDownOffer = { key: log.key, id: ex.id, w: toW, reps: range.lo, at: log.sets.length, from: bwOnly ? null : gotW,
      could: [toW !== null && 'lighter', fewer && 'reps', dropSet && 'sets'].filter(Boolean) };
    const opt = (choice, label, sub) => `<button class="quiz-opt" id="coach-down-${choice}" onclick="FORGE.coachDownAnswer('${choice}')"><span class="quiz-opt-label">${label}</span><span class="quiz-opt-sub">${sub}</span></button>`;
    coachOverlay('coach-down-overlay', `
      <div class="release-tag">${T.tag}</div>
      <h2 class="release-title" id="coach-down-overlay-title">${T.title}</h2>
      <p class="quiz-sub coach-body">${T.body(repsOf(working[0]), repsOf(set), goal.lo, goal.hi, showW, kind === 'bar')}</p>
      <div class="quiz-opts">
        ${toW !== null ? opt('lighter', T.lighter(coachW(ex, toW)), T.lighterSub(planReps, kind)) : ''}
        ${fewer ? opt('reps', T.fewerReps(range.lo), T.fewerRepsSub(showW)) : ''}
        ${dropSet ? opt('sets', T.fewerSets(total - 1, total), T.fewerSetsSub) : ''}
      </div>
      ${coachWhy(T.why)}
      <button class="action-btn quiz-own" id="coach-down-keep" onclick="FORGE.coachDownAnswer('keep')">${T.keep(showW, planReps)}</button>`);
  }

  // Lighter than planned by at least one loadable step (10 lb on a barbell
  // with 5 lb plates, 5 lb on dumbbells and added weight), in lb.
  function warmUpLighter(ex, gotLb, wantLb, added) {
    const step = added ? addStep() : loadGrid(ex, shownW(wantLb)).step;
    return shownW(wantLb) - shownW(gotLb) >= step - 0.05;
  }

  function coachDownAnswer(choice) {
    const o = state.coachDownOffer;
    closeCoach('coach-down-overlay');
    state.coachDownOffer = null;
    if (!o || !state.workoutActive || !state.activeWorkoutLog) return;
    const log = state.activeWorkoutLog.exercises.find(e => e.key === o.key);
    if (!log || log.id !== o.id) return;
    const ok = ['lighter', 'reps', 'sets', 'keep'].indexOf(choice) >= 0 ? choice : 'keep';
    log.coachDown = { choice: ok, take: ok !== 'keep', w: ok === 'lighter' ? o.w : null, reps: ok === 'reps' ? o.reps : null, at: o.at || 1 };
    if (ok === 'sets') log.fewerSets = (log.fewerSets || 0) + 1;
    const ex = activeExercises()[state.currentExerciseIndex];
    if (ex && currentKey() === o.key && state.currentSetIndex >= slotCount(ex, log)) stopTimer();
    if (state.workoutPhase === 'exercise' && currentKey() === o.key) renderExercise(document.getElementById('main-content'));
    persistWorkoutState();
    keepAnswer('offers', { ex: o.id, why: 'short', from: numOr(o.from), to: numOr(o.w), reps: numOr(o.reps), could: o.could, took: ok });
  }

  // ===== WELCOME BACK (v0.55) =====
  // On opening the app after time away (Jonny, Dec 19: "the welcome back
  // needs to be at the beginning of opening the app"), never inside an
  // exercise. Away means WELCOME_DAYS or more since the last logged workout of
  // any kind (calendar rest marks don't count). Once per gap: the card is
  // keyed to that workout's time. It waits for What's new and the quiz.
  const WELCOME_DAYS = 10;
  function workoutTimes() {
    const out = [];
    const logs = Store.getLogs();
    Object.keys(logs).forEach(d => [].concat(logs[d] || []).forEach(entry => {
      if (!entry || entry.type === 'rest') return;
      const t = Date.parse(entry.completedAt || entry.date || '');
      if (isFinite(t)) out.push(t);
    }));
    return out;
  }
  function lastWorkoutAt() { return Math.max(-Infinity, ...workoutTimes()); }
  // Any stretch that long without a workout from `at` until now (v0.68.1).
  function awaySince(at) {
    const t = workoutTimes().filter(x => x >= at).concat(Date.now()).sort((a, b) => a - b);
    return t.some((x, i) => i > 0 && x - t[i - 1] >= WELCOME_DAYS * 864e5);
  }
  function maybeShowWelcome() {
    if (state.workoutActive && !document.getElementById('release-overlay')) { askStale(); return; }
    if (state.needsQuiz || state.workoutActive || ['quiz-overlay', 'release-overlay', 'welcome-overlay', 'coach-overlay', 'coach-down-overlay', 'ask-overlay'].some(id => document.getElementById(id))) return;
    const last = lastWorkoutAt();
    if (!isFinite(last) || Date.now() - last < WELCOME_DAYS * 864e5) return;
    const key = new Date(last).toISOString();
    if (Store.get('welcomedFor') === key) return;
    const T = COACH_TEXT.welcome;
    let next = '';
    try {
      const d = nextDay();
      if (d && !state.workoutActive) next = T.next(d.name, minutesNow(FORGE_DATA.workouts[d.id], state.workoutSize));
    } catch (e) { next = ''; }
    const el = coachOverlay('welcome-overlay', `
      <div class="release-tag">${T.tag}</div>
      <h2 class="release-title" id="welcome-overlay-title">${T.title}</h2>
      <p class="quiz-about coach-body">${T.body1}</p>
      <p class="quiz-sub coach-body2">${T.body2}</p>
      ${next ? `<div class="coach-next" id="welcome-next">${next}</div>` : ''}
      <button class="release-btn" id="welcome-go" onclick="FORGE.ackWelcome()">${T.go} <i class="ti ti-arrow-right"></i></button>`);
    if (el) el.dataset.key = key;
  }
  function ackWelcome() {
    const el = document.getElementById('welcome-overlay');
    if (el && el.dataset.key) Store.set('welcomedFor', el.dataset.key);
    if (el) { el.classList.add('closing'); setTimeout(() => el.remove(), REDUCE_MOTION ? 0 : 180); }
  }

  // ===== ADD A SET (v0.39) =====
  // From the "Next exercise" screen: opens one more slot for this move, today
  // only, and starts the rest timer (the last planned set never started one).
  // Any number can be added, one tap each.
  function addSet() {
    const ex = activeExercises()[state.currentExerciseIndex];
    const log = state.activeWorkoutLog && state.activeWorkoutLog.exercises[state.currentExerciseIndex];
    if (!ex || !log || isCardio(ex)) return;
    log.moreSets = (log.moreSets || 0) + 1;
    state.editingSetIndex = null;
    state.currentSetIndex = log.sets.length;
    renderExercise(document.getElementById('main-content'));
    startTimer(restOf(ex));   // after the render, so the timer box exists to update
    persistWorkoutState();
  }

  // Back out of an extra slot that has no set in it yet.
  function cancelExtraSet() {
    const ex = activeExercises()[state.currentExerciseIndex];
    const log = state.activeWorkoutLog && state.activeWorkoutLog.exercises[state.currentExerciseIndex];
    if (!ex || !log || !(log.moreSets > 0) || log.sets.length >= slotCount(ex, log)) return;
    log.moreSets--;
    if (!log.moreSets) delete log.moreSets;
    stopTimer();
    stopStopwatch();
    renderExercise(document.getElementById('main-content'));
    persistWorkoutState();
  }

  // ===== SET LOGGING =====
  // v0.61.1: a second tap this soon after a set was saved is the same tap, not
  // another set. Typing or stepping a number in between makes it a new one.
  const SAVE_TAP_MS = 500;
  function sameTap() { return state.savedAt !== null && performance.now() - state.savedAt < SAVE_TAP_MS; }

  // v0.61.1: an empty weight box on a loaded move asks for the weight instead
  // of logging 0. A typed 0 saves, and bodyweight moves never ask.
  // v0.61.3: nor is a weight below 0, or a set with no reps (or no seconds, on
  // holds and carries). Typed 0s still save, but not as a time (v0.62.2).
  function needsNumber() {
    const ask = (boxId, askId, bad, text) => {
      const input = document.getElementById(boxId), line = document.getElementById(askId);
      if (!input || !line || !bad(input.value.trim())) return false;
      line.textContent = text(input.value.trim());
      line.hidden = false;
      input.focus();
      return true;
    };
    const none = v => v === '' || !(parseFloat(v) >= 0);
    return ask('weight-input', 'load-need', none, v => v === '' ? 'Enter the weight. No weight? Type 0.' : 'The weight can\u2019t be below 0.')
        || ask('reps-input', 'reps-need', none, () => 'Enter your reps.')
        || farMissing() || askTime(ask);
  }
  // v0.62.2: a timed set needs a time. Before the stopwatch has run there is no
  // box to type in, so the line says how, also for someone who forgot to start it.
  function askTime(ask) {
    const row = document.getElementById('seconds-row'), line = document.getElementById('reps-need');
    if (!row) return false;
    if (!row.hidden) return ask('seconds-input', 'reps-need', v => !(parseInt(v) > 0), () => 'Enter the seconds.');
    line.textContent = 'No time yet. Tap the timer to start it, and again to stop. Then you can fix the time.';
    line.hidden = false;
    return true;
  }
  function numberGiven(boxId) {
    const line = document.getElementById(boxId === 'weight-input' ? 'load-need' : 'reps-need');
    if (line) line.hidden = true;
  }

  function saveSet() {
    const day = activeDay();
    const ex = activeExercises()[state.currentExerciseIndex];
    const log = state.activeWorkoutLog.exercises[state.currentExerciseIndex];
    if (sameTap()) return;
    if (isCardio(ex)) { saveCardio(ex, log, null); return; }
    if (isBwMove(ex) && !bwCommit(ex)) return;   // a typed number needs + or − first
    if (state.stopwatchRunning && (ex.timed || ex.trackMode === 'time')) finishStopwatch();   // Save is the stop (v0.62.2)
    if (needsNumber()) return;
    const isBW = ex.weightMode === 'bw';

   let weight, reps, display, entered = null, secs = null, far = null;

    if (ex.trackMode === 'time') {
      weight = state.bodyWeight;
      const seconds = parseInt(document.getElementById('seconds-input').value) || 0;
      reps = String(seconds);
      display = `BW · ${seconds}s`;
    } else if (ex.far) {
      entered = ex.far === 'weightdist' ? typedW() : null;
      weight = entered || 0;
      secs = ex.far === 'disttime' ? parseInt(document.getElementById('seconds-input').value) || 0 : null;
      reps = '';
      far = { far: farTyped(ex), long: !!ex.long };
      display = farStored({ entered: entered, perHand: isPaired(ex), secs: secs, ...far });
    } else if (ex.timed) {
      // A carry (v0.48): the weight and how long you walked, no reps.
      entered = typedW();
      weight = entered;
      secs = parseInt(document.getElementById('seconds-input').value) || 0;
      reps = `${secs}s`;
      display = `${isPaired(ex) ? '2\u00d7' : ''}${lbText(entered)} \u00b7 ${secs}s`;
    } else if (isBW) {
      weight = state.bodyWeight;
      reps = document.getElementById('reps-input').value;
      display = `BW × ${reps}`;
    } else {
      entered = typedW();
      reps = document.getElementById('reps-input').value;
      weight = entered;

      if (ex.weightMode === 'bw-plus') {
        display = `BW+${lbText(entered)} × ${reps}`;
        weight = state.bodyWeight + entered;
      } else if (ex.weightMode === 'bw-minus') {
        display = `BW-${lbText(entered)} × ${reps}`;
        weight = Math.max(0, state.bodyWeight - entered);
      } else if (isPaired(ex)) {
        display = pairDisplay(entered, reps);
      } else {
        display = `${lbText(entered)} × ${reps}`;
      }
    }

    const repsNum = secs !== null || reps === 'F' ? 0 : parseInt(reps) || 0;
    const angle = angleNow(ex, log);

    log.sets.push({
      weight: weight,
      entered: entered,
      reps: repsNum,
      repsDisplay: reps,
      display: display,
      timestamp: Date.now(),
      ...(secs !== null ? { secs: secs } : {}),
      ...(far || {}),
      ...(isPaired(ex) ? { perHand: true } : {}),
      ...(angle ? { [angle]: true } : {})
    });

    state.savedAt = performance.now();
    state.currentSetIndex++;
    stopTimer();
    stopStopwatch();

    // Auto-start rest timer after saving a set (if not the last set)
    if (state.currentSetIndex < slotCount(ex, log)) {
      startTimer(restOf(ex));
    }

    // Check for PR
    let celebrated = false;
    if (ex.trackMode === 'time') {
      const seconds = parseInt(reps) || 0;
      if (seconds > 0) {
        const isPR = checkAndUpdateTimePR(ex.id, ex.name, seconds);
        if (isPR) { celebrated = true; showPRCelebration(ex, isPR); }
      }
    } else if (ex.far) {
      const isPR = checkFarPR(ex, log.sets[log.sets.length - 1]);
      if (isPR) { celebrated = true; showPRCelebration(ex, isPR); }
    } else if (secs !== null) {
      if (secs > 0 && weight > 0) {
        const isPR = checkAndUpdatePR(ex.id, ex.name, weight, 0, entered, ex, secs);
        if (isPR) { celebrated = true; showPRCelebration(ex, isPR); }
      }
    } else if (repsNum > 0 && (weight > 0 || ex.weightMode === 'bw') && !angle) {
      const isPR = checkAndUpdatePR(ex.id, ex.name, weight, repsNum, entered, ex);
      if (isPR) { celebrated = true; showPRCelebration(ex, isPR); }
    }

    renderExercise(document.getElementById('main-content'));
    persistWorkoutState();
    // v0.55: suggest-down, after the render. Not over a PR celebration: a
    // record set is no time to suggest easing off (Neon review).
    if (!celebrated) coachAfterSecondSet(ex, log, day.id);
  }

  function editSet(setIndex) {
    const log = state.activeWorkoutLog.exercises[state.currentExerciseIndex];
    if (!log.sets[setIndex]) return;
    state.editingSetIndex = setIndex;
    renderExercise(document.getElementById('main-content'));
  }

  function updateSet() {
    const day = activeDay();
    const ex = activeExercises()[state.currentExerciseIndex];
    const log = state.activeWorkoutLog.exercises[state.currentExerciseIndex];
    const idx = state.editingSetIndex;
    if (idx === null || !log.sets[idx]) { cancelEdit(); return; }   // v0.61.1: never write past the sets that are there
    if (isCardio(ex)) { saveCardio(ex, log, idx); return; }
    if (isBwMove(ex) && !bwCommit(ex)) return;
    if (needsNumber()) return;
    const isBW = ex.weightMode === 'bw';

    let weight, reps, display, entered = null, secs = null, far = null;

    if (ex.trackMode === 'time') {
      weight = state.bodyWeight;
      const seconds = parseInt(document.getElementById('seconds-input').value) || 0;
      reps = String(seconds);
      display = `BW · ${seconds}s`;
    } else if (ex.far) {
      entered = ex.far === 'weightdist' ? typedW() : null;
      weight = entered || 0;
      secs = ex.far === 'disttime' ? parseInt(document.getElementById('seconds-input').value) || 0 : null;
      reps = '';
      far = { far: farTyped(ex), long: !!ex.long };
      display = farStored({ entered: entered, perHand: isPaired(ex), secs: secs, ...far });
    } else if (ex.timed) {
      // A carry (v0.48): the weight and how long you walked, no reps.
      entered = typedW();
      weight = entered;
      secs = parseInt(document.getElementById('seconds-input').value) || 0;
      reps = `${secs}s`;
      display = `${isPaired(ex) ? '2\u00d7' : ''}${lbText(entered)} \u00b7 ${secs}s`;
    } else if (isBW) {
      weight = state.bodyWeight;
      reps = document.getElementById('reps-input').value;
      display = `BW × ${reps}`;
    } else {
      entered = typedW();
      reps = document.getElementById('reps-input').value;
      weight = entered;
      if (ex.weightMode === 'bw-plus') {
        display = `BW+${lbText(entered)} × ${reps}`;
        weight = state.bodyWeight + entered;
      } else if (ex.weightMode === 'bw-minus') {
        display = `BW-${lbText(entered)} × ${reps}`;
        weight = Math.max(0, state.bodyWeight - entered);
      } else if (isPaired(ex)) {
        display = pairDisplay(entered, reps);
      } else {
        display = `${lbText(entered)} × ${reps}`;
      }
    }

    const repsNum = secs !== null || reps === 'F' ? 0 : parseInt(reps) || 0;

    const angle = angleNow(ex, log);
    log.sets[idx] = {
      weight: weight,
      entered: entered,
      reps: repsNum,
      repsDisplay: reps,
      display: display,
      timestamp: Date.now(),
      ...(secs !== null ? { secs: secs } : {}),
      ...(far || {}),
      ...(isPaired(ex) ? { perHand: true } : {}),
      ...(angle ? { [angle]: true } : {})
    };

    // The record is worked out again from every logged set (v0.34), so fixing
    // a typo takes back the record it set. An edit that beats the old record
    // still gets the celebration.
    const mode = prModeOf(ex);
    const before = recIn(Store.getPRs()[ex.id], mode);
    rebuildRecords([ex.id]);
    const after = recIn(Store.getPRs()[ex.id], mode);
    if (before && after && recBetter(after, before)) showPRCelebration(ex, before);

    state.savedAt = performance.now();   // the button is Save set again under the same finger
    state.editingSetIndex = null;
    renderExercise(document.getElementById('main-content'));
    persistWorkoutState(); // without this, an edited set reverts if the tab is killed
  }

  // v0.61.3: a set logged by mistake, taken out during the workout. Tap the
  // set, then Delete set. The records are worked out again without it, and a
  // finished move that is now short of sets is open again.
  function deleteSet() {
    const ex = activeExercises()[state.currentExerciseIndex];
    const log = state.activeWorkoutLog && state.activeWorkoutLog.exercises[state.currentExerciseIndex];
    const idx = state.editingSetIndex;
    if (!ex || !log || idx === null || !log.sets[idx]) { cancelEdit(); return; }
    const what = isCardio(ex) ? 'this entry' : `set ${idx + 1}`;
    askFirst({
      title: `Delete ${what} (${showSet(log.sets[idx], ex)})?`, ok: 'Delete',
      yes: () => {
        log.sets.splice(idx, 1);
        // v0.70: swapped halfway, it stays closed; with no set left it was never done.
        if (log.cut && !log.sets.length) {
          const u = state.swapDone && state.swapDone.undo;
          if (u && u.half === log.key) state.swapDone = null;   // nothing left to go back to
          state.activeWorkoutLog.exercises.splice(state.currentExerciseIndex, 1);
          rebuildRecords([ex.id]);
          state.currentExerciseIndex = 0;
          backToOverview();
          return;
        }
        if (log.sets.length < slotCount(ex, log) && !log.cut) log.completed = false;
        if (!log.sets.length) { delete log.coachDown; delete log.fewerSets; }   // set 1 starts over
        state.editingSetIndex = null;
        state.currentSetIndex = log.sets.length;
        rebuildRecords([ex.id]);
        renderExercise(document.getElementById('main-content'));
        persistWorkoutState();
      }
    });
  }

  function cancelEdit() {
    state.editingSetIndex = null;
    renderExercise(document.getElementById('main-content'));
  }
  
  function finishExercise() {
    const log = state.activeWorkoutLog.exercises[state.currentExerciseIndex];
    log.completed = true;
    stopTimer();
    stopStopwatch();   // v0.62.2: a running time belongs to this move, never the next
    state.editingSetIndex = null;

    // Move to next incomplete exercise or back to overview
    const nextIndex = findNextExercise();
    if (nextIndex !== -1) {
      state.currentExerciseIndex = nextIndex;
      state.currentSetIndex = state.activeWorkoutLog.exercises[nextIndex].sets.length;
      renderExercise(document.getElementById('main-content'));
    } else {
      state.workoutPhase = 'overview';
      renderWorkoutView();
    }
    persistWorkoutState();
  }

  // ===== YOUR OWN MOVES (backlog 139) =====
  // A move FORGE doesn't have, added by name and logged like any other, with no
  // limit. What is saved and what FORGE fills in: js/own.js. The words that say
  // what FORGE can and can't do for one: COACH_TEXT.own.
  // They join MOVES and the library right after the program is built, so
  // everything that goes by move id finds them. A program change builds a new
  // library, which is why it goes through useProgram().
  // One that has been logged is never deleted, only hidden (off), and how it is
  // logged can't be changed, so 40 lb never turns into 40 seconds.
  const kmOn = () => state.distUnit === 'km';
  const farText = (m, long) => farWords(m, long, kmOn());
  const secsText = s => (s < 100 ? s + 's' : formatTime(s));
  const wBox = lb => fmtLoad(shownW(lb));
  function ownAll() {
    const raw = Store.getOwnMoves(), out = {};
    Object.keys(raw).forEach(id => { const o = ownTidy(raw[id], id); if (o) out[id] = o; });
    return out;
  }
  const byName = (a, b) => a.name.localeCompare(b.name);
  const ownShown = () => Object.values(ownAll()).filter(o => !o.off).sort(byName);
  const ownGone = () => Object.values(ownAll()).filter(o => o.off).sort(byName);
  // Keeps anything a newer FORGE saved on it.
  function ownPut(o) {
    const all = Store.getOwnMoves();
    all[o.id] = Object.assign({}, all[o.id], o);
    if (!o.off) delete all[o.id].off;
    return Store.set('ownMoves', all);
  }
  function ownRegister() {
    Object.keys(MOVES).filter(isOwn).forEach(id => { delete MOVES[id]; REST_COMPOUND.delete(id); });
    FORGE_DATA.library = (FORGE_DATA.library || []).filter(e => !isOwn(e.id)).concat(Object.values(ownAll()).map(o => {
      MOVES[o.id] = ownDef(o);
      if (o.big) REST_COMPOUND.add(o.id);
      return ownEntry(o, kmOn());
    }));
  }
  function ownChanged() { ownRegister(); applyBwModes(); }
  function useProgram(choice) { applyProgram(choice); ownRegister(); }
  // Sets of an own move whose move is gone: a backup from before it was in there,
  // or a phone that ran an older FORGE. The sets say enough to make it again.
  function ownHeal() {
    const have = ownAll(), lost = {}, live = Store.getActiveWorkout(), logs = Store.getLogs();
    const read = w => ((w && w.exercises) || []).forEach(e => { if (e && isOwn(e.id) && !have[e.id] && Array.isArray(e.sets)) (lost[e.id] = lost[e.id] || []).push(e); });
    Object.keys(logs).flatMap(d => [].concat(logs[d] || [])).filter(Boolean).sort((a, b) => (Date.parse(a.completedAt) || 0) - (Date.parse(b.completedAt) || 0)).forEach(read);
    read(live && live.activeWorkoutLog);
    const found = Object.keys(lost).map(id => ownFromLog(id, lost[id])).filter(Boolean);
    if (!found.length) return;
    const all = Store.getOwnMoves();
    found.forEach(o => { all[o.id] = o; });
    Store.write('ownMoves', all);
    ownRegister();
  }
  // The name a logged move goes by now: a new name reaches old workouts too.
  function nameNow(e) { const o = isOwn(e.id) ? exDef(e.id) : null; return o ? o.name : e.name; }

  // The own moves that come up in a workout every time (From now on). They sit
  // after the program's moves, until the lifter moves them.
  function dayMoves(workout) {
    const list = (workout && workout.exercises) || [];
    return !workout ? list : list.concat(Object.values(ownAll()).filter(o => !o.off && o.days.includes(workout.id)).map(o => exDef(o.id)).filter(Boolean));
  }
  function ownDay(id, dayId, on) {
    const o = ownAll()[id];
    if (!o) return;
    o.days = o.days.filter(d => d !== dayId).concat(on ? [dayId] : []);
    ownPut(o);
  }

  // ----- Every way to log. eg: one set, as it will read. use: moves people know -----
  const OWN_WAYS = [
    { k: 'weight', name: 'Weight and reps', eg: o => (o.load === 'dumbbells' ? '2\u00d7' + wBox(45) : wBox(135)) + ' \u00d7 8', use: 'Most lifts' },
    { k: 'reps', name: 'Reps only', eg: () => 'BW \u00d7 12', use: 'Push-ups, crunches' },
    { k: 'added', name: 'Added weight or assisted', eg: () => 'BW+' + wBox(25) + ' \u00d7 8', use: 'Dips, pull-ups' },
    { k: 'time', name: 'Time', eg: () => '45s', use: 'Planks, hangs' },
    { k: 'weighttime', name: 'Weight and time', eg: o => (o.load === 'dumbbells' ? '2\u00d7' : '') + wBox(70) + ' \u00b7 40s', use: 'Carries, loaded holds' },
    { k: 'dist', name: 'Distance', eg: o => ownFarEg(o.long), use: 'Crawls, laps' },
    { k: 'disttime', name: 'Distance and time', eg: o => ownFarEg(o.long) + ' \u00b7 ' + (o.long ? '8:30' : '9s'), use: 'Sprints, intervals' },
    { k: 'weightdist', name: 'Weight and distance', eg: o => (o.load === 'dumbbells' ? '2\u00d7' + wBox(70) : wBox(180)) + ' \u00b7 ' + ownFarEg(false), use: 'Sled, long carries' },
    { k: 'cardio', name: 'Cardio machine', eg: o => cardioDisplay(ownDef(o), { min: 20, dist: o.boxes.dist ? 1.5 : 0, incline: o.boxes.incline ? 6 : 0, speed: o.boxes.speed ? 4 : 0, level: o.boxes.level ? 8 : 0 }, true), use: 'One entry, not sets' }
  ];
  const ownFarEg = long => farText((long ? 1 : 40) * farUnit(long, kmOn()).m, long);
  const OWN_LOADS = [['barbell', 'Barbell', 'Suggested weights use the bar and your plates.'], ['dumbbells', 'Two dumbbells', 'Type one hand\u2019s weight. FORGE counts both.'], ['dumbbell', 'One dumbbell', 'Type its weight.'],
    ['kettlebell', 'Kettlebell', 'Type its weight. No plate calculator.'], ['machine', 'Machine or cable', 'Type what the stack says.'], ['other', 'Something else', 'Type whatever you lift, all of it.']];
  const OWN_EACH = [['', 'Both at once'], ['leg', 'Each leg'], ['side', 'Each side']];
  const OWN_BOXES = [['dist', 'Distance'], ['incline', 'Incline'], ['speed', 'Speed'], ['level', 'Level']];
  const catName = k => (CAT_LABELS.find(c => c[0] === k) || [])[1] || '';
  // What a cardio entry holds, for the lists.
  const cardioWhat = ex => (ex.boxes ? ['Time'].concat(OWN_BOXES.filter(b => ex.boxes[b[0]]).map(b => b[1].toLowerCase())).join(' \u00b7 ') : 'Time \u00b7 distance \u00b7 level');
  const ownGoal = o => { const ex = exDef(o.id); return o.way === 'cardio' ? cardioWhat(ex) : `${ex.sets} \u00d7 ${shortReps(ex)}`; };

  // ----- Sets with a distance -----
  // How one reads. tile: the set boxes are narrow, so the unit stays off (it
  // stands beside the number box above them).
  function farLabel(set, tile) {
    const load = typeof set.entered === 'number' ? `${set.perHand ? '2\u00d7' : ''}${wBox(set.entered)} \u00b7 ` : '';
    return load + (tile ? farNum(set.far, set.long, kmOn()) : farText(set.far, set.long)) + (set.secs ? ' \u00b7 ' + secsText(set.secs) : '');
  }
  // The text a set is stored with: pounds, yards and miles, like every other set.
  const farStored = s => (s.entered === null ? '' : `${s.perHand ? '2\u00d7' : ''}${lbText(s.entered)} \u00b7 `) + farWords(s.far, s.long, false) + (s.secs ? ` \u00b7 ${s.secs}s` : '');
  // Heavier first, then farther. With no weight: farther first, then faster.
  function farDelta(h, metric, a, b) {
    const since = ' since ' + histDate(a.on), long = !!b.top.x.long, out = (dir, l, s) => ({ dir: dir, long: l, short: s });
    const word = (d, what) => out(d > 0 ? 'up' : 'down', `${d > 0 ? '\u2191 +' : '\u2193 \u2212'}${what}`, `${d > 0 ? '\u2191' : '\u2193'} ${what}`);
    const add = (r, more) => out(r.dir, r.long + more + since, r.short);
    const level = out('flat', 'Level' + since, '\u2192 level');
    if (metric === 'volume') {
      const m = s => s.sets.reduce((t, x) => t + (x.far || 0), 0), d = m(b) - m(a);
      return Math.abs(d) < 0.5 ? level : add(word(d, farText(Math.abs(d), long)), ' in all');
    }
    if (h.ex && h.ex.far === 'weightdist') {
      const d = Math.round((b.top.score - a.top.score) * 10) / 10;
      if (d) return add(word(d, `${fmtLoad(Math.abs(d))} ${wUnit()}`), ' top set');
    }
    const d = b.top.x.far - a.top.x.far, s = (a.top.x.secs || 0) - (b.top.x.secs || 0);
    if (Math.abs(d) >= 0.5) return add(word(d, farText(Math.abs(d), long)), '');
    if (!s || !a.top.x.secs || !b.top.x.secs) return level;
    return out(s > 0 ? 'up' : 'down', `${s > 0 ? '\u2191' : '\u2193'} ${Math.abs(s)}s ${s > 0 ? 'faster' : 'slower'}${since}`, `${Math.abs(s)}s ${s > 0 ? 'less' : 'more'}`);
  }
  // A distance record: { mode: 'far', weight, entered, far, long, secs }.
  function farRecord(set, ex) {
    if (!(set.far > 0)) return null;
    const rec = { name: ex.name, mode: 'far', weight: Number(set.weight) || 0, entered: typeof set.entered === 'number' ? set.entered : null, far: set.far, long: !!set.long,
                  date: new Date(set.timestamp || Date.now()).toISOString(), prVersion: 3 };
    if (set.secs > 0) rec.secs = set.secs;
    if (set.perHand) rec.perHand = true;
    return rec;
  }
  function farBetter(a, b) {
    if (a.weight !== b.weight) return a.weight > b.weight;
    if (Math.abs(a.far - b.far) >= 0.5) return a.far > b.far;
    return a.secs > 0 && b.secs > 0 && a.secs < b.secs;
  }
  // Saves the set as the record if it is one. The first is saved quietly, as
  // everywhere; a beaten record is handed back.
  function checkFarPR(ex, set) {
    const rec = farRecord(set, ex), prs = Store.getPRs(), was = recIn(prs[ex.id], 'far');
    if (!rec || (was && !farBetter(rec, was))) return false;
    prs[ex.id] = rec;
    Store.savePRs(prs);
    return was || false;
  }
  function farGain(cur, was) {
    const d = shownW(cur.weight) - shownW(was.weight || 0), f = cur.far - (was.far || 0);
    return d > 0 ? `+${fmtLoad(d)} ${wUnit()}` : f >= 0.5 ? `+${farText(f, cur.long)}` : `${(was.secs || 0) - (cur.secs || 0)}s faster`;
  }
  // The cards over a distance move. Weight, distance and time each get a line,
  // so nothing is cut on a narrow phone and both views break in the same place.
  function farStats(ex) {
    const lines = text => text.split(' \u00b7 ').map((t, i) => `<span class="nowrap">${t}${!i && ex.far === 'weightdist' ? ' ' + wUnit() : ''}</span>`).join(' ');
    const all = exerciseHistory(ex.id).sessions, last = all[all.length - 1], best = getPR(ex.id, 'far');
    const card = (label, text, detail, cls) => `
        <div class="stat-card">
          <div class="stat-label">${label}</div>
          <div class="stat-value${cls}">${text ? lines(text) : '\u2014'}</div>
          <div class="stat-detail">${detail || 'No data'}</div>
        </div>`;
    return card('Last time', last && last.top.x.label, last && `${last.sets.length} set${last.sets.length === 1 ? '' : 's'}`, ' wraps') + card('Best set', best && best.display, best && best.detail, ' pr wraps');
  }
  // The number box for the distance: this set, the one before, last time, the goal.
  function farRow(ex, log, editing, draft) {
    const u = farUnit(ex.long, kmOn()), step = ex.long ? 0.25 : 5, by = ex.long ? '\u00bc' : 5, prev = editing || log.sets[log.sets.length - 1], all = exerciseHistory(ex.id).sessions, last = all[all.length - 1], goal = farGoal(ex.reps);
    const m = draft && draft.far > 0 ? draft.far : prev && prev.far > 0 ? prev.far : last ? last.top.x.far : goal ? goal.m : 0;
    const shown = m ? farNum(m, ex.long, kmOn()) : '';
    state.carried['far-input'] = { shown: shown, v: m };   // 40 yards kept as 40 yards on a phone set to meters
    return `
            <div class="reps-row">
              <button class="reps-adj" onclick="FORGE.adjFar(${-step})" aria-label="Minus ${step} ${u.name.toLowerCase()}">\u2212${by}</button>
              <label class="load-label" for="far-input">${u.name}</label>
              <input type="number" class="reps-input" id="far-input" value="${shown}" inputmode="decimal" enterkeyhint="done" placeholder="0" min="0" step="any" oninput="document.getElementById('far-need').hidden = true">
              <button class="reps-adj" onclick="FORGE.adjFar(${step})" aria-label="Plus ${step} ${u.name.toLowerCase()}">+${by}</button>
            </div>
            <div class="load-need reps-need" id="far-need" aria-live="polite" hidden>Enter the distance.</div>`;
  }
  function adjFar(by) {
    state.savedAt = null;
    const el = document.getElementById('far-input');
    if (!el) return;
    el.value = Math.max(0, cardioNum((parseFloat(el.value) || 0) + by));
    document.getElementById('far-need').hidden = true;
  }
  function farTyped(ex) {
    const exact = carriedValue('far-input'), el = document.getElementById('far-input');
    return exact !== null ? exact : (parseFloat(el && el.value) || 0) * farUnit(ex.long, kmOn()).m;
  }
  function farMissing() {
    const el = document.getElementById('far-input');
    if (!el || parseFloat(el.value) > 0) return false;
    document.getElementById('far-need').hidden = false;
    el.focus();
    return true;
  }

  // ----- Add exercise: the way in -----
  function ownRow(ex, inPlan) {
    const o = ownAll()[ex.id], taken = inPlan[ex.id];
    return `
        <div class="own-line">
          <button class="pick-row add-row${taken ? ' taken' : ''}" ${taken ? 'disabled' : `onclick="FORGE.ownPick('${ex.id}')"`}>
            <span class="pick-body"><span class="pick-name">${ex.name}</span><span class="pick-sub">${taken ? 'Already in today\u2019s list' : ownGoal(o)}</span></span>
            <i class="ti ti-${taken ? 'check' : 'plus'}"></i>
          </button>
          <button class="skip-btn own-edit" onclick="FORGE.ownEdit('${ex.id}')" aria-label="Edit ${ex.name}">Edit</button>
        </div>`;
  }
  const ownStart = (name, sub, from) => `
        <button class="pick-row own-start" id="own-start" onclick="FORGE.ownNew('${from || 'add'}')">
          <span class="wo-num"><i class="ti ti-plus"></i></span>
          <span class="pick-body"><span class="pick-name">${name}</span><span class="own-sub">${sub}</span></span>
          <i class="ti ti-chevron-right"></i>
        </button>`;
  const ownGoneRows = list => (!list.length ? '' : `
      <div class="add-group" id="own-gone"><div class="sheet-section-label">Removed by you</div>${list.map(o => `
        <button class="pick-row" onclick="FORGE.ownBack('${o.id}')"><span class="pick-body"><span class="pick-name">${o.name}</span><span class="own-sub">Its sets are still in your history</span></span><span class="own-go">Bring back</span></button>`).join('')}</div>`);
  const forgeMoves = () => allAddMoves().filter(e => !isOwn(e.id)).map(e => ({ id: e.id, name: e.name, fullName: e.fullName }));
  // What goes round the list in Add exercise: a way in at the top, or after a
  // search, and what to do when nothing matches. "DB hammer curl" finds nothing
  // by letters, so the words are looked at too.
  function ownAround(html, any) {
    const q = ownClean(addFilter.q), inPlan = {};
    activeExercises().forEach(e => { inPlan[e.id] = true; });
    if (!q && (addFilter.cat || addFilter.day)) return (any ? html : '<div class="sheet-note">Nothing matches.</div>') + ownStart('Add your own move', 'Not on this list? Add it.');
    if (!q) return ownStart('Add your own move', 'Anything FORGE doesn\u2019t have. No limit.') + html + ownGoneRows(ownGone());
    const gone = ownGoneRows(ownGone().filter(o => o.name.toLowerCase().includes(q.toLowerCase()) || ownMatches(q, [o]).length));
    if (any) return html + gone + ownStart(`Add \u201c${noteEsc(q)}\u201d as your own`, 'If none of these is it.');
    const near = ownMatches(q, forgeMoves().concat(ownShown()));
    return `<div class="own-none" id="own-none">${near.length ? 'Nothing by that name' : 'FORGE doesn\u2019t have that one'}.</div>${gone}` +
      (near.length ? `<div class="add-group"><div class="sheet-section-label">Is it one of these?</div>${near.map(m => addRowHtml(exDef(m.id), inPlan)).join('')}</div>` : '') +
      ownStart(`Add \u201c${noteEsc(q)}\u201d as your own`, 'You name it, FORGE sets up the logging.');
  }
  // One of yours, tapped in Add exercise: just today, or every time.
  function ownPick(id) {
    const o = ownAll()[id], T = COACH_TEXT.own, day = activeDay(), b = o.way === 'cardio' ? null : ownBest(id);
    document.getElementById('info-panel-content').innerHTML = `
      <button class="rc-back" onclick="FORGE.openAddSheet()"><i class="ti ti-chevron-left"></i> Add exercise</button>
      <div class="info-panel-title">${o.name}</div>
      <div class="order-how">${ownGoal(o)}${b ? `. Your best set: <span class="nowrap">${histTopLabel(exerciseHistory(id).kind, b)}</span>` : ''}</div>
      ${ownAddButtons(day, `FORGE.ownAdd('${id}', false)`, `FORGE.ownAdd('${id}', true)`)}`;
    showPanel('info-panel', day);
    document.getElementById('info-panel').scrollTop = 0;
  }
  const ownAddButtons = (day, today, keep) => `
      <button class="release-btn own-main" id="own-today" onclick="${today}">Just today <i class="ti ti-check"></i></button>
      <button class="action-btn own-second" id="own-keep" onclick="${keep}">From now on</button>
      <div class="sheet-note">${COACH_TEXT.own.keep(day.name)}</div>`;
  function ownAdd(id, keep) {
    const log = state.activeWorkoutLog;
    if (!log || activeExercises().some(e => e.id === id)) return;
    if (keep) ownDay(id, log.dayId, true);
    addExercise(id);
    const e = log.exercises.find(x => x.id === id);
    if (keep && e) { delete e.added; persistWorkoutState(); renderWorkoutView(); }   // it's part of this workout now
    const rows = document.querySelectorAll('.workout-overview-list .wo-item'), row = rows[rows.length - 1];
    if (row && row.scrollIntoView) row.scrollIntoView({ block: 'center' });
    say(`${exDef(id).name}. ${keep ? COACH_TEXT.swap.inKept : COACH_TEXT.swap.inToday}`);
  }

  // ----- The form: a name, and FORGE fills in the rest -----
  // state.own = the move on the form. from: 'add' | 'swap' | 'edit'. touched: the
  // parts the lifter set, so typing on doesn't change them back.
  const ownTone = () => (state.own && state.own.from === 'swap' ? sw.day : state.workoutActive ? activeDay() : null);
  function ownNew(from) {
    const box = document.getElementById('add-search'), name = ownClean(box ? box.value : '');
    state.own = { id: null, from: from, name: name, touched: {}, open: '', swapCat: from === 'swap' ? catsOf(sw.base)[0] : '', video: '', days: [] };
    ownFill();
    ownForm();
    if (!name) document.getElementById('own-name').focus({ preventScroll: true });
  }
  // Fills in every part nobody has touched.
  function ownFill() {
    const o = state.own, g = ownGuess(o.name), put = (k, v) => { if (!o.touched[k]) o[k] = v; };
    put('way', g.way === 'cardio' && o.from === 'swap' ? 'weight' : g.way);
    put('cat', OWN_CATS.includes(g.cat) ? g.cat : OWN_CATS.includes(o.swapCat) ? o.swapCat : '');
    put('load', g.load); put('each', g.each); put('long', false);
    put('boxes', { dist: true, incline: false, speed: false, level: true });
    o.big = g.big && o.way !== 'time' && o.way !== 'cardio';
    if (!o.touched.aim) { Object.assign(o, ownAimFor(o.way, g.small, o.long)); if (kmOn() && ownHasFar(o.way)) o.far = o.long ? 1000 : 40; }
  }
  function ownLogged(id) {
    const live = ((state.activeWorkoutLog && state.activeWorkoutLog.exercises) || []).filter(e => e.id === id && e.sets.length).length;
    return live + moveSessions(id).length;
  }
  function ownEdit(id, open) {
    const o = ownAll()[id];
    if (!o) return;
    captureDraft();   // a weight typed but not saved is there again after this
    if (window.ForgeFigures) window.ForgeFigures.stopAll();
    state.own = Object.assign({}, o, { from: 'edit', open: open || '', touched: { way: 1, cat: 1, load: 1, each: 1, aim: 1, long: 1, boxes: 1 }, logged: ownLogged(id) });
    ownForm();
  }
  function ownForm() {
    const o = state.own, edit = o.from === 'edit', day = ownTone(), panel = document.getElementById('info-panel');
    document.getElementById('info-panel-content').innerHTML = `
      ${edit ? '' : `<button class="rc-back" onclick="FORGE.${o.from === 'swap' ? 'swapBack' : 'openAddSheet'}()"><i class="ti ti-chevron-left"></i> ${o.from === 'swap' ? 'Other moves' : 'Add exercise'}</button>`}
      <div class="info-panel-title">${edit ? 'Edit your move' : 'Your own move'}</div>
      <label class="load-label" for="own-name">Name</label>
      <input type="text" class="add-search own-name" id="own-name" maxlength="${OWN_MAX}" autocomplete="off" autocapitalize="words" enterkeyhint="done" placeholder="Name it" oninput="FORGE.ownTyped(this.value)">
      <div class="load-need" id="own-need" role="alert" hidden></div>
      <div id="own-dup" aria-live="polite"></div>
      <div class="sheet-section-label own-lead">${edit ? 'How it works' : 'FORGE filled in the rest'}</div>
      <div id="own-rows"></div>
      ${edit ? `<button class="release-btn own-main" id="own-save" onclick="FORGE.ownSave()">Save changes <i class="ti ti-check"></i></button>
      <button class="action-btn danger own-second" id="own-remove" onclick="FORGE.ownRemove()"><i class="ti ti-trash"></i> Remove this move</button>`
        : o.from === 'swap' ? '<button class="release-btn own-main" id="own-save" onclick="FORGE.ownSave()">Next <i class="ti ti-arrow-right"></i></button>'
        : ownAddButtons(day, 'FORGE.ownSave(false)', 'FORGE.ownSave(true)')}`;
    const box = document.getElementById('own-name');
    box.value = o.name;
    box.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); box.blur(); } });
    ownPaint();
    showPanel('info-panel', day);
    panel.scrollTop = 0;
  }
  function ownTyped(v) {
    state.own.name = ownClean(v);
    document.getElementById('own-need').hidden = true;
    if (!state.own.id) ownFill();
    ownPaint();
  }
  function ownFocus(k) {
    const el = document.getElementById('own-' + k);
    if (!el) return;
    if (el.scrollIntoView) el.scrollIntoView({ block: 'nearest' });
    const b = el.querySelector('button:not([disabled])');
    if (b) b.focus({ preventScroll: true });
  }
  function ownOpen(k) { state.own.open = state.own.open === k ? '' : k; ownPaint(); ownFocus(k); }
  function ownSet(k, v) {
    const o = state.own;
    o.touched[k] = 1;
    if (k === 'boxes') o.boxes = Object.assign({}, o.boxes, { [v]: !o.boxes[v] });
    else if (k === 'days') o.days = o.days.includes(v) ? o.days.filter(d => d !== v) : o.days.concat(v);
    else o[k] = v;
    if (k === 'long') { delete o.touched.aim; ownFill(); }
    if (k === 'way') { if (!ownHasLoad(v)) delete o.touched.load; delete o.touched.aim; o.long = false; ownFill(); }
    if (k !== 'boxes' && k !== 'long' && k !== 'days') o.open = '';
    ownPaint();
    if (k === 'boxes' || k === 'long' || k === 'days') return;
    ownFocus(k);
  }
  function ownStep(k, by) {
    const o = state.own, km = kmOn();
    o.touched.aim = 1;
    if (k === 'far') { const step = o.long ? 0.25 : 5; o.far = Math.max(step, cardioNum(farNum(o.far, o.long, km) + by * step)) * farUnit(o.long, km).m; }
    else {
      const step = k !== 'sets' && (o.way === 'time' || o.way === 'weighttime') ? 5 : 1;
      o[k] = Math.max(1, Math.min(k === 'sets' ? 10 : 999, o[k] + by * step));
      if (k === 'lo' && o.lo > o.hi) o.hi = o.lo;
      if (k === 'hi' && o.hi < o.lo) o.lo = o.hi;
    }
    ownPaint();
  }
  function ownPaint() {
    const o = state.own, edit = !!o.id, swap = o.from === 'swap', way = OWN_WAYS.find(w => w.k === o.way), lock = edit && o.logged > 0, km = kmOn();
    const had = document.activeElement && document.activeElement.closest('#own-rows') ? document.activeElement.getAttribute('onclick') : null;
    // The same words as a move there is already?
    const mine = Object.values(ownAll()).filter(x => x.id !== o.id), my = ownMatches(o.name, mine).find(m => m.same);
    const theirs = edit ? [] : ownMatches(o.name, swap ? forgeMoves().filter(m => !isCardio(exDef(m.id))) : forgeMoves());
    const hit = my ? null : theirs[0], def = hit && exDef(hit.id), gone = my && ownAll()[my.id].off, inPlan = hit && (swap ? sw.on.concat(sw.cur.id) : activeExercises().map(e => e.id)).includes(hit.id);
    o.clash = my ? my.id : '';
    document.getElementById('own-dup').innerHTML = my ? `
      <div class="tip-note own-dup"><b>${gone ? 'You removed this one.' : 'You already have this one.'}</b> ${edit ? 'Pick another name.' : gone ? 'Bring it back and its history comes with it.' : 'Use it, or change the name.'}
        ${edit ? '' : `<button class="action-btn" onclick="FORGE.${gone ? 'ownBack' : 'ownUse'}('${my.id}')">${gone ? 'Bring back' : 'Use'} ${my.name}</button>`}</div>`
      : hit ? `
      <div class="tip-note own-dup"><b>${hit.same ? 'FORGE has this one.' : 'FORGE has one like it.'}</b> ${isCardio(def) ? 'It\u2019s ready to log.' : 'It comes with a moving figure and form steps.'}
        <button class="action-btn" ${inPlan ? 'disabled' : `onclick="FORGE.ownUse('${hit.id}')"`}>${inPlan ? def.name + ' is on today\u2019s list' : 'Use ' + def.name}</button></div>` : '';
    const row = (k, label, value, eg, body, locked) => `
      <div class="own-part" id="own-${k}">
        <button class="pick-row own-row" ${locked ? 'disabled' : `aria-expanded="${o.open === k}" onclick="FORGE.ownOpen('${k}')"`}>
          <span class="pick-body"><span class="pick-sub">${label}</span><span class="pick-name">${value}</span></span>
          ${eg ? `<span class="own-eg">${eg}</span>` : ''}${locked ? '' : `<i class="ti ti-chevron-${o.open === k ? 'down' : 'right'}"></i>`}
        </button>
        ${!locked && o.open === k ? `<div class="own-body">${body()}</div>` : ''}
      </div>`;
    const chips = (k, list, on) => `<div class="own-grid">${list.map(([v, t]) => `<button class="action-btn vib-toggle${on(v) ? ' on' : ''}" aria-pressed="${!!on(v)}" onclick="FORGE.ownSet('${k}',${typeof v === 'string' ? `'${v}'` : v})">${t}</button>`).join('')}</div>`;
    const steps = (k, label, val) => `<div class="own-step"><span class="settings-k">${label}</span><button class="reps-adj" onclick="FORGE.ownStep('${k}',-1)" aria-label="${label}, less">\u2212</button><b aria-live="polite">${val}</b><button class="reps-adj" onclick="FORGE.ownStep('${k}',1)" aria-label="${label}, more">+</button></div>`;
    const help = t => `<div class="own-help">${t}</div>`;
    const load = OWN_LOADS.find(l => l[0] === o.load), secs = o.way === 'time' || o.way === 'weighttime', reps = ownAim(o, km);
    const days = FORGE_DATA.cycleDays.map(d => d.id).concat(o.days).filter((d, i, a) => dayById(d) && a.indexOf(d) === i).map(d => [d, dayById(d).name]);
    document.getElementById('own-rows').innerHTML =
      row('way', 'What you log', way.name, way.eg(o), () => OWN_WAYS.filter(w => !(swap && w.k === 'cardio')).map(w => `
        <button class="pick-row own-way${w.k === o.way ? ' selected' : ''}" aria-pressed="${w.k === o.way}" onclick="FORGE.ownSet('way','${w.k}')"><span class="pick-body"><span class="pick-name">${w.name}</span><span class="own-sub">${w.use}</span></span><span class="own-eg">${w.eg(Object.assign({}, o, { long: false }))}</span></button>`).join(''), lock) +
      (lock ? `<div class="own-lock">${COACH_TEXT.own.locked}${state.activeWorkoutLog ? ' <button class="own-copy" onclick="FORGE.ownCopy()">Log it another way as a new move</button>' : ''}</div>` : '') +
      // Two dumbbells count double, so sets logged as one can't become the other.
      (ownHasLoad(o.way) ? row('load', 'What you lift', load[1], '', () => chips('load', OWN_LOADS.filter(l => !lock || l[0] !== 'dumbbells'), v => v === o.load) + help(load[2]), lock && o.load === 'dumbbells') : '') +
      (o.way === 'cardio' ? row('boxes', 'What the machine shows', cardioWhat(ownDef(o)).replace(/ \u00b7 /g, ', '), '', () => chips('boxes', OWN_BOXES, v => o.boxes[v]) + help('Time is always there. Pick as many as you want.'))
        : row('cat', 'Main muscle', catName(o.cat) || 'Not set', '', () => chips('cat', OWN_CATS.map(k => [k, catName(k)]), v => v === o.cat)) +
          row('each', 'Sides', OWN_EACH.find(e => e[0] === o.each)[1], '', () => chips('each', OWN_EACH, v => v === o.each) + help('One set is both sides, then you rest.')) +
          row('aim', 'Goal', `${o.sets} \u00d7 ${reps}`, '', () => steps('sets', 'Sets', o.sets) + (ownHasFar(o.way)
            ? steps('far', farUnit(o.long, km).name, farNum(o.far, o.long, km)) + (o.way === 'weightdist' || lock ? '' : chips('long', [false, true].map(l => [l, farUnit(l, km).name]), v => v === o.long))
            : steps('lo', secs ? 'Seconds, from' : 'Reps, from', o.lo) + steps('hi', secs ? 'Seconds, up to' : 'Reps, up to', o.hi)))) +
      (edit ? row('days', 'Comes up in', o.days.filter(dayById).map(d => dayById(d).name).filter((n, i, a) => a.indexOf(n) === i).join(', ') || 'Only when you add it', '', () => chips('days', days, v => o.days.includes(v)) + help('Every time you do that workout. It\u2019s last on the list until you change the order.')) +
        row('video', 'Video link', o.video ? noteEsc(o.video.replace(/^https?:\/\/(www\.)?/, '')) : 'None', '', () => `<input type="url" class="add-search" id="own-video-in" aria-label="Video link" placeholder="Paste a link" value="${noteEsc(o.video)}" oninput="FORGE.ownVideo(this.value)">` + help('Tips opens it.')) : '');
    if (had) { const b = [...document.querySelectorAll('#own-rows button')].find(x => x.getAttribute('onclick') === had); if (b) b.focus({ preventScroll: true }); }
  }
  function ownVideo(v) { state.own.video = ownLink(v); }
  function ownNeed(text) {
    const n = document.getElementById('own-need');
    n.textContent = text;
    n.hidden = false;
    document.getElementById('own-name').focus();
  }
  // keep: From now on, on a new move from Add exercise.
  function ownSave(keep) {
    const s = state.own, name = ownClean(document.getElementById('own-name').value);
    if (!name) { ownNeed('Give it a name first.'); return; }
    if (s.clash) { ownNeed('You already have a move with this name.'); return; }
    const id = s.id || 'own-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    const o = ownTidy(Object.assign({}, s, { name: name, off: false }), id);
    if (!ownPut(o)) { ownNeed('Not saved. This phone\u2019s storage is full. Free up some space, then try again.'); return; }
    ownChanged();
    if (s.from === 'edit') {
      const ex = exDef(id);
      ((state.activeWorkoutLog && state.activeWorkoutLog.exercises) || []).forEach(e => { if (e.id === id) { e.name = name; if (!e.sets.length && !e.swap) e.target = ex.reps; } });
      if (state.workoutActive) persistWorkoutState();
      ownDone();
      say(`${name} saved`);
    } else if (s.from === 'swap') pickSwap(id);
    else ownAdd(id, keep);
  }
  // Back to the screen under the sheet, drawn again.
  function ownDone() {
    dismissPanel();
    if (state.workoutActive && document.querySelector('.ov-head, .exercise-header')) { renderWorkoutView(); return; }
    const main = document.getElementById('main-content'), top = main.scrollTop;
    if (state.currentTab === 'settings') redrawSettingsInPlace(); else renderTab(state.currentTab);
    main.scrollTop = top;
  }
  // A move that is there already, in place of the one on the form.
  function ownUse(id) {
    if (state.own.from === 'swap') { pickSwap(id); return; }
    if (activeExercises().some(e => e.id === id)) { tell('It\u2019s on today\u2019s list already'); return; }
    if (isOwn(id)) ownPick(id); else addExercise(id);
  }
  function ownBack(id) {
    const o = ownAll()[id];
    delete o.off;
    ownPut(o);
    ownChanged();
    if (!document.getElementById('info-panel').classList.contains('open')) { ownDone(); say(`${o.name} is back`); return; }   // from Settings
    if (state.own && state.own.from === 'swap' && document.getElementById('own-name')) { pickSwap(id); return; }
    if (activeExercises().some(e => e.id === id)) openAddSheet(); else ownPick(id);
  }
  function ownCopy() {
    const o = state.own;
    state.own = Object.assign({}, o, { id: null, from: 'add', logged: 0, open: 'way', days: [], name: ownClean(o.name.slice(0, OWN_MAX - 2) + ' 2') });
    ownForm();
  }

  // ----- Remove -----
  // Off every list and every workout to come. What was logged stays where it is,
  // so the move is only hidden; one with no sets anywhere is really deleted.
  function ownRemove() {
    const id = state.own.id, T = COACH_TEXT.own, o = ownAll()[id];
    askFirst({
      title: T.removeTitle(o.name), ok: 'Remove', body: ownLogged(id) ? T.removeBody : T.removeNew,
      yes: () => {
        const live = (state.activeWorkoutLog && state.activeWorkoutLog.exercises) || [], cur = live[state.currentExerciseIndex];
        // A move it stood in for is back, today and from now on.
        const all = Store.getSwaps();
        Object.keys(all).forEach(d => Object.keys(all[d]).forEach(k => { if (all[d][k].id === id) delete all[d][k]; }));
        saveSwaps(all);
        Object.keys((Store.get('todaySwaps') || {}).days || {}).forEach(d => { const m = todaySwaps(d); Object.keys(m).forEach(k => { if (m[k].id === id) delete m[k]; }); saveToday(d, m); });
        for (let i = live.length - 1; i >= 0; i--) {
          const e = live[i], was = e.id === id && !e.sets.length && e.swap && exDef(e.swap.from);
          if (e.id !== id || e.sets.length) continue;
          if (was && !live.some(x => x.id === was.id)) live[i] = { key: e.key, id: was.id, name: was.name, target: swapBase(baseSlots(FORGE_DATA.workouts[activeDay().id]), e).reps, sets: [], completed: false, ...(e.added ? { added: true } : {}) };
          else if (live.length > 1) live.splice(i, 1);
        }
        if (ownLogged(id) || live.some(e => e.id === id)) ownPut(Object.assign(o, { off: true, days: [] }));
        else {
          const saved = Store.getOwnMoves(), notes = Store.getNotes();
          delete saved[id];
          Store.set('ownMoves', saved);
          if (notes[id]) { delete notes[id]; Store.set('notes', notes); }
        }
        ownChanged();
        if (live.length) {
          state.swapDone = null;
          state.currentExerciseIndex = live.indexOf(cur);
          if (state.currentExerciseIndex < 0) { state.currentExerciseIndex = 0; state.workoutPhase = 'overview'; }
          state.currentSetIndex = live[state.currentExerciseIndex].sets.length;
          state.editingSetIndex = null;
          persistWorkoutState();
        }
        ownDone();
        say(`${o.name} removed`);
      }
    });
  }

  // ----- Its page, where FORGE's own moves have Tips -----
  function ownBest(id) { return exerciseHistory(id).sessions.reduce((b, s) => (!b || histBetter(s.top, b.top) ? s : b), null); }
  // how: from the swap sheet, before it goes in, so there is nothing to change yet.
  function ownPage(id, how) {
    const o = ownAll()[id], T = COACH_TEXT.own;
    if (!o) return `<div class="info-panel-tip" id="tip-none">${T.none}</div>`;
    const b = o.way === 'cardio' ? null : ownBest(id), top = b ? histTopLabel(exerciseHistory(id).kind, b) : '', note = noteOf(id), here = !how && state.workoutActive;
    const way = OWN_WAYS.find(w => w.k === o.way), load = ownHasLoad(o.way) && o.load !== 'other' ? OWN_LOADS.find(l => l[0] === o.load)[1] : '';
    return `
      <div class="own-plate">
        <i class="c1"></i><i class="c2"></i><i class="c3"></i><i class="c4"></i>
        <span class="own-cap">${[catName(o.cat), load].filter(Boolean).join(' \u00b7 ') || 'Your move'}</span>
        <span class="own-big${top.length > 11 ? ' long' : ''}">${top || (o.way === 'cardio' ? 'Cardio' : 'No sets yet')}</span>
        <span class="own-cap">${top ? 'Your best set \u00b7 ' + histDate(b.on) : way.name}</span>
      </div>
      <div class="tip-note" id="own-can"><b>${T.yours}</b> ${T.missing} ${o.way === 'cardio' ? T.cardio : ['weight', 'reps', 'added'].includes(o.way) ? T.coached : T.tracked}</div>
      ${note && !here ? `<div class="tip-note"><b>Your note:</b> ${noteEsc(note)}</div>` : ''}
      ${here ? `<button class="action-btn own-second" onclick="FORGE.openNote()"><i class="ti ti-pin"></i> ${note ? 'Change your note' : 'Add a note on form or setup'}</button>` : ''}
      ${o.video ? `<button class="info-panel-video-btn own-second" onclick="FORGE.ownWatch('${id}')"><i class="ti ti-player-play"></i> Watch your video</button>` : here ? `<button class="action-btn own-second" onclick="FORGE.ownEdit('${id}','video')"><i class="ti ti-player-play"></i> Add a video link</button>` : ''}
      ${here ? `<button class="action-btn own-second" id="own-edit" onclick="FORGE.ownEdit('${id}')">Edit or remove</button>` : ''}`;
  }
  function ownWatch(id) { const o = ownAll()[id]; if (o && o.video) window.open(o.video, '_blank', 'noopener'); }

  // ----- Settings, Plan -----
  function ownList() {
    const list = ownShown(), gone = ownGone();
    const row = (o, help, button) => `
      <div class="swap-set"><div><div class="sheet-row-name">${o.name}</div><div class="settings-help">${help}</div></div>${button}</div>`;
    return `<span class="settings-k" id="your-moves">Your own moves</span>
      ${list.map(o => row(o, `${ownGoal(o)}${o.days.some(dayById) ? '<br>Every ' + listWords(o.days.filter(dayById).map(d => dayById(d).name).filter((n, i, a) => a.indexOf(n) === i)) : ''}`, `<button class="skip-btn" onclick="FORGE.ownEdit('${o.id}')" aria-label="Edit ${o.name}">Edit</button>`)).join('')}
      ${gone.map(o => row(o, 'Removed. Its sets are still in your history', `<button class="skip-btn" onclick="FORGE.ownBack('${o.id}')" aria-label="Bring back ${o.name}">Bring back</button>`)).join('')}
      ${list.length || gone.length ? '' : `<div class="settings-help">${COACH_TEXT.own.noMoves}</div>`}`;
  }

  // ===== SWAP A MOVE (v0.70, backlog 53 and 14) =====
  // From the workout screen, from a row on Home, or after a move was skipped
  // again: up to four moves that train the same thing (js/swaps.js), then Just
  // today or From now on (Jonny, Dec 28: "Give them the choice when they make the
  // swap"). The slot keeps its key and its sets, so the order, the size and
  // everything logged stay as they were. Where a swap is kept:
  //   a workout    on the log's own entry, swap: { slot, from, sets }. slot = the
  //                slot's key, from = the program's move there, sets = how many are
  //                left when it came in halfway. The half that was done stays on
  //                the old move, closed, with cut: true.
  //   from now on  forge_swaps (Store.getSwaps), id null = taken off the plan
  //   just today,  forge_todaySwaps { date, days: { day id: { slot key: { id, from } } } },
  //   from Home    until that workout is finished or the day is over
  // If an update puts another move in a slot, `from` no longer fits and the swap ends.
  const baseSlots = workout => { const l = dayMoves(workout), k = slotKeys(l); return l.map((ex, i) => ({ key: k[i], ex: ex })); };
  const slotKeyOf = e => e.swap ? e.swap.slot : e.key;
  function swapBase(slots, e) {
    const s = !e.added && slots.find(p => p.key === e.swap.slot && p.ex.id === e.swap.from);
    return s ? s.ex : exDef(e.swap.from) || exDef(e.id);
  }

  // The new move in the old one's place: its own name, figure and logging, the
  // plan's sets and effort, and the plan's reps where they make sense on it:
  // not from or to a hold or a plain body weight move, and never a heavy 5 on
  // something that isn't a barbell, a dip or a pull-up.
  // sets: how many are left to do, when it comes in halfway.
  function swapEx(base, id, sets) {
    if (id === base.id) return sets ? Object.assign({}, base, { sets: sets }) : base;
    const own = exDef(id);
    if (!own) return null;
    const b = repRange(base.reps), o = repRange(own.reps);
    const other = x => x.trackMode === 'time' || !!x.timed || x.weightMode === 'bw';
    const heavy = b && b.hi <= 6 && !(own.equip || []).includes('barbell') && own.weightMode !== 'bw-plus';
    const mine = !b || !o || other(base) || other(own) || heavy;
    const reps = !mine ? smallLiftReps(id, bareReps(base)) : o && o.hi <= 6 && !(b && b.hi <= 6) ? '8-12' : own.reps;
    const rest = (mine ? own.rest : base.rest) || 60;
    const ex = Object.assign({}, own, { sets: sets || base.sets, reps: reps, rest: rest, restLabel: rest + ' sec', rpe: base.rpe !== '-' ? base.rpe : own.rpe,
      tier: base.tier, role: base.role, isPrimer: !!base.isPrimer, isFinisher: !!base.isFinisher, swapFor: base.id });
    delete ex.finisherProgression;   // those words are about the other move
    return ex;
  }

  function todaySwaps(dayId) {
    const t = Store.get('todaySwaps');
    const m = t && t.date === todayLocal() && t.days ? t.days[dayId] : null;
    return m && typeof m === 'object' ? m : {};
  }
  function saveToday(dayId, map) {
    const t = Store.get('todaySwaps'), days = t && t.date === todayLocal() && t.days && typeof t.days === 'object' ? t.days : {};
    if (Object.keys(map).length) days[dayId] = map; else delete days[dayId];
    if (Object.keys(days).length) Store.set('todaySwaps', { date: todayLocal(), days: days });
    else if (t) Store.remove('todaySwaps');
  }
  const keptSwap = (dayId, key, base) => { const k = (Store.getSwaps()[dayId] || {})[key]; return k && k.from === base.id && (k.id === null || exDef(k.id)) ? k : null; };
  // A slot as the lifter has it now: base itself, the move that stands in for
  // it, or null when it was taken off.
  function slotNow(dayId, key, base) {
    const t = todaySwaps(dayId)[key];
    if (t && t.from === base.id && exDef(t.id)) return swapEx(base, t.id);
    const k = keptSwap(dayId, key, base);
    return !k ? base : k.id === null ? null : swapEx(base, k.id);
  }

  // The workouts From now on covers: every one in the plan with this move in its
  // place, today's first. Today's counts even when it isn't in the plan.
  function daysWith(baseId) {
    const now = swapDay().id, ids = FORGE_DATA.cycleDays.map(d => d.id);
    return [now].concat(ids.filter(d => d !== now)).map(d => ({ id: d, name: dayById(d).name, slots: baseSlots(FORGE_DATA.workouts[d]).filter(s => s.ex.id === baseId) })).filter(d => d.slots.length);
  }
  // Does a workout have this move somewhere else, at any size? Then it stays as
  // it is. A Just today doesn't count: tomorrow the plan's move is back.
  function hasMove(dayId, id, baseId) {
    return baseSlots(FORGE_DATA.workouts[dayId]).some(s => { const k = keptSwap(dayId, s.key, s.ex); return s.ex.id !== baseId && (k ? k.id : s.ex.id) === id; });
  }
  // Keeps a swap, or ends one (id = baseId). Hands back what was there, for Undo.
  function keepSwap(baseId, id) {
    // One of the lifter's own comes off by not coming up any more. Edit puts it back.
    if (id === null && isOwn(baseId)) { daysWith(baseId).forEach(d => ownDay(baseId, d.id, false)); return []; }
    const all = Store.getSwaps(), was = [], now = swapDay().id, today = todaySwaps(now);
    daysWith(baseId).filter(d => !id || id === baseId || !hasMove(d.id, id, baseId)).forEach(d => d.slots.forEach(s => {
      const day = all[d.id] = Object.assign({}, all[d.id]);
      was.push({ day: d.id, key: s.key, had: day[s.key] || null });
      if (id === baseId) delete day[s.key]; else day[s.key] = { id: id, from: baseId };
      if (d.id === now) delete today[s.key];   // this comes after a Just today from Home
      if (id === baseId) freeMove(all, d.id, baseId);
    }));
    saveSwaps(all);
    saveToday(now, today);
    return was;
  }
  // A move that is back in its own place ends a swap that had put it in another
  // one that day: it can't be in a workout twice.
  function freeMove(all, dayId, id) {
    baseSlots(FORGE_DATA.workouts[dayId]).forEach(s => { const k = (all[dayId] || {})[s.key]; if (k && k.id === id) delete all[dayId][s.key]; });
  }
  function saveSwaps(all) {
    Object.keys(all).forEach(d => { if (!Object.keys(all[d]).length) delete all[d]; });
    return Store.set('swaps', all);
  }

  const listWords = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
  const swapDay = () => state.workoutActive ? activeDay() : selectedDay();
  // The swap that is open: { live, i, entry, key, base, cur, day, on }. base is
  // the program's move in the slot, cur the one in it now, on the ids today's
  // workout already has.
  let sw = null;
  function setSwap(key) {
    const live = liveWorkout(), day = swapDay(), workout = FORGE_DATA.workouts[day.id];
    if (!live) {
      const rows = planFor(workout, state.workoutSize), row = rows.find(x => x.key === key);
      sw = row ? { live: false, i: -1, entry: null, key: key, base: row.base, cur: row.ex, day: day, on: rows.filter(x => x !== row).map(x => x.ex.id) } : null;
      return;
    }
    const list = state.activeWorkoutLog.exercises, now = activeExercises();
    let i = state.currentExerciseIndex;
    // On a move that was already swapped halfway: the one that took over, if it hasn't started.
    if (list[i].cut) { const j = list.findIndex(x => x.swap && !x.cut && !x.completed && !x.sets.length && slotKeyOf(x) === slotKeyOf(list[i])); if (j >= 0) i = j; }
    const e = list[i], slot = slotKeyOf(e), cur = now[i];
    const mine = x => x.cut && slotKeyOf(x) === slot;   // a half done here can be gone back to
    sw = { live: true, i: i, entry: e, key: slot, cur: cur, day: day,
           base: !e.swap ? cur : swapBase(baseSlots(workout), e),
           on: list.filter((x, j) => j !== i && !(mine(x) && x.id !== cur.id)).map(x => x.id) };
  }
  // How many sets of the slot are left for the move that comes in, or null for all of them.
  function setsLeft() {
    const e = sw.entry;
    if (!e) return null;
    if (!e.sets.length) return (e.swap && e.swap.sets) || null;
    const done = state.activeWorkoutLog.exercises.filter(x => slotKeyOf(x) === sw.key).reduce((n, x) => n + x.sets.length, 0);
    return Math.max(1, e.cut ? sw.base.sets - done : slotCount(sw.cur, e) - e.sets.length);
  }

  function openSwap(key) {
    setSwap(key);
    if (sw && !sw.live && isCardio(sw.cur)) ownEdit(sw.cur.id);   // an own cardio move: nothing stands in for it
    else if (sw) renderSwap();
  }
  function rowKey(e) {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    openSwap(e.currentTarget.dataset.key);
  }
  // What a sheet of these shows. The pictures are one file per look, from the
  // figures' own cache (js/figplay.js); without it the box stays plain.
  function swapSheet(html) {
    const panel = document.getElementById('info-panel'), Figs = window.ForgeFigures;
    if (Figs) Figs.stopAll();
    document.getElementById('info-panel-content').innerHTML = `<div id="swap-sheet">${html}</div>`;
    showPanel('info-panel', sw.day);
    panel.scrollTop = 0;
    if (Figs) Figs.pictures(figOpts(sw.day)).then(url => panel.style.setProperty('--swap-pics', `url("${url}")`), () => {});
  }
  const swapPic = id => { const i = SWAP_PICS.ids.indexOf(id), n = SWAP_PICS.across, rows = Math.ceil(SWAP_PICS.ids.length / n); return `<span class="swap-pic" ${i < 0 ? 'data-none' : `style="background-position:${(i % n) / (n - 1) * 100}% ${Math.floor(i / n) / (rows - 1) * 100}%"`} aria-hidden="true"></span>`; };

  // The last set done today on a move this slot was swapped from halfway, or null (v0.70.1).
  // Going back opens on it, so it is what the row and the sheet name.
  function halfDone(id) {
    const e = sw.live && state.activeWorkoutLog.exercises.find(x => x.cut && x.id === id && slotKeyOf(x) === sw.key && x.sets.length);
    return e ? { n: e.sets.length, last: readSet(e.sets[e.sets.length - 1]) } : null;
  }

  // Their own last time on a move, in the app's own words. Never the other move's number.
  function swapLast(ex) {
    const half = halfDone(ex.id);
    if (half) return COACH_TEXT.swap.today(half.n);
    if (ex.far) { const b = ownBest(ex.id); return b ? COACH_TEXT.own.best(b.top.x.label) : COACH_TEXT.swap.first; }
    if (ex.trackMode === 'time') { const t = getTimePreviousData(ex.id, sw.day.id, ex); return t ? COACH_TEXT.swap.last(t.display) : COACH_TEXT.swap.first; }
    const p = getPreviousExerciseData(ex.id, sw.day.id, ex);
    return p ? COACH_TEXT.swap.last(`${p.label || (isPaired(ex) ? '2\u00d7' : '') + fmtLoad(shownW(p.weight)) + ' ' + wUnit()}, ${p.detail}`) : COACH_TEXT.swap.first;
  }
  function swapRow(id, why, tag, last) {
    const ex = swapEx(sw.base, id), taken = sw.on.includes(id);
    return `
        <button class="pick-row swap-row${taken ? ' taken' : ''}" data-id="${id}" ${taken ? 'disabled' : `onclick="FORGE.pickSwap('${id}')"`}>
          ${swapPic(id)}
          <span class="pick-body">
            <span class="pick-name">${ex.name}${tag && !taken ? ` <span class="primer-tag added-tag">${tag}</span>` : ''}</span>
            <span class="swap-why">${taken ? 'Already in today\u2019s workout' : why}</span>
            ${last && !taken ? `<span class="swap-last">${swapLast(ex)}</span>` : ''}
          </span>
          <i class="ti ti-${taken ? 'check' : 'chevron-right'}"></i>
        </button>`;
  }
  function renderSwap() {
    const T = COACH_TEXT.swap, back = sw.cur.id !== sw.base.id;
    const list = swapsFor(sw.base.id, MOVES, sw.on, sw.day.type === 'kettlebell').filter(x => x.id !== sw.cur.id && exDef(x.id));
    const open = list.filter(x => !x.on).slice(0, 4), taken = list.filter(x => x.on && x.same).slice(0, 2);
    swapSheet(`
      <div class="info-panel-title">Swap this move</div>
      <div class="sheet-section-label swap-from">${sw.cur.name}</div>
      ${back ? swapRow(sw.base.id, T.yours, 'Go back', true) : ''}
      <div class="order-how">${!open.length ? (isOwn(sw.base.id) ? COACH_TEXT.own.noMatch : T.none) : open.some(x => x.same) ? T.close : T.near}</div>
      ${open.map((x, i) => swapRow(x.id, x.why, i === 0 && x.same ? 'Closest' : '', true)).join('')}
      ${taken.map(x => swapRow(x.id, '')).join('')}
      <button class="action-btn swap-all" id="swap-all" onclick="FORGE.swapAll()">All moves</button>
      ${back || (sw.entry && sw.entry.added) ? '' : '<button class="action-btn" id="swap-off" onclick="FORGE.takeOff()">Take it off my plan</button>'}
      ${ownStart('Your own move', 'Not on the list? Add it.', 'swap')}`);
  }

  // Every move, with Add exercise's search and muscle groups, opened on the same group.
  function swapAll() {
    const cat = catsOf(sw.base)[0], moves = allAddMoves().filter(e => !isCardio(e));
    const opts = CAT_LABELS.map(([key, label]) => { const n = moves.filter(e => catsOf(e).includes(key)).length; return n ? `<option value="${key}"${key === cat ? ' selected' : ''}>${label} (${n})</option>` : ''; }).join('');
    swapSheet(`
      <button class="rc-back" onclick="FORGE.swapBack()"><i class="ti ti-chevron-left"></i> Closest moves</button>
      <div class="info-panel-title">All moves</div>
      <div class="add-head">
        <input type="search" class="add-search" id="add-search" placeholder="Search moves" autocomplete="off" enterkeyhint="search" oninput="FORGE.swapFind()" aria-label="Search moves">
        <div class="add-filters"><select class="add-select" id="add-cat" onchange="FORGE.swapFind()" aria-label="Filter by muscle group"><option value="">All muscle groups</option>${opts}</select></div>
      </div>
      <div id="swap-list"></div>
      <div class="sheet-note" id="add-empty" hidden>Nothing matches.</div>`);
    swapFind();
  }
  function swapFind() {
    const q = document.getElementById('add-search').value.trim().toLowerCase(), cat = document.getElementById('add-cat').value;
    const hit = allAddMoves().filter(e => !isCardio(e) && e.id !== sw.cur.id && (!cat || catsOf(e).includes(cat)) && e.name.toLowerCase().includes(q)).sort((a, b) => a.name.localeCompare(b.name));
    document.getElementById('swap-list').innerHTML = hit.map(e => swapRow(e.id, isOwn(e.id) ? 'Your own move' : (SWAP[e.id] || [])[1] || '')).join('') + (q || !hit.length ? ownStart(q ? `Add \u201c${noteEsc(ownClean(q))}\u201d as your own` : 'Your own move', 'Not on the list? Add it.', 'swap') : '');
    document.getElementById('add-empty').hidden = hit.length > 0;
  }
  function swapBack() { renderSwap(); }

  // One move, before it goes in: what today looks like on it, then how long it stays.
  function pickSwap(id) {
    const T = COACH_TEXT.swap, e = sw.entry, back = id === sw.base.id, tone = toneClass(sw.day);
    const left = setsLeft(), ex = swapEx(sw.base, id, left), done = e ? e.sets.length : 0;
    const facts = [['Today', `${ex.sets} ${ex.sets === 1 ? 'set' : 'sets'}, ${swapReps(ex)}`]];
    const from = swapWeight(ex);
    if (from) facts.push(['Weight', from]);
    if (done) facts.push(['Already done', `${done} ${done === 1 ? 'set' : 'sets'}, kept under ${sw.cur.name}`]);
    const days = e && e.added ? [] : daysWith(sw.base.id), has = back ? [] : days.filter(d => hasMove(d.id, id, sw.base.id));
    // Not offered on a day that has it already: this swap would be left out of its own workout.
    const keep = has.some(d => d.id === sw.day.id) ? [] : days.filter(d => !has.includes(d)).map(d => d.name), kept = days.some(d => d.slots.some(s => keptSwap(d.id, s.key, s.ex)));
    swapSheet(`
      <button class="rc-back" onclick="FORGE.swapBack()"><i class="ti ti-chevron-left"></i> Other moves</button>
      <div class="info-panel-title swap-title">${ex.fullName || ex.name}</div>
      <div class="swap-one">
        <div class="swap-fig" id="swap-fig">${swapPic(id)}</div>
        <dl class="swap-facts">${facts.map(f => `<div><dt>${f[0]}</dt><dd>${f[1]}</dd></div>`).join('')}</dl>
      </div>
      ${kindNote(ex) ? `<div class="order-how swap-kind">${kindNote(ex)}</div>` : ''}
      <button class="save-set-btn ${tone}" id="swap-today" onclick="FORGE.doSwap('${id}', false)"><span>${!back ? 'Just today' : kept ? 'Go back just today' : 'Go back to it'}</span> <i class="ti ti-check"></i></button>
      ${!keep.length || (back && !kept) ? '' : `<button class="action-btn swap-keep" id="swap-keep" onclick="FORGE.doSwap('${id}', true)">From now on</button>
      <div class="sheet-note swap-note">${T.keep(listWords(keep))}${has.length ? ' ' + T.has(listWords(has.map(d => d.name)), has.length) : ''} ${T.where}</div>`}
      <button class="action-btn swap-how" onclick="FORGE.swapHow('${id}')"><i class="ti ti-info-circle"></i> How to do it</button>`);
    const Figs = window.ForgeFigures;
    if (Figs && Figs.has(id)) Figs.mount(document.getElementById('swap-fig'), id, figOpts(sw.day, ex.name));
  }
  // "8-12 reps", "10 reps each leg", "20 to 40 seconds", "as many reps as you can".
  function swapReps(ex) {
    const s = bareReps(ex), each = eachOf(ex);
    const n = /fail/i.test(s) ? 'as many reps as you can' : /max/i.test(s) ? 'as long as you can' : /^\d+(-\d+)?$/.test(s) ? s + ' reps' : s.replace(/^(\d+)-(\d+)s$/, '$1 to $2 seconds').replace(/^(\d+)s$/, '$1 seconds');
    return n + (each ? ' each ' + each : '');
  }
  // What the weight box opens on, by the app's own rules on their own history.
  function swapWeight(ex) {
    const T = COACH_TEXT.swap;
    if (ex.trackMode === 'time' || (ex.far && ex.weightMode === 'bw')) return '';
    const half = halfDone(ex.id), x = half && half.last;
    if (x) return x.form === 'bw' ? T.bodyToday(x.reps)
      : T.todayWeight((x.form === 'signed' ? `BW${x.add < 0 ? '-' : '+'}${fmtLoad(Math.abs(x.add))}` : (x.form === 'pair' ? '2\u00d7' : '') + fmtLoad(x.load)) + ' ' + wUnit());
    const prev = getPreviousExerciseData(ex.id, sw.day.id, ex), plan = progressionPlan(ex, sw.day.id);
    if (ex.weightMode === 'bw' && !(prev && prev.add)) return prev ? T.bodyLast(prev.detail) : 'Body weight';
    if (!prev) return T.newWeight;
    if (plan && plan.weight !== null) {
      const w = `${isPaired(ex) ? '2\u00d7' : ''}${fmtLoad(shownW(plan.weight))} ${wUnit()}`;
      return Math.abs(plan.weight - prev.weight) < 0.25 ? T.sameWeight(w) : T.workedOut(w);
    }
    return T.sameWeight(prev.label || (isPaired(ex) ? '2\u00d7' : '') + fmtLoad(shownW(prev.weight)) + ' ' + wUnit());
  }
  // What changes on the workout screen when the two are logged differently.
  function kindNote(ex) {
    const T = COACH_TEXT.swap, b = sw.base, hold = x => x.trackMode === 'time' || !!x.timed, each = eachOf(ex);
    if (ex.far) return b.far ? '' : COACH_TEXT.own.measured;
    if (hold(ex) && !hold(b)) return T.timed;
    if (!hold(ex) && hold(b)) return T.counted;
    return each && !eachOf(b) ? T.oneSide(each) : !each && eachOf(b) ? T.bothSides : '';
  }
  function swapHow(id) {
    const ex = exDef(id);
    swapSheet(`
      <button class="rc-back" onclick="FORGE.pickSwap('${id}')"><i class="ti ti-chevron-left"></i> Back</button>
      <div class="info-panel-title">${ex.fullName || ex.name}</div>
      <div id="info-figure"></div>${isOwn(id) ? ownPage(id, true) : attachmentHTML(id) + tipHtml(id)}`);
    const slot = document.getElementById('info-figure'), Figs = window.ForgeFigures;
    if (!(Figs && Figs.has(id) && Figs.mount(slot, id, figOpts(sw.day, ex.fullName || ex.name)))) slot.remove();
  }

  function doSwap(id, keep) {
    if (!sw || sw.done) return;   // a double tap: the sheet is still on its way out
    sw.done = true;
    const T = COACH_TEXT.swap, back = id === sw.base.id, name = exDef(id).name;
    const left = setsLeft(), was = keep ? keepSwap(sw.base.id, id) : null;
    const words = back ? T.back(name) : keep ? T.inKept : T.inToday;
    if (!sw.live) {
      const map = todaySwaps(sw.day.id);
      // Only what the plan doesn't already say needs keeping for today.
      const k = keptSwap(sw.day.id, sw.key, sw.base), now = k ? k.id : sw.base.id;
      if (id === now) delete map[sw.key]; else map[sw.key] = { id: id, from: sw.base.id };
      saveToday(sw.day.id, map);
      dismissPanel();
      const main = document.getElementById('main-content'), top = main.scrollTop;
      renderTab('home');
      main.scrollTop = top;
      const row = document.querySelector(`.mt-row[data-key="${sw.key}"]`);
      if (row) row.classList.add('swapped-now');
      say(`${name}. ${words}`);
      return;
    }
    const list = state.activeWorkoutLog.exercises, e = sw.entry, i = list.indexOf(e);
    const half = list.find(x => x.cut && x !== e && x.id === id && slotKeyOf(x) === sw.key);
    let undo = null, now;
    if (half) {   // back to a move left halfway: it opens again where it was, with the sets that are left
      const n = half.sets.length + (left || 1), plan = (half.swap && half.swap.sets) || sw.base.sets;
      if (e.sets.length) closeHalf(e); else list.splice(i, 1);
      half.completed = false;
      delete half.cut; delete half.moreSets; delete half.fewerSets;
      if (n > plan) half.moreSets = n - plan;
      if (n < plan) half.fewerSets = plan - n;
      now = half;
    } else {
      const ex = swapEx(sw.base, id, left);
      now = { key: e.sets.length || e.key.includes('>') ? `${sw.key}>${id}` : e.key, id: id, name: ex.name, target: ex.reps, sets: [], completed: false };
      if (e.added) now.added = true;
      if (!back || left) now.swap = Object.assign({ slot: sw.key, from: sw.base.id }, left ? { sets: left } : {});
      while (list.some(x => x !== e && x.key === now.key)) now.key += '+';
      undo = { key: now.key, was: e.sets.length ? null : e, half: e.sets.length ? e.key : null, kept: was };
      if (e.sets.length) { closeHalf(e); list.splice(i + 1, 0, now); } else list[i] = now;
    }
    state.swapDone = { key: now.key, words: back ? words : T.inFor(words, sw.cur.name), undo: undo };
    openEntry(now);
    say(`${name}. ${words}`);
  }
  // The sets that were done stay on their move, and it is finished for today.
  function closeHalf(e) { e.completed = e.cut = true; delete e.skipped; }
  function openEntry(e) {
    const list = state.activeWorkoutLog.exercises;
    stopTimer();
    stopStopwatch();
    state.currentExerciseIndex = Math.max(0, list.indexOf(e));
    state.currentSetIndex = list[state.currentExerciseIndex].sets.length;
    state.editingSetIndex = null;
    state.inputDraft = null;
    state.workoutPhase = 'exercise';
    persistWorkoutState();
    dismissPanel();
    renderWorkoutView();
    document.getElementById('main-content').scrollTop = 0;
    const day = activeDay();
    saveDayFigures(day, FORGE_DATA.workouts[day.id], [e.id].concat(list.map(x => x.id)));
  }
  // Under the new move's name until its first set is saved.
  function swapLine(log) {
    const d = state.swapDone;
    if (!d || d.key !== log.key || !d.undo || log.sets.length) return '';
    return `<div class="swap-line" id="swap-line"><span>${d.words}</span><button class="skip-btn" id="swap-undo" onclick="FORGE.undoSwap()">Undo</button></div>`;
  }
  function undoSwap() {
    const u = state.swapDone && state.swapDone.undo, list = state.activeWorkoutLog.exercises;
    const i = u ? list.findIndex(x => x.key === u.key) : -1;
    if (i < 0 || list[i].sets.length || (!u.was && !list.some(x => x.key === u.half))) return;
    let e = u.was;
    if (e) list[i] = e;
    else {
      list.splice(i, 1);
      e = list.find(x => x.key === u.half);
      if (e) { e.completed = false; delete e.cut; }
    }
    if (u.kept) {
      const all = Store.getSwaps();
      u.kept.forEach(k => { const day = all[k.day] = Object.assign({}, all[k.day]); if (k.had) day[k.key] = k.had; else delete day[k.key]; });
      saveSwaps(all);
    }
    state.swapDone = null;
    openEntry(e || list[0]);
  }

  // Off the plan from now on. Asked first, put back in Settings. A workout keeps
  // at least one move at every size.
  function takeOff() {
    const T = COACH_TEXT.swap, base = sw.base, days = daysWith(base.id);
    const empty = days.some(d => SIZE_ORDER.some(z => !exercisesFor(FORGE_DATA.workouts[d.id], z).some(b => b.id !== base.id && daySlots(FORGE_DATA.workouts[d.id]).some(s => s.base === b && s.ex))));
    if (empty) { tell(T.lastTitle, T.lastBody); return; }
    askFirst({
      title: T.offTitle(base.name), body: T.offBody(listWords(days.map(d => d.name))), ok: 'Take it off', cancel: 'Keep it',
      yes: () => {
        keepSwap(base.id, null);
        dismissPanel();
        if (!sw.live) { renderTab('home'); return; }
        const list = state.activeWorkoutLog.exercises, e = sw.entry;
        stopTimer();
        stopStopwatch();
        if (e.sets.length) e.completed = true;
        else if (list.length > 1) { list.splice(list.indexOf(e), 1); state.moves = state.moves.filter(m => m.key !== e.key); }
        else e.skipped = true;
        const next = list.findIndex(x => !x.completed && !x.skipped);
        state.currentExerciseIndex = Math.max(0, next);
        state.currentSetIndex = list[state.currentExerciseIndex].sets.length;
        state.editingSetIndex = null;
        state.workoutPhase = 'overview';
        renderWorkoutView();
        persistWorkoutState();
      }
    });
  }

  // ----- Skipped again (backlog 14) -----
  // How many of this workout in a row went by without a set of the move, today's
  // Skip included. Two skips on purpose are enough to ask; if one of them was
  // only a workout that ended early, it takes three. Just skip it today keeps it
  // quiet for the next 3 of this workout. 0 = don't ask.
  const SKIP_QUIET = 3;
  function missedInRow(id, dayId) {
    const past = [].concat(Store.getLogs()[dayId] || []).slice().reverse().map(w => ((w && w.exercises) || []).find(x => x && x.id === id));
    if (past.slice(0, SKIP_QUIET).some(e => e && e.asked)) return 0;
    let n = 1, early = false;
    for (const e of past) {
      if (!e || !Array.isArray(e.sets) || e.sets.length) break;   // done, or not in that one: swapped, taken off, a shorter size
      n++;
      if (!e.skipped) early = true;
    }
    return n >= (early ? 3 : 2) ? n : 0;
  }
  function skipAsk() {
    const log = state.activeWorkoutLog.exercises[state.currentExerciseIndex], day = activeDay(), T = COACH_TEXT.swap.skip;
    if (log.sets.length || log.added || log.swap || log.skipped || log.asked) return false;
    const n = missedInRow(log.id, day.id);
    if (!n) return false;
    coachOverlay('skip-overlay', `
      <div class="release-tag">${T.tag}</div>
      <h2 class="release-title" id="skip-overlay-title">${T.title}</h2>
      <p class="quiz-sub coach-body">${T.body(log.name, n, day.name)}</p>
      <button class="release-btn" id="skip-swap" onclick="FORGE.skipAnswer('swap')">${T.swap} <i class="ti ti-arrow-right"></i></button>
      <button class="action-btn quiz-own" id="skip-off" onclick="FORGE.skipAnswer('off')">${T.off}</button>
      <button class="action-btn quiz-own" id="skip-keep" onclick="FORGE.skipAnswer('keep')">${T.keep}</button>`);
    return true;
  }
  function skipAnswer(a) {
    closeCoach('skip-overlay');
    const log = state.activeWorkoutLog && state.activeWorkoutLog.exercises[state.currentExerciseIndex];
    if (!log) return;
    if (a === 'keep') { log.asked = true; skipExercise(); return; }
    setSwap();
    if (a === 'off') takeOff(); else renderSwap();
  }

  // ----- Settings, Plan -----
  function swapsList() {
    const by = {}, own = FORGE_DATA.cycleDays.map(d => d.id), all = Store.getSwaps();
    Object.keys(all).filter(dayById).forEach(d => baseSlots(FORGE_DATA.workouts[d]).forEach(s => {
      const k = keptSwap(d, s.key, s.ex);
      if (!k) return;
      const row = by[k.from + '>' + k.id] = by[k.from + '>' + k.id] || { id: k.id, from: k.from, days: [] };
      const name = dayById(d).name + (own.includes(d) || !planOfDay(d) ? '' : `, ${planOfDay(d)}`);
      if (!row.days.includes(name)) row.days.push(name);
    }));
    const rows = Object.values(by), T = COACH_TEXT.swap;
    return `<span class="settings-k" id="your-swaps">Your swaps</span>
      ${rows.map(r => { const was = exDef(r.from).name; return `
      <div class="swap-set"><div><div class="sheet-row-name">${r.id ? exDef(r.id).name : was}</div>
        <div class="settings-help">${r.id ? `In for ${was}` : 'Taken off'}<br>${listWords(r.days)}</div></div>
        <button class="skip-btn" onclick="FORGE.putBackSwap('${r.from}', ${r.id ? `'${r.id}'` : null})" aria-label="${r.id ? 'Undo the swap' : 'Put back'}: ${was}">${r.id ? 'Undo' : 'Put back'}</button></div>`; }).join('') || `<div class="settings-help">${T.noSwaps}</div>`}`;
  }
  function putBackSwap(from, id) {
    const all = Store.getSwaps();
    Object.keys(all).forEach(d => {
      const mine = Object.keys(all[d]).filter(k => all[d][k].from === from && all[d][k].id === id);
      mine.forEach(k => { delete all[d][k]; });
      if (mine.length) freeMove(all, d, from);
    });
    saveSwaps(all);
    const main = document.getElementById('main-content'), top = main.scrollTop;
    renderTab('settings');
    main.scrollTop = top;
    say(COACH_TEXT.swap.back(exDef(from).name));
  }

  // The next move still to do: after this one first, then any before it. A
  // skipped move isn't offered again by itself (v0.61.3: two skipped moves used
  // to send you back and forth between them). It stays on the list, open to tap.
  function findNextExercise() {
    const exercises = state.activeWorkoutLog.exercises;
    const open = i => !exercises[i].completed && !exercises[i].skipped;
    for (let i = state.currentExerciseIndex + 1; i < exercises.length; i++) if (open(i)) return i;
    for (let i = 0; i < exercises.length; i++) if (open(i)) return i;
    return -1;
  }

  // v0.61.3: Complete is offered once every move is finished or skipped, as
  // long as something was logged. One skipped move used to hide it for good.
  function readyToComplete() {
    const exercises = state.activeWorkoutLog.exercises;
    return exercises.some(e => e.sets.length > 0) &&
           exercises.every(e => e.completed || e.skipped);
  }

  function skipExercise() {
    if (skipAsk()) return;
    state.activeWorkoutLog.exercises[state.currentExerciseIndex].skipped = true;
    stopTimer();
    stopStopwatch();
    state.editingSetIndex = null;   // v0.61.1: an open edit belongs to this move, never the next
    const nextIndex = findNextExercise();
    if (nextIndex !== -1 && nextIndex !== state.currentExerciseIndex) {
      state.currentExerciseIndex = nextIndex;
      state.currentSetIndex = state.activeWorkoutLog.exercises[nextIndex].sets.length;
      state.workoutPhase = 'exercise';
      renderWorkoutView();
    } else {
      state.workoutPhase = 'overview';
      renderWorkoutView();
    }
    persistWorkoutState();
  }

  function goToExercise(index) {
    state.editingSetIndex = null;
    state.currentExerciseIndex = index;
    state.currentSetIndex = state.activeWorkoutLog.exercises[index].sets.length;
    state.workoutPhase = 'exercise';
    renderWorkoutView();
    persistWorkoutState();
  }

  function goToWarmup() {
    state.editingSetIndex = null;
    state.workoutPhase = 'warmup';
    renderWorkoutView();
    persistWorkoutState();
  }

  function warmupDone() {
    state.editingSetIndex = null;
    state.workoutPhase = 'exercise';
    state.currentExerciseIndex = 0;
    state.currentSetIndex = state.activeWorkoutLog.exercises[0].sets.length;
    renderWorkoutView();
    persistWorkoutState();
  }

  function backToOverview() {
    stopTimer();
    stopStopwatch();
    state.editingSetIndex = null;
    state.workoutPhase = 'overview';
    renderWorkoutView();
    persistWorkoutState();
  }

  // v0.52: save first, and only a save that landed ends the session. Until
  // then the workout stays in progress (and in forge_activeWorkout), so a
  // failed save can't leave the recap holding the only copy. A second tap
  // while the first is being handled, or after it, does nothing.
  // at (v0.61.3): finish it as of then, the last set of a workout left open.
  function completeWorkout(at) {
    if (state.saving || state.workoutPhase === 'complete' || !state.activeWorkoutLog) return;
    if (!at && askStale()) return;
    state.saving = true;
    stopTimer();
    stopStopwatch();
    state.editingSetIndex = null;
    let saved = false;
    try { saved = saveWorkoutToStorage(at); } catch (e) { saved = false; }
    state.saving = false;
    if (!saved) {
      persistWorkoutState();
      tell('FORGE couldn\u2019t save this workout', 'Everything you logged is still here. Free up some space on the phone, then finish the workout again.');
      renderWorkoutView();
      return;
    }
    state.workoutPhase = 'complete';
    persistWorkoutState();
    refreshCycle();
    renderWorkoutView();
  }

  // End goes to the recap too (v0.35), as long as something was logged.
  function endWorkout() {
    if (askStale()) return;
    askFirst({
      title: 'End workout?', body: 'Logged sets will be saved.', ok: 'End workout', cancel: 'Keep going',
      yes: () => {
        if (state.activeWorkoutLog.exercises.some(e => e.sets.length > 0)) {
          completeWorkout();
        } else {
          resetWorkoutState();
          renderTab('home');
        }
      }
    });
  }

  // ===== A WORKOUT LEFT OPEN (v0.61.3) =====
  // Nobody taps Complete every time. One left open overnight used to log about
  // 1,200 minutes, on the day it was found. Coming back STALE_MS or more after
  // the last set asks: finish it at that set's time and date, or keep going.
  // It is never finished without asking. The hours away are kept on the live
  // log as away: [[from, to]] (dropped when it's saved) and don't count as
  // workout time.
  const STALE_MS = 3 * 3600000;
  // When the last set was logged, or 0. A time from before the workout started
  // can't be one of its sets, so it's ignored.
  function lastSetAt() {
    const times = [];
    state.activeWorkoutLog.exercises.forEach(e => e.sets.forEach(x => { if (x && x.timestamp >= Math.max(1, state.workoutStartTime || 0)) times.push(x.timestamp); }));
    return times.length ? Math.max(...times) : 0;
  }
  // Milliseconds from start to end without the hours away.
  function workoutMs(start, end, away) {
    const out = (away || []).reduce((n, [a, b]) => n + Math.max(0, Math.min(b, end) - Math.max(a, start)), 0);
    return Math.max(0, end - start - out);
  }
  // True when the question is up, so whatever was tapped waits for the answer.
  function askStale() {
    const log = state.activeWorkoutLog;
    if (!state.workoutActive || state.workoutPhase === 'complete' || !log || inSample()) return false;
    if (document.getElementById('stale-overlay')) return true;
    const last = lastSetAt();
    const back = (log.away || []).reduce((n, g) => Math.max(n, g[1]), 0);
    const from = Math.max(last, back, last ? 0 : state.workoutStartTime || 0);
    if (!from || Date.now() - from < STALE_MS) return false;
    if (!last) { cameBack(from); return false; }   // nothing logged yet, so nothing to ask
    if (asking && asking.q.only) { asking.stale = true; return true; }   // v0.61.8: a message is read first, then this asks
    askAnswer(false);   // End left open since then: this question takes its place
    const T = COACH_TEXT.stale;
    const day = dayById(log.dayId);
    const when = new Date(last);
    const time = when.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    const days = daysSince(when.toISOString());
    const date = days === 0 ? 'today' : days === 1 ? 'yesterday' : when.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
    coachOverlay('stale-overlay', `
      <div class="release-tag">${T.tag}</div>
      <h2 class="release-title" id="stale-overlay-title">${T.title}</h2>
      <p class="quiz-sub coach-body">${T.body(day ? day.name : 'this workout', date, time)}</p>
      <div class="quiz-opts">
        <button class="quiz-opt" id="stale-finish" onclick="FORGE.finishStale()"><span class="quiz-opt-label">${T.finish(time)}</span><span class="quiz-opt-sub">${T.finishSub(date)}</span></button>
        <button class="quiz-opt" id="stale-keep" onclick="FORGE.keepStale()"><span class="quiz-opt-label">${T.keep}</span><span class="quiz-opt-sub">${T.keepSub}</span></button>
      </div>`);
    return true;
  }
  function cameBack(from) {
    const log = state.activeWorkoutLog;
    log.away = (log.away || []).concat([[from, Date.now()]]);
    persistWorkoutState();
  }
  function finishStale() {
    closeCoach('stale-overlay');
    if (state.workoutActive && state.activeWorkoutLog) completeWorkout(lastSetAt());
  }
  function keepStale() {
    closeCoach('stale-overlay');
    if (!state.workoutActive || !state.activeWorkoutLog) return;
    const back = (state.activeWorkoutLog.away || []).reduce((n, g) => Math.max(n, g[1]), 0);
    cameBack(Math.max(lastSetAt(), back));
  }

  // ===== RECAP (v0.35) =====
  // The FORGED screen is a recap: every move against the last time this same
  // day was run (or the move's last session anywhere, if this day never had
  // it), at the same reps (v0.70.1). Power days compare the best set; every
  // other day compares volume, so dropping the weight for more reps doesn't
  // read as going backwards. It is all worked out from the log, so nothing new
  // is stored.
  const STEP_UP_ROOM = 0.2;
  function recapData(entry) {
    const day = dayById(entry.dayId) || nextDay();
    const curT = Date.parse(entry.completedAt);
    const metric = day.type === 'power' ? 'top' : 'volume';
    const prevSame = [].concat(Store.getLogs()[entry.dayId] || [])
      .filter(e => e && e.completedAt && Date.parse(e.completedAt) < curT)
      .sort((a, b) => Date.parse(a.completedAt) - Date.parse(b.completedAt))
      .pop() || null;

    const rows = [], notDone = [], prRows = [];
    let missed = 0;   // v0.61.3: moves with no sets that weren't skipped on purpose
    let up = 0, level = 0, down = 0, prs = 0, sets = 0;
    let loadNow = 0, loadCmpNow = 0, loadCmpThen = 0, stepDrop = 0, loadAssumed = false;

    (entry.exercises || []).forEach(exLog => {
      const n = (exLog.sets || []).length;
      sets += n;
      if (!n) { if (!exLog.added) { notDone.push(nameNow(exLog)); if (!exLog.skipped) missed++; } return; }
      const ex = exDef(exLog.id);
      const row = { name: nameNow(exLog), added: !!exLog.added, now: '', last: '', dir: '', delta: '', pr: false, swap: !!exLog.swap, cut: !!exLog.cut };
      rows.push(row);
      if (isCardio(ex)) { row.now = String(showSet(exLog.sets[0], ex) || ''); return; }

      const h = exerciseHistory(exLog.id);
      const cur = h.sessions.find(x => x.t === curT);
      if (!cur) { row.now = String(showSet(exLog.sets[0], ex) || ''); return; }
      row.now = histTopLabel(h.kind, cur);
      // A 0 lb set can't be a record (v0.34), so it can't be a PR here either.
      row.pr = cur.isPR && !(h.kind === 'load' && cur.top.score <= 0);
      if (row.pr) prs++;
      const weighted = h.kind === 'load' || h.kind === 'added';
      if (weighted) loadNow += cur.vol;
      // v0.68: dips and the like, done with no body weight set, count BW_ASSUMED.
      // Logs from before v0.57 don't say which it was: a lifter who is 180 gets no note.
      if (h.kind === 'added' && !(entry.bw > 0) && bwGiven(Store.getSettings()) !== BW_ASSUMED && exLog.sets.some(assumedBw)) loadAssumed = true;

      const before = h.sessions.filter(x => x.t < curT);
      // v0.57: the banner names each PR against the record it beat.
      // Only a clear step up makes the banner (Neon, v0.57): not a 0 lb or
      // empty-carry record, not a timed carry against an old rep-logged one.
      if (row.pr) {
        const best = before.reduce((b, x) => (!b || histBetter(x.top, b.top) ? x : b), null);
        const g = best ? histDelta(h, 'top', best, cur) : null;
        const realBest = best && ((h.kind !== 'load' && h.kind !== 'carry') || best.top.score > 0);
        if (g && g.dir === 'up' && realBest) {
          const was = histTopLabel(h.kind, best);
          // Assisted and added-weight moves say it in words: "10 lb less assist".
          const gain = h.kind === 'added' || h.kind === 'far'
            ? `${g.long.replace(/^\u2191 /, '').replace(/ since .*$/, '')}, was ${was}`
            : `${g.short.replace(/^\u2191 /, '+')} over ${was}`;
          prRows.push({ name: nameNow(exLog), now: row.now, gain: gain });
        }
      }
      // v0.61.8: the plain half of a move that keeps two records.
      const plain = plainRecord(ex, h, cur);
      if (plain && !(row.pr && isPlainSet(cur.top.x))) {   // unless it's the record just named
        prs++;
        row.pr = true;
        if (!isPlainSet(cur.top.x)) row.now += ', ' + plain.now;
        prRows.push({ name: nameNow(exLog), now: plain.now, gain: plain.gain });
      }
      // v0.70: a move left halfway for another isn't held against its last time,
      // and next time isn't held against the half that was done.
      if (row.cut) return;
      const whole = metric === 'volume' ? before.filter(x => !x.cut) : before;
      // v0.70.1: only a session at the same reps is a fair one to hold it against.
      const like = whole.filter(x => x.ran === cur.ran);
      const prev = like.filter(x => x.dayId === entry.dayId).pop() || like[like.length - 1];
      if (!prev) { row.last = !before.length ? 'first log' : whole.length ? `first ${atReps(cur.ran)}` : ''; return; }
      row.last = 'last ' + histTopLabel(h.kind, prev);
      const far = h.kind === 'far';   // distance is held against its best set, never by volume
      let d = histDelta(h, far ? 'load' : metric, prev, cur), byVol = metric === 'volume' && !far;
      // v0.70.7: more weight and a rep or two less is the step FORGE asks for, so
      // it is never a red volume. Past this much less work it is a shorter workout.
      if (byVol && weighted && d.dir === 'down' && cur.top.score > prev.top.score && cur.vol >= prev.vol * (1 - STEP_UP_ROOM)) {
        d = histDelta(h, 'top', prev, cur);
        byVol = false;
        stepDrop += prev.vol - cur.vol;
      }
      row.dir = d.dir;
      row.delta = d.short + (byVol && d.dir !== 'flat' ? ' vol' : '');
      if (d.dir === 'up') up++; else if (d.dir === 'down') down++; else level++;
      if (weighted) { loadCmpNow += cur.vol; loadCmpThen += prev.vol; }
    });

    let loadPct = loadCmpThen > 0 ? Math.round((loadCmpNow - loadCmpThen) / loadCmpThen * 100) : null;
    // v0.70.7: no red on Load moved either, when steps up are all that took it down.
    if (loadPct < 0 && loadCmpNow + stepDrop >= loadCmpThen) loadPct = null;
    const planned = (entry.exercises || []).filter(e => !e.added || e.sets.length).length;
    return { day, metric, prevSame, rows, notDone, prRows, up, level, down, prs, sets,
             moves: rows.length, planned, early: missed > 0, loadNow, loadPct, loadAssumed };
  }

  // A body weight set stores its whole load, so taking off what was added (or
  // putting the assist back) leaves the body weight it was counted with.
  function assumedBw(set) {
    const x = readSetLb(set);
    return (x.form === 'signed' || x.form === 'bw') && x.w > 0 && Math.abs(x.w - x.add - BW_ASSUMED) < 0.01;
  }

  // v0.61.8: push-ups and the like keep two records (v0.61.3). Once one has been
  // logged with weight, its history ranks on added weight, where a plain set is
  // 0 and never the best, so a new plain record is looked for on its own. The
  // first plain set ever isn't one, as on the workout screen.
  function isPlainSet(x) { return !x.angle && (x.form === 'bw' || (x.form === 'signed' && !x.add)); }
  function plainRecord(ex, h, cur) {
    if (h.kind !== 'added' || !twoRecords(ex)) return null;
    const most = s => s.sets.reduce((n, x) => (isPlainSet(x) ? Math.max(n, x.reps) : n), 0);
    const now = most(cur);
    const was = h.sessions.reduce((n, s) => (s.t < cur.t ? Math.max(n, most(s)) : n), 0);
    if (!was || now <= was) return null;
    return { now: `BW \u00d7 ${now}`, gain: `+${now - was} ${now - was === 1 ? 'rep' : 'reps'} over BW \u00d7 ${was}` };
  }

  // v0.57: the banner's one stat, first that fits. A drop is never celebrated.
  function recapStat(r, entry) {
    const vs = r.prevSame ? 'last ' + r.day.name : 'last time';
    const compared = r.up + r.level + r.down;
    // First time on this day: say so before comparing moves done elsewhere.
    if (!r.prevSame && !r.early) return { v: `First ${r.day.name} logged`, d: `${r.sets} ${r.sets === 1 ? 'set' : 'sets'} \u00b7 ${r.moves} ${r.moves === 1 ? 'move' : 'moves'}` };
    // The load line needs a whole workout to set against the last one.
    if (r.metric === 'volume' && r.prevSame && !r.notDone.length && r.loadNow > 0 && r.loadPct > 0) {
      return { v: `${r.loadNow.toLocaleString('en-US')} ${wUnit()} moved`, d: `\u2191 ${r.loadPct}% more than ${vs}` };
    }
    if (r.up > 0) {
      return { v: `${r.up} of ${compared} ${r.metric === 'top' ? 'lifts' : 'moves'} up`,
               d: `${r.metric === 'top' ? 'On best set' : 'By volume'} vs ${vs}` };
    }
    return { v: `${r.sets} ${r.sets === 1 ? 'set' : 'sets'} done`,
             d: `${r.moves} ${r.moves === 1 ? 'move' : 'moves'}${entry.durationMin > 0 ? ` \u00b7 ${entry.durationMin} min` : ''}` };
  }

  // v0.57: calories burned, an estimate. Active calories (what the workout
  // added on top of sitting still): (MET - 1) x kg x hours. METs are the 2024
  // Adult Compendium of Physical Activities codes for each kind of day:
  // 02052 heavy lifting 5.0, 02054 multiple exercises 8-15 reps 3.5, 02022
  // calisthenics 3.8, 02035 circuit (closest to a kettlebell day) 5.0, 02024
  // light calisthenics 2.8. Minutes are capped at the planned length plus 30,
  // so a phone left open on the bench doesn't add any. The body weight saved
  // with the workout is used, so the number doesn't move when weight changes.
  const RECAP_MET = { power: 5.0, hypertrophy: 3.5, calisthenics: 3.8, kettlebell: 5.0, core: 2.8 };
  function recapCalories(entry, day) {
    const lb = entry.bw > 0 ? entry.bw : bwGiven(Store.getSettings());
    let min = entry.durationMin;
    if (!(lb > 0) || !(min > 0)) return 0;
    // On the rest it was done with, so switching presets never rewrites an old recap.
    const planned = minutesFor(FORGE_DATA.workouts[entry.dayId], entry.size || 'normal', entry.rest === 'mixed' ? 'long' : entry.rest || 'short');
    min = Math.min(min, planned > 0 ? planned + 30 : 150);
    const met = RECAP_MET[toneClass(day)] || 3.5;
    return Math.round((met - 1) * (lb / LB_PER_KG) * (min / 60) / 10) * 10;
  }

  // v0.57: the finish banner at the top of every recap. Every finish: the
  // day-colour bar fills, FORGED stamps in, one stat rises. PR days: the
  // hammer strike from the PR screen, inside the banner, naming each record.
  // Past recaps (the calendar) show the finished banner, no motion, no sound.
  // The markup is the finished look; recapFx animates into it.
  function recapBanner(r, entry, sub, past) {
    const live = !past;
    const pr = r.prRows.length > 0;
    const mark = `
          <div class="fx-mark rc-mark"${live ? ' id="rc-mark"' : ''}>
            <div class="fx-glow"></div>
            <div class="fx-crop" role="img" aria-label="FORGE"><div class="fx-shake"><svg viewBox="0 0 100 100"><use href="#lg-base"></use><use href="#lg-top"></use></svg></div></div>
          </div>`;
    let body;
    if (pr) {
      const shown = r.prRows.slice(0, 3), more = r.prRows.length - shown.length;
      body = `
        <div class="rc-prlist">
          <div class="rc-label rc-prhead">${r.prRows.length} new personal ${r.prRows.length === 1 ? 'record' : 'records'}</div>
          ${shown.map(p => `
          <div class="rc-prrow">
            <div class="rc-move"><div class="rc-prrow-name">${p.name}</div><div class="rc-prrow-gain">${p.gain}</div></div>
            <div class="rc-prrow-v">${p.now}</div>
          </div>`).join('')}
          ${more > 0 ? `<div class="rc-prmore">+${more} more below</div>` : ''}
        </div>`;
    } else {
      const st = recapStat(r, entry);
      body = `
        <div class="rc-stat">
          <div class="rc-stat-v">${st.v}</div>
          <div class="rc-stat-d">${st.d}</div>
        </div>
        ${r.early ? '' : '<div class="rc-fill" aria-hidden="true"></div>'}`;
    }
    return `
        <div class="rc-banner${pr ? ' pr' : ''}"${live ? ' id="rc-banner"' : ''}>
          <div class="rc-head">
            ${mark}
            <div class="rc-title-wrap">
              <div class="rc-title">${r.early ? 'Logged' : 'Forged'}</div>
              <div class="rc-sub">${sub}</div>
            </div>
          </div>
          ${body}
          ${live && pr ? '<canvas class="fx-sparks" id="rc-sparks"></canvas>' : ''}
        </div>`;
  }

  // Plays the banner once per finished workout, with Reduce Motion on too
  // (v0.61.8, like the logo and the PR celebration). The PR sound follows the
  // Sound switch.
  function recapFx() {
    const bn = document.getElementById('rc-banner');
    const mark = document.getElementById('rc-mark');
    if (!bn || !mark) return;
    const q = s => bn.querySelector(s);
    const pr = bn.classList.contains('pr');
    const snd = celebrationSoundOn();
    fxTimers.forEach(clearTimeout); fxTimers = [];
    // Leaving the recap (Done or a tab) stops what hasn't happened yet.
    const at = (ms, fn) => fxLater(ms, () => { if (bn.isConnected) fn(); });
    if (!pr) {   // silent on normal days
      const fill = q('.rc-fill');
      const t = fill ? 620 : 0;    // no fill bar on an early end: no wait for it
      if (fill) fxAnim(fill, [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], 0, 650, 'cubic-bezier(.3,0,.2,1)');
      fxDrive(mark, [fxHeat(fxParts(mark).heat, t + 30, 900)]);
      fxAnim(q('.rc-title'), [{ opacity: 0, transform: 'scale(1.18)', filter: 'blur(3px)' }, { opacity: 1, transform: 'scale(1)', filter: 'blur(0px)' }], t, 330, 'cubic-bezier(.2,.9,.3,1.15)');
      fxAnim(q('.rc-stat'), [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], t + 180, 300, 'ease-out');
      return;
    }
    if (snd) {
      at(200, soundTap); at(380, soundTap);
      at(700, () => { soundClang(1.35); soundBoom(); });
      at(1050, () => soundHiss(1.3, 1));
    }
    const p = fxParts(mark);
    fxAnim(p.cold, [{ opacity: 0.5 }, { opacity: 0.5, offset: 700 / 980 }, { opacity: 0 }], 0, 980);
    fxStrike(mark, p);   // the same rhythm as the PR screen
    fxAnim(q('.rc-title'), [{ opacity: 0, transform: 'scale(1.4)', filter: 'blur(4px)' }, { opacity: 1, transform: 'scale(1)', filter: 'blur(0px)' }], 720, 380, 'cubic-bezier(.2,.9,.3,1.15)');
    fxAnim(q('.rc-prhead'), [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], 880, 300, 'ease-out');
    bn.querySelectorAll('.rc-prrow, .rc-prmore').forEach((el, i) =>
      fxAnim(el, [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], 900 + 150 * i, 300, 'cubic-bezier(.2,.8,.2,1)'));
    const sparks = document.getElementById('rc-sparks');
    at(200, () => fxBurst(sparks, mark, 4, 0.45));
    at(380, () => fxBurst(sparks, mark, 5, 0.5));
    at(700, () => fxBurst(sparks, mark, 30, 1));
  }

  function renderComplete(el) {
    const entry = state.recapEntry;
    if (!entry) { finishAndGoHome(); return; }
    el.innerHTML = recapHtml(entry, false);
    // Once per finished workout: going back to this screen doesn't replay it.
    if (state.recapFxFor !== entry.completedAt) {
      state.recapFxFor = entry.completedAt;
      recapFx();
    }
  }

  // ===== WEB TESTING: FEEDBACK (v0.61.4) =====
  // A reminder over Done on the workout just finished, with a mailto link that
  // opens the tester's own mail app. FORGE sends nothing itself: everything it
  // fills in is in the email, where the tester can read, change or delete it.
  // On only while config.js has an address. All the words are COACH_TEXT.feedback.
  function feedbackTo() {
    return (!inSample() && typeof FORGE_CONFIG !== 'undefined' && FORGE_CONFIG.feedbackEmail) || '';
  }
  // Only what a web page can really tell. No model and no system version: iPhone
  // never gives the model, and both now report a made-up version.
  // An iPad says it is a Mac with a touch screen, and so does an iPhone when
  // Safari asks for the desktop site (v0.69.2). Then only the screen's short side
  // tells them apart: iPhones stop at 466 (the Duo's outside screen), iPads start
  // at 744. Between the two (the Duo's inside screen is about 669, and an iPad in
  // Private Browsing can give its window for its screen) FORGE names both.
  function phoneKind() {
    const ua = navigator.userAgent || '';
    if (/iPhone|iPod/.test(ua)) return 'iPhone';
    if (/iPad/.test(ua)) return 'iPad';
    if (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) {
      const short = Math.min(screen.width, screen.height);
      return short >= 744 ? 'iPad' : short > 0 && short <= 500 ? 'iPhone' : 'iPhone or iPad';
    }
    return /Android/.test(ua) ? 'Android' : '';
  }
  function feedbackMail(r, entry) {
    const T = COACH_TEXT.feedback;
    const n = (k, one, many) => `${k} ${k === 1 ? one : many}`;
    const moves = r.notDone.length ? `${r.moves} of ${r.planned} moves` : n(r.moves, 'move', 'moves');
    const lines = [T.intro, ''];
    // Two empty lines after each question: one to type on, one as a gap.
    T.questions(phoneKind()).forEach((q, i) => lines.push(`${i + 1}. ${q}`, '', ''));
    lines.push(T.outro, '', T.filled, T.facts(APP_VERSION, VIEWS.find(v => v[0] === viewSetting())[1], r.day.name, moves, n(r.sets, 'set', 'sets'), entry.durationMin));
    // Line breaks in a mailto link are CR LF (RFC 6068). Apple's Mail was reported
    // showing them as a typed <BR> on iOS 14.6 to 15; the numbered questions
    // still read in order if a phone does that.
    return `mailto:${feedbackTo()}?subject=${encodeURIComponent(T.subject(r.day.name, APP_VERSION))}&body=${encodeURIComponent(lines.join('\r\n'))}`;
  }
  // A plain link, not a script: installed web apps on iPhone hand a tapped
  // mailto link to the mail app, and nothing here can get in its way.
  function feedbackHtml(r, entry) {
    if (!feedbackTo()) return '';
    const T = COACH_TEXT.feedback;
    return `
        <div class="rc-feedback" id="rc-feedback">
          <div class="rc-label">${T.tag}</div>
          <p class="rc-fb-remind">${T.remind}</p>
          <a class="rc-fb-btn" id="rc-fb-mail" href="${feedbackMail(r, entry)}">${T.button} <i class="ti ti-chevron-right"></i></a>
          <p class="rc-fb-small">${T.how}</p>
          <p class="rc-fb-small">${T.backup}</p>
          <div class="rc-fb-addr">
            <span id="rc-fb-to">${feedbackTo()}</span>
            <button id="rc-fb-copy" onclick="FORGE.copyFeedbackAddress()" aria-live="polite">${T.copy}</button>
          </div>
        </div>`;
  }
  function copyFeedbackAddress() {
    const T = COACH_TEXT.feedback;
    const btn = document.getElementById('rc-fb-copy');
    const say = t => {
      if (!btn) return;
      btn.textContent = t;
      clearTimeout(copyFeedbackAddress.t);
      copyFeedbackAddress.t = setTimeout(() => { btn.textContent = T.copy; }, 2500);
    };
    // No clipboard, or the phone refused: leave the address selected.
    const byHand = () => {
      const el = document.getElementById('rc-fb-to');
      if (!el) return;
      const sel = window.getSelection(), range = document.createRange();
      range.selectNodeContents(el);
      sel.removeAllRanges(); sel.addRange(range);
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (e) {}
      say(ok ? T.copied : T.copyFailed);
    };
    try { navigator.clipboard.writeText(feedbackTo()).then(() => say(T.copied), byHand); }
    catch (e) { byHand(); }
  }

  // past = opened from the calendar: no Next up, no Done (the sheet closes it),
  // and the date goes in the subtitle since the workout wasn't today.
  function recapHtml(entry, past) {
    const r = recapData(entry);
    const typeClass = toneClass(r.day);
    const size = entry.size ? entry.size.charAt(0).toUpperCase() + entry.size.slice(1) : '';
    const when = past || localDateOf(entry.completedAt) !== todayLocal() ? `${histDate(workoutDay(entry))} · ` : '';
    const sub = `${when}${r.day.name} · ${r.day.label} · ${r.early ? 'Ended early' : size}`;
    const mins = entry.durationMin > 0 ? entry.durationMin : '—';
    const compared = r.up + r.level + r.down;
    const arrow = { up: '↑', flat: '→', down: '↓' };

    const rows = r.rows.map(row => `
      <div class="rc-row">
        <div class="rc-move">
          <div class="rc-name">${row.name}</div>
          <div class="rc-sets"><span class="rc-now">${row.now}</span>${row.last ? ` · ${row.last}` : ''}</div>
        </div>
        <div class="rc-right">
          ${row.pr ? '<span class="rc-pr">PR</span>' : ''}
          ${row.dir ? `<span class="rc-delta ${row.dir}">${row.delta}</span>` : ''}
          ${!row.dir && (row.added || row.swap || row.cut) ? `<span class="rc-added">${row.added ? 'Added' : row.cut ? 'Swapped' : 'Swap'}</span>` : ''}
        </div>
      </div>`).join('');

    let timeLine = '';
    if (!r.notDone.length && r.prevSame && r.prevSame.durationMin > 0 && entry.durationMin > 0) {
      const diff = r.prevSame.durationMin - entry.durationMin;
      timeLine = diff > 0 ? `${diff} faster` : diff < 0 ? `${-diff} slower` : 'same as last';
    }
    const next = nextDay();
    const kcal = recapCalories(entry, r.day);

    return `
      <div class="recap ${typeClass}${past ? ' past' : ''}">
        ${recapBanner(r, entry, sub, past)}

        <div class="rc-stats">
          <div><span class="cs-v">${mins}</span><span class="cs-l">Min</span></div>
          <div><span class="cs-v">${r.moves}${r.notDone.length ? `<span class="rc-of">/${r.planned}</span>` : ''}</span><span class="cs-l">Moves</span></div>
          <div><span class="cs-v">${r.sets}</span><span class="cs-l">Sets</span></div>
          <div class="rc-prs${r.prs ? ' on' : ''}"><span class="cs-v">${r.prs}</span><span class="cs-l">${r.prs === 1 ? 'PR' : 'PRs'}</span></div>
        </div>

        ${compared ? `
        <div class="rc-score">
          <div class="rc-label">Vs ${r.prevSame ? `last ${r.day.name} · ${histDate(workoutDay(r.prevSame))}` : 'last time'}${r.metric === 'volume' ? ' · by volume' : ' · by best set'}</div>
          <div class="rc-bar">
            ${r.up ? `<div class="up" style="flex-grow:${r.up}"></div>` : ''}
            ${r.level ? `<div class="flat" style="flex-grow:${r.level}"></div>` : ''}
            ${r.down ? `<div class="down" style="flex-grow:${r.down}"></div>` : ''}
          </div>
          <div class="rc-counts">
            <span class="up">↑ ${r.up} up</span><span class="flat">→ ${r.level} level</span><span class="down">↓ ${r.down} down</span>
          </div>
        </div>` : ''}

        <div class="rc-list">${rows}</div>

        ${r.notDone.length ? `
        <div class="rc-notdone">
          <div class="rc-label">${r.early ? 'Not done' : 'Skipped'} · ${r.notDone.length}</div>
          <div class="rc-notdone-list">${r.notDone.join(', ')}</div>
        </div>` : ''}

        <div class="rc-foot">
          ${r.loadNow > 0 && r.metric === 'volume' ? `<div><span>Load moved</span><span class="rc-fv">${r.loadNow.toLocaleString('en-US')} ${wUnit()}${r.loadPct ? ` <b class="${r.loadPct > 0 ? 'up' : 'down'}">${r.loadPct > 0 ? '↑' : '↓'} ${Math.abs(r.loadPct)}%</b>` : ''}</span></div>` : ''}
          ${r.loadAssumed && r.loadNow > 0 && r.metric === 'volume' ? `<p class="rc-note" id="rc-bw-note">${assumedBwNote('Load moved')}</p>` : ''}
          ${kcal > 0 ? `<div class="rc-kcal"><span>Calories burned</span><span class="rc-fv">about ${kcal} cal <i class="rc-dim">· estimate</i></span></div>` : ''}
          <div><span>Time</span><span class="rc-fv">${mins} min${timeLine ? ` <i class="rc-dim">${timeLine}</i>` : ''}</span></div>
          ${past ? '' : `<div><span>Next up</span><span class="rc-fv">${next.name} · ${next.label}</span></div>`}
        </div>

        ${past ? '' : feedbackHtml(r, entry)}
        ${past ? '' : '<button class="complete-btn" onclick="FORGE.finishAndGoHome()">Done <i class="ti ti-check"></i></button>'}
      </div>
    `;
  }

  // The log entry behind a calendar entry, or null (manual marks and rest
  // days have none).
  function logForEntry(c) {
    if (!c || c.manual || !c.dayId || c.dayId === 'rest') return null;
    return [].concat(Store.getLogs()[c.dayId] || []).find(l => l.completedAt === c.completedAt) || null;
  }

  // Calendar → day sheet → a logged workout → its recap (v0.35).
  function openRecap(uid) {
    const c = Store.getCompletedDays().find(x => entryUid(x) === uid);
    const entry = logForEntry(c);
    if (!entry) return;
    const back = state._sheetDate;
    const panel = document.getElementById('info-panel');
    document.getElementById('info-panel-content').innerHTML = `
      ${back ? `<button class="rc-back" onclick="FORGE.openDaySheet('${back}')"><i class="ti ti-chevron-left"></i> Back</button>` : ''}
      ${recapHtml(entry, true)}
    `;
    if (panel) panel.scrollTop = 0;
    showPanel('info-panel');
  }

  function finishAndGoHome() {
    leaveRecap();
    renderTab('home');
  }
  function leaveRecap() {
    if (!document.getElementById('pr-overlay') || !document.getElementById('pr-overlay').classList.contains('active')) {
      fxTimers.forEach(clearTimeout); fxTimers = [];   // v0.57: no hiss after Done
    }
    resetWorkoutState();
  }

  function resetWorkoutState() {
    state.swapDone = null;
    state.pickedDayId = null;      // the swap applies to one session, not forever
    state.countsAsSlot = null;
    state.workoutActive = false;
    state.workoutPhase = 'overview';
    state.currentExerciseIndex = 0;
    state.currentSetIndex = 0;
    state.activeWorkoutLog = null;
    state.workoutStartTime = null;
    state.recapEntry = null;
    state.angle = null;
    stopTimer();
    stopStopwatch();
    persistWorkoutState();
  }

  // ===== STORAGE =====
  // Returns true only when the workout is in the log. The calendar mark
  // follows; the log is the record that counts.
  // at (v0.61.3): when it was finished, for a workout left open. Otherwise now.
  function saveWorkoutToStorage(at) {
    const logs = Store.getLogs();
    if (Store.locked.logs === true) return false;   // unreadable and couldn't be copied aside
    const end = at || Date.now();
    const completedAt = new Date(end).toISOString();
    const { away, ...live } = state.activeWorkoutLog;
    const durationMin = state.workoutStartTime ? Math.round(workoutMs(state.workoutStartTime, end, away) / 60000) : 0;
    // moreSets (Add a set, v0.39) only steers the screen during the session;
    // the sets that were done are in `sets`, so it isn't saved.
    const logEntry = {
      ...live,
      // v0.55: the coaching choices (coach, coachDown, fewerSets) are session-only too.
      // v0.66: so is the key; the saved order is the order it was done in.
      exercises: live.exercises.map(({ key, skipped, moreSets, fewerSets, coach, coachDown, ...rest }) =>
        // v0.60: only an accepted new weight is kept, so the next opening weight can follow it.
        // v0.69.3: and a rebuild on fewer reps, so it isn't read as a third drop.
        (coach && coach.take && (!coach.bwReps || coach.kind === 'fewer') && rest.sets && rest.sets.length ? { ...rest, coached: { kind: coach.kind, w: coach.w } }
          // v0.61.3: skipped on purpose, so the recap doesn't call the workout ended early.
          : !rest.sets.length && skipped ? { ...rest, skipped: true } : rest)),
      completedAt: completedAt,
      durationMin: durationMin
    };
    // v0.57: the body weight on the day, for the calories estimate.
    const bwNow = bwGiven(Store.getSettings());
    if (bwNow > 0) logEntry.bw = bwNow;

    // The session's start time is its identity (v0.52): a workout already in
    // the log is never added twice, whatever tapped Complete.
    if (state.workoutStartTime) logEntry.startedAt = state.workoutStartTime;
    const list = logs[state.activeWorkoutLog.dayId] || [];
    const dup = logEntry.startedAt ? list.find(l => l && l.startedAt === logEntry.startedAt) : null;
    if (dup) {
      if (addLaterSets(dup, logEntry.exercises) && !Store.saveLogs(logs)) return false;
      state.recapEntry = dup;
      return true;
    }
    logs[state.activeWorkoutLog.dayId] = list.concat([logEntry]);
    if (!Store.saveLogs(logs)) return false;
    saveToday(state.activeWorkoutLog.dayId, {});   // v0.70: Just today is over
    state.recapEntry = logEntry;   // the recap reads this (v0.35)
    if (!(Store.get('preRestore') || {}).unfinished) Store.remove('preRestore');   // undoableRestore()

    // Save completed day for calendar. Keyed by timestamp, not date, so a
    // second session the same day sits alongside the first instead of over it.
    const completed = Store.getCompletedDays();
    const day = dayById(state.activeWorkoutLog.dayId) || nextDay();
    completed.push({
      date: localDateOf(workoutDay(logEntry)),
      type: day.type,
      dayId: day.id,
      size: state.activeWorkoutLog.size || 'normal',
      completedAt: completedAt,
      slotId: state.activeWorkoutLog.slotId !== undefined ? state.activeWorkoutLog.slotId : day.id
    });
    completed.sort((a, b) => (sortKey(a) < sortKey(b) ? -1 : 1));
    Store.set('completedDays', completed);
    return true;
  }

  // v0.69.3: a finished workout that was open again, with sets done since. They
  // used to be dropped without a word; now they join the workout in the log.
  // Only sets from after it was finished: anything older was changed or deleted
  // before then. Returns how many were added.
  function addLaterSets(entry, exercises) {
    const done = Date.parse(entry.completedAt) || 0, taken = [];
    let n = 0;
    exercises.forEach(x => {
      let to = entry.exercises.find(y => y && y.id === x.id && !taken.includes(y));
      if (to) taken.push(to);
      const have = to ? to.sets : [];
      const later = x.sets.filter(y => y.timestamp > done && !have.some(z => z && z.timestamp === y.timestamp));
      if (!later.length) return;
      n += later.length;
      if (!to) { to = { ...x, sets: [] }; taken.push(to); entry.exercises.push(to); }
      to.sets = to.sets.concat(later);
      delete to.skipped;
      if (x.completed) to.completed = true;
    });
    return n;
  }

  // ===== PR TRACKING =====
  // ===== PERSONAL RECORDS =====
  // The record is the heaviest set you actually performed. e1RM rides along as
  // a secondary number, and only where the formula holds. Epley is reliable to
  // about 10 reps; past 12 it inflates badly enough that a high-rep accessory
  // set could outrank a heavy single, so above that we do not print it.
  const E1RM_REP_LIMIT = 12;

  function e1rmOf(weight, reps) {
    if (!weight || !reps || reps > E1RM_REP_LIMIT) return null;
    return FORGE_DATA.calculateE1RM(weight, reps);
  }

  // Bodyweight exercises have no external load, so ranking them by weight
  // produced a phantom "252 lb" pike push-up. They are scored on reps instead.
  function prModeOf(ex) {
    if (!ex) return 'weight';
    if (ex.far) return 'far';
    if (ex.trackMode === 'time') return 'time';
    if (ex.weightMode === 'bw') return 'reps';
    return 'weight';
  }

  // One-time reshape of records written by the old scheme, using the exercise
  // definitions to spot the bodyweight ones whose stored weight was never real.
  function migratePRs() {
    const prs = Store.getPRs();
    const byId = {};
    allMoveDefs().forEach(ex => { byId[ex.id] = ex; });

    let changed = false;
    Object.keys(prs).forEach(id => {
      const pr = prs[id];
      if (pr.prVersion >= 2) return;
      const mode = pr.isTime ? 'time' : prModeOf(byId[id]);
      const next = { name: pr.name, mode: mode, date: pr.date, prVersion: 2 };

      if (mode === 'time') {
        next.bestTime = pr.bestTime || 0;
        next.isTime = true;
      } else if (mode === 'reps') {
        // The old weight field was bodyweight, not load. Only the reps survive.
        next.bestReps = pr.reps || 0;
      } else {
        const ex = byId[id];
        next.weight = pr.weight || 0;
        next.reps = pr.reps || 0;
        next.weightMode = ex ? ex.weightMode : 'free';
        // Old records stored total load with no memory of what was typed.
        // Recover it so weighted dips read BW+25, not 205.
        if (next.weightMode === 'bw-plus') {
          next.entered = Math.max(0, next.weight - state.bodyWeight);
        } else if (next.weightMode === 'bw-minus') {
          next.entered = Math.max(0, state.bodyWeight - next.weight);
        } else {
          next.entered = next.weight;
        }
        next.e1rm = e1rmOf(next.weight, next.reps);
      }
      prs[id] = next;
      changed = true;
    });
    if (changed) Store.savePRs(prs);
  }

  // v0.61.3: a move that starts on plain body weight (push-ups and the like)
  // holds two records: the most reps with nothing added, and the best set with
  // weight added or assist. They were kept in one place, so either kind wiped
  // the other. The one set last is prs[id], as before; the other kind rides
  // inside it as prs[id].other. Dips and pull-ups rank everything on one scale
  // (body weight is BW+0), so they have one record, like every other move.
  function twoRecords(ex) { return isBwMove(ex) && bwZeroMode(ex) === 'bw'; }
  function recIn(pr, mode) {
    return !pr ? null : pr.mode === mode ? pr : pr.other && pr.other.mode === mode ? pr.other : null;
  }
  function recsOf(pr) { return !pr ? [] : pr.other ? [pr, pr.other] : [pr]; }
  // rec becomes the move's record of its kind; one of the other kind is kept.
  function putRec(prs, ex, rec) {
    const cur = prs[ex.id];
    const other = twoRecords(ex) ? recIn(cur, rec.mode === 'reps' ? 'weight' : 'reps') : null;
    prs[ex.id] = other ? Object.assign({}, rec, { other: bare(other) }) : bare(rec);
  }
  function bare(rec) { const { other, ...r } = rec; return r; }
  // The wiped half is still in the logged sets of most phones: put it back.
  // Runs on every launch and after a restore, writes only when one is missing.
  function restoreSecondRecords() {
    const logs = Store.getLogs(), prs = Store.getPRs();
    const two = {}, seen = {};
    let changed = false;
    Object.keys(prs).forEach(id => {
      const ex = exDef(id);
      if (!ex || !twoRecords(ex)) return;
      two[id] = ex;
      // "BW+0 x 12" is a plain record written the old way.
      const w = recIn(prs[id], 'weight'), r = recIn(prs[id], 'reps');
      if (!w || addedLoad(w) !== 0) return;
      const plain = { name: w.name, mode: 'reps', bestReps: w.reps || 0, date: w.date, prVersion: 3 };
      prs[id] = bare(r && !recBetter(plain, r) ? r : plain);
      changed = true;
    });
    if (changed) Store.savePRs(prs);
    Object.keys(logs).forEach(d => [].concat(logs[d] || []).forEach(e => ((e && e.exercises) || []).forEach(x => {
      const ex = x && Array.isArray(x.sets) ? two[x.id] : null;
      if (!ex) return;
      ['reps', 'weight'].forEach(m => { if (!recIn(prs[x.id], m) && x.sets.some(set => recordOfSet(set, ex, m))) seen[x.id] = true; });
    })));
    const ids = Object.keys(seen);
    if (ids.length) rebuildRecords(ids, true);
  }

  // Where a set sits on one bodyweight scale: BW-80 is -80, BW+0 is 0, BW+25
  // is 25. Ranking BW+/BW- moves by total load broke when bodyweight changed:
  // BW-100 at 222 lb (122 total) outranked BW-80 at 185 lb (105 total).
  function addedLoad(rec) {
    if (!rec) return 0;
    if (rec.weightMode === 'bw-plus') return rec.entered || 0;
    if (rec.weightMode === 'bw-minus') return -(rec.entered || 0);
    return rec.weight || 0;
  }

  // The BW+ / BW- toggle used to reset to the data.js default every session.
  // The pick is now saved per exercise and applied everywhere that id appears.
  // v0.49: bodyweight moves log one signed number (0 = body weight, above
  // is added weight, below is assistance), and the sign picks BW / BW+ /
  // BW- when the set is saved. The Free option is gone from those moves: a
  // saved Free pick (the toggle never came back after tapping it) goes back
  // to the signed number. Sets already logged as Free stay as typed.
  function applyBwModes() {
    const settings = Store.getSettings();
    const modes = settings.bwModes || {};
    const freed = [];
    allMoveDefs().forEach(ex => {
      if (ex.baseMode === undefined) ex.baseMode = ex.weightMode;
      const pick = modes[ex.id];
      if (!pick) { ex.weightMode = ex.baseMode; return; }   // v0.61.3: Clear all data took the pick with it
      if (isBwBase(ex) && !/^bw/.test(pick)) { freed.push(ex.id); return; }
      ex.weightMode = pick;
    });
    if (freed.length) {
      freed.forEach(id => { delete modes[id]; });
      settings.bwModes = modes;
      Store.saveSettings(settings);
      // A record set in Free mode ranked as added weight ("100 lb" beat
      // BW+25 for good). Rebuilt from the logged sets on the BW scale.
      rebuildRecords(freed);
    }
  }
  function isBwBase(ex) { return !!ex && /^bw/.test(ex.baseMode || ex.weightMode); }
  // A bodyweight move that logs reps against a load (not a timed hold).
  function isBwMove(ex) { return isBwBase(ex) && ex.trackMode !== 'time' && !ex.timed; }
  // v0.57.2 (Jonny, Dec 20): push-ups can be logged Standard, Incline (hands
  // up on a bench or box, easier) or Decline (feet up on a bench, harder). An
  // incline or decline set is its own scale: it never sets a record, never
  // counts toward the standard step-up or stall checks, and never sits on the
  // history chart beside standard push-ups. It is saved, shown and labeled.
  function inclineOk(ex) { return !!ex && !!(MOVES[ex.id] || {}).incline && isBwMove(ex); }
  function angleOf(set) { return set && set.incline ? 'incline' : set && set.decline ? 'decline' : ''; }
  const ANGLES = [['', 'Standard'], ['incline', 'Incline'], ['decline', 'Decline']];
  function inclineKey(ex, log) { return (log ? log.key : ex.id) + ':' + (log ? log.sets.length : 0) + ':' + state.editingSetIndex; }
  // The angle picked for the set being logged now ('' = standard).
  function angleNow(ex, log) { return inclineOk(ex) && state.angle && state.angle.at === inclineKey(ex, log) ? state.angle.v : ''; }
  function angleHelp(v) {
    return v === 'incline' ? 'Hands up on a bench or box: easier. Tracked on its own, not a record.'
      : v === 'decline' ? 'Feet up on a bench: harder. Tracked on its own, not a record.'
      : 'Incline is easier, Decline is harder.';
  }
  function angleButtons(v) {
    return ANGLES.map(([k, l]) => `<button type="button" class="angle-btn${k === v ? ' on' : ''}" data-a="${k}" aria-pressed="${k === v}" onpointerdown="event.preventDefault()" onclick="FORGE.pickAngle('${k}')">${l}</button>`).join('');
  }
  function pickAngle(v) {
    const ex = activeExercises()[state.currentExerciseIndex];
    const log = state.activeWorkoutLog && state.activeWorkoutLog.exercises[state.currentExerciseIndex];
    if (!inclineOk(ex) || !log) return;
    v = v === 'incline' || v === 'decline' ? v : '';
    state.angle = { at: inclineKey(ex, log), v: v };
    // Repaint in place, so the reps box keeps what was typed.
    const pick = document.getElementById('angle-pick');
    if (pick) pick.innerHTML = angleButtons(v);
    const help = document.getElementById('angle-help');
    if (help) help.textContent = angleHelp(v);
  }
  // What 0 saves as: plain BW on moves that start there, BW+0 on the ones
  // the program starts on BW+ (dips, pull-ups), as before.
  function bwZeroMode(ex) { return (ex.baseMode || ex.weightMode) === 'bw' ? 'bw' : 'bw-plus'; }
  // A logged set as the signed number. A Free set (old data) has no sign:
  // its number comes back and a sign must be picked before it saves again.
  function bwStartOf(set) {
    const x = readSetLb(set);
    if (x.form === 'signed') return { mag: Math.abs(x.add), sign: Math.sign(x.add), pending: false };
    if (x.form === 'free' || x.form === 'pair') return { mag: x.load || 0, sign: 0, pending: (x.load || 0) > 0 };
    return { mag: 0, sign: 0, pending: false };
  }
  function bwTexts(b, shown) {
    const unit = wUnit();
    const n = Math.abs(parseFloat(shown) || 0);   // a typed -20 is 20 of assist (v0.61.3)
    if (n <= 0) return { label: 'Load · ' + unit, readout: 'Body Weight', need: false };
    if (b.pending || !b.sign) return { label: 'Load · ' + unit, readout: 'Added or assist?', need: true };
    return b.sign > 0
      ? { label: 'Added · ' + unit, readout: `BW + ${fmtLoad(n)} ${unit}`, need: false }
      : { label: 'Assist · ' + unit, readout: `BW \u2212 ${fmtLoad(n)} ${unit}`, need: false };
  }
  // Repaint the label, readout and sign buttons in place (no re-render, so
  // the reps box keeps what was typed).
  function bwRefresh(flash) {
    const input = document.getElementById('weight-input');
    const b = state.bw;
    if (!input || !b) return;
    const t = bwTexts(b, input.value);
    const lab = document.getElementById('bw-label');
    const out = document.getElementById('bw-readout');
    const signs = document.getElementById('bw-sign');
    if (lab) lab.textContent = t.label;
    if (out) { out.textContent = t.readout; out.classList.toggle('need', t.need); out.classList.toggle('flash', !!flash && t.need); }
    if (signs) {
      const was = signs.hidden;
      // v0.49.1: once picked, the row stays (the pick lit) until the number
      // goes back to 0 or is typed again. Hiding it moved the reps row up
      // under the finger, and the same tap hit +1.
      signs.hidden = !(t.need || (b.picked && (parseFloat(input.value) || 0) > 0));
      signs.classList.toggle('need', t.need);
      signs.querySelectorAll('.bw-sign-btn').forEach(btn =>
        btn.classList.toggle('on', !t.need && Number(btn.dataset.s) === b.sign));
      // With the keyboard up the buttons could sit under it. Bring them into
      // view the moment they appear.
      if (was && !signs.hidden && signs.scrollIntoView) signs.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }
  function bwTyped() {
    const input = document.getElementById('weight-input');
    if (!input || !state.bw) return;
    const n = parseFloat(input.value) || 0;
    state.bw.sign = n < 0 ? -1 : 0;   // v0.61.3: the minus says it's assist
    state.bw.pending = n > 0;
    state.bw.picked = false;
    bwRefresh();
  }
  function bwPickSign(sign) {
    const input = document.getElementById('weight-input');
    if (!input || !state.bw || !((parseFloat(input.value) || 0) > 0)) return;
    state.bw.sign = sign > 0 ? 1 : -1;
    state.bw.pending = false;
    state.bw.picked = true;
    bwRefresh();
    // The buttons act on touch-down (v0.49.1), before the keyboard closes and
    // the page jumps under the finger. Close it now that the number is done.
    if (document.activeElement === input) input.blur();
  }
  // At save: refuse a typed number with no sign, else set the move's mode
  // from the sign (kept per move, as the old toggle was). false = not saved.
  function bwCommit(ex) {
    const input = document.getElementById('weight-input');
    const b = state.bw;
    if (!input || !b) return true;
    let n = parseFloat(input.value) || 0;
    if (n < 0) { n = -n; input.value = n; b.sign = -1; b.pending = false; }   // it would have saved as "BW+-20"
    if (n > 0 && (b.pending || !b.sign)) { bwRefresh(true); return false; }
    const mode = n > 0 ? (b.sign > 0 ? 'bw-plus' : 'bw-minus') : bwZeroMode(ex);
    if (ex.weightMode !== mode) {
      ex.weightMode = mode;
      const s = Store.getSettings();
      s.bwModes = Object.assign({}, s.bwModes, { [ex.id]: mode });
      Store.saveSettings(s);
      applyBwModes();
      ex.weightMode = mode;   // also when a full phone couldn't keep the pick
    }
    return true;
  }

  // Records migrated from v1 never knew a set was assisted, so every assisted
  // pull-up and dip came out as BW+0. Rebuild those records from the logged
  // sets, whose display text ("BW-60 x 5") still says what was typed.
  // Runs once per record: rebuilt and newly set records carry prVersion 3.
  function rebuildBwPRs() {
    const prs = Store.getPRs();
    const logs = Store.getLogs();
    const best = {}, signed = {};
    Object.keys(logs).forEach(dayId => {
      [].concat(logs[dayId] || []).forEach(entry => {
        (entry.exercises || []).forEach(exLog => {
          const cur = prs[exLog.id];
          if (cur && cur.prVersion >= 3) return;
          (exLog.sets || []).forEach(set => {
            if (angleOf(set)) return;
            const d = String(set.display || '');
            const m = /^BW([+-])(\d+(?:\.\d+)?)\s/.exec(d);
            const plain = /^BW \u00d7/.test(d);
            const reps = parseInt(set.reps) || 0;
            if ((!m && !plain) || reps <= 0) return;
            if (m) signed[exLog.id] = true;
            const rec = {
              name: exLog.name, mode: 'weight',
              weightMode: m && m[1] === '-' ? 'bw-minus' : 'bw-plus',
              entered: m ? parseFloat(m[2]) : 0,
              weight: set.weight || 0, reps: reps,
              date: set.timestamp ? new Date(set.timestamp).toISOString() : entry.date
            };
            const b = best[exLog.id];
            if (!b || addedLoad(rec) > addedLoad(b) ||
                (addedLoad(rec) === addedLoad(b) && reps > b.reps)) best[exLog.id] = rec;
          });
        });
      });
    });
    // Only moves logged with BW+ or BW- at least once. Plain "BW x 8" sets on
    // pike push-ups and the like stay reps records.
    const ids = Object.keys(best).filter(id => signed[id]);
    // Seed the saved toggle from the record, so the first session after this
    // fix opens on BW- instead of BW+ (a missed tap there logs BW+60 as a PR).
    const settings = Store.getSettings();
    settings.bwModes = settings.bwModes || {};
    ids.forEach(id => {
      const r = best[id];
      r.e1rm = e1rmOf(r.weight, r.reps);
      r.prVersion = 3;
      const ex = exDef(id);
      if (ex) putRec(prs, ex, r); else prs[id] = r;
      if (!settings.bwModes[id]) settings.bwModes[id] = r.weightMode;
    });
    if (ids.length) {
      Store.savePRs(prs);
      Store.saveSettings(settings);
      applyBwModes();
    }
  }

  // ===== RECORDS WORKED OUT AGAIN FROM THE LOG (v0.34) =====
  // Records used to only go up, so a typo (315 for 135) stayed the record even
  // after the set was fixed. When a set is edited or a workout is deleted, the
  // record for each move it touched is worked out again from every logged set,
  // the session in progress included. Moves that weren't touched are left alone.
  function recBetter(a, b) {
    if (!a) return false;
    if (!b) return true;
    if (a.mode === 'far') return farBetter(a, b);
    if (a.mode === 'time') return (a.bestTime || 0) > (b.bestTime || 0);
    if (a.mode === 'reps') return (a.bestReps || 0) > (b.bestReps || 0);
    const da = addedLoad(a), db = addedLoad(b);
    if (da !== db) return da > db;
    if (typeof a.secs === 'number') return typeof b.secs === 'number' && a.secs > b.secs;
    return (a.reps || 0) > (b.reps || 0);
  }

  // One logged set as a record, by the same rules checkAndUpdatePR uses when
  // the set is saved. null = this set can't be a record for this move.
  function recordOfSet(set, ex, mode) {
    if (!set || set.cardio || angleOf(set)) return null;   // v0.57.2: incline and decline are never a record
    if (mode === 'far' || set.far) return mode === 'far' ? farRecord(set, ex) : null;
    // Stored lb whatever the units setting (v0.48; readSet gave a record kg
    // numbers when rebuilt on kg).
    const x = readSetLb(set);
    const timed = typeof set.secs === 'number';
    const reps = timed ? 0 : parseInt(set.reps) || 0;
    if (timed ? set.secs <= 0 : reps <= 0) return null;
    const date = set.timestamp ? new Date(set.timestamp).toISOString() : new Date().toISOString();
    if (mode === 'time') return x.form === 'time' ? { name: ex.name, mode: 'time', bestTime: x.secs, isTime: true, date: date, prVersion: 2 } : null;
    const two = twoRecords(ex);
    const plain = x.form === 'bw' || (two && x.form === 'signed' && !x.add);
    if (mode === 'reps') return plain ? { name: ex.name, mode: 'reps', bestReps: reps, date: date, prVersion: 3 } : null;
    const weight = Number(set.weight) || 0;
    if (weight <= 0) return null;   // no load, no record (a 0 lb back extension)
    if (two && plain) return null;   // v0.61.3: that one is a reps record
    const onBwScale = two || ex.weightMode === 'bw-plus' || ex.weightMode === 'bw-minus';
    let weightMode = 'free', entered;
    if (onBwScale) {
      if (x.form === 'signed') { weightMode = x.add < 0 ? 'bw-minus' : 'bw-plus'; entered = Math.abs(x.add); }
      else if (x.form === 'bw') { weightMode = 'bw-plus'; entered = 0; }   // unassisted counts as BW+0
      else return null;
    } else {
      if (x.form !== 'free' && x.form !== 'pair') return null;
      entered = x.load;
    }
    const rec = { name: ex.name, mode: 'weight', weight: weight, entered: entered, weightMode: weightMode,
                  reps: reps, e1rm: timed ? null : e1rmOf(weight, reps), date: date, prVersion: 3 };
    if (timed) rec.secs = set.secs;
    if (x.form === 'pair') rec.perHand = true;
    return rec;
  }

  // raiseOnly (v0.61.1): keep the record there is unless a logged set beats it.
  function rebuildRecords(ids, raiseOnly) {
    const logs = Store.getLogs();
    const sessions = [];
    Object.keys(logs).forEach(d => [].concat(logs[d] || []).forEach(e => sessions.push(e)));
    if (state.activeWorkoutLog) sessions.push(state.activeWorkoutLog);
    const prs = Store.getPRs();
    let changed = false;
    Array.from(new Set(ids)).forEach(id => {
      const ex = exDef(id);
      if (!ex || isCardio(ex)) return;
      // v0.61.3: both kinds on a move that holds two, whatever the move is set
      // to now. The kind it is set to goes on top.
      const mode = prModeOf(ex);
      const modes = twoRecords(ex) ? [mode === 'reps' ? 'weight' : 'reps', mode] : [mode];
      const was = prs[id];
      delete prs[id];
      modes.forEach(m => {
        let best = !raiseOnly ? null : twoRecords(ex) ? recIn(was, m) : was || null;
        sessions.forEach(entry => (entry.exercises || []).forEach(exLog => {
          if (!exLog || exLog.id !== id || !Array.isArray(exLog.sets)) return;
          exLog.sets.forEach(set => {
            const rec = recordOfSet(set, ex, m);
            if (rec && recBetter(rec, best)) best = rec;
          });
        }));
        if (best) putRec(prs, ex, best);
      });
      changed = true;
    });
    if (changed) Store.savePRs(prs);
  }

  // secs: a timed carry set (v0.48). Heavier wins; at the same load, longer
  // wins, but only against another timed set (an old rep-logged record holds).
  function checkAndUpdatePR(exerciseId, exerciseName, weight, reps, entered, ex, secs) {
    const timed = typeof secs === 'number';
    const prs = Store.getPRs();
    const mode = prModeOf(ex);
    const now = new Date().toISOString();

    if (mode === 'reps') {
      const prev = recIn(prs[exerciseId], 'reps');
      const isFirst = !prev || prev.bestReps === undefined;
      if (isFirst || reps > prev.bestReps) {
        putRec(prs, ex, {
          name: exerciseName, mode: 'reps', bestReps: reps,
          date: now, prVersion: 3
        });
        Store.savePRs(prs);
        return isFirst ? false : prev;   // first entry records silently; a beaten record is handed back
      }
      return false;
    }

    const prev = ex && twoRecords(ex) ? recIn(prs[exerciseId], 'weight') : prs[exerciseId];
    const isFirst = !prev || prev.weight === undefined;
    const now_ = addedLoad({ weightMode: ex ? ex.weightMode : 'free', entered: entered, weight: weight });
    const was_ = isFirst ? 0 : addedLoad(prev);
    const beaten = !isFirst && (
      now_ > was_ ||
      (now_ === was_ && (timed ? typeof prev.secs === 'number' && secs > prev.secs : reps > prev.reps))
    );

    if (isFirst || beaten) {
      const rec = {
        name: exerciseName, mode: 'weight',
        weight: weight,
        entered: (entered === null || entered === undefined) ? weight : entered,
        weightMode: ex ? ex.weightMode : 'free',
        reps: reps,
        e1rm: timed ? null : e1rmOf(weight, reps),
        date: now, prVersion: 3,
        ...(timed ? { secs: secs } : {}),
        ...(isPaired(ex) ? { perHand: true } : {})
      };
      if (ex) putRec(prs, ex, rec); else prs[exerciseId] = rec;
      Store.savePRs(prs);
      return isFirst ? false : prev;   // first entry records silently; a beaten record is handed back
    }
    return false;
  }

  // How a record reads on screen. BW+45 x 6 rather than 225 x 6, because the
  // second one says you dipped two plates of external load.
  function prSetDisplay(pr) {
    if (!pr) return '';
    if (pr.mode === 'far') return farLabel(pr);
    if (pr.mode === 'reps') return `BW \u00d7 ${pr.bestReps}`;
    const raw = (pr.entered !== undefined && pr.entered !== null) ? pr.entered : pr.weight;
    const shown = isKg() && typeof raw === 'number' ? fmtLoad(shownW(raw)) : raw;
    if (typeof pr.secs === 'number') return `${pr.perHand ? '2\u00d7' : ''}${shown} \u00b7 ${pr.secs}s`;
    if (pr.weightMode === 'bw-plus') return `BW+${shown} \u00d7 ${pr.reps}`;
    if (pr.weightMode === 'bw-minus') return `BW-${shown} \u00d7 ${pr.reps}`;
    if (pr.perHand) return pairDisplay(shown, pr.reps);
    return `${shown} \u00d7 ${pr.reps}`;
  }

  // v0.61.3: the workout screen's Best set card is about ten characters wide.
  // A longer record goes to two lines, split before the reps, never cut off.
  function bestSetHtml(text) {
    return String(text).split(/ (?=[\u00d7\u00b7] )/).map(t => `<span class="nowrap">${t}</span>`).join(' ');
  }

  // mode (v0.61.3): the kind to show first, where the move has two.
  function getPR(exerciseId, mode) {
    const all = Store.getPRs()[exerciseId];
    const pr = recIn(all, mode) || all;
    if (!pr) return null;
    if (pr.mode === 'time' || pr.isTime) return null;
    return {
      display: prSetDisplay(pr),
      e1rm: pr.e1rm || null,
      detail: new Date(pr.date).toLocaleDateString()
    };
  }

  // ===== PROGRESSION (v0.52; suggest-only since v0.55) =====
  // What a move's first set opens on, and what FORGE offers to change.
  // v0.55 (Jonny, Dec 19): FORGE never changes a number on its own. It opens
  // on last time and suggests; nothing moves unless the lifter taps to accept.
  //   1. Same range as last time: last time's working weight (the weight most
  //      sets used, the heavier on a tie, so a tired drop set at the end can't
  //      start you lighter), and the reps the first set at that weight got
  //      (kept inside today's range). Beat it.
  //   2. Suggest up (ACSM 2009 "2-for-2"): the last two sessions of the move
  //      at today's reps, on any workout day, used that same working weight,
  //      each with at least the sets the program asks for, every one at the top
  //      of the range. A pop-up offers one loadable step up, reps back to the
  //      bottom. v0.70.2: sessions at other reps in between are left out, so a
  //      lighter day no longer hides two good heavy ones. See upSessionsOf().
  //   3. A different rep range (a goal switch, or a move done on another day
  //      with other reps): the weight is worked out from last time with the
  //      Epley estimate, rounded down to a loadable weight, reps at the bottom.
  //      Nothing is suggested that session.
  //   4. Suggest a deload: 3 sessions at the same working weight, fewer reps
  //      from one to the next, twice. A pop-up offers the loadable weight
  //      nearest 10% off, at least one step down, and says how much that is.
  //      v0.66.2: a stall is reps down two sessions in a row, not steady ones.
  //      Steady sessions in range get a nudge up instead (steadyNudge).
  //   5. Suggest down, after working set 2 (coachAfterSecondSet): both sets came
  //      in 2 or more reps under the range. Offers lighter, fewer reps or one less set.
  //   6. After an easy day (v0.68.1, Jonny Dec 27): last time was clearly lighter
  //      than the time before, so before set 1 FORGE asks whether to go back to
  //      the weight from before it. See backAfterEasy().
  // Gone in v0.55: the time-off cut (-10% after 2 weeks, -20% after 4), the
  // automatic +5 after one good session, and the automatic stall deload. A
  // lifter coming back opens on their own numbers and is welcomed instead.
  // Loadable (v0.55): a barbell is the bar plus pairs of the smallest plate
  // (Settings, 5 lb or 2.5 kg by default), so 45, 55, 65 on lb; everything
  // else moves 5 lb (2.5 kg). A typed weight stays exactly as typed; only a
  // suggested change rounds.
  // Dips and pull-ups (moves that start on BW+) get the same rules on the
  // added weight, assist counting as negative. No deload, and no lighter
  // suggestion below body weight. Other bodyweight moves get reps only.
  // v0.60, the top set (Jonny, Dec 21): someone who opens heavy and backs off
  // (one pull-up set at 40 assist, three at 60) opens on the 40, not on the
  // weight most sets used. See topSetPlan(). Straight sets read as before.
  // Every number the rule uses is in PROGRESSION, so it can change in one place.
  // Fast moves: the reps stay few, so nothing asks to beat them (v0.70.5).
  const SPEED_MOVES = new Set(['explosive-pushup', 'broad-jump']);
  const PROGRESSION = {
    topWindow: 3, topHits: 2,        // v0.60: the heaviest weight hit in 2 of the last 3 sessions
    stepLb: 5, stepKg: 2.5,          // dumbbells, machines, cables, added weight
    inferSlack: 2,                   // old logs have no range: reps this far outside it mean it changed
    epleyCap: 12,
    moreReps: 0.9,                   // v0.70.5: room left when a new rep range asks for more reps than last time
    upSessions: 2,                   // v0.55: ACSM 2009, two sessions in a row
    mixedDays: 28,                   // v0.70.2: only other reps for longer than this: one session at the old weight before a step up
    bwAddMaxReps: 8,                 // v0.55: dips and pull-ups at body weight on a power day add weight when the range tops out here or lower, else one more rep
    stallSessions: 3, deload: 0.9,   // v0.53
    bigDrop: 0.15, fewer: 0.7,       // v0.69.3: a rebuild more than 15% lighter is fewer reps at the same weight instead
    easy: 0.9, easyDays: 28,         // v0.68.1: 10% or more lighter than a session up to 4 weeks before it is an easy day
    noSessions: 3                    // v0.61.1: a No to a step up or a deload holds this many workouts of the move
  };

  // ----- Loadable weights (v0.55) -----
  // The smallest plate, per unit: the lightest plate owned in pairs.
  const SMALL_PLATES = { lb: [2.5, 5, 10], kg: [1.25, 2.5, 5] };
  const SMALL_PLATE_DEFAULT = { lb: 5, kg: 2.5 };
  function smallestPlate() {
    const u = wUnit();
    const s = Number((Store.getSettings().smallestPlate || {})[u]);
    return SMALL_PLATES[u].indexOf(s) >= 0 ? s : SMALL_PLATE_DEFAULT[u];
  }
  function setSmallestPlate(v) {
    const u = wUnit();
    if (SMALL_PLATES[u].indexOf(Number(v)) < 0) return;
    const settings = Store.getSettings();
    settings.smallestPlate = Object.assign({}, settings.smallestPlate, { [u]: Number(v) });
    Store.saveSettings(settings);
    // v0.55.1 (Jonny's phone check): change the row in place. A full redraw
    // jumped Settings to the top and lost anything typed but not saved.
    const row = document.getElementById('units-plate');
    if (row) {
      row.querySelectorAll('button').forEach((b, i) => {
        const on = SMALL_PLATES[u][i] === Number(v);
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', String(on));
      });
      const help = document.getElementById('units-plate-help');
      if (help) help.textContent = COACH_TEXT.plates.help(fmtLoad(2 * smallestPlate()), u, PLATE_SETS[u].bar, addStep());
    } else if (state.currentTab === 'settings') renderTab('settings');
    paintLines();
  }
  // A barbell move loaded with plates: equip says barbell (not the EZ bar,
  // whose weight varies), logged as one load.
  function isBarbell(ex) {
    const m = ex && typeof MOVES !== 'undefined' ? MOVES[ex.id] : null;
    return !!(m && Array.isArray(m.equip) && m.equip.indexOf('barbell') >= 0 && ex.weightMode === 'free' && !isPaired(ex));
  }
  // Moves you load with plates (v0.70.6): barbells, EZ bars and the machines with
  // plate pegs. The Plates button used to show on dumbbells and cables too, where
  // it put a whole barbell's weight in the box for one hand. The chest and
  // shoulder press machines are on the list because many gyms have both kinds.
  const PLATE_MOVES = new Set(['ez-skull-crusher', 'ez-reverse-curl', 'preacher-curl', 'leg-press', 'leg-press-calf-raise', 'hack-squat',
    'hip-thrust', 'tbar-row', 'seated-calf-raise', 'machine-chest-press', 'machine-shoulder-press']);
  function loadsPlates(ex) { return isBarbell(ex) || PLATE_MOVES.has(ex.id); }
  // ----- The EZ bar's own weight (v0.72) -----
  // EZ bars weigh anywhere from about 10 to 35 lb, so FORGE asks and never offers
  // a number. Kept as typed, with its unit ({ w: 21, unit: 'lb' }): the other unit
  // is worked out from that each time, so switching back and forth can't drift.
  const EZ_LIMITS = { lb: [5, 60], kg: [2.5, 27] };
  function usesEzBar(ex) {
    const m = ex && typeof MOVES !== 'undefined' ? MOVES[ex.id] : null;
    return !!(m && Array.isArray(m.equip) && m.equip.indexOf('ez-bar') >= 0);
  }
  // In the shown unit, or null where none is saved.
  function ezBar() {
    const b = Store.getSettings().ezBar;
    const lim = b && EZ_LIMITS[b.unit], w = b && Number(b.w);
    if (!lim || !(w >= lim[0] && w <= lim[1])) return null;
    return b.unit === wUnit() ? w : Math.round((isKg() ? w / LB_PER_KG : w * LB_PER_KG) * 10) / 10;
  }
  // The grid a move loads on, in the shown unit: base + k * step. v: the weight
  // it is on now. v0.69.3: a barbell move under the bar's own weight is on a
  // lighter or a fixed bar, and moves 5 lb (2.5 kg) like everything else. It
  // used to go straight to the bar, so a 20 lb wrist curl was told to try 45.
  // v0.72: an EZ bar move goes by the weight saved for that bar, but only from a
  // weight that bar can make. EZ bars with fixed weights and preacher machines go
  // up 5 lb (2.5 kg) as before.
  function loadGrid(ex, v) {
    const bar = PLATE_SETS[wUnit()].bar, pair = 2 * smallestPlate();
    if (isBarbell(ex) && !(v < bar - 1e-9)) return { base: bar, step: pair };
    const ez = usesEzBar(ex) ? ezBar() : null;
    if (ez !== null && v > ez - 0.05 && Math.abs(ez + Math.round((v - ez) / pair) * pair - v) < 0.051) return { base: ez, step: pair };
    return { base: 0, step: isKg() ? PROGRESSION.stepKg : PROGRESSION.stepLb };
  }
  const r2 = v => Math.round(v * 100) / 100;
  // The first loadable weight above v (shown unit).
  function loadUp(ex, v) {
    const g = loadGrid(ex, v);
    return r2(g.base + (Math.floor((v - g.base) / g.step + 1e-9) + 1) * g.step);
  }
  // The last loadable weight below v, or null (the empty bar, or nothing above 0).
  function loadDown(ex, v) {
    const g = loadGrid(ex, v);
    const k = Math.ceil((v - g.base) / g.step - 1e-9) - 1;
    const to = r2(g.base + k * g.step);
    return k >= 0 && to > 0 && to < v - 1e-9 ? to : null;
  }
  // The loadable weight at or below v, for a worked-out start (never under the bar).
  // from: the weight it was worked out from, which says if an EZ bar was loaded.
  function loadFloor(ex, v, from) {
    const g = loadGrid(ex, isBarbell(ex) ? undefined : from);   // under a barbell's own weight isn't asked about here
    const k = Math.floor((v - g.base) / g.step + 1e-9);
    if (k < 0) return Math.round(v * 2) / 2;   // under the bar: never rounds up (v0.55, Neon review)
    const to = r2(g.base + k * g.step);
    return to > 0 ? to : Math.round(v * 2) / 2;
  }
  // The loadable weight nearest v, for a deload from the weight `from`.
  function loadNearest(ex, v, from) {
    const g = loadGrid(ex, from);
    const k = Math.max(0, Math.round((v - g.base) / g.step));
    return r2(g.base + k * g.step);
  }
  // Added weight on dips and pull-ups moves in plain steps, through 0 into assist.
  function addStep() { return isKg() ? PROGRESSION.stepKg : PROGRESSION.stepLb; }
  function signedUp(v) { const s = addStep(); return r2((Math.floor(v / s + 1e-9) + 1) * s); }
  function signedDown(v) { const s = addStep(); return r2((Math.ceil(v / s - 1e-9) - 1) * s); }

  // Dips and pull-ups: bodyweight moves that start on BW+ and take added weight.
  function isAddedMove(ex) { return isBwMove(ex) && bwZeroMode(ex) === 'bw-plus'; }
  // A set's added weight in lb: + added, - assist, 0 body weight.
  // An old Free-mode set (v0.49 dropped Free on these moves) is on another
  // scale: NaN, so readSession() leaves it out.
  function signedLoadOf(set) {
    const x = readSetLb(set);
    return x.form === 'signed' || x.form === 'bw' ? x.add : NaN;
  }
  // How to read a set's load for coaching: 0 on bodyweight moves, the signed
  // added weight on dips and pull-ups, else the number typed.
  function loadReader(ex) {
    if (isAddedMove(ex)) return signedLoadOf;
    return ex.weightMode === 'bw' || isBwMove(ex) ? () => 0 : x => Number(enteredOf(x, ex)) || 0;
  }
  // How a coaching weight reads: "195 lb", "BW+25 lb", "Body weight".
  function coachW(ex, lb) {
    const unit = wUnit();
    const n = fmtLoad(shownW(Math.abs(lb)));
    if (isAddedMove(ex)) return lb > 0.01 ? `BW+${n} ${unit}` : lb < -0.01 ? `BW\u2212${n} ${unit}` : 'body weight';
    return `${fmtLoad(shownW(lb))} ${unit}`;
  }

  // "8-12" -> { lo: 8, hi: 12 }; "5" or "10 each side" -> { lo: 5, hi: 5 }.
  // Seconds, "to failure" and "max" have no range: null.
  function repRange(reps) {
    const t = String(reps == null ? '' : reps);
    if (/fail|max|\ds\b|sec/i.test(t) || farGoal(t)) return null;
    let m = /(\d+)\s*[-\u2013]\s*(\d+)/.exec(t);
    if (m) return { lo: +m[1], hi: Math.max(+m[1], +m[2]) };
    m = /(\d+)/.exec(t);
    return m ? { lo: +m[1], hi: +m[1] } : null;
  }

  // Every logged session of a move, on any day, oldest first: { at, exLog }.
  function moveSessions(exerciseId) {
    const out = [];
    const logs = Store.getLogs();
    Object.keys(logs).forEach(d => [].concat(logs[d] || []).forEach(entry => {
      const e = ((entry && entry.exercises) || []).find(x => x && x.id === exerciseId);
      if (!e || !Array.isArray(e.sets) || !e.sets.length) return;
      const t = Date.parse((entry && (entry.completedAt || entry.date)) || '');
      if (isFinite(t)) out.push({ at: t, day: d, exLog: e, rest: entry.rest || 'short' });   // v0.59: no mark = the timers before presets
    }));
    return out.sort((a, b) => a.at - b.at);
  }

  // The weight most of a session's sets used, the heavier on a tie (v0.55).
  // 15, 15, 15 then a tired 10 is 15; warm-ups at 95 and 135 before three
  // sets of 185 are 185.
  function workingLoad(sets, load) {
    const counts = [];
    sets.forEach(x => {
      const w = load(x);
      const c = counts.find(k => Math.abs(k.w - w) < 0.25);   // 184.97 is 185 (a kg round trip)
      if (c) c.n++; else counts.push({ w: w, n: 1 });
    });
    counts.sort((a, b) => b.n - a.n || b.w - a.w);
    return counts.length ? counts[0].w : 0;
  }

  // v0.70.5 (Jonny, Dec 29: "based off the data from all combined sets from the
  // previous workout"): someone who builds up, 185, 205, 225 for 5 and then 245
  // for 3, has no weight that most sets used, and the tie went to the heaviest,
  // the one they missed. When the heaviest of a tie came up 2 or more reps short,
  // set 1 opens on the heaviest of the others that got the reps.
  // One rep short is an ordinary day (his rule for easing in, v0.66.2).
  // { w, reps } or null. Only the opening weight: what counts as a step up, a
  // plateau or an easy day still reads the session as it was.
  function heldLoad(all, range, load, w) {
    const sets = (all || []).filter(x => x && !x.cardio && !angleOf(x) && (parseInt(x.reps) || 0) > 0 && isFinite(load(x)))
      .map(x => ({ w: load(x), reps: parseInt(x.reps) || 0 }));
    const at = v => sets.filter(x => Math.abs(x.w - v) < 0.25);
    if (at(w).some(x => x.reps > range.lo - 2)) return null;
    const hit = sets.filter(x => x.w < w - 0.25 && x.reps >= range.lo && at(x.w).length === at(w).length);
    if (!hit.length) return null;
    const best = Math.max(...hit.map(x => x.w));
    return { w: best, reps: hit.find(x => x.w === best).reps };
  }

  // One logged session of a move, read for coaching. null = no rep sets in it.
  //   w        the working weight (lb; signed added weight on dips and pull-ups)
  //   work     reps of each set at it, in order
  //   changed  it ran another range than today's: the logged target, or on
  //            logs from before v0.52, the best set's reps fall outside it
  //   inRange  for the 2-for-2 and stall checks: the logged target matches, or
  //            on old logs every set at the working weight fits the range
  // angle: read only the incline or decline sets (v0.57.2). By default they
  // are left out, so they never count toward a standard step up or a stall.
  function readSession(exLog, range, load, angle) {
    const sets = ((exLog && exLog.sets) || []).filter(x => x && !x.cardio && angleOf(x) === (angle || '') && (parseInt(x.reps) || 0) > 0 && isFinite(load(x)));
    if (!sets.length) return null;
    const w = workingLoad(sets, load);
    const work = sets.filter(x => Math.abs(load(x) - w) < 0.25).map(x => parseInt(x.reps) || 0);
    const best = Math.max(...work);
    const out = r => r < range.lo - PROGRESSION.inferSlack || r > range.hi + PROGRESSION.inferSlack;
    const was = repRange(exLog.target);
    const same = was ? (was.lo === range.lo && was.hi === range.hi) : null;
    return { w: w, work: work, best: best,
             changed: same !== null ? !same : out(best),
             inRange: same !== null ? same : !work.some(out) };
  }

  // ----- The top set (v0.60) -----
  // One session's standard sets with their loads (lb, signed on dips and
  // pull-ups), read for the opening weight. null = none, or it ran another
  // rep range (the logged target; on logs from before v0.52, no set near it).
  //   top     the heaviest weight that got the target reps (the bottom of the
  //           range or more), or null
  //   varied  not straight sets: it backed off after its heaviest set, or most
  //           sets were lighter than the heaviest
  function readTopSet(ex, exLog, range, load, added) {
    const sets = ((exLog && exLog.sets) || [])
      .filter(x => x && !x.cardio && !angleOf(x) && (parseInt(x.reps) || 0) > 0 && isFinite(load(x)))
      .map(x => ({ w: load(x), reps: parseInt(x.reps) || 0 }));
    if (!sets.length) return null;
    const was = repRange(exLog.target);
    if (was && (was.lo !== range.lo || was.hi !== range.hi)) return null;
    const near = r => !!was || r <= range.hi + PROGRESSION.inferSlack;
    if (!sets.some(x => x.reps >= range.lo - PROGRESSION.inferSlack && near(x.reps))) return null;
    const hits = sets.filter(x => x.reps >= range.lo && near(x.reps)).map(x => x.w);
    const max = Math.max(...sets.map(x => x.w));
    return { sets: sets, top: hits.length ? Math.max(...hits) : null, coached: exLog.coached || null,
             varied: backOffSets(ex, sets, max, added).length > 0 || workingLoad(sets, x => x.w) < max - 0.25 };
  }
  // The sets after the first one at `top` that were a loadable step or more
  // lighter. Lighter sets before it are warm-ups and never count.
  function backOffSets(ex, sets, top, added) {
    const first = sets.findIndex(x => x.w >= top - 0.25);
    return first < 0 ? [] : sets.slice(first + 1).filter(x => warmUpLighter(ex, x.w, top, added));
  }
  // The sets at `top`. A heavier try that came up short isn't one of them; only
  // a session with nothing at `top` itself is read by its heavier sets.
  function atTop(sets, top) {
    const at = sets.filter(x => Math.abs(x.w - top) < 0.25);
    return at.length ? at : sets.filter(x => x.w > top);
  }

  // Where set 1 opens for a lifter whose sets vary, or null for straight sets
  // (and with too little history), where last time's working weight stands.
  //   w        the heaviest weight that got the target reps in at least 2 of
  //            the last 3 sessions, so one bad day or one lucky set changes
  //            nothing. A new weight accepted last time and hit counts at once.
  //            Never lighter than what most of last time's sets held for reps.
  //   reps     the first set at w, the last time it was used
  //   backOff  the weight they drop to after it, when at least 2 of those
  //            sessions put as many sets there as at the top; else null
  // sessions: which ones to read, all of them unless given (v0.68.1).
  function topSetPlan(ex, range, load, added, sessions) {
    let win = (sessions || moveSessions(ex.id)).map(x => readTopSet(ex, x.exLog, range, load, added)).filter(Boolean).slice(-PROGRESSION.topWindow);
    // An accepted rebuild starts the count again, so it isn't undone next time.
    const reb = win.map(x => !!x.coached && x.coached.kind === 'deload').lastIndexOf(true);
    if (reb > 0) win = win.slice(reb);
    if (!win.some(x => x.varied)) return null;
    const hits = win.map(x => x.top).filter(w => w !== null).sort((a, b) => b - a);
    const last = win[win.length - 1];
    let w = hits.length >= PROGRESSION.topHits ? hits[PROGRESSION.topHits - 1] : null;
    if (last.coached && last.top !== null && last.top >= last.coached.w - 0.25) w = w === null ? last.coached.w : Math.max(w, last.coached.w);
    if (w === null) return null;
    const most = workingLoad(last.sets, x => x.w), held = atTop(last.sets, most);
    if (most > w && held.length * 2 > last.sets.length && held.filter(x => x.reps >= range.lo).length >= 2) w = most;
    const used = win.filter(x => atTop(x.sets, w).length);
    // Read from each session's own top, so a step up keeps the back-off weight.
    const backs = win.filter(x => x.top !== null).map(x => ({ n: atTop(x.sets, x.top).length, off: backOffSets(ex, x.sets, x.top, added) })).filter(b => b.off.length >= b.n);
    return { w: w, reps: used.length ? atTop(used[used.length - 1].sets, w)[0].reps : range.lo,
             backOff: backs.length >= PROGRESSION.topHits ? workingLoad(backs[backs.length - 1].off, x => x.w) : null };
  }

  // null = no plan (no history, no range, cardio, holds, carries): the old
  // prefill stands. Otherwise:
  //   weight   lb for the weight box, or null to leave it alone
  //   signed   lb of added weight on dips and pull-ups, or null
  //   reps, note
  //   up       { to, reps } a 2-for-2 step up to offer, or null
  //   deload   { to, reps, totals, sets, next } a stall deload to offer, or null.
  //            next: the weight below, when it is too far down and the offer is
  //            the same weight for fewer reps (v0.69.3); else null
  //   steady   { to, reps, aim, everySet, last } a nudge up to offer, or null
  //   back     { to, reps, hi } the weight from before an easy day, or null (v0.68.1)
  //   work     the weight set 1 opens on (lb, signed on dips and pull-ups):
  //            last time's working weight, or the top set's (v0.60)
  //   backOff  the usual back-off weight after a top set, or null (v0.60)
  function progressionPlan(ex, dayId) {
    if (!ex || isCardio(ex) || ex.trackMode === 'time' || ex.timed) return null;
    const range = repRange(ex.reps);
    if (!range) return null;
    const exLog = lastExLog(ex.id, dayId, ex);
    if (!exLog) return null;
    const added = isAddedMove(ex);
    const bwLoad = !added && (ex.weightMode === 'bw' || isBwMove(ex));
    const load = loadReader(ex);
    // v0.57.2: last time all incline (or all decline) is read on that scale.
    const angle = !inclineOk(ex) || readSession(exLog, range, load) ? ''
      : readSession(exLog, range, load, 'incline') ? 'incline' : readSession(exLog, range, load, 'decline') ? 'decline' : '';
    const on = angle === 'incline' ? ' on an incline' : angle === 'decline' ? ' on a decline' : '';
    const s = readSession(exLog, range, load, angle);
    if (!s) return null;
    const varied = bwLoad || angle ? null : topSetPlan(ex, range, load, added);
    const held = varied || bwLoad || angle ? null : heldLoad(exLog.sets, range, load, s.w);   // v0.70.5
    const top = varied ? varied.w : held ? held.w : s.w;
    const firstReps = varied ? varied.reps : held ? held.reps : s.work[0];
    const clamp = r => Math.min(range.hi, Math.max(range.lo, r));
    const unit = wUnit();
    const shown = lb => Math.round(shownW(lb) * 10) / 10;
    const plan = { weight: null, signed: added ? top : null, reps: range.lo, note: '', up: null, deload: null, steady: null, back: null, work: top, backOff: varied ? varied.backOff : null };
    if (angle) plan.angle = angle;

    // A logged target decides. On older logs a top set in range does too.
    if (s.changed && !(varied && !repRange(exLog.target))) {
      const top = s.w;   // worked out from last time, as before
      if (added) plan.signed = top;
      plan.work = top; plan.backOff = null;
      // Epley, capped at 12 reps either side: past that it overstates badly (see E1RM_REP_LIMIT).
      const e = r => 1 + Math.min(r, PROGRESSION.epleyCap) / 30;
      // v0.70.5: that is about the most they could do once at those reps, and the
      // day asks for several sets. So more reps than last time open 10% under it:
      // 225 x 5 going to 10-12 opens on 175, not 195. Fewer reps are left alone.
      const room = range.lo > s.best ? PROGRESSION.moreReps : 1;
      if (!bwLoad && !added && top > 0) plan.weight = storedW(loadFloor(ex, shown(top) * room * e(s.best) / e(range.lo), shown(top)));
      plan.note = bwLoad || added ? `New rep range: starting at ${range.lo}`
        : `New rep range: worked out from ${fmtLoad(shown(top))} ${unit} \u00d7 ${s.best} last time`;
      return plan;
    }
    const atBw = added && Math.abs(top) < 0.01;
    const day = dayById(dayId);
    // Jonny, Dec 19: dips and pull-ups at body weight add a rep, "unless it's
    // on a split day where added weight makes more sense": a power-goal day
    // with a low rep target.
    const strength = !!day && day.type === 'power' && range.hi <= PROGRESSION.bwAddMaxReps;
    const repClimb = atBw && !strength;
    // Climbing reps past the range (accepted "one more rep") isn't clamped back down.
    const openReps = (r, climb) => climb ? Math.max(range.lo, r) : clamp(r);
    // After a rebuild on fewer reps it opens on those, to climb back from (v0.69.3).
    plan.reps = (exLog.coached || {}).kind === 'fewer' ? Math.min(range.hi, firstReps) : openReps(firstReps, repClimb);
    // The same weight keeps last time's exact stored number, so kg rounding can't drift it.
    if (!bwLoad && !added && top > 0) plan.weight = top;
    // Opening on another weight than the Last time card shows says why (v0.60).
    plan.note = varied && Math.abs(top - s.w) >= 0.25 ? COACH_TEXT.note.topSet(coachW(ex, top), firstReps)
      : held ? COACH_TEXT.note.held(coachW(ex, top), firstReps)
      : SPEED_MOVES.has(ex.id) ? COACH_TEXT.note.speed(s.work[0], on)
      : bwLoad ? `Last time ${s.work[0]} reps${on}. Beat it`
      : `Last time ${added ? coachW(ex, top) : fmtLoad(shown(top)) + ' ' + unit} \u00d7 ${firstReps}${on}. Beat it`;
    if (bwLoad || angle || (!added && !(top > 0))) return plan;

    const need = repClimb ? Math.max(range.hi, plan.reps) : range.hi;
    // v0.69.3: on the first time back after WELCOME_DAYS or more without a
    // workout, nothing asks for more. Welcome back says "start there", so one
    // session at the old weight comes first.
    const newest = moveSessions(ex.id).pop();
    const firstBack = !!newest && awaySince(newest.at);
    const runs = upSessionsOf(ex, dayId, range, load, added);
    const up = !runs.firstBack && upReady(ex, range, load, top, need, added, runs.list);
    if (up) {
      if (repClimb) {
        // Dips and pull-ups at body weight: one more rep, not added weight (approved copy).
        plan.up = { to: 0, reps: need + 1, hi: need, lo: range.lo, bwReps: true };
      } else if (atBw) {
        plan.up = { to: storedW(signedUp(0)), reps: range.lo, hi: range.hi, lo: range.lo, bwStrength: true };
      } else {
        const to = added ? signedUp(shown(top)) : loadUp(ex, shown(top));
        plan.up = { to: storedW(to), reps: range.lo, hi: range.hi, lo: range.lo };
      }
      if (up === 'top') plan.up.topSet = true;
      if (runs.mixed) plan.up.at = atReps(repsName(ex.reps));   // the pop-up can't say "in a row" then
    } else if (!added) {
      const three = lastThree(ex, range, load, top, !!varied);
      const d = three && stallDeload(ex, range, top, shown, three);
      const n = three && !d && !firstBack && steadyNudge(range, three);
      if (d) plan.deload = { to: d.fewer ? top : storedW(d.to), reps: d.fewer || range.lo, hi: range.hi, lo: range.lo, totals: d.totals, sets: d.sets, next: d.fewer ? storedW(d.to) : null };
      else if (n) plan.steady = Object.assign({ to: storedW(loadUp(ex, shown(top))), reps: range.lo, hi: range.hi, lo: range.lo }, n);
    }
    if (!plan.up && !plan.deload && !plan.steady) {
      const b = backAfterEasy(ex, range, load, top, added);
      if (b) plan.back = { easyAt: b.easyAt, to: b.w, reps: openReps(b.reps, added && Math.abs(b.w) < 0.01 && !strength), hi: range.hi };
    }
    return plan;
  }

  // Rule 6 (v0.68.1, Jonny Dec 27): last time was an easy day. What set 1 would
  // have opened on without it: { w, reps }, w in lb (signed on dips and
  // pull-ups), or null. `opens` is the weight set 1 opens on now.
  // An easy day: even its heaviest set was 10% and a loadable step or more under
  // the session before it, at the same rep range. On dips and pull-ups the 10%
  // is of body weight and added weight together.
  // Not an easy day, so nothing is asked:
  //   - a rebuild accepted from FORGE, or a session that opened heavy and came
  //     down (its heaviest set isn't lighter)
  //   - the heavier session came up short of the range: that is a step back
  //   - the session before was lighter than the one before it too (a rebuild
  //     accepted from FORGE doesn't count as that)
  //   - the reps changed on the same workout day since (a new goal)
  //   - 10 days without a workout since: Welcome back speaks then
  //   - the heavier session was more than 4 weeks before the easy one
  function backAfterEasy(ex, range, load, opens, added) {
    const all = moveSessions(ex.id);
    const list = all.filter(x => { const s = readSession(x.exLog, range, load); return !!s && !s.changed; });
    if (list.length < 2) return null;
    const last = list[list.length - 1], before = list[list.length - 2], prior = list.slice(0, -1);
    if ((last.exLog.coached || {}).kind === 'deload') return null;
    const body = added ? state.bodyWeight : 0;
    const easier = (w, than) => warmUpLighter(ex, w, than, added) && body + w <= (body + than) * PROGRESSION.easy + 0.05;

    const was = readSession(before.exLog, range, load);
    const varied = topSetPlan(ex, range, load, added, prior);
    const w = varied ? varied.w : was.w, reps = varied ? varied.reps : was.work[0];
    if (reps < range.lo || !easier(opens, w)) return null;
    const lifted = last.exLog.sets.filter(x => x && !x.cardio && !angleOf(x) && (parseInt(x.reps) || 0) > 0 && isFinite(load(x))).map(load);
    if (!easier(Math.max(...lifted), w)) return null;
    if (prior.length > 1 && (before.exLog.coached || {}).kind !== 'deload' && easier(was.w, readSession(prior[prior.length - 2].exLog, range, load).w)) return null;

    if (last.at - before.at > PROGRESSION.easyDays * 864e5 || awaySince(before.at)) return null;
    const goals = {};
    return all.some(x => {
      const r = x.at >= before.at && repRange(x.exLog.target);
      if (!r) return false;
      const g = r.lo + '-' + r.hi, had = goals[x.day];
      goals[x.day] = g;
      return !!had && had !== g;
    }) ? null : { w: w, reps: reps, easyAt: last.at };
  }

  // v0.70.2: the sessions a step up is read from. A heavy day and a lighter,
  // higher rep day of one move are two different tests (v0.70.1), so only the
  // sessions at today's reps count.
  //   list       the last two of those, oldest first
  //   mixed      the move was run at other reps between or after them
  //   firstBack  one session at the old weight comes first: 10 days or more
  //              without a workout since the last of them, or, with only other
  //              reps since, more than mixedDays, or this workout day itself ran
  //              other reps last time (a goal switched and switched back)
  function upSessionsOf(ex, dayId, range, load, added) {
    const all = moveSessions(ex.id);
    const like = x => ranSameReps(ex, x.exLog) || !!readTopSet(ex, x.exLog, range, load, added);
    const list = all.filter(like).slice(-PROGRESSION.upSessions), last = list[list.length - 1];
    if (!last) return { list: list, mixed: false, firstBack: false };
    const onDay = all.filter(x => x.day === dayId).pop();
    return { list: list, mixed: all.slice(all.indexOf(list[0])).length > list.length,
             firstBack: awaySince(last.at) || (last !== all[all.length - 1] &&
               (Date.now() - last.at > PROGRESSION.mixedDays * 864e5 || (!!onDay && !like(onDay)))) };
  }

  // v0.55, rule 2: the last two sessions of the move at today's reps (`last`,
  // see upSessionsOf), each at this working weight, with at least today's sets,
  // all at the top.
  // v0.60: a session that opens on this weight and backs off counts on its top
  // sets alone: all of them at the top of the range, or any one of them when
  // it did as many back-off sets. Returns false, 'all' (every set) or 'top'.
  function upReady(ex, range, load, top, need, added, last) {
    if (last.length < PROGRESSION.upSessions) return false;
    let how = 'all';
    const ok = last.every(x => {
      const s = readSession(x.exLog, range, load);
      if (s && s.inRange && Math.abs(s.w - top) < 0.25 && s.work.length >= ex.sets && s.work.every(r => r >= need)) return true;
      const t = readTopSet(ex, x.exLog, range, load, added);
      if (!t) return false;
      const at = atTop(t.sets, top), off = backOffSets(ex, t.sets, top, added);
      how = 'top';
      return at.length > 0 && off.length > 0 && (at.every(y => y.reps >= need) || (at.length <= off.length && at.some(y => y.reps >= need)));
    });
    return ok && how;
  }

  // The last three sessions of a move, read for a stall or a steady run:
  //   reps    the reps of every set at `top`, a list per session, oldest first
  //   totals  reps over the first `sets` of them, as many as all three have, so
  //           a 3-set day and a 4-set day compare fairly
  // null = fewer than three, or the weight, the range or the rest moved.
  // Only sets at the working weight are read: warm-ups and drop sets don't count
  // (v0.60: for a lifter who opens heavy and backs off, the sets at the top).
  // v0.59: short rest costs reps, so all three must be on the preset in use now.
  function lastThree(ex, range, load, top, varied) {
    const n = PROGRESSION.stallSessions, last = moveSessions(ex.id).slice(-n);
    if (last.length < n || last.some(x => x.rest !== restPreset())) return null;
    if (last.slice(1).some(x => (x.exLog.coached || {}).kind === 'fewer')) return null;   // a rebuild on fewer reps starts the count again (v0.69.3)
    const reps = [];
    for (const x of last) {
      if (varied) {
        const t = readTopSet(ex, x.exLog, range, load, false);
        const at = t ? atTop(t.sets, top) : [];
        if (!at.length || at.some(y => y.w > top + 0.25)) return null;
        reps.push(at.map(y => y.reps));
      } else {
        const s = readSession(x.exLog, range, load);
        if (!s || !s.inRange || Math.abs(s.w - top) >= 0.25) return null;
        reps.push(s.work);
      }
    }
    const sets = Math.min(...reps.map(r => r.length));
    return { reps: reps, sets: sets, totals: reps.map(r => r.slice(0, sets).reduce((a, b) => a + b, 0)) };
  }

  // Rule 4: a stall, and where it would drop to (to, in the shown unit), or null.
  // v0.69.3 (Jonny, Dec 28, "all 5"): and only once a set has come in under the
  // range. 39, 38, 37 reps with every set in range is an ordinary week.
  // fewer: the reps to aim for at the same weight instead, when `to` is more
  // than PROGRESSION.bigDrop lighter (10 lb dumbbells have only 5 below them):
  // what the shortest set got, but never under 70% of the bottom of the range.
  // v0.66.2 (Jonny, Dec 28): only when the reps drop two sessions in a row. It
  // used to fire on steady ones too, three good sessions included.
  // v0.59: on Short rest the first working set, the one rest doesn't touch, can
  // clear it: at the top of the range, or better than three sessions ago.
  function stallDeload(ex, range, top, shown, three) {
    const t = three.totals, first = three.reps.map(r => r[0]), end = t.length - 1;
    if (t.some((x, i) => i > 0 && x >= t[i - 1])) return null;
    if (restPreset() === 'short' && (first[end] >= range.hi || first[end] > first[0])) return null;
    if (three.reps[end].every(r => r >= range.lo)) return null;
    const now = shown(top);
    let to = loadNearest(ex, now * PROGRESSION.deload, now);
    if (to >= now - 1e-9) to = loadDown(ex, now);   // the loadable weight just below
    if (!(to > 0)) return null;
    const aim = Math.min(range.lo - 1, Math.max(Math.min(...three.reps[end]), Math.ceil(range.lo * PROGRESSION.fewer)));
    return { to: to, totals: t, sets: three.sets, fewer: (now - to) / now > PROGRESSION.bigDrop && aim > 0 ? aim : null };
  }

  // v0.66.2: three steady sessions are a reason to ask for more, not less.
  // Steady: every set in range, no gain over the three, and the last session no
  // worse than the one before. null = not steady.
  //   last      the last session's reps, for the pop-up
  //   aim       the reps to go for: one more than set 1 got, or the top of the
  //             range on every set once set 1 is there. null = all at the top.
  function steadyNudge(range, three) {
    const t = three.totals, end = t.length - 1, last = three.reps[end];
    if (three.reps.some(r => r.some(x => x < range.lo)) || t[end] > t[0] || t[end] < t[end - 1]) return null;
    const topped = last[0] >= range.hi;
    return { last: last, everySet: topped, aim: last.every(r => r >= range.hi) ? null : topped ? range.hi : last[0] + 1 };
  }

  // The last time this move was logged at the reps it has today: the newest
  // such session, on any workout day. v0.61.1: it used to be this day's own
  // last session however old it was, so going back to an old program opened on
  // the weight from back then. With none at these reps, this day's own last
  // session, then the newest anywhere, so a move added from the list still
  // opens on what you did last (v0.32).
  // now: the move as it stands today. One that was swapped in has the reps of the
  // slot it fills, not those of the place FORGE knows it from (v0.70).
  function lastExLog(exerciseId, dayId, now) {
    const all = moveSessions(exerciseId);
    const onDay = FORGE_DATA.workouts[dayId];
    const ex = now && now.swapFor ? now : ((onDay && onDay.exercises) || []).find(x => x.id === exerciseId) || exDef(exerciseId);
    for (let i = all.length - 1; ex && i >= 0; i--) if (ranSameReps(ex, all[i].exLog)) return all[i].exLog;
    const dayLogs = Store.getLogs()[dayId] || [];
    const own = ((dayLogs.length && dayLogs[dayLogs.length - 1].exercises) || []).find(x => x && x.id === exerciseId);
    if (own && Array.isArray(own.sets) && own.sets.length) return own;
    return all.length ? all[all.length - 1].exLog : null;
  }
  // Did this session run the rep range the move has today? The logged target
  // says; logs from before v0.52 have none, so their reps do (readSession).
  // Holds, carries and "to failure" moves have no range: the same target, or none.
  function ranSameReps(ex, exLog) {
    const range = repRange(ex.reps);
    if (!range) return !exLog.target || exLog.target === ex.reps || (!!farGoal(ex.reps) && repsName(exLog.target) === repsName(ex.reps));
    const was = repRange(exLog.target);
    if (was) return was.lo === range.lo && was.hi === range.hi;
    return ['', 'incline', 'decline'].some(a => {
      const s = readSession(exLog, range, loadReader(ex), a);
      return !!s && !s.changed;
    });
  }

  // v0.55 (backlog 17): the card reads the working weight, the weight most
  // sets used (the heavier on a tie), and counts only the sets at it. Lighter
  // sets after the first working set are drop sets, shown on a line of their
  // own, so a tired last set can't read as the weight you lifted.
  function getPreviousExerciseData(exerciseId, dayId, now) {
    const exLog = lastExLog(exerciseId, dayId, now);
    if (!exLog) return null;
    const loadOf = set => { const r = readSetLb(set); return r.form === 'signed' || r.form === 'bw' ? r.add : (Number(r.load) || 0); };
    let rep = exLog.sets.filter(x => x && !x.cardio && (parseInt(x.reps) || 0) > 0);
    // v0.57.2: standard push-ups first; incline or decline sets show only when
    // that was all (the last set's angle), otherwise as counts on their own line.
    const angled = rep.filter(x => angleOf(x));
    const angledOnly = angled.length > 0 && angled.length === rep.length;
    const ang = angledOnly ? angleOf(rep[rep.length - 1]) : '';
    rep = rep.filter(x => angleOf(x) === ang);
    const count = a => angled.filter(x => angleOf(x) === a).length;
    // A bodyweight move's old Free sets are on another scale: read the BW ones (v0.49).
    const bwScale = rep.filter(x => { const f = readSetLb(x).form; return f === 'signed' || f === 'bw'; });
    if (bwScale.length) rep = bwScale;
    const pool = rep.length ? rep : exLog.sets;
    const w = workingLoad(pool, loadOf);
    const work = pool.filter(x => Math.abs(loadOf(x) - w) < 0.25);
    // On BW+ / BW- moves, weight is total load (bodyweight plus or minus the
    // number typed), so a BW-60 set at 185 used to read "125 lb". Read the
    // working set as it was logged instead (v0.29.1).
    const top = work[0] || pool[0];
    const x = top ? readSetLb(top) : null;
    const add = x && x.form === 'signed' ? x.add : null;   // lb, like weight
    const firstWork = pool.indexOf(top);
    const drops = pool.filter((d, i) => i > firstWork && loadOf(d) < w - 0.25);
    const dropW = d => { const r = readSetLb(d); return r.form === 'signed' ? (r.add < 0 ? 'BW-' + fmtLoad(shownW(-r.add)) : 'BW+' + fmtLoad(shownW(r.add))) : r.form === 'bw' ? 'BW' : (r.form === 'pair' ? '2\u00d7' : '') + fmtLoad(shownW(Number(r.load) || 0)); };
    return {
      weight: top ? top.weight : 0,
      add: add,
      // Plain bodyweight sets store bodyweight as weight; they read "BW", not "185 lb".
      label: (add !== null ? (add < 0 ? 'BW-' + fmtLoad(shownW(-add)) : 'BW+' + fmtLoad(shownW(add))) + (ang ? ' ' + ang : '')
        : x && x.form === 'bw' ? (ang === 'incline' ? 'Incline' : ang === 'decline' ? 'Decline' : 'BW') : null),
      angle: ang,
      inclineNote: angledOnly || !angled.length ? null
        : [count('incline') ? `+ ${count('incline')} on an incline` : '', count('decline') ? `+ ${count('decline')} on a decline` : ''].filter(Boolean).join(', '),
      // v0.52.1: "4×5" only when every set hit the same reps; otherwise the reps
      // themselves ("5, 3"), so the card can't disagree with the plan line.
      detail: (() => {
        const r = work.map(s => String(s.repsDisplay || s.reps));
        return r.every(v => v === r[0]) ? `${r.length}×${r[0]}` : r.join(', ');
      })(),
      drop: !drops.length ? null : drops.length === 1 ? COACH_TEXT.lastTime.drop(dropW(drops[0]), drops[0].repsDisplay || drops[0].reps) : COACH_TEXT.lastTime.drops(drops.length)
    };
  }

  // ===== TIME-BASED EXERCISE HELPERS =====
  // The time on a hold's or carry's screen: one kept from before a tab switch,
  // or the set being edited. Else '': only the stopwatch puts one there
  // (v0.62.2). A carry logged as reps before v0.48 has no time to show.
  function secondsShown(ex, editingSet, draft) {
    if (draft && draft.secs !== null) return draft.secs;
    if (!editingSet) return '';
    if (ex.trackMode === 'time') return parseInt(editingSet.reps) || 0;
    return typeof editingSet.secs === 'number' ? editingSet.secs : '';
  }
  function getTimePreviousData(exerciseId, dayId, now) {
    const exLog = lastExLog(exerciseId, dayId, now);
    if (!exLog) return null;
    const bestTime = Math.max(...exLog.sets.map(s => parseInt(s.reps) || 0));
    return {
      display: bestTime + 's',
      detail: `${exLog.sets.length} sets`
    };
  }

  function getTimePR(exerciseId) {
    const prs = Store.getPRs();
    if (!prs[exerciseId]) return null;
    const pr = prs[exerciseId];
    if (pr.bestTime) {
      return { display: pr.bestTime + 's', detail: new Date(pr.date).toLocaleDateString() };
    }
    return null;
  }

  // ===== EXERCISE HISTORY (v0.29) =====
  // One history per exercise id, swept across every workout day's logs, so a
  // move that lives on several days (back extension sits on four) reads as one
  // line. The history sheet, the PR-row sparklines and the Trend card all read
  // exerciseHistory(), so they can never disagree with each other.
  //
  // What gets plotted follows what the record measures, not e1RM: most of the
  // program is prescribed above 12 reps, where e1rmOf() returns nothing.
  //   load   free weight and paired dumbbells: top set load (per hand on pairs)
  //   added  BW+ / BW- moves: the bodyweight scale from v0.19 (BW-60 is -60)
  //   reps   pure bodyweight moves: best reps
  //   time   timed holds: best seconds

  // v0.56: the -line shades, so chart dots stay visible in light mode (same colours in dark)
  const HIST_TONE = { power: 'var(--amber-line)', hypertrophy: 'var(--cyan-line)', calisthenics: 'var(--green-line)', core: 'var(--violet-line)', kettlebell: 'var(--rose-line)' };
  const HIST_MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const HIST_MIN_POINTS = 3;

  function exDef(id) {
    return allMoveDefs().find(e => e.id === id) || (FORGE_DATA.cardio || []).find(e => e.id === id) || null;
  }

  // One logged set, read the way it was shown when it was logged. On sets from
  // before v0.15 the display text is the only record of the mode.
  function readSet(set) {
    const r = readSetLb(set);
    if (!isKg() || r.form === 'time') return r;
    if (r.form === 'far') return Object.assign({}, r, { load: r.load === null ? null : shownW(r.load) });   // its label is in kg already
    // kg (v0.45): the same set, every load converted and the text rebuilt.
    // The reps part of the text is kept exactly as it was logged.
    let i = r.label.indexOf(' × ', r.form === 'pair' ? 2 : 0);
    if (i < 0) i = r.label.indexOf(' \u00b7 ');   // a timed carry: "50 · 45s"
    const tail = i >= 0 ? r.label.slice(i) : '';
    const out = Object.assign({}, r, { w: shownW(r.w) });
    if (r.form === 'signed') {
      out.add = shownW(r.add);
      out.label = `BW${out.add < 0 ? '-' : '+'}${fmtLoad(Math.abs(out.add))}${tail}`;
    } else if (r.form === 'pair') {
      out.load = shownW(r.load);
      out.label = `2×${fmtLoad(out.load)}${tail}`;
    } else if (r.form === 'free') {
      out.load = shownW(r.load);
      out.label = `${fmtLoad(out.load)}${tail}`;
    }
    return out;
  }

  // As stored: lb.
  function readSetLb(set) {
    const r = readSetLbRaw(set);
    const a = angleOf(set);
    if (!a) return r;
    // v0.57.2: "Incline × 12" / "Decline × 8", or "BW+10 × 8 decline" with added weight.
    r.angle = a;
    r.label = r.form === 'bw' ? r.label.replace(/^BW/, a === 'incline' ? 'Incline' : 'Decline') : r.label + ' ' + a;
    return r;
  }
  function readSetLbRaw(set) {
    if (set.far) return { form: 'far', far: set.far, long: !!set.long, secs: set.secs || 0, load: typeof set.entered === 'number' ? set.entered : null, reps: 0, w: Number(set.weight) || 0, label: farLabel(set) };
    const d = String(set.display || '');
    const reps = parseInt(set.reps) || 0;
    const w = Number(set.weight) || 0;
    const label = d || `${fmtLoad(w)} × ${reps}`;
    let m;
    if ((m = /^BW · (\d+)s$/.exec(d))) return { form: 'time', secs: parseInt(m[1]) || reps, reps: reps, w: 0, label: label };
    if ((m = /^BW([+-])(\d+(?:\.\d+)?)\s/.exec(d))) return { form: 'signed', add: (m[1] === '-' ? -1 : 1) * parseFloat(m[2]), reps: reps, w: w, label: label };
    if (/^BW ×/.test(d)) return { form: 'bw', add: 0, reps: reps, w: w, label: label };
    // A timed carry (v0.48) stores 0 reps and its seconds in secs; v0.52
    // tags it so history, trends and recaps can read it.
    const secs = typeof set.secs === 'number' ? { timed: true, secs: set.secs } : {};
    if ((m = /^2×(\d+(?:\.\d+)?)\s/.exec(d))) return Object.assign({ form: 'pair', load: parseFloat(m[1]), reps: reps, w: w, label: label }, secs);
    return Object.assign({ form: 'free', load: typeof set.entered === 'number' ? set.entered : w, reps: reps, w: w, label: label }, secs);
  }

  function historyKind(ex, raw) {
    const any = form => raw.some(s => s.sets.some(x => x.form === form));
    if (any('far') || (ex && ex.far)) return 'far';
    if ((ex && ex.trackMode === 'time') || (!ex && any('time'))) return 'time';
    if (raw.some(s => s.sets.some(x => x.timed))) return 'carry';   // v0.52: timed sets; old rep-logged carries read as before
    if (any('signed') || (ex && (ex.weightMode === 'bw-plus' || ex.weightMode === 'bw-minus'))) return 'added';
    if ((ex && ex.weightMode === 'bw') || (!ex && any('bw') && !any('free') && !any('pair'))) return 'reps';
    return 'load';
  }

  // The number a set ranks by, or null when the set doesn't belong on this
  // scale (a Free-mode set inside a BW- history, say).
  function histScore(kind, x) {
    if (kind === 'far') return !x.far ? null : x.load !== null ? x.load : r2(x.far / farUnit(x.long, kmOn()).m);   // the same distance ranks by time, faster first
    if (kind === 'time') return x.form === 'time' ? x.secs : null;
    if (kind === 'reps') return x.reps;
    if (kind === 'added') return (x.form === 'signed' || x.form === 'bw') ? x.add : null;
    if (kind === 'carry') return (x.form === 'free' || x.form === 'pair') ? x.load : null;
    if (x.form === 'free' || x.form === 'pair') return x.load;
    return x.form === 'bw' ? 0 : null;
  }

  // Volume: load moved for weighted work (both hands on pairs; bodyweight minus
  // assist on BW- moves, which is why it sags when bodyweight drops), total
  // reps for bodyweight moves, total seconds for holds.
  function histVolume(kind, sets) {
    return sets.reduce((sum, x) => {
      if (kind === 'far') return sum + (x.far || 0) / farUnit(x.long, kmOn()).m;
      if (kind === 'time') return sum + (x.secs || 0);
      if (kind === 'carry') return sum + (x.timed ? x.secs : 0);   // total time under load
      if (kind === 'reps') return sum + x.reps;
      if (kind === 'added') return sum + x.w * x.reps;
      return sum + (x.form === 'pair' ? 2 * x.load : (x.load || 0)) * x.reps;
    }, 0);
  }

  function histBetter(a, b) {
    return a.score > b.score || (a.score === b.score && a.reps > b.reps);
  }

  function exerciseHistory(id) {
    const ex = exDef(id);
    const logs = Store.getLogs();
    const raw = [];
    let name = ex ? ex.name : id;
    Object.keys(logs).forEach(dayId => {
      [].concat(logs[dayId] || []).forEach(entry => {
        const exLog = (entry.exercises || []).find(e => e && e.id === id);
        if (!exLog || !Array.isArray(exLog.sets)) return;
        const sets = exLog.sets.map(readSet).filter(x => x.reps > 0 || x.far > 0 || (x.timed && x.secs > 0));
        if (!sets.length) return;
        const iso = entry.completedAt || entry.date;
        const t = Date.parse(iso);
        if (!isFinite(t)) return;
        if (!ex && exLog.name) name = exLog.name;
        raw.push({ t: t, on: entry.completedAt ? workoutDay(entry) : t, iso: iso, dayId: entry.dayId || dayId, sets: sets, cut: !!exLog.cut, target: exLog.target, exLog: exLog });
      });
    });
    raw.sort((a, b) => a.t - b.t);

    const kind = historyKind(ex, raw);
    let best = null;
    const sessions = [], inclineSessions = [];
    // v0.57.2: incline and decline sets are their own scale. A session is scored
    // on its standard sets; one with none is listed apart (inclineSessions),
    // never on the chart, the trend, the recap's compare or the records.
    const scoreTop = sets => {
      let top = null;
      sets.forEach(x => {
        const score = histScore(kind, x);
        if (score === null) return;
        const cand = { score: score, reps: x.far ? (x.load !== null ? x.far : -x.secs) : x.timed ? x.secs : x.reps, x: x };
        if (!top || histBetter(cand, top)) top = cand;
      });
      return top;
    };
    raw.forEach(s => {
      const full = s.sets.filter(x => !x.angle);
      if (!full.length) {
        const top = scoreTop(s.sets);
        if (!top) return;
        const day = dayById(s.dayId);
        inclineSessions.push(Object.assign(s, {
          top: top, isPR: false, incline: true, vol: Math.round(histVolume(kind, s.sets)),
          tone: HIST_TONE[toneClass(day || { type: 'power' })],
          dayName: day ? day.name : s.dayId
        }));
        return;
      }
      let top = null;
      full.forEach(x => {
        const score = histScore(kind, x);
        if (score === null) return;
        // A carry at the same load ranks by time (v0.52).
        const cand = { score: score, reps: x.far ? (x.load !== null ? x.far : -x.secs) : x.timed ? x.secs : x.reps, x: x };
        if (!top || histBetter(cand, top)) top = cand;
      });
      if (!top) return;
      const isPR = best !== null && histBetter(top, best);
      if (best === null || histBetter(top, best)) best = top;
      const day = dayById(s.dayId);
      sessions.push(Object.assign(s, {
        top: top, isPR: isPR, vol: kind === 'far' && top.x.long ? r2(histVolume(kind, full)) : Math.round(histVolume(kind, full)),
        tone: HIST_TONE[toneClass(day || { type: 'power' })],
        dayName: day ? day.name : s.dayId
      }));
    });
    nameReps(ex, sessions);
    const paired = !!(ex && ex.pair) || sessions.some(s => s.sets.some(x => x.form === 'pair'));
    return { id: id, ex: ex, name: name, kind: kind, paired: paired, sessions: sessions, inclineSessions: inclineSessions };
  }

  // ----- Like with like (v0.70.1) -----
  // A heavy day and a lighter, higher rep day of one move are two different
  // tests: 75 x 5 after 65 x 8 is no gain, and 65 x 8 after 75 x 5 no loss. So
  // whatever calls a move up or down compares only the sessions that ran the
  // same reps: the Trend card, the history sheet, its lines and the recap.
  // It is the rule the Last time card and the coaching go by (ranSameReps).
  //
  // The reps a session ran, as one name: '5', '8-12', 'to failure', '30-60s'.
  function repsName(reps) {
    const r = repRange(reps), far = farGoal(reps);
    if (far) return farText(far.m, far.long);   // "40 yd" and "37 m" are one goal in two units
    return r ? (r.lo === r.hi ? String(r.lo) : r.lo + '-' + r.hi) : bareReps({ reps: reps == null ? '' : reps }).trim().toLowerCase();
  }
  // Names every session. The logged target says it. Logs from before v0.52 have
  // none, so they take the first of these their own reps fit: that workout day's
  // reps, the reps logged later (newest first), what the move runs elsewhere.
  function nameReps(ex, sessions) {
    const own = [];
    sessions.forEach(s => { if (s.target) own.unshift(s.target); });
    const slots = Object.keys(FORGE_DATA.workouts).map(d => (FORGE_DATA.workouts[d].exercises || []).find(e => ex && e.id === ex.id)).filter(Boolean).map(e => e.reps);
    const onDay = d => { const w = FORGE_DATA.workouts[d], e = w && (w.exercises || []).find(x => ex && x.id === ex.id); return e ? [e.reps] : []; };
    const odd = [];
    const near = (r, n) => { const g = repRange(r); return !!g && n >= g.lo - PROGRESSION.inferSlack && n <= g.hi + PROGRESSION.inferSlack; };
    sessions.forEach(s => {
      if (s.target) { s.ran = repsName(s.target); return; }
      const n = s.top.x.reps || 0, list = onDay(s.dayId).concat(own, slots, ex && ex.reps ? [ex.reps] : []);
      let fit = ex ? list.find(r => ranSameReps(Object.assign({}, ex, { reps: r }), s.exLog)) : own.find(r => near(r, n));
      if (fit === undefined) fit = odd.find(r => near(r, n));
      if (fit === undefined) { fit = n ? String(n) : ''; odd.push(fit); }
      s.ran = repsName(fit);
    });
  }
  // "at 5 reps", "at 8-12 reps", "to failure", "for max time", "at 30-60s".
  function atReps(ran) {
    return /^\d+(-\d+)?$/.test(ran) ? `at ${ran} ${ran === '1' ? 'rep' : 'reps'}`
      : /fail/.test(ran) ? 'to failure' : /max/.test(ran) ? 'for max ' + (/time/.test(ran) ? 'time' : 'reps') : ran ? 'at ' + ran : '';
  }
  // Has this move been run at any other reps than these?
  function mixedReps(list, ran) { return list.some(s => s.ran !== ran); }

  function histTopLabel(kind, s) {
    return kind === 'time' ? s.top.x.secs + 's' : s.top.x.label;
  }

  function histDate(t) {
    const d = new Date(t);
    return `${HIST_MON[d.getMonth()]} ${d.getDate()}`;
  }

  function histVolLabel(kind, v, long) {
    if (kind === 'far') return v + ' ' + farUnit(long, kmOn()).u;
    if (kind === 'time' || kind === 'carry') return v + 's';
    if (kind === 'reps') return String(v);
    return v.toLocaleString('en-US');
  }

  // Change from session a to session b. long reads in the sheet, short fits
  // the Trend card. dir is up / down / flat.
  function histDelta(h, metric, a, b) {
    if (h.kind === 'far') return farDelta(h, metric, a, b);
    const since = ' since ' + histDate(a.on);
    const out = (dir, long, short) => ({ dir: dir, long: long, short: short });
    if (metric === 'volume') {
      if (!a.vol) return out('flat', 'Volume' + since, '→ level');
      const pct = Math.round((b.vol - a.vol) / a.vol * 100);
      if (!pct) return out('flat', 'Volume level' + since, '→ level');
      return out(pct > 0 ? 'up' : 'down', `${pct > 0 ? '↑ +' : '↓ −'}${Math.abs(pct)}% volume${since}`, `${pct > 0 ? '↑' : '↓'} ${Math.abs(pct)}%`);
    }
    const diff = Math.round((b.top.score - a.top.score) * 10) / 10;
    const dr = b.top.reps - a.top.reps;
    const rp = n => (Number(n) === 1 ? 'rep' : 'reps');   // "1 rep", not "1 reps" (v0.35)
    const up = diff > 0 ? '↑' : '↓';
    const amt = fmtLoad(Math.abs(diff));
    if (h.kind === 'time') {
      if (!diff) return out('flat', 'Level' + since, '→ level');
      return out(diff > 0 ? 'up' : 'down', `${up} ${diff > 0 ? '+' : '−'}${amt}s longest hold${since}`, `${up} ${amt}s`);
    }
    if (h.kind === 'reps') {
      if (!diff) return out('flat', 'Level' + since, '→ level');
      return out(diff > 0 ? 'up' : 'down', `${up} ${diff > 0 ? '+' : '−'}${amt} ${rp(amt)} best set${since}`, `${up} ${amt} ${rp(amt)}`);
    }
    if (diff) {
      let long;
      if (h.kind === 'added') {
        const s0 = a.top.score, s1 = b.top.score;
        if (s0 < 0 && s1 <= 0) long = `${amt} ${wUnit()} ${diff > 0 ? 'less' : 'more'} assist`;
        else if (s0 >= 0 && s1 >= 0) long = `${amt} ${wUnit()} ${diff > 0 ? 'more' : 'less'} added`;
        else long = `${amt} ${wUnit()}, ${diff > 0 ? 'past' : 'back under'} bodyweight`;
        long = `${up} ${long}${since}`;
      } else {
        long = `${up} ${diff > 0 ? '+' : '−'}${amt} ${wUnit()} top set${h.paired ? ' per hand' : ''}${since}`;
      }
      return out(diff > 0 ? 'up' : 'down', long, `${up} ${amt} ${wUnit()}`);
    }
    if (!dr) return out('flat', 'Level' + since, '→ level');
    const ru = dr > 0 ? '↑' : '↓';
    // An old carry logged as reps against a timed one: no honest number to give.
    if (h.kind === 'carry' && !!a.top.x.timed !== !!b.top.x.timed) return out('flat', 'Same load' + since, '→ same load');
    if (h.kind === 'carry') return out(dr > 0 ? 'up' : 'down', `${ru} ${dr > 0 ? '+' : '−'}${Math.abs(dr)}s at the same load${since}`, `${ru} ${Math.abs(dr)}s`);
    return out(dr > 0 ? 'up' : 'down', `${ru} ${dr > 0 ? '+' : '−'}${Math.abs(dr)} ${rp(Math.abs(dr))} at the same load${since}`, `${ru} ${Math.abs(dr)} ${rp(Math.abs(dr))}`);
  }

  // The Trend card: change over this move's last three sessions at today's reps,
  // from any workout day (v0.29, same reps since v0.70.1). at: which reps, said
  // only once the move has been run at others too.
  // easyAt: when the easy day was, if last time was one by the rule of the "Back
  // to 185?" pop-up (backAfterEasy). One day, one answer (v0.70.7): the card stops
  // before it, and a second light day in a row counts like any other.
  function historyTrend(ex, easyAt) {
    const h = exerciseHistory(ex.id), ran = repsName(ex.reps);
    const mine = h.sessions.filter(s => s.ran === ran);
    const easy = easyAt > 0 && mine.length > 0 && mine[mine.length - 1].t === easyAt;
    const recent = (easy ? mine.slice(0, -1) : mine).slice(-3);
    const at = mixedReps(h.sessions, ran) ? atReps(ran) : '';
    if (recent.length < 2 && easy) return { has: true, t: { direction: 'flat', value: 'Easy day', detail: 'last time' }, at: at };
    if (recent.length < 2) return { has: h.sessions.length > 0 || h.inclineSessions.length > 0, t: null, at: at };
    const d = histDelta(h, 'load', recent[0], recent[recent.length - 1]);
    return { has: true, t: { direction: d.dir, value: d.short, detail: easy ? '+ easy day' : `${recent.length} sessions` }, at: at };
  }

  // Tiny trend line for a PR row: the last 8 sessions' top values at one rep
  // range (v0.70.1): the record's, while it is still being run, else the latest.
  function histSparkline(h) {
    const late = h.sessions.slice(-8), newest = late[late.length - 1];
    const best = h.sessions.reduce((b, s) => (!b || histBetter(s.top, b.top) ? s : b), null);
    const ran = late.filter(s => s.ran === best.ran).length > 1 ? best.ran : newest && newest.ran;
    const vals = h.sessions.filter(s => s.ran === ran).slice(-8).map(s => s.top.score);
    if (vals.length < 2) return '<span class="pr-spark" aria-hidden="true"></span>';
    const lo = Math.min(...vals), hi = Math.max(...vals), span = (hi - lo) || 1, n = vals.length;
    const pts = vals.map((v, i) => [Math.round((2 + i * 44 / (n - 1)) * 10) / 10, Math.round((17 - (v - lo) / span * 14) * 10) / 10]);
    const last = pts[n - 1];
    return `<svg class="pr-spark" width="48" height="20" viewBox="0 0 48 20" aria-hidden="true">
      <polyline points="${pts.map(p => p.join(',')).join(' ')}" fill="none" stroke="var(--text-faint)" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/>
      <circle cx="${last[0]}" cy="${last[1]}" r="2" fill="var(--text-secondary)"/></svg>`;
  }

  function histScale(lo, hi) {
    const raw = (hi - lo) / 5;
    const mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= raw - 1e-9);
    return { lo: Math.floor(lo / step + 1e-9) * step, hi: Math.ceil(hi / step - 1e-9) * step, step: step };
  }

  // The chart, hand-drawn in SVG: no library, so it works offline in the gym.
  // x is by date, not session number, so a two-week layoff looks like one.
  function histChart(h, vis, metric, x0, sel, W) {
    const H = 196, PL = 40, PR = W - 12, PT = 20, PB = H - 28;
    const valOf = s => metric === 'volume' ? s.vol : s.top.score;
    const vals = vis.map(valOf);
    let lo = Math.min(...vals), hi = Math.max(...vals);
    const fromZero = metric === 'volume';
    if (fromZero) lo = 0;
    else if (h.kind === 'added') { lo = Math.min(lo, 0); hi = Math.max(hi, 0); }
    else { const pad = (hi - lo) || Math.max(Math.abs(hi) * 0.2, 4); lo = Math.max(0, lo - pad * 0.25); hi = hi + pad * 0.15; }
    if (hi === lo) { if (fromZero || lo === 0) hi = lo + 10; else { const p = Math.abs(lo) * 0.1 || 5; lo -= p; hi += p; } }
    const sc = histScale(lo, hi);
    const x1 = Date.now();
    const xOf = t => Math.round((PL + 10 + (t - x0) / Math.max(1, x1 - x0) * (PR - PL - 20)) * 10) / 10;
    const yOf = v => Math.round((PB - (v - sc.lo) / (sc.hi - sc.lo) * (PB - PT)) * 10) / 10;

    let grid = '';
    for (let v = sc.lo; v <= sc.hi + 1e-9; v += sc.step) {
      const r = Math.round(v * 100) / 100;
      const bw = h.kind === 'added' && metric !== 'volume' && r === 0;
      const label = metric === 'volume'
        ? (r >= 1000 ? fmtLoad(r / 1000) + 'k' : String(r))
        : (bw ? 'BW' : fmtLoad(r));
      const y = yOf(r);
      grid += `<line class="hist-grid${bw ? ' bw' : ''}" x1="${PL - 2}" x2="${W}" y1="${y}" y2="${y}"/>` +
              `<text class="hist-tick${bw ? ' bw' : ''}" x="${PL - 8}" y="${y + 3}" text-anchor="end">${label}</text>`;
    }

    let months = '';
    const m0 = new Date(x0);
    for (let d = new Date(m0.getFullYear(), m0.getMonth() + 1, 1); d.getTime() <= x1; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) {
      months += `<text class="hist-month" x="${xOf(d.getTime())}" y="${H - 8}" text-anchor="middle">${HIST_MON[d.getMonth()].toUpperCase()}</text>`;
    }

    const pts = vis.map(s => ({ s: s, cx: xOf(s.t), cy: yOf(valOf(s)) }));
    // One line for each rep range (v0.70.1), so it never zigzags between a heavy
    // day and a lighter one.
    const lines = {};
    pts.forEach(p => { (lines[p.s.ran] = lines[p.s.ran] || []).push(p); });
    const path = Object.values(lines).map(l => l.map((p, i) => `${i ? 'L' : 'M'} ${p.cx} ${p.cy}`).join(' ')).join(' ');
    const selPt = pts.find(p => p.s === sel);
    const guide = selPt ? `<line class="hist-guide" x1="${selPt.cx}" x2="${selPt.cx}" y1="${PT - 8}" y2="${PB}"/>` : '';

    // Rep labels on sessions a day or two apart would print on top of each
    // other. Walk newest to oldest and keep a label only with room around it.
    const showLab = new Set();
    let lx = Infinity, ly = 0;
    for (let i = pts.length - 1; i >= 0; i--) {
      const p = pts[i];
      if (lx - p.cx >= 24 || Math.abs(ly - p.cy) >= 14) { showLab.add(p); lx = p.cx; ly = p.cy; }
    }
    const dots = pts.map(p => {
      const on = p.s === sel;
      const ring = on ? `<circle cx="${p.cx}" cy="${p.cy}" r="8.5" fill="none" stroke="var(--text-primary)" stroke-width="1.5"/>`
        : (metric !== 'volume' && p.s.isPR ? `<circle cx="${p.cx}" cy="${p.cy}" r="7.5" fill="none" stroke="${p.s.tone}" stroke-width="1.5"/>` : '');
      const lab = metric !== 'volume' && (h.kind === 'load' || h.kind === 'added') && showLab.has(p)
        ? `<text class="hist-rep" x="${p.cx}" y="${p.cy - 12}" text-anchor="middle">×${p.s.top.reps}</text>` : '';
      return `<g class="hist-pt" onclick="FORGE.histPick(${p.s.t})">
        <circle cx="${p.cx}" cy="${p.cy}" r="18" fill="transparent"/>${ring}
        <circle cx="${p.cx}" cy="${p.cy}" r="${on ? 5.5 : 4.5}" fill="${p.s.tone}"/>${lab}</g>`;
    }).join('');

    const aria = `${h.name}, ${metric === 'volume' ? 'volume' : 'best set'} per session, ${vis.length} sessions`;
    return `<svg class="hist-svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${aria}">
      ${grid}${months}${guide}<path class="hist-line" d="${path}"/>${dots}</svg>`;
  }

  function renderHistory() {
    const hs = state.hist;
    if (!hs) return;
    const content = document.getElementById('info-panel-content');
    const panel = document.getElementById('info-panel');
    if (!content || !panel) return;
    const h = exerciseHistory(hs.id);
    const metric = state.histMetric || 'load';
    const range = state.histRange || 'all';

    let cut = null;
    if (range !== 'all') {
      const d = new Date();
      d.setMonth(d.getMonth() - (range === '3m' ? 3 : 6));
      d.setHours(0, 0, 0, 0);
      cut = d.getTime();
    }
    const vis = cut === null ? h.sessions : h.sessions.filter(s => s.t >= cut);
    // v0.57.2: incline-only sessions are listed and can be picked, but stay off the chart.
    const incVis = (h.inclineSessions || []).filter(s => cut === null || s.t >= cut);
    const listed = vis.concat(incVis).sort((a, b) => a.t - b.t);
    // Opened from a workout, it starts on the last session at today's reps, so it
    // says what the Trend card said.
    const sel = listed.find(s => s.t === hs.sel) || vis.filter(s => s.ran === hs.ran).pop() || vis[vis.length - 1] || listed[listed.length - 1] || null;

    // The record line uses the stored record, the same one the PRs tab shows.
    const pr = Store.getPRs()[hs.id];
    let recTxt = '';
    if (pr) {
      const txt = r => (r.mode === 'time' || r.isTime) ? `${r.bestTime}s` : r.mode === 'reps' ? `${r.bestReps} reps` : prSetDisplay(r);
      // v0.61.3: the weighted and the plain one, each with its own date.
      recTxt = recsOf(pr).map(r => `Record <b>${txt(r)}</b>${r.date ? ' \u00b7 ' + histDate(Date.parse(r.date)) : ''}`).join('<br>');
    }

    const seg = (items, cur, fn) => items.map(([id, label]) =>
      `<button class="hist-seg-btn${id === cur ? ' active' : ''}" aria-pressed="${id === cur}" onclick="FORGE.${fn}('${id}')">${label}</button>`).join('');

    const loadUnit = h.kind === 'far' ? 'best set' : h.kind === 'time' ? 'longest hold' : h.kind === 'reps' ? 'best set' : h.paired ? 'top set · per hand' : 'top set';
    const volUnit = h.kind === 'far' ? 'in all' : h.kind === 'time' || h.kind === 'carry' ? 'total time' : h.kind === 'reps' ? 'total reps' : h.paired ? `${wUnit()} moved · both hands` : `${wUnit()} moved`;

    let readout = '';
    if (sel) {
      // v0.70.1: from the first to the last session at the reps of the one picked.
      const like = vis.filter(s => s.ran === sel.ran);
      const at = mixedReps(vis, sel.ran) ? atReps(sel.ran).replace(/^./, c => c.toUpperCase()) + ': ' : '';
      const delta = like.length >= 2 ? histDelta(h, metric, like[0], like[like.length - 1]) : null;
      readout = `
        <div class="hist-readout">
          <div class="hist-big"><span>${metric === 'volume' ? histVolLabel(h.kind, sel.vol, sel.top.x.long) : histTopLabel(h.kind, sel)}</span><small>${metric === 'volume' ? volUnit : loadUnit}</small></div>
          <div class="hist-meta">${histDate(sel.on)} · ${sel.dayName} · ${sel.sets.length} set${sel.sets.length === 1 ? '' : 's'}</div>
          <div class="hist-delta ${sel.incline ? '' : delta ? delta.dir : ''}">${sel.incline ? `On ${sel.top.x.angle === 'decline' ? 'a decline' : 'an incline'}: not on the chart or in records` : delta ? at + delta.long : at ? at + 'one session, nothing to compare yet' : 'One session in this range'}</div>
        </div>`;
    }

    const W = Math.max(280, Math.min(panel.clientWidth || window.innerWidth, 480) - 40);
    let chart;
    if (vis.length >= HIST_MIN_POINTS) {
      chart = histChart(h, vis, metric, cut === null ? h.sessions[0].t - 6 * 864e5 : cut, sel, W);
    } else {
      chart = `<div class="hist-empty">
        <div>Chart starts at ${HIST_MIN_POINTS} sessions</div>
        <span>${vis.length ? `${vis.length} logged in this range` : h.sessions.length ? 'None logged in this range' : 'Nothing logged for this move yet'}</span>
      </div>`;
    }

    let note = '';
    if (metric === 'volume' && h.kind === 'added') {
      note = bwGiven(Store.getSettings()) ? 'Volume here is your bodyweight minus the assist, times reps, so it drops when you lose weight even as the assist comes off.'
        : assumedBwNote('Volume here');
    } else if (metric === 'volume' && h.kind === 'load' && vis.some(s => s.sets.some(x => !x.load))) {
      note = 'Bodyweight sets count as zero load, so volume only sees the added weight.';
    }

    const pills = sel ? sel.sets.map(x =>
      `<span class="hist-pill${x === sel.top.x ? ' top' : ''}">${h.kind === 'time' ? x.secs + 's' : x.label}</span>`).join('') : '';

    const rows = listed.slice().reverse().map(s => `
      <button class="hist-row${s === sel ? ' active' : ''}${s.incline ? ' incline' : ''}" aria-pressed="${s === sel}" onclick="FORGE.histPick(${s.t})">
        <span class="hist-row-date">${histDate(s.on)}</span>
        <span class="hist-row-code" style="color:${s.tone.replace('-line', '-ink')}">${s.dayName}</span>
        <span class="hist-row-top">${histTopLabel(h.kind, s)}</span>
        <span class="hist-row-vol">${histVolLabel(h.kind, s.vol, s.top.x.long)}</span>
      </button>`).join('');

    panel.classList.remove('power', 'hypertrophy', 'calisthenics', 'core', 'kettlebell');
    content.innerHTML = `
      <div class="hist">
        <div class="hist-head">
          <div class="info-panel-title">${h.name}</div>
          ${recTxt ? `<div class="hist-record">${recTxt}</div>` : ''}
        </div>
        <div class="hist-controls">
          <div class="hist-seg" role="group" aria-label="Measure">${seg([['load', h.kind === 'time' || h.kind === 'far' ? 'Best' : h.kind === 'reps' ? 'Reps' : 'Load'], ['volume', h.kind === 'far' ? 'Distance' : 'Volume']], metric, 'histMetric')}</div>
          <div class="hist-seg hist-range" role="group" aria-label="Range">${seg([['3m', '3M'], ['6m', '6M'], ['all', 'All']], range, 'histRange')}</div>
        </div>
        ${readout}
        ${chart}
        ${note ? `<div class="hist-note">${note}</div>` : ''}
        ${sel ? `<div class="hist-sets"><div class="hist-label">Sets · ${histDate(sel.on)}</div><div class="hist-pills">${pills}</div></div>` : ''}
        ${rows ? `<div class="hist-list">
          <div class="sheet-section-label hist-list-head"><span>Sessions</span><span>${h.kind === 'time' || h.kind === 'reps' || h.kind === 'far' ? 'Best · total' : h.kind === 'carry' ? 'Top set · time' : 'Top set · vol'}</span></div>
          ${rows}
        </div>` : ''}
        ${(o => (o && !o.off ? `<button class="action-btn own-second" id="hist-edit" onclick="FORGE.ownEdit('${o.id}')">Edit this move</button>` : ''))(isOwn(h.id) && ownAll()[h.id])}
      </div>`;
  }

  // today: opened from an exercise, so it takes that workout's color.
  function openHistory(exerciseId, today) {
    if (!exerciseId) return;
    const ex = today && state.workoutActive ? activeExercises()[state.currentExerciseIndex] : null;
    state.hist = { id: exerciseId, sel: null, ran: ex && ex.id === exerciseId ? repsName(ex.reps) : null };
    if (window.ForgeFigures) window.ForgeFigures.stopAll();
    renderHistory();
    showPanel('info-panel', today ? activeDay() : null);
    const panel = document.getElementById('info-panel');
    if (panel) panel.scrollTop = 0;
  }

  function histMetric(m) { state.histMetric = m === 'volume' ? 'volume' : 'load'; renderHistory(); }
  function histRange(r) { state.histRange = (r === '3m' || r === '6m') ? r : 'all'; if (state.hist) state.hist.sel = null; renderHistory(); }
  function histPick(t) { if (state.hist) { state.hist.sel = Number(t); renderHistory(); } }

  function checkAndUpdateTimePR(exerciseId, exerciseName, seconds) {
    const prs = Store.getPRs();
    const prev = prs[exerciseId];
    const isFirst = !prev || !prev.bestTime;
    if (isFirst || seconds > prev.bestTime) {
      prs[exerciseId] = {
        name: exerciseName,
        mode: 'time',
        bestTime: seconds,
        date: new Date().toISOString(),
        isTime: true,
        prVersion: 2
      };
      Store.savePRs(prs);
      return isFirst ? false : prev;   // first entry records silently; a beaten record is handed back
    }
    return false;
  }

  // ===== REST TIMER =====
  // Counts down from a fixed end TIMESTAMP instead of subtracting 1 per tick.
  // Phones throttle background timers, so the old way silently paused when the
  // screen locked. Clock math can't drift: remaining = endAt minus now.
  function startTimer(duration) {
    stopTimer();
    state.timerRemaining = duration;
    state.timerTotal = duration;
    state.timerEndAt = Date.now() + duration * 1000;
    state.timerRunning = true;
    scheduleRestSounds();
    syncTimerUI();
    state.timerInterval = setInterval(() => {
      const msLeft = state.timerEndAt - Date.now();
      if (msLeft > 0) syncRestSounds();
      state.timerRemaining = Math.max(0, Math.round(msLeft / 1000));
      syncTimerUI();
      // Buzz once, just before the first pip, so it lines up with the sound.
      if (!restBuzzed && msLeft <= 3600) {
        restBuzzed = true;
        buzzCountdown(msLeft);
      }
      if (msLeft <= 0) {
        stopTimer(true);   // true = let the final tone and buzz finish
        const display2 = document.getElementById('timer-display');
        if (display2) display2.textContent = 'Done!';
      }
    }, 500);
  }

  // Updates the rest timer on screen without re-rendering the page, so
  // numbers you have typed but not saved yet are left alone.
  function syncTimerUI() {
    const running = state.timerRunning;
    const box = document.getElementById('rest-timer');
    if (!box) return;
    box.classList.toggle('active', running);
    const display = document.getElementById('timer-display');
    if (display && running) display.textContent = formatTime(state.timerRemaining);
    const label = document.getElementById('timer-label');
    if (label) label.textContent = running ? 'Resting' : 'Rest';
    const badge = document.getElementById('timer-badge');
    if (badge) badge.textContent = running ? 'Stop' : (badge.dataset.label || 'Start');
    const ext = document.getElementById('timer-extend');
    if (ext) ext.hidden = !running;
    const bar = document.getElementById('timer-bar');
    if (bar) bar.style.width = (running && state.timerTotal ? Math.round(100 * state.timerRemaining / state.timerTotal) : 0) + '%';
  }

  // +15s: pushes the end time out. Works because the timer is clock-based.
  // The countdown is booked against the old end time, so rebook it.
  function extendTimer(sec) {
    if (!state.timerRunning) return;
    state.timerEndAt += sec * 1000;
    state.timerTotal = (state.timerTotal || 0) + sec;
    state.timerRemaining = Math.max(0, Math.round((state.timerEndAt - Date.now()) / 1000));
    scheduleRestSounds();
    syncTimerUI();
  }

  // finished = true only when the rest ran out on its own. Then the final
  // tone, booked for exactly zero, is allowed to play if it is on time. Every other stop
  // (Stop button, saving a set, leaving the exercise) silences it.
  function stopTimer(finished) {
    if (state.timerInterval) {
      clearInterval(state.timerInterval);
      state.timerInterval = null;
    }
    if (finished === true) {
      // v0.66.2: beeps the paused sound clock would play late are dropped.
      if (restSoundsLate()) stopRestTones();
      restBuzzed = false;
    } else cancelRestSounds();
    state.timerRunning = false;
    syncTimerUI();
  }

  function toggleTimer(duration) {
    if (state.timerRunning) {
      stopTimer();
      const display = document.getElementById('timer-display');
      if (display) display.textContent = formatTime(duration);
    } else {
      startTimer(duration);
    }
  }

  // ===== REST COUNTDOWN (v0.26) =====
  // Pips at 3, 2 and 1 seconds left, then three quick high beeps on zero.
  // All of it is booked on the audio clock the moment the rest starts, so
  // it lands on the exact second even if the phone slows the page down.
  // The vibration can't be booked that far ahead (browsers cap a pattern
  // at 10 s per step), so it goes out once, 3.6 s before the end.
  // v0.26: about 10 dB louder and pitched up into the 2 to 3 kHz band,
  // where ears are sharpest and music is thinnest. It has its own path to
  // the speaker with a limiter, because the shared effects compressor
  // would squash any boost straight back down.
  let restSounds = [];     // booked tones, kept so they can be cancelled
  let restZeroAt = null;   // the sound clock's time the zero beeps are booked for
  let restBuzzed = false;  // has this rest's vibration gone out yet
  let restBus = null;      // the alert's own path to the speaker
  let restOut = null;      // its level control, so a volume change applies at once
  // v0.27: the level is a setting (Settings > Rest alert volume), 0 to 10.
  // 10 is the v0.26 level, which peaks just under full scale after the
  // limiter. Each step down is 2.5 dB; 0 is silent (the vibration stays).
  // The default, 8, is 5 dB under v0.26 and still about 5 dB over v0.21.
  const REST_MAX = 0.5, REST_STEP_DB = 2.5, REST_VOL_DEFAULT = 8;
  function restVolume() {
    const v = Store.getSettings().restVolume;
    return typeof v === 'number' ? clampVol(v) : REST_VOL_DEFAULT;
  }
  function clampVol(v) { return Math.max(0, Math.min(10, Math.round(v))); }
  function restGain(v) { return v <= 0 ? 0 : REST_MAX * Math.pow(10, -(10 - v) * REST_STEP_DB / 20); }

  function stopRestTones() {
    restSounds.forEach(o => { try { o.stop(); } catch (e) {} });
    restSounds = [];
    restZeroAt = null;
  }
  function cancelRestSounds() {
    stopRestTones();
    // Only cancel a vibration that actually went out.
    if (restBuzzed) { try { navigator.vibrate(0); } catch (e) {} }
    restBuzzed = false;
  }

  // Built once: low-pass, level, limiter, speaker.
  function getRestBus(ctx) {
    if (restBus) return restBus;
    const lp = ctx.createBiquadFilter();   // takes the fizz off the square wave
    lp.type = 'lowpass';
    lp.frequency.value = 6000;
    const out = ctx.createGain();
    out.gain.value = restGain(restVolume());
    restOut = out;
    const lim = ctx.createDynamicsCompressor();  // safety net against clipping
    lim.threshold.value = -3;
    lim.knee.value = 0;
    lim.ratio.value = 20;
    lim.attack.value = 0.001;
    lim.release.value = 0.05;
    lp.connect(out); out.connect(lim); lim.connect(ctx.destination);
    restBus = lp;
    return restBus;
  }

  // One square-wave beep: sharp start, flat top, quick fade.
  function restBeep(ctx, bus, t, freq, len) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'square';
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(1, t + 0.005);
    g.gain.setValueAtTime(1, t + len - 0.01);
    g.gain.linearRampToValueAtTime(0.0001, t + len);
    o.connect(g); g.connect(bus);
    o.start(t); o.stop(t + len + 0.02);
    restSounds.push(o);
  }

  function scheduleRestSounds() {
    cancelRestSounds();
    bookRestTones();
  }

  // v0.66.2: the sound clock can stop while another app is open, and the
  // screen's clock doesn't. Everything booked then plays late by as long as it
  // was stopped (Jonny's beeps came about 5 seconds after Done).
  // True when the zero beeps would land away from the end of the rest.
  const REST_DRIFT_S = 0.15;
  function restSoundsLate() {
    if (restZeroAt === null || !audioCtx) return false;
    if (audioCtx.state !== 'running') return true;
    const zero = audioCtx.currentTime + (state.timerEndAt - Date.now()) / 1000;
    return Math.abs(restZeroAt - zero) > REST_DRIFT_S;
  }
  // Runs on every tick of the rest, when FORGE is back on screen and when the
  // sound starts again: books what is left again, or drops it if the rest is over.
  function syncRestSounds() {
    if (restZeroAt === null || !audioCtx) return;
    const over = Date.now() - state.timerEndAt;
    if (over >= 0) {
      // The zero beeps last about half a second. Past that, nothing should sound.
      if (over > 700 || restSoundsLate()) stopRestTones();
      return;
    }
    if (audioCtx.state !== 'running') {
      if (document.visibilityState !== 'hidden') getAudio();   // wake it; statechange comes back here
      return;
    }
    if (restSoundsLate()) { stopRestTones(); bookRestTones(); }
  }

  function bookRestTones() {
    try {
      const ctx = getAudio();   // the one shared audio context
      if (!ctx) return;
      const bus = getRestBus(ctx);
      if (restVolume() === 0) return;   // silent: the vibration still goes out
      const now = ctx.currentTime;
      const secLeft = (state.timerEndAt - Date.now()) / 1000;
      // Pips: 2000 Hz, short.
      [3, 2, 1].forEach(k => {
        const t = now + secLeft - k;
        if (t >= now) restBeep(ctx, bus, t, 2000, 0.1);
      });
      // Zero: 3000 Hz, beep-beep-beep. A pulse cuts through music
      // better than one held tone.
      const t = now + Math.max(0, secLeft);
      [0, 0.2, 0.4].forEach(d => restBeep(ctx, bus, t + d, 3000, 0.14));
      restZeroAt = t;
    } catch (e) {}
  }

  // One vibration pattern covering the whole countdown: short buzzes on the
  // pips, a long one on zero. Patterns alternate buzz, pause, buzz, so it
  // starts with a 0 ms buzz to open on a pause. Screen-on only: browsers
  // refuse to vibrate a page that isn't showing.
  function buzzCountdown(msLeft) {
    try {
      if (!navigator.vibrate || !restVibrateOn()) return;
      const marks = [3000, 2000, 1000, 0].map(k => msLeft - k).filter(a => a >= 0);
      const pattern = [0];
      let cursor = 0;
      marks.forEach((a, i) => {
        const len = i === marks.length - 1 ? 500 : 100;
        pattern.push(Math.max(0, Math.round(a - cursor)), len);
        cursor = a + len;
      });
      navigator.vibrate(pattern);
    } catch (e) {}
  }

  function formatTime(seconds) {
    if (seconds <= 0) return '0:00';
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  }

  // ===== WEIGHT INPUT HELPERS =====
  function adjWeight(amount) {
    state.savedAt = null;   // a changed number is a new set, not a double tap
    const input = document.getElementById('weight-input');
    if (!input) return;
    const current = parseFloat(input.value) || 0;
    const ex = activeExercises()[state.currentExerciseIndex];
    if (isBwMove(ex) && state.bw) {
      // One scale through zero: + steps toward added weight, − toward
      // assistance. A typed number with no sign yet only changes size.
      const b = state.bw;
      const current = Math.abs(parseFloat(input.value) || 0);   // the sign is kept in b
      const step = Math.sign(amount) * wStep();
      if (b.pending) {
        const n = Math.max(0, Math.round((current + step) * 100) / 100);
        input.value = n;
        if (n === 0) b.pending = false;
      } else {
        const v = Math.round(((b.sign || 0) * current + step) * 100) / 100;
        b.sign = Math.sign(v);
        input.value = Math.abs(v);
      }
      bwRefresh();
      return;
    }
    // amount carries the direction; the step is 5 lb or 2.5 kg (v0.45).
    input.value = Math.max(0, Math.round((current + Math.sign(amount) * wStep()) * 100) / 100);
    updatePairTotal();
  }

  function adjSeconds(amount) {
    state.savedAt = null;   // a changed number is a new set, not a double tap
    const input = document.getElementById('seconds-input');
    if (!input) return;
    const current = parseInt(input.value) || 0;
    input.value = Math.max(0, current + amount);
    numberGiven(input.id);
    showFixedTime();
  }

  // ===== STOPWATCH =====
  // v0.62.2: the only way to put a time on a hold or a carry. The seconds box
  // shows once it has stopped, to fix the time if you tapped late.
  // The second half of a double tap does nothing: it would start over and lose
  // the time it just took.
  const STOPWATCH_TAP_MS = 400;
  let stopwatchTap = null;
  function toggleStopwatch() {
    const now = performance.now();
    if (stopwatchTap !== null && now - stopwatchTap < STOPWATCH_TAP_MS) return;
    stopwatchTap = now;
    if (state.stopwatchRunning) finishStopwatch(); else startStopwatch();
  }
  // Stops, and puts the time in the box. No render: only these parts change,
  // so a typed weight stays.
  function finishStopwatch() {
    stopStopwatch();
    const input = document.getElementById('seconds-input');
    if (input) input.value = state.stopwatchElapsed;
    showSecondsRow(true);
    numberGiven('seconds-input');
    showFixedTime();
    const widget = document.getElementById('stopwatch-widget');
    if (widget) {
      widget.classList.remove('running');
      const icon = widget.querySelector('.stopwatch-icon');
      if (icon) { icon.classList.remove('ti-player-stop'); icon.classList.add('ti-player-play'); }
    }
  }
  function showSecondsRow(on) {
    const row = document.getElementById('seconds-row'), again = document.getElementById('stopwatch-again');
    if (row) row.hidden = !on;
    if (again) again.hidden = !on;
  }
  // The big time follows the box, so the screen never shows two times.
  function showFixedTime() {
    const input = document.getElementById('seconds-input'), display = document.getElementById('stopwatch-display');
    if (input && display && !state.stopwatchRunning) display.textContent = formatTime(parseInt(input.value) || 0);
  }

  function startStopwatch() {
    state.stopwatchRunning = true;
    state.stopwatchStart = Date.now();
    state.stopwatchElapsed = 0;
    state.stopwatchInterval = setInterval(() => {
      state.stopwatchElapsed = Math.round((Date.now() - state.stopwatchStart) / 1000);
      const display = document.getElementById('stopwatch-display');
      if (display) display.textContent = formatTime(state.stopwatchElapsed);
      // Pulse the widget
      const widget = document.getElementById('stopwatch-widget');
      if (widget && !widget.classList.contains('running')) widget.classList.add('running');
    }, 250);
    // The last time is gone: this is a new one. A set being edited keeps its own.
    const input = document.getElementById('seconds-input');
    if (state.editingSetIndex === null) {
      if (input) input.value = '';
      showSecondsRow(false);
    } else {
      const again = document.getElementById('stopwatch-again');
      if (again) again.hidden = true;
    }
    numberGiven('seconds-input');
    // Update UI immediately
    const display = document.getElementById('stopwatch-display');
    if (display) display.textContent = '0:00';
    const widget = document.getElementById('stopwatch-widget');
    if (widget) widget.classList.add('running');
    const icon = widget ? widget.querySelector('.stopwatch-icon') : null;
    if (icon) { icon.classList.remove('ti-player-play'); icon.classList.add('ti-player-stop'); }
  }

  function stopStopwatch() {
    if (state.stopwatchInterval) {
      clearInterval(state.stopwatchInterval);
      state.stopwatchInterval = null;
    }
    if (state.stopwatchRunning) {
      state.stopwatchElapsed = Math.round((Date.now() - state.stopwatchStart) / 1000);
    }
    state.stopwatchRunning = false;
  }

  function getDefaultReps(repsStr) {
    if (/fail|max/i.test(repsStr)) return 8;   // v0.61.8: "max ea" too, which opened on 0
    const match = repsStr.match(/(\d+)/);
    return match ? parseInt(match[1]) : 0;
  }

  function adjReps(amount) {
    state.savedAt = null;   // a changed number is a new set, not a double tap
    const input = document.getElementById('reps-input');
    if (!input) return;
    const current = parseInt(input.value) || 0;
    input.value = Math.max(0, current + amount);
    numberGiven(input.id);
  }


  // ===== FORGE FX: shared audio, splash strike, PR celebration =====
  // One AudioContext for the whole app. Browsers cap how many can exist, and
  // the old code made a new one for every sound, so a long session could go
  // silent. Everything below (and the rest timer alert) shares this one.
  let audioCtx = null, fxMaster = null, fxNoiseBuf = null;
  function getAudio() {
    try {
      if (!audioCtx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        audioCtx = new AC();
        audioCtx.addEventListener('statechange', syncRestSounds);   // v0.66.2
        fxMaster = audioCtx.createGain();
        fxMaster.gain.value = 0.9;
        const comp = audioCtx.createDynamicsCompressor();
        comp.threshold.value = -14;
        comp.ratio.value = 4;
        fxMaster.connect(comp);
        comp.connect(audioCtx.destination);
        fxNoiseBuf = audioCtx.createBuffer(1, audioCtx.sampleRate * 2, audioCtx.sampleRate);
        const d = fxNoiseBuf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      // Not just 'suspended': an iPhone says 'interrupted' after another app took the sound.
      if (audioCtx.state !== 'running') audioCtx.resume().catch(() => {});
      return audioCtx;
    } catch (e) { return null; }
  }
  // Browsers only allow sound after a tap. A tap anywhere unlocks it, so the
  // rest timer alert can still sound when it fires on its own later. Every tap,
  // not only the first (v0.66.2): another app can take the sound away again.
  document.addEventListener('pointerdown', getAudio);

  function fxEnv(g, t, peak, decay) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
  }
  function fxTone(freq, peak, decay, t) {
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.frequency.value = freq;
    fxEnv(g, t, peak, decay);
    o.connect(g); g.connect(fxMaster);
    o.start(t); o.stop(t + decay + 0.05);
  }
  function fxNoise(t, dur, freq, q, peak, decay) {
    const s = audioCtx.createBufferSource(), f = audioCtx.createBiquadFilter(), g = audioCtx.createGain();
    s.buffer = fxNoiseBuf; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    fxEnv(g, t, peak, decay);
    s.connect(f); f.connect(g); g.connect(fxMaster);
    s.start(t, Math.random()); s.stop(t + dur);
  }
  // Struck steel: a pitch-dropping thud, a noise crack, then ringing partials
  // at mismatched frequencies. The 1318 / 1322.5 pair beats about 4.5 times a
  // second, which is the shimmer that makes it sound like metal.
  function soundClang(k) {
    if (!getAudio()) return;
    const t = audioCtx.currentTime + 0.004;
    const th = audioCtx.createOscillator(), tg = audioCtx.createGain();
    th.frequency.setValueAtTime(150, t);
    th.frequency.exponentialRampToValueAtTime(46, t + 0.16);
    fxEnv(tg, t, 0.5 * k, 0.24);
    th.connect(tg); tg.connect(fxMaster); th.start(t); th.stop(t + 0.3);
    fxNoise(t, 0.08, 3800, 0.7, 0.7 * k, 0.05);
    [[612, .07, .9], [1318, .13, 1.7], [1322.5, .10, 1.7], [3641, .07, .55], [5210, .035, .3], [7120, .02, .18]]
      .forEach(p => fxTone(p[0], p[1] * k, p[2] * (0.8 + 0.3 * k), t));
  }
  function soundTap() {
    if (!getAudio()) return;
    const t = audioCtx.currentTime + 0.004;
    fxNoise(t, 0.05, 4200, 0.9, 0.25, 0.03);
    [[1560, .07, .32], [1566, .05, .32], [4310, .03, .14]].forEach(p => fxTone(p[0], p[1], p[2], t));
  }
  function soundBoom() {
    if (!getAudio()) return;
    const t = audioCtx.currentTime + 0.004;
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.frequency.setValueAtTime(72, t);
    o.frequency.exponentialRampToValueAtTime(44, t + 0.5);
    fxEnv(g, t, 0.55, 0.6);
    o.connect(g); g.connect(fxMaster); o.start(t); o.stop(t + 0.7);
  }
  // Quench: the seam cooling. Filtered noise whose cutoff falls as it fades.
  function soundHiss(dur, k) {
    if (!getAudio()) return;
    const t = audioCtx.currentTime + 0.004;
    const s = audioCtx.createBufferSource(), f = audioCtx.createBiquadFilter(), g = audioCtx.createGain();
    s.buffer = fxNoiseBuf; f.type = 'highpass';
    f.frequency.setValueAtTime(7000, t);
    f.frequency.exponentialRampToValueAtTime(2400, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.05 * k, t + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(fxMaster);
    s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }

  // --- animation helpers
  // v0.61.2: the opening logo, the PR celebration and the demo figures play even
  // with Reduce Motion on (each is short, and without them the app looked
  // broken). v0.61.8: so does the recap banner. The setting still calms the
  // What's new card.
  const REDUCE_MOTION = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  let fxTimers = [];
  function fxLater(ms, fn) { fxTimers.push(setTimeout(fn, ms)); }
  function fxAnim(el, frames, delay, dur, easing) {
    if (!el || !el.animate) return null;
    return el.animate(frames, { delay: delay, duration: dur, easing: easing || 'linear', fill: 'both' });
  }
  // v0.62: the logo is a raised tile, so its edges can't be turned with the
  // hammer: the light stays put. js/logo.js holds the amber piece's outline at
  // every angle, and fxDraw() swaps it in. Until something moves, a mark is
  // the still logo from the shapes in index.html.
  let fxMarks = 0;
  function logoMark() {
    const L = FORGE_LOGO, id = 'fx' + (++fxMarks), d = L.frames[0][1];
    const edge = (fill, at, soft, o) => `<path class="fx-edge" d="${L.out}${d}" fill="${fill}" fill-rule="evenodd" transform="${at}" filter="url(#${soft})" opacity="${o}"></path>`;
    const bloom = (r, n) => `<ellipse class="fx-bloom" rx="${r}" ry="${r * 0.3}" fill="url(#lg-bloom-${n})" transform="translate(${L.strike.join(' ')}) rotate(-13.5)"></ellipse>`;
    return `<svg viewBox="0 0 100 100"><use href="#lg-base"></use></svg>
      <svg class="fx-top" viewBox="0 0 100 100">
        <defs>
          <clipPath id="${id}-c"><path class="fx-shape" d="${d}"></path></clipPath>
          <radialGradient id="${id}-h" class="fx-hot-g" gradientUnits="userSpaceOnUse" cx="${L.strike[0]}" cy="${L.strike[1]}" r="66">${HOT_STOPS.map(x => `<stop offset="${x}"></stop>`).join('')}</radialGradient>
        </defs>
        <g clip-path="url(#${id}-c)">
          <path class="fx-shape" d="${d}" fill="url(#lg-amber)"></path><path d="${L.shine}" fill="url(#lg-shine-a)"></path>
          ${edge('#8A3C00', L.deep, 'lg-soft', L.shade)}${edge('#FFF0C4', L.light, 'lg-fine', 0.88)}
        </g>
        <path class="fx-shape fx-cold" d="${d}" fill="#0E0F11"></path>
        <g class="fx-hot" style="display:none"><path d="${L.seam}" fill="url(#${id}-h)"></path>${bloom(36, 'a')}${bloom(19, 'b')}${bloom(10, 'c')}</g>
        <g class="fx-swing"></g><g class="fx-heat"></g>
      </svg>`;
  }
  // The line's heat, 1 white-hot to 0 cold, as a color, and how it falls off
  // from the strike point outward.
  const HOT_STOPS = [0, 0.06, 0.14, 0.24, 0.36, 0.5, 0.65, 0.8, 1];
  const HEAT = [[0, 42, 10, 2], [0.15, 184, 51, 10], [0.38, 255, 122, 20], [0.62, 255, 182, 46], [0.82, 255, 233, 138], [1, 255, 255, 255]];
  function heatColor(h) {
    const i = Math.max(1, HEAT.findIndex(s => h <= s[0]));
    const a = HEAT[i - 1], b = HEAT[i], u = (h - a[0]) / (b[0] - a[0]);
    return 'rgb(' + [1, 2, 3].map(k => Math.round(a[k] + (b[k] - a[k]) * u)).join(',') + ')';
  }
  // Draws one frame: the hammer at this many degrees, the line this hot.
  function fxDraw(mark, deg, heat) {
    const F = FORGE_LOGO.frames;
    let n = F.findIndex(f => f[0] >= deg);
    if (n < 0) n = F.length - 1;
    else if (n > 0 && deg - F[n - 1][0] < F[n][0] - deg) n--;
    if (mark.fxFrame !== n) {
      mark.fxFrame = n;
      mark.querySelectorAll('.fx-shape').forEach(p => p.setAttribute('d', F[n][1]));
      mark.querySelectorAll('.fx-edge').forEach(p => p.setAttribute('d', FORGE_LOGO.out + F[n][1]));
    }
    const hot = mark.querySelector('.fx-hot');
    if (!hot) return;
    if (heat < 0.005) { hot.style.display = 'none'; return; }
    hot.style.display = '';
    const g = mark.querySelector('.fx-hot-g');
    g.setAttribute('r', (40 + 26 * heat).toFixed(1));
    [...g.children].forEach((s, i) => {
      const x = HOT_STOPS[i];
      s.setAttribute('stop-color', heatColor(heat * Math.pow(1 - x, 1.45)));
      s.setAttribute('stop-opacity', (Math.min(1, heat * 4) * Math.min(1, (1 - x) * 5)).toFixed(3));
    });
    const b = mark.querySelectorAll('.fx-bloom');
    b[0].setAttribute('opacity', (0.8 * heat).toFixed(3));
    b[1].setAttribute('opacity', Math.pow(heat, 1.5).toFixed(3));
    b[2].setAttribute('opacity', Math.pow(heat, 1.5).toFixed(3));
  }
  // The mark, ready to move, and the pieces the animations below run on.
  // .fx-swing and .fx-heat draw nothing: their rotation and opacity are the
  // swing and the heat, and fxDrive() reads them off each frame.
  function fxParts(mark) {
    const q = s => mark.querySelector(s);
    if (!q('.fx-top')) { q('.fx-shake').innerHTML = logoMark(); mark.fxFrame = 0; }
    return { cold: q('.fx-cold'), heat: q('.fx-heat'), swing: q('.fx-swing'), shake: q('.fx-shake'), glow: q('.fx-glow'), crop: q('.fx-crop') };
  }
  function fxDrive(mark, anims) {
    const run = mark.fxRun = {};   // a new strike on the same mark ends the last one's loop
    const swing = mark.querySelector('.fx-swing'), heat = mark.querySelector('.fx-heat');
    const live = () => mark.isConnected && anims.some(a => a && a.playState === 'running');
    const step = () => {
      if (mark.fxRun !== run) return;
      if (!live()) { mark.classList.remove('fx-live'); fxDraw(mark, 0, 0); return; }
      fxFollow(mark, swing, heat);
      requestAnimationFrame(step);
    };
    if (live()) mark.classList.add('fx-live');
    step();
  }
  // The frame the two hidden pieces are at.
  function fxFollow(mark, swing, heat) {
    const m = /matrix\(([^,]+),([^,]+)/.exec(getComputedStyle(swing).transform);
    fxDraw(mark, m ? Math.atan2(+m[2], +m[1]) * 180 / Math.PI : 0, +getComputedStyle(heat).opacity || 0);
  }
  // v0.69.1: a clock that only counts what was on the screen. Left to
  // themselves, animations run on the phone's clock from the moment they are
  // made, so a phone that is slow to draw (an iPhone in Low Power Mode, opening
  // the app) skips whatever fell between two frames, and the strike looks
  // rushed. Here they stand still and are moved on by hand, one frame at a time
  // and never more than FX_STEP: normal speed down to 15 frames a second, and
  // slower instead of shorter below that.
  // cues: [ms, what to do], in order. Each runs once.
  // calm: hold the first picture until frames have come steadily for this long
  // (1.5 s at most). An iPhone starts drawing while its own opening animation
  // still covers the page, so the start of the strike was over before it showed.
  const FX_STEP = 66, IOS = !!(window.CSS && CSS.supports && CSS.supports('-webkit-touch-callout', 'none'));
  function fxClock(anims, cues, draw, calm) {
    anims = anims.filter(a => a && a.pause);
    let t = 0, last = null, quiet = 0, waited = 0;
    const put = () => anims.forEach(a => { if (a.playState !== 'idle') a.currentTime = t; });   // idle: a cue has cancelled it
    anims.forEach(a => a.pause());
    put();
    const step = now => {
      const gap = last === null ? 0 : Math.max(0, now - last);
      last = now;
      if (quiet < calm && waited < 1500) {
        waited += gap;
        quiet = gap > FX_STEP ? 0 : quiet + gap;
        requestAnimationFrame(step);
        return;
      }
      t += Math.min(FX_STEP, gap);
      put();
      while (cues.length && cues[0][0] <= t) cues.shift()[1]();
      draw(t);
      if (cues.length) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  // The line at the strike: white-hot where the hammer lands, then cooling from
  // the ends inward. taps: lighter blows before it, as [ms, heat].
  function fxHeat(el, at, cool, taps) {
    const end = at + cool, f = [{ opacity: 0, offset: 0 }];
    (taps || []).forEach(([ms, h]) => f.push({ opacity: 0, offset: ms / end }, { opacity: h, offset: ms / end }, { opacity: 0, offset: (ms + 170) / end }));
    f.push({ opacity: 0, offset: at / end }, { opacity: 1, offset: at / end }, { opacity: 0.92, offset: (at + 0.18 * cool) / end },
      { opacity: 0.5, offset: (at + 0.52 * cool) / end }, { opacity: 0, offset: 1 });
    return fxAnim(el, f, 0, end);
  }
  function fxGlow(el, at, dur) {
    const end = at + dur;
    return fxAnim(el, [{ opacity: 0, offset: 0 }, { opacity: 0, offset: at / end }, { opacity: 0.5, offset: at / end },
      { opacity: 1, offset: (at + 60) / end }, { opacity: 0, offset: 1 }], 0, end);
  }
  // Blacksmith rhythm, on the PR screen and the recap banner: tap, tap, wind
  // up, strike at 700 ms.
  function fxStrike(mark, p) {
    const swing = fxAnim(p.swing, [
      { transform: 'rotate(26deg)', easing: 'cubic-bezier(.55,0,1,.45)' },
      { transform: 'rotate(0deg)', offset: 200 / 980, easing: 'cubic-bezier(.2,.7,.4,1)' },
      { transform: 'rotate(14deg)', offset: 290 / 980, easing: 'cubic-bezier(.55,0,1,.45)' },
      { transform: 'rotate(0deg)', offset: 380 / 980, easing: 'cubic-bezier(.2,.7,.3,1)' },
      { transform: 'rotate(66deg)', offset: 560 / 980, easing: 'cubic-bezier(.6,0,1,.3)' },
      { transform: 'rotate(0deg)', offset: 700 / 980, easing: 'cubic-bezier(.2,.7,.3,1)' },
      { transform: 'rotate(8deg)', offset: 830 / 980, easing: 'cubic-bezier(.5,0,.8,.4)' },
      { transform: 'rotate(0deg)' }], 0, 980);
    fxDrive(mark, [swing, fxHeat(p.heat, 700, 1200, [[200, 0.45], [380, 0.5]])]);
    fxJolt(p.shake, 700, 3.4);
    fxGlow(p.glow, 700, 1300);
  }
  // amp is a percentage of the mark's height.
  function fxJolt(el, delay, amp) {
    return fxAnim(el, [
      { transform: 'translate(0,0)' }, { transform: 'translate(0,' + amp + '%)', offset: 0.18 },
      { transform: 'translate(0,' + (-amp * 0.45) + '%)', offset: 0.45 },
      { transform: 'translate(0,' + (amp * 0.2) + '%)', offset: 0.7 }, { transform: 'translate(0,0)' }],
      delay, 240, 'ease-out');
  }

  // --- sparks: thick glowing drops with a tail, thrown from the strike point,
  // with gravity.
  // The frame loop only runs while sparks are alive, so it costs nothing idle.
  const fxSystems = [];
  let fxRaf = null, fxLast = 0;
  function fxBurst(canvas, mark, n, power) {
    if (!canvas || !mark) return;
    const host = canvas.parentElement.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const w = Math.round(host.width * dpr), h = Math.round(host.height * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    let sys = fxSystems.find(s => s.canvas === canvas);
    if (!sys) { sys = { canvas: canvas, c2: canvas.getContext('2d'), parts: [] }; fxSystems.push(sys); }
    sys.dpr = dpr;
    const r = mark.getBoundingClientRect();
    const x = r.left - host.left + 0.442 * r.width, y = r.top - host.top + 0.61 * r.height;
    const size = 0.33 + 0.295 * r.width / 232;   // drops sized to the mark
    for (let i = 0; i < n; i++) {
      const a = (-172 + Math.random() * 150) * Math.PI / 180;
      const v = (160 + Math.random() * 380) * power;
      sys.parts.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0,
        max: 0.35 + Math.random() * 0.45, w: (2.6 + Math.random() * 2.6) * size, glow: 8.7 * size });
    }
    if (!fxRaf) { fxLast = performance.now(); fxRaf = requestAnimationFrame(fxLoop); }
  }
  function fxLoop(now) {
    const dt = Math.min(0.05, (now - fxLast) / 1000);
    fxLast = now;
    let alive = false;
    fxSystems.forEach(s => {
      const c2 = s.c2;
      c2.setTransform(1, 0, 0, 1, 0, 0);
      c2.clearRect(0, 0, s.canvas.width, s.canvas.height);
      c2.setTransform(s.dpr, 0, 0, s.dpr, 0, 0);
      s.parts = s.parts.filter(p => (p.life += dt) < p.max);
      s.parts.forEach(p => {
        p.vy += 980 * dt; p.vx *= (1 - 0.8 * dt);
        p.x += p.vx * dt; p.y += p.vy * dt;
        const k = p.life / p.max;
        const col = k < 0.25 ? '255,246,224' : k < 0.6 ? '255,190,90' : '255,110,30';
        const sp = Math.hypot(p.vx, p.vy) || 1, ux = p.vx / sp, uy = p.vy / sp, dir = Math.atan2(uy, ux);
        const rad = p.w * (1 - 0.5 * k), tail = Math.max(rad * 2.5, Math.min(sp * 0.05, rad * 11));
        c2.globalAlpha = Math.min(1, (1 - k) * 1.6);
        c2.fillStyle = 'rgb(' + col + ')';
        c2.shadowColor = 'rgb(255,140,30)'; c2.shadowBlur = p.glow * s.dpr;
        c2.beginPath(); c2.arc(p.x, p.y, rad, dir - Math.PI / 2, dir + Math.PI / 2);
        c2.lineTo(p.x - ux * tail, p.y - uy * tail); c2.closePath(); c2.fill();
      });
      if (s.parts.length) alive = true;
    });
    fxRaf = alive ? requestAnimationFrame(fxLoop) : null;
  }

  // ===== SPLASH =====
  // Silent on purpose: a cold launch from the home screen has no tap yet, so
  // the browser would block the sound anyway.
  function playSplash() {
    const mark = document.getElementById('splash-mark');
    if (!mark) return;
    const p = fxParts(mark);
    const T = 740;   // the strike, in ms from the first frame
    // Open Android's launch circle into the full square, growing to full size.
    const open = 420, ease = 'cubic-bezier(.3,0,.15,1)';
    const grow = fxAnim(mark, [{ transform: 'scale(.9375)' }, { transform: 'scale(1)' }], 0, open, ease);
    const morph = fxAnim(p.crop, [{ clipPath: 'inset(13.22% round 50%)' }, { clipPath: 'inset(0% round 22%)' }], 0, open, ease);
    // Wind up while it grows: hammer lifts out of frame, the metal cools to half heat.
    const cold = fxAnim(p.cold, [{ opacity: 0 }, { opacity: 0.45, offset: 360 / 1020 }, { opacity: 0.45, offset: T / 1020 }, { opacity: 0 }], 0, 1020);
    const swing = fxAnim(p.swing, [
      { transform: 'rotate(0deg)', easing: 'cubic-bezier(.45,0,.35,1)' },
      { transform: 'rotate(58deg)', offset: 360 / 1120 },
      { transform: 'rotate(58deg)', offset: 420 / 1120, easing: 'cubic-bezier(.55,0,.95,.35)' },
      { transform: 'rotate(0deg)', offset: T / 1120, easing: 'cubic-bezier(.2,.7,.3,1)' },
      { transform: 'rotate(7deg)', offset: 870 / 1120, easing: 'cubic-bezier(.5,0,.8,.4)' },
      { transform: 'rotate(0deg)' }], 0, 1120);
    const word = fxAnim(document.getElementById('splash-word'), [
      { opacity: 0, letterSpacing: '40px', paddingLeft: '40px', filter: 'blur(6px)' },
      { opacity: 1, letterSpacing: '16px', paddingLeft: '16px', filter: 'blur(0px)' }],
      900, 520, 'cubic-bezier(.2,.8,.2,1)');
    const tag = fxAnim(document.getElementById('splash-tag'), [{ opacity: 0 }, { opacity: 1 }], 1370, 400, 'ease-out');
    const cool = T + 1000;   // the line is cold and the hammer at rest
    mark.classList.add('fx-live');
    fxClock([grow, morph, cold, swing, fxHeat(p.heat, T, 1000), fxJolt(p.shake, T, 1.03), fxGlow(p.glow, T, 1000), word, tag], [
      // Drop the clip once it is open, so the strike's jolt never shaves an edge.
      [open + 20, () => { p.crop.style.clipPath = 'none'; if (morph) morph.cancel(); }],
      [T, () => fxBurst(document.getElementById('splash-sparks'), mark, 26, 1.25)],
      [cool, () => { mark.classList.remove('fx-live'); fxDraw(mark, 0, 0); }],
      [2000, endSplash]
    ], t => { if (t < cool) fxFollow(mark, p.swing, p.heat); }, IOS ? 350 : 0);
  }

  // ===== PR CELEBRATION =====
  // prev is the record that just got beaten (the PR checks hand it back).
  // Reads the new record from storage and says what changed.
  function prInfo(ex, prev) {
    prev = prev || {};
    const cur = recIn(Store.getPRs()[ex.id], prev.mode) || Store.getPRs()[ex.id] || {};
    const unit = wUnit();
    if (cur.mode === 'far') return { num: prSetDisplay(cur), delta: '<b>' + farGain(cur, prev) + '</b> over ' + prSetDisplay(prev) };
    if (cur.mode === 'time') {
      return { num: cur.bestTime + 's',
        delta: '<b>+' + (cur.bestTime - (prev.bestTime || 0)) + 's</b> over ' + (prev.bestTime || 0) + 's' };
    }
    if (cur.mode === 'reps') {
      const d = cur.bestReps - (prev.bestReps || 0);
      return { num: prSetDisplay(cur),
        delta: '<b>+' + d + ' rep' + (d === 1 ? '' : 's') + '</b> over BW × ' + (prev.bestReps || 0) };
    }
    const dW = isKg() ? shownW(addedLoad(cur) - addedLoad(prev)) : Math.round((addedLoad(cur) - addedLoad(prev)) * 10) / 10;
    const dR = cur.reps - (prev.reps || 0);
    const gain = dW > 0 ? '+' + dW + ' ' + unit : '+' + dR + ' rep' + (dR === 1 ? '' : 's');
    return { num: prSetDisplay(cur),
      delta: '<b>' + gain + '</b> over ' + prSetDisplay(prev) };
  }

  let prTimer = null;
  function showPRCelebration(ex, prev) {
    const ov = document.getElementById('pr-overlay');
    const mark = document.getElementById('pr-mark');
    if (!ov || !mark || !ex) return;
    const info = prInfo(ex, prev);
    document.getElementById('pr-lift').textContent = ex.name;
    document.getElementById('pr-num').textContent = info.num;
    document.getElementById('pr-delta').innerHTML = info.delta;

    clearTimeout(prTimer);
    fxTimers.forEach(clearTimeout); fxTimers = [];
    if (ov.getAnimations) ov.getAnimations({ subtree: true }).forEach(a => a.cancel());
    ov.classList.add('active');
    applyTheme();   // v0.56: dark status bar over the dark celebration
    ov.onclick = dismissPR;

    const p = fxParts(mark);
    fxAnim(ov, [{ opacity: 0 }, { opacity: 1 }], 0, 160, 'ease-out');
    // v0.70.9: the mark has no fade of its own. On an Android phone everything
    // inside it stayed invisible while the rest of this screen showed, and that
    // fade was the only thing on the whole of it. The screen's fade covers it.
    fxAnim(p.cold, [{ opacity: 0.5 }, { opacity: 0.5, offset: 700 / 980 }, { opacity: 0 }], 0, 980);
    fxStrike(mark, p);
    fxAnim(document.getElementById('pr-title'),
      [{ opacity: 0, transform: 'scale(1.4)', filter: 'blur(4px)' }, { opacity: 1, transform: 'scale(1)', filter: 'blur(0px)' }],
      720, 380, 'cubic-bezier(.2,.9,.3,1.15)');
    fxAnim(document.getElementById('pr-lift'), [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], 880, 300, 'ease-out');
    fxAnim(document.getElementById('pr-num'), [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], 920, 360, 'cubic-bezier(.2,.8,.2,1)');
    fxAnim(document.getElementById('pr-delta'), [{ opacity: 0 }, { opacity: 1 }], 1050, 300, 'ease-out');
    fxAnim(document.getElementById('pr-cont'), [{ opacity: 0 }, { opacity: 1 }], 1700, 400, 'ease-out');

    const sparks = document.getElementById('pr-sparks');
    const snd = celebrationSoundOn();   // v0.57: the PR sounds switch
    fxLater(200, () => { if (snd) soundTap(); fxBurst(sparks, mark, 4, 0.5); });
    fxLater(380, () => { if (snd) soundTap(); fxBurst(sparks, mark, 5, 0.55); });
    fxLater(700, () => { if (snd) { soundClang(1.35); soundBoom(); } fxBurst(sparks, mark, 34, 1.25); });
    fxLater(1050, () => { if (snd) soundHiss(1.3, 1); });
    prTimer = setTimeout(dismissPR, 3400);
  }

  // Tap anywhere, or wait 3.4 seconds. Pending sounds are cancelled too, so an
  // early tap does not leave a clang ringing after the screen is gone.
  function dismissPR() {
    const ov = document.getElementById('pr-overlay');
    if (!ov || !ov.classList.contains('active')) return;
    clearTimeout(prTimer);
    fxTimers.forEach(clearTimeout); fxTimers = [];
    ov.onclick = null;
    const out = ov.animate([{ opacity: getComputedStyle(ov).opacity }, { opacity: 0 }], { duration: 220, fill: 'forwards' });
    out.onfinish = () => {
      ov.classList.remove('active');
      if (ov.getAnimations) ov.getAnimations({ subtree: true }).forEach(a => a.cancel());
      applyTheme();
    };
  }

  // ===== PLATE CALCULATOR =====
  // Slide-up panel. Tap a plate weight to load one on EACH side (symmetric),
  // tap a plate on the drawing to pull that pair back off.
  // v0.45: a kg set too. kg gyms carry 2.5s and often 1.25s; lb keeps its
  // set with no 2.5s, as before. The drawing sizes a plate by its place in the
  // full set, so 25 kg is as tall as 45 lb.
  // v0.55: the plates on offer stop at the smallest plate in Settings (5 lb
  // or 2.5 kg unless changed), so the calculator and the suggested weights
  // agree. 2.5 lb plates show only when that's picked.
  // v0.72: 'ez' is the EZ bar's own button, so nobody takes the 35 lb (15 kg) bar
  // for it: that is a lighter straight bar. 10 is a loadable dumbbell's handle.
  // With an EZ bar of that same weight the plain button (light) goes: two buttons
  // would do one thing.
  const PLATE_SETS = {
    lb: { sizes: [45, 35, 25, 15, 10, 5, 2.5], bars: [45, 35, 'ez', 10], bar: 45, light: 35 },
    kg: { sizes: [25, 20, 15, 10, 5, 2.5, 1.25], bars: [20, 15, 'ez', 10], bar: 20, light: 15 }
  };
  function plateSet() {
    const all = PLATE_SETS[wUnit()];
    const min = smallestPlate();
    return Object.assign({}, all, { sizes: all.sizes.filter(p => p >= min - 1e-9), bars: all.bars.filter(b => b !== all.light || b !== ezBar()) });
  }

  // Opens loaded to the number in the weight box (v0.36), which is last time's
  // weight on the first set. Plates go heaviest first. With no 2.5s, a weight
  // the plates can't make exactly loads the closest below and says so.
  function openPlateCalc() {
    const input = document.getElementById('weight-input');
    const target = input ? parseFloat(input.value) : NaN;
    const ps = plateSet(), pc = state.plateCalc, ez = ezBar();
    const ex = activeExercises()[state.currentExerciseIndex], move = ex ? ex.id : null;
    // v0.72: an EZ bar move opens with the EZ bar on once its weight is saved, and
    // the next move doesn't inherit it. Within a move, the bar you picked stays.
    if (move !== pc.move) {
      if (ez !== null && usesEzBar(ex)) pc.ez = true;
      else if (pc.ez) { pc.ez = false; pc.bar = ps.bar; }
      pc.move = move;
    }
    // A bar from the other unit (the units were switched) starts over.
    const bar = pc.ez ? ez === null ? ps.bar : ez : pc.bar === 0 || PLATE_SETS[wUnit()].bars.indexOf(pc.bar) >= 0 ? pc.bar : ps.bar;
    if (ez === null) pc.ez = false;
    if (bar === ez && ps.bars.indexOf(ez) < 0) pc.ez = true;   // the plain 35 was on and its button is gone: same load, on the EZ bar
    if (bar !== pc.bar) { pc.bar = bar; pc.plates = []; }
    if (state.plateCalc.plates.some(p => ps.sizes.indexOf(p) === -1)) state.plateCalc.plates = [];
    state.plateCalc.target = target > 0 ? target : null;
    if (state.plateCalc.target) solvePlates();
    renderPlateCalc();
    showPanel('plate-panel');
  }

  // v0.55 (Neon review): an exact load first, fewest plates, heaviest first. Greedy
  // alone missed some once small plates could be left out (30 a side with no 5s is
  // 15 + 15, not 25 + nothing). v0.72: the closest load below and the one above are
  // worked out the same way, since a bar that weighs 21 misses most round numbers.
  // want: what one side should carry. Gives the plates at or under it (heaviest
  // first) and the smallest load over it.
  function sideLoads(want) {
    const U = 1.25, sizes = plateSet().sizes, units = sizes.map(p => Math.round(p / U));
    const k = Math.max(0, Math.floor(Math.min(want, 1000) / U + 1e-6)), n = k + units[0];   // a typo like 99999 stops at 1000 a side
    const best = new Array(n + 1).fill(Infinity), pick = new Array(n + 1).fill(-1);
    best[0] = 0;
    for (let a = 1; a <= n; a++) {
      units.forEach((u, i) => {
        if (u <= a && best[a - u] + 1 < best[a]) { best[a] = best[a - u] + 1; pick[a] = i; }
      });
    }
    let down = k, up = k + 1;
    while (!isFinite(best[down])) down--;
    while (!isFinite(best[up])) up++;
    const plates = [];
    for (let a = down; a > 0; a -= units[pick[a]]) plates.push(sizes[pick[a]]);
    return { plates: plates.sort((x, y) => y - x), up: up * U };
  }
  function solvePlates() {
    const pc = state.plateCalc;
    pc.plates = sideLoads((pc.target - pc.bar) / 2).plates;
  }

  // The line under the bar when the plates can't hit the weight box exactly.
  function plateMissNote(pc, total, unit) {
    if (!pc.target || Math.abs(total - pc.target) < 1e-9) return '';
    const t = fmtLoad(pc.target);
    if (pc.target < pc.bar) return `${t} ${unit} is lighter than the bar`;
    return `No exact match for ${t} ${unit}. Closest: ${fmtLoad(total)} or ${fmtLoad(pc.bar + sideLoads((pc.target - pc.bar) / 2).up * 2)}`;
  }

  function closePlateCalc() {
    dismissPanel();
  }

  // The loaded bar, drawn (backlog 144, Jonny's pick): the end of the bar turned
  // toward you, round plates. Every plate wears its number on the strip of edge
  // that shows left of the next plate, so nothing can cover it. The plates sit in
  // the middle of the screen and the bar stops just past the last one. A long
  // stack gets thinner until 15 px numbers just fit; past that (sixteen 45s a
  // side) a run shares one number. Colors and shine are in styles.css (.pa-*).
  const PLATE_R = [59, 52.5, 44, 38, 32, 26.5, 22];   // half heights by rank, true to iron plates
  const PLATE_W = [36, 33, 31, 29, 28, 27, 27];
  const PLATE_TURN = .55;                             // how far the bar is turned: a circle's width over its height
  // How wide a number is in the plate font, in ems.
  const plateNumEm = p => [...String(p)].reduce((n, c) => n + (c === '.' ? .2 : c === '1' ? .29 : .46), 0);
  // plates: one side, heaviest first. all: the unit's full set. bar: 0 draws a machine's peg.
  function plateArt(plates, bar, all) {
    const W = 370, H = 142, cy = 63, K = PLATE_TURN, n1 = n => Math.round(n * 10) / 10;
    const runs = [];
    plates.forEach((p, i) => {
      const last = runs[runs.length - 1];
      if (last && last.p === p) { last.n++; last.at = i; } else runs.push({ p: p, n: 1, at: i, k: all.indexOf(p) });
    });
    const some = runs.length > 0, r = k => PLATE_R[k];

    // Widths: full while they fit, then every plate thins toward the least that holds its number.
    const wide = g => String(g.p).length > 3 ? 34 : PLATE_W[g.k];
    const least = g => plateNumEm(g.p) * 15 + 3.5;
    const sum = f => runs.reduce((s, g) => s + g.n * f(g), 0);
    const inner = some ? r(runs[0].k) * K : 0, outer = some ? r(runs[runs.length - 1].k) * K : 0;
    const want = sum(wide), low = sum(least), tip = want > 230 ? 12 : 24, room = 340 - inner - outer - tip;
    const t = want <= room ? 1 : Math.max(0, (room - low) / (want - low)), over = low > room ? room / low : 1;
    const thick = g => (least(g) + (wide(g) - least(g)) * t) * over;
    const stack = some ? inner + sum(thick) + outer : 104;
    const left = Math.min(195 - stack / 2, 364 - tip - stack);
    const x0 = left + inner, end = left + stack + (some ? tip : 0);

    const rect = (x, y, w, h, c, more) => `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}" class="${c}"${more || ''}/>`;
    const oval = (x, h, c, more) => `<ellipse cx="${n1(x)}" cy="${cy}" rx="${n1(h * K)}" ry="${n1(h)}" class="${c}"${more || ''}/>`;
    const text = (x, y, s, c, size) => `<text x="${n1(x)}" y="${n1(y)}" class="pa-num ${c}"${size ? ` style="font-size:${n1(size)}px"` : ''}>${s}</text>`;
    const lit = d => `<path d="${d}" fill="url(#pa-tube)" class="pa-shine"/>`;
    const rod = (x, w, h) => rect(x, cy - h, w, h * 2, 'pa-steel') + rect(x, cy - h, w, h * 2, 'pa-shine', ' fill="url(#pa-tube)"');
    // The rim of a round plate, from its back edge to its face.
    const outline = (x, w, h) => { const a = `${n1(h * K)} ${h} 0 0 1`; return `M${n1(x)} ${cy - h}H${n1(x + w)}A${a} ${n1(x + w)} ${cy + h}H${n1(x)}A${a} ${n1(x)} ${cy - h}Z`; };
    const rim = (x, w, h, c) => {
      const d = outline(x, w, h);
      return `<path d="${d}" class="${c} pa-rim"/>${lit(d)}`;
    };
    const FACE = ' fill="url(#pa-face)"';

    let x = x0, art = '', nums = '', near = '', hits = '';
    runs.forEach((g, j) => {
      const h = r(g.k), w = thick(g), from = x - h * K, c = g.k === 0 ? 'pa-top' : 'pa-iron';
      const size = Math.min(26, (w - 3.5) / plateNumEm(g.p)), shared = g.n > 1 && size < 14;
      for (let i = 0; i < g.n; i++) {
        const face = x + w - .8;
        art += rim(x, w - .8, h, c) + oval(face, h, c) + oval(face, h, 'pa-shine', FACE) + oval(face, h, 'pa-edge') + oval(face, h * .8, 'pa-dish') + oval(face, 13, 'pa-steel');
        if (!shared) nums += text(from + (i + .5) * w, cy, g.p, g.k === 0 ? 'on-top' : 'on-iron', size);
        x += w;
      }
      const to = runs[j + 1] ? x - r(runs[j + 1].k) * K : x + h * K;
      if (shared) { const mid = (from + x - h * K) / 2, tag = Math.max(30, plateNumEm(g.p) * 20 + 8); nums += rect(mid - tag / 2, cy - 11, tag, 22, 'pa-tag', ' rx="3"') + text(mid, cy, g.p, 'on-tag'); }
      if (g.n > 2) nums += text(x - g.n * w / 2, cy + h + 10, '\u00d7' + g.n, 'pa-count');
      const off = `FORGE.plateRemoveAt(${g.at})`;
      // A tap on a plate takes that one off, its face around a smaller plate too: the shapes lie in
      // the order the plates do. A tap above or below a small plate goes to the one in that strip.
      near += rect(from, 0, to - from, H, 'pa-near', ` onclick="${off}"`);
      hits += `<path d="${outline(x - g.n * w, g.n * w - .8, h)}" class="pa-hit" role="button" tabindex="0" aria-label="Take off one ${g.p}" onclick="${off}" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();${off}}"/>`;
    });

    const back = bar
      ? rod(-90, x0 + 84, 4.4) + rect(-90, cy - 4.4, Math.max(0, left + 76), 8.8, 'pa-grip', ' fill="url(#pa-knurl)"') + rim(x0 - 10, 10, 16, 'pa-steel') + oval(x0, 16, 'pa-steel') + oval(x0, 16, 'pa-shine', FACE)
      : rect(left - 28, cy - 50, 18, 100, 'pa-post', ' rx="2"') + rect(left - 23, cy - 40, 8, 8, 'pa-hole', ' rx="4"') + rect(left - 23, cy + 32, 8, 8, 'pa-hole', ' rx="4"') + rim(left - 2, inner + 2, 12, 'pa-steel') + oval(x0, 12, 'pa-steel');
    const from = n1(some ? x - .8 : x0), sleeve = `M${from} ${cy - 7}H${n1(end - 4)}A4 7 0 0 1 ${n1(end - 4)} ${cy + 7}H${from}A4 7 0 0 1 ${from} ${cy - 7}Z`;
    const front = `<path d="${sleeve}" class="pa-steel"/>${lit(sleeve)}<ellipse cx="${n1(end - 4)}" cy="${cy}" rx="4" ry="7" class="pa-cap"/>`;
    const label = some ? runs.map(g => `${g.n} \u00d7 ${g.p}`).join(', ') + ' on each side' : 'No plates on the bar';
    const stops = (...s) => s.map(([at, color, a]) => `<stop offset="${at}" stop-color="${color}" stop-opacity="${a}"/>`).join('');
    return `<svg class="pa" viewBox="0 0 ${W} ${H}" role="group" aria-label="${label}"><defs>
      <linearGradient id="pa-tube" x1="0" y1="0" x2="0" y2="1">${stops([0, '#fff', .1], [.2, '#fff', .42], [.42, '#fff', .04], [.62, '#000', .04], [1, '#000', .4])}</linearGradient>
      <linearGradient id="pa-face" x1="0" y1="0" x2="1" y2="1">${stops([0, '#fff', .34], [.5, '#fff', .02], [1, '#000', .34])}</linearGradient>
      <pattern id="pa-knurl" width="4" height="4" patternUnits="userSpaceOnUse"><path d="M0 4L4 0M0 0L4 4" class="pa-knurl"/></pattern></defs>
      <g class="pa-move" data-x="${n1(x0)}">${back}${art}${front}${nums}${near}${hits}</g></svg>`;
  }
  // Where the drawing is right now, part way through a slide too, so quick taps don't make it jump.
  function platesAt(g) {
    const by = g.getAnimations && g.getAnimations().length ? new DOMMatrix(getComputedStyle(g).transform).m41 : 0;
    return Number(g.dataset.x) + by;
  }
  // Every tap draws the sheet again. A keyboard or screen reader stays where it was: on the same
  // button, or on the plate that took the place of the one that came off.
  function plateFocus(content) {
    const el = document.activeElement;
    if (!content.contains(el) || !el.matches(':focus-visible')) return () => {};
    const kind = el.matches('.pa-hit') ? '.pa-hit' : 'button', i = [...content.querySelectorAll(kind)].indexOf(el);
    return () => {
      const now = content.querySelectorAll(kind);
      const to = now[Math.min(i, now.length - 1)] || content.querySelector('.plate-btn');
      if (to) to.focus();
    };
  }
  // A plate on or off moves the middle, so the drawing slides there instead of jumping.
  function slidePlates(el, was) {
    const g = el.querySelector('.pa-move');
    if (was === null || !g || !g.animate || REDUCE_MOTION) return;
    const by = was - Number(g.dataset.x);
    if (Math.abs(by) >= .5) g.animate([{ transform: `translateX(${by}px)` }, { transform: 'none' }], { duration: 180, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }

  function renderPlateCalc() {
    const pc = state.plateCalc;
    if (pc.ez && ezBar() !== null) pc.bar = ezBar();   // saved again in another window
    const perSide = Math.round(pc.plates.reduce((s, p) => s + p, 0) * 100) / 100;
    const total = Math.round((pc.bar + perSide * 2) * 100) / 100;
    const day = activeDay();
    const typeClass = toneClass(day);
    const miss = plateMissNote(pc, total, state.weightUnit);

    const content = document.getElementById('plate-panel-content');
    if (!content) return;
    const ps = plateSet(), all = PLATE_SETS[wUnit()].sizes, ez = ezBar();
    const barBtn = b => b === 'ez'
      ? `<button class="bw-btn ${pc.ez ? 'active' : ''} ${typeClass}" id="plate-ez" onclick="FORGE.plateEz()">${ez === null ? 'EZ bar' : `EZ ${fmtLoad(ez)} ${wUnit()}`}</button>`
      : `<button class="bw-btn ${!pc.ez && pc.bar === b ? 'active' : ''} ${typeClass}" onclick="FORGE.plateBar(${b})">${b ? `${b} ${wUnit()}` : 'No bar'}</button>`;
    const before = content.querySelector('.pa-move');
    const was = before && document.getElementById('plate-panel').classList.contains('open') ? platesAt(before) : null;
    const refocus = plateFocus(content);
    content.className = typeClass;   // plate calculator takes the day's accent
    content.innerHTML = `
      <div class="plate-head">
        <div class="info-panel-title">Plate Calculator</div>
        <button class="plate-clear" id="plate-clear" onclick="FORGE.plateClear()">Clear</button>
      </div>
      <div class="plate-total font-mono">${total} <span class="plate-total-unit">${state.weightUnit}</span></div>
      <div class="plate-per-side">${perSide} ${state.weightUnit} per side · ${pc.bar} ${state.weightUnit} ${pc.ez ? 'EZ ' : ''}bar</div>
      ${plateArt(pc.plates, pc.bar, all)}
      ${miss ? `<div class="plate-hint plate-miss">${miss}</div>` : `<div class="plate-hint">${pc.plates.length > 0 ? 'Tap a plate to remove it from both sides' : 'Tap a weight below to load the bar'}</div>`}
      <div class="plate-btn-row${ps.sizes.length > 6 ? ' kg7' : ''}">
        ${ps.sizes.map(p => `<button class="plate-btn ${typeClass}${p === all[0] ? ' top' : ''}" onclick="FORGE.plateAdd(${p})">${p}</button>`).join('')}
      </div>
      <div class="plate-bar-row" role="group" aria-label="Bar">
        <span class="plate-bar-label" aria-hidden="true">Bar</span>
        ${ps.bars.concat(0).map(barBtn).join('')}
      </div>
      <div class="plate-ez-row">${pc.ez ? `<button class="plate-ez-change" id="plate-ez-change" onclick="FORGE.openEzBar(true)">Change EZ bar weight</button>` : ''}</div>
      <button class="save-set-btn ${typeClass}" onclick="FORGE.plateApply()">Use ${total} ${state.weightUnit}</button>
    `;
    slidePlates(content, was);
    refocus();
  }

  // Loading or pulling plates by hand drops the target: the bar is yours now.
  function plateAdd(w) {
    state.plateCalc.target = null;
    state.plateCalc.plates.push(w);
    state.plateCalc.plates.sort((a, b) => b - a); // heaviest closest to the bar
    renderPlateCalc();
  }

  function plateRemoveAt(i) {
    state.plateCalc.target = null;
    state.plateCalc.plates.splice(i, 1);
    renderPlateCalc();
  }

  // Switching bars re-solves for the same weight while it's still the target.
  function plateBar(w, ez) {
    state.plateCalc.bar = w;
    state.plateCalc.ez = ez === true;
    if (state.plateCalc.target) solvePlates();
    renderPlateCalc();
  }

  // The EZ bar's button: asks what the bar weighs the first time, picks it after that.
  function plateEz() {
    if (ezBar() === null) openEzBar(true);
    else plateBar(ezBar(), true);
  }

  // The sheet that asks. fromPlates: it comes up over the calculator, and closing it
  // any way but Save leaves the bar, the plates and the total as they were.
  function openEzBar(fromPlates) {
    const T = COACH_TEXT.ez, ez = ezBar(), over = fromPlates === true;
    document.getElementById('info-panel-content').innerHTML = `
      <div class="info-panel-title">EZ bar</div>
      ${ezBarArt(T.picture)}
      <div class="sheet-note ez-what">${T.what(isKg() ? '5 to 16\u00a0kg' : '10 to 35\u00a0lb')}</div>
      <div class="sheet-note ez-how">${T.how}</div>
      <div class="ez-ask">
        <label class="load-label" for="ez-input">${T.ask}</label>
        <div class="act-row ez-box"><input class="add-search act-num" id="ez-input" type="number" inputmode="decimal" enterkeyhint="done" autocomplete="off" step="any" aria-describedby="ez-need"><span>${wUnit()}</span></div>
        <div class="load-need" id="ez-need" role="alert"></div>
        <div class="ez-btns">
          <button class="action-btn" id="ez-cancel" onclick="FORGE.dismissPanel()">Cancel</button>
          <button class="release-btn" id="ez-save" onclick="FORGE.saveEzBar()">Save <i class="ti ti-check"></i></button>
        </div>
      </div>`;
    const box = document.getElementById('ez-input');
    box.value = ez === null ? '' : fmtLoad(ez);
    box.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); saveEzBar(); } });
    if (over) showOver('info-panel', 'plate-panel', activeDay()); else showPanel('info-panel');
  }
  function saveEzBar() {
    const box = document.getElementById('ez-input'), need = document.getElementById('ez-need');
    if (!box || Date.now() - panelLeaving < 500) return;   // a second tap while it closes
    const u = wUnit(), lim = EZ_LIMITS[u], was = ezBar();
    const w = Math.round(parseFloat(boxText(box)) * 10) / 10;   // one decimal, as shown
    // The number already shown is fine as it is: nothing is written, or rounding for
    // the other unit would move it, and 5 lb is 2.3 kg, just under the kilo limit.
    if (w !== was && !(w >= lim[0] && w <= lim[1])) { need.textContent = COACH_TEXT.ez.need(lim[0], lim[1], u); box.focus(); return; }
    if (w !== was) {
      const settings = Store.getSettings();
      settings.ezBar = { w: w, unit: u };
      if (!Store.saveSettings(settings)) { need.textContent = 'Not saved. This phone\u2019s storage is full. Free up some space, then tap Save again.'; return; }
    }
    box.blur();
    if (sheetUnder) plateBar(w, true);   // picked, as the tap asked
    else if (state.currentTab === 'settings') redrawSettingsInPlace();
    dismissPanel();
  }
  // An EZ bar from the front, empty: a sleeve at each end and the zigzag between
  // them (two bends up, two down, a short straight in the middle). Drawn to a real
  // one's proportions: 54 inches long, 31 between the sleeves.
  function ezBarArt(label) {
    const grip = 'M73 27H77C87 27 92 14 104 14S118 38 130 38C141 38 143 27 153 27H187C197 27 199 38 210 38C222 38 224 14 236 14S253 27 263 27H267';
    const sleeve = x => `<rect x="${x}" y="20.5" width="64" height="13" rx="1.5" class="pa-steel"/><rect x="${x}" y="20.5" width="64" height="13" rx="1.5" fill="url(#ez-tube)" class="pa-shine"/>`;
    const collar = x => `<rect x="${x}" y="16" width="7" height="22" rx="1.5" class="pa-steel"/><rect x="${x}" y="16" width="7" height="22" rx="1.5" fill="url(#ez-tube)" class="pa-shine"/>`;
    return `<svg class="ez-art" viewBox="0 0 340 54" role="img" aria-label="${label}"><defs><linearGradient id="ez-tube" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".1"/><stop offset=".2" stop-color="#fff" stop-opacity=".42"/><stop offset=".42" stop-color="#fff" stop-opacity=".04"/><stop offset=".62" stop-color="#000" stop-opacity=".04"/><stop offset="1" stop-color="#000" stop-opacity=".4"/></linearGradient></defs>
      <path d="${grip}" class="ez-rim"/><path d="${grip}" class="ez-grip"/><path d="${grip}" class="ez-knurl"/><path d="${grip}" class="ez-light" transform="translate(0 -1.8)"/>
      ${sleeve(3)}${sleeve(273)}${collar(67)}${collar(266)}</svg>`;
  }

  function plateClear() {
    state.plateCalc.target = null;
    state.plateCalc.plates = [];
    renderPlateCalc();
  }

  function plateApply() {
    const pc = state.plateCalc;
    const total = r2(pc.bar + pc.plates.reduce((s, p) => s + p, 0) * 2);   // 9.5 kg and its plates can add up to 29.500000000000004
    const input = document.getElementById('weight-input');
    if (input) input.value = total;
    updatePairTotal();
    closePlateCalc();
  }

  // ===== INFO PANEL =====
  // Cable attachments (v0.30): line-art icon, name and why, under the figure on the Tips sheet.
  // Picks live in FORGE_DATA.attachments by exercise id; the drawings live here.
  const ATT_RING = '<circle cx="32" cy="5" r="3"/>';
  const ATTACHMENTS = {
    'rope': { name: 'Rope', svg: ATT_RING + '<path d="M32 8V12"/><rect x="29.5" y="12" width="5" height="4" rx="1" class="f"/><path d="M30.5 16L16 25M33.5 16L48 25" class="thick"/><circle cx="14" cy="26.5" r="3.4" class="f"/><circle cx="50" cy="26.5" r="3.4" class="f"/>' },
    'short-bar': { name: 'Short straight bar', svg: ATT_RING + '<path d="M32 8V15"/><rect x="14" y="15" width="36" height="4" rx="1.5" class="f"/>' },
    'lat-bar': { name: 'Wide lat bar', svg: ATT_RING + '<path d="M32 8V13"/><path d="M2 22L8 13H56L62 22" class="thick"/><path d="M12 13V16M52 13V16" class="grip"/>' },
    'neutral-bar': { name: 'Neutral-grip bar', svg: ATT_RING + '<path d="M32 8V11"/><rect x="14" y="11" width="36" height="3.4" rx="1" class="f"/><rect x="19" y="14.4" width="4" height="14" rx="1.5" class="f"/><rect x="41" y="14.4" width="4" height="14" rx="1.5" class="f"/>' },
    'v-handle': { name: 'V-handle', svg: ATT_RING + '<path d="M32 8V12M32 12L24 26M32 12L40 26" class="thick"/><rect x="20" y="25" width="24" height="4" rx="1.5" class="f"/>' },
    'd-handle': { name: 'Single handle', svg: ATT_RING + '<path d="M32 8L21 22M32 8L43 22" class="thick"/><rect x="19" y="22" width="26" height="5" rx="2" class="f"/>' },
  };
  function attachmentHTML(id) {
    const a = FORGE_DATA.attachments && FORGE_DATA.attachments[id];
    const k = a && ATTACHMENTS[a.kind];
    if (!k) return '';
    return `<div class="info-attach">
        <svg class="info-attach-icon" viewBox="0 0 64 32" aria-hidden="true">${k.svg}</svg>
        <div class="info-attach-text">
          <div class="info-attach-label">Attachment</div>
          <div class="info-attach-name">${k.name}${a.count > 1 ? ` <span class="x">× ${a.count}</span>` : ''}</div>
          <div class="info-attach-why">${a.why}</div>
        </div>
      </div>`;
  }

  // ===== TIPS AND HOW TO BREATHE (v0.68) =====
  // The words are in js/tips.js, by move id; both pages use the same few parts.
  const tipHead = t => `<div class="sheet-section-label tip-head">${t}</div>`;
  // role: Safari stops calling a list a list once its own numbers are off.
  const tipSteps = lines => `<ol class="tip-steps" role="list">${lines.map(x => `<li><span>${x}</span></li>`).join('')}</ol>`;
  const tipNote = (label, rest) => `<div class="tip-note"><b>${label}</b> ${rest}</div>`;
  function tipHtml(id) {
    const t = MOVE_TIPS[id];
    if (!t) return '<div class="info-panel-tip" id="tip-none">No tips for this move yet.</div>';
    return tipHead('Setup') + tipSteps(t.setup) + tipHead('The move') + tipSteps(t.move) +
      tipHead('Common mistakes') + tipSteps(t.mistakes.map(m => `<b>${m.name}:</b> ${m.fix}`)) +
      t.notes.map(n => tipNote(n.label, n.text)).join('');
  }

  function openBreathing() {
    const bullets = lines => `<ul class="tip-bullets">${lines.map(x => `<li>${x}</li>`).join('')}</ul>`;
    const body = s => (s.steps ? tipSteps(s.steps) : '') +
      (s.items ? bullets(s.items.map(x => `<b>${x.name}:</b> ${x.text}`)) : '') +
      (s.bullets ? bullets(s.bullets) : '') +
      [].concat(s.text || [], s.after || []).map(x => `<p>${x}</p>`).join('');
    document.getElementById('info-panel-content').innerHTML = `
      <div class="breathe" id="breathe-sheet">
        <div class="info-panel-title">${BREATHING.title}</div>
        <p class="breathe-lead">${BREATHING.lead}</p>
        ${BREATHING.sections.map(s => s.box ? `<div class="tip-note"><b>${s.title}</b>${body(s)}</div>` : tipHead(s.title) + body(s)).join('')}
      </div>`;
    showPanel('info-panel');
  }

  // v0.69: which body and day color the figure plays in.
  const figOpts = (day, name) => ({ name: name, body: Store.getSettings().figure, tone: toneClass(day) });

  function showInfo() {
    const day = activeDay();
    const ex = activeExercises()[state.currentExerciseIndex];

    const content = document.getElementById('info-panel-content');

    content.innerHTML = `
      <div class="info-panel-title">${ex.fullName || ex.name}</div>
      <div id="info-figure"></div>
      ${attachmentHTML(ex.id)}
      ${isOwn(ex.id) ? ownPage(ex.id) : tipHtml(ex.id)}
      ${(ex.isFinisher || ex.isPrimer) && ex.finisherProgression ? `<div style="font-size:var(--t14);color:var(--amber-ink);margin-bottom:12px;" class="tip-role">${roleTag(ex)} ${ex.finisherProgression}</div>` : ''}
      ${ex.video && !isOwn(ex.id) ? `<button class="info-panel-video-btn" onclick="window.open('${ex.video}', '_blank')">
        <i class="ti ti-player-play"></i> Watch demo video
      </button>` : ''}
    `;

    // The figure in the day's colour (js/figplay.js). With none for this
    // exercise, or no signal and none saved, the tip stands alone.
    const slot = document.getElementById('info-figure');
    const Figs = window.ForgeFigures;
    if (Figs) Figs.stopAll();
    const fig = Figs && Figs.has(ex.id) ? Figs.mount(slot, ex.id, figOpts(day, ex.fullName || ex.name)) : null;
    if (!fig && slot) slot.remove();

    showPanel('info-panel', day);
  }

  // ===== PINNED NOTE (v0.62) =====
  // One short note per move, like "Seat 3" or which machine is better. It sits
  // under the move's name every time it comes up, in any program: it is kept
  // by move id, apart from the workouts. Typed text, so it goes on screen
  // through noteEsc() or as a value, never as markup.
  const NOTE_MAX = 140;
  const noteEsc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const cleanNote = t => [...String(t || '').replace(/\s+/g, ' ').trim()].slice(0, NOTE_MAX).join('')
    .replace(/[\uD800-\uDBFF]$/, '').trim();   // half an emoji, if the box cut one
  function noteOf(id) {
    const n = Store.getNotes();
    return Object.prototype.hasOwnProperty.call(n, id) ? cleanNote(n[id]) : '';
  }
  function noteLine(ex) {
    const note = noteOf(ex.id);
    return note ? `<button class="ex-note" id="ex-note" onclick="FORGE.openNote()" aria-label="Your note: ${noteEsc(note)}${/[.!?]$/.test(note) ? '' : '.'} Tap to edit"><i class="ti ti-pin"></i><span>${noteEsc(note)}</span></button>` : '';
  }
  function openNote() {
    if (!state.activeWorkoutLog) return;
    const ex = activeExercises()[state.currentExerciseIndex];
    if (!ex) return;
    const note = noteOf(ex.id);
    if (window.ForgeFigures) window.ForgeFigures.stopAll();
    document.getElementById('info-panel-content').innerHTML = `
      <div class="info-panel-title">${ex.name}</div>
      <label class="load-label" for="note-input">Your note</label>
      <textarea class="add-search note-input" id="note-input" rows="4" maxlength="${NOTE_MAX}" enterkeyhint="done" autocomplete="off"
                placeholder="Seat 3. The machine by the window is better."></textarea>
      <div class="load-need" id="note-full" role="alert" hidden>Not saved. This phone\u2019s storage is full. Free up some space, then tap Save again.</div>
      <div class="sheet-note note-help">Shows under the name every time you do this move, in every program.</div>
      <button class="release-btn" id="note-save" onclick="FORGE.saveNote()">Save note <i class="ti ti-check"></i></button>
      ${note ? '<button class="action-btn danger" id="note-remove" onclick="FORGE.saveNote(true)"><i class="ti ti-trash"></i> Remove note</button>' : ''}
    `;
    const box = document.getElementById('note-input');
    box.value = note;
    box.dataset.id = ex.id;
    // One line on screen, so Enter saves instead of starting a new one.
    box.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); saveNote(); } });
    showPanel('info-panel', activeDay());
    box.focus({ preventScroll: true });
    box.setSelectionRange(note.length, note.length);
  }
  // An empty box, or Remove note, takes the note away.
  function saveNote(remove) {
    const box = document.getElementById('note-input');
    if (!box) return;
    const id = box.dataset.id, notes = Store.getNotes(), text = remove === true ? '' : cleanNote(box.value);
    if (text) notes[id] = text; else delete notes[id];
    if (!Store.set('notes', notes)) { document.getElementById('note-full').hidden = false; return; }
    // Only the line changes: a weight typed but not saved yet stays put.
    const ex = state.activeWorkoutLog && activeExercises()[state.currentExerciseIndex];
    const slot = document.getElementById('ex-note-slot');
    if (slot && ex && ex.id === id) slot.innerHTML = noteLine(ex);
    box.blur();
    dismissPanel();
  }

  // Warm-up tips (v0.26): the same sheet as an exercise's Tips, for a warm-up line.
  // A line can point at more than one figure ("arm circles and leg swings").
  function showWarmupInfo(i) {
    const day = activeDay();
    const workout = FORGE_DATA.workouts[day.id];
    const m = workout.warmup.movements[i];
    if (!m || typeof m !== 'object') return;

    const content = document.getElementById('info-panel-content');
    const figs = [].concat(m.fig || []);
    content.innerHTML = `
      <div class="info-panel-title">${m.name}</div>
      ${figs.map((f, k) => `<div id="info-figure-${k}"></div>`).join('')}
      <div class="info-panel-tip">${m.text}</div>
    `;

    const Figs = window.ForgeFigures;
    if (Figs) Figs.stopAll();
    figs.forEach((f, k) => {
      const slot = document.getElementById('info-figure-' + k);
      const fig = Figs && Figs.has(f) ? Figs.mount(slot, f, figOpts(day, m.name)) : null;
      if (!fig && slot) slot.remove();
    });

    showPanel('info-panel', day);
  }

  function closeInfoPanel() {
    dismissPanel();
  }

  // ===== DISCLAIMER AND PRIVACY (v0.54) =====
  // A working draft; an attorney reviews it before the store launch. The
  // privacy half must say only what the code does, with no promise about
  // later releases either way (Jonny, Dec 20: the "No tracking" line came out
  // in v0.55, as analytics may come later). If you add anything that
  // talks to the network (analytics, a font or script from another site, a
  // sync), this text has to change in the same release. So does the move to
  // a store app (Capacitor): the hosting and storage lines describe the PWA.
  const LEGAL_UPDATED = 'January 1, 2027';
  function openLegal() {
    const item = (h, t) => `<li><b>${h}</b><span>${t}</span></li>`;
    document.getElementById('info-panel-content').innerHTML = `
      <div class="legal" id="legal-sheet">
        <div class="info-panel-title">Disclaimer and privacy</div>
        <div class="sheet-section-label">Disclaimer</div>
        <ul class="release-list legal-list">
          ${item('Not medical advice', 'FORGE gives general fitness information. It does not replace a doctor, physical therapist or qualified coach, and it knows nothing about your health beyond the numbers you type in.')}
          ${item('See your doctor first', 'Check with your doctor before you start a strength program, especially if you are over 40, haven\u2019t trained in a while, are pregnant, or have a heart condition, high blood pressure, diabetes, a joint problem or an injury.')}
          ${item('Stop if something feels wrong', 'Stop at once if you feel dizzy, unusually short of breath, or a sharp pain. For chest pain or pressure, or if you faint or nearly faint, stop and call emergency services right away.')}
          ${item('The weights are suggestions', 'The weights FORGE suggests are worked out from your own log, and the app can have mistakes. Check that a weight makes sense before you lift it, use one you can control with good form, and use a spotter or safety bars on heavy barbell lifts.')}
          ${item('Your call', 'FORGE is meant for adults. It is provided as is, and you use it at your own risk.')}
        </ul>
        <div class="sheet-section-label">Privacy</div>
        <ul class="release-list legal-list">
          ${item('Your data stays on your device', 'Your workouts, activities, records, calendar, exercise notes, moves you added, answers to FORGE\u2019s suggestions and settings, including your age and body weight if you enter them, are saved in your browser\u2019s storage on this device. FORGE has no accounts and no server of its own that keeps them.')}
          ${item('Loading the app', 'FORGE\u2019s own files come from GitHub Pages, run by GitHub, which hosts the app. When you\u2019re online, FORGE loads its latest files from there each time it opens. Like any website host, GitHub can see basic details of those requests, such as your IP address. Your workout data is never part of them. The exercise figures load from there too, when you start a workout or open a tip, and stay on this device.')}
          ${item('Demo videos', 'Watch demo video opens YouTube, outside FORGE. YouTube\u2019s own privacy rules apply there.')}
          ${item('Backups', 'Back up data makes a file of your data, and you choose where it goes, for example your files or a message to yourself. FORGE never sends it anywhere by itself. Restore reads only the file you pick.')}
          ${item('Deleting your data', 'Erase everything and start over, at the bottom of Settings, deletes it from this device. So does clearing your browser\u2019s data for the FORGE site, so back up first if you want to keep it. Removing FORGE from your home screen may leave the data in the browser.')}
        </ul>
        <div class="sheet-note" id="legal-draft">Last updated ${LEGAL_UPDATED}. This is a working draft. An attorney will review it before FORGE goes into the app stores.</div>
      </div>`;
    showPanel('info-panel');
  }

  // ===== TRACKER TAB =====
  function renderTracker(el) {
    // Opening Tracker from the nav snaps the calendar to this month; paging
    // with the arrows or editing a day keeps you where you were.
    if (!state._calendarNavActive) {
      const today = new Date();
      state.calendarMonth = today.getMonth();
      state.calendarYear = today.getFullYear();
    }
    state._calendarNavActive = false;

    el.innerHTML = `
      <h1 class="page-title">Tracker</h1>
      ${sampleLine()}
      ${renderCalendar()}
      ${renderRecent()}
    `;
  }

  function openTracker() {
    renderTab('tracker');
  }

  // The last 10 workouts, with the activities of those days between them
  // (v0.71.1), newest day first. Activities never take a workout's place: once
  // there are more than 10 workouts, the list ends at the oldest one in it.
  // None is left out between two workouts; older ones than that stop at HIST_ACTS.
  const HIST_MAX = 10, HIST_ACTS = 60;
  function renderRecent() {
    const logs = Store.getLogs();
    const allLogs = [];
    Object.values(logs).forEach(dayLogs => {
      dayLogs.forEach(log => allLogs.push(log));
    });
    allLogs.sort((a, b) => new Date(b.completedAt) - new Date(a.completedAt));
    const recent = allLogs.slice(0, HIST_MAX), dayOf = log => localDateOf(workoutDay(log));
    const oldest = recent.length ? dayOf(recent[recent.length - 1]) : '9', all = allLogs.length <= HIST_MAX;
    // A day reads as its sheet does: the workout, then what was added, in order.
    const acts = Store.getActivities().done.sort((a, b) => (a.on < b.on ? 1 : a.on > b.on ? -1 : 0)).filter((a, i) => a.on >= oldest || (all && i < HIST_ACTS));

    if (!recent.length && !acts.length) return '<div class="empty-state" id="history"><div class="empty-state-icon"><i class="ti ti-chart-bar"></i></div><div class="empty-state-text">Workouts and activities you log show up here.</div></div>';

    let html = '<section class="history-list" id="history"><div class="section-header">Recent history</div>';
    const actsAfter = day => { while (acts.length && acts[0].on > day) html += histAct(acts.shift()); };
    recent.forEach((log, idx) => {
      actsAfter(dayOf(log));
      const date = new Date(workoutDay(log)).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
      const dayInfo = dayById(log.dayId);
      const tone = dayInfo ? toneClass(dayInfo) : 'power';
      const totalSets = log.exercises.reduce((s, e) => s + e.sets.length, 0);
      const totalReps = log.exercises.reduce((s, e) =>
        s + e.sets.reduce((r, set) => r + (set.reps || 0), 0), 0);
      const durStr = log.durationMin > 0 ? ` · ${log.durationMin} min` : '';
      const chip = `<span class="day-mark ${toneOf(dayInfo || { type: 'power' })}"><i class="ti ti-check"></i></span>`;

      let detail = '';
      log.exercises.forEach(ex => {
        if (ex.sets.length === 0) return;

        detail += `
          <div class="detail-exercise">
            <div class="detail-exercise-header">
              <span class="detail-exercise-name">${nameNow(ex)}</span>
            </div>
            <div class="detail-sets">
              ${ex.sets.map((set, si) => `
                <div class="detail-set">
                  <span class="detail-set-num">S${si + 1}</span>
                  <span class="detail-set-data">${showSet(set, exDef(ex.id))}</span>
                </div>
              `).join('')}
            </div>
          </div>
        `;
      });

      html += `
        <div class="workout-history-entry ${tone}">
          <button class="hist-row" onclick="FORGE.toggleWorkoutDetail(${idx})">
            <span class="hist-top">
              ${chip}
              <span class="hist-name">${dayInfo ? dayInfo.name : log.dayId}</span>
              <span class="hist-date">${date}</span>
              <i class="ti ti-chevron-down" id="workout-chevron-${idx}"></i>
            </span>
            <span class="hist-meta">${totalSets} set${totalSets === 1 ? '' : 's'} · ${totalReps} rep${totalReps === 1 ? '' : 's'}${durStr}</span>
          </button>
          <div class="workout-detail" id="workout-detail-${idx}">${detail}</div>
        </div>
      `;
    });
    actsAfter('');
    return html + '</section>';
  }
  // A tap opens its day, where Change is.
  function histAct(a) {
    const facts = actFacts(a), date = new Date(a.on + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    return `
        <div class="workout-history-entry hist-act">
          <button class="hist-row" data-act="${a.id}" onclick="FORGE.openDaySheet('${a.on}')">
            <span class="hist-top">
              ${actMark(a)}
              <span class="hist-name">${noteEsc(actName(a))}</span>
              <span class="hist-date">${date}</span>
              <i class="ti ti-chevron-right"></i>
            </span>
            ${facts ? `<span class="hist-meta">${facts}</span>` : ''}
            ${a.note ? `<span class="act-note">${noteEsc(a.note)}</span>` : ''}
          </button>
        </div>
      `;
  }

  function toggleWorkoutDetail(idx) {
    const detail = document.getElementById('workout-detail-' + idx);
    const chevron = document.getElementById('workout-chevron-' + idx);
    if (!detail) return;
    const isOpen = detail.classList.toggle('open');
    if (chevron) chevron.style.transform = isOpen ? 'rotate(180deg)' : 'rotate(0)';
  }
  
  // ===== PR TAB =====
  function renderPRs(el) {
    const prs = Store.getPRs();
    // Show each record under the exercise's current name from data.js, so a
    // rename reaches old records too. Falls back to the stored name.
    const names = {};
    allMoveDefs().forEach(ex => { if (!names[ex.id]) names[ex.id] = ex.name; });
    // v0.61.3: a move with a weighted and a plain record is on both lists.
    const all = [];
    Object.keys(prs).forEach(id => recsOf(prs[id]).forEach(r => all.push(Object.assign({ id: id }, r, names[id] ? { name: names[id] } : {}))));

    if (all.length === 0) {
      el.innerHTML = `
        <h1 class="page-title">Personal records</h1>
        <div class="empty-state">
          <div class="empty-state-icon"><i class="ti ti-trophy"></i></div>
          <div class="empty-state-text">Complete your first workout to start tracking PRs.</div>
        </div>
      `;
      return;
    }

    // Three kinds of record that no single sort order can rank honestly, so
    // they get their own sections instead of pretending to be comparable.
    const weighted = all.filter(p => p.mode === 'weight' || (!p.mode && !p.isTime))
                        .sort((x, y) => (y.weight || 0) - (x.weight || 0));
    const byReps   = all.filter(p => p.mode === 'reps')
                        .sort((x, y) => (y.bestReps || 0) - (x.bestReps || 0));
    const byTime   = all.filter(p => p.mode === 'time' || p.isTime)
                        .sort((x, y) => (y.bestTime || 0) - (x.bestTime || 0));

    const byFar    = all.filter(p => p.mode === 'far').sort((x, y) => (farBetter(x, y) ? -1 : 1));

    // Every row opens that move's history sheet (v0.29), with a small trend
    // line of its recent sessions beside the record.
    const row = (pr, value, sub) => `
      <button class="pr-item pr-tap" onclick="FORGE.openHistory('${pr.id}')" aria-label="${pr.name}, ${value}. Open history">
        <span class="pr-item-text">
          <span class="pr-item-name">${pr.name}</span>
          <span class="pr-item-detail">${sub}</span>
        </span>
        ${histSparkline(exerciseHistory(pr.id))}
        <span class="pr-item-value">${value}</span>
        <i class="ti ti-chevron-right pr-item-go" aria-hidden="true"></i>
      </button>`;

    const section = (title, items, render) => items.length ? `
      <section class="section-block">
        <div class="section-header">${title}</div>
        <div class="pr-list">${items.map(render).join('')}</div>
      </section>` : '';

    el.innerHTML = `
      <h1 class="page-title">Personal records</h1>
      ${sampleLine()}
      ${section('Weighted', weighted, pr => row(
        pr,
        prSetDisplay(pr),
        new Date(pr.date).toLocaleDateString()
      ))}

      ${section('Bodyweight', byReps, pr => row(
        pr,
        `${pr.bestReps} reps`,
        new Date(pr.date).toLocaleDateString()
      ))}

      ${section('Time', byTime, pr => row(
        pr,
        `${pr.bestTime}s`,
        new Date(pr.date).toLocaleDateString()
      ))}

      ${section('Distance', byFar, pr => row(
        pr,
        prSetDisplay(pr),
        new Date(pr.date).toLocaleDateString()
      ))}

      <div class="sheet-note">
        Each record is the best set you actually did: heaviest first, then most
        reps. Edit a set or clear today's workout and the record is worked out again
        from what's logged. Tap any record for its history.
      </div>
    `;
  }

  // ===== SETTINGS TAB, IN FOLDERS (v0.67) =====
  // Back up and Restore are never inside a folder. The rest opens one folder at a time.
  const FOLDERS = [['you', 'You'], ['units', 'Units and plates'], ['plan', 'Plan'], ['look', 'Look'], ['rest', 'Rest and sound'], ['about', 'Help and privacy'], ['over', 'Start over']];
  function folderLine(key) {
    const s = Store.getSettings();
    if (key === 'you') {
      const w = bwGiven(s);
      return youTyped() ? 'Not saved yet' : !w && !(s.age > 0) ? 'No body weight or age set'
        : `${w ? fmtLoad(shownW(w)) + ' ' + wUnit() : 'No body weight set'}, ${s.age > 0 ? 'age ' + s.age : 'no age set'}`;
    }
    if (key === 'units') return `${wUnit()} and ${state.distUnit === 'km' ? 'km' : 'miles'}, smallest plate ${smallestPlate()} ${wUnit()}`;
    if (key === 'plan') { const c = programChoice(), p = PROGRAMS[c.id] || PROGRAMS['ph-ppl']; return `${p.title || p.name}, ${p.askDays && c.days ? c.days + ' days a week' : p.perWeek}`; }
    if (key === 'look') return `${viewSetting() === 'ez' ? 'EZ View' : 'Classic View'}, ${themeSetting()}, ${s.figure === 'female' ? 'female' : 'male'} figures`;
    if (key === 'rest') return [{ short: 'Short', recommended: 'Recommended', long: 'Long' }[restPreset()], restVolume() ? 'volume ' + restVolume() : 'silent', restVibrateOn() && 'vibrate', celebrationSoundOn() && 'PR sounds'].filter(Boolean).join(', ');   // a switch that is off is left out
    if (key === 'about') return `Tour, breathing, disclaimer, privacy, ${APP_VERSION}`;
    return 'Clear today, or everything';
  }
  function paintLines() {
    FOLDERS.forEach(([k]) => { const e = document.getElementById('set-line-' + k); if (e) { e.textContent = folderLine(k); e.classList.toggle('unsaved', k === 'you' && youTyped()); } });
    const row = document.getElementById('settings-save-row');
    if (row && row.hidden === youTyped()) { row.hidden = !youTyped(); if (!row.hidden && row.offsetParent) row.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
  }
  // Body weight or age typed and not saved yet.
  function youTyped() {
    const bw = document.getElementById('settings-bw'), age = document.getElementById('settings-age');
    if (!bw || !age) return false;
    const s = Store.getSettings();
    return boxText(bw) !== String(bwShown(s)) || boxText(age) !== String(s.age > 0 ? s.age : '');
  }
  function toggleFolder(e, key) {
    e.preventDefault();
    const main = document.getElementById('main-content');
    const el = document.getElementById('set-' + key);
    const open = !el.open, y = el.getBoundingClientRect().top;
    document.querySelectorAll('.set-folder').forEach(d => { d.open = false; });
    el.open = open;
    state.setFolder = open ? key : null;
    // The row you tapped stays under your thumb when another folder above it closes.
    main.scrollTop += el.getBoundingClientRect().top - y;
    if (!open) return;
    const r = el.getBoundingClientRect(), m = main.getBoundingClientRect();
    const by = Math.min(r.bottom - m.bottom + 12, r.top - m.top - 8);
    if (by > 0) main.scrollBy({ top: by, behavior: REDUCE_MOTION ? 'auto' : 'smooth' });
  }

  function renderSettings(el) {
    const settings = Store.getSettings();
    const c = programChoice();
    const p = PROGRAMS[c.id] || PROGRAMS['ph-ppl'];
    const preset = p.id !== 'ph-ppl';
    const fig = settings.figure === 'female' ? 'female' : 'male';
    const folder = (key, body) => `
        <details class="warmup-card set-folder" id="set-${key}"${state.setFolder === key ? ' open' : ''}>
          <summary onclick="FORGE.toggleFolder(event, '${key}')">
            <span class="set-head"><span class="set-name">${FOLDERS.find(f => f[0] === key)[1]}</span><span class="set-line" id="set-line-${key}"></span></span>
            <i class="ti ti-chevron-down"></i>
          </summary>
          <div class="set-body settings-field">${body}</div>
        </details>`;
    const b = backupInfo(), undo = undoableRestore();
    const last = b.last ? 'Last backup: ' + agoText(b.days) : 'Never backed up';

    el.innerHTML = `
      <h1 class="page-title">Settings</h1>
      <div class="settings-list">
        ${inSample() ? `
        <div class="warmup-card sandbox-card">
          <span class="settings-k"><i class="ti ti-flask"></i> ${COACH_TEXT.tour.sample.pill}</span>
          <div class="settings-help">${COACH_TEXT.tour.sample.settings}</div>
          <button class="action-btn" id="sample-leave" onclick="FORGE.leaveSample()">${COACH_TEXT.tour.sample.go(hasOwn())} <i class="ti ti-arrow-right"></i></button>
        </div>` : Sandbox.on ? `
        <div class="warmup-card sandbox-card">
          <span class="settings-k"><i class="ti ti-flask"></i> Sandbox</span>
          <div class="settings-help">
            You're working on a copy. Everything here, clearing data included, touches only the copy and vanishes when you exit or close the app.
          </div>
          <button class="action-btn" id="sandbox-new-user" onclick="FORGE.sandboxNewUser()">
            <i class="ti ti-rotate-2"></i> Start as a new user
          </button>
          <div class="settings-help">Shows FORGE the way a new person sees it, from the first screen. Only the sandbox copy is cleared; your real workouts stay as they are.</div>
          <button class="action-btn" onclick="FORGE.exitSandbox()">
            <i class="ti ti-x"></i> Exit sandbox
          </button>
        </div>` : ''}
        <div class="warmup-card settings-field set-data" id="set-data">
          <div class="settings-row"><span class="set-name">Your data</span>${inSample() ? '' : `<span class="settings-help backup-status${b.overdue ? ' overdue' : ''}">${last}</span>`}</div>
          ${inSample() ? `<div class="settings-help">${COACH_TEXT.tour.sample.data}</div>` : `
          <button class="start-btn" id="backup-btn" onclick="FORGE.exportData()"><i class="ti ti-share"></i> Back up data</button>
          <div class="settings-help">Sends a copy to Drive, email or a text, so a lost phone doesn't take your history with it.</div>
          <button class="action-btn" onclick="FORGE.pickBackup()"><i class="ti ti-upload"></i> Restore from backup</button>
          <input type="file" id="import-file" accept=".json,.txt,application/json,text/plain" style="display:none;" onchange="FORGE.importData(this)" oncancel="FORGE.backupPicked()">
          ${undo ? `<button class="action-btn" id="undo-restore" onclick="FORGE.undoRestore()">
            <i class="ti ti-rotate-2"></i> Undo last restore
          </button>
          <div class="settings-help">Puts back what was on the phone before you restored on ${histDate(Date.parse(undo.takenAt))}.${undo.unfinished ? '' : ' It goes away once you finish a workout.'}</div>` : ''}
          <details class="set-more"${state.setMore ? ' open' : ''} ontoggle="FORGE.setMore(this.open)">
            <summary>What's in a backup <i class="ti ti-chevron-down"></i></summary>
            <div class="settings-help">Your workouts and sets, records, calendar, exercise notes, the order of your workouts, exercises you swapped, moves you added, and settings, including age, body weight and units. Use it to move to another phone, or to keep a copy off this one.</div>
          </details>`}
        </div>
        ${folder('you', `
          <label for="settings-bw">Body weight (${wUnit()})</label>
          <input type="number" class="weight-input" id="settings-bw" value="${bwShown(settings)}" inputmode="decimal" placeholder="Not set" oninput="FORGE.paintLines()">
          <label for="settings-age">Age</label>
          <input type="number" class="weight-input" id="settings-age" value="${settings.age > 0 ? settings.age : ''}" inputmode="numeric" placeholder="Not set" oninput="FORGE.paintLines()">
          <div id="settings-save-row" hidden>
            <button class="start-btn" onclick="FORGE.saveSettings()">Save</button>
            <button class="action-btn settings-cancel" id="settings-cancel" onclick="FORGE.cancelSettings()">Cancel</button>
          </div>`)}
        ${folder('units', unitsBody())}
        ${folder('plan', `
          ${preset ? `<span class="settings-k">Goal</span>
          <div class="settings-next">${repsLabel(p, c.goal)}</div>` : ''}
          <button class="action-btn" onclick="FORGE.openProgramSheet()"><i class="ti ti-barbell"></i> Change program</button>
          ${swapsList()}
          ${ownList()}`)}
        ${folder('look', `
          <span class="settings-k">View</span>
          <span class="fig-pick theme-pick" id="view-pick">${VIEWS.map(([k, name]) => pickBtn(viewSetting() === k, `FORGE.setView('${k}')`, name)).join('')}</span>
          <div class="settings-help">EZ View has bigger text and rounder buttons. Everything stays in the same place.</div>
          <span class="settings-k">Colors</span>
          <span class="fig-pick theme-pick" id="theme-pick">${pickBtn(themeSetting() === 'dark', "FORGE.setTheme('dark')", 'Dark')}${pickBtn(themeSetting() === 'light', "FORGE.setTheme('light')", 'Light')}</span>
          <div class="settings-help">Dark is the default.</div>
          <span class="settings-k">Form figures</span>
          <span class="fig-pick theme-pick" id="fig-pick">${pickBtn(fig === 'male', "FORGE.setFigure('male')", 'Male')}${pickBtn(fig === 'female', "FORGE.setFigure('female')", 'Female')}</span>`)}
        ${folder('rest', `
          ${renderRestPreset()}
          <div class="settings-row">
            <label for="settings-restvol">Rest alert volume</label>
            <span class="settings-val" id="settings-restvol-val">${volLabel(restVolume())}</span>
          </div>
          <div class="settings-row">
            <input type="range" class="vol-range" id="settings-restvol" min="0" max="10" step="1" value="${restVolume()}"
              oninput="FORGE.setRestVolume(this.value)" onchange="FORGE.testRestAlert()" aria-describedby="settings-restvol-help">
            <button class="action-btn vol-test" onclick="FORGE.testRestAlert()" aria-label="Play the rest alert"><i class="ti ti-volume"></i> Test</button>
          </div>
          <div class="settings-row">
            <span class="settings-k">Vibrate when rest ends</span>
            <button class="action-btn vol-test vib-toggle${restVibrateOn() ? ' on' : ''}" id="settings-vib" onclick="FORGE.toggleRestVibrate()"
              aria-pressed="${restVibrateOn()}" aria-label="Vibrate when rest ends"><i class="ti ti-device-mobile-vibration"></i> <span id="settings-vib-val">${restVibrateOn() ? 'On' : 'Off'}</span></button>
          </div>
          <div class="settings-row">
            <span class="settings-k">PR sounds</span>
            <button class="action-btn vol-test vib-toggle${celebrationSoundOn() ? ' on' : ''}" id="settings-prsnd" onclick="FORGE.toggleCelebrationSound()"
              aria-pressed="${celebrationSoundOn()}" aria-label="PR sounds"><i class="ti ti-volume"></i> <span id="settings-prsnd-val">${celebrationSoundOn() ? 'On' : 'Off'}</span></button>
          </div>
          <div class="settings-help" id="settings-restvol-help">
            0 turns the rest sound off. Vibration is its own switch, and only buzzes while the screen is on. PR sounds are the hammer on a new record and on a PR day's finish banner. On iPhone, the silent switch can mute all of these, the rest sound too, and there is no vibration.
          </div>`)}
        ${folder('about', `
          <button class="action-btn" id="tour-again" onclick="FORGE.startTour(this)"><i class="ti ti-flask"></i> <span>${COACH_TEXT.tour.again.btn}</span></button>
          <div class="settings-help">${COACH_TEXT.tour.again.help}</div>
          <button class="action-btn" id="breathe-open" onclick="FORGE.openBreathing()">
            <i class="ti ti-info-circle"></i> ${BREATHING.title}
          </button>
          <button class="action-btn" id="legal-link" onclick="FORGE.openLegal()">
            <i class="ti ti-info-circle"></i> Disclaimer and privacy
          </button>
          <div class="app-version" id="app-version">FORGE ${APP_VERSION}</div>`)}
        <div class="set-gap"></div>
        ${inSample() ? '' : folder('over', `
          <button class="action-btn warn" onclick="FORGE.clearToday()">
            <i class="ti ti-rotate-2"></i> Clear today's workout
          </button>
          <div class="settings-help">Only today. Everything before it stays.</div>
          <button class="action-btn danger" onclick="FORGE.clearData()">
            <i class="ti ti-trash"></i> Erase everything and start over
          </button>
          <div class="settings-help">Deletes every workout, record and setting on this phone. Back up first. ${last}.</div>`)}
      </div>
    `;
    paintLines();
  }

  // v0.27: rest alert volume. Saved straight away (no Save button needed),
  // and applied to the live alert path so a rest already counting down uses it.
  function volLabel(v) { return v <= 0 ? 'Off' : v + ' / 10'; }
  function setRestVolume(raw) {
    const v = clampVol(parseFloat(raw));
    const settings = Store.getSettings();
    settings.restVolume = v;
    Store.saveSettings(settings);
    const lab = document.getElementById('settings-restvol-val');
    if (lab) lab.textContent = volLabel(v);
    if (restOut) restOut.gain.value = restGain(v);
    paintLines();
  }
  // v0.32: the rest-end vibration has its own switch. Absent = on, so
  // nobody's phone goes quiet just by updating.
  function restVibrateOn() { return Store.getSettings().restVibrate !== false; }
  function toggleRestVibrate() {
    const settings = Store.getSettings();
    const on = settings.restVibrate === false;
    settings.restVibrate = on;
    Store.saveSettings(settings);
    try { if (navigator.vibrate) navigator.vibrate(on ? 120 : 0); } catch (e) {}
    const btn = document.getElementById('settings-vib');
    const val = document.getElementById('settings-vib-val');
    if (btn) { btn.classList.toggle('on', on); btn.setAttribute('aria-pressed', String(on)); }
    if (val) val.textContent = on ? 'On' : 'Off';
    paintLines();
  }
  // v0.57: the hammer sounds on PRs have their own switch. Absent = on.
  function celebrationSoundOn() { return Store.getSettings().celebrationSound !== false; }
  function toggleCelebrationSound() {
    const settings = Store.getSettings();
    const on = settings.celebrationSound === false;
    settings.celebrationSound = on;
    Store.saveSettings(settings);
    if (on) soundTap();   // a sample, so you hear it's back
    const btn = document.getElementById('settings-prsnd');
    const val = document.getElementById('settings-prsnd-val');
    if (btn) { btn.classList.toggle('on', on); btn.setAttribute('aria-pressed', String(on)); }
    if (val) val.textContent = on ? 'On' : 'Off';
    paintLines();
  }

  // The zero beeps at the current level, so the slider can be set by ear.
  function testRestAlert() {
    try {
      const ctx = getAudio();
      if (!ctx || restVolume() === 0) return;
      if (ctx.state === 'suspended') ctx.resume();
      const bus = getRestBus(ctx), t = ctx.currentTime + 0.05;
      [0, 0.2, 0.4].forEach(d => restBeep(ctx, bus, t + d, 3000, 0.14));
    } catch (e) {}
  }

  // The body weight box read back (v0.52). null: unchanged from what it
  // showed, so the stored number stands (no kg rounding drift). 0: emptied, so
  // not set (v0.67.1). 'bad': not a body weight. Otherwise the new weight in lb.
  const BW_MIN_LB = 50, BW_MAX_LB = 800;
  function bodyWeightTyped(text, current) {
    if (!text.trim()) return current > 0 ? 0 : null;
    const v = parseFloat(text);
    if (!isFinite(v)) return 'bad';
    if (current > 0 && Math.abs(v - shownW(current)) < 1e-9) return null;
    const lb = storedW(v);
    return lb >= BW_MIN_LB - 0.5 && lb <= BW_MAX_LB + 0.5 ? lb : 'bad';   // the kg ends of the range round
  }

  // Only body weight and age wait for Save; everything else on the page saves as
  // you tap it. Cancel (v0.67) puts both boxes back to what's saved and stays here.
  function cancelSettings() {
    const saved = Store.getSettings();
    document.getElementById('settings-bw').value = bwShown(saved);
    document.getElementById('settings-age').value = saved.age > 0 ? saved.age : '';
    paintLines();
  }

  function saveSettings() {
    const cur = bwGiven(Store.getSettings());
    const typed = bodyWeightTyped(boxText(document.getElementById('settings-bw')), cur);
    if (typed === 'bad') {
      tell('Check your body weight', `Enter it in ${wUnit()}, between ${fmtLoad(shownW(BW_MIN_LB))} and ${fmtLoad(shownW(BW_MAX_LB))}, or leave it blank.`);
      return;
    }
    const bw = typed === null ? cur : typed;
    // v0.55: age, blank to leave it unset.
    const ageBox = document.getElementById('settings-age');
    const ageText = ageBox ? boxText(ageBox).trim() : '';
    const age = ageText === '' ? null : parseInt(ageText, 10);
    if (ageText !== '' && !(age >= AGE_MIN && age <= AGE_MAX && String(age) === ageText)) {
      tell('Check your age', `Enter ${AGE_MIN} to ${AGE_MAX}, or leave it blank.`);
      return;
    }
    // v0.57: ask first, so a stray tap on Save settings changes nothing.
    // Cancel closes the pop-up and leaves you on Settings, nothing saved.
    askFirst({
      title: 'Save your settings?', ok: 'Save',
      no: cancelSettings,   // v0.57.1 (Jonny's phone check): nothing typed lingers looking as if it was kept
      yes: () => {
        // Merge into the saved settings. The old version wrote only these two
        // fields, which silently wiped the saved workout size.
        const settings = Store.getSettings();
        keepBodyWeight(settings, bw);
        settings.weightUnit = state.weightUnit;
        if (age === null) delete settings.age; else settings.age = age;
        Store.saveSettings(settings);
        cancelSettings();   // the boxes and the folder's line show what was saved
      }
    });
  }

  // ===== BACKUP (v0.22) =====
  // Export opens the phone's share menu, so the backup leaves the phone
  // (Drive, Gmail, a text). Android refuses to share .json files, so the
  // shared copy is a .txt holding the same JSON; Import reads either.
  // Where sharing isn't available (most desktops) it downloads a .json.
  function exportData() {
    const data = {
      logs: Store.getLogs(),
      prs: Store.getPRs(),
      settings: Store.getSettings(),
      completedDays: Store.getCompletedDays(),
      notes: Store.getNotes(),
      dayOrder: Store.getDayOrder(),
      swaps: Store.getSwaps(),
      ownMoves: Store.getOwnMoves(),
      answers: Store.getAnswers(),
      activities: Store.getActivities()
    };
    // v0.52: anything FORGE couldn't read and set aside goes along, untouched.
    const aside = {};
    try {
      const keys = Sandbox.on ? Object.keys(Sandbox.data).map(k => 'forge_' + k) : Object.keys(localStorage);
      keys.filter(k => /^forge_\w+_unreadable_\d+$/.test(k)).forEach(k => {
        aside[k] = Sandbox.on ? Sandbox.data[k.slice(6)] : localStorage.getItem(k);
      });
    } catch (e) {}
    if (Object.keys(aside).length) data.unreadable = aside;
    const json = JSON.stringify(data, null, 2);
    const stamp = todayLocal();

    let file = null;
    try { file = new File([json], `forge-backup-${stamp}.txt`, { type: 'text/plain' }); } catch (e) {}

    if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
      handedOff = true;   // v0.70.4: no new release opens while the share menu has the file
      navigator.share({ files: [file], title: 'FORGE backup ' + stamp })
        .finally(function() { handedOff = false; })
        .then(function() { markBackedUp(); })
        .catch(function(err) {
          // Cancelled from the share menu: not a backup. Anything else: download instead.
          if (err && err.name === 'AbortError') return;
          downloadBackup(json, stamp);
        });
      return;
    }
    downloadBackup(json, stamp);
  }

  function downloadBackup(json, stamp) {
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `forge-backup-${stamp}.json`;
    a.click();
    setTimeout(function() { URL.revokeObjectURL(url); }, 1000);
    markBackedUp();
  }

  function markBackedUp() {
    Store.set('lastBackup', new Date().toISOString());
    if (state.currentTab === 'settings') redrawSettingsInPlace();   // the open folder and anything typed stay
    else if (state.currentTab === 'home') renderTab('home');
  }

  // Whole days since an ISO time, by local calendar date.
  function daysSince(iso) {
    const then = new Date(localDateOf(iso) + 'T00:00:00');
    const now = new Date(todayLocal() + 'T00:00:00');
    return Math.round((now - then) / 86400000);
  }

  // Overdue: something to lose and no backup in 14 days. A first backup gets
  // a week of grace from the first logged workout.
  const BACKUP_DUE_DAYS = 14;
  const FIRST_BACKUP_GRACE = 7;
  function backupInfo() {
    const last = Store.get('lastBackup');
    const firsts = [];
    Object.values(Store.getLogs()).forEach(list => (list || []).forEach(l => { if (l && l.completedAt) firsts.push(l.completedAt); }));
    const hasData = firsts.length > 0;
    if (last) {
      const d = daysSince(last);
      return { hasData, last, days: d, overdue: hasData && d >= BACKUP_DUE_DAYS };
    }
    const firstLog = firsts.sort()[0];
    return { hasData, last: null, days: null,
             overdue: hasData && daysSince(firstLog) >= FIRST_BACKUP_GRACE };
  }

  function agoText(days) {
    return days === 0 ? 'today' : days === 1 ? 'yesterday' : days + ' days ago';
  }

  // Home nudge: never in the sandbox or during a workout, and only when overdue.
  function renderBackupNudge() {
    if (Sandbox.on || state.workoutActive) return '';
    const b = backupInfo();
    if (!b.overdue) return '';
    const text = b.last ? 'No backup in ' + b.days + ' days' : 'Not backed up yet';
    return `<button class="backup-nudge" onclick="FORGE.exportData()">
      <i class="ti ti-alert-triangle"></i><span>${text}</span><span class="backup-nudge-go">Back up now</span>
    </button>`;
  }

  // v0.70.8: the phone's file picker sends FORGE to the background. Coming back
  // with a file must not open a new release over it, so none does until the
  // picker is cancelled or Settings is left.
  function pickBackup() { handedOff = true; document.getElementById('import-file').click(); }
  function backupPicked() { handedOff = false; }

  function importData(input) {
    const file = input.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(e) {
      try {
        const data = JSON.parse(e.target.result);

        // Validate structure (v0.52: every part is checked before anything
        // is written, so a bad file can't half-replace what's on the phone)
        const bad = backupProblem(data);
        if (bad) {
          tell('FORGE can\u2019t restore that file', 'It isn\u2019t a FORGE backup it can use (' + bad + '). Nothing was changed.');
          input.value = '';
          return;
        }

        const parts = [];
        if (data.logs) parts.push('workout logs');
        if (data.prs) parts.push('PRs');
        if (data.settings) parts.push('settings');
        if (data.completedDays) parts.push('calendar history');
        if (data.notes && (Object.keys(data.notes).length || Object.keys(Store.getNotes()).length)) parts.push('exercise notes');
        if (data.dayOrder && (Object.keys(data.dayOrder).length || Object.keys(Store.getDayOrder()).length)) parts.push('workout order');
        if (data.swaps && (Object.keys(data.swaps).length || Object.keys(Store.getSwaps()).length)) parts.push('swapped exercises');
        if (data.ownMoves && (Object.keys(data.ownMoves).length || Object.keys(Store.getOwnMoves()).length)) parts.push('your own moves');
        const some = a => a.offers.length + a.plans.length > 0;
        if (hasAnswers(data) && (some(cleanAnswers(data.answers)) || some(Store.getAnswers()))) parts.push('answers to FORGE\u2019s suggestions');
        const any = a => a.done.length + a.own.length > 0;
        if (hasActivities(data) && (any(cleanActivities(data.activities)) || any(Store.getActivities()))) parts.push('activities');

        askFirst({
          title: 'Restore from backup?', ok: 'Restore',
          body: `This will replace your current: ${parts.join(', ')}.\n\nWhat's on the phone now is kept until you finish a workout. Undo last restore in Settings brings it back.`,
          yes: () => {
            try { restoreFrom(data); }
            catch (err) { tell('Could not read that file', 'Pick a FORGE backup (.txt or .json).'); }
          }
        });
      } catch (err) {
        tell('Could not read that file', 'Pick a FORGE backup (.txt or .json).');
      }
      input.value = '';
    };
    reader.readAsText(file);
  }

  // The restore itself, once the file is checked and the question answered.
  function restoreFrom(data) {
    // The phone's own data, kept whole before the first write.
    const before = snapshotData();
    if (!Store.set('preRestore', before)) {
      tell('Nothing was restored', 'FORGE couldn\u2019t keep a copy of what\u2019s on the phone first. Free up some space and try again.');
      return;
    }
    try {
    const ok = [];
    if (data.logs) ok.push(Store.saveLogs(data.logs));
    if (data.prs) ok.push(Store.savePRs(data.prs));
    if (data.completedDays) ok.push(Store.set('completedDays', data.completedDays));
    // v0.62: a backup from before notes has none to give, so this phone's stay.
    if (data.notes) {
      const notes = {};
      Object.keys(data.notes).forEach(id => { const t = cleanNote(data.notes[id]); if (t) notes[id] = t; });
      ok.push(Store.set('notes', notes));
    }
    if (data.dayOrder) ok.push(Store.set('dayOrder', data.dayOrder));   // v0.66; an older backup has none, so this phone's stays
    if (data.swaps) ok.push(Store.set('swaps', data.swaps));   // v0.70: the same
    // Checked one by one, so nothing in a file can end up on screen as markup.
    if (data.ownMoves) {
      const mine = {};
      Object.keys(data.ownMoves).forEach(id => { const o = ownTidy(data.ownMoves[id], id); if (o) mine[id] = Object.assign({}, data.ownMoves[id], o); });
      ok.push(Store.set('ownMoves', mine));
    }
    if (hasAnswers(data)) ok.push(Store.set('answers', cleanAnswers(data.answers)));   // v0.70.3: the same; a damaged line is left out
    if (hasActivities(data)) ok.push(Store.set('activities', fromBackup(data.activities, Date.parse(before.takenAt))));   // v0.71: the same
    if (Store.get('todaySwaps')) Store.remove('todaySwaps');
    if (data.settings) {
      // A backup from before v0.43 has no program or figure: keep this phone's.
      const mine = Store.getSettings();
      // v0.52.1: the borrowed choice drops its start date, or the backup's
      // older workouts would sit before it and not count toward the cycle.
      if (!data.settings.program && mine.program) {
        data.settings.program = Object.assign({}, mine.program);
        delete data.settings.program.startedAt;
      }
      if (!data.settings.figure && mine.figure) data.settings.figure = mine.figure;
      // v0.51: one without body weight or units keeps this phone's. A 180 lb
      // default nobody typed is no body weight (v0.67.1).
      keepBodyWeight(data.settings, bwGiven(data.settings) || bwGiven(mine));
      ['weightUnit', 'distUnit', 'age', 'smallestPlate', 'restPreset', 'ezBar'].forEach(k => {   // v0.55: age and smallest plate too; v0.59: rest preset; v0.72: EZ bar
        if (data.settings[k] === undefined && mine[k] !== undefined) data.settings[k] = mine[k];
      });
      ok.push(Store.saveSettings(data.settings));
      state.weightUnit = data.settings.weightUnit || 'lbs';
      state.distUnit = data.settings.distUnit === 'km' ? 'km' : 'mi';
      applyTheme();   // v0.66: the backup's look shows at once
    }
    if (ok.some(x => !x)) throw new Error('write failed');   // before anything reads the half-written mix

    migrateSizeShift();   // a backup from before v0.33 carries the old size names
    state.workoutSize = Store.getSettings().workoutSize || 'normal';
    stampLegacyProgram();
    useProgram(Store.getSettings().program);
    ownHeal();
    state.pickedDayId = null;
    const healed = dropEmptySets();   // v0.61.1: a damaged phone's backup carries the damage
    migrateCompletedDays(); // imported backups may contain old poisoned entries
    applyBwModes();
    migratePRs();
    rebuildBwPRs();
    restoreSecondRecords();
    migratePerHand();
    if (healed.length) rebuildRecords(healed, true);
    refreshCycle();
    } catch (err) {
      Store.remove('preRestore');   // frees the room the put-back needs; before is still in memory
      const back = putBack(before);
      if (!back) Store.set('preRestore', Object.assign(before, { unfinished: true }));   // now the only whole copy
      tell('The restore didn\u2019t finish', back ? 'FORGE put back what was on the phone.'
        : 'The phone is too full to put everything back. Free up some space, then tap Undo last restore in Settings.');
      renderTab('settings');
      return;
    }
    tell('Data restored', 'What was in the backup is on this phone now.');
    renderTab('home');
  }

  // ===== RESTORE SAFETY (v0.52) =====
  // What a restore would write, checked part by part. Returns a short reason,
  // or '' when the file is fine.
  function backupProblem(data) {
    if (!data || typeof data !== 'object' || Array.isArray(data)) return 'not a backup';
    if (!RESTORE_KEYS.some(k => data[k] !== undefined && data[k] !== null)) return 'no workouts, records, settings, calendar or notes in it';
    const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
    if (data.logs != null) {
      if (!isObj(data.logs)) return 'the workouts are damaged';
      for (const day of Object.keys(data.logs)) {
        const list = data.logs[day];
        if (!Array.isArray(list)) return 'the workouts are damaged';
        for (const e of list) {
          if (!isObj(e) || !Array.isArray(e.exercises)) return 'the workouts are damaged';
          if (e.exercises.some(x => !isObj(x) || !Array.isArray(x.sets))) return 'the workouts are damaged';
        }
      }
    }
    if (data.prs != null && !isObj(data.prs)) return 'the records are damaged';
    if (data.settings != null && !isObj(data.settings)) return 'the settings are damaged';
    if (data.notes != null && (!isObj(data.notes) || Object.values(data.notes).some(t => typeof t !== 'string'))) return 'the exercise notes are damaged';
    if (data.dayOrder != null && (!isObj(data.dayOrder) || Object.values(data.dayOrder).some(o => !Array.isArray(o) || o.some(k => typeof k !== 'string')))) return 'the workout order is damaged';
    if (data.swaps != null && (!isObj(data.swaps) || Object.values(data.swaps).some(d => !isObj(d) || Object.values(d).some(x => !isObj(x) || typeof x.from !== 'string' || (x.id !== null && typeof x.id !== 'string'))))) return 'the swapped exercises are damaged';
    if (data.ownMoves != null && (!isObj(data.ownMoves) || Object.values(data.ownMoves).some(o => !isObj(o) || typeof o.name !== 'string'))) return 'your own moves are damaged';
    if (data.completedDays != null) {
      if (!Array.isArray(data.completedDays) || data.completedDays.some(c => !isObj(c) || typeof c.date !== 'string')) return 'the calendar is damaged';
    }
    return '';
  }

  const RESTORE_KEYS = ['logs', 'prs', 'settings', 'completedDays', 'notes', 'dayOrder', 'swaps', 'ownMoves', 'answers', 'activities'];
  // The parts exactly as stored (null where the phone has none).
  function snapshotData() {
    const out = { takenAt: new Date().toISOString() };
    RESTORE_KEYS.forEach(k => { out[k] = Store.get(k); });
    return out;
  }
  function putBack(snap) {
    let all = true;
    RESTORE_KEYS.forEach(k => {
      if (!(k in snap)) return;   // a copy kept before v0.62 has no notes in it: leave the phone's
      if (snap[k] === null) Store.remove(k);
      else if (!Store.set(k, snap[k])) all = false;
    });
    const s = Store.getSettings();
    state.bodyWeight = bwForMath(s);
    state.weightUnit = s.weightUnit || 'lbs';
    state.distUnit = s.distUnit === 'km' ? 'km' : 'mi';
    state.workoutSize = s.workoutSize || 'normal';
    applyTheme();
    useProgram(s.program);
    state.pickedDayId = null;
    applyBwModes();
    refreshCycle();
    return all;
  }

  // v0.69.3: the copy Undo last restore would put back, or null. It is from
  // before the restore, so every workout finished since would go with it: once
  // there is one, there is no undo, and saving that workout drops the copy.
  // After a restore that broke halfway it is the only whole copy of the
  // history, so it stays, and undoRestore() keeps the newer workouts.
  function undoableRestore() {
    const snap = Store.get('preRestore');
    return snap && (snap.unfinished || !(lastWorkoutAt() > Date.parse(snap.takenAt))) ? snap : null;
  }

  // Settings, Your data: put back what was on the phone before the last restore.
  function undoRestore() {
    if (!undoableRestore()) { renderTab('settings'); return; }
    askFirst({
      title: 'Undo last restore?', body: 'This puts back what was on the phone before the last restore. What the restore brought in goes.', ok: 'Put it back',
      yes: () => {
        const snap = undoableRestore();   // another copy of FORGE may have finished a workout
        if (!snap) { renderTab('settings'); return; }
        const since = [];
        if (snap.unfinished) {
          const logs = Store.getLogs(), taken = Date.parse(snap.takenAt);
          snap.logs = snap.logs || {};
          Object.keys(logs).forEach(d => {
            const later = [].concat(logs[d] || []).filter(l => l && Date.parse(l.completedAt) > taken);
            if (!later.length) return;
            snap.logs[d] = [].concat(snap.logs[d] || [], later);
            later.forEach(l => (l.exercises || []).forEach(x => since.push(x.id)));
          });
        }
        keepNewActivities(snap);
        if (!putBack(snap)) { tell('The phone is too full to put everything back', 'Free up some space and try again.'); renderTab('settings'); return; }
        ownHeal();   // one that came in since, with sets that stay
        if (since.length) { migrateCompletedDays(); rebuildRecords(since, true); refreshCycle(); }
        Store.remove('preRestore');
        tell('Done', 'FORGE is back to how it was before the restore.');
        renderTab('home');
      }
    });
  }
  
  function clearToday() {
    const today = todayLocal();
    const completed = Store.getCompletedDays();
    // By when it ended: one finished a minute ago, after midnight, can be cleared too (v0.70.6).
    const isToday = c => (c.completedAt && !c.manual ? localDateOf(c.completedAt) : c.date) === today;
    const todayEntries = completed.filter(isToday);

    // Active session with nothing saved yet: just kill the session
    // Records set in a session that gets thrown away go with it.
    const activeIds = () => (state.activeWorkoutLog ? state.activeWorkoutLog.exercises.map(e => e.id) : []);

    // v0.61.3: say what goes, by name, the workout in progress included.
    const count = n => `${n} ${n === 1 ? 'set' : 'sets'}`;
    const setsIn = e => ((e && e.exercises) || []).reduce((n, x) => n + ((x && x.sets) || []).length, 0);
    const live = state.workoutActive && state.workoutPhase !== 'complete' && state.activeWorkoutLog;
    const liveLine = live ? `\u2022 ${(dayById(live.dayId) || { name: 'Workout' }).name}, still in progress: ${count(setsIn(live))}` : '';
    const ask = (lines, yes) => askFirst({
      title: 'Clear today\u2019s workout?', ok: 'Delete', yes: yes,
      body: `This deletes:\n${lines.filter(Boolean).join('\n')}\n\nRecords set in ${lines.filter(Boolean).length === 1 ? 'it' : 'them'} go too. This can\u2019t be undone.`
    });

    if (!todayEntries.length && state.workoutActive) {
      ask([liveLine], () => {
        const ids = activeIds();
        resetWorkoutState();
        rebuildRecords(ids);
        renderTab('home');
      });
      return;
    }

    if (!todayEntries.length) {
      // v0.71: an activity isn't a workout, and goes from its own day.
      if (actsOn(today).length) tell('No workout logged today', 'To remove an activity, tap today on the calendar, then Change.');
      else tell('Nothing logged today');
      return;
    }

    const lines = todayEntries.map(c => { const e = logForEntry(c); return `\u2022 ${entryName(c)}${e ? ': ' + count(setsIn(e)) : ''}`; });
    ask(lines.concat([liveLine]), () => {
      const logs = Store.getLogs();
      const touched = activeIds();
      todayEntries.forEach(c => {
        if (c.dayId && c.dayId !== 'rest' && logs[c.dayId]) {
          logs[c.dayId].filter(log => log.completedAt && localDateOf(log.completedAt) === today)
            .forEach(log => (log.exercises || []).forEach(e => touched.push(e.id)));
          // Compare LOCAL dates. completedAt is UTC, so an evening workout's
          // raw string starts with tomorrow's date and never matched.
          logs[c.dayId] = logs[c.dayId].filter(
            log => !log.completedAt || localDateOf(log.completedAt) !== today
          );
          if (!logs[c.dayId].length) delete logs[c.dayId];
        }
      });
      Store.saveLogs(logs);
      Store.set('completedDays', completed.filter(c => !isToday(c)));

      refreshCycle();          // no manual rollback; it recomputes
      resetWorkoutState();
      rebuildRecords(touched);
      renderTab('home');
    });
  }

  function clearData() {
    // Two questions, one after the other, each with its own tap.
    askFirst({
      title: 'Erase everything and start over?', body: 'This deletes all your workouts, activities, records, exercise notes, moves you added and settings.', ok: 'Erase everything',
      first: { label: 'Back up first', run: exportData },   // v0.67: saves a backup and erases nothing
      yes: () => askFirst({ title: 'Really?', body: 'This cannot be undone.', ok: 'Yes, delete it all', yes: () => {
        const open = liveWorkout() && state.workoutStartTime;
        Store.clearAll();   // in the sandbox, this wipes only the copy
        if (open) Store.write('endedWorkout', open);   // v0.69.3: or another open copy would put it back
        Store.set('seenRelease', RELEASE.id);   // a fresh start has nothing "new" to read
        // v0.61.3 (ledger 44): what's on screen goes back too, not after a restart.
        const fresh = Store.getSettings();
        state.bodyWeight = bwForMath(fresh);
        state.weightUnit = fresh.weightUnit;
        state.distUnit = 'mi';
        state.workoutSize = fresh.workoutSize;
        useProgram(null);
        applyBwModes();
        applyTheme();
        state.pickedDayId = null;
        refreshCycle();
        resetWorkoutState();
        renderTab('home');
        showQuiz();   // a cleared phone is a fresh phone (v0.43)
      } })
    });
  }

  // ===== PUBLIC API =====
  window.FORGE = {
    startWorkout,
    openStartSheet,
    pickStartSize,
    confirmStart,
    dismissPanel,
    openDaySheet,
    openActivity, actPick, actChange, actTyped, actSport, actEffort, actHas, actSave, actRemove, actOwnOpen, actOwnSave, actOwnRemove,
    openKeySheet,
    setWorkoutSize,
    openPickerSheet,
    openOrderSheet, resetOrder, sortWorkout, undoMove, gripDown, gripTap, gripKeys, nudgeRow,
    pickDay,
    toggleCountsAs,
    calendarPrev,
    calendarNext,
    goToWarmup,
    goToExercise,
    warmupDone,
    backToOverview,
    skipExercise,
    saveSet,
    addSet,
    cancelExtraSet,
    editSet,
    updateSet,
    cancelEdit,
    finishExercise,
    completeWorkout: () => completeWorkout(),
    finishStale, keepStale,
    deleteSet,
    retryFull,
    endWorkout,
    finishAndGoHome, copyFeedbackAddress,
    showInfo,
    showWarmupInfo,
    openBreathing,
    ackRelease,
    quizAbout,
    quizUnit,
    ackWelcome,
    coachAnswer,
    coachDownAnswer,
    setSmallestPlate,
    openHistory,
    openRecap,
    histMetric,
    histRange,
    histPick,
    toggleTimer: toggleTimer,
    extendTimer,
    openTracker,
    adjWeight,
    adjReps,
    adjSeconds,
    toggleStopwatch,
    bwTyped,
    bwPickSign,
    saveSettings,
    setRestVolume,
    testRestAlert,
    toggleRestVibrate,
    toggleCelebrationSound,
    openAddSheet,
    filterAdd,
    setAddFilter,
    addExercise,
    removeAdded,
    exportData,
    openLegal,
    openNote, saveNote,
    ownNew, ownEdit, ownTyped, ownOpen, ownSet, ownStep, ownVideo, ownSave, ownPick, ownAdd, ownUse, ownBack, ownCopy, ownRemove, ownWatch, adjFar,
    openSwap, rowKey, pickSwap, doSwap, undoSwap, swapAll, swapFind, swapBack, swapHow, takeOff, skipAnswer, putBackSwap,
    clearData,
    clearToday,
    toggleFolder, paintLines, setMore: v => { state.setMore = v; },
    askAnswer,
    toggleWorkoutDetail,
    importData, pickBackup, backupPicked,
    undoRestore,
    resumeWorkout,
    openPlateCalc,
    closePlateCalc,
    plateAdd,
    plateRemoveAt,
    plateBar,
    plateClear,
    plateApply,
    plateEz, openEzBar, saveEzBar,
    updatePairTotal,
    exitSandbox, sandboxNewUser, startTour, offerNo, tourNext, leaveTour, leaveSample, turnLook, turnStay, setTheme, setRestPreset, cancelSettings, pickAngle,
    setView, viewSlide, viewSlid, quizView, quizAnswer, quizBack, quizFinish, quizSkip, quizCancel, quizPickOwn, quizPick, openProgramSheet, pickProgram, pickProgramGoal, pickProgramDays, startProgramDays, retakeQuiz, setFigure, setUnits
  };

  // ===== BOOT =====
  document.addEventListener('DOMContentLoaded', init);

})();
