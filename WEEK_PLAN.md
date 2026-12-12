# Touch Chord: week plan (starts Dec 1, 2026)

Written after the Dec 1 discussion with Vinh. Plain language for anyone joining the front end. The design rules this plan protects are in [PRINCIPLES.md](PRINCIPLES.md). This file says **what we build, in what order, and how we know it is done.**

## 1. Headline principles

The details live in `PRINCIPLES.md`. In one line each:

- **The chord engine is pure data in, data out.** Give it a song and a key; it gives back chords. No screen, no sound, no saved state inside it.
- **The grid is a pure renderer.** It draws whatever layout it is handed. It decides nothing about music.
- **Simple equals Expert for chords.** Both show exactly the chord set the song plays. A style never removes a chord. A chord that sounds the same as its white key is that white key, not a second chip.
- **Flow-sized, equal-height chips.** One shared chip height, worked out from the space available. 44px is the smallest chip height and the smallest column width. Side gutters stay closed.
- **Same-root stacking, up to 5 rows.** A column holds as many chords as the grid has open rows. The white chip counts as one in a scale column. A column with no white key uses the middle row, including a spill of two chords. Spill happens only when that root has more chords than that. An out-of-key root first sits, all of its chords together, in free seats of the higher neighbouring scale column, then the lower one, and opens its own column only when no neighbour can hold it. Each different sounding chord has its own chip.
- **Light on top, dark on the bottom.** Light chords stay above the white key. Dark chords stay below it. A chord uses the other side only when its own side is full.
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

- **The D-major 11-chord song ("toidaidot - GREY D", Lofi/Funk, phone landscape).** This one is **not in the repo yet**. Day 1 transcribes it from Vinh's screenshots into `tests/fixtures/songs/` (chord list, key, tempo). Ask Vinh to confirm the chord list. The style-switch trace used an 11-chord D-major test song (C, Dm7, E7, F, Gmaj7, Am7, Cm, Dm, Em7, Fm, Am) built from the screenshots. It is a reconstruction, so treat it as unconfirmed until Vinh checks it.
- **All I Ask (Adele, E major).** Already in the repo as `tests/fixtures/songs/all-i-ask.json`, with `tests/unit/all-i-ask.test.js`.
- Existing fixtures such as `tests/fixtures/upload/anh-v13.json` stay as extra cases.

**Order: chord engine first.** Everything else reads its output.

**Ground rules for the rewrite:**

- Behaviour stays the same on screen until a layer's tests say otherwise. We move code, we don't redesign it in the same step.
- Kids mode does not change. Production releases only on Vinh's word. Web only.
- Each layer lands as small pull requests into `develop`, each with tests and a version bump (when app files change).

## 3. Data pipeline: how a song becomes the screen

Traced from the code on `develop` (version 2026.12.02.1) and written up in plain language. Only file and function names are given, not line numbers (they move). The week-plan issue "Map the current song JSON data pipeline" can start from this.

**The path, in order**

1. Pasted text is cleaned (`aipaste.js`: code fences, curly quotes, trailing commas; `normalize.js`: small JSON repairs).
2. `upload.js` reads it (`upLoadBegin`, `upParseAnswer`, `upCheckSong`), checks it against the schema (`upCheckObj`, `upValidate`), and `validate.js` adds musical warnings.
3. The song is saved to the library (`library.js`, `localStorage`) and a live copy is built (`upBuild` in `upload.js`; `upLoadOne` in `song.js`).
4. Selecting it turns events into steps (`progSet`, `progSync`, `progSteps`, `upSteps`, `upStep`).
5. `progDecorate` in `playback.js` asks the layout engine for a grid plan (`songStackPlan` in `jam.js`) and `songgrid.js` puts the chips on it.
6. Play schedules the steps on the audio clock (`progPlay`, `progTick`, `progSchedule`), and the lyric painters follow the current step.

**Who parses the song JSON.** `upLoadBegin` in `upload.js` is the entry point. Songs arrive in the AI-answer format v1.3. The app stores and plays v1.2, so `from13` in `normalize.js` converts one to the other. It expands the section order (`form`) into a flat list of sections. It turns each chord's bar and beat into a `position` and a computed `durationBeats` (the distance to the next chord, and the last chord runs to the end of the bar). It turns a slash `bass` into a slash chord. It turns lyric markers' bar and beat into a `chordIndex`. A missing tempo is worked out from `durationSeconds`, or set to 90.

**Fields the app keeps:**
- `song`: `title`, `artist`, `key` (`tonic`, `mode`), and optionally `album`, `year`, `capo`, `sources`.
- `timing`: `bpm` and `timeSignature`.
- `sections[]`: `id`, `type`, `label`, optional `key`, `repeat`, then `chords[]` (`chord`, `durationBeats`, `confidence`, `alternates`, `borrowed`, `roman`, `position`) and `lyrics[]` (`text`, and `markers[]` of `charIndex` and `chordIndex`).
- `sectionsFull[]`: no longer asked for. An older upload that has it plays this chart in both Simple and Expert.

**Fields that are dropped after load:** `durationSeconds`, `position.startSeconds`, per-section start and end seconds, `timingSource`, `bpmConfidence`. They are checked, or used for the tempo fallback, and then thrown away.

