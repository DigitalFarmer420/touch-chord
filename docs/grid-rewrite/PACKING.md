# Tighter root columns

Vinh's note on the All I Ask render (E major, Expert, 780×360): D, E, F, A and B should each be one column. A light chord may sit below the middle row, and a dark chord above it, when its preferred side is full. G then spills, and needs only two columns.

The short screen was the cause. At 780×360 the grid opens three rows (one above the white keys, the base row, one below). The planner used to spill a second light chord as soon as the row above was taken, even when the row below was empty.

Each root now fills its own column first. Majors take the seats above the middle, minors the seats below. A chord crosses to the free side only when its own side is full. Spill starts after all four seats (or the seats the screen actually opened) are full. Out-of-key roots get their own column first; they share a side column only for chords that do not fit.

## Column counts

The first "after" packed each root into four chord seats and left the middle row empty off the scale. The latest correction makes capacity the number of rows on screen. A column with no white chip uses the middle row. A scale column's capacity is one less, because the white chip takes that row. Spill happens only when a root has more chords than that.

| Song | Viewport | First rewrite | Four-seat pack | Row-count pack |
|---|---|---|---|---|
| All I Ask | 780×360 | 13 | 12 | 12 |
| All I Ask | 360×640 | 11 | 11 | 11 |
| Anh Đã Ổn Hơn | 780×360 | 10 | 7 | 7 |
| Anh Đã Ổn Hơn | 360×640 | 10 | 7 | 7 |

At 780×360 the grid opens three rows. D7 and Dm are two chords of a between-note root, so they stack in that one column, D7 above and Dm on the middle row, with no spill. F, B♭ and B are one chord each and stay in their own columns. G♯ is a scale root with three chords and only two chord seats, so it still uses two columns.

A spill column that sits next to a scale column keeps its middle row empty, so six C chords and six D chords still share the one column between them. A spill that is not beside a white chip, such as a further column on the far left or right, may use the middle row.

The files `*-780x360.png` and `*-360x640.png` in this folder are the after renders. The `.txt` files next to them are the planner dumps of those screens.

The column count did not drop again. D, F, B♭ and B were already one column each. What changed is the stack: at 780×360, D7 sits above Dm on the middle row, with no empty row between them, and neither root spills. F, B♭ and B stay one column. G♯ is a scale root with three chords and only two chord seats on that screen, so G♯ stays on its note and G♯7 with G♯m move to the next column. At 360×640 the grid opens four rows, so those three G♯ chords fit in the one scale column and the count stays 11.

Song chips keep the 3px gap in both directions. The row gap is `row-gap: 3px`. The column gap is 1.5px of margin on each side, so a chip that spans two tracks is not split. `songRowsThatFit` counts the 3px, and the sideways scroll keeps each chip at least 44px wide after that margin. All I Ask at 780×360 measured a 3px gap, equal chip height 51px, and a narrowest chip of 44px. At 360×640 the gap was 3px, equal height 45.3px, narrowest chip 44px. Anh Đã Ổn Hơn measured 51px at 780×360 and 61.3px at 360×640.
