# Song grid logic

How a loaded song is packed into columns. Song mode in Simple and Expert both follow it. Kids mode does not. Progression mode does not: it may still share a cell.

The screen draws the plan. It does not invent columns. Sustain stays on the left of the screen, outside the grid.

## General rules

1. A column holds one chord per open row. On a scale column the white chip uses one seat, so the chord count there is one less.
2. Light chords take seats above the white key. Dark chords take seats below. A full side uses a free seat on the other side.
3. Earlier chords of the same side sit closer to the white key.
4. A root spills only when its chord count exceeds the seats of the column it already owns. One leftover takes the furthest home chord with it.
5. Out-of-key roots are seated after that. A root moves as a whole into the higher neighbour if that column has enough free seats, otherwise the lower neighbour, otherwise its own column.
6. A root left of every scale column has only the leftmost scale column. A root right of every scale column has only the rightmost. Columns do not wrap.
7. A column with no chip is removed. A white chip counts, so an unused scale note stays. An empty cell inside a column is allowed.
8. Song mode never puts two chords in one cell.

## 1. What goes in, what comes out

In: each distinct chord, with its root pitch class, its quality class (light or dark), its bass pitch class if the bass differs from the root, and the pitch column of its root. The same chord played again, in another bar or another section, is one chip. A chord with no root is not placed.

Out: columns from left to right, and the row of every chip. Every chord is in exactly one cell.

The seven scale columns are the scale pitch classes, sorted from low to high, left to right. The higher neighbour of a column is the scale column immediately to its right. The lower neighbour is the one immediately to its left. The leftmost scale column is not a neighbour of the rightmost.

A slash chord's column is its root's column. The bass does not pick the column.

Light: major, maj7, add9, and a plain dominant 7. Dark: minor, sus, dim, and altered tension (♭9, ♯9, ♭5, ♯5). A plain 7 is light even though its colour is taupe. A 13 with no altered tone is light. ♯9 is dark.

An out-of-key chip keeps the dashed coral outline, including when it sits in another root's column.

## 2. Rows and seats

The screen opens at most five rows, and never a sixth. The middle row is the white-key row, called the base row. Short screens open fewer. A short landscape phone opens three. A phone portrait opens four. A tall phone or a tablet opens five.

| Open rows | Rows, top to bottom | Seats above | Seats below |
|---|---|---|---|
| 2 | h, base | 1 | 0 |
| 3 | h, base, s | 1 | 1 |
| 4 | b, h, base, s | 2 | 1 |
| 5 | b, h, base, s, t | 2 | 2 |

Closest to the white key comes first: h, then b, above; s, then t, below.

A row that no chord uses is not opened, even when the screen could fit it.

A scale column's chord capacity is the row count minus one. A column with no white chip holds one chord per open row, and the base row is a chord seat there.

## 3. The steps, in order

**Step 1. Scale columns.** Each scale root is packed into its own white-key column. Nothing else is in that column yet.

1. Light chords take free seats above, closest first.
2. Dark chords take free seats below, closest first.
3. A light chord that no longer fits above takes a free seat below.
4. A dark chord that no longer fits below takes a free seat above.
5. Anything still left is the overflow.

If the overflow is exactly one chord, and the home column still has two or more chords, the chord furthest from the white key moves over with it. The spill is then a pair. The home column is not unpacked any further.

**Step 2. Spill columns.** Overflow of a scale root goes to a new column in the gap beside that white key. An even scale slot spills to the right, an odd scale slot spills to the left, so the two scale roots that share a gap use one spill column: the higher root's chords above the empty base row, the lower root's chords below it. That base row stays empty because the column sits next to a white key. A further spill that is not beside a white key may put a chord on the base row.

**Step 3. Out-of-key roots, after step 2.** Group them by root pitch class. Walk the columns from left to right. Roots that share the far-left pile are taken nearest the scale first. Roots that share the far-right pile are taken nearest the scale first.

For each root, try the higher neighbouring scale column, then the lower one. A root left of every scale column has only the leftmost. A root right of every scale column has only the rightmost.

The whole root moves, or none of it does. Free seats are the unused chord seats above and below, counted together. The white key is not a free seat. Chords already there stay. The root joins when its count is less than or equal to those free seats:

1. Light chords take the free seats above, closest first.
2. Dark chords take the free seats below, closest first.
3. What remains uses a free seat on the other side.

If neither neighbour can hold the whole root, it keeps its own column at its own pitch (step 4). A neighbour is never given part of the root.

