# Testing

Two small apps live in this repository. Both are plain HTML, CSS and JavaScript
with no server, no build step and no dependencies, and both ship as an Android
APK built from the same files.

| App | Open in a browser | Android APK |
|---|---|---|
| **MindReps** — daily brain practice | `mindreps/index.html` | `releases/mindreps-release.apk` |
| **Catch the Potato!** — a silly reflex game | `index.html` | `releases/catch-the-potato-debug.apk` |

---

## MindReps

A daily practice app for mental arithmetic, memory, attention, reasoning,
spatial thinking and words. It has 129 exercises in six areas, plus a mixed
round for each area, and every one has levels that never run out: each exercise is a generator whose difficulty is a formula of the
level (more digits, longer sequences, less time, more distractors).

### What is in it

| Area | Exercises | Examples |
|---|---|---|
| Mental math | 54 | addition to any size, times tables, fractions, percentages, tips, unit conversion, squaring tricks, day of the week for any date |
| Memory | 25 | digit and word spans, block tapping, n-back, matching pairs, names and faces, long numbers, story details, memory palace, next-day recall |
| Attention and speed | 15 | colour-word conflict, flanker arrows, go / no-go, task switching, visual search, symbol coding, wide-view speed, reaction time, object tracking |
| Reasoning | 12 | number series, pattern matrices, syllogisms, ordering, code breaking, balance scales, make-the-target, logic grids |
| Spatial | 12 | mental rotation in 2D and 3D, symmetry, cube counting, paper folding, compass and route following, mirrored clocks |
| Words | 11 | anagrams, missing vowels, word ladders, synonyms and antonyms, letter and category fluency, reading span |

Plus:

- **Daily workout** — one button builds about ten minutes of mixed rounds from
  what is due, what is weakest and what is new. The length is adjustable
  (5 to 20 minutes), and more sets are available after the first.
- **Stars and levels** — 70% correct earns one star, 85% two (and unlocks the
  next level), 95% at a good pace three. A perfect first try skips a level;
  two failed rounds in a row step back one.
- **Fact decks with spaced repetition** — times tables, squares, cubes, powers
  of two, fraction / decimal / percent, primes, alphabet positions, the Major
  system, world capitals, chemical elements, and **My Deck** for your own cards
  in any language. Cards come back just before you would forget them.
- **Lessons** — 55 short cards that teach a technique before you drill it
  (left-to-right addition, squaring numbers ending in 5, chunking, the memory
  palace, and so on). A wrong answer shows the worked steps.
- **Mixed rounds** — every area has a shuffled review of what you have unlocked.
- **Progress** — a practice calendar, accuracy over the last 30 days, stars by
  area, and a weekly check-up (60-second arithmetic sprint, digit span,
  reaction time) so improvement is measured rather than guessed.
- **Streak** — the day rolls over at 03:00; a streak freeze is earned every
  seven days.
- **Backup** — Settings can export all progress as a code and import it again.

Everything is stored on the device. The app never uses the network.

### Why it is built this way

Research on "brain training" is fairly clear that practice makes you better at
the thing you practise and transfers much less than adverts claim. So the core
of the app is the real skills — actual mental arithmetic and actual memory
techniques — and it reports measured speed and accuracy, not a "brain score".
The rest follows the methods with the best evidence: recalling from memory
rather than re-reading, spacing reviews over days, mixing problem types within
a session, keeping difficulty near an 85% success rate, teaching strategies
explicitly, and short daily sessions.

### Install on Android

1. Copy `releases/mindreps-release.apk` to the phone (or download it there).
2. Open it and allow installing from that source when Android asks.

The app needs Android 6.0 or newer. It asks for no permissions beyond
vibration, and it works offline.

There are two builds of the same app, and they differ only in the signing key:

| File | Signed with | Use it for |
|---|---|---|
| `releases/mindreps-release.apk` | a private release key that is not in this repository | everyday use |
| `releases/mindreps-debug.apk` | the debug key committed in this repository | development builds anyone can reproduce |

Android installs an update only over an app signed with the same key. A newer
release APK installs over an older release APK and keeps your progress, and the
same goes for debug over debug. To switch from one build to the other, uninstall
the first. Uninstalling deletes the app's progress, so export a backup code
first (More, Settings, Backup) and import it afterwards.

### Run in a browser

Open `mindreps/index.html`. It runs straight from the file system. Progress is
kept in that browser's local storage.

### Tests

```bash
cd mindreps
node --test tests/*.test.js     # generators, scheduler, storage (Node 18+)
node tests/e2e.js /tmp/shots    # plays every exercise in Chromium (needs Playwright)
node tests/taps.js              # taps every exercise's controls with real pointer events
```

The unit tests check each generator's answers against an independent solver at
many levels and seeds. The browser test plays every exercise once perfectly and
once badly, runs a full workout, reloads, and moves the clock forward to check
streaks and reviews. The tap test opens every exercise and presses its controls
at random with real pointer events, failing if any handler throws.

### Rebuild the APK

```bash
sudo apt-get install aapt android-sdk-build-tools apksigner zipalign \
     dalvik-exchange android-sdk-platform-23 default-jdk-headless zip
cd mindreps && ./build_apk.sh    # writes releases/mindreps-debug.apk

# release build, signed with your own private key
MINDREPS_KEYSTORE=/path/to/mindreps-release.keystore \
MINDREPS_KEYSTORE_PASS='...' \
./build_apk.sh release           # writes releases/mindreps-release.apk
```

There is no Gradle project. The script copies the web app into the APK's
assets, compiles one small Java class that hosts it in a WebView, and signs the
result.

**About the signing keys.** `mindreps/android/debug.keystore` is committed on
purpose so that every debug build has the same signature and installs over the
previous one. This repository is public, so that key is public too. It is a
throwaway key: do not reuse it, and do not treat an APK signed with it as proof
of where the APK came from.

The release key is private and must stay out of the repository. Its certificate
has the SHA-256 fingerprint
`b133337789dc626006fd36d4316866b0e201cc14f1575f776cbb341004f90d30`, which
`apksigner verify --print-certs releases/mindreps-release.apk` should show.
Whoever holds that keystore and its password is the only one who can publish an
update that installs over the release build, so keep a copy somewhere safe. If
it is lost, a new key means uninstalling and reinstalling the app.

The release APK is for installing directly. It is not a Play Store upload,
which needs an app bundle, a newer target API level and a developer account.

### Adding another language

All interface text goes through one function (`MR.t`) and all word material
lives in `mindreps/js/content/words.js`, so a new language is a string table
plus a replacement word pack. Layout uses logical CSS properties and numbers
are pinned left-to-right, so right-to-left scripts are accounted for. Only
English ships today.

### Third-party material

The English dictionary is derived from SCOWL. See `mindreps/THIRD-PARTY.md`.

---

## Catch the Potato! 🥔

A silly browser game where a panicky potato desperately tries to escape your mouse cursor.

### How to Play

Open `index.html` in any modern browser — no server, no build step, no dependencies.

- Move your mouse near the potato and it will **flee in a panic** 😱
- **Click** the potato to catch it
- Each catch makes it faster and more chaotic
- You have **30 seconds** — how many can you catch?

### Features

- Physics-based evasion with panic wobble and fake-out moves
- Escalating difficulty with speed multiplier
- Particle effects and floating catch messages
- Silly rating system at the end
- Works on touch screens too

To rebuild its APK, run `./build_apk.sh` in the repository root.
