# Song grid logic

How a loaded song is packed into columns. Song mode in Simple and Expert both follow it. Kids mode does not. Progression mode does not: it may still share a cell.

The screen draws the plan. It does not invent columns. Sustain stays on the left of the screen, outside the grid.

## General rules

1. A column holds one chord per open row. On a scale column the white chip uses one seat, so the chord capacity is the row count minus one.
2. Light chords take seats above the white key. Dark chords take seats below. A full side uses a free seat on the other side. Earlier chords of one side sit closer to the white key.
3. A root spills only when its count exceeds the seats of the column it already owns. One leftover takes the furthest home chord with it. The home column is never left empty.
4. Out-of-key roots are seated after scale packing. A root moves as a whole into the higher neighbour when the free seats are enough, otherwise the lower neighbour, otherwise its own column. It never splits, and it never moves a chord already seated.
5. A root left of every scale column has only the leftmost scale column. A root right of every scale column has only the rightmost. The ends do not wrap.
6. Out-of-key roots do not take seats in a spill column.
7. A column with no chip is removed. A white chip counts, so an unused scale note stays. An empty cell is allowed.
8. Song mode never puts two chords in one cell. The same chord played again is one chip.

## 1. Inputs

Each distinct chord has a root pitch class, a quality class (light or dark), and a bass pitch class when the bass differs from the root. A chord with no root is skipped. A slash chord's column is its root's column.

The seven scale columns are the scale pitch classes, sorted low to high, left to right. The higher neighbour is the scale column immediately to the right. The lower neighbour is the one immediately to the left.

Light: major, maj7, add9, and a plain dominant 7. Dark: minor, sus, dim, and altered tension (♭9, ♯9, ♭5, ♯5). A plain 7 is light. A 13 with no altered tone is light. ♯9 is dark. Colour does not choose the side.

An out-of-key chip keeps the dashed coral outline in whatever column it sits.

## 2. Rows

At most five rows, never a sixth. The middle row is the base row, where a scale column's white chip sits. A short landscape phone opens three rows. A phone portrait opens four. A tall screen opens five. Two rows is the smallest.

| Open rows | Top to bottom | Seats above | Seats below | Scale capacity | Own-column capacity |
|---|---|---|---|---|---|
| 2 | h, base | 1 | 0 | 1 | 2 |
| 3 | h, base, s | 1 | 1 | 2 | 3 |
| 4 | b, h, base, s | 2 | 1 | 3 | 4 |
| 5 | b, h, base, s, t | 2 | 2 | 4 | 5 |

Closest to the white key comes first: h then b above, s then t below. A row no chord uses is not opened. The base row is always opened.

## 3. Fill one column

Call this with the column's above seats, below seats, and whether the base row may hold a chord. A scale column may not use the base row. An own out-of-key column may. A spill column directly between two scale columns may not.

1. Light chords take free above seats, earlier chords closer to the white key.
2. Dark chords take free below seats the same way.
3. If the base row may hold a chord and is empty, the next unplaced light chord takes it, otherwise the next unplaced dark chord.
4. Unplaced light chords take free below seats.
5. Unplaced dark chords take free above seats.
6. If the base row may hold a chord, is still empty, both sides hold a chord, and nothing is unplaced, move the closest below chord onto the base row.
7. What is still unplaced is the overflow.
8. If the overflow is exactly one chord and the column still holds at least two, move one home chord with it. Choose the home chord furthest from the white key. If two are equally far, choose the one on its non-preferred side. If still tied, choose the later one in the song. Never leave the column with zero chords.

## 4. The steps

**Step A. Scale roots.** Fill each scale root in its own column. The base row is not a chord seat.

**Step B. Spill.** An even scale slot's overflow goes to the gap on its right. An odd scale slot's overflow goes to the gap on its left. The two scale roots that share a gap therefore aim at one column.

If only one of them has overflow, fill that overflow in the shared column with section 3, base row not usable.

If both have overflow, the higher root is limited to the above seats and the lower root to the below seats. Do not mix them. Overflow past a half, and overflow past a column that is not shared, goes to a private further column on the same side of the home, further out. That further column may use the base row. Rule 8 of section 3 applies at every boundary, and the source chunk keeps at least one chord.

**Step C. Out-of-key roots.** This starts only after step B. Group by root pitch class. Walk left to right. In the pile left of every scale column, take the root nearest the scale first. In the pile right of every scale column, take the root nearest the scale first.

Try the higher neighbour, then the lower one. Count free above seats and free below seats together. The white chip is not free. A spill column is not a neighbour. Chords already seated stay.

Place the visitor with rules 1, 2, 4, and 5 only. If any of its chords would remain unplaced, place none of them. If neither neighbour can hold the whole root, it does not join.

**Step D. Own column.** The root fills a column at its own pitch. The base row may hold a chord. Capacity is the row count. Overflow uses step B.

**Step E. Drop empty columns.** Remove a column with no chip, and close the gap. A between-note slot whose chords all moved is removed. A scale column with only its white chip stays.

