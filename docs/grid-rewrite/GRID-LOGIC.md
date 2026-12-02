# Song grid logic

This is the only description of how a loaded song is packed into columns. Song mode in Simple and Expert both follow it. Kids mode does not. Progression mode (no song loaded) does not: it may still share a cell.

The screen draws the plan. It does not invent columns. Sustain stays on the left of the screen, outside the grid.

## 1. What goes in, what comes out

In: each distinct chord, with its root, its quality, its bass if it is a slash chord, and the pitch column of its root. The same chord played again, in another bar or another section, is one chip. A chord with no root is not placed.

Out: columns from left to right, and the row of every chip. Every chord is in exactly one cell. No two chips share a cell.

Pitch columns are one octave, low to high, by pitch class. In E major the seven white keys run C♯ D♯ E F♯ G♯ A B, not E F♯ G♯ A B C♯ D♯. The higher neighbour is the white key immediately to the right. The lower neighbour is the one immediately to the left. The row does not wrap: C is not next to B.

A slash chord belongs to its root. E/B and A/B are E and A. B♭/C is B♭.

Light chords sit above the white key: major, maj7, add9, and a plain dominant 7. Dark chords sit below it: minor, sus, dim, and altered tension (♭9, ♯9, ♭5, ♯5). A plain 7 is light even though its colour is taupe. A 13 with no altered tone is light. ♯9 is dark.

An out-of-key chip keeps the dashed coral outline, including when it sits in another root's column.

## 2. Rows and seats

The screen opens at most five rows, and never a sixth. The middle row is the white-key row, called the base row. Short screens open fewer.

| Screen | Rows, top to bottom | Seats above | Seats below |
|---|---|---|---|
| Two rows | h, base | 1 | 0 |
| Three rows (780×360 and the other phone landscapes) | h, base, s | 1 | 1 |
| Four rows (phone portrait, about 360×640) | b, h, base, s | 2 | 1 |
| Five rows (a tall phone or a tablet) | b, h, base, s, t | 2 | 2 |

Closest to the white key comes first: h, then b, above; s, then t, below.

A row that no chord uses is not opened, even when the screen could fit it.

A scale column's white chip uses one seat, so its chord capacity is one less than the row count (2, 3, or 4). A column with no white chip holds one chord per open row, and the base row is a chord seat there.

## 3. The steps, in order

**Step 1. Scale columns.** Each scale root is packed into its own white-key column. Nothing else is in that column yet.

Within the light chords, and within the dark chords, the earlier chord in the song sits closer to the white key.

1. Light chords take free seats above.
2. Dark chords take free seats below.
3. A light chord that no longer fits above takes a free seat below.
4. A dark chord that no longer fits below takes a free seat above.
5. Anything still left is the overflow.

If the overflow is exactly one chord, and the home column still has two or more chords, the chord furthest from the white key moves over with it. The spill is then a pair. The home column is not unpacked any further.

**Step 2. Spill columns.** Overflow of a scale root goes to a new column in the gap beside that white key. An even scale slot spills to the right, an odd scale slot spills to the left, so the two roots that share a gap use one spill column: the higher root's chords above the empty base row, the lower root's chords below it. That base row stays empty because the column sits next to a white key. A further spill that is not beside a white key (another column on the far left or far right) may put a chord on the base row.

**Step 3. Out-of-key roots, after the scale packing is finished.** Group them by root. Walk them from left to right. Roots that share the far-left pile are taken nearest the scale first; the far-right pile is taken nearest the scale first.

For each root, try the higher neighbouring white-key column, then the lower one. A root left of every white key has only the leftmost white key (C joins C♯). A root right of every white key has only the rightmost (no wrap to C).

The whole root moves, or none of it does. Count free chord seats in that column, above and below together. The white key is not a free seat. Chords already there stay. If the root's count is less than or equal to the free seats, it joins:

1. Light chords take the free seats above, closest first.
2. Dark chords take the free seats below, closest first.
3. What remains uses a free seat on the other side.

If neither neighbour can hold the whole root, it keeps its own column at its own pitch (step 4). A neighbour is never given part of the root.

**Step 4. An out-of-key column of its own.** Capacity is the row count, because there is no white chip. Same fill as step 1, and the base row is used once both sides have a chord, so the stack has no hole. Overflow spills the same way as step 2. Several roots that all missed the end white key each keep their own column, nearer roots closer to the scale.

