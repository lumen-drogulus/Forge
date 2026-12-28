// FORGE: moves and shared data
// ============================================
//   MOVES     every exercise once: name, demo video, logging mode,
//             cats (muscle groups, for the Add exercise filter, v0.40) and
//             equip (what it needs, v0.42; vocabulary in js/programs.js) and
//             small (v0.53): "isolation" or "dumbbell" for the lifts whose
//             rep range is set by SMALL_LIFT_REPS in js/programs.js.
//   FORGE_DATA  attachments, the library, cardio. The days themselves are in
//             js/programs.js (v0.42), which fills in the rest of FORGE_DATA.
// To change a video, edit MOVES: every day that uses the move follows. Tips are
// in js/tips.js, by the same ids (v0.68).
// An id is the key for records and history: never rename one.

const MOVES = {

  // ----- first used on Push A -----
  "explosive-pushup": {
    name: "Explosive Push-Ups",
    cats: ["chest"],
    equip: [],
    weightMode: "bw",
    incline: true,
    video: "https://www.youtube.com/watch?v=TipNzM5AiUE",
  },
  "bb-flat-bench": {
    name: "Barbell Flat Bench Press",
    cats: ["chest"],
    equip: ["barbell", "bench", "rack"],
    weightMode: "free",
    video: "https://www.youtube.com/watch?v=Ni0aTWvWxCs",
  },
  "bb-overhead-press": {
    name: "Standing Barbell OHP",
    fullName: "Standing Barbell Overhead Press",   // Tips spells it out (v0.61.2); the workout page keeps the short name
    cats: ["shoulders"],
    equip: ["barbell"],
    weightMode: "free",
    video: "https://www.youtube.com/watch?v=pLKNcCgSgX0",
  },
  "incline-bb-press": {
    name: "Incline Barbell Press",
    cats: ["chest", "shoulders"],
    equip: ["barbell", "bench", "rack"],
    weightMode: "free",
    video: "https://www.youtube.com/watch?v=vbc9E9_Clb4",
  },
  "weighted-dips-a": {
    name: "Dips",
    cats: ["chest", "arms"],
    equip: ["dip-bars"],
    weightMode: "bw-plus",
    video: "https://www.youtube.com/watch?v=UArbMCwLUZs",
  },
  "cg-bench-press": {
    name: "Close-Grip Bench Press",
    cats: ["arms", "chest"],
    equip: ["barbell", "bench", "rack"],
    weightMode: "free",
    video: "https://www.youtube.com/watch?v=85oZLtNnNSg",
  },
  "incline-db-curl": {
    name: "Incline Dumbbell Curl",
    cats: ["arms"],
    equip: ["dumbbell", "bench"],
    weightMode: "free",
    small: "isolation",
    pair: true,
    video: "https://www.youtube.com/watch?v=5uAAU3sUURA",
  },
  "db-lateral-raise": {
    name: "Dumbbell Lateral Raises",
    cats: ["shoulders"],
    equip: ["dumbbell"],
    weightMode: "free",
    small: "isolation",
    pair: true,
    video: "https://www.youtube.com/watch?v=-WEZj9ePTYI",
  },
  "back-extension": {
    name: "Back Extension",
    cats: ["back", "core"],
    equip: ["machine"],
    weightMode: "free",
    video: "https://www.youtube.com/watch?v=KA2AuDQipSQ",
  },
  "reverse-crunch": {
    name: "Reverse Crunch",
    cats: ["core"],
    equip: [],
    weightMode: "bw",
    video: "https://www.youtube.com/watch?v=JBAIGjLRX40",
  },
  "supine-neck-flexion": {
    name: "Supine Neck Flexion",
    cats: ["neck"],
    equip: ["bench"],
    weightMode: "free",
    video: "https://www.youtube.com/watch?v=o78kjeBJUBQ",
  },

  // ----- first used on Pull A -----
  "bb-bent-row": {
    name: "Barbell Bent-Over Row",
    cats: ["back"],
    equip: ["barbell"],
    weightMode: "free",
    video: "https://www.youtube.com/watch?v=ZathOyxYZ3M",
  },
  "weighted-pullup": {
    name: "Pull-Ups",
    cats: ["back"],
    equip: ["pullup-bar"],
    weightMode: "bw-plus",
    video: "https://www.youtube.com/watch?v=Q5c9vxVF2HM",
  },
  "chest-supported-row": {
    name: "Chest-Supported Row",
    cats: ["back"],
    equip: ["dumbbell", "bench"],
    weightMode: "free",
    small: "dumbbell",
    pair: true,
    video: "https://www.youtube.com/watch?v=0SVRQOgBfc8",
  },
  "bb-shrugs": {
    name: "Barbell Shrugs",
    cats: ["back", "shoulders"],
    equip: ["barbell"],
    weightMode: "free",
    video: "https://www.youtube.com/watch?v=r2wisVX3ayc",
  },
  "bb-curls": {
    name: "Barbell Curls",
    cats: ["arms"],
    equip: ["barbell"],
    weightMode: "free",
    small: "isolation",
    video: "https://www.youtube.com/watch?v=FAEWpmb9YQs",
  },
  "preacher-curl": {
    name: "Preacher Curl",
    cats: ["arms"],
    equip: ["ez-bar", "machine"],
    weightMode: "free",
    small: "isolation",
    video: "https://www.youtube.com/watch?v=PIRJogU2-dw",
  },
  "ez-skull-crusher": {
    name: "EZ-Bar Skull Crusher",
    cats: ["arms"],
    equip: ["ez-bar", "bench"],
    weightMode: "free",
    small: "isolation",
    video: "https://www.youtube.com/watch?v=IB4Wuf7Aqzw",
  },
  "rear-delt-flyes": {
    name: "Rear Delt Flyes",
    cats: ["shoulders", "back"],
    equip: ["dumbbell"],
    weightMode: "free",
    small: "isolation",
    pair: true,
    video: "https://www.youtube.com/watch?v=GyhFsjrn7dw",
  },
  "hanging-leg-raise": {
    name: "Hanging Leg Raise",
    cats: ["core"],
    equip: ["pullup-bar"],
    weightMode: "bw",
    video: "https://www.youtube.com/watch?v=gBrBx0h0E6Q",
  },
  "prone-neck-extension": {
    name: "Prone Neck Extension",
    cats: ["neck"],
    equip: ["bench"],
    weightMode: "free",
    video: "https://www.youtube.com/watch?v=hYqVUHC-GhE",
  },
  "dead-hang": {
    name: "Dead Hangs",
    cats: ["back", "arms"],
    equip: ["pullup-bar"],
    weightMode: "bw",
    trackMode: "time",
    video: "https://www.youtube.com/watch?v=5FQJJvUAYx4",
  },

  // ----- first used on Legs A -----
  "kb-swings": {
    name: "Kettlebell Swings",
    cats: ["glutes", "fullbody"],
    equip: ["kettlebell"],
    weightMode: "free",
    kb: true,
    video: "https://www.youtube.com/watch?v=sN57oEreWAU",
  },
  "bb-back-squat": {
    name: "Barbell Back Squat",
    cats: ["quads", "glutes"],
    equip: ["barbell", "rack"],
    weightMode: "free",
    video: "https://www.youtube.com/watch?v=L4LJs0VFo9w",
  },
  "romanian-deadlift": {
    name: "Romanian Deadlift",
    cats: ["glutes", "back"],
    equip: ["barbell"],
    weightMode: "free",
    video: "https://www.youtube.com/watch?v=7j-2w4-P14I",
  },
  "leg-press": {
    name: "Leg Press",
    cats: ["quads", "glutes"],
    equip: ["machine"],
    weightMode: "free",
    video: "https://www.youtube.com/watch?v=K4_6lWell1E",
  },
  "seated-leg-curl": {
    name: "Seated Leg Curl",
    cats: ["glutes"],
    equip: ["machine"],
    weightMode: "free",
    video: "https://www.youtube.com/watch?v=Qsc45sDpvbM",
  },
  "hip-adduction": {
    name: "Hip Adduction Machine",
    cats: ["glutes"],
    equip: ["machine"],
    weightMode: "free",
    video: "https://www.youtube.com/watch?v=fpVHoidfg60",
  },
  "standing-calf-raise": {
    name: "Weighted Standing Calf Raises",
    cats: ["calves"],
    equip: ["machine"],
    weightMode: "free",
    video: "https://www.youtube.com/watch?v=yYBAQGtpIyM",
  },
  "farmer-carry": {
    name: "Farmer Carry",
    cats: ["fullbody", "core"],
    equip: ["dumbbell"],
    weightMode: "free",
    pair: true,
    timed: true,   // v0.48: a set is a timed walk (weight + seconds), not reps
    video: "https://www.youtube.com/watch?v=CiN1iw856rQ",
  },
  "pallof-press": {
    name: "Pallof Press",
    cats: ["core"],
    equip: ["cable"],
    weightMode: "free",
    each: "side",
    video: "https://www.youtube.com/watch?v=L7S-LE0wo6Q",
  },
  "tibialis-raise": {
    name: "Tibialis Raise",
    cats: ["calves"],
    equip: [],
    weightMode: "bw",
    video: "https://www.youtube.com/watch?v=xs7wTPl28CE",
  },
  "side-neck-raise": {
    name: "Side Neck Raise",
    cats: ["neck"],
    equip: ["bench"],
    weightMode: "free",
    each: "side",
    video: "https://www.youtube.com/results?search_query=side+lying+neck+lateral+flexion+bench",
  },

  // ----- first used on Push B -----
  "pike-pushup": {
    name: "Pike Push-Ups",
    cats: ["shoulders"],
    equip: [],
    weightMode: "bw",
    incline: true,
    video: "https://www.youtube.com/watch?v=7eAkXP5pr_I",
  },
  "db-incline-press": {
    name: "Dumbbell Incline Press",
    cats: ["chest", "shoulders"],
    equip: ["dumbbell", "bench"],
    weightMode: "free",
    small: "dumbbell",
    pair: true,
    video: "https://www.youtube.com/watch?v=wY4iYfQptu8",
  },
  "cable-lateral-raise": {
    name: "Cable Lateral Raise",
    cats: ["shoulders"],
    equip: ["cable"],
    weightMode: "free",
    each: "side",
    small: "isolation",
    video: "https://www.youtube.com/watch?v=Az_0nsym9AY",
  },
  "cable-flyes": {
    name: "Cable Flyes",
    cats: ["chest"],
    equip: ["cable"],
    weightMode: "free",
    small: "isolation",
    video: "https://www.youtube.com/watch?v=Rwz69lvgJys",
  },
  "tricep-pushdown": {
    name: "Tricep Pushdowns",
    cats: ["arms"],
    equip: ["cable"],
    weightMode: "free",
    small: "isolation",
    video: "https://www.youtube.com/watch?v=xJTTLIHA8Q8",
  },
  "cable-oh-tricep-ext": {
    name: "Overhead Tricep Extension",
    cats: ["arms"],
    equip: ["cable"],
    weightMode: "free",
    small: "isolation",
    video: "https://www.youtube.com/watch?v=4Jch_pU8R7s",
  },
  "cable-curl-behind": {
    name: "Behind-the-Body Cable Curl",
    cats: ["arms"],
    equip: ["cable"],
    weightMode: "free",
    each: "side",
    small: "isolation",
    video: "https://www.youtube.com/watch?v=1buGhj5AWbo",
  },
  "ez-reverse-curl": {
    name: "EZ-Bar Reverse Curl",
    cats: ["arms"],
    equip: ["ez-bar"],
    weightMode: "free",
    small: "isolation",
    video: "https://www.youtube.com/watch?v=esfBYWTam_8",
  },
  "crunch-machine": {
    name: "Crunch Machine",
    cats: ["core"],
    equip: ["machine"],
    weightMode: "free",
    video: "https://www.youtube.com/watch?v=CNHS2OoUi30",
  },

  // ----- first used on Pull B -----
  "inverted-row": {
    name: "Inverted Rows",
    cats: ["back"],
    equip: ["barbell", "rack"],
    weightMode: "bw",
    video: "https://www.youtube.com/watch?v=GFTTu62ijMI",
  },
  "seated-cable-row": {
    name: "Seated Cable Row",
    cats: ["back"],
    equip: ["cable"],
    weightMode: "free",
    video: "https://www.youtube.com/watch?v=xjlz8lRXOOI",
  },
  "wide-lat-pulldown": {
    name: "Wide-Grip Lat Pulldown",
    cats: ["back"],
    equip: ["cable"],
    weightMode: "free",
    video: "https://www.youtube.com/watch?v=sM6RaxyXMwE",
  },
  "face-pulls": {
    name: "Face Pulls",
    cats: ["shoulders", "back"],
    equip: ["cable"],
    weightMode: "free",
    small: "isolation",
    video: "https://www.youtube.com/watch?v=w1tPzyIYBCA",
  },
  "db-shrugs": {
    name: "Dumbbell Shrugs",
    cats: ["shoulders", "back"],
    equip: ["dumbbell"],
    weightMode: "free",
    pair: true,
    video: "https://www.youtube.com/watch?v=BVoAUscFYFo",
  },
  "db-hammer-curls": {
    name: "Dumbbell Hammer Curls",
    cats: ["arms"],
    equip: ["dumbbell"],
    weightMode: "free",
    small: "isolation",
    pair: true,
    video: "https://www.youtube.com/watch?v=LRr6xK2uRXs",
  },
  "wrist-curl": {
    name: "Wrist Curl",
    cats: ["arms"],
    equip: ["barbell"],
    weightMode: "free",
    small: "isolation",
    video: "https://www.youtube.com/watch?v=weNYVPk3g1Y",
  },

  // ----- first used on Legs B -----
  "assisted-pistol-squat": {
    name: "Assisted Pistol Squats",
    cats: ["quads", "glutes"],
    equip: [],
    weightMode: "bw",
    each: "leg",
    video: "https://www.youtube.com/watch?v=N_qgwwbqjI4",
  },
  "bulgarian-split-squat": {
    name: "Bulgarian Split Squats",
    cats: ["quads", "glutes"],
    equip: ["dumbbell", "bench"],
    weightMode: "free",
    each: "leg",
    pair: true,
    video: "https://www.youtube.com/watch?v=AG7XbHCUi-8",
  },
  "lying-leg-curl": {
    name: "Lying Leg Curl",
    cats: ["glutes"],
    equip: ["machine"],
    weightMode: "free",
    video: "https://www.youtube.com/watch?v=5Uvvd6NsCyU",
  },
  "leg-extension": {
    name: "Leg Extension",
    cats: ["quads"],
    equip: ["machine"],
    weightMode: "free",
    video: "https://www.youtube.com/watch?v=gI0cn4DMFFI",
  },
  "hip-abduction": {
    name: "Hip Abduction Machine",
    cats: ["glutes"],
    equip: ["machine"],
    weightMode: "free",
    video: "https://www.youtube.com/watch?v=xHN3nGsx32A",
  },
  "walking-lunges": {
    name: "Walking Lunges",
    cats: ["quads", "glutes"],
    equip: ["dumbbell"],
    weightMode: "free",
    each: "leg",
    pair: true,
    video: "https://www.youtube.com/watch?v=_qSuiZ62vqI",
  },
  "hip-thrust": {
    name: "Hip Thrust Machine",
    cats: ["glutes"],
    equip: ["machine"],
    weightMode: "free",
    video: "https://www.youtube.com/watch?v=_jPpHwTzGTs",
  },
  "seated-calf-raise": {
    name: "Seated Calf Raises",
    cats: ["calves"],
    equip: ["machine"],
    weightMode: "free",
    video: "https://www.youtube.com/watch?v=SVmM6a0dHGU",
  },
  "suitcase-carry": {
    name: "Suitcase Carry",
    cats: ["fullbody", "core"],
    equip: ["dumbbell"],
    weightMode: "free",
    each: "side",
    timed: true,   // v0.48: a set is a timed walk (weight + seconds), not reps
    video: "https://www.youtube.com/watch?v=mKfCI8ADAjQ",
  },

  // ----- first used on Calisthenics Push -----
  "pushup": {
    name: "Push-Ups",
    cats: ["chest"],
    equip: [],
    weightMode: "bw",
    incline: true,
    video: "https://www.youtube.com/watch?v=7oRwqK6sfdk",
  },
  "bench-dip": {
    name: "Bench or Bar Dips",
    cats: ["arms", "chest"],
    equip: ["bench"],
    weightMode: "bw",
    video: "https://www.youtube.com/watch?v=U7HeutDqS_w",
  },
  "diamond-pushup": {
    name: "Diamond Push-Ups",
    cats: ["arms", "chest"],
    equip: [],
    weightMode: "bw",
    incline: true,
    video: "https://www.youtube.com/watch?v=Q6PHAI7rb4g",
  },
  "archer-pushup": {
    name: "Archer Push-Ups",
    cats: ["chest"],
    equip: [],
    weightMode: "bw",
    each: "side",
    incline: true,
    video: "https://www.youtube.com/watch?v=FcttBOkat5M",
  },
  "superman": {
    name: "Superman Hold",
    cats: ["back"],
    equip: [],
    weightMode: "bw",
    trackMode: "time",
    video: "https://www.youtube.com/watch?v=K4olYGab8nI",
  },
  "hollow-hold": {
    name: "Hollow Body Hold",
    cats: ["core"],
    equip: [],
    weightMode: "bw",
    trackMode: "time",
    video: "https://www.youtube.com/watch?v=qcwAB98I2Gc",
  },
  "neck-isometrics": {
    name: "Neck Isometrics",
    cats: ["neck"],
    equip: [],
    weightMode: "bw",
    video: "https://www.youtube.com/results?search_query=neck+isometric+exercises+for+neck+pain",
  },

  // ----- first used on Calisthenics Pull -----
  "pullup-bw": {
    name: "BW Pull-Ups",
    cats: ["back"],
    equip: ["pullup-bar"],
    weightMode: "bw",
    video: "https://www.youtube.com/watch?v=Q5c9vxVF2HM",
  },
  "chinup-bw": {
    name: "Chin-Ups",
    cats: ["back", "arms"],
    equip: ["pullup-bar"],
    weightMode: "bw",
    video: "https://www.youtube.com/watch?v=qVztO-F-IwI",
  },

  // ----- first used on Calisthenics Legs -----
  "broad-jump": {
    name: "Broad Jumps",
    cats: ["fullbody", "quads"],
    equip: [],
    weightMode: "bw",
    video: "https://www.youtube.com/watch?v=7Du1KbwCdUk",
  },
  "bw-squat": {
    name: "Bodyweight Squats",
    cats: ["quads", "glutes"],
    equip: [],
    weightMode: "bw",
    video: "https://www.youtube.com/watch?v=GvrvBJYaOSM",
  },
  "single-leg-rdl": {
    name: "Single-Leg RDL",
    cats: ["glutes"],
    equip: [],
    weightMode: "bw",
    each: "leg",
    video: "https://www.youtube.com/watch?v=HsQDqJ66FKA",
  },
  "bw-lunge": {
    name: "Bodyweight Walking Lunges",
    cats: ["quads", "glutes"],
    equip: [],
    weightMode: "bw",
    each: "leg",
    video: "https://www.youtube.com/watch?v=_GqxkGp7NAA",
  },
  "step-up": {
    name: "Step-Ups",
    cats: ["quads", "glutes"],
    equip: ["bench"],
    weightMode: "bw",
    each: "leg",
    video: "https://www.youtube.com/watch?v=3M44CS_O00U",
  },
  "glute-bridge": {
    name: "Single-Leg Glute Bridge",
    cats: ["glutes"],
    equip: [],
    weightMode: "bw",
    each: "leg",
    video: "https://www.youtube.com/watch?v=vvOQMGh5Glw",
  },
  "bw-calf-raise": {
    name: "Single-Leg Calf Raise",
    cats: ["calves"],
    equip: [],
    weightMode: "bw",
    each: "leg",
    video: "https://www.youtube.com/watch?v=Zt6NdUHowkY",
  },
  "wall-sit": {
    name: "Wall Sit",
    cats: ["quads"],
    equip: [],
    weightMode: "bw",
    trackMode: "time",
    video: "https://www.youtube.com/watch?v=aKBxiKs9n8A",
  },

  // ----- first used on Calisthenics Full Body -----
  "burpee": {
    name: "Burpees",
    cats: ["fullbody"],
    equip: [],
    weightMode: "bw",
    video: "https://www.youtube.com/watch?v=NCqbpkoiyXE",
  },

  // ----- first used on Back & Core -----
  "dead-bug": {
    name: "Dead Bug",
    cats: ["core"],
    equip: [],
    weightMode: "bw",
    each: "side",
    video: "https://www.youtube.com/watch?v=qV0K0dwPYAU",
  },
  "bird-dog": {
    name: "Bird Dog",
    cats: ["core", "back"],
    equip: [],
    weightMode: "bw",
    each: "side",
    video: "https://www.youtube.com/watch?v=iqGdFdUZj-E",
  },
  "decline-plate-crunch": {
    name: "Decline Plate Crunch",
    cats: ["core"],
    equip: ["bench", "plate"],
    weightMode: "free",
    video: "https://www.youtube.com/watch?v=qZaMPggxdhg",
  },

  // ----- first used on Kettlebell Full Body (v0.37) -----
  // kb: true = a kettlebell move, so the Plates button stays off.
  "kb-goblet-squat": {
    name: "Goblet Squat",
    cats: ["quads", "glutes"],
    equip: ["kettlebell"],
    weightMode: "free",
    kb: true,
    video: "https://www.youtube.com/watch?v=deJb-jp8rDo",
  },
  "kb-press": {
    name: "Single-Arm KB Press",
    cats: ["shoulders"],
    equip: ["kettlebell"],
    weightMode: "free",
    each: "side",
    kb: true,
    video: "https://www.youtube.com/watch?v=X77O04oL1ek",
  },
  "kb-row": {
    name: "Single-Arm KB Row",
    cats: ["back"],
    equip: ["kettlebell", "bench"],
    weightMode: "free",
    each: "side",
    kb: true,
    video: "https://www.youtube.com/watch?v=Yx7231gDH9M",
  },
  "kb-floor-press": {
    name: "Single-Arm KB Floor Press",
    cats: ["chest"],
    equip: ["kettlebell"],
    weightMode: "free",
    each: "side",
    kb: true,
    video: "https://www.youtube.com/watch?v=qHCI9rK7HqM",
  },
  "kb-clean": {
    name: "Kettlebell Clean",
    cats: ["fullbody"],
    equip: ["kettlebell"],
    weightMode: "free",
    each: "side",
    kb: true,
    video: "https://www.youtube.com/watch?v=fOOnb4TzUfI",
  },
  "kb-reverse-lunge": {
    name: "Front-Rack Reverse Lunge",
    cats: ["quads", "glutes"],
    equip: ["kettlebell"],
    weightMode: "free",
    each: "leg",
    kb: true,
    video: "https://www.youtube.com/watch?v=AXxjaK_KtJY",
  },
  "kb-getup": {
    name: "Turkish Get-Up",
    cats: ["fullbody", "core"],
    equip: ["kettlebell"],
    weightMode: "free",
    each: "side",
    kb: true,
    video: "https://www.youtube.com/watch?v=ZutpEZ2B7Uc",
  },
  "kb-windmill": {
    name: "Kettlebell Windmill",
    cats: ["core", "shoulders"],
    equip: ["kettlebell"],
    weightMode: "free",
    each: "side",
    kb: true,
    video: "https://www.youtube.com/watch?v=q8K_Wg8OuV4",
  },
  // ----- Library round-out (v0.41): common gym moves that were missing -----
  "conventional-deadlift": {
    name: "Conventional Deadlift",
    cats: ["back", "glutes"],
    equip: ["barbell"],
    weightMode: "free",
    video: "https://www.youtube.com/watch?v=6TA4VaweLWk",
  },
  "db-row": {
    name: "Single-Arm Dumbbell Row",
    cats: ["back"],
    equip: ["dumbbell", "bench"],
    weightMode: "free",
    each: "side",
    small: "dumbbell",
    video: "https://www.youtube.com/watch?v=6KNmHxw-SpE",
  },
  "neutral-lat-pulldown": {
    name: "Neutral-Grip Lat Pulldown",
    cats: ["back"],
    equip: ["cable"],
    weightMode: "free",
    video: "https://www.youtube.com/watch?v=fR_Pw6PxLz4",
  },
  "tbar-row": {
    name: "T-Bar / Machine Row",
    cats: ["back"],
    equip: ["machine"],
    weightMode: "free",
    video: "https://www.youtube.com/watch?v=8ixhkUwBxbE",
  },
  "straight-arm-pulldown": {
    name: "Straight-Arm Pulldown",
    cats: ["back"],
    equip: ["cable"],
    weightMode: "free",
    small: "isolation",
    video: "https://www.youtube.com/watch?v=n3O1jkQyXC4",
  },
  "db-bench-press": {
    name: "Dumbbell Bench Press",
    cats: ["chest"],
    equip: ["dumbbell", "bench"],
    weightMode: "free",
    small: "dumbbell",
    pair: true,
    video: "https://www.youtube.com/watch?v=1Qi4IzoyRP4",
  },
  "machine-chest-press": {
    name: "Machine Chest Press",
    cats: ["chest"],
    equip: ["machine"],
    weightMode: "free",
    video: "https://www.youtube.com/results?search_query=machine+chest+press+form",
  },
  "pec-deck": {
    name: "Pec Deck",
    cats: ["chest"],
    equip: ["machine"],
    weightMode: "free",
    small: "isolation",
    video: "https://www.youtube.com/watch?v=-DZXcuPi4vk",
  },
  "db-shoulder-press": {
    name: "Seated Dumbbell Shoulder Press",
    cats: ["shoulders"],
    equip: ["dumbbell", "bench"],
    weightMode: "free",
    small: "dumbbell",
    pair: true,
    video: "https://www.youtube.com/watch?v=poD_-zaG9hk",
  },
  "machine-shoulder-press": {
    name: "Machine Shoulder Press",
    cats: ["shoulders"],
    equip: ["machine"],
    weightMode: "free",
    video: "https://www.youtube.com/watch?v=Anu8s_nkNpM",
  },
  "reverse-pec-deck": {
    name: "Reverse Pec Deck",
    cats: ["shoulders", "back"],
    equip: ["machine"],
    weightMode: "free",
    small: "isolation",
    video: "https://www.youtube.com/watch?v=Y7ZKBP5bMwg",
  },
  "db-curl": {
    name: "Dumbbell Curls",
    cats: ["arms"],
    equip: ["dumbbell"],
    weightMode: "free",
    small: "isolation",
    pair: true,
    video: "https://www.youtube.com/watch?v=cBSD6mQIPQk",
  },
  "cable-curl": {
    name: "Cable Curl",
    cats: ["arms"],
    equip: ["cable"],
    weightMode: "free",
    small: "isolation",
    video: "https://www.youtube.com/watch?v=gRjT1vvK6tc",
  },
  "front-squat": {
    name: "Front Squat",
    cats: ["quads"],
    equip: ["barbell", "rack"],
    weightMode: "free",
    video: "https://www.youtube.com/watch?v=0dpU0WNiPvo",
  },
  "hack-squat": {
    name: "Hack Squat",
    cats: ["quads"],
    equip: ["machine"],
    weightMode: "free",
    video: "https://www.youtube.com/watch?v=VY8ko6ecfso",
  },
  "db-reverse-lunge": {
    name: "Dumbbell Reverse Lunge",
    cats: ["quads", "glutes"],
    equip: ["dumbbell"],
    weightMode: "free",
    each: "leg",
    pair: true,
    video: "https://www.youtube.com/watch?v=AXxjaK_KtJY",
  },
  "cable-glute-kickback": {
    name: "Cable Glute Kickback",
    cats: ["glutes"],
    equip: ["cable"],
    weightMode: "free",
    each: "leg",
    small: "isolation",
    video: "https://www.youtube.com/watch?v=OV8FGnvsOOE",
  },
  "leg-press-calf-raise": {
    name: "Leg Press Calf Raise",
    cats: ["calves"],
    equip: ["machine"],
    weightMode: "free",
    video: "https://www.youtube.com/watch?v=BUSEATYDXXc",
  },
  "plank": {
    name: "Plank",
    cats: ["core"],
    equip: [],
    weightMode: "bw",
    trackMode: "time",
    video: "https://www.youtube.com/watch?v=QpOgJLqeo14",
  },
  "side-plank": {
    name: "Side Plank",
    cats: ["core"],
    equip: [],
    weightMode: "bw",
    each: "side",
    trackMode: "time",
    video: "https://www.youtube.com/watch?v=Zu4so2D2atM",
  },

};