## 5. Illustrations

These tables are not rules. Each song was run by hand through sections 3 and 4. The notes name the rule. A star is an out-of-key chip.

First appearance in the first song, which fixes closeness: E, G♯m, A, B, G♯, C♯m, E/B, F♯m, A/B, C♯7, G♯7, F, D7, Gm, B♭/C, C, Dm.

Scale columns, low to high: C♯, D♯, E, F♯, G♯, A, B. Out-of-key roots, left to right: C (left of all), D (between the 1st and 2nd), F (between the 3rd and 4th), G (between the 4th and 5th), B♭ (between the 6th and 7th).

### Three rows

- Step A. One light above, one dark below, on the 1st scale column. Two lights on the 3rd: the earlier stays above, the later crosses below. One dark below on the 4th. Three chords on the 5th and two seats: one light stays above, the other light and the dark become a pair-spill (rule 8 moves the dark, the furthest). Two lights on the 6th: earlier above, later crosses below. One light above on the 7th.
- Step B. Only the 5th scale column spills, into the gap on its right. It is the only user of that column, so both sides are available and the base cell stays empty. The earlier spill chord is dark and sits below. The later one is light and sits above.
- Step C. The root left of all finds the 1st scale column full (2 of 2), so step D gives it a column. The root between the 1st and 2nd finds its higher neighbour empty (2 free) and joins. The root between the 3rd and 4th takes the free above seat on the 4th. The root between the 4th and 5th takes the below seat the pair-spill freed on the 5th. The root between the 6th and 7th finds the 7th column's above seat taken and its below seat free, and crosses below.
- Step E. Those four roots leave no slot behind. Nine columns: seven scale, one own, one spill.

| | h | base | s |
|---|---|---|---|
| own | C* | | |
| 1st | C♯7 | base | C♯m |
| 2nd | D7* | base | Dm* |
| 3rd | E | base | E/B |
| 4th | F* | base | F♯m |
| 5th | G♯ | base | Gm* |
| spill | G♯7 | | G♯m |
| 6th | A | base | A/B |
| 7th | B | base | B♭/C* |

### Four rows

Two above seats and one below. The 5th scale column's three chords fit (two light above, one dark below), so there is no spill and no freed seat.

- The root left of all finds one free above seat on the 1st column (the outer one) and takes it.
- The root between the 1st and 2nd finds three free seats on its higher neighbour. Its light chord takes the closer above seat, its dark chord the below seat.
- The root between the 3rd and 4th takes the closer free above seat on the 4th.
- The root between the 4th and 5th finds its higher neighbour full. The lower neighbour has one free seat, and it is above. The dark chord crosses onto it.
- The root between the 6th and 7th finds a free above seat on its higher neighbour (the outer one). It stays on the light side.

Seven columns. Every out-of-key root joined. No spill.

| | b | h | base | s |
|---|---|---|---|---|
| 1st | C* | C♯7 | base | C♯m |
| 2nd | | D7* | base | Dm* |
| 3rd | E/B | E | base | |
| 4th | Gm* | F* | base | F♯m |
| 5th | G♯7 | G♯ | base | G♯m |
| 6th | A/B | A | base | |
| 7th | B♭/C* | B | base | |

### Five rows

Two seats below. The 5th scale column keeps its dark chord and has one free seat further below. The dark out-of-key root between the 4th and 5th takes that seat, on its preferred side. No spill. Seven columns, all five rows used.

| | b | h | base | s | t |
|---|---|---|---|---|---|
| 1st | C* | C♯7 | base | C♯m | |
| 2nd | | D7* | base | Dm* | |
| 3rd | E/B | E | base | | |
| 4th | | F* | base | F♯m | |
| 5th | G♯7 | G♯ | base | G♯m | Gm* |
| 6th | A/B | A | base | | |
| 7th | B♭/C* | B | base | | |

### A song with no out-of-key root

First appearance: E♭maj7, G7♯9, Cm9, Fm7♭5, Gm7, Fm7, B♭13, A♭maj7, A♭m9, Cm7, Dm7♭5. Every root is a scale pitch class. The out-of-key steps do nothing. Nothing exceeds capacity.

Three rows, and also four rows. Four rows still have one seat below, so the later dark chord of a pair crosses above, and row b is unused and not opened. The drawn picture is three rows. Seven columns.

| | h | base | s |
|---|---|---|---|
| 1st | Cm7 | base | Cm9 |
| 2nd | | base | Dm7♭5 |
| 3rd | E♭maj7 | base | |
| 4th | Fm7 | base | Fm7♭5 |
| 5th | Gm7 | base | G7♯9 |
| 6th | A♭maj7 | base | A♭m9 |
| 7th | B♭13 | base | |

Five rows. Both dark chords of a pair stay below, earlier closer to the white key. Row b is unused and not opened. Seven columns, four rows drawn.

