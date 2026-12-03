# Touch Chord: design principles

Read this first if you are new to the front end. It says what the app is *supposed* to do, in plain language, so you can tell a bug from a choice.

These principles come from decisions by Vinh (the owner). When code and this file disagree, this file is the intent and the code is the bug, unless Vinh says otherwise. The last part of the "Codebase Architecture Overview" section lists the places where we found the code does not yet match.

Words used below:

- **Chord chip**: one tappable button that plays one chord. Also just called "chip".
- **The grid**: the block of chord chips (`#suggest` in `index.html`; code calls it the "strip" or "song grid"). It sits above the piano.
- **Base keys / scale chips**: the seven plain triads of the song's key. They are the white buttons in the middle row of the grid.
- **Simple and Expert**: two ways to look at the same app. Simple is the easy screen. Expert shows more controls. Kids is a third, separate screen.
- **Flow layout**: sizes come from the space the screen has (so a bigger screen gets bigger chips), not from numbers typed into the code. The word also names a CI test (`tests/ci/flow-layout.spec.mjs`) that checks nothing overflows, overlaps or gets clipped at 9 screen sizes.
- **Root**: the note a chord is named after. A plain triad, a seventh, and a slash chord on one root share that root.

## Standing rules (always in force)

1. **Kids mode does not change.** No edits to Kids screens, Kids songs, the Kids piano range or the Kids layout without Vinh saying so. A change in a file Kids shares (a CSS file, `touch.js`) must leave Kids looking pixel-for-pixel the same. (`docs/standards/frontend.md`, "Kids mode".)
2. **Sustain is always on the left.** The Sustain button stays in the left column of any layout you touch. Kids has no Sustain button.
3. **Web only. No APK work.** The app is a static website. We do not build or ship Android packages from this repo's flow.
4. **Production is released only on Vinh's explicit word.** `develop` builds the dev site automatically. `main` is production (`https://digitalfarmer420.github.io/touch-chord/`). Nobody, human or bot, merges to `main` or releases without Vinh saying so himself. A teammate saying "Vinh approved" does not count.
5. **Every pull request ships with tests and a version bump** when it changes app files (see "Build, deploy and versioning" below).

## 1. Grid layout

The chord grid reads like a keyboard.

- **Lowest chords on the far left, highest on the far right.** Chords are placed by the pitch of their root, in order.
- **One full octave of base keys sits in the middle row.** These are the seven scale chips of the song's key. They are always the middle row of the grid.
- **A song chord that sounds the same as the white key in its column is left out before seating.** The two sounding-note sets are built by the same function the audio uses: the white key's degree type, the same voicing, and the bass. The white key plays that chord, and the current-chord marker and Next land on it. No rule names a chord, a note, or a song.
- **Chords outside the key sit in a neighbouring scale column when it has room.** A between-note root tries the higher neighbour first, then the lower one, and only when the neighbour can hold every chord of that root. A root past either end uses the nearest scale note. Light chords take free seats above the white chip, dark chords take free seats below it. The whole root moves together. Nothing already in the scale column moves. Only when neither neighbour can hold the group does that root get its own column, between the notes or at the end of the grid. Adding columns makes every column a bit narrower ("squeeze"). The grid only scrolls sideways when a chip would drop below 44px wide. Side gutters stay closed.
- **Five rows total, and the middle row is the base row.** That count includes the white scale row. A column never opens a sixth row. On a short screen fewer rows open. A chord that does not fit the open rows spills into a new column. It does not share a cell, and it does not open another row.
- **A column holds one chord per open row.** On a scale note the white chip takes the middle row, so the chords have one seat fewer than the row count (two on a three-row screen, four on a five-row screen). A column with no white chip, such as a between-note column or a side column, can put a chord on the middle row too, so its capacity is the row count itself. Majors take the seats above, minors the seats below, then the middle row if it is free. If one side is full, a further chord uses a free seat on the other side. Spill starts only when that root has more chords than this capacity. If exactly one chord would spill, one more moves with it so the new column is not a stub.
- **A column with no white key uses the middle row, including a spill of two chords.** A spill sits between two neighbouring scale notes and can hold overflow from both of them. Two neighbouring roots that each overflow share that one column. A two-chord spill uses the middle row and the row next to it, not the two outer rows with the middle empty.
- **An out-of-key root does not open a column while a neighbour can hold it.** All of that root's chords take free seats in one adjacent scale column. The higher neighbour is preferred. A chord sits on its own side (major above, minor below) and uses an outer row before the middle row. The middle row is used only in a column that has no white chip. The root is never split across two columns, and a chord already seated in the scale column stays where it is. Its own column, when it needs one, holds as many chords as the grid has rows, and the middle row is one of those seats.
- **Similar chords go in the same column.** Chords with the same root line up vertically (see principle 5).

