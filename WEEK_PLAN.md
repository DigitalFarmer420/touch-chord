# Touch Chord: week plan (starts Dec 1, 2026)

Written after the Dec 1 discussion with Vinh. Plain language for anyone joining the front end. The design rules this plan protects are in [PRINCIPLES.md](PRINCIPLES.md). This file says **what we build, in what order, and how we know it is done.**

## 1. Headline principles

The details live in `PRINCIPLES.md`. In one line each:

- **The chord engine is pure data in, data out.** Give it a song and a key; it gives back chords. No screen, no sound, no saved state inside it.
- **The grid is a pure renderer.** It draws whatever layout it is handed. It decides nothing about music.
- **Simple equals Expert for chords.** Both show exactly the chord set the song plays. A style never removes a chord.
- **Flow-sized, equal-height chips.** One shared chip height, worked out from the space available. Never fixed pixels. 44px is the smallest tap height.
- **Same-root stacking, up to 5 rows.** C and Cm share one column with no gaps. Rows open to the busiest column and stop at 5. Each chord has its own chip.
- **Happy on top, minor on the bottom.** The minor group moves to the top when the song has more minor-side chords.
- **White base chords always visible.** The seven scale chips are never hidden.

## 2. Rewrite strategy

**No new features until the grid matches the principles.** The grid is where recent bugs came from, so it comes first. New instruments, new styles and new screens wait.

We split the app into layers. Each layer has one job, one input shape and one output shape, and a test.

| Layer | Job | Starting point in today's code |
| --- | --- | --- |
| Pure chord engine | Song in, list of chords with roots, qualities, columns, mood, in play order out | `js/songs/jam.js` (`songChordList`, `songBand`, `songMood`, `rootColumn`), `js/songs/presets.js` (`progStep`), `js/songs/song.js` (`upSteps`), `js/theory/` |
| Layout engine | Chords in, a grid plan out: which row and column each chord takes, how many rows, how many columns | `js/songs/jam.js` (`songStackPlan`, `songRowsThatFit`, `pitchColumns`) |
| Instrument modules | Each instrument is data (tuning, shapes) plus one shared renderer | `js/instruments/`, `js/ui/guitar.js`, `js/ui/pads.js` |
| Isolated audio | Takes notes and times; knows nothing about chord theory or the screen | `js/audio/` (already mostly isolated; `unlock.js` imports app state) |
| Style as a thin translation table | A style is a small lookup: chord names per degree plus a sound recipe and a groove | `js/styles.js`, `js/songs/presets.js`, `js/ui/strip.js` (`styleDegreeQual`) |

**Unit tests per module**, using Vinh's screenshot songs as regression fixtures:

- **The D-major 11-chord song ("toidaidot - GREY D", Lofi/Funk, phone landscape).** This one is **not in the repo yet**. Day 1 transcribes it from Vinh's screenshots into `tests/fixtures/songs/` (chord list, key, tempo). Ask Vinh to confirm the chord list. A first reconstruction used in a probe run shows 11 chords: Am, Am7, C, Cm, Dm, Dm7, E7, Em7, F, Fm, Gmaj7 (the labels the grid shows). Treat it as unconfirmed.
- **All I Ask (Adele, E major).** Already in the repo as `tests/fixtures/songs/all-i-ask.json`, with `tests/unit/all-i-ask.test.js`.
- Existing fixtures such as `tests/fixtures/upload/anh-v13.json` stay as extra cases.

**Order: chord engine first.** Everything else reads its output.

**Ground rules for the rewrite:**

- Behaviour stays the same on screen until a layer's tests say otherwise. We move code, we don't redesign it in the same step.
- Kids mode does not change. Production releases only on Vinh's word. Web only.
- Each layer lands as small pull requests into `develop`, each with tests and a version bump (when app files change).

## 3. Data pipeline: how a song becomes the screen

