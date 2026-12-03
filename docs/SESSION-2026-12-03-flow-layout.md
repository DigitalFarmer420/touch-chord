# Session, 3 Dec 2026

Notes from Vinh Do's call. The rules themselves are in [FLOW_LAYOUT.md](FLOW_LAYOUT.md).

## 1. Flow layout spec decisions

Every button, every selector, every chip, every panel, and the chord grid follows flow layout. The lyric panel is the key panel example. The keyboard grid is the only exception: its key positions stay fixed. Controls in one row share one height. Blocks that cannot share a vertical band stack in document flow. 1024-wide iPad landscape is a required test size. It is Vinh's primary screen, and it is the size where things break.

## 2. Vocabulary

Examples are from the Expert screen.

- **Chip.** The Now chip shows the current chord and its notes. The chord-grid chips are the pads in the grid.
- **Select / combo box.** The E major key select, the song or progression select, and the Piano / Guitar select.
- **Button.** Play, Stop / Next, and Sustain.
- **Toggle button.** Song | Progressions, and Lock.

## 3. Bugs found

(a) `css/look.css` line 50, `html.expert:where(:not(.kv)) .now-card #tones`, forces `font-size: 12px !important`. Line 49, `#symbol`, forces `38px !important`. look.css loads last, so those win over `css/expert.css` line 207 (`html.expert.lay-pad-port #tones` at 14px, and `#symbol` at 40px in portrait). Landscape symbol sizes in expert.css are 30px and 34px, and they lose the same way. The Now label is 9px on iPad landscape because there is no larger landscape label rule. Portrait gets 12px from expert.css line 207. That 9px is not a look.css override.

(b) Play and Next do not match the lyric panel height in the same row. Plan item only. Not implemented.

(c) On a real iPad, full-screen Safari at 1024 wide: lyric text is clipped near the chord area, and the Now chip is wider than the left column with tiny text. A floating window about 780 wide looks correct. Headless Chromium does not reproduce it. Both sizes are `lay-pad-land`, so it is not a media-query threshold. Still under investigation.

(d) Vinh also reports the Now chip row and the Sustain row are close in width but not equal. Not measured yet.

## 4. Proposed fixes

Give the Now row and the Sustain row one shared grid, so both use the same column tracks. Make Play and Next the same height as the lyric panel. Review the Now font override in look.css: add iPad sizes after line 50, or drop the generic 12px and 38px.

**To do, not yet applied.** Make the Now chip's chord, notes, and label fluid by tying them to the lyric line heights `--x-lh1` and `--x-lh2`. Those come from the song-card row `--x-src-h` (`min(25px, (var(--x-src-h) - 25px) * 25 / 65)` and the 20/65 pair). The current lyric line is `calc(var(--x-lh1) * 23 / 25)`. There is no container query. That replaces the fixed sizes in `css/look.css` lines 49–50 and `css/expert.css` lines 204–208, so the Now chip and the lyric text track together as the window resizes.

## 5. Chord grid

`#suggest.ss` is `display: grid`, sized from the space it is given (`height: 100%`, equal `1fr` rows). Chips are `position: relative` and sit in named grid cells from `js/ui/songgrid.js`. They are not absolutely positioned. At 1024 they scale instead of wrapping. Rewriting that container is Crash's PR #116.

## 6. Open item

No height breakpoint in the CSS was found that changes the Now chip or its font sizes. The full-screen 1024 versus the 780 window still looks device-specific and is being reproduced. A real-iPad screenshot with `?diag=1` on the address is needed.

## 7. Responsive font sizing

Vinh's direction: font sizes should grow with the window, not switch at fixed breakpoints.

Measured in the code today: the lyric text already scales with the measured panel height, about 19.5px at 1024×668 up to 23px at 1180×820. The Now chip does not. It is fixed for the whole iPad landscape size class: chord 38px, notes 12px, label 9px, from 780 wide through 1180 wide.

**To do, not yet applied.** Tie the Now chip's chord, notes, and label to the same `--x-lh1` / `--x-lh2` line heights the lyric text already uses (derived from `--x-src-h`, not a container query), instead of the fixed sizes in `css/look.css` lines 49–50 and `css/expert.css` lines 204–208.

Open hypothesis, not confirmed: the oversized Now box with tiny text on the full-screen iPad (absent in a ~780 wide floating window, and not reproducible in headless Chromium) may be a size measured at load that is not measured again on resize. To confirm, a real-iPad screenshot with `?diag=1`. The readout shows the size class, the viewport, and zoom. It does not show `devicePixelRatio` or `visualViewport.scale`. Adding those two lines is a small follow-up.
