// FORGE: exercise tips and the How to breathe page (v0.68)
// ============================================
//   MOVE_TIPS  one entry per move, by the ids of MOVES in js/data.js:
//              setup, move and mistakes are the three numbered lists on the
//              Tips sheet; notes are the boxes under them. A mistake shows its
//              name in bold, a colon, then the fix. A note shows its label in
//              bold, exactly as written here.
//   BREATHING  the page opened from the top of every warm-up and from Settings,
//              Help and privacy. No breathing cues in the tips themselves.
//              box: the section is a box, its title a bold sentence.
// One tip per move, whatever the program: a day can't carry its own.
// A new move gets its tip here in the same pull request (tests/v068.spec.js).
// Plain text only: app.js puts it on screen as it is, so no < or &.

const MOVE_TIPS = {
  "explosive-pushup": {
    setup: [
      "Use a floor with some give, like a mat.",
      "Put your hands a little wider than your shoulders and step your feet back until your body makes one straight line.",
      "Tighten your stomach, as if someone were about to poke it, and squeeze your glutes (your backside).",
    ],
    move: [
      "Bend your elbows and lower yourself with control until your chest is a few inches from the floor.",
      "Push the floor away as fast as you can, so your hands leave it for a moment.",
      "Land softly on your hands, with your elbows bent.",
      "Get your body straight again before the next rep.",
    ],
    mistakes: [
      { name: "Landing with straight arms", fix: "bend your elbows as your hands touch down. It spares your elbows and wrists." },
      { name: "Hips sag", fix: "squeeze your glutes. If they still sag, the set is over." },
      { name: "Going on when you're tired", fix: "stop when you can't push off fast. This one is about speed, not a high count." },
    ],
    notes: [
      { label: "First:", text: "get steady with regular Push-Ups before you try these." },
      { label: "Easier:", text: "put your hands on something sturdy that can't slide. Pick Incline when you log the set." },
      { label: "Harder:", text: "push off higher. Only put your feet up on a low step once every landing is soft, and pick Decline when you log the set." },
      { label: "Stop if", text: "your wrists, elbows or shoulders hurt when you land." },
    ],
  },
  "bb-flat-bench": {
    setup: [
      "Set the rack's safety bars just below the height of your lifted chest. Test it with the empty bar: when you flatten your back, they should hold the bar, not you.",
      "Lie with your eyes under the bar and both feet flat on the floor.",
      "Pull your shoulder blades together and lift your chest. Your backside stays on the bench.",
      "Hands a little wider than your shoulders, thumbs wrapped around the bar, wrists straight.",
    ],
    move: [
      "Straighten your arms to lift the bar out, then bring it over your shoulders.",
      "Lower it with control to your lower chest. Keep your elbows about halfway between your ribs and straight out to the sides.",
      "Touch your chest, then push up and slightly back until your arms are straight over your shoulders.",
      "After the last rep, keep your arms straight, move the bar back to the rack, then lower it in.",
    ],
    mistakes: [
      { name: "Elbows straight out to the sides", fix: "bring them in a little. It's easier on your shoulders." },
      { name: "Wrists bent back", fix: "hold the bar lower in your palm, right over your wrist." },
      { name: "Backside lifts off the bench", fix: "move your feet until you can push without it, or use less weight." },
    ],
    notes: [
      { label: "If you get stuck:", text: "lower the bar to your chest, flatten your back so the safety bars hold it, then slide out." },
      { label: "No safety bars?", text: "Don't bench alone. Ask someone to spot you, which means standing behind the bar ready to help, or use dumbbells." },
    ],
  },
  "bb-overhead-press": {
    setup: [
      "Set the bar in a rack at about upper-chest height.",
      "Face the bar and hold it just outside your shoulders, thumbs wrapped around the bar, wrists straight.",
      "Step in so the bar rests on the front of your shoulders. Your elbows sit just in front of the bar.",
      "Stand up with it, take one or two steps back, and put your feet about hip width.",
    ],
    move: [
      "Tighten your stomach, as if someone were about to poke it, and squeeze your glutes (your backside).",
      "Push the bar straight up. Move your head back a little so it clears your chin.",
      "Once it passes your forehead, bring your head back under it.",
      "Finish with straight arms, the bar right over your shoulders.",
      "Lower it with control to the front of your shoulders.",
      "After the last rep, walk forward until the bar touches the rack, then bend your knees to set it in the hooks.",
    ],
    mistakes: [
      { name: "Leaning far back", fix: "squeeze your glutes and use less weight." },
      { name: "Helping with your knees", fix: "keep your legs straight. If you can't, it's too heavy." },
      { name: "Bar goes out in front of you", fix: "keep it close to your face, straight up and down." },
    ],
    notes: [
      { label: "If you get stuck:", text: "bend your elbows and lower the bar back to the front of your shoulders." },
      { label: "Easier:", text: "the Seated Dumbbell Shoulder Press, with your back supported." },
    ],
  },
  "incline-bb-press": {
    setup: [
      "Set the bench to a low slope, about 30 degrees. Steeper than that turns it into a shoulder exercise. If the seat tilts, raise it a little so you don't slide.",
      "Set the rack's safety bars a little lower than the spot where the bar touches your chest. Test it with the empty bar: when you flatten your back, they should hold the bar and keep it off your neck.",
      "Sit back with both feet flat, pull your shoulder blades together and lift your chest.",
      "Hands a little wider than your shoulders, thumbs wrapped around the bar, wrists straight.",
    ],
    move: [
      "Straighten your arms to lift the bar out, and hold it over your upper chest.",
      "Lower it with control to your upper chest, just below your collarbone.",
      "Push up until your arms are straight.",
      "After the last rep, keep your arms straight, move the bar back to the rack, then lower it in.",
    ],
    mistakes: [
      { name: "Elbows straight out to the sides", fix: "bring them in a little. It's easier on your shoulders." },
      { name: "Backside lifts off the seat", fix: "use less weight." },
      { name: "Bouncing the bar off your chest", fix: "slow down and just touch." },
    ],
    notes: [
      { label: "If you get stuck:", text: "lower the bar to your chest, then flatten your back so the safety bars hold it, then slide out." },
      { label: "No safety bars?", text: "Don't press alone, and don't if they can't be set like that. Ask someone to stand behind the bar, or use the Dumbbell Incline Press." },
      { label: "How heavy:", text: "less than on the flat bench." },
    ],
  },
  "weighted-dips-a": {
    setup: [
      "Hold the two bars with your palms facing in, and step or push up until your arms are straight.",
      "Draw your shoulders down, away from your ears.",
      "Bend your knees or cross your ankles, and lean your chest forward a little.",
    ],
    move: [
      "Bend your elbows and lower yourself with control.",
      "Stop when your upper arms are about level with the floor, with your elbows bent to about 90 degrees.",
      "Push down on the bars until your arms are straight.",
    ],
    mistakes: [
      { name: "Going too deep", fix: "stop at level. Lower than that puts a lot of strain on the front of your shoulders." },
      { name: "Shoulders creep up to your ears", fix: "draw them down before each rep." },
      { name: "Swinging", fix: "pause at the top until you're still." },
    ],
    notes: [
      { label: "Easier:", text: "use the assisted dip machine. The more weight you set there, the more it helps you." },
      { label: "Harder:", text: "once every rep in your sets is clean and easy, hang a plate from a dip belt (a belt with a chain), or hold a dumbbell between your feet." },
      { label: "Logging it:", text: "0 means just your body. Enter added weight as a plus number and the machine's help as a minus number." },
      { label: "Stop if", text: "you feel pain in the front of your shoulder." },
    ],
  },
  "cg-bench-press": {
    setup: [
      "Set the rack's safety bars just below the height of your lifted chest. Test it with the empty bar: when you flatten your back, they should hold the bar, not you.",
      "Lie with your eyes under the bar and both feet flat on the floor.",
      "Pull your shoulder blades together and lift your chest.",
      "Put your hands about as wide as your shoulders, thumbs wrapped around the bar, wrists straight.",
    ],
    move: [
      "Straighten your arms to lift the bar out, and bring it over your shoulders.",
      "Lower it with control to the lower part of your chest. Your elbows stay close to your ribs.",
      "Touch your chest, then push up until your arms are straight.",
      "After the last rep, keep your arms straight, move the bar back to the rack, then lower it in.",
    ],
    mistakes: [
      { name: "Hands too close together", fix: "keep them about shoulder width. Narrower than that strains your wrists." },
      { name: "Elbows go out to the sides", fix: "bring them back toward your ribs." },
      { name: "Bouncing the bar off your chest", fix: "slow down and just touch." },
    ],
    notes: [
      { label: "If you get stuck:", text: "lower the bar to your chest, flatten your back so the safety bars hold it, then slide out." },
      { label: "No safety bars?", text: "Don't do these alone. Ask someone to stand behind the bar ready to help, or do Tricep Pushdowns." },
      { label: "How heavy:", text: "less than your normal bench press." },
    ],
  },
  "incline-db-curl": {
    setup: [
      "Set the bench to about 60 degrees, a little lower than upright.",
      "Sit with your head, back and shoulders against the pad and your feet flat.",
      "Let your arms hang straight down, a dumbbell in each hand, palms facing forward.",
    ],
    move: [
      "Curl both dumbbells up toward your shoulders. Your elbows stay where they are, pointing at the floor.",
      "Squeeze for a moment at the top.",
      "Lower them slowly until your arms are straight and you feel a stretch.",
    ],
    mistakes: [
      { name: "Elbows swing forward", fix: "keep your upper arms hanging straight down." },
      { name: "Shoulders come off the pad", fix: "keep them back, and use less weight if you can't." },
      { name: "Stopping halfway down", fix: "go all the way to straight. The stretch at the bottom is the point of this one." },
    ],
    notes: [
      { label: "How heavy:", text: "lighter than your standing curl." },
      { label: "Logging it:", text: "enter the weight of one dumbbell, not both added up." },
      { label: "Stop if", text: "the front of your shoulder hurts. Set the bench more upright." },
    ],
  },
  "db-lateral-raise": {
    setup: [
      "Stand tall with a dumbbell in each hand, palms facing your sides.",
      "Put your feet about hip width, with your knees soft.",
      "Draw your shoulders down, away from your ears, and bend your elbows a little.",
    ],
    move: [
      "Raise your arms out to the sides, a little in front of you. Lead with your elbows.",
      "Stop at shoulder height.",
      "Lower them slowly.",
    ],
    mistakes: [
      { name: "Swinging", fix: "use less weight. If your body has to help, it's too heavy." },
      { name: "Shoulders creep up to your ears", fix: "draw them down before each rep." },
      { name: "Thumbs tipped down", fix: "keep your palms facing the floor at the top, or tip your thumbs up a little. It's easier on your shoulders." },
    ],
    notes: [
      { label: "How heavy:", text: "light. This is a small muscle, and most people start too heavy." },
      { label: "Logging it:", text: "enter the weight of one dumbbell, not both added up." },
    ],
  },
  "back-extension": {
    setup: [
      "Set the pad so its top edge meets the crease of your hips. You should be able to bend forward freely.",
      "Hook your heels under the rollers and keep your legs straight.",
      "Cross your arms over your chest and look at the floor.",
    ],
    move: [
      "Bend forward at your hips, slowly, with your back flat.",
      "Go down until you feel a stretch in the back of your thighs.",
      "Squeeze your glutes (your backside) and come up until your body is one straight line. Stop there.",
    ],
    mistakes: [
      { name: "Coming up too far", fix: "stop at a straight line. Leaning back past it puts the strain on your lower back." },
      { name: "Swinging up", fix: "go slowly both ways." },
      { name: "Back rounds", fix: "don't go as deep, and tighten your stomach, as if someone were about to poke it." },
    ],
    notes: [
      { label: "Harder:", text: "once 3 sets of 15 are easy, hold a light plate against your chest." },
      { label: "Logging it:", text: "0 means just your body. Enter the plate's weight when you hold one." },
      { label: "Check first:", text: "skip this one if you have glaucoma or eye disease from diabetes, because your head goes below your heart. Ask your doctor first if you have high blood pressure." },
      { label: "Stop if", text: "you feel dizzy or your lower back hurts." },
    ],
  },
  "reverse-crunch": {
    setup: [
      "Lie on your back with your arms flat by your sides, palms down.",
      "Lift your feet and bend your knees to about 90 degrees, so your knees are over your hips.",
      "Rest your head on the floor and relax your neck.",
    ],
    move: [
      "Tighten your stomach and curl your hips up off the floor. Your knees come toward your chest.",
      "Pause for a moment.",
      "Lower your hips slowly until your lower back is on the floor again.",
    ],
    mistakes: [
      { name: "Swinging your legs", fix: "keep your knees bent the same amount and move slowly. Your stomach should lift your hips." },
      { name: "Pushing hard with your hands", fix: "use them only for balance." },
      { name: "Rolling up too far", fix: "stop when your hips and lower back are off the floor." },
    ],
    notes: [
      { label: "Easier:", text: "curl your hips up just an inch or two." },
      { label: "Stop if", text: "your back hurts." },
    ],
  },
  "supine-neck-flexion": {
    setup: [
      "Lie on your back on a flat bench, with your head just past the end and your shoulders on the pad.",
      "Keep your neck in line with your body.",
      "Tuck your chin a little.",
    ],
    move: [
      "Slowly curl your head up, bringing your chin toward your chest.",
      "Pause for a moment.",
      "Lower your head slowly, to the count of three, until it's level with your body again.",
    ],
    mistakes: [
      { name: "Dropping your head back", fix: "stop at level. Don't let it hang." },
      { name: "Moving fast", fix: "go slower than feels natural. Your neck needs smooth, even moves." },
      { name: "Shoulders lift", fix: "keep them on the bench, so only your head moves." },
    ],
    notes: [
      { label: "Harder:", text: "once 3 sets of 20 are easy, hold a 5 lb plate on your forehead with a folded towel under it. Go back to 8 to 10 reps and build up to 20 again. Your hands only steady the plate." },
      { label: "Logging it:", text: "0 means no plate. Enter the plate's weight when you use one." },
      { label: "Check first:", text: "if you've had a neck injury or neck trouble, ask your doctor before you do this one." },
      { label: "Stop if", text: "you feel sharp pain, dizziness, or tingling or numbness in your neck, arms or hands. Don't start again until you've talked to a doctor." },
    ],
  },
  "bb-bent-row": {
    setup: [
      "Lift the bar like a deadlift, or take it from a low rack. Your palms face your legs, with your hands a little wider than your shoulders.",
      "Stand with your feet about hip width and your knees slightly bent.",
      "Push your hips back and lean forward, about halfway between standing and flat. Keep your back flat.",
      "Let the bar hang from straight arms.",
    ],
    move: [
      "Tighten your stomach, as if someone were about to poke it.",
      "Pull the bar to your belly, just below your ribs. Drive your elbows back toward your hips.",
      "Squeeze your shoulder blades together for a moment.",
      "Lower the bar slowly until your arms are straight.",
    ],
    mistakes: [
      { name: "Back rounds", fix: "use less weight, and push your hips back farther before you pull." },
      { name: "Standing up as you pull", fix: "keep the same lean for the whole set." },
      { name: "Jerking the bar up", fix: "use less weight. You should be able to pause at the top." },
    ],
    notes: [
      { label: "When you're done:", text: "stand up first, then set the bar down like a deadlift." },
      { label: "Easier on your back:", text: "the Chest-Supported Row." },
      { label: "Stop if", text: "your lower back hurts, or you can't hold the lean any longer." },
    ],
  },
  "weighted-pullup": {
    setup: [
      "Hold the bar with your palms facing away and your hands a little wider than your shoulders. Use a box to reach it.",
      "Hang with your arms straight.",
      "Tighten your stomach, as if someone were about to poke it, and keep your legs still.",
    ],
    move: [
      "Draw your shoulders down, away from your ears.",
      "Pull your elbows down toward your ribs until your chin is over the bar.",
      "Lower yourself slowly until your arms are straight.",
    ],
    mistakes: [
      { name: "Swinging or kicking", fix: "stop, hang still, then start the next rep." },
      { name: "Doing half reps", fix: "go all the way down each time, even if you get fewer." },
      { name: "Shoulders creep up to your ears", fix: "draw them down before each pull." },
    ],
    notes: [
      { label: "Easier:", text: "use the assisted pull-up machine or a thick band. If you can't get 5 good ones, the Wide-Grip Lat Pulldown builds the same muscles." },
      { label: "Harder:", text: "once you can do all your sets cleanly, hang a plate from a dip belt (a belt with a chain)." },
      { label: "Logging it:", text: "0 means just your body. Enter added weight as a plus number and the machine's help as a minus number." },
    ],
  },
  "chest-supported-row": {
    setup: [
      "Set a bench to about 45 degrees.",
      "Lie on it with your chest on the pad and your head past the top. Your legs are straight and your toes are on the floor.",
      "Let your arms hang, a dumbbell in each hand, palms facing each other.",
    ],
    move: [
      "Pull the dumbbells up toward your hips, with your elbows close to your body.",
      "Squeeze your shoulder blades together for a moment.",
      "Lower them slowly until your arms are straight.",
    ],
    mistakes: [
      { name: "Chest comes off the pad", fix: "use less weight and stay down." },
      { name: "Shoulders creep up to your ears", fix: "pull toward your hips, not your chest." },
      { name: "Head tips up", fix: "look at the floor in front of the bench, so your neck stays in line with your back." },
    ],
    notes: [
      { label: "Logging it:", text: "enter the weight of one dumbbell, not both added up." },
    ],
  },
  "bb-shrugs": {
    setup: [
      "Set the bar in a rack just below your hips.",
      "Hold it just outside your thighs, palms facing your legs.",
      "Stand up with it, take a small step back and put your feet about shoulder width.",
      "Let your shoulders hang, with your arms straight.",
    ],
    move: [
      "Lift your shoulders straight up toward your ears.",
      "Hold for a moment at the top.",
      "Lower them slowly, all the way down.",
    ],
    mistakes: [
      { name: "Rolling your shoulders", fix: "go straight up and straight down. Rolling adds nothing." },
      { name: "Bending your elbows", fix: "keep your arms straight, like ropes." },
      { name: "Pushing your head forward", fix: "look straight ahead and keep your neck still." },
    ],
    notes: [
      { label: "How heavy:", text: "only as heavy as you can hold at the top for a moment." },
    ],
  },
  "bb-curls": {
    setup: [
      "Stand tall with your feet about shoulder width and your knees soft.",
      "Hold the bar with your palms facing forward, hands about shoulder width.",
      "Let the bar hang in front of your thighs, with your elbows by your sides.",
    ],
    move: [
      "Curl the bar up toward your shoulders. Only your forearms move, and your elbows stay by your sides.",
      "Stop around upper-chest height and squeeze for a moment.",
      "Lower it slowly until your arms are almost straight.",
    ],
    mistakes: [
      { name: "Swinging or leaning back", fix: "use less weight. If your body has to help, it's too heavy." },
      { name: "Elbows drift forward", fix: "bring them back to your sides before each rep." },
      { name: "Wrists bend back", fix: "keep them straight, in line with your forearms." },
    ],
    notes: [
      { label: "Easier on your wrists:", text: "use an EZ bar, the short bar with bends in it. Hold the angled parts, so your hands turn in a little. EZ bars vary in weight, so check yours before you log it." },
    ],
  },
  "preacher-curl": {
    setup: [
      "Set the seat so the top of the slanted pad fits right under your armpits.",
      "Lay the backs of your upper arms flat on the pad.",
      "Hold the EZ bar, the short bar with bends in it, by the angled parts. Your palms face up and your wrists are straight.",
    ],
    move: [
      "Curl the bar up until your forearms are almost straight up and down.",
      "Squeeze for a moment.",
      "Lower it slowly until your arms are almost straight. Keep control the whole way.",
    ],
    mistakes: [
      { name: "Dropping into the bottom", fix: "slow down. Your arms are under the most strain there." },
      { name: "Stopping halfway down", fix: "go to almost straight, even if you need less weight." },
      { name: "Elbows lift or slide", fix: "keep your upper arms on the pad." },
    ],
    notes: [
      { label: "If you get stuck:", text: "don't let the bar drop. Lower it slowly, keep a small bend in your arms, then lean forward and set it on its holder. Or ask someone to take it." },
      { label: "Logging it:", text: "count the bar too. EZ bars vary in weight, so check yours." },
    ],
  },
  "ez-skull-crusher": {
    setup: [
      "Sit on the end of a flat bench with the EZ bar, the short bar with bends in it, on your thighs. Hold the inner bends, palms facing away from you.",
      "Lie back and bring the bar with you. Put your feet flat.",
      "Hold the bar over your shoulders with your arms straight, then tilt your arms back a little, toward the top of your head.",
    ],
    move: [
      "Bend only your elbows and lower the bar slowly, just past the top of your head.",
      "Straighten your arms to push it back up. Your upper arms stay still.",
    ],
    mistakes: [
      { name: "Elbows drift apart", fix: "keep them pointing at the ceiling, about shoulder width." },
      { name: "Upper arms move", fix: "if they swing back and forth, use less weight." },
      { name: "Lowering too fast", fix: "take it slowly. The bar passes close to your head." },
    ],
    notes: [
      { label: "How heavy:", text: "start light, even with just the bar." },
      { label: "Working alone:", text: "stop while you could still do two more reps. It's hard to get out from under this bar. Ask someone to stand behind you when you try a new weight." },
      { label: "Logging it:", text: "add the bar to the plates. EZ bars vary in weight, so check yours." },
      { label: "Stop if", text: "your elbows hurt. Tricep Pushdowns are often easier on them." },
    ],
  },
  "rear-delt-flyes": {
    setup: [
      "Stand with a dumbbell in each hand, feet about hip width and knees soft.",
      "Push your hips back and lean forward until your chest almost faces the floor. Keep your back flat.",
      "Let your arms hang under your shoulders, palms facing each other, elbows slightly bent.",
      "Look at the floor, so your neck stays in line with your back.",
    ],
    move: [
      "Raise your arms out to the sides until they're about level with your back.",
      "Squeeze between your shoulder blades for a moment.",
      "Lower them slowly.",
    ],
    mistakes: [
      { name: "Standing up as you lift", fix: "hold the same lean the whole set, or use less weight." },
      { name: "Swinging", fix: "use lighter dumbbells. This is a small muscle." },
      { name: "Shoulders creep up to your ears", fix: "draw them down before each rep." },
    ],
    notes: [
      { label: "Easier on your back:", text: "the Reverse Pec Deck, with your chest on a pad." },
      { label: "Logging it:", text: "enter the weight of one dumbbell, not both added up." },
    ],
  },
  "hanging-leg-raise": {
    setup: [
      "Hold a bar with your palms facing away, hands a little wider than your shoulders. Use a box to reach it.",
      "Hang with your arms straight and draw your shoulders down, away from your ears.",
      "Bring your legs a little in front of you and tighten your stomach.",
    ],
    move: [
      "Lift your legs in front of you, as straight as you can, until they're about level with the floor.",
      "At the top, curl your hips up toward your ribs.",
      "Pause for a moment, then lower your legs slowly.",
    ],
    mistakes: [
      { name: "Swinging", fix: "hang still before each rep, and lower your legs more slowly." },
      { name: "Lower back arches", fix: "keep your legs a little in front of you, even at the bottom." },
      { name: "Only your legs move", fix: "curl your hips up at the top. That's the part that works your stomach." },
    ],
    notes: [
      { label: "Easier:", text: "bend your knees and bring them toward your chest. A machine with arm pads, often called a captain's chair, is easier on your grip." },
    ],
  },
  "prone-neck-extension": {
    setup: [
      "Lie face down on a flat bench, with your head just past the end and your chest on the pad.",
      "Put your hands or feet on the floor, so you're steady.",
      "Keep your neck in line with your body and tuck your chin a little.",
    ],
    move: [
      "Lower your head slowly until you feel a light stretch in the back of your neck.",
      "Slowly raise it until it's level with your body, or just a little higher.",
      "Pause for a moment, then go down again to the count of three.",
    ],
    mistakes: [
      { name: "Throwing your head back", fix: "stop just above level. Farther back squeezes your neck." },
      { name: "Moving fast", fix: "go slower than feels natural. Your neck needs smooth, even moves." },
      { name: "Chest lifts", fix: "keep it on the bench, so only your head moves." },
    ],
    notes: [
      { label: "Harder:", text: "once 3 sets of 20 are easy, hold a 5 lb plate on the back of your head with a folded towel under it. Go back to 8 to 10 reps and build up to 20 again." },
      { label: "Logging it:", text: "0 means no plate. Enter the plate's weight when you use one." },
      { label: "Check first:", text: "if you've had a neck injury or neck trouble, ask your doctor before you do this one." },
      { label: "Stop if", text: "you feel sharp pain, dizziness, or tingling or numbness in your neck, arms or hands. Don't start again until you've talked to a doctor." },
    ],
  },
  "dead-hang": {
    setup: [
      "Stand on a box or bench so you can reach the bar without jumping.",
      "Hold the bar with your palms facing away, hands about shoulder width, thumbs wrapped around it.",
      "Step off gently and let your body hang.",
    ],
    move: [
      "Keep your arms straight.",
      "Draw your shoulders down a little, away from your ears, so they don't go slack.",
      "Keep your legs still and hold.",
      "Stop before your grip gives out, and step back onto the box.",
    ],
    mistakes: [
      { name: "Shoulders up by your ears", fix: "pull them down a little and keep them there." },
      { name: "Swinging", fix: "tighten your stomach, as if someone were about to poke it, and cross your ankles." },
      { name: "Dropping off the bar", fix: "step down onto the box." },
    ],
    notes: [
      { label: "Easier:", text: "keep your toes on the box to take some of your weight. If you're new, 10 seconds is a good start." },
      { label: "Harder:", text: "once you pass 60 seconds, add shoulder pulls. Keep your arms straight and pull your shoulders down, then let them rise, 8 to 10 times." },
      { label: "Check first:", text: "if your shoulder slips out of place easily, skip this one." },
      { label: "Stop if", text: "your shoulders hurt." },
    ],
  },
  "kb-swings": {
    setup: [
      "Clear the space in front of you and behind you.",
      "Put the bell on the floor one to two foot lengths in front of you, close enough to reach with a flat back. Your feet are a little wider than your shoulders.",
      "Push your hips back, keep your back flat, and take the handle with both hands.",
      "Tighten your stomach, as if someone were about to poke it.",
    ],
    move: [
      "Pull the bell back between your legs, high up near your thighs.",
      "Push your hips forward fast and stand up tall. The bell floats up in front of you, to chest height at most.",
      "Let it fall. Push your hips back just before it reaches your legs, and go straight into the next rep.",
      "To finish, let it swing back once more, then set it down in front of you.",
    ],
    mistakes: [
      { name: "Squatting", fix: "move your hips back, not down. Your knees bend only a little." },
      { name: "Lifting with your arms", fix: "they're just ropes. Your hips do the work." },
      { name: "Leaning back at the top", fix: "stand tall and squeeze your glutes (your backside)." },
      { name: "Back rounds", fix: "use a lighter bell, and push your hips back farther." },
    ],
    notes: [
      { label: "First:", text: "get steady with the Romanian Deadlift. It's the same hip move, slowly." },
      { label: "Stop if", text: "your grip starts to slip or your lower back hurts." },
    ],
  },
  "bb-back-squat": {
    setup: [
      "Set the bar at mid-chest height in the rack. Set the safety bars, the two side bars that catch the bar, just below your lowest point.",
      "Face the bar, duck under and rest the bar on the muscle of your upper back, not on your neck. Hands a little wider than your shoulders.",
      "Stand up to lift it off, then take one or two small steps back.",
      "Feet about shoulder width, toes turned out a little, whole foot flat.",
    ],
    move: [
      "Tighten your stomach, as if someone were about to poke it.",
      "Bend your hips and knees together and sit down with control.",
      "Go down until your thighs are about level with the floor. Stop higher if your back rounds or your heels lift.",
      "Push the floor away and stand up, hips and chest rising together.",
      "After the last rep, walk forward until the bar touches the rack, then bend your knees to set it in the hooks.",
    ],
    mistakes: [
      { name: "Knees cave in", fix: "push them out, in line with your toes." },
      { name: "Heels lift", fix: "don't go as deep, and keep your weight over the middle of your foot." },
      { name: "Hips shoot up first", fix: "use less weight, and push your upper back into the bar as you rise." },
    ],
    notes: [
      { label: "If you get stuck:", text: "squat straight back down until the safety bars hold the weight, then duck out. Never tip the bar forward over your head. Practice this once with the empty bar." },
      { label: "Easier:", text: "the Goblet Squat, with one weight held at your chest." },
    ],
  },
  "romanian-deadlift": {
    setup: [
      "Lift the bar like a deadlift, or take it from a low rack.",
      "Stand tall with the bar against your thighs, palms facing your legs, hands just outside your legs.",
      "Put your feet about hip width and bend your knees a little. They keep that same bend the whole time.",
    ],
    move: [
      "Tighten your stomach, as if someone were about to poke it.",
      "Push your hips straight back, as if you were closing a car door with your backside. The bar slides down along your legs.",
      "Stop when you feel a strong stretch in the back of your thighs. That's usually just below your knees.",
      "Push your hips forward to stand up, and squeeze your glutes (your backside).",
    ],
    mistakes: [
      { name: "Back rounds", fix: "don't go as low, and use less weight." },
      { name: "Knees bend more on the way down", fix: "that makes it a squat. Move your hips back, not down." },
      { name: "Bar drifts away from you", fix: "keep it touching your legs." },
    ],
    notes: [
      { label: "If you get stuck:", text: "bend your knees and lower the bar to the floor, close to your legs. Don't fight to stand up with a round back." },
      { label: "Stop if", text: "your lower back hurts." },
    ],
  },
  "leg-press": {
    setup: [
      "Set the safety stops, if the machine has them, so the platform can't come all the way down on you.",
      "Sit with your back, hips and head against the pad.",
      "Put your feet flat in the middle of the platform, about shoulder width.",
      "Straighten your legs almost all the way, then release the safety handles.",
    ],
    move: [
      "Bend your knees and lower the platform slowly, until your knees are bent to about 90 degrees. Stop sooner if your hips curl up off the pad.",
      "Push through your whole foot until your legs are almost straight.",
      "After the last rep, lock the safety handles before you let go.",
    ],
    mistakes: [
      { name: "Locking your knees at the top", fix: "stop with a small bend." },
      { name: "Hips curl off the pad", fix: "don't go as deep. It strains your lower back." },
      { name: "Knees cave in", fix: "push them out, in line with your toes." },
    ],
    notes: [
      { label: "If you get stuck:", text: "lower the platform onto the safety stops, or turn the safety handles in if you can reach them." },
      { label: "Change the feel:", text: "feet higher on the platform work your backside and the back of your thighs more. Feet lower work the front of your thighs more." },
    ],
  },
  "seated-leg-curl": {
    setup: [
      "Set the back pad so your knees line up with the machine's hinge, the point where the moving arm turns.",
      "Set the lower pad just above your heels, behind your ankles.",
      "Bring the thigh pad down snugly, just above your knees.",
      "Sit with your back against the pad and hold the side handles.",
    ],
    move: [
      "Pull your heels down and back under the seat, as far as you can.",
      "Squeeze for a moment.",
      "Let your legs come up slowly until they're almost straight.",
    ],
    mistakes: [
      { name: "Hips slide forward or lift", fix: "sit back, hold the handles and use less weight." },
      { name: "Letting the weight snap back", fix: "count to three on the way up." },
      { name: "Doing half reps", fix: "use less weight and go all the way." },
    ],
    notes: [
      { label: "Stop if", text: "your knees hurt." },
    ],
  },
  "hip-adduction": {
    setup: [
      "Use the squeeze-in machine, the one with the pads on the inside of your knees.",
      "Sit with your back against the pad and your feet on the rests.",
      "Set the pads as wide as you can and still feel only a light stretch.",
      "Hold the side handles.",
    ],
    move: [
      "Squeeze your knees together slowly.",
      "Hold for a moment when the pads meet.",
      "Let them open slowly until you feel the light stretch again.",
    ],
    mistakes: [
      { name: "Pads bang together", fix: "slow down and squeeze." },
      { name: "Letting the pads fly open", fix: "control the way out. That's where the inside of your thigh gets strained." },
      { name: "Starting too wide", fix: "bring the pads in a notch or two." },
    ],
    notes: [
      { label: "How heavy:", text: "start light. These muscles strain easily when they aren't used to the work." },
      { label: "Stop if", text: "you feel a sharp pain in your groin." },
    ],
  },
  "standing-calf-raise": {
    setup: [
      "Set the shoulder pads so you have to bend your knees a little to get under them.",
      "Stand with the balls of your feet on the block, heels hanging off, feet about hip width.",
      "Stand up straight to lift the weight. Keep a tiny bend in your knees.",
    ],
    move: [
      "Lower your heels slowly until you feel a stretch in your calves.",
      "Push up onto the balls of your feet, as high as you can.",
      "Hold for a moment at the top.",
    ],
    mistakes: [
      { name: "Bouncing at the bottom", fix: "stop there for a moment, then push up." },
      { name: "Doing half reps", fix: "use less weight and go all the way up and down." },
      { name: "Bending your knees to help", fix: "keep your legs still." },
    ],
    notes: [
      { label: "Stop if", text: "you feel pain in your heel or the cord above it." },
    ],
  },
  "farmer-carry": {
    setup: [
      "Pick a clear, straight path.",
      "Put one dumbbell or kettlebell beside each foot.",
      "Bend your hips and knees, keep your back flat and grip the middle of each handle.",
      "Push through your feet to stand up.",
    ],
    move: [
      "Stand tall, chest up, shoulders down and away from your ears.",
      "Walk with short, steady steps and look ahead.",
      "Keep the weights still at your sides. Slow down to turn.",
      "Stop before your grip gives out. Bend your hips and knees to set the weights down. Don't drop them.",
    ],
    mistakes: [
      { name: "Leaning or hunching", fix: "use less weight and stand tall again." },
      { name: "Shoulders creep up to your ears", fix: "draw them down before you walk on." },
      { name: "Weights swing", fix: "take shorter, slower steps." },
    ],
    notes: [
      { label: "How heavy:", text: "if you're new, start with a quarter of your body weight or less in each hand." },
      { label: "Logging it:", text: "enter the weight in one hand, not both added up." },
    ],
  },
  "pallof-press": {
    setup: [
      "Set the pulley (the wheel the cable runs through) at chest height, with a single handle.",
      "Stand side-on to the machine and hold the handle with both hands against the middle of your chest.",
      "Take a step or two away, until the cable is tight.",
      "Put your feet about shoulder width and bend your knees a little.",
    ],
    move: [
      "Tighten your stomach, as if someone were about to poke it, and squeeze your glutes (your backside).",
      "Push your hands straight out in front of your chest until your arms are straight.",
      "Hold for a moment. The cable tries to turn you toward the machine. Don't let it.",
      "Bring your hands back to your chest slowly.",
      "Do all your reps on one side, then turn around.",
    ],
    mistakes: [
      { name: "Your body turns toward the machine", fix: "use less weight." },
      { name: "Hands drift toward the machine", fix: "keep them in line with the middle of your chest." },
      { name: "Shoulders creep up to your ears", fix: "draw them down." },
    ],
    notes: [
      { label: "Easier:", text: "kneel on one knee, and lower the pulley so it's still level with your chest." },
      { label: "Harder:", text: "hold your arms out for 3 to 5 seconds on each rep." },
      { label: "Logging it:", text: "one set is both sides. Enter the reps for one." },
    ],
  },
  "tibialis-raise": {
    setup: [
      "Lean your back against a wall.",
      "Put your feet about a foot away from it, hip width apart.",
      "Keep your legs straight.",
    ],
    move: [
      "Pull your toes up toward your shins, as high as they go. Your heels stay on the floor.",
      "Hold for a moment at the top.",
      "Lower your toes slowly until they just touch the floor.",
    ],
    mistakes: [
      { name: "Hips push off the wall", fix: "stay leaning against it." },
      { name: "Bending your knees", fix: "keep your legs straight." },
      { name: "Letting your toes slap down", fix: "count to two on the way down." },
    ],
    notes: [
      { label: "Easier:", text: "stand closer to the wall, or lift one foot at a time." },
      { label: "Harder:", text: "walk your feet farther out." },
    ],
  },
  "side-neck-raise": {
    setup: [
      "Lie on your side on a flat bench, with your head past the end and your lower shoulder on the pad.",
      "Put your lower hand on the floor or under the bench to keep steady.",
      "Keep your neck in line with your body and look straight ahead.",
    ],
    move: [
      "Lower your head slowly toward the floor until you feel a light stretch.",
      "Raise it slowly, bringing your ear toward your top shoulder.",
      "Pause for a moment, then go down again to the count of three.",
      "Do all your reps on one side, then turn over.",
    ],
    mistakes: [
      { name: "Shoulder comes up to meet your ear", fix: "keep it still, so only your head moves." },
      { name: "Head turns or tips forward", fix: "keep looking straight ahead." },
      { name: "Moving fast", fix: "go slower than feels natural. Your neck needs smooth, even moves." },
    ],
    notes: [
      { label: "Harder:", text: "once 20 clean reps are easy, hold a 5 lb plate against the side of your head with a folded towel under it. Go back to 8 reps and build up again." },
      { label: "Logging it:", text: "0 means no plate. One set is both sides, so enter the reps for one." },
      { label: "Check first:", text: "if you've had a neck injury or neck trouble, ask your doctor before you do this one." },
      { label: "Stop if", text: "you feel sharp pain, dizziness, or tingling or numbness in your neck, arms or hands. Don't start again until you've talked to a doctor." },
    ],
  },
  "pike-pushup": {
    setup: [
      "Start like a push-up, with your hands about shoulder width.",
      "Walk your feet in and lift your hips high, so your body looks like an upside-down V.",
      "Let your head hang between your arms and look back at your feet.",
    ],
    move: [
      "Bend your elbows and lower the top of your head toward the floor, a little in front of your hands.",
      "Stop just above the floor.",
      "Push the floor away until your arms are straight and your head is between them again.",
    ],
    mistakes: [
      { name: "Elbows go out to the sides", fix: "point them back toward your feet." },
      { name: "Hips drop", fix: "keep them high, or it turns into a regular push-up." },
      { name: "Head hits the floor", fix: "go slower and stop higher." },
    ],
    notes: [
      { label: "Easier:", text: "put your hands on something sturdy. Pick Incline when you log the set." },
      { label: "Harder:", text: "once these are easy, put your feet on a low step. It puts much more weight over your head, so go slowly. Pick Decline when you log the set." },
      { label: "Check first:", text: "skip this one if you have glaucoma or eye disease from diabetes, because your head is below your heart. Ask your doctor first if you have high or low blood pressure." },
      { label: "Stop if", text: "you feel dizzy or your neck hurts. Kneel down and rest." },
    ],
  },
  "db-incline-press": {
    setup: [
      "Set the bench to a low slope, about 30 degrees.",
      "Sit down with a dumbbell standing on each thigh. Lean back and use your knees to help bring them up to your shoulders.",
      "Put both feet flat, pull your shoulder blades together and lift your chest.",
      "Hold the dumbbells over your upper chest with your arms straight and your palms facing your feet.",
    ],
    move: [
      "Lower them slowly to the sides of your upper chest. Keep your forearms straight up and down.",
      "Stop when your elbows are a little below the bench, or sooner if your shoulders feel tight.",
      "Push up until your arms are straight, without banging the dumbbells together.",
    ],
    mistakes: [
      { name: "Elbows straight out to the sides", fix: "bring them in, about halfway toward your ribs." },
      { name: "Wrists bend back", fix: "keep each wrist straight, right over your elbow." },
      { name: "Lower back arches off the pad", fix: "put your feet flat and use less weight." },
    ],
    notes: [
      { label: "If you get stuck:", text: "let the dumbbells go down to the floor on each side, and let go once they're clear of your body. Check first that nobody is beside you." },
      { label: "When you're done:", text: "bring the dumbbells to your chest, lift your knees to meet them, and rock up to sitting." },
      { label: "Logging it:", text: "enter the weight of one dumbbell, not both added up." },
    ],
  },
  "cable-lateral-raise": {
    setup: [
      "Set the pulley (the wheel the cable runs through) at the bottom, with a single handle.",
      "Stand side-on to the machine. Hold the handle in the hand that's farther away, so the cable crosses in front of your legs.",
      "Put your other hand on your hip or on the machine. Stand tall and bend your elbow a little.",
    ],
    move: [
      "Raise your arm out to the side, a little in front of you.",
      "Stop at shoulder height.",
      "Lower it slowly and stop before the weights touch down.",
      "Do all your reps on one arm, then turn around and switch.",
    ],
    mistakes: [
      { name: "Leaning away from the machine", fix: "stand tall and use less weight." },
      { name: "Shoulder creeps up to your ear", fix: "draw it down before each rep." },
      { name: "Bending your elbow more to get it up", fix: "keep the same small bend the whole time." },
    ],
    notes: [
      { label: "How heavy:", text: "start lighter than your dumbbell raises. The cable pulls on you the whole way." },
      { label: "Logging it:", text: "one set is both arms. Enter the reps for one." },
    ],
  },
  "cable-flyes": {
    setup: [
      "Set both pulleys (the wheels the cables run through) at chest height, with one handle on each.",
      "Take a handle in each hand and step forward until the cables pull on your arms.",
      "Put one foot in front of the other, lean forward a little and keep your chest up.",
      "Open your arms wide at chest height, elbows slightly bent, palms facing forward.",
    ],
    move: [
      "Bring your hands together in front of your chest in a wide curve, as if you were hugging a big tree.",
      "Squeeze your chest for a moment.",
      "Let your arms open slowly until your hands are out to your sides, not behind you.",
    ],
    mistakes: [
      { name: "Bending and straightening your elbows", fix: "keep the same small bend the whole time. Otherwise it turns into a press." },
      { name: "Hands go behind you", fix: "stop when they're in line with your chest. Farther back strains your shoulders." },
      { name: "Rocking your body", fix: "use less weight and stand still." },
    ],
    notes: [
    ],
  },
  "tricep-pushdown": {
    setup: [
      "Set the pulley (the wheel the cable runs through) at the top, with the rope.",
      "Hold one end in each hand, palms facing each other.",
      "Stand close to the machine, feet about hip width, and lean forward just a little.",
      "Bring your elbows to your sides, with your forearms a little above level.",
    ],
    move: [
      "Push the rope down until your arms are straight. Only your forearms move.",
      "Spread the ends apart at the bottom and squeeze the back of your arms.",
      "Let the rope come up slowly until your forearms are a little above level.",
    ],
    mistakes: [
      { name: "Elbows move forward or out", fix: "keep them against your sides." },
      { name: "Leaning your weight on the rope", fix: "stand taller and use less weight." },
      { name: "Wrists bend", fix: "keep them straight, in line with your forearms." },
    ],
    notes: [
    ],
  },
  "cable-oh-tricep-ext": {
    setup: [
      "Set the pulley (the wheel the cable runs through) low or at about waist height, with the rope.",
      "Hold one end in each hand and turn your back to the machine.",
      "Bring your hands behind your head, with your elbows beside your ears, pointing forward and up.",
      "Put one foot in front of the other and lean forward a little.",
    ],
    move: [
      "Straighten your arms until your hands are up in front of your head. Only your forearms move.",
      "Spread the ends apart and squeeze the back of your arms.",
      "Bend your elbows slowly until your hands are behind your head again.",
    ],
    mistakes: [
      { name: "Elbows spread wide", fix: "keep them pointing forward." },
      { name: "Lower back arches", fix: "tighten your stomach, as if someone were about to poke it, and use less weight." },
      { name: "Upper arms move", fix: "keep them beside your ears." },
    ],
    notes: [
      { label: "Stop if", text: "your elbows or shoulders hurt. Do Tricep Pushdowns instead." },
    ],
  },
  "cable-curl-behind": {
    setup: [
      "Set the pulley (the wheel the cable runs through) at the bottom, with a single handle.",
      "Hold the handle and turn your back to the machine.",
      "Take a step or two forward, until your arm is pulled a little behind your body. Your palm faces forward.",
      "Put one foot in front of the other and stand tall.",
    ],
    move: [
      "Curl the handle up toward your shoulder. Your elbow stays behind your body.",
      "Squeeze for a moment.",
      "Lower it slowly until your arm is straight.",
      "Do all your reps on one arm, then switch.",
    ],
    mistakes: [
      { name: "Elbow moves forward", fix: "keep your upper arm still, and use less weight." },
      { name: "Standing too far away", fix: "step back toward the machine if your shoulder feels pulled." },
      { name: "Leaning or twisting", fix: "stand tall and face straight ahead." },
    ],
    notes: [
      { label: "Logging it:", text: "one set is both arms. Enter the reps for one." },
    ],
  },
  "ez-reverse-curl": {
    setup: [
      "Hold the EZ bar, the short bar with bends in it, by the outer bends. Your palms face down and your thumbs wrap around it.",
      "Stand tall with your feet about hip width.",
      "Let the bar hang in front of your thighs, with your elbows by your sides.",
    ],
    move: [
      "Curl the bar up to about shoulder height. Your elbows stay by your sides.",
      "Pause for a moment.",
      "Lower it slowly until your arms are straight.",
    ],
    mistakes: [
      { name: "Wrists drop or bend back", fix: "keep them straight, in line with your forearms. If you can't, it's too heavy." },
      { name: "Swinging or leaning back", fix: "use less weight and stand still." },
      { name: "Elbows go out", fix: "keep them close to your ribs." },
    ],
    notes: [
      { label: "How heavy:", text: "start with about half of what you curl with your palms up. Your forearms give out first." },
      { label: "Logging it:", text: "count the bar too. EZ bars vary in weight, so check yours." },
    ],
  },
  "crunch-machine": {
    setup: [
      "Set the seat so the machine's hinge, the point where the moving arm turns, is level with the middle of your body, not your chest.",
      "Sit with your backside against the pad and your feet on the rest.",
      "Hold the handles beside your head, with your elbows on the pads if there are any.",
    ],
    move: [
      "Tighten your stomach and curl your ribs down toward your hips.",
      "Squeeze for two seconds.",
      "Come back up slowly. Stop before the weights touch down.",
    ],
    mistakes: [
      { name: "Pulling with your arms", fix: "just rest your hands on the handles and let your stomach do the work." },
      { name: "Folding at the hips", fix: "round your upper back forward instead. It's a short move." },
      { name: "Using too much weight", fix: "if you have to jerk it, go lighter." },
    ],
    notes: [
    ],
  },
  "inverted-row": {
    setup: [
      "Set a bar in a rack at about hip height. Pull on it hard in every direction first. It mustn't lift or roll out of its hooks.",
      "Lie under it with your chest below the bar.",
      "Hold it with your palms facing your feet, hands a little wider than your shoulders.",
      "Rest on your heels and make one straight line from your head to your heels.",
    ],
    move: [
      "Squeeze your glutes (your backside) and pull your chest up to the bar.",
      "Squeeze your shoulder blades together for a moment.",
      "Lower yourself slowly until your arms are straight.",
    ],
    mistakes: [
      { name: "Hips sag", fix: "squeeze your glutes. If they still sag, raise the bar." },
      { name: "Pulling with your chin", fix: "bring your chest to the bar and keep your neck still." },
      { name: "Doing half reps", fix: "raise the bar until you can touch it." },
    ],
    notes: [
      { label: "If the bar moves:", text: "use a Smith machine, a rack where the bar runs on rails, and lock it in place." },
      { label: "Easier:", text: "set the bar higher, so you stand more upright. Bending your knees helps too." },
      { label: "Harder:", text: "set the bar lower, or put your heels up on a bench." },
    ],
  },
  "seated-cable-row": {
    setup: [
      "Sit down and put your feet on the plates.",
      "Bend your knees and lean forward with a flat back to take the handle.",
      "Push back until your knees are only slightly bent, then sit up tall. Your arms are straight and your shoulders are down.",
    ],
    move: [
      "Pull the handle to your belly, just below your ribs. Your elbows go straight back, close to your body.",
      "Squeeze your shoulder blades together for a moment.",
      "Let the handle go forward slowly until your arms are straight.",
    ],
    mistakes: [
      { name: "Rocking back and forth", fix: "sit still and use less weight." },
      { name: "Rounding forward to reach", fix: "let your arms go straight, but keep your chest up." },
      { name: "Shoulders creep up to your ears", fix: "draw them down before each pull." },
    ],
    notes: [
      { label: "When you're done:", text: "bend your knees and lean forward with a flat back again to put the handle back." },
    ],
  },
  "wide-lat-pulldown": {
    setup: [
      "Set the pad so it will hold your thighs snugly.",
      "Stand up to take the bar, with your palms facing away and your hands wider than your shoulders. If the bar bends down at the ends, hold it near the bends.",
      "Sit down with your thighs under the pad and your feet flat. Sit tall, chest up, arms long.",
    ],
    move: [
      "Draw your shoulders down, away from your ears.",
      "Pull your elbows down toward your hips until the bar is near your collarbone. If you can only reach chin height, that's fine.",
      "Pause for a moment and squeeze your back.",
      "Let the bar rise slowly until your arms are long again. Don't let the weights crash.",
    ],
    mistakes: [
      { name: "Leaning far back or swinging", fix: "use less weight. A slight lean is all you need." },
      { name: "Pulling behind your neck", fix: "always pull to the front. Behind the neck strains your neck and shoulders." },
      { name: "Shoulders creep up to your ears", fix: "draw them down again before each pull." },
    ],
    notes: [
    ],
  },
  "face-pulls": {
    setup: [
      "Set the pulley (the wheel the cable runs through) at about face height, with the rope.",
      "Hold one end in each hand, thumbs toward you.",
      "Step back until your arms are straight and the cable is tight. Put one foot in front of the other.",
    ],
    move: [
      "Pull the rope toward your face with your elbows high and out to the sides.",
      "Spread the ends apart, so your hands finish beside your ears.",
      "Pause for a moment, then let your arms go straight again slowly.",
    ],
    mistakes: [
      { name: "Leaning back to pull", fix: "use less weight and stand still." },
      { name: "Elbows drop", fix: "keep them about as high as your shoulders." },
      { name: "Shoulders creep up to your ears", fix: "draw them down before each rep." },
    ],
    notes: [
      { label: "How heavy:", text: "light. You should be able to pause with your hands beside your ears." },
    ],
  },
  "db-shrugs": {
    setup: [
      "Stand tall with a dumbbell in each hand, arms straight by your sides, palms facing in.",
      "Put your feet about hip width.",
      "Let your shoulders hang all the way down.",
    ],
    move: [
      "Lift your shoulders straight up toward your ears.",
      "Hold for a moment at the top.",
      "Lower them slowly, all the way down.",
    ],
    mistakes: [
      { name: "Rolling your shoulders", fix: "go straight up and straight down. Rolling adds nothing." },
      { name: "Bending your elbows", fix: "keep your arms straight, like ropes." },
      { name: "Rising onto your toes", fix: "keep your feet flat and use less weight." },
    ],
    notes: [
      { label: "Logging it:", text: "enter the weight of one dumbbell, not both added up." },
    ],
  },
  "db-hammer-curls": {
    setup: [
      "Stand tall with a dumbbell in each hand, palms facing your sides.",
      "Put your feet about hip width, with your knees soft.",
      "Keep your elbows by your sides.",
    ],
    move: [
      "Curl the dumbbells up toward your shoulders. Your palms keep facing each other.",
      "Squeeze for a moment.",
      "Lower them slowly until your arms are straight.",
    ],
    mistakes: [
      { name: "Swinging or leaning back", fix: "use less weight." },
      { name: "Elbows drift forward", fix: "bring them back to your sides before each rep." },
      { name: "Turning your hands", fix: "keep your thumbs on top, like holding a hammer." },
    ],
    notes: [
      { label: "Logging it:", text: "enter the weight of one dumbbell, not both added up. If you go one arm at a time, one rep is both arms." },
    ],
  },
  "wrist-curl": {
    setup: [
      "Sit on a bench with your feet flat and your knees bent.",
      "Pick a short, light bar. A full-size one weighs 45 lb, which is too much for most people to start.",
      "Hold it with your palms up, hands a little closer than your shoulders.",
      "Lay your forearms on your thighs, with your wrists just past your knees.",
    ],
    move: [
      "Let the bar roll down toward your fingertips.",
      "Close your hands, then curl your wrists up as far as they go.",
      "Squeeze your forearms for a moment.",
      "Lower the bar slowly.",
    ],
    mistakes: [
      { name: "Forearms lift off your legs", fix: "keep them flat, so only your wrists move." },
      { name: "Going too fast", fix: "slow down, above all on the way down." },
      { name: "Too much weight", fix: "if you can't close your hands all the way, go lighter." },
    ],
    notes: [
      { label: "Stop if", text: "your wrists hurt." },
    ],
  },
  "assisted-pistol-squat": {
    setup: [
      "Put a bench behind you, with something solid to hold in front of you, like a rack post or a doorframe.",
      "Hold on with both hands and stand on one leg.",
      "Lift your other foot off the floor in front of you.",
    ],
    move: [
      "Push your hips back and lower yourself slowly on one leg, until your backside touches the bench.",
      "Push through your whole foot to stand back up. Pull with your hands only as much as you need.",
      "Keep your other foot off the floor the whole time.",
      "Do all your reps on one leg, then switch.",
    ],
    mistakes: [
      { name: "Dropping onto the bench", fix: "pull more with your hands so you can go slowly." },
      { name: "Knee caves in", fix: "push it out, in line with your toes." },
      { name: "Heel lifts", fix: "push your hips farther back, or use a higher bench." },
    ],
    notes: [
      { label: "Easier:", text: "use a higher bench or a box, and help more with your arms." },
      { label: "Harder:", text: "use less help from your hands, then a lower bench." },
      { label: "Logging it:", text: "one set is both legs. Enter the reps for one." },
      { label: "Stop if", text: "your knee hurts. Do Step-Ups instead." },
    ],
  },
  "bulgarian-split-squat": {
    setup: [
      "Pick up a dumbbell in each hand and stand a big step in front of a bench, facing away from it.",
      "Rest the top of one foot on the bench behind you.",
      "Keep your front foot flat, about hip width out to the side from your back foot, so you don't wobble.",
    ],
    move: [
      "Bend your front knee and lower yourself straight down, until your back knee is close to the floor.",
      "Push through your whole front foot to stand up.",
      "Do all your reps on one leg, then switch.",
    ],
    mistakes: [
      { name: "Front heel lifts", fix: "move that foot farther from the bench." },
      { name: "Pushing off your back foot", fix: "it's there for balance. Keep your weight on the front leg." },
      { name: "Losing your balance", fix: "hold on to something, or put the dumbbells down until you're steady." },
    ],
    notes: [
      { label: "Easier:", text: "do them without dumbbells, or keep both feet on the floor." },
      { label: "Logging it:", text: "enter the weight of one dumbbell. One set is both legs, so enter the reps for one." },
      { label: "Stop if", text: "your knee hurts." },
    ],
  },
  "lying-leg-curl": {
    setup: [
      "Lie face down with your knees just past the edge of the pad, in line with the machine's hinge, the point where the moving arm turns.",
      "Set the roller on the back of your ankles, just above your heels.",
      "Hold the handles and press your hips into the pad.",
    ],
    move: [
      "Pull your heels up toward your backside until your shins point at the ceiling, or a little past.",
      "Squeeze for a moment.",
      "Lower the weight slowly until your legs are almost straight.",
    ],
    mistakes: [
      { name: "Hips lift off the pad", fix: "press them down and use less weight." },
      { name: "Lower back arches", fix: "tighten your stomach, as if someone were about to poke it." },
      { name: "Letting the weight drop", fix: "count to three on the way down." },
    ],
    notes: [
      { label: "Stop if", text: "your knees or lower back hurt." },
    ],
  },
  "leg-extension": {
    setup: [
      "Set the back pad so your knees line up with the machine's hinge, the point where the moving arm turns.",
      "Set the shin pad just above your ankles.",
      "Sit with your back against the pad and hold the side handles.",
    ],
    move: [
      "Lift the pad until your legs are straight, but don't lock your knees hard.",
      "Squeeze the front of your thighs for a moment.",
      "Lower it slowly until your knees are bent to about 90 degrees.",
    ],
    mistakes: [
      { name: "Kicking the weight up", fix: "start slowly and use less weight." },
      { name: "Backside lifts off the seat", fix: "hold the handles and use less weight." },
      { name: "Letting the weight drop", fix: "count to three on the way down." },
    ],
    notes: [
      { label: "Easier on your knees:", text: "slide the shin pad up a little, or use less weight." },
      { label: "Stop if", text: "your knees hurt." },
    ],
  },
  "hip-abduction": {
    setup: [
      "Use the push-out machine, the one with the pads on the outside of your knees.",
      "Sit with your back against the pad and your feet on the rests.",
      "Start with your knees close together.",
      "Hold the side handles lightly.",
    ],
    move: [
      "Push your knees out as far as is comfortable.",
      "Hold for a moment and squeeze the sides of your hips.",
      "Let them come back in slowly. Stop before the weights touch down.",
    ],
    mistakes: [
      { name: "Rocking your body", fix: "sit still and use less weight." },
      { name: "Pulling hard on the handles", fix: "let your hips do the work." },
      { name: "Letting your knees snap back in", fix: "count to three on the way in." },
    ],
    notes: [
    ],
  },
  "walking-lunges": {
    setup: [
      "Pick a clear, flat path.",
      "Stand tall with a dumbbell in each hand at your sides.",
      "Put your feet about hip width.",
    ],
    move: [
      "Take a long step forward.",
      "Bend both knees and lower yourself straight down, until your back knee is just above the floor.",
      "Push through your front foot, and step straight into the next lunge with your other leg.",
      "Keep your chest up and look ahead.",
    ],
    mistakes: [
      { name: "Feet in one line, like on a tightrope", fix: "keep them hip width apart. You'll wobble less." },
      { name: "Steps too short", fix: "make them longer. Short steps put more strain on your knees." },
      { name: "Leaning forward", fix: "lift your chest and use lighter dumbbells." },
      { name: "Back knee hits the floor", fix: "stop just above it." },
    ],
    notes: [
      { label: "Easier:", text: "do them without dumbbells, or do the Dumbbell Reverse Lunge on the spot." },
      { label: "Logging it:", text: "enter the weight of one dumbbell. One set is both legs, so enter the steps for one." },
      { label: "Stop if", text: "your knees hurt." },
    ],
  },
  "hip-thrust": {
    setup: [
      "Sit with your upper back against the pad, just below your shoulder blades.",
      "Bring the hip pad or belt across the crease of your hips, not your stomach.",
      "Put your feet flat, about shoulder width. At the top, your shins should be straight up and down.",
      "Release the machine's lock, if it has one.",
    ],
    move: [
      "Tuck your chin and look ahead.",
      "Push through your heels and lift your hips until they're level with your knees and shoulders.",
      "Squeeze your glutes (your backside) hard for a moment.",
      "Lower your hips slowly.",
      "After the last rep, put the lock back on, if there is one, before you get out.",
    ],
    mistakes: [
      { name: "Lower back arches at the top", fix: "stop at level, and keep your chin tucked and your ribs down." },
      { name: "You feel it in the front of your thighs", fix: "move your feet a little farther away." },
      { name: "You feel it in the back of your thighs", fix: "bring your feet a little closer." },
      { name: "Hips stop short", fix: "use less weight until you can reach level." },
    ],
    notes: [
      { label: "Stop if", text: "your lower back hurts." },
    ],
  },
  "seated-calf-raise": {
    setup: [
      "Sit down and put the balls of your feet on the platform, heels hanging off.",
      "Set the pad so it rests snugly on your thighs, just above your knees.",
      "Push up a little and release the safety handle.",
    ],
    move: [
      "Lower your heels slowly until you feel a stretch in your calves.",
      "Push up onto the balls of your feet, as high as you can.",
      "Hold for a moment at the top.",
      "After the last rep, put the safety handle back before you take your feet off.",
    ],
    mistakes: [
      { name: "Bouncing at the bottom", fix: "stop there for a moment, then push up." },
      { name: "Doing half reps", fix: "use less weight and go all the way up and down." },
      { name: "Pulling on the handles", fix: "let your calves do the work." },
    ],
    notes: [
    ],
  },
  "suitcase-carry": {
    setup: [
      "Pick a clear, straight path.",
      "Put one dumbbell or kettlebell beside one foot.",
      "Bend your hips and knees, keep your back flat and grip the middle of the handle.",
      "Push through your feet to stand up.",
    ],
    move: [
      "Stand tall, with your shoulders level and down, away from your ears.",
      "Walk with short, steady steps and look ahead. Your body doesn't lean to either side.",
      "Keep the weight still at your side.",
      "Stop before your grip gives out. Bend your hips and knees to set the weight down.",
      "Switch hands and walk again. Both sides are one set.",
    ],
    mistakes: [
      { name: "Leaning away from the weight", fix: "use a lighter one and stand straight." },
      { name: "Resting the weight on your leg", fix: "hold it a little away from you." },
      { name: "One shoulder drops", fix: "draw both down and keep them level." },
    ],
    notes: [
      { label: "How heavy:", text: "start with a weight you can carry without leaning at all." },
      { label: "Logging it:", text: "enter the weight you hold." },
    ],
  },
  "pushup": {
    setup: [
      "Put your hands on the floor under your shoulders or a little wider, fingers pointing forward.",
      "Step your feet back until your body makes one straight line from your head to your heels.",
      "Tighten your stomach, as if someone were about to poke it, and squeeze your glutes (your backside).",
    ],
    move: [
      "Bend your elbows and lower your whole body as one piece. Your elbows point back and out, about halfway between your ribs and straight out to the sides.",
      "Go down until your chest is a few inches from the floor.",
      "Push the floor away until your arms are straight.",
    ],
    mistakes: [
      { name: "Hips sag", fix: "squeeze your glutes and stomach. If they still sag, raise your hands on a bench." },
      { name: "Elbows straight out to the sides", fix: "bring them in. It's easier on your shoulders." },
      { name: "Head drops", fix: "look at the floor and keep your neck in line with your back." },
    ],
    notes: [
      { label: "Easier:", text: "put your hands on a bench, a box or anything sturdy. The higher your hands, the easier it gets. Pick Incline when you log the set." },
      { label: "Harder:", text: "put your feet up on a bench. Pick Decline when you log the set." },
    ],
  },
  "bench-dip": {
    setup: [
      "On dip bars: hold the bars with your palms facing in, push up until your arms are straight and lean forward a little.",
      "On a bench: sit on the edge and hold it just outside your hips. Slide your backside off the front, with your heels on the floor.",
      "Either way, draw your shoulders down, away from your ears.",
    ],
    move: [
      "Bend your elbows and lower yourself with control.",
      "Stop when your upper arms are about level with the floor.",
      "Push down with your hands until your arms are straight.",
    ],
    mistakes: [
      { name: "Going too deep", fix: "stop at level. Lower than that puts a lot of strain on your shoulders." },
      { name: "Elbows go out to the sides", fix: "point them behind you." },
      { name: "On the bench, drifting away from it", fix: "keep your back close to the edge." },
    ],
    notes: [
      { label: "Easier:", text: "use the bench, with your knees bent and your feet closer to you." },
      { label: "Harder:", text: "on the bench, straighten your legs in front of you, heels still on the floor. Or move to the bars." },
      { label: "Stop if", text: "you feel pain in the front of your shoulder. Do Diamond Push-Ups instead." },
    ],
  },
  "diamond-pushup": {
    setup: [
      "Put your hands on the floor under your chest, with your thumbs and first fingers touching to make a diamond.",
      "Step your feet back until your body makes one straight line from your head to your heels.",
      "Tighten your stomach, as if someone were about to poke it, and squeeze your glutes (your backside).",
    ],
    move: [
      "Bend your elbows and lower your chest toward your hands. Your elbows stay close to your ribs.",
      "Stop just above your hands.",
      "Push the floor away until your arms are straight.",
    ],
    mistakes: [
      { name: "Elbows go out to the sides", fix: "point them back toward your feet." },
      { name: "Hips sag", fix: "squeeze your glutes. If they still sag, raise your hands on a bench." },
      { name: "Wrists ache", fix: "move your hands a few inches apart. You still work the back of your arms." },
    ],
    notes: [
      { label: "Easier:", text: "put your hands on a bench, a box or anything sturdy. Pick Incline when you log the set." },
      { label: "Harder:", text: "put your feet up on a bench. Pick Decline when you log the set." },
    ],
  },
  "archer-pushup": {
    setup: [
      "Start like a push-up, but with your hands much wider than your shoulders. Turn your fingers out a little.",
      "Make one straight line from your head to your heels.",
      "Tighten your stomach, as if someone were about to poke it, and squeeze your glutes (your backside).",
    ],
    move: [
      "Move your body toward one hand and bend that elbow, keeping it close to your ribs.",
      "Let the other arm go straight out to the side, with its hand still on the floor.",
      "Go down only as far as you can control.",
      "Push back up to the middle, then do the other side.",
    ],
    mistakes: [
      { name: "The straight arm bends", fix: "don't go as deep until it can stay straight." },
      { name: "Hips twist or sag", fix: "keep your hips and chest facing the floor." },
      { name: "Rushing", fix: "go slower. The slow way down is what makes you stronger." },
    ],
    notes: [
      { label: "First:", text: "get strong at regular Push-Ups before you try these." },
      { label: "Easier:", text: "put your hands on something wide that can't move, like the long side of a bench. Pick Incline when you log the set." },
      { label: "Harder:", text: "go slower first. Then put your feet up on a low step and pick Decline when you log the set." },
      { label: "Stop if", text: "your shoulder or elbow hurts." },
    ],
  },
  "superman": {
    setup: [
      "Lie face down on a mat with your legs straight and your arms reaching forward.",
      "Look at the floor, so your neck stays in line with your back.",
    ],
    move: [
      "Squeeze your glutes (your backside) and lift your arms, chest and legs a few inches off the floor.",
      "Reach long, hands forward and feet back.",
      "Hold, then lower yourself slowly.",
    ],
    mistakes: [
      { name: "Looking up", fix: "keep your eyes on the floor. It spares your neck." },
      { name: "Lifting as high as you can", fix: "a few inches is enough. Higher just pinches your lower back." },
      { name: "Knees bend", fix: "keep your legs straight and lift from your hips." },
    ],
    notes: [
      { label: "Easier:", text: "lift only your arms and chest, or only your legs. Two or three seconds at a time is fine to start." },
      { label: "Stop if", text: "your lower back hurts, or you feel numbness or tingling in your legs." },
    ],
  },
  "hollow-hold": {
    setup: [
      "Lie on your back with your legs straight and your arms on the floor above your head.",
      "Press your lower back flat into the floor.",
    ],
    move: [
      "Lift your shoulders, arms and legs off the floor. Your body looks like a shallow bowl.",
      "Keep your arms beside your ears and your chin a little tucked.",
      "Hold. If you're new, 5 to 10 seconds is a good start.",
      "End the set when your lower back starts to lift.",
    ],
    mistakes: [
      { name: "Lower back lifts off the floor", fix: "raise your legs higher, or bend your knees." },
      { name: "Pushing your chin forward", fix: "keep it tucked. It spares your neck." },
      { name: "Neck gets tired first", fix: "lift your shoulders with your stomach, not your head." },
    ],
    notes: [
      { label: "Easier:", text: "bend your knees, and keep your arms by your sides." },
      { label: "Stop if", text: "your lower back or neck hurts." },
    ],
  },
  "neck-isometrics": {
    setup: [
      "Sit or stand tall with your shoulders down.",
      "Look straight ahead.",
    ],
    move: [
      "Put your palm on your forehead. Push your head into your hand and your hand into your head, so nothing moves.",
      "Hold for 10 seconds, then relax.",
      "Do the same with your hand on the back of your head.",
      "Do the same on the left side, then the right.",
    ],
    mistakes: [
      { name: "Your head moves", fix: "push back just as hard with your hand." },
      { name: "Pushing as hard as you can", fix: "push firmly, but not with everything you have. Build up slowly." },
      { name: "Shoulders creep up to your ears", fix: "draw them down before each hold." },
    ],
    notes: [
      { label: "Check first:", text: "if you've had a neck injury or neck trouble, ask your doctor before you do this one." },
      { label: "Stop if", text: "you feel sharp pain, dizziness, or tingling or numbness in your neck, arms or hands. Don't start again until you've talked to a doctor." },
    ],
  },
  "pullup-bw": {
    setup: [
      "Hold the bar with your palms facing away and your hands a little wider than your shoulders. Use a box to reach it.",
      "Hang with your arms straight.",
      "Tighten your stomach, as if someone were about to poke it, and keep your legs still.",
    ],
    move: [
      "Draw your shoulders down, away from your ears.",
      "Pull your elbows down toward your ribs until your chin is over the bar.",
      "Lower yourself slowly until your arms are straight.",
    ],
    mistakes: [
      { name: "Swinging or kicking", fix: "stop, hang still, then start the next rep." },
      { name: "Doing half reps", fix: "go all the way down each time, even if you get fewer." },
      { name: "Shoulders creep up to your ears", fix: "draw them down before each pull." },
    ],
    notes: [
      { label: "Easier:", text: "step up on a box so your chin is over the bar, then lower yourself as slowly as you can. Count each one as a rep. A thick band around the bar helps too." },
    ],
  },
  "chinup-bw": {
    setup: [
      "Hold the bar with your palms facing you and your hands about shoulder width. Use a box to reach it.",
      "Hang with your arms straight and cross your ankles.",
      "Tighten your stomach, as if someone were about to poke it.",
    ],
    move: [
      "Draw your shoulders down, away from your ears.",
      "Pull your elbows down in front of you until your chin is over the bar.",
      "Pause for a moment, then lower yourself slowly until your arms are straight.",
    ],
    mistakes: [
      { name: "Swinging or kicking", fix: "stop, hang still, then start the next rep." },
      { name: "Doing half reps", fix: "go all the way down each time, even if you get fewer." },
      { name: "Reaching with your chin", fix: "keep your neck still and pull your chest up." },
    ],
    notes: [
      { label: "Easier:", text: "step up on a box so your chin is over the bar, then lower yourself as slowly as you can. Count each one as a rep. A thick band around the bar helps too." },
    ],
  },
  "broad-jump": {
    setup: [
      "Pick flat ground that isn't slippery, with clear space in front of you.",
      "Stand with your feet about shoulder width.",
    ],
    move: [
      "Bend your knees and hips a little and swing your arms back.",
      "Swing your arms forward and jump as far as you can still land well.",
      "Land softly on both feet, with your knees and hips bent.",
      "Stand up, get your balance, then set up for the next one.",
    ],
    mistakes: [
      { name: "Landing with stiff legs", fix: "bend your knees and hips as you touch down. Aim for a quiet landing." },
      { name: "Knees cave in when you land", fix: "push them out, in line with your toes." },
      { name: "Rushing from one jump to the next", fix: "stop and reset each time. This one is about power, not speed." },
    ],
    notes: [
      { label: "Easier:", text: "jump half as far and work on the landing." },
      { label: "Stop if", text: "your knees, ankles or back hurt. Do Bodyweight Squats instead." },
    ],
  },
  "bw-squat": {
    setup: [
      "Stand with your feet about shoulder width, toes turned out a little.",
      "Keep your whole foot flat on the floor.",
      "Tighten your stomach, as if someone were about to poke it.",
    ],
    move: [
      "Bend your hips and knees together and sit down. Reach your arms forward for balance.",
      "Go down until your thighs are about level with the floor. Stop higher if your back rounds or your heels lift.",
      "Push the floor away and stand up.",
    ],
    mistakes: [
      { name: "Heels lift", fix: "don't go as deep, and keep your weight over the middle of your foot." },
      { name: "Knees cave in", fix: "push them out, in line with your toes." },
      { name: "Chest falls forward", fix: "look ahead and keep your arms out in front." },
    ],
    notes: [
      { label: "Easier:", text: "squat down to a chair or bench, touch it, and stand up." },
      { label: "Harder:", text: "count to five on the way down." },
    ],
  },
  "single-leg-rdl": {
    setup: [
      "Stand on one leg with that knee a little bent.",
      "Let your arms hang in front of you.",
      "Look at a spot on the floor a few feet ahead. It helps you balance.",
    ],
    move: [
      "Lean forward from your hips and let your other leg go straight back behind you.",
      "Keep going until you feel a stretch in the back of the leg you're standing on. Your body and back leg make one long line.",
      "Squeeze your glutes (your backside) and stand up tall.",
      "Do all your reps on one leg, then switch.",
    ],
    mistakes: [
      { name: "Hips turn out to the side", fix: "point the toes of your back foot at the floor." },
      { name: "Back rounds", fix: "don't lean as far, and lift your chest." },
      { name: "Wobbling", fix: "go slower, or touch a wall with one hand." },
    ],
    notes: [
      { label: "Easier:", text: "hold on to a wall or a bench, or keep the toes of your back foot on the floor." },
      { label: "Logging it:", text: "one set is both legs. Enter the reps for one." },
    ],
  },
  "bw-lunge": {
    setup: [
      "Pick a clear, flat path.",
      "Stand tall with your hands on your hips and your feet about hip width.",
    ],
    move: [
      "Take a long step forward.",
      "Bend both knees and lower yourself straight down, until your back knee is just above the floor.",
      "Push through your front foot, and step straight into the next lunge with your other leg.",
      "Keep your chest up and look ahead.",
    ],
    mistakes: [
      { name: "Feet in one line, like on a tightrope", fix: "keep them hip width apart. You'll wobble less." },
      { name: "Steps too short", fix: "make them longer. Short steps put more strain on your knees." },
      { name: "Leaning forward", fix: "lift your chest. Your hips go straight down, not forward." },
    ],
    notes: [
      { label: "Easier:", text: "don't go down as far, or hold on to a wall and lunge on the spot." },
      { label: "Logging it:", text: "one set is both legs. Enter the steps for one." },
      { label: "Stop if", text: "your knees hurt." },
    ],
  },
  "step-up": {
    setup: [
      "Use a bench or box that won't move, about knee height or lower.",
      "Stand facing it.",
      "Put one whole foot on top, heel included.",
    ],
    move: [
      "Push through the foot on the bench and stand up on it.",
      "Stand tall at the top.",
      "Lower your other foot back to the floor slowly. Your working foot stays on the bench.",
      "Do all your reps on one leg, then switch.",
    ],
    mistakes: [
      { name: "Pushing off the floor", fix: "lift the toes of your lower foot before you go up." },
      { name: "Dropping down", fix: "take the way down slowly." },
      { name: "Knee caves in", fix: "push it out, in line with your toes." },
    ],
    notes: [
      { label: "Easier:", text: "use a lower step, and hold on to something for balance." },
      { label: "Harder:", text: "use a slightly higher step, or slow down the way down." },
      { label: "Logging it:", text: "one set is both legs. Enter the reps for one." },
      { label: "Stop if", text: "your knee hurts." },
    ],
  },
  "glute-bridge": {
    setup: [
      "Lie on your back with your knees bent, feet flat and arms by your sides.",
      "Put your heels a little way in front of your backside.",
      "Straighten one leg, so both thighs are side by side.",
    ],
    move: [
      "Tighten your stomach, as if someone were about to poke it.",
      "Push through the foot on the floor and lift your hips, until your shoulders, hips and knees make one straight line.",
      "Squeeze your glutes (your backside) for a moment.",
      "Lower your hips slowly. Do all your reps on one leg, then switch.",
    ],
    mistakes: [
      { name: "One hip drops", fix: "keep both hips level. If you can't, use both feet for now." },
      { name: "Lower back arches", fix: "stop at a straight line and keep your ribs down." },
      { name: "You feel it in the back of your thigh", fix: "bring your foot a little closer." },
    ],
    notes: [
      { label: "Easier:", text: "bend the lifted leg, or keep both feet on the floor." },
      { label: "Logging it:", text: "one set is both legs. Enter the reps for one." },
    ],
  },
  "bw-calf-raise": {
    setup: [
      "Stand on the edge of a step with the ball of one foot, heel hanging off.",
      "Hold on to a wall, a rail or a post.",
      "Tuck your other foot behind your ankle.",
    ],
    move: [
      "Lower your heel slowly until you feel a stretch in your calf.",
      "Push up onto the ball of your foot, as high as you can.",
      "Hold for a moment at the top.",
      "Do all your reps on one leg, then switch.",
    ],
    mistakes: [
      { name: "Bouncing at the bottom", fix: "stop there for a moment, then push up." },
      { name: "Pulling yourself up with your hand", fix: "use it only for balance." },
      { name: "Bending your knee", fix: "keep that leg straight." },
    ],
    notes: [
      { label: "Easier:", text: "do them on the floor, or with both feet." },
      { label: "Logging it:", text: "one set is both legs. Enter the reps for one." },
      { label: "Stop if", text: "you feel pain in your heel or the cord above it." },
    ],
  },
  "wall-sit": {
    setup: [
      "Lean your back flat against a wall.",
      "Walk your feet out about two feet, hip width to shoulder width apart.",
    ],
    move: [
      "Slide down until your thighs are about level with the floor and your knees are over your ankles.",
      "Keep your back flat on the wall and your whole foot on the floor.",
      "Hold. If you're new, 20 to 30 seconds is a good start.",
      "To finish, push through your feet and slide back up.",
    ],
    mistakes: [
      { name: "Hands on your knees", fix: "let your arms hang, so your legs do the work." },
      { name: "Knees go past your toes", fix: "walk your feet out a little farther." },
      { name: "Knees cave in", fix: "push them out, in line with your toes." },
    ],
    notes: [
      { label: "Easier:", text: "stop higher on the wall, or hold for less time." },
      { label: "Check first:", text: "if you have high blood pressure, ask your doctor before you do long holds." },
      { label: "Stop if", text: "your knees hurt." },
    ],
  },
  "burpee": {
    setup: [
      "Pick a clear spot with a floor that isn't slippery.",
      "Stand tall with your feet about shoulder width.",
    ],
    move: [
      "Bend down and put your hands flat on the floor in front of your feet.",
      "Step or jump your feet back, until your body makes one straight line.",
      "Lower your chest to the floor with your elbows close to your ribs.",
      "Push the floor away until your arms are straight.",
      "Step or jump your feet back up to your hands, then stand up tall.",
    ],
    mistakes: [
      { name: "Hips sag when your feet go back", fix: "tighten your stomach, as if someone were about to poke it." },
      { name: "Feet land on your toes only", fix: "bring them up flat, so you can stand without your back rounding." },
      { name: "Starting too fast", fix: "pick a pace you can keep for the whole set." },
    ],
    notes: [
      { label: "Easier:", text: "step your feet back and in one at a time, and leave out the part where your chest goes down." },
      { label: "Harder:", text: "add a jump at the end." },
      { label: "Stop if", text: "you feel dizzy, or your wrists, shoulders or knees hurt." },
    ],
  },
  "dead-bug": {
    setup: [
      "Lie on your back and point your arms at the ceiling.",
      "Lift your feet and bend your knees to 90 degrees, so your knees are over your hips.",
      "Press your lower back flat into the floor.",
    ],
    move: [
      "Slowly lower one arm behind your head. At the same time, straighten the opposite leg.",
      "Stop just above the floor, with your lower back still flat.",
      "Bring both back to the start.",
      "Do the other arm and leg.",
    ],
    mistakes: [
      { name: "Lower back lifts off the floor", fix: "don't go as low with your arm and leg." },
      { name: "Going too fast", fix: "count to three on the way out." },
      { name: "Moving the same-side arm and leg", fix: "it's always opposite sides." },
    ],
    notes: [
      { label: "Easier:", text: "move only your legs, one at a time, or tap your heel on the floor with your knee bent." },
      { label: "Logging it:", text: "one set is both sides. Enter the reps for one." },
    ],
  },
  "bird-dog": {
    setup: [
      "Get on your hands and knees. Your hands are under your shoulders and your knees are under your hips.",
      "Flatten your back and look at the floor.",
      "Tighten your stomach, as if someone were about to poke it.",
    ],
    move: [
      "Reach one arm forward and the opposite leg straight back, until both are about level with your back.",
      "Hold for two seconds.",
      "Bring them back slowly.",
      "Do the other arm and leg.",
    ],
    mistakes: [
      { name: "Lower back sags", fix: "don't lift your leg as high." },
      { name: "Hips tip to one side", fix: "keep both hips facing the floor." },
      { name: "Looking up", fix: "keep your eyes on the floor, so your neck stays in line with your back." },
    ],
    notes: [
      { label: "Easier:", text: "lift only your leg, or only your arm." },
      { label: "Logging it:", text: "one set is both sides. Enter the reps for one." },
    ],
  },
  "decline-plate-crunch": {
    setup: [
      "Set a decline bench, the kind where your head is lower than your hips, to a gentle slope.",
      "Pick up the plate, sit down with it on your lap and hook your feet under the rollers.",
      "Hold the plate flat against your chest with both arms and lean back.",
    ],
    move: [
      "Tighten your stomach and curl your ribs toward your hips. Your upper back comes off the bench.",
      "Pause for a moment.",
      "Lower yourself slowly and stop just before your shoulders rest on the bench.",
    ],
    mistakes: [
      { name: "Sitting all the way up", fix: "stop when your upper back is off the bench. Going higher moves the work to the front of your hips." },
      { name: "Lower back arches", fix: "tighten your stomach before each rep." },
      { name: "Pulling your chin to your chest", fix: "keep your eyes on the ceiling." },
    ],
    notes: [
      { label: "Easier:", text: "do it without a plate, with your arms crossed over your chest." },
      { label: "Harder:", text: "once 3 sets of 15 are easy, use a heavier plate." },
      { label: "Logging it:", text: "0 means no plate. Enter the plate's weight when you hold one." },
      { label: "Check first:", text: "skip this one if you have glaucoma or eye disease from diabetes, because your head is below your heart. Ask your doctor first if you have high blood pressure." },
      { label: "Stop if", text: "you feel dizzy or your lower back hurts." },
    ],
  },
  "kb-goblet-squat": {
    setup: [
      "Hold the kettlebell by the sides of its handle, close to your chest, elbows pointing down.",
      "Stand with your feet about shoulder width, toes turned out a little.",
      "Tighten your stomach, as if someone were about to poke it.",
    ],
    move: [
      "Bend your hips and knees together and sit down between your heels. Keep your chest up.",
      "Go down until your thighs are about level with the floor, or a little lower. Stop higher if your back rounds or your heels lift.",
      "Push through your whole foot and stand up.",
    ],
    mistakes: [
      { name: "The bell pulls you forward", fix: "hold it closer to your chest." },
      { name: "Heels lift", fix: "don't go as deep, or put a small plate under each heel." },
      { name: "Knees cave in", fix: "push them out, in line with your toes." },
    ],
    notes: [
      { label: "If you get stuck:", text: "set the bell down on the floor between your feet." },
    ],
  },
  "kb-press": {
    setup: [
      "Use both hands to bring the bell up to the front of one shoulder. It rests on the back of your forearm. Your wrist is straight and your elbow is close to your ribs.",
      "Stand with your feet about shoulder width.",
      "Tighten your stomach, as if someone were about to poke it, and squeeze your glutes (your backside).",
    ],
    move: [
      "Push the bell straight up until your arm is straight beside your ear.",
      "Lower it slowly, back to the front of your shoulder.",
      "Do all your reps on one arm, then switch.",
    ],
    mistakes: [
      { name: "Leaning to the side", fix: "use a lighter bell and stand tall." },
      { name: "Bell drifts out in front or to the side", fix: "keep your forearm straight up and down under it." },
      { name: "Wrist bends back", fix: "keep it straight. Hold the handle low, across the base of your palm." },
    ],
    notes: [
      { label: "If you get stuck:", text: "bend your elbow and lower the bell back to your shoulder." },
      { label: "Logging it:", text: "one set is both arms. Enter the reps for one." },
    ],
  },
  "kb-row": {
    setup: [
      "Put one knee and the hand on the same side on a flat bench. Your hand is under your shoulder and your knee is under your hip.",
      "Keep your other foot flat on the floor, a little out to the side.",
      "Hold the kettlebell in your free hand with your arm straight.",
      "Flatten your back and look at the floor.",
    ],
    move: [
      "Pull the bell toward your hip, with your elbow close to your body.",
      "Squeeze for a moment at the top.",
      "Lower it slowly until your arm is straight.",
      "Do all your reps on one arm, then switch.",
    ],
    mistakes: [
      { name: "Twisting your body", fix: "keep your chest facing the floor. If you can't, use a lighter bell." },
      { name: "Pulling to your shoulder", fix: "aim for your hip instead." },
      { name: "Back rounds", fix: "tighten your stomach, as if someone were about to poke it, and push into the bench with your hand." },
    ],
    notes: [
      { label: "Logging it:", text: "one set is both arms. Enter the reps for one." },
    ],
  },
  "kb-floor-press": {
    setup: [
      "Lie on your side next to the kettlebell and hold the handle with both hands. Roll onto your back and bring it with you.",
      "Bend your knees and put both feet flat.",
      "Hold the bell in one hand, resting on the back of your forearm, with your wrist straight.",
      "Rest that elbow on the floor, about halfway between your ribs and straight out to the side.",
    ],
    move: [
      "Push the bell straight up until your arm is straight over your shoulder.",
      "Lower it slowly until the back of your upper arm touches the floor.",
      "Pause for a moment, then push again.",
      "Do all your reps on one arm, then take the bell in both hands and switch.",
    ],
    mistakes: [
      { name: "Bouncing your elbow off the floor", fix: "lower it softly and pause." },
      { name: "Wrist bends back", fix: "keep it straight, in line with your forearm." },
      { name: "Lower back arches", fix: "tighten your stomach, as if someone were about to poke it." },
    ],
    notes: [
      { label: "When you're done:", text: "hold the bell with both hands and roll to your side before you let go." },
      { label: "Logging it:", text: "one set is both arms. Enter the reps for one." },
    ],
  },
  "kb-clean": {
    setup: [
      "Clear the space around you.",
      "Put the bell on the floor just in front of you, feet about shoulder width.",
      "Push your hips back, keep your back flat, and take the handle with one hand.",
    ],
    move: [
      "Pull the bell back between your legs.",
      "Push your hips forward fast and stand up tall. Keep the bell close to your body, as if you were zipping up a jacket.",
      "As it rises, bring your elbow in to your ribs and slide your hand around the handle.",
      "Catch it softly at the front of your shoulder, resting on the back of your forearm, wrist straight.",
      "For the next rep, tip the bell off your forearm and let it swing back between your legs, close to you, as you push your hips back.",
      "After the last rep, swing it back once more and set it down in front of you. Then switch arms.",
    ],
    mistakes: [
      { name: "The bell bangs your forearm", fix: "keep it closer to you, and loosen your grip so your hand can slide around the handle." },
      { name: "Pulling with your arm", fix: "let your hips throw the bell up." },
      { name: "Wrist bends back when you catch it", fix: "keep it straight, in line with your forearm." },
    ],
    notes: [
      { label: "First:", text: "get steady with Kettlebell Swings." },
      { label: "If the bell gets away from you:", text: "let go, step back and let it fall. Don't try to save it." },
      { label: "Logging it:", text: "one set is both arms. Enter the reps for one." },
    ],
  },
  "kb-reverse-lunge": {
    setup: [
      "Use both hands to bring the bell up to the front of one shoulder. It rests on the back of your forearm. Your wrist is straight and your elbow is close to your ribs.",
      "Stand tall with your feet about hip width.",
    ],
    move: [
      "Take a long step back with the leg on the side without the bell. Land on the ball of that foot.",
      "Bend both knees and lower yourself straight down, until your back knee is just above the floor.",
      "Push through your whole front foot and bring your back foot home.",
      "Do all your reps on one leg, then switch the bell and the leg.",
    ],
    mistakes: [
      { name: "Leaning toward or away from the bell", fix: "stand tall, and use a lighter bell if you can't." },
      { name: "Feet in one line, like on a tightrope", fix: "step back at hip width. You'll wobble less." },
      { name: "Bell drifts away from you", fix: "keep your elbow against your ribs." },
    ],
    notes: [
      { label: "Easier:", text: "hold the bell at your chest with both hands, or do them without it." },
      { label: "Logging it:", text: "one set is both legs. Enter the reps for one." },
      { label: "Stop if", text: "your knees hurt." },
    ],
  },
  "kb-getup": {
    setup: [
      "Clear the space around you.",
      "Lie on your side next to the bell and hold it with both hands. Roll onto your back and push it up over your shoulder with one arm.",
      "Bend the knee on the bell side and put that foot flat.",
      "Put your other arm and leg straight out on the floor, a little to the side.",
    ],
    move: [
      "Keep the bell arm straight and pointing at the ceiling the whole way. Watch the bell until you're kneeling tall.",
      "Roll up onto your free elbow, then onto your hand.",
      "Push through your bent leg and lift your hips.",
      "Pull your straight leg back under you and kneel on that knee.",
      "Lift your hand off the floor and kneel tall. Then look ahead and stand up.",
      "Go back down the same way, one step at a time.",
      "Flat on your back, bring the bell to your chest with both hands and roll to your side to set it down. Then switch arms.",
    ],
    mistakes: [
      { name: "Rushing", fix: "stop for a moment at every step." },
      { name: "Bell arm bends or tips", fix: "keep it straight up. If you can't, use a lighter bell." },
      { name: "Wrist bends back", fix: "keep it straight, in line with your forearm." },
    ],
    notes: [
      { label: "First:", text: "learn all the steps with an empty hand. Then start with a light bell." },
      { label: "If the bell gets away from you:", text: "move clear and let it fall." },
      { label: "Logging it:", text: "one set is both arms. Enter the reps for one." },
      { label: "Stop if", text: "your shoulder hurts." },
    ],
  },
  "kb-windmill": {
    setup: [
      "Clear the space around you.",
      "Use both hands to bring the bell up to one shoulder, then push it up until that arm is straight.",
      "Put your feet about shoulder width. Turn both feet out, away from the bell, about halfway to the side.",
      "Look up at the bell.",
    ],
    move: [
      "Push your hips out toward the bell side, with your weight mostly on that leg. Keep that knee straight and bend the other one a little.",
      "Bend at your hips and slide your free hand down the inside of your other leg.",
      "Go down only as far as you can with a long, flat back and the bell arm straight up.",
      "Bring your hips back under you to stand up.",
      "After the last rep, lower the bell to your shoulder, then to the floor with both hands. Then switch sides.",
    ],
    mistakes: [
      { name: "Bending sideways at your waist", fix: "push your hips out first and keep your back long." },
      { name: "Bell arm bends or tips", fix: "keep it straight up. If you can't, don't go as low." },
      { name: "Reaching for the floor", fix: "your knee or shin is low enough." },
    ],
    notes: [
      { label: "First:", text: "learn it with an empty hand. Then start with a light bell." },
      { label: "If the bell gets away from you:", text: "move clear and let it fall. Don't try to save it." },
      { label: "Logging it:", text: "one set is both sides. Enter the reps for one." },
      { label: "Stop if", text: "your shoulder or lower back hurts." },
    ],
  },
  "conventional-deadlift": {
    setup: [
      "Use full-size plates if you can, even light ones. They put the bar at the right height, about mid-shin.",
      "Stand with your feet about hip width and the bar over the middle of your feet.",
      "Bend down and hold the bar just outside your legs, palms facing your legs.",
      "Bend your knees until your shins touch the bar, then lift your chest to flatten your back. Your hips end up above your knees and below your shoulders.",
    ],
    move: [
      "Tighten your stomach, as if someone were about to poke it. Pull gently until your arms are straight and the bar feels tight in your hands.",
      "Push the floor away. Hips and shoulders rise together, and the bar stays against your legs.",
      "Stand tall and squeeze your glutes (your backside). Don't lean back.",
      "To lower it, push your hips back first. Bend your knees once the bar is past them.",
      "Let the bar rest on the floor before the next rep.",
    ],
    mistakes: [
      { name: "Back rounds", fix: "use less weight, and lift your chest before you pull." },
      { name: "Bar drifts away from you", fix: "start with it over the middle of your feet and keep it touching your legs." },
      { name: "Yanking the bar", fix: "straighten your arms first, then push with your legs." },
    ],
    notes: [
      { label: "If you get stuck:", text: "if the bar won't move or your back starts to round, stop. Let the bar go back down with your hands loosely around it. Don't fight to lower it slowly." },
    ],
  },
  "db-row": {
    setup: [
      "Put one knee and the hand on the same side on a flat bench. Your hand is under your shoulder and your knee is under your hip.",
      "Keep your other foot flat on the floor, a little out to the side.",
      "Hold the dumbbell in your free hand with your arm straight.",
      "Flatten your back and look at the floor.",
    ],
    move: [
      "Pull the dumbbell toward your hip, with your elbow close to your body.",
      "Stop when your upper arm is level with your back, and squeeze for a moment.",
      "Lower it slowly until your arm is straight.",
      "Do all your reps on one arm, then switch.",
    ],
    mistakes: [
      { name: "Twisting your body", fix: "keep your chest facing the floor. If you can't, use less weight." },
      { name: "Pulling to your shoulder", fix: "aim for your hip instead." },
      { name: "Back rounds or sags", fix: "tighten your stomach, as if someone were about to poke it, and push into the bench with your hand." },
    ],
    notes: [
      { label: "Logging it:", text: "enter the weight of the one dumbbell. One set is both arms, so enter the reps for one." },
    ],
  },
  "neutral-lat-pulldown": {
    setup: [
      "Put the V-shaped handle on, the small one where your palms face each other.",
      "Set the pad so it will hold your thighs snugly.",
      "Stand up to take the handle, then sit down with your thighs under the pad and your feet flat.",
      "Sit tall with your chest up and your arms long.",
    ],
    move: [
      "Draw your shoulders down, away from your ears.",
      "Pull your elbows down, close to your sides, until the handle is just below your chin.",
      "Pause for a moment and squeeze your back.",
      "Let the handle rise slowly until your arms are long again.",
    ],
    mistakes: [
      { name: "Pulling too low", fix: "stop just under your chin, near the top of your chest. Lower than that moves the work to your arms and strains your shoulders." },
      { name: "Leaning far back or swinging", fix: "use less weight. A slight lean is all you need." },
      { name: "Letting the weights crash", fix: "control the way up." },
    ],
    notes: [
    ],
  },
  "tbar-row": {
    setup: [
      "Set the pad or the foot plate so your chest rests on the pad and you can just reach the handles with straight arms.",
      "Put your feet flat and lift your chest a little.",
      "Hold the handles with straight wrists.",
    ],
    move: [
      "Pull the handles toward your lower ribs. Drive your elbows back.",
      "Squeeze your shoulder blades together for a moment.",
      "Lower the weight slowly until your arms are straight.",
    ],
    mistakes: [
      { name: "Chest comes off the pad", fix: "use less weight and stay down." },
      { name: "Shoulders creep up to your ears", fix: "draw them down before each pull." },
      { name: "Jerking the first inch", fix: "start each rep smoothly." },
    ],
    notes: [
      { label: "No chest pad?", text: "Bend your knees a little, push your hips back and lean forward with a flat back. Hold that lean for the whole set." },
    ],
  },
  "straight-arm-pulldown": {
    setup: [
      "Set the pulley (the wheel the cable runs through) at the top, with a wide straight bar.",
      "Hold it with your palms facing down, hands about shoulder width.",
      "Step back until the weights lift. Bend your knees a little and lean slightly forward from your hips.",
      "Keep your arms straight, with just a small bend in your elbows.",
    ],
    move: [
      "Pull the bar down in a wide curve until it reaches your thighs. Think of pushing your hands toward your hips.",
      "Squeeze the sides of your back for a moment.",
      "Let the bar rise slowly to about head height.",
    ],
    mistakes: [
      { name: "Bending your elbows", fix: "keep them almost straight, or your arms take over." },
      { name: "Rocking your body", fix: "stand still and use less weight." },
      { name: "Shoulders creep up to your ears", fix: "draw them down before each rep." },
    ],
    notes: [
      { label: "How heavy:", text: "light. You should feel the sides of your back working, not your arms." },
    ],
  },
  "db-bench-press": {
    setup: [
      "Sit on a flat bench with a dumbbell standing on each thigh. Lie back and use your knees to help bring them up to your chest.",
      "Put both feet flat on the floor.",
      "Pull your shoulder blades together and lift your chest. Your backside stays on the bench.",
      "Hold the dumbbells over your chest with your arms straight and your palms facing your feet.",
    ],
    move: [
      "Lower them with control to the sides of your chest. Keep your forearms straight up and down.",
      "Stop when your elbows are a little below the bench, or sooner if your shoulders feel tight.",
      "Push up and slightly together until your arms are straight, without banging the dumbbells.",
    ],
    mistakes: [
      { name: "Elbows straight out to the sides", fix: "bring them in, about halfway toward your ribs." },
      { name: "Wrists bend back", fix: "keep each wrist straight, right over your elbow." },
      { name: "Dropping fast and bouncing", fix: "use less weight and take it slower on the way down." },
    ],
    notes: [
      { label: "If you get stuck:", text: "let the dumbbells go down to the floor on each side, and let go once they're clear of your body. Check first that nobody is beside you." },
      { label: "When you're done:", text: "bring the dumbbells to your chest, lift your knees to meet them, and rock up to sitting." },
      { label: "Logging it:", text: "enter the weight of one dumbbell, not both added up." },
    ],
  },
  "machine-chest-press": {
    setup: [
      "Set the seat so the handles are level with the middle of your chest.",
      "Sit with your back and head against the pad and both feet flat.",
      "Pull your shoulder blades back against the pad.",
      "Hold the handles with straight wrists.",
    ],
    move: [
      "Push the handles forward until your arms are almost straight.",
      "Let them come back slowly until your hands are near your chest.",
      "Start the next rep before the weights touch down.",
    ],
    mistakes: [
      { name: "Shoulders creep up or roll forward", fix: "draw them down and back. If it keeps happening, check your seat height." },
      { name: "Elbows go far behind you", fix: "stop when your hands are near your chest." },
      { name: "Back comes off the pad", fix: "use less weight." },
    ],
    notes: [
    ],
  },
  "pec-deck": {
    setup: [
      "Set the seat so the handles are level with your chest.",
      "Set the arms so they start in line with your shoulders, not behind them.",
      "Sit with your back flat against the pad and both feet flat on the floor.",
      "Hold the handles with a small bend in your elbows.",
    ],
    move: [
      "Bring the handles together in front of your chest in a wide curve.",
      "Squeeze your chest for a moment.",
      "Let your arms open slowly until they're in line with your shoulders.",
    ],
    mistakes: [
      { name: "Arms go too far back", fix: "stop in line with your shoulders. Farther back strains them." },
      { name: "Shoulders roll forward", fix: "keep them back against the pad." },
      { name: "Letting the weights crash", fix: "use less weight and count to three on the way back." },
    ],
    notes: [
    ],
  },
  "db-shoulder-press": {
    setup: [
      "Set the bench almost upright and sit with your back against it, feet flat.",
      "Stand a dumbbell on each thigh. Use your knees to help bring them up to your shoulders.",
      "Hold them beside your ears, palms facing forward. Keep your elbows under your wrists and a little in front of your body.",
    ],
    move: [
      "Push both dumbbells up until your arms are straight.",
      "Lower them slowly until they're level with your ears.",
    ],
    mistakes: [
      { name: "Lower back arches off the pad", fix: "tighten your stomach, as if someone were about to poke it, and use less weight." },
      { name: "Elbows straight out to the sides", fix: "bring them a little forward. It's easier on your shoulders." },
      { name: "Banging the dumbbells together", fix: "stop just before they touch." },
    ],
    notes: [
      { label: "If you get stuck:", text: "lower the dumbbells to your shoulders, then to your thighs." },
      { label: "Logging it:", text: "enter the weight of one dumbbell, not both added up." },
    ],
  },
  "machine-shoulder-press": {
    setup: [
      "Set the seat so the handles are level with your shoulders or a little higher.",
      "Sit with your back against the pad and both feet flat.",
      "Hold the handles with straight wrists, elbows a little in front of you.",
    ],
    move: [
      "Push the handles up until your arms are almost straight.",
      "Lower them slowly until your hands are back near your shoulders.",
      "Start the next rep before the weights touch down.",
    ],
    mistakes: [
      { name: "Lower back arches off the pad", fix: "use less weight and tighten your stomach, as if someone were about to poke it." },
      { name: "Shoulders creep up to your ears", fix: "draw them down before each rep." },
      { name: "Starting too low", fix: "raise the machine's start, or lower the seat, if the bottom pinches your shoulders." },
    ],
    notes: [
    ],
  },
  "reverse-pec-deck": {
    setup: [
      "Move the arms of the machine to the setting for the back of the shoulder. On most machines that's all the way forward, in front of the pad.",
      "Set the seat so your arms are level with the floor when you hold the handles.",
      "Sit facing the pad with your chest against it and your feet flat.",
      "Hold the handles with your palms facing each other and your elbows slightly bent.",
    ],
    move: [
      "Open your arms out and back in a wide curve until they're in line with your shoulders.",
      "Pause for a moment.",
      "Let them come forward slowly.",
    ],
    mistakes: [
      { name: "Using too much weight", fix: "go light. If you have to jerk it, your bigger back muscles are taking over." },
      { name: "Shoulders creep up to your ears", fix: "draw them down before each rep." },
      { name: "Chest comes off the pad", fix: "stay against it and use less weight." },
    ],
    notes: [
    ],
  },
  "db-curl": {
    setup: [
      "Stand tall with a dumbbell in each hand, arms straight by your sides, palms facing forward.",
      "Put your feet about shoulder width, with your knees soft.",
      "Keep your elbows close to your sides.",
    ],
    move: [
      "Curl the dumbbells up toward your shoulders. Only your forearms move.",
      "Squeeze for a moment.",
      "Lower them slowly until your arms are straight.",
    ],
    mistakes: [
      { name: "Swinging or leaning back", fix: "use less weight. If your body has to help, it's too heavy." },
      { name: "Elbows drift forward", fix: "bring them back to your sides before each rep." },
      { name: "Stopping halfway down", fix: "straighten your arms every time." },
    ],
    notes: [
      { label: "Easier on your wrists:", text: "Dumbbell Hammer Curls, with your palms facing each other." },
      { label: "Logging it:", text: "enter the weight of one dumbbell, not both added up. If you go one arm at a time, one rep is both arms." },
    ],
  },
  "cable-curl": {
    setup: [
      "Set the pulley (the wheel the cable runs through) at the bottom, with a short straight bar.",
      "Hold the bar with your palms up, hands about shoulder width.",
      "Take a small step back, so the cable stays tight with your arms straight.",
      "Stand tall with your elbows by your sides.",
    ],
    move: [
      "Curl the bar up toward your shoulders. Only your forearms move.",
      "Squeeze for a moment.",
      "Lower it slowly until your arms are straight. Stop before the weights touch down.",
    ],
    mistakes: [
      { name: "Leaning back", fix: "use less weight and stand still." },
      { name: "Elbows drift forward or out", fix: "keep them by your sides." },
      { name: "Letting it drop", fix: "take the way down slowly. The cable keeps working your arms there." },
    ],
    notes: [
      { label: "Easier on your wrists:", text: "use a bar with bends in it, if your gym has one for the cables." },
    ],
  },
  "front-squat": {
    setup: [
      "Set the bar a little below shoulder height. Set the safety bars, the two side bars that catch the bar, just below your lowest point.",
      "Face the bar and hold it just outside your shoulders. Step in and lift your elbows high in front, so the bar rests on the front of your shoulders. Your fingers only keep it in place.",
      "Stand up to lift it off, then take one or two small steps back.",
      "Feet about shoulder width, toes turned out a little.",
    ],
    move: [
      "Tighten your stomach, as if someone were about to poke it.",
      "Bend your hips and knees together and sit straight down, with your elbows high.",
      "Go down until your thighs are about level with the floor. Stop higher if your back rounds or your heels lift.",
      "Push the floor away and stand up. Keep your elbows up.",
      "After the last rep, walk forward until the bar touches the rack, then bend your knees to set it in the hooks.",
    ],
    mistakes: [
      { name: "Elbows drop", fix: "lift them. If they drop, the bar rolls forward." },
      { name: "Heels lift", fix: "don't go as deep. Shoes with a firm, raised heel help too." },
      { name: "Knees cave in", fix: "push them out, in line with your toes." },
    ],
    notes: [
      { label: "If you get stuck:", text: "squat back down until the safety bars hold the weight, then step back from under it." },
      { label: "Easier:", text: "the Goblet Squat. It's also the one to do if this hurts your wrists." },
      { label: "How heavy:", text: "less than your back squat." },
    ],
  },
  "hack-squat": {
    setup: [
      "Stand on the foot plate with your back flat on the pad and your shoulders under the shoulder pads.",
      "Put your feet about shoulder width, toes turned out a little.",
      "Set the safety stops, if the machine has them, just below your lowest point.",
      "Straighten your legs almost all the way and release the safety handles.",
    ],
    move: [
      "Bend your knees and lower yourself slowly, until your thighs are about level with the foot plate.",
      "Push through your whole foot until your legs are almost straight.",
      "After the last rep, lock the safety handles before you step out.",
    ],
    mistakes: [
      { name: "Locking your knees at the top", fix: "stop with a small bend." },
      { name: "Lower back comes off the pad", fix: "don't go as deep." },
      { name: "Heels lift", fix: "move your feet a little higher on the plate." },
      { name: "Knees cave in", fix: "push them out, in line with your toes." },
    ],
    notes: [
      { label: "If you get stuck:", text: "lower yourself onto the safety stops, then step out." },
      { label: "Stop if", text: "your knees hurt." },
    ],
  },
  "db-reverse-lunge": {
    setup: [
      "Stand tall with a dumbbell in each hand at your sides.",
      "Put your feet about hip width.",
    ],
    move: [
      "Take a long step straight back and land on the ball of that foot.",
      "Bend both knees and lower yourself straight down, until your back knee is just above the floor.",
      "Push through your whole front foot and bring your back foot home.",
      "Do all your reps on one leg, then switch.",
    ],
    mistakes: [
      { name: "Feet in one line, like on a tightrope", fix: "step back at hip width. You'll wobble less." },
      { name: "Pushing off your back foot", fix: "keep your weight on the front leg." },
      { name: "Leaning forward", fix: "lift your chest and use lighter dumbbells." },
    ],
    notes: [
      { label: "Easier:", text: "do them without dumbbells, or hold on to something with one hand." },
      { label: "Logging it:", text: "enter the weight of one dumbbell. One set is both legs, so enter the reps for one." },
      { label: "Stop if", text: "your knees hurt." },
    ],
  },
  "cable-glute-kickback": {
    setup: [
      "Set the pulley (the wheel the cable runs through) at the bottom. Fasten an ankle strap to it and around one ankle.",
      "Face the machine and hold on to it.",
      "Take a small step back, bend your standing knee a little and lean forward from your hips. Keep your back flat.",
    ],
    move: [
      "Push your leg straight back, as far as you can without arching your back.",
      "Squeeze your glutes (your backside) for a moment.",
      "Bring your leg back slowly.",
      "Do all your reps on one leg, then switch.",
    ],
    mistakes: [
      { name: "Lower back arches", fix: "don't kick as far, and tighten your stomach, as if someone were about to poke it." },
      { name: "Swinging your leg", fix: "use less weight and go slower." },
      { name: "Hips turn to the side", fix: "keep both hips facing the machine." },
    ],
    notes: [
      { label: "Logging it:", text: "one set is both legs. Enter the reps for one." },
    ],
  },
  "leg-press-calf-raise": {
    setup: [
      "Set the safety stops, if the machine has them, so they catch the platform if your feet slip. Sit with your back and hips against the pad.",
      "Push the platform up until your legs are almost straight. Keep the safety handles locked if your machine lets you move with them on.",
      "Slide your feet down until only the balls of your feet are on the bottom edge, heels hanging off.",
    ],
    move: [
      "Let your toes come toward you slowly, until you feel a stretch in your calves.",
      "Push the platform away with the balls of your feet, as far as you can.",
      "Hold for a moment.",
      "After the last rep, put your whole feet back on the platform, then lock the safety handles.",
    ],
    mistakes: [
      { name: "Locking your knees", fix: "keep a small bend the whole time." },
      { name: "Bending your knees to help", fix: "only your ankles move." },
      { name: "Feet slip", fix: "wear shoes with grip and move your feet a little higher." },
    ],
    notes: [
      { label: "How heavy:", text: "much less than your leg press. Start light until your feet feel secure." },
    ],
  },
  "plank": {
    setup: [
      "Lie face down with your elbows right under your shoulders, forearms pointing forward and palms down.",
      "Straighten your legs and tuck your toes under.",
    ],
    move: [
      "Lift your body until it makes one straight line from your head to your heels.",
      "Tighten your stomach, as if someone were about to poke it, and squeeze your glutes (your backside).",
      "Look at the floor, so your neck stays in line with your back.",
      "Hold until your time is up.",
      "End the set when your form slips, even if there's time left.",
    ],
    mistakes: [
      { name: "Hips sag", fix: "squeeze your glutes harder. If they still sag, end the set." },
      { name: "Hips too high", fix: "lower them until you're back in one line." },
      { name: "Shoulders creep up to your ears", fix: "draw them down and keep them right over your elbows." },
    ],
    notes: [
      { label: "Easier:", text: "rest your knees on the floor and keep one line from your head to your knees." },
      { label: "Harder:", text: "lift one foot a little off the floor, and switch feet halfway." },
      { label: "Stop if", text: "your lower back hurts." },
    ],
  },
  "side-plank": {
    setup: [
      "Lie on your side with your legs straight and one foot on top of the other.",
      "Put your elbow right under your shoulder, with your forearm on the floor pointing away from you.",
    ],
    move: [
      "Tighten your stomach, as if someone were about to poke it, and lift your hips.",
      "Make one straight line from your head to your feet.",
      "Hold. If you're new, 15 to 20 seconds is a good start.",
      "End the set when your hips drop, then do the other side.",
    ],
    mistakes: [
      { name: "Hips sag", fix: "push them up. If they won't stay up, the set is over." },
      { name: "Chest rolls toward the floor", fix: "keep one shoulder right above the other." },
      { name: "Elbow too far away", fix: "bring it right under your shoulder." },
    ],
    notes: [
      { label: "Easier:", text: "bend your knees and rest on your lower knee, or put your top foot on the floor in front of the other one." },
      { label: "Logging it:", text: "hold both sides for the same time. Enter the time of your weaker side." },
      { label: "Stop if", text: "your shoulder hurts." },
    ],
  },
};

