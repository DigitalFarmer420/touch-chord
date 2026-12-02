# Tighter root columns

Vinh's note on the All I Ask render (E major, Expert, 780×360): D, E, F, A and B should each be one column. A light chord may sit below the middle row, and a dark chord above it, when its preferred side is full. G then spills, and needs only two columns.

The short screen was the cause. At 780×360 the grid opens three rows (one above the white keys, the base row, one below). The planner used to spill a second light chord as soon as the row above was taken, even when the row below was empty.

Each root now fills its own column first. Majors take the seats above the middle, minors the seats below. A chord crosses to the free side only when its own side is full. Spill starts after all four seats (or the seats the screen actually opened) are full. Out-of-key roots get their own column first; they share a side column only for chords that do not fit.

## Column counts

An out-of-key root no longer opens a column when one neighbouring scale column can hold every one of its chords. The higher neighbour is tried first (D joins D#, F joins F#, B♭ joins B). C, below the first scale note, joins C#. Majors take free seats above the white chip and minors take free seats below it. The root moves as a group. Chords already in the scale column stay put. A root gets its own column only when neither neighbour has room for the whole group.

Pitch columns are what the screen draws, including a scale note the song never plays. The earlier row-count pack is the "before" for this change.

| Song | Viewport | Row-count pack | Neighbour seats |
|---|---|---|---|
| All I Ask | 780×360 | 13 pitch / 12 chord | 10 |
| All I Ask | 360×640 | 12 pitch / 11 chord | 8 |
| Anh Đã Ổn Hơn | 780×360 | 7 | 7 |
| Anh Đã Ổn Hơn | 360×640 | 7 | 7 |

At 360×640 the grid opens four rows (`b h n s`). All I Ask then draws eight columns:

1. C# holds C on `b`, C#7 on `h`, the white C#, and C#m on `s`.
2. D# holds D7 on `h`, the white D#, and Dm on `s`.
3. E holds E/B on `b`, E on `h`, and the white E.
4. F# holds F on `h`, the white F#, and F#m on `s`.
5. G stays its own column. G# is already full (G#7, G#, G#m) and F#'s row below is taken by F#m, so Gm cannot join either neighbour.
6. G# holds G#7 on `b`, G# on `h`, the white G#, and G#m on `s`.
7. A holds A/B on `b`, A on `h`, and the white A.
8. B holds B♭/C on `b`, B on `h`, and the white B.

At 780×360 the grid opens three rows, so each scale column has only one seat above and one below. C# is already full, so C keeps its own column. D7 and Dm still join D#. F joins F#. Gm joins G#, whose below seat was freed when G#7 and G#m spilled. B♭/C fits in neither A nor B, so it keeps its own column. G# still needs a spill column, because three chords exceed the two chord seats.

A chord that sits in another root's column keeps the dashed coral outline. That class is `borrowed`, set when the step is outside the key, and it does not depend on which column the chip is drawn in.

A spill column that sits next to a scale column keeps its middle row empty, so six C chords and six D chords still share the one column between them. A spill that is not beside a white chip may use the middle row.

The files `*-780x360.png` and `*-360x640.png` in this folder are the after renders. The `.txt` files next to them are the planner dumps of those screens.

Song chips keep the 3px gap in both directions. The row gap is `row-gap: 3px`. The column gap is 1.5px of margin on each side, so a chip that spans two tracks is not split. `songRowsThatFit` counts the 3px, and the sideways scroll keeps each chip at least 44px wide after that margin. All I Ask at 780×360 measured a 3px gap, equal chip height 51px, and a narrowest chip of 52px. At 360×640 the gap was 3px, equal height 45.3px, narrowest chip 44px. Anh Đã Ổn Hơn measured 51px at 780×360 (narrowest 72.6px) and 61.3px at 360×640 (narrowest 44.7px).