**Step 4. An out-of-key column of its own.** Capacity is the row count, because there is no white chip. Same fill as step 1, and the base row is used once both sides have a chord, so the stack has no hole. Overflow spills the same way as step 2. Several roots that all missed the end scale column each keep their own column, nearer roots closer to the scale.

**Step 5. Drop empty columns.** A column with no chip at all is removed, and the columns close up. This includes a between-note slot whose chords have all moved into a neighbour. A scale column with no song chord stays: the white chip is a chip. An empty cell inside a column is allowed. An empty column is not.

## 4. After the plan

Chips in a column are the same height. The gap between chips is 3px in both directions. The sideways gap is 1.5px of margin on each chip, so a chip that spans two tracks is not split. A column is at least 44px wide. The grid scrolls sideways only when the columns, at 44px plus the 3px gap, are wider than the grid. Kids is untouched.

## 5. Illustrations

The tables below are not extra rules. Each one is a song run through sections 1–3 by hand. The lines under a table name the general rule that placed each group. A star marks an out-of-key chip. `base` is the white key.

### Illustration A. Three open rows, one song with out-of-key roots

Rules that fire:

- Step 1 fills each scale root. Two light chords and one seat above: the later light chord crosses below.
- Steps 1–2: three chords of one scale root and two seats. One leftover pulls the furthest home chord (the dark one) into the gap on the right. The home column keeps the remaining light chord. The spill column has the dark chord below and the other light chord above, with an empty base cell.
- Step 3, then step 4: the root left of every scale column finds the leftmost scale column already full, so it keeps its own column.
- Step 3: the between-note root whose higher neighbour has two free seats joins it, light above and dark below. Its old slot is not a column (step 5).
- Step 3: a single light out-of-key root takes the free seat above on its higher neighbour.
- Step 3: a single dark out-of-key root takes the seat the pair-spill freed below its higher neighbour.
- Step 3: a single light out-of-key root finds its higher neighbour's upper seat taken and its lower seat free, so it crosses below.

Nine columns. No zero-chip column.

| | h | base | s |
|---|---|---|---|
| own | C* | | |
| scale | C♯7 | base | C♯m |
| scale | D7* | base | Dm* |
| scale | E | base | E/B |
| scale | F* | base | F♯m |
| scale | G♯ | base | Gm* |
| spill | G♯7 | | G♯m |
| scale | A | base | A/B |
| scale | B | base | B♭/C* |

### Illustration B. Four open rows, the same song

Rules that fire:

- Step 1: two light chords and two seats above stay above. One light and one dark fill one above and the one below. Three chords and three seats fill the column. No spill.
- Step 3: the root left of the scale finds one free seat above on the leftmost scale column and takes it.
- Step 3: two out-of-key chords (one light, one dark) fit the higher neighbour's free seats.
- Step 3: the higher neighbour of a single dark root is full. The lower neighbour has a free seat on the light side only, so the dark chord crosses onto it.
- Step 3: a single light root finds the closest seat above taken and the outer seat above free, so it stays on the light side.

Seven columns.

| | b | h | base | s |
|---|---|---|---|---|
| scale | C* | C♯7 | base | C♯m |
| scale | | D7* | base | Dm* |
| scale | E/B | E | base | |
| scale | Gm* | F* | base | F♯m |
| scale | G♯7 | G♯ | base | G♯m |
| scale | A/B | A | base | |
| scale | B♭/C* | B | base | |

### Illustration C. Five open rows, the same song

Rules that fire:

- Step 1: two seats below, so the dark chord of a three-chord scale root stays below. No spill.
- Step 3: the single dark out-of-key root now finds a free dark seat on its higher neighbour (the further seat below) and does not cross.

Seven columns. The second dark seat is what changes illustration B.

| | b | h | base | s | t |
|---|---|---|---|---|---|
| scale | C* | C♯7 | base | C♯m | |
| scale | | D7* | base | Dm* | |
| scale | E/B | E | base | | |
| scale | | F* | base | F♯m | |
| scale | G♯7 | G♯ | base | G♯m | Gm* |
| scale | A/B | A | base | | |
| scale | B♭/C* | B | base | | |

### Illustration D. A song whose every root is a scale pitch class

Steps 3 and 4 do nothing. No root exceeds the scale capacity, so nothing spills. With one seat below (three open rows, and also four), the later dark chord of a pair crosses above. With two seats below (five open rows), both dark chords stay below, the earlier one closer to the white key. Row b is unused at five, so it is not opened.

Three open rows and four open rows. Seven columns.