| | h | base | s | t |
|---|---|---|---|---|
| 1st | | base | Cm9 | Cm7 |
| 2nd | | base | Dm7♭5 | |
| 3rd | E♭maj7 | base | | |
| 4th | | base | Fm7♭5 | Fm7 |
| 5th | | base | G7♯9 | Gm7 |
| 6th | A♭maj7 | base | A♭m9 | |
| 7th | B♭13 | base | | |

## 6. Stress cases

Abstract columns. S1 is the leftmost scale column, S7 the rightmost. These are executions, not rules.

**Full column, out-of-key roots on both sides. Three rows.** S2 is full (one light above, one dark below). X, one light, sits between S1 and S2. Y, one dark, sits between S2 and S3. S1 and S3 are empty.

X tries S2 (full), then S1 (two free), and joins S1 above. Y tries S3 (two free) and joins S3 below. No own column. Order does not matter here, because each root's higher neighbour is free or, for X, the fallback is a different column from Y's first choice.

**Two roots compete for one white key. Three rows.** S2 has one free seat. S1 and S3 are full. X (one light, between S1 and S2) and Y (one light, between S2 and S3).

Left to right: X tries S2, crosses onto the free below seat, and joins. Y tries S3 (full), then S2 (now full), and takes its own column. The other order would put Y in S2 and leave X outside. The spec's left-to-right order is what makes one result.

**One root at each end. Three rows.** P is one light, left of S1. Q is one dark, right of S7. S1 already has one light. S7 is empty. P joins S1 and crosses below, because the above seat is taken. Q joins S7 below. They do not meet. No wrap.

**More chords than any column. Five rows. Six light chords, one out-of-key root.** Neighbour capacity is 4, so it does not join. Own capacity is 5. Fill: two above, the third on the base row, two below, one overflow. Rule 8 moves the furthest below chord with that leftover. Home keeps four. The private spill holds two. A scale root with the same six chords keeps four (no base-row seat) and spills two, with no pair move, because the overflow is already two.

**All light, and all dark. Three rows. One scale root.** Two lights: earlier above, later below. Two darks: earlier below, later above. Three lights: one stays above, and the other two form the pair-spill (rule 8 moves the crossed chord, which is equally far and on the non-preferred side). Three darks: one stays below, and the pair-spill takes the crossed chord plus the leftover.

**One chord.** A single light scale chord sits above its white key. The other six scale columns stay, each with only its white chip. Rows opened: h and the base row. A single out-of-key light chord left of the scale joins the empty leftmost column on h. Still seven columns.

**Two rows.** One seat, above the white key. A dark scale chord crosses above. Two lights of one scale root: one stays, one spills, and rule 8 does not fire because the home would be left empty. An out-of-key light-plus-dark pair does not fit a neighbour (capacity 1). Its own column holds both: light above, dark on the base row.

## 7. What was silent, and the decision

These had no answer in the earlier wording. The spec above now answers them. They are the decisions a review can overturn.

1. **One root spills into a shared gap.** It may use both sides. The base cell stays empty. Two roots spilling into one gap stay on their own halves, higher root above and lower root below.
2. **The pair rule at later boundaries.** A one-chord remainder takes one chord from the previous chunk when that chunk keeps at least one. The home of a root is never left empty, so two chords and one seat spill a single chord.
3. **Equal distance.** The chord on its non-preferred side moves. If both are on their preferred side, the later one moves.
4. **Where the base row sits in the fill.** It is taken by the next unplaced chord after the preferred sides and before crossing. If it is still empty and both sides are occupied, the closest below chord moves up, so the stack has no hole.
5. **Visitors and spill columns.** A visitor never sits in a spill column. A seat freed on a scale column by rule 8 is a free seat.
6. **Claim order.** Left to right. On an end pile, the root nearest the scale claims first. A different order changes which root is left outside when one seat is shared. Section 6 shows that pair.

## 8. Questions

1. An out-of-key root whose only neighbour is already full. The spec gives it its own column. Should it instead replace a chord already seated there?
2. A pair-spill frees a seat. A later out-of-key root takes it. Should that freed seat be offered, or should visitors see only seats the home never used?
3. The only free neighbour seat is on the other side from the visitor. The spec crosses onto it. Should the root keep its own column when its preferred side has no room?
4. The companion of a one-chord spill is the furthest home chord, with the tie-break in section 7. Should the companion instead be another chord of the same side as the leftover?
5. Two out-of-key roots can each fit in one scale column, but not both. The spec walks left to right, and on an end pile takes the root nearest the scale first. Is that the claim order?
6. Four open rows have one seat below, so two dark chords of one scale root split above and below, the same as with three rows. The second seat below appears at five rows. Is that the seat split?
7. A scale column whose only chip is the white key stays. A column with zero chips is deleted. Confirm a white-only column is kept.
8. When only one root spills into a gap, the spec lets it use both sides and keeps the base cell empty. When both neighbours spill, each is limited to its own half. Is that the split?
