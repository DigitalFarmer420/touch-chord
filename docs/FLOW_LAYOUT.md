# Flow layout

Plain rules for the screen. Panels size from the measured space, and nothing overflows its panel or the screen. The page does not scroll.

## 1. Core principle

Every button, every selector, every chip, every panel, and the chord grid follows flow layout. The lyric panel is the key panel example: its height comes from the measured row, and its lines stay inside it. A block that should move when the screen changes does not use absolute positioning or a fixed coordinate that lets it land on another block.

## 2. Same-row rule

Controls in one horizontal row share one height. The help button and the play button match the controls beside them. Nothing in the row collides with its neighbour.

- Play and Stop (and Next) buttons are equal in height to the lyric panel in the same row, matching the same-row height rule above. Plan item only: not implemented yet; verify at phone, 1024-wide iPad landscape and laptop widths before changing code.

## 3. Vertical stacking

When two blocks cannot share a vertical band, one follows the other in the flow. The chord chips and the lyric panel are one example: the lyric panel ends, then the chips begin. They do not occupy the same band.

## 4. Breakpoints

Check phone widths, 1024-wide iPad landscape, and laptop widths. 1024 wide is required. The full iPad height is 768. Safari and Chrome chrome leave less, so the check also uses 690, 668, 650 and 600 tall. `tests/ci/flow-layout.spec.mjs` runs those five heights in Chromium and WebKit, for Expert and Simple.

## 5. The one exception

The keyboard grid is the only exception. Its individual key positions are fixed by design. The chord grid is not an exception: it follows flow layout for its container sizing, and the chips flow inside that measured box. When the measured height cannot hold both the keyboard grid and the controls, the keyboard grid gives up height. The controls stay whole.

## Planned fix

**To do, not yet applied.** The Now chip's chord, notes, and label should grow with the window the way the lyric text already does. On iPad landscape the lyric line is `font-size: calc(var(--x-lh1) * 23 / 25)`. `--x-lh1` and `--x-lh2` are derived from the song-card row `--x-src-h` (`min(25px, (var(--x-src-h) - 25px) * 25 / 65)` and the matching 20/65 line). There is no container query. Tie the Now chip to those same line heights so it tracks the lyric text. Today the sizes are fixed per size class: `css/look.css` lines 49–50 (chord 38px, notes 12px) and `css/expert.css` lines 204–208 (label 9px on landscape).