**Step 5. Drop empty columns.** A column with no chip at all is removed, and the columns close up. This includes a between-note slot whose chords have all moved into a neighbour. A white key with no song chord stays: the white chip is a chip. An empty cell inside a column is allowed. An empty column is not.

## 4. After the plan

Chips in a column are the same height. The gap between chips is 3px in both directions. The sideways gap is 1.5px of margin on each chip, so a chip that spans two tracks is not split. A column is at least 44px wide. The grid scrolls sideways only when the columns, at 44px plus the 3px gap, are wider than the grid. Kids is untouched.

## 5. Worked examples

Seats are top to bottom. `base` is the white key. These are computed from the steps above, not from the current code. The current screen still has the empty column and the separate B♭ column; this is the layout those bugs should become.

Out-of-key chords are marked with a star. They keep the dashed outline.

### All I Ask, E major, three rows

C♯ is already full (C♯7 and C♯m), so C keeps the left column. D♯ is empty, so D7 and Dm take it. F takes F♯'s free seat above. G♯'s spill took G♯m, which frees the seat below G♯, so Gm takes it. B has one free seat, so B♭/C takes it, under the white key. Nothing is left at D, F, G, or B♭, so there is no blank column between C♯ and D♯.

Nine columns.

| | h | base | s |
|---|---|---|---|
| C* | C* | | |
| C♯ | C♯7 | base | C♯m |
| D♯ | D7* | base | Dm* |
| E | E | base | E/B |
| F♯ | F* | base | F♯m |
| G♯ | G♯ | base | Gm* |
| spill | G♯7 | | G♯m |
| A | A | base | A/B |
| B | B | base | B♭/C* |

### All I Ask, four rows

C♯ has a free seat above, so C joins it. G♯ is exactly full, so Gm cannot join it. F♯ still has an outer seat above after F takes h, so Gm crosses onto that seat. B has a free seat above, so B♭/C takes it (its own side, not the dark side).

Seven columns. No own column for C, D, F, G, or B♭.

| | b | h | base | s |
|---|---|---|---|---|
| C♯ | C* | C♯7 | base | C♯m |
| D♯ | | D7* | base | Dm* |
| E | E/B | E | base | |
| F♯ | Gm* | F* | base | F♯m |
| G♯ | G♯7 | G♯ | base | G♯m |
| A | A/B | A | base | |
| B | B♭/C* | B | base | |

### All I Ask, five rows

G♯ now has a second seat below, so Gm stays on the dark side, under G♯m. Nobody needs a spill.

Seven columns.

| | b | h | base | s | t |
|---|---|---|---|---|---|
| C♯ | C* | C♯7 | base | C♯m | |
| D♯ | | D7* | base | Dm* | |
| E | E/B | E | base | | |
| F♯ | | F* | base | F♯m | |
| G♯ | G♯7 | G♯ | base | G♯m | Gm* |
| A | A/B | A | base | | |
| B | B♭/C* | B | base | | |

### Anh Đã Ổn Hơn, E♭ major

Every root is a white key. Steps 3 and 4 do nothing. No root has more chords than the scale capacity, so nothing spills. The earlier chord of a side sits closer to the white key. With only one seat below (three rows, and also four rows), the later dark chord crosses above.

Three rows and four rows are the same picture. Seven columns.

| | h | base | s |
|---|---|---|---|
| C | Cm7 | base | Cm9 |
| D | | base | Dm7♭5 |
| E♭ | E♭maj7 | base | |
| F | Fm7 | base | Fm7♭5 |
| G | Gm7 | base | G7♯9 |
| A♭ | A♭maj7 | base | A♭m9 |
| B♭ | B♭13 | base | |

Five rows give two seats below, so both dark chords stay under the white key. Row b is unused, so it is not opened. Seven columns, four rows.

| | h | base | s | t |
|---|---|---|---|---|
| C | | base | Cm9 | Cm7 |
| D | | base | Dm7♭5 | |
| E♭ | E♭maj7 | base | | |
| F | | base | Fm7♭5 | Fm7 |
| G | | base | G7♯9 | Gm7 |
| A♭ | A♭maj7 | base | A♭m9 | |
| B♭ | B♭13 | base | | |