## 2. Mood: happy on top, sad on the bottom

- **Major and happy chords (major, maj7, add9, plain dominant 7) go above the scale row.**
- **Minor, sus and dim chords (and altered tension chords such as b9, #9, b5, #5) go below the scale row.**
- **Brighter, happier (major) chords sit above darker, sadder (minor) chords of the same root.** That holds while the preferred side of the column has room. When that side is full, a further chord of the same root may use a free seat on the other side of the middle row. A larger group of minors still does not move the whole stack.
- Colour follows quality: mint for major, periwinkle for minor, taupe for dominant 7, sus and dim. A chord outside the key keeps its colour but gets a dashed outline.

## 3. Simple and Expert show the same chords

- **When a song is loaded, Simple and Expert show exactly the same chords the song plays.**
- **Simple must not drop chords because they are "out of style".** The style never filters a loaded song's chords. Every chord the song plays is still playable. A chord that sounds the same as its white key is that white key, not a second chip.
- **No wasted gaps.** If there is room, the layout uses it. We do not leave empty half-columns or an unused strip on the right.
- Simple may hide controls Expert has. It may not hide chords.

## 4. Chips: one shared height, from the flow layout

- **Every chord chip in the grid has the same height.** Widths may differ when a name is longer. A column is at least 44px wide and a row is at least 44px tall.
- **That height comes from the space the layout has**, shared evenly between the open rows. It is never a fixed pixel number typed into the code.
- **Identical in Simple and Expert.**
- **44px is the smallest allowed tap height.** If the rows cannot all be at least 44px tall, the layout opens fewer rows or scrolls. It does not shrink chips below 44px.

## 5. Stacking: same-root chords in one column

- **Chords with the same root stack in one column until that column's seats are full.** On a scale note that is one fewer than the open rows, because the white chip takes the middle. On a column with no white chip it is the row count, and the middle row holds a chord. The light chord of that root stays above its dark chord while both sides have room. A light chord can sit below the middle, or a dark chord above it, only to fill a free seat on the other side. Each different sounding chord gets its own chip. Two chords that sound the same are one chip.
- **The middle row is the base row on a scale note.** There it is the white chip. A column with no white key, including a two-chord spill, uses that same row for a chord.
- **Rows open to the busiest column, up to 5, including the base row.** If the busiest column needs 3 or 4 rows, the grid uses 3 or 4, not 5. It never opens a sixth. Two of the five can sit above the middle and two below.
- On a short screen where 5 rows of 44px would not fit, fewer rows open. The open rows are still filled on both sides of the middle before a chord spills. A chord that still does not fit spills into the next column. It does not share a cell.

## 6. White base-chord buttons are always visible

- **The seven scale chips (the white base-chord buttons) are never hidden**, whatever style, mode or song is active, and whatever else is crowded around them.
- **Mood colouring for the other chips shipped with the grid fix** (mint, periwinkle, taupe, dashed for out-of-key).

## 7. iPad controls

- **iPad gets taller Piano / Guitar tab buttons** ("Option 2" from the design review). They are 52px tall with side padding, kept off the screen edge and off the piano keys. They match the larger Octave button.
- **Phones stay as they were.**
- iPad here means the `lay-pad-port` and `lay-pad-land` layouts (width 744 or more and height 600 or more). Desktop windows use the same layouts and scale up with CSS `zoom`.

## 8. Guitar mode on short screens

- **On short screens the guitar diagram panel gets smaller so the chord grid gets more room.**
- **On long screens nothing changes.** The panel keeps its full size.

## 9. Expert tabs: Guitar first, Ukulele later

- **Guitar is the first instrument tab after Piano. Ukulele comes later.** Today the tab strip is Piano | Guitar.
- **Instruments are data.** Each instrument is a profile (tuning, frets, finger limits) plus a table of curated chord shapes. Shapes the table does not have are generated by a search. **One shared renderer draws every instrument's diagram.**
- **Kids is untouched** by any of this.

## 10. Approved diagram additions

These were approved for the guitar diagrams. They are the target, even where not all are finished:

- **The root dot is drawn in the hint yellow** (gold, `#FFC23D`; a darker `#8C620C` on the Day look) so the player can see which note is the chord's root.
- **Shapes have names** ("Open", "E-shape", "A-shape", "D-shape") shown on the card.
- **A sliding barre**: movable shapes carry their barre with them as they move up the neck, and the diagram slides when the fret changes.
- **A chord-shape engine with no screen code**, with CAGED profiles (the five open chord families C, A, G, E and D that every movable shape comes from). It lives in `js/instruments/`, touches no DOM, and has unit tests.

---

# Codebase Architecture Overview

The app is a **static website**. There is no server and no build step. GitHub Pages serves the files exactly as they are in the repo. Everything runs in the browser: songs, chords, sound (Web Audio) and saving (the browser's `localStorage`). "Backend" in our docs means the code that does not draw anything.

Two older notes exist: `ARCHITECTURE.md` (from the v112.3 split, out of date) and `AGENTS.md` plus `docs/standards/frontend.md` and `docs/standards/backend.md` (current, more detail). This section is the one-page map.

## Repo map at a glance

| Where | What is in it |
| --- | --- |
| `index.html` | The page markup, the 17 stylesheet links, the two song-contract JSON blocks and the `main.js` script tag |
| `css/` | 17 plain CSS files, one per screen area. Order in `index.html` is the cascade; `look.css` loads last |
| `js/` | All app code, as ES modules. `js/main.js` loads them all |
| `tests/unit/` | Fast Node tests (57 files) |
| `tests/ci/` | The browser checks that every pull request must pass (smoke and flow layout) |
| `tests/e2e/` | A long browser suite, run only for a `develop` to `main` pull request |
| `tests/fixtures/` | Test data: `songs/all-i-ask.json`, uploaded-song samples in `upload/`, progression lists, AI-paste cases |
| `tools/` | Small Python scripts for versions and the deploy stamp |
| `.github/workflows/` | `pr-checks.yml`, `deploy-web.yml`, `tests.yml` |
| `docs/standards/` | The two written standards docs |
| `sw.js`, `manifest.webmanifest`, `cordova*.js`, `fonts/`, `images/` | Offline cache, install manifest, a Cordova/Capacitor stub for the old Android wrapper, fonts and pictures |

There is **no `data/songs` folder**. Built-in progressions are code (`js/songs/presets.js`). Songs a user adds are JSON the user uploads, kept in the browser. The only song files in the repo are test fixtures.

## Start-up, in order

1. `boot-early.js` runs in the page head before first paint. It sets the text scale, the size class, CSS zoom for big windows, and the early `simple`, `kv` and `kv-lamp` classes so there is no flash.
2. `main.js` imports every module, then calls each module's `boot()` in a fixed order, then its own final boot (apply saved settings, load the first song, maybe show the tour).
3. With `?test=1` in the URL, `test-hooks.js` is loaded and adds `window.__*` helpers for the browser tests. Normal visitors never load it.

## Chord grid renderer and layout engine

Files: `strip.js`, `songgrid.js`, `playback.js`, `jam.js`, `strip.css`, `look.css`, `expert.css`, `simplepad.css`.

- `strip.js` builds the grid for the current key and style: the seven white scale chips plus the style's colour chips, in rows (bright, happy, scale, sad, tension). It owns what a tap on a chip does (`wireStripTap`) and chip labels (`stripLabel`).
- `playback.js` (`progDecorate`) runs after the grid is built. When a song is loaded it calls the song layout; otherwise it places the current progression's chords and numbered badges on the style's own chips.
- `gridplan.js` is the pure planner (no DOM). `songStackPlan` decides which row and column each chord goes in. Before seating, a chord whose sounding notes match the white key in its column is left out. The comparison uses the audio's chip placement and names no chord, note, or song. A column holds one chord per open row, or one fewer when the middle row is the white chip. A column with no white key uses the middle row, including a spill of two chords. Overflow spills into the gap between neighbouring notes only after that root has more chords than that capacity. An out-of-key root first takes free seats in the higher neighbouring scale column, then the lower one, all of its chords together, and opens its own column only when no neighbour can hold the group. `songBand` puts major, maj7, add9 and plain dominant 7 above the scale, and minor, sus, dim and altered tension below. A chord crosses that side only when its own side is full. `songRowsThatFit` counts how many 44px rows fit. `rootColumn` and `pitchColumns` turn pitches into columns. `jam.js` re-exports those functions and still owns jam extras.
- `songgrid.js` is the DOM half. `layoutSongGrid` hides style chips the song does not play (class `ss-off`) and leaves the seven scale chips visible. `decorateSongGrid` seats every kept chord on a chip, and points a chord that sounds the same as its white key at that white key. It also sizes squeezed columns (`sizePitchColumns`) and keeps the playing chord scrolled into view (`revealFocus`). Song chords do not share a cell.
- The CSS in `look.css` turns the row plan into CSS grid tracks. Jam (extra suggested chords beside a song) is coded but switched off (`JAM_IN_SONG = false`).

## Simple vs Expert mode logic

Files: `expert/model.js`, `expert/ui.js`, `ui/layout.js`, `ui/simplesrc.js`, `ui/modesheet.js`, `css/modes.css`, `css/simplepad.css`, `css/simpleday.css`, `css/expert.css`.

- `expert/model.js` is the pure rule book (no DOM). `modeOf` turns saved settings into `kids`, `simple` or `expert`. It also holds the Song | Progressions toggle rules and which chart of a song plays (`chartFor`).
- `expert/ui.js` is the Expert screen. It adds the `expert` class to `<html>` and builds Expert's song card, Now box and controls.
- `layout.js` turns Simple on and off (`state.simple`). `simplesrc.js` is Simple's own Song | Progressions toggle. `modesheet.js` is the mode chip and Settings sheet shared by all three modes.
- **The chord grid itself is the same code in both modes.** `songPackRows` and `decorateSongGrid` do not look at `state.simple`. Simple and Expert differ in what surrounds the grid (controls, lyrics, numerals on chips, CSS rules scoped to `html.simple` or `html.expert`).

## Song loading and progression parsing

Files: `upload.js`, `aipaste.js`, `normalize.js`, `validate.js`, `library.js`, `song.js`, `fullchart.js`, `presets.js`, `proghold.js`, `playalong.js`, `magic.js`, `upload-dialog.js`, `songbar.js`, `lyrics.js`.

- A song arrives as JSON from the Upload dialog (`upload-dialog.js`). The prompt it offers asks an AI for a **Touch Chord Song Contract** (v1.0 to v1.3). `index.html` holds the two schemas.
- `aipaste.js` cleans the paste (code fences, curly quotes, trailing commas). `normalize.js` repairs the JSON and turns a v1.3 answer into the v1.2 shape. `upload.js` checks it against the schema (`upValidate`) and reads each chord symbol (`upParseChord`). `validate.js` then adds musical warnings.
- `upload.js` `upBuild` turns the song into one loaded object (`shared.U`): key, tempo (`bpm`), beats per bar, and a list of events `{ section, chord, repeat, durationBeats }`. `library.js` saves songs under `touchChord.library.v1`.
- `song.js` is the loaded song at run time. `upSteps` turns the events into **steps**, each with a chord, roman numeral, bars, grid column and row. **Lock** (on when a song loads) makes the chords follow the key; the song stays in Simple only while locked.
- `presets.js` holds the built-in progressions as text like `"1 maj|5 maj"`. `progStep` turns one entry into a step. `progSteps` picks between a built-in and the loaded song.
- `fullchart.js` builds the "Full" version of a song that has both a Simple chart and a Full chart. `lyrics.js` and `chordcue.js` draw lyric lines and the next-chord cue from the lyric markers (`charIndex`, `chordIndex`).

## Style system (R&B, Jazz, Lofi, ...) and what a style switch does to loaded chords

Files: `styles.js`, `ui/wire.js`, `songs/playback.js` (`progSync`), `ui/strip.js` (`STRIP_QUAL`, `styleDegreeQual`), `songs/presets.js`, `audio/band.js`, `audio/synths.js`. The styles are Pop, Kids, Jazz, R&B, Ballad, Reggae, Funk, Yoga, Country and Lofi.

- A style is **a sound and groove preset plus a menu of progressions and chord-chip names**. `styles.js` holds the sound recipe (instrument voice, reverb, delay, warmth, default BPM). `presets.js` holds each style's progression menu. `strip.js` holds how each style names the chord on each scale degree (jazz may call ii "m7").
- **A loaded song's chords stay exactly as they are when you switch style.** `progSync` notes that a song was selected and keeps it selected (`wasUp`). The steps still come from the song (`upSteps`), not from the style. The grid then hides style chips the song does not play and shows every song chord. Nothing is remapped, filtered or replaced. A browser run over all nine factory styles, in Simple and Expert, at 780x360 and 820x1180, showed the same 11 song chords every time; only the number of hidden style chips changed (6 to 8). A built-in progression, by contrast, goes back to the new style's first progression, unless Expert's progression lock is on.
- What the style does change: the sound and groove (voice, bass, drums), and the label/appearance of a style chip that matches a song chord exactly. Play song and Next use the song's own tempo (`songTempo`, `progLoopBar`, `progRingSec`), not the style's default BPM.
- Kids is a style name too. Choosing it leaves the grown-up layouts; a loaded song stays picked across Kids (`keep`).

## Piano and guitar instrument modules

Files: piano: `pads.js`, `keyboard.js`, `kbmath.js`, `touch.js`, `keys.js`, `css/keyboard.css`. Guitar: `guitar.js`, `gtrmath.js`, `css/guitar.css`. Shared: `touch.js`, `chordcue.js`.

- **Piano**: `pads.js` draws the keys and reads fingers. `kbmath.js` holds the pure rules (which octave shows, snap-back to the tonic). `keyboard.js` owns the one-octave window. `touch.js` has **no DOM** and is the one sound path every keyboard view uses: finger down, chord spec, sound, lift.
- **Guitar tab** (Expert only): `guitar.js` draws the Now / Next / further cards and strums them. `gtrmath.js` has the pure decisions: which tab is selected (saved as `touchChord.gtrTab.v1`), how many cards each layout shows, diagram marks, whether a key change slides. Kids, Simple and the Piano tab do not use this panel.
- The tab strip today has two tabs: Piano and Guitar. Ukulele has data but no tab (see mismatches).

## Chord-shape engine (instrument profiles, curated and generated shapes)

Files: `profiles.js`, `shapes.js`, `guitar-data.js`, `resolve.js`, `index.js` in `js/instruments/`. No DOM anywhere.

- `profiles.js`: an instrument is an object with tuning, fret count, hand span and finger limit. Guitar (curated) and Ukulele (not yet curated) exist.
- `guitar-data.js` is the musician's shape table: open grips plus movable E-, A- and D-shapes stored relative to the root. `shapes.js` exposes them per instrument (Ukulele has a short seed list).
- `resolve.js` `resolveVoicings(instrument, chord)` returns playable grips, easiest first: a curated open grip, then movable shapes at the lowest fret, then a search of the fretboard when the table has nothing. The lowest note is always the root (or the slash bass). A generated grip never mutes a string in the middle.

## Diagram renderer

File: `guitar.js` (drawing), with `gtrmath.js` (what to draw) and `css/guitar.css`.

- Diagrams are drawn as SVG by one function. It draws the fret grid, string letters, open and muted marks, finger dots with numbers, the barre bar, the fret-number label, and the root dot in gold (`ROOT_COLOR`). The Day look uses a darker gold.
- `diagramModel`, `diagramFrame` and `fretRows` (in `gtrmath.js`) decide how many frets to show and where each mark goes. `fretSlide` decides if the diagram should slide (250ms) when the fret changes.
- Sizing: `growPort` and `tightenPort` fit the diagrams into the panel that is left after the chord grid. A `max-height: 800px` rule in `guitar.css` shortens diagrams on short phones.

## Audio playback and strumming

Files: `audio/engine.js`, `synths.js`, `effects.js`, `band.js`, `bass.js`, `guitar-pluck.js`, `unlock.js`, `index.js`; `loop.js`; `songs/playback.js`; `songs/transport-policy.js`.

- `engine.js` is `ChordAudio`: the one Web Audio context, master chain (volume, limiter, reverb, delay, warmth) and play / morph / stop for chords, with a voice limit. `synths.js` has the voices (piano, e-piano, strings, pad, reed, bell, and per-style voices). `effects.js` has curves and impulse responses.
- `band.js` and `bass.js` are the **Band**: bass and drums per style, scheduled on the audio clock (25ms tick, 100ms ahead). The Band is off at Band 0 and creates no nodes.
- `guitar-pluck.js` makes the strum: a Karplus-Strong plucked string per note, rendered once and cached, then strummed with a shared filter chain. `guitar.js` calls `ChordAudio.strumGuitar`.
- `unlock.js` handles the iOS silent-switch and first-tap unlock. It is the only audio file that imports app state.
- `playback.js` is the **transport**: Play song, pause, resume, stop, the walk through steps, and the `tc:transport` event. `transport-policy.js` holds the pure resume rules. `loop.js` is the separate phrase looper and BPM clock.

## Flow-layout chip sizing

Files: `songgrid.js`, `jam.js`, `look.css`, `expert.css`, `boot-early.js`, `tests/ci/flow-layout.spec.mjs`, `tests/ci/flow-layout.known.json`.

- In song mode the grid's row template is written by `playback.js` from `songStackTemplate(lanes)`: every open row is a track of `minmax(44px, 1fr)`, so all rows share the available height and none is under 44px. That is why every chip has the same height.
- `songRowsThatFit(height, 44, gap)` decides how many rows can be at least 44px tall. `songPackRows` combines that with the busiest column to pick the row count (max 5).
- Columns use `sizePitchColumns`: each is `1fr` and gets a 22px floor only when a chip would drop under 44px wide, at which point the grid scrolls sideways.
- The flow-layout CI test opens Kids, Simple and Expert, song and progressions, piano and guitar, at 360x640, 384x700, 412x760, 412x915, 780x360, 820x1180, 1180x820, 390x844 and 360x780, and fails on any new overflow, overlap or clipped label. Known gaps live in `flow-layout.known.json`.

## iPad vs phone layout branches

Files: `boot-early.js`, `ui/layout.js`, `css/layout.css`, `css/fit.css`, `css/simplepad.css`, `css/expert.css`, `css/guitar.css`, `css/look.css`.

- `window.tcApplySizeClass` (in `boot-early.js`) sets four layout classes on `<html>`: `lay-phone-port`, `lay-phone-land`, `lay-pad-port`, `lay-pad-land`. Width 744+ and height 600+ means "pad". Short landscape screens (height under 500) are "compact" phones.
- Past 1180x820 (landscape) or 820x1180 (portrait) the page scales with CSS `zoom`. Code that measures the screen uses `tcVW` and `tcVH` so numbers stay in page pixels.
- There is no separate iPad code. The same DOM gets different CSS and a few JS checks (`lay-pad-*` / `lay-phone-*`). CSS is the main branch point: for example `songPackRows` applies to all four layouts but `songChordRows` only to phone layouts, and iPad tab buttons are set in `guitar.css` and `expert.css`.

## Build, deploy and versioning

Files: `tools/bump-version.py`, `check-version.py`, `check-bump.py`, `stamp-build.py`, `write-build.py`, `tcversion.py`; `js/version.js`; `.github/workflows/pr-checks.yml`, `deploy-web.yml`, `tests.yml`.

- **Version**: `js/version.js` holds `APP_VERSION` (format `YYYY.MM.DD.N`, a date plus a counter). `bump-version.py --today` sets it everywhere, including the `?v=` tag on every local import, stylesheet and image. `check-version.py` fails if any `?v=` differs.
- **Bump rule**: any pull request that changes app files (`index.html`, `sw.js`, `manifest.webmanifest`, `css/`, `js/`, `fonts/`, `images/`) must raise `APP_VERSION` above its base branch (`check-bump.py`). Docs-only and test-only pull requests do not need a bump.
- **Pull request gate** (`pr-checks.yml`): `unit` (Node tests), `version` (cache tags plus bump), `smoke` (Playwright smoke plus flow layout, 25 minute limit).
- **`develop` to the dev site**: a push to `develop` runs the same gate, then `deploy-web.yml` copies the tree, adds a DEV badge, stamps `BUILD_ID` with the commit, and pushes it to the separate repo `touch-chord-dev`. Pages serves `https://digitalfarmer420.github.io/touch-chord-dev/`.
- **`main` to production**: a push to `main` runs the gate plus a bump check, then publishes through GitHub Pages to `https://digitalfarmer420.github.io/touch-chord/`. Only on Vinh's explicit word.
- `sw.js` (with `offline.js` and `offline-update.js`) is the offline cache. It is keyed to `BUILD_ID`, and a playing transport never lets an update interrupt.
- Never commit a stamped `BUILD_ID`. Unit tests must import with `?v=${APP_VERSION}` read from `version.js`, not a pasted version.

## Other modules worth knowing

- `state.js`: the one `state` object (saved settings), `loop`, and `shared` (values more than one module writes). `settings.js` applies saved settings to the screen. Storage keys include `touchChord.settings.v1`, `touchChord.library.v1`, `touchChord.expert.v1`, `touchChord.gtrTab.v1`.
- `js/theory/`: pure music maths (intervals, spellings, voicings, scale degrees). `index.js` builds `window.Theory`. Several modules (`presets.js`, `strip.js`) use that global rather than importing it.
- `kids.js`, `kids/view.js`, `kids/grid.js`, `kids/range.js`, `songs/kids-songs.js`, `css/kids.css`: the separate Kids screens. Do not touch.
- Help and onboarding: `helpmenu.js`, `tour.js`, `hints.js`, `next.js` (next-chord marks), `progbar.js` (progression picker), `nowbox.js` (current chord name), `look.js` and `lookmath.js` (Auto / Day / Lamp look), `gear.js` (Config menu), `sustain.js`.

## Where the code may differ from the principles above

Every item was read in the code. **Confirmed** means we saw it in the code (and, where noted, ran it). **Suspected** means it looks wrong or unfinished but we did not measure it on a device.

**Confirmed**

1. **A column holds one chord per open row, and an out-of-key root borrows a neighbour before it opens a column.** `songStackPlan` (`gridplan.js`) opens at most 5 rows including the base row (fewer on a short screen, and fewer when the song does not need them). Before seating, a song chord whose sounding notes match the white key in its column is left out; the comparison uses the audio's chip placement and names no chord, note, or song. The white chip counts as one of the seats, so a scale column holds one fewer chord than the row count. Spill starts only when that same root has more chords than that. An out-of-key root (between two notes, or off either end) first seats all of its chords in free seats of one adjacent scale column. It prefers the higher neighbour. Light chords sit above the white chip and dark chords below it. It never splits across two columns and never moves a chord that is already there. It gets its own column only when no neighbour can hold the whole group, and that column can use the middle row. Two neighbouring roots that both overflow share the one gap between them. A column with no white key, including a two-chord spill, uses the middle row. A spill of one chord borrows a second from home. Progression mode (no song loaded) can still share a cell through `placeSongChords`.
2. **Principle 3, "Simple and Expert show the exact same chords", is not true for a song with two charts.** `chartFor` (`expert/model.js`) plays the easy chart in Simple and the Full chart in Expert for songs that carry both (`U.two`). The two charts can contain different chords. Songs with one chart match. We reproduced it by running the app on `tests/fixtures/upload/anh-v13.json`: Expert showed 11 chords (A♭m9, A♭maj7, B♭13, Cm7, Cm9, Dm7♭5, E♭maj7, Fm7, Fm7♭5, G7♯9, Gm7) and Simple showed 8 (A♭, A♭m, B♭, Cm, E♭, Fm, G7, Gm). All I Ask has one chart and showed the same 17 chords in both.
3. **Principle 2, colour and side do not agree for plain dominant 7 chords.** `songBand` puts G7 on the happy side. `songMood` colours it taupe (the "tension" colour), not mint. A dominant 7 therefore sits with the happy chords in tension colour.
4. **Principle 9: there is no Ukulele tab.** `readGtrTab` in `gtrmath.js` only accepts `guitar` or `piano`. The Ukulele profile and a short seed list exist in `instruments/`, but nothing in the UI uses them.
5. **Principle 10, CAGED profiles are partial.** `guitar-data.js` has movable E-, A- and D-shapes. C and G exist only as open grips for specific roots, not as movable shapes. The Ukulele has no movable shapes.
6. **Principle 4, the 44px floor in song mode is the row template and the column floor.** The song row template is `minmax(44px, 1fr)`, and `songRowsThatFit` opens only as many rows as fit at 44px. A column stays at least 44px wide, scrolling when that no longer fits. Side gutters are closed in song mode.
7. **Lock and Simple.** `upInList` (`song.js`) only lists a loaded song in Simple when the song is locked. Lock turns on when a song loads, so this is fine by default. If the player unlocks in Expert and switches to Simple, the song leaves Simple's list.
8. **Style switch: the principle holds (not a mismatch).** Switching style leaves a loaded song's chords untouched. A browser run with an 11-chord D-major test song cycled all nine factory styles in Simple and Expert at 780x360 and 820x1180 and showed the same 11 chips every time. A song step is built from the chord symbol and the key only (`upStep` never reads the style). The style only hides or re-uses its own chips, and changes sound, groove and the default BPM preset. A loaded song keeps its own tempo (checked in code, not by ear). Nothing in the app remaps a song chord into a style's vocabulary (for example C to Cmaj9 in R&B); that would be a new feature.

**Suspected**

9. **Principle 4, fixed pixels may remain in the classic grid Simple uses with no song loaded.** In song mode the rows share space equally. But `strip.css` still defines `--ss-row: 30px` (phone portrait) and `42px` (iPad) and `--ss-strip` of 42 to 72px, and `modes.css` sets `--ss-strip: 48px` for Simple. We confirmed the variables exist; we did not measure whether they size Simple's non-song grid on a device.
10. **Principles 7 and 8 are only partly checked.** We saw the 52px iPad tab buttons (`guitar.css`) and the short-screen guitar rules (`@media (max-height: 800px)`, `growPort`, `tightenPort`). We did not measure whether the iPad tab buttons match the Octave button, or how much room the chord grid gains on a short screen.
11. **Simple and Expert use two separate sets of CSS for song-grid scrolling and sizing** (`look.css` lines for `html.expert ... x-mode-song` versus `html.simple ... song-on`). The row and column plan is shared, but the CSS that sets scrolling and minimum sizes is not, so the two modes can drift apart even though principle 3 and 4 say they must match.
12. **Comment drift**: a comment in `look.css` still says "Simple keeps the grid it already has". It describes the old behaviour and can mislead you.
13. **The iPad Safari chip bug is not reproduced, and CI cannot see it.** Vinh's iPad Safari report could not be reproduced in WebKit on Linux (Playwright's WebKit, which shares Safari's layout engine but is not iPadOS Safari: no iOS toolbar or home indicator, no home-screen mode, no real touch). At 820x1180, 1180x820, 768x1024, 744x1133, 834x1194 and others, in Simple and Expert, WebKit and Chromium gave the same result: all 11 chips of the D-major song the same height (within 0.04px), four rows, no overflow, no clipping. So there is no verified root cause. The repo's flow-layout test (`tests/ci/flow-layout.spec.mjs`) runs in Chromium only, and no CI job covers WebKit, so an iPad-Safari-only regression would pass CI. Top suspects, from code reading only: real-iPad viewport height changing with the Safari toolbar or home-screen safe area (which feeds `songRowsThatFit`), rounding of the fractional CSS `zoom` on 11-inch iPads (1.012), `height: 100% !important` on grid items in older iPadOS, and `:has()` rules on iPadOS older than 15.4. Proposed next step: add a WebKit iPad project to the flow-layout CI test, and ask Vinh for the iPad model, iPadOS version, Safari or home-screen app, and a screenshot. Detail is in the cross-browser trace (`05-ipad-safari-crossbrowser.md`).
14. **Global `Theory`**: modules such as `presets.js` and `strip.js` call `window.Theory` instead of importing the theory modules. It works, but it makes those files hard to unit test without a browser stub (`tests/unit/dom-stub.js`).