**Where bpm and chord length live.** `upBuild` creates one live object, `shared.U`. It holds `bpm`, `ts` (the time signature), `bpb` (beats per bar), `secs` (the sections of the active chart) and `events[]`. An event is `{ si, ci, rep, dur }`: section, chord, repeat, and `dur`, which is the chord's `durationBeats`. `events` is the flat play order. `songTempo()` in `song.js` is the one accessor for tempo. `upSteps` turns each event into a step with `bars = dur / bpb`, plus the chord, its Roman numeral, its grid column (`hc`) and its mood row. Lock and transpose are applied there too. An unreadable chord holds the one before it.

**How Play reads them.** `progTick` in `playback.js` wakes about every 25 ms and schedules every step that starts in the next 0.12 seconds. A step lasts `bars x bpb x 60 / bpm` seconds. `progSchedule` plays the chord on the audio clock and sets a timer to update the screen at the same moment (current step, name, highlight). The Band takes its tempo from the song if one is selected, else the Play-bar tempo, else `state.bpm`. Playback uses only `durationBeats` and the tempo. Bar and beat positions and seconds are not used for playback.

**How chords reach the grid layout.** `progDecorate` calls `progSteps` to get the steps, then `songGridOn` (true for any loaded song except in Kids), then `songPackRows` in `songgrid.js`. That measures the grid height, asks `songRowsThatFit` how many 44px rows fit (2 to 5), and calls `songStackPlan(steps, fit, key)`. Before seating, a chord whose sounding notes match the white key in its column is left out. The comparison uses the audio's chip placement and does not name a chord, a note, or a song. The plan that comes back has `above`, `below`, `total`, `minorOnTop`, `lanes[]` (row names top to bottom; the scale row `n` is always there) and `cells{}` (one cell per distinct chord that was kept: row, column, and a `stack` number above 0 when a column ran out of rows). `songStackTemplate` turns the lanes into the grid's row sizes, one `minmax(44px, 1fr)` track per lane. `decorateSongGrid` seats a kept chord on a chip, and points a left-out chord at its white key, so Next and the current-chord marker land there. `layoutSongGrid` hides every style chip the song does not play. A chord's column comes from `rootColumn` in `jam.js`, worked out in `upStep`, not in the grid.

**How lyrics sync.** There is no word-level or time-based lyric timing. Sync is by step index. Each lyric line has markers `{ charIndex, chordIndex }`, meaning "when chord number `chordIndex` of this section sounds, the sung word starts at `charIndex`". The current step is `prog.cur` (set by the timer in `progSchedule`, or by Next taps through `magic.pos`) and `upCurStep()` in `song.js` exposes it. `upLyrMap()` in `lyrics.js` builds, once per song, a map from each event to the lyric line to show. The painters all read that map and the current step: `paintLyr2` in `lyrics.js` (classic bar), `paintSimpleLyr` in `songbar.js` (Simple), `paintSrc` in `expert/ui.js` with `songCardRows` in `expert/model.js` (Expert card), and the next-chord cue in `chordcue.js`. For a Full chart with no lyrics of its own, `fullchart.js` re-maps each marker onto the Full chart by matching bar and beat offsets.

**Seven places where tempo, timing or lyrics have more than one owner** (these are what the pipeline issue and the engine extraction should remove):

1. **Tempo has four owners:** `shared.U.bpm` (via `songTempo()`), `state.bpm` / `loop.bpm` in `loop.js` (reset to the style's preset on every style change), `ChordAudio.bpm` in `engine.js` (the Band's fallback), and the fixed `PROG_BAR` (80 BPM, 4/4) in `presets.js` for built-in progressions. With a song loaded they agree because `songTempo()` wins in `progLoopBar`, `progRingSec` and the Band clock. The phrase loop in `loop.js` ignores the song tempo.
2. **Two encodings of one timeline.** Chords carry both `position` (bar, beat, seconds) and `durationBeats`. Playback trusts only the durations. `validate.js` checks gaps and overlaps against `position`. They can disagree; the validator warns and playback follows the durations.
3. **Chord length is worked out in several files:** `normalize.js` (`grid`), `upBuild` (`events[].dur`), `upSteps` (`bars`), `fullchart.js` (`offs`, `at`, `upSecBeats`) and `validate.js`. A fix to "how long is a chord" needs changes in more than one place.
4. **Bar length is computed three ways:** `progLoopBar()`, `progRingSec()` and the Band's own `bpb x 60 / bpm` in `band.js`.
5. **Lyric-line choice is copy-pasted.** "First line with a marker on this chord, else the last line with a marker at or before it" appears in `lyrics.js` (`upLineOf`), `songbar.js` (the one-line bar), `expert/model.js` (`songCardRows`), and twice for Kids (`kids/view.js`, `paintKidsLyr`). Three of these use `upLyrMap`; the one-line bar and Kids do not.
6. **Chart ownership is tracked in several places:** `shared.U.secs`, `shared.U.ver`, the library entry's `ver`, and `chartAt` / `syncChart` in `expert/ui.js`.
7. **The song is stored twice.** The raw song lives in the library entry (`shared.LIB.songs[i].song`) and again in `shared.U.raw`. Picks (`choice`, `reviewed`, `locked`, `liveKey`) live in both and are synced by `upSave`.

Source: the pipeline trace (`/workspace/chord-touch/trace-dec1/03-pipeline.md`), traced on `develop` at 85d3ab1.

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