const BREATHING = {
  title: "How to breathe",
  line: "Breathe out on the hard part.",   // on the warm-up; the title after it is the link
  lead: "Breathe out on the hard part, breathe in on the easy part, and don't hold your breath.",
  sections: [
    {
      title: "On every rep",
      steps: [
        "Breathe out while you push, pull, lift or stand up.",
        "Breathe in while the weight goes back.",
        "If you lose track, count your reps out loud. You can't hold your breath while you talk.",
      ],
    },
    {
      title: "What that looks like",
      items: [
        { name: "Squat or deadlift", text: "out as you stand up, in as you go down." },
        { name: "Bench press or push-up", text: "out as you push, in as you lower." },
        { name: "Pulldown or row", text: "out as you pull, in as the weight goes back." },
      ],
    },
    {
      title: "Holds and carries",
      text: [
        "Planks, hangs and carries have no easy part. Take steady breaths the whole time.",
      ],
    },
    {
      title: "What \"brace\" means",
      text: [
        "Tighten your stomach, as if someone were about to poke it, and keep breathing while you do.",
      ],
    },
    {
      title: "Why not hold it?",
      text: [
        "Holding your breath during a hard effort can push your blood pressure up sharply. It can also make you light-headed.",
        "You may see experienced lifters take a deep breath and hold it through the hardest part of a very heavy squat or deadlift. It stiffens their middle and supports their back. You don't need it to get strong with FORGE.",
      ],
    },
    {
      title: "Don't try that, unless your doctor says it's OK, if you:",
      box: true,
      bullets: [
        "have high blood pressure",
        "have a heart condition or have had a stroke",
        "are pregnant",
        "have a hernia or had stomach surgery recently",
        "have glaucoma or eye disease from diabetes",
      ],
      after: "If any of these is you, ask your doctor before you lift heavy at all.",
    },
    {
      title: "Stop if you feel dizzy or light-headed.",
      box: true,
      text: [
        "Put the weight down, sit, and breathe normally. If you have chest pain or pressure, or you faint or nearly faint, stop and call emergency services right away.",
      ],
    },
  ],
};