const FORGE_DATA = {
  // programName, cycleDays, alternates and workouts are built from the program
  // in js/programs.js (v0.42), which loads next.

  // Cable attachment for each cable move, by exercise id (v0.30). Shown on the Tips sheet
  // under the figure. kind picks the icon and name in app.js (ATTACHMENTS); count 2 = one each side.
  attachments: {
    "tricep-pushdown":     { kind: "rope", why: "Split the ends past your thighs at the bottom for a full lockout. A short straight bar lets you go heavier if the rope stalls." },
    "cable-oh-tricep-ext": { kind: "rope", why: "The ends pass either side of your head and split at lockout. A bar would hit you on the way down." },
    "face-pulls":          { kind: "rope", why: "The only attachment that lets your hands split past your ears." },
    "wide-lat-pulldown":   { kind: "lat-bar", why: "The long bar with bent ends. Hands just outside the bends." },
    "seated-cable-row":    { kind: "neutral-bar", why: "The medium one, hands about shoulder width, palms facing each other. Lets the elbows drive back past the ribs. A V-handle works if it's taken." },
    "cable-flyes":         { kind: "d-handle", count: 2, why: "One on each side, pulleys at chest height." },
    "pallof-press":        { kind: "d-handle", why: "One handle, both hands wrapped around it, pulley at chest height." },
    "cable-curl-behind":   { kind: "d-handle", why: "One handle, pulley at the bottom. Train one arm, then the other." },
  },

  // Moves that are on no day's list but stay in Add exercise (and keep their
  // history and records readable). Numbers are what an added copy starts with.
  library: [
    ["supine-neck-flexion", { tier: 1, sets: 3, reps: "8-20", rpe: "7", rest: 45 }],
    ["prone-neck-extension", { tier: 1, sets: 3, reps: "8-20", rpe: "7", rest: 45 }],
    ["side-neck-raise", { tier: 1, sets: 2, reps: "8-15 ea", rpe: "7", rest: 45 }],
    ["neck-isometrics", { tier: 1, sets: 2, reps: "4 dir x 10s", rpe: "-", rest: 30 }],
    // v0.41 round-out
    ["conventional-deadlift", { tier: 1, sets: 3, reps: "5", rpe: "8", rest: 120 }],
    ["db-row", { tier: 1, sets: 3, reps: "8-12 ea", rpe: "8", rest: 60 }],
    ["neutral-lat-pulldown", { tier: 1, sets: 3, reps: "10-12", rpe: "8", rest: 60 }],
    ["tbar-row", { tier: 1, sets: 3, reps: "8-12", rpe: "8", rest: 75 }],
    ["straight-arm-pulldown", { tier: 1, sets: 3, reps: "12-15", rpe: "8-9", rest: 45 }],
    ["db-bench-press", { tier: 1, sets: 3, reps: "8-12", rpe: "8", rest: 75 }],
    ["machine-chest-press", { tier: 1, sets: 3, reps: "10-12", rpe: "8-9", rest: 60 }],
    ["pec-deck", { tier: 1, sets: 3, reps: "12-15", rpe: "9", rest: 45 }],
    ["db-shoulder-press", { tier: 1, sets: 3, reps: "8-12", rpe: "8", rest: 75 }],
    ["machine-shoulder-press", { tier: 1, sets: 3, reps: "10-12", rpe: "8-9", rest: 60 }],
    ["reverse-pec-deck", { tier: 1, sets: 3, reps: "12-15", rpe: "9", rest: 45 }],
    ["db-curl", { tier: 1, sets: 3, reps: "8-12", rpe: "8-9", rest: 45 }],
    ["cable-curl", { tier: 1, sets: 3, reps: "10-15", rpe: "9", rest: 45 }],
    ["front-squat", { tier: 1, sets: 3, reps: "5-8", rpe: "8", rest: 120 }],
    ["hack-squat", { tier: 1, sets: 3, reps: "8-12", rpe: "8-9", rest: 75 }],
    ["db-reverse-lunge", { tier: 2, sets: 3, reps: "8-10 ea", rpe: "8", rest: 60 }],
    ["cable-glute-kickback", { tier: 3, sets: 3, reps: "12-15 ea", rpe: "9", rest: 45 }],
    ["leg-press-calf-raise", { tier: 1, sets: 4, reps: "12-15", rpe: "9", rest: 45 }],
    ["plank", { tier: 3, sets: 3, reps: "30-60s", rpe: "8", rest: 45 }],
    ["side-plank", { tier: 3, sets: 2, reps: "20-40s ea", rpe: "8", rest: 30 }],
    // v0.57.3: off every day, still in Add exercise
    ["dead-bug", { tier: 1, sets: 3, reps: "10-12 ea", rpe: "7-8", rest: 45 }]
  ],

  cardio: [
    {
      id: "cardio-treadmill",
      name: "Treadmill",
      trackMode: "cardio",
      sets: 1, reps: "-", rpe: "-", rest: 0, restLabel: "-", weightMode: "free", tier: 1,
      dist: { label: "Distance", unit: "mi" },
      level: { label: "Incline", unit: "%" },
      tip: "Log what the console shows when you step off. Incline is the treadmill's resistance: note the one you held longest."
    },
    {
      id: "cardio-stair-stepper",
      name: "Stair Stepper",
      trackMode: "cardio",
      sets: 1, reps: "-", rpe: "-", rest: 0, restLabel: "-", weightMode: "free", tier: 1,
      dist: { label: "Floors", unit: "fl" },
      level: { label: "Level", unit: "level" },
      tip: "Stand tall and keep your weight off the rails: leaning on them takes the legs out of it."
    },
    {
      id: "cardio-bike",
      name: "Bike",
      trackMode: "cardio",
      sets: 1, reps: "-", rpe: "-", rest: 0, restLabel: "-", weightMode: "free", tier: 1,
      dist: { label: "Distance", unit: "mi" },
      level: { label: "Resistance", unit: "level" },
      tip: "Seat height: a slight bend in the knee at the bottom of the pedal stroke."
    },
    {
      id: "cardio-elliptical",
      name: "Elliptical",
      trackMode: "cardio",
      sets: 1, reps: "-", rpe: "-", rest: 0, restLabel: "-", weightMode: "free", tier: 1,
      dist: { label: "Distance", unit: "mi" },
      level: { label: "Resistance", unit: "level" },
      tip: "Push and pull the handles rather than just holding on, and keep your heels down."
    },
    {
      id: "cardio-rower",
      name: "Rowing Machine",
      trackMode: "cardio",
      sets: 1, reps: "-", rpe: "-", rest: 0, restLabel: "-", weightMode: "free", tier: 1,
      dist: { label: "Distance", unit: "m" },
      level: { label: "Damper", unit: "level" },
      tip: "Drive with the legs first, then lean back, then pull the handle to the lower ribs. Reverse it on the way in: arms, body, legs. Damper 3 to 5 is plenty for most people. Higher is not faster, it is just heavier."
    }
  ],

  // e1RM calculation using Epley formula
  // weight × (1 + reps / 30)
  calculateE1RM: function(weight, reps) {
    if (reps === 1) return weight;
    return Math.round(weight * (1 + reps / 30));
  }
};


// Each day's list becomes full exercise objects: the move's shared fields,
// then the day's own. One object per day, so a toggle saved for one move
// (BW / BW+ / BW-) is applied to every day by id in app.js.
const expandMoves = list => list.map(([id, day]) => {
  const move = MOVES[id];
  if (!move) throw new Error('FORGE data: no move called ' + id);
  return Object.assign({ id: id }, move, day, { restLabel: day.rest + ' sec' });
});
FORGE_DATA.library = expandMoves(FORGE_DATA.library || []);

if (typeof window !== 'undefined') window.FORGE_DATA = FORGE_DATA;