> **PLACEHOLDER: to be filled from `/workspace/chord-touch/trace-dec1/03-pipeline.md`.** That trace had not been written when this file was created. Until it lands, the points below are what we have read in the code. Treat them as preliminary and confirm against the trace.

What we know so far (read in the code, not yet traced end to end):

- **Who parses the song JSON:** the Upload dialog (`js/ui/upload-dialog.js`) passes pasted text through `js/songs/aipaste.js` (cleanup), `js/songs/normalize.js` (repair, and v1.3 to v1.2 shape), then `js/songs/upload.js` (`upValidate` against the schema embedded in `index.html`, `upParseChord` for each chord symbol). `js/songs/validate.js` adds musical warnings.
- **Where tempo and chord timings live:** `upBuild` in `upload.js` copies `timing.bpm` and the time signature into one loaded object (`shared.U`: `bpm`, `bpb`, `ts`) and builds `events`, each with a section index, chord index, repeat and `dur` (beats). Chord duration comes from each chord's `durationBeats`. `songTempo()` in `js/songs/song.js` gives the player the tempo.
- **Where lyrics sync lives:** each lyric line carries `markers` (`charIndex`, `chordIndex`). `js/ui/lyrics.js` maps them to the events; `js/ui/chordcue.js` draws the next-chord cue on the word. `js/songs/fullchart.js` re-maps markers for the Full chart.
- **Storage:** saved songs go to `touchChord.library.v1` in `localStorage` (`js/songs/library.js`). There is no server.

The week-plan issue "Map the current song JSON data pipeline" turns this into a written map.

## 4. Band vision

Where the app is going. Not this week's work, but the layers above are shaped to allow it.

- **Each instrument is its own module** (drums, piano, percussion, strings, and more later). Each module has **one input shape and one output shape**, so a new instrument is a new module, not a change to the others.
- **The timetable is a shared bus.** One timetable of "what plays when" (chords, bars, beats, sections) that every instrument reads from.
- **A style change transcribes the chords.** Switching style re-voices the timetable (for example a swing feel, a different bass pattern, a different comping rhythm). The chord set the song plays stays the same.
- **AI-generated sequences load into the timetable.** An AI drum pattern or bass line is just another input into the same bus, validated against the same shapes the upload contract uses.

## 5. Week plan

| Day | Work | Done when |
| --- | --- | --- |
| **Day 1** | Principles and pipeline map. `PRINCIPLES.md` and this file merged. Map the song JSON pipeline. Transcribe the D-major song fixture. | Pipeline map written; fixture committed; issue 1 closed |
| **Day 2** | **Chord engine with tests.** Extract the pure engine; fixture-based unit tests with Vinh's songs. | Engine module has no DOM or state imports; tests pass on both fixture songs |
| **Day 3** | **Layout engine with tests.** Grid-structure tests: same-root stacking, max 5 rows, happy/minor swap, equal chip heights. | Layout plan tests pass; no gaps in any column; never more than 5 rows |
| **Day 4** | **Instrument and audio split.** Piano and guitar become data plus one shared renderer. Audio takes no theory input. | Audio has no theory or state imports; instrument tables are data |
| **Day 5** | **Style translator and parity check.** Style becomes a thin translation table. A test proves Simple and Expert show the same chord set for each style. | Parity test passes for all styles and both fixtures |
| **Day 6** | **Integration against fixtures.** Run every screenshot fixture as a regression test at the standard viewports. | All fixtures pass in CI at all 9 flow-layout viewports |
| **Day 7** | **Review, then assign temporary front-end bots** one sealed module each, with tests and no overlapping files. | Each module has an owner, a test file, a file list, and no shared files with another module |

**How integration works:** Crash integrates only after a module's tests pass. A bot never merges its own module into `develop` ahead of its tests, and nothing goes to `main` without Vinh's explicit word.

**Standard viewports** for every layout test: 360x640, 384x700, 412x760, 412x915, 780x360, 820x1180, 1180x820, short landscape 780x310, 780x320, 844x390, 915x412, and desktop 1280x800 and 1440x900.