## 6. Edge cases

- **Duplicate, or the same chord in another section.** One chip. The plan keys a chord by root, quality, bass, and extensions.
- **Slash chord.** The root picks the column. The bass does not.
- **No root.** The chord is skipped.
- **No out-of-key roots.** Steps 3 and 4 do nothing. Anh is this case.
- **More chords than a neighbour can hold.** The root does not split. It takes its own column, then spills only past that column's capacity. Six chords of one scale root at five rows: four stay, and the single leftover pulls a fifth chord with it, so the spill is two.
- **Two out-of-key roots want the same white key.** The earlier one in the step-3 order takes the seats. The later one sees what is left, tries its other neighbour, then takes its own column.
- **First and last white key.** C joins C♯ only. A root above B joins B only. B does not wrap around to C.
- **Two rows (780×310, 780×320).** One seat, above the white key. A dark chord crosses above. An out-of-key column holds two, using the base row.
- **Taller than five.** The rows get taller. A sixth row is not opened.
- **Minor key.** The same steps. The seven white keys are that key's notes, still left to right by pitch.
- **One or two chords.** They sit on their side of their white key. Unused rows are not opened. The white keys remain.
- **Key change.** The pitch columns are recomputed for the sounding key, then these steps run again.
- **Kids.** This plan is not used.
- **Progressions.** A crowded cell may still be shared. Song mode does not share a cell.

## 7. Where two rules meet

1. **Preferred side, and a free seat on the other side.** The chord takes the preferred side while it has room. A further chord of that root uses the other side. Joining a neighbour uses the same rule, which is why B♭/C sits under B when B's seat above is taken.
2. **Neighbour first, and a root's own column.** The neighbour is tried first. The own column exists only when neither neighbour can hold every chord of that root.
3. **All-or-nothing, and spill.** Spill is only inside the column the root already owns. A neighbour never receives a piece of the root.
4. **A one-chord spill, and a full home.** The furthest home chord moves with the leftover, so the spill is a pair. The home is not unpacked past that.
5. **Guests, and that move.** Scale packing, including the pair-spill, finishes before any out-of-key root looks for a seat. A seat freed by the move is a free seat. At three rows that is why Gm sits under G♯, while G♯7 and G♯m sit in the spill.
6. **The white keys, and no empty column.** A white chip counts as a chip, so the seven notes stay. A track with zero chips is deleted. The blank column between C♯ and D♯ on the S25 is that kind of track: D's chords have moved to D♯, and D's old slot must not remain.
7. **An empty cell, and an empty column.** A spill beside a white key leaves the base row empty on purpose. The column still has chords, so it stays.
8. **Rows that fit, and rows that are used.** The screen's height caps the rows. Within that cap the grid opens only the rows a chord uses.
9. **Two roots in one column, and whose column it is.** The column stays the white key's column. The visiting chip keeps its dashed outline.
10. **Four rows have only one seat below.** A second dark chord crosses above, the same as on three rows. The fifth row is what first lets both dark chords stay below.

## 8. Questions for Vinh

1. At three rows, C♯ holds C♯7 and C♯m and has no free seat. This spec leaves C in its own column on the left. Is that the column you still want, or should C replace one of those two?
2. At three rows the pair-spill moves G♯m off G♯, and Gm then takes that freed seat. G♯'s column shows G♯ over Gm. The spill shows G♯7 over G♯m. Is that the stack you want?
3. At four rows, F♯'s only free seat after F and F♯m is the outer row above. Gm is dark, so it sits above F. Is crossing onto that seat right, or should Gm keep its own column when the dark seat is taken?
4. The chord that joins a one-chord spill is the one furthest from the white key. Should it instead be another chord of the same colour as the leftover?
5. When two out-of-key roots want one white key, this spec walks left to right, and takes the far-left pile nearest the scale first. Is that the order you want?
6. Four open rows still have only one seat under the white key, so Anh's pairs (Cm7/Cm9, Fm7/Fm7♭5, Gm7/G7♯9) look the same as on three rows. The fifth row is what puts both dark chords underneath. Is that acceptable?
7. A white key the song never plays still takes a column. Confirm that this is not an "empty column." The empty column to delete is a track with no chip at all.