| | h | base | s |
|---|---|---|---|
| scale | Cm7 | base | Cm9 |
| scale | | base | Dm7♭5 |
| scale | E♭maj7 | base | |
| scale | Fm7 | base | Fm7♭5 |
| scale | Gm7 | base | G7♯9 |
| scale | A♭maj7 | base | A♭m9 |
| scale | B♭13 | base | |

Five open rows, four of them used. Seven columns.

| | h | base | s | t |
|---|---|---|---|---|
| scale | | base | Cm9 | Cm7 |
| scale | | base | Dm7♭5 | |
| scale | E♭maj7 | base | | |
| scale | | base | Fm7♭5 | Fm7 |
| scale | | base | G7♯9 | Gm7 |
| scale | A♭maj7 | base | A♭m9 | |
| scale | B♭13 | base | | |

## 6. Edge cases

- **Duplicate, or the same chord in another section.** One chip. The plan keys a chord by root, quality, bass, and extensions.
- **Slash chord.** The root picks the column. The bass does not.
- **No root.** The chord is skipped.
- **No out-of-key roots.** Steps 3 and 4 do nothing.
- **More chords than a neighbour can hold.** The root does not split. It takes its own column, then spills only past that column's capacity. Six chords of one scale root at five rows: four stay, and the single leftover pulls one more with it, so the spill is two.
- **Two out-of-key roots want the same scale column.** The earlier one in the step-3 order takes the seats. The later one sees what is left, tries its other neighbour, then takes its own column.
- **Ends of the scale.** A root left of every scale column tries only the leftmost. A root right of every scale column tries only the rightmost. The two ends are not neighbours.
- **Two rows.** One chord seat, above the white key. A dark chord crosses above. An out-of-key column holds two, using the base row.
- **Taller than five.** The rows get taller. A sixth row is not opened.
- **Minor key.** The same steps. The seven columns are that key's scale pitch classes, still left to right from low to high.
- **One or two chords.** They sit on their side of their column. Unused rows are not opened. The white keys remain.
- **Key change.** The pitch columns are recomputed for the sounding key, then these steps run again.
- **Kids.** This plan is not used.
- **Progressions.** A crowded cell may still be shared. Song mode does not share a cell.

## 7. Where two rules meet

1. **Preferred side, and a free seat on the other side.** The chord takes the preferred side while it has room. A further chord of that root uses the other side. Joining a neighbour uses the same three placements as step 3.
2. **Neighbour first, and a root's own column.** The neighbour is tried first. The own column exists only when neither neighbour can hold every chord of that root.
3. **All-or-nothing, and spill.** Spill is only inside the column the root already owns. A neighbour never receives a piece of the root.
4. **A one-chord spill, and a full home.** The furthest home chord moves with the leftover, so the spill is a pair. The home is not unpacked past that.
5. **Guests, and that move.** Scale packing, including the pair-spill, finishes before any out-of-key root looks for a seat. A seat freed by the move is a free seat.
6. **The white keys, and no empty column.** A white chip counts as a chip, so every scale column stays. A track with zero chips is deleted, including a between-note slot whose chords have all moved.
7. **An empty cell, and an empty column.** A spill beside a white key leaves the base row empty on purpose. The column still has chords, so it stays.
8. **Rows that fit, and rows that are used.** The screen's height caps the rows. Within that cap the grid opens only the rows a chord uses.
9. **Two roots in one column.** The column stays the scale root's column. The visiting chip keeps its dashed outline.
10. **Four open rows have only one seat below.** A second dark chord crosses above, the same as with three rows. The second seat below appears at five rows.

## 8. Questions

1. An out-of-key root whose only neighbour is already full. The spec gives that root its own column. Should it instead replace a chord already seated there?
2. A pair-spill frees a seat on the home column. An out-of-key root processed later takes that seat. Should a seat freed by the pair-spill be offered, or should out-of-key roots see only seats the home never used?
3. The neighbour has a free seat, and it is on the other side from the out-of-key chord. The spec crosses onto it. Should the root keep its own column when its preferred side has no room?
4. The companion of a one-chord spill is the home chord furthest from the white key. Should the companion instead be another chord of the same side as the leftover?
5. Two out-of-key roots can each fit in one scale column, but not both. The spec walks left to right, and within a side pile takes the root nearest the scale first. Is that the claim order?
6. Four open rows still have one seat below, so two dark chords of one scale root split above and below, the same as with three rows. The second seat below appears at five rows. Is that the seat split you want?
7. A scale column whose only chip is the white key stays. A column with zero chips is deleted. Confirm that a white-only column is kept, and that the column to delete is one with no chip in any row.
