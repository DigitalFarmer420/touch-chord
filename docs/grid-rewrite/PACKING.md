# Tighter root columns

Vinh's note on the All I Ask render (E major, Expert, 780×360): D, E, F, A and B should each be one column. A light chord may sit below the middle row, and a dark chord above it, when its preferred side is full. G then spills, and needs only two columns.

The short screen was the cause. At 780×360 the grid opens three rows (one above the white keys, the base row, one below). The planner used to spill a second light chord as soon as the row above was taken, even when the row below was empty.

Each root now fills its own column first. Majors take the seats above the middle, minors the seats below. A chord crosses to the free side only when its own side is full. Spill starts after all four seats (or the seats the screen actually opened) are full. Out-of-key roots get their own column first; they share a side column only for chords that do not fit.

## Column counts

| Song | Viewport | Before | After |
|---|---|---|---|
| All I Ask | 780×360 | 13 | 12 |
| All I Ask | 360×640 | 11 | 11 |
| Anh Đã Ổn Hơn | 780×360 | 10 | 7 |
| Anh Đã Ổn Hơn | 360×640 | 10 | 7 |

At 780×360, All I Ask now keeps D, E (with E/B below), F, A (with A/B below) and B in one column each. G♯ keeps G♯ above and G♯m below, and G♯7 spills into the next column. Two columns for that root.

Anh's pairs (Cm7/Cm9, Fm7/Fm7♭5, Gm7/G7♯9) each share their root column, one on each side of the white row, so the extra spill columns are gone.

The files `*-780x360.png` and `*-360x640.png` in this folder are the after renders. The `.txt` files next to them are the planner dumps of those screens.
