# The store app's storage

Read this before changing `js/disk.js`, adding a new saved key, or changing the shape of anything saved. It carries out the save and restore plan Jonny settled on December 25, 2026. Built December 28, 2026, ahead of Phase 2, and not tried on a real phone yet.

## What it does

`js/app.js` saves through `Store`, and `Store` goes through `Disk` (`js/disk.js`).

- **In the browser** `Disk` is `localStorage`, under the same `forge_` names as before.
- **In the store app** (Capacitor) `Disk` keeps a copy in memory and writes it to files behind the app. The app reads its files before it starts.

| File, in the app's private `forge/` folder | Holds |
|---|---|
| `history-a.forge`, `history-b.forge` | Everything except the open workout, compressed. Two copies, written in turn |
| `workout-a.forge`, `workout-b.forge` | The open workout, plain. Two copies, written in turn |
| `before-format-N-....forge` | The spare copy made before a move to format N |
| `unreadable-....forge` | Damaged files, kept whole. They go along in every backup file |

Each file starts with one readable line: the format number, a save number, when, by which version, and checksums.

## The rules

1. A save only writes over the copy that isn't the good one, then reads it back.
2. The newest copy with a right checksum opens. If both are damaged they are set aside, and FORGE says so.
3. Files from a newer FORGE are never opened or changed. The app says to update.
4. A file that can't be read is not a new phone. FORGE says it can't open and writes nothing.
5. A finished workout is in the history before the open workout is cleared. While the history can't be saved, the finished workout keeps its file, so a new one can't push it out.
6. After Save set, the workout reaches the phone before the screen moves on. If it can't, the Not saved line shows and the workout carries on.
7. A restore is one write: all of it lands, or none.

**Two open copies (v0.69.3)** can only happen in the browser. `Store.seen` and `takeNewer()` guard against it there, and `Store.raw()` reads through `Disk`. In the store app `takeNewer()` does nothing and `endedWorkout` is not written. A finished workout found open at launch is closed by `restoreActiveWorkout()`, in both versions.

**Answers to suggestions (v0.70.3, `answers`)** go in the history file. On the web a full phone drops one without a word. In the store app it waits with the rest of that file, and the Not saved line shows, because nothing else in the history can be saved then either.

**Activities (v0.71, `activities`)** go in the history file too, and work the same way: the sheet closes, the Not saved line shows on a full phone, and it is saved once there is room. The web version says so on the sheet instead.

**The tour (v0.73, `tour`)** plays in the sandbox, so its made-up lifter never reaches the files. Only `tour` is saved, through `Disk` and never straight to `localStorage`. It opens FORGE again on the way in and out, and `openAgain()` waits for the files first. Use it for any reload that comes right after a save.

**When saved data changes shape:** raise `FORMAT`, add a step to `UPGRADES` (it gets one file's data and says which file), and add a test. Never rewrite old data in place without a new format number: the spare copy is only made when the number changes.

**The backup file** has a number of its own, `BACKUP_FORMAT` in `js/app.js`. Raise it only when an older FORGE could misread the file. New extra parts don't need it.

## Screens that show only in the store app

- "I already use FORGE", which opens a backup file and skips setup. It is on whichever screen a new phone sees first (`doorHtml()`): the tour's question (v0.73), setup's first screen, and the screen setup opens on after the tour. Changing phones? tells people to look for it there.
- "Is your phone's own backup on?", once, after the third workout. On means no reminders. Off, or not sure, brings back the 14-day reminder.
- "Changing phones?" in Settings, under Your data.
- The two screens for data that can't be opened (rules 3 and 4).

They reuse the app's own parts, and were looked at in all four looks on Dec 28 (`claude/STYLE_RULES.md`). `tests/storage-looks.spec.js` checks their sizes.

## Left for the Capacitor wrap

- **Packages, each to be approved by Jonny first:** `@capacitor/core`, `@capacitor/cli`, `@capacitor/android`, `@capacitor/ios`, `@capacitor/filesystem`, `@capacitor/share`. No bundler is needed: the app calls them through `Capacitor.Plugins`.
- **Android:** back up only the folder `forge/` (domain `file`), in both rule files (`dataExtractionRules` for Android 12 and up, `fullBackupContent` below it), so browser leftovers don't count toward the size limit. Set `restoreAnyVersion`, which rule 3 makes safe.
- **Privacy page:** the lines on where data lives, where the app loads from and how to delete it describe the web version. They have to change in the same release, and mention the copy in the person's own Google or iCloud account.
- **What's new:** "Quicker updates" (v0.70.4 and v0.70.8) is about the web version. The store app never looks for a release itself (`registerSW()` returns first), so leave those notes out there.
- **The web version needs this too:** the backup file with its date, number and open workout is made in the web version, so this has to ship there before people move over.
- Bump `CACHE_VERSION` and `?v=` again if another release took v115 first.

## What only a real phone can prove

Do them in this order. 1 to 6 need one Android phone, 7 a second one that can be wiped, 8 to 10 an iPhone and TestFlight.

1. **Saves and reopens.** Log two sets, swipe FORGE away, open it. Both sets are there.
2. **Power cut.** Log a set, hold the power button until the phone goes off within a second or two. Turn it on. That set is there, or only that one is missing. (The phone may keep a finished write in memory for a moment. Tests can't show that.)
3. **Speed.** Restore a big history, log a set that is a record, finish the workout. Neither feels slow.
4. **Share menu.** Back up data: the menu opens, the file arrives in Drive and opens again with Restore. Cancel the menu: Last backup doesn't change.
5. **File door.** Delete FORGE, install it, tap I already use FORGE and pick the file from Drive. The number of workouts matches.
6. **The phone's own backup, one phone.** Settings, Google, All services, Backup, Back up now. Delete FORGE, install it from the same test track. The history is back with no setup questions.
7. **Phone swap, Android.** On the old phone: write down the number of workouts, the last one's date, three records, one note, one changed order and the program. Start a workout, save two sets, close FORGE. Back up now, and wait for it to end. Then finish that workout. Wipe the second phone (same or newer Android), sign in with the same account and pick the old phone's backup during setup. Everything on the list matches, there are no setup questions, and the open workout has exactly two sets. Save one more, close and reopen: still there. Wipe again and set up without the backup: FORGE opens empty and offers the file.
8. **TestFlight first, before anything else on iPhone.** Does iCloud bring back a TestFlight app's data? Install from TestFlight, log a workout, Settings, your name, iCloud, iCloud Backup, Back Up Now. Erase the iPhone and restore from that backup, then open FORGE from TestFlight. Apple doesn't say; one developer on Apple's forum says the data is backed up. If it doesn't come back, the swap can only be tested with the App Store version.
9. **Phone swap, iPhone.** Step 7 with iCloud Backup.
10. **Android to iPhone with the file.** Steps 4 and 5 across the two phones.

## Tests

`tests/storage-files.spec.js` (the files alone, the app dying at every point of every save), `tests/storage-app.spec.js` (FORGE on a made-up phone, `tests/store-app.js`), `tests/storage-looks.spec.js` (the store app's screens in all four looks; on a draft pull request it also puts pictures in the log), `tests/storage-web.spec.js` (the browser version).
