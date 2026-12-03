# Song grid logic

## Plain version

1. Each white key has one column.
2. Before any chord is seated, build the sounding notes of the song chord and of the white key in its column with the same function the audio uses. The white key's set comes from that column's degree type, the same voicing, and the bass. Leave the song chord out only when the two sets are identical. The white key plays it. The current-chord marker and the Next step land on that white key.
3. No rule and no code path names a chord, a note, or a song, or branches on one. The comparison is the two sounding-note sets.
4. Light chords sit above the white key. Dark chords sit below it.
5. A column holds as many chords as the screen has open rows. The white key uses the middle row. A column with no white key uses that middle row too, including a spill of two chords.
6. An out-of-key root puts every one of its chords in the next white key that has room: the higher neighbour first, then the lower one. If both are full, that root gets its own column. The chords stay together, and nothing already seated moves.
7. A column with no chip is removed. A white key stays. The gap between chips is 3px, a column is at least 44px wide, a row is at least 44px tall, and the side gutters are closed. Every chip in the grid has the same height.

Song mode, Simple and Expert. Kids does not use this. A progression with no song loaded does not use this.

The screen draws the plan. Sustain stays on the left, outside the grid.

## Detail

Light means major, maj7, add9, or a plain dominant 7. Dark means minor, sus, dim, or an altered tone (♭9, ♯9, ♭5, ♯5). A plain 7 is light. Colour does not pick the row. A slash chord uses its root, not its bass. The same chord played again is one chip. A chord with no root is skipped.

**Same sound as the white key.** This runs before seating, so a chord that is left out frees its seat. The white key is the plain triad of its scale degree. Both sets are built by the chip placement the audio uses, at the same voicing, and include the bass. A slash bass, an added tone, or a different quality changes the set, so that chord stays. The song still plays the chord that was left out.

**No named cases.** The planner does not keep a list of chords, notes, or songs, and it does not branch on one. A chord stays or goes only because its sounding notes match or differ.

The seven columns are the scale pitch classes, low to high, left to right. The higher neighbour is the white key on the right. The lower neighbour is the one on the left. The two ends are not neighbours.

| Open rows | Top to bottom | Seats above | Seats below | Chords beside a white key | Chords in a column with no white key |
|---|---|---|---|---|---|
| 2 | h, white key | 1 | 0 | 1 | 2 |
| 3 | h, white key, s | 1 | 1 | 2 | 3 |
| 4 | b, h, white key, s | 2 | 1 | 3 | 4 |
| 5 | b, h, white key, s, t | 2 | 2 | 4 | 5 |

A short landscape phone opens three rows. A phone portrait opens four. A tall screen opens five. Two is the smallest. A sixth row is never opened. A row nobody uses is not opened. The white-key row always is.

Closer to the white key comes first. Earlier chords of the same side sit closer than later ones.

**Scale roots first.** Light chords take the seats above. Dark chords take the seats below. A chord that does not fit on its own side takes a free seat on the other side. Chords past the column's count spill into a new column beside that white key. If only one chord would spill and the home column still has two or more, the home chord furthest from the white key goes with it. The home column is never left empty. If two home chords are equally far, the one on its non-preferred side moves; if still tied, the later one moves.

A column with no white key uses the middle row, including a spill column that holds two chords. Those two sit on the middle row and the row next to it. If only one root spills into a gap, it may use the seats above, the middle, and the seats below. If both neighbours spill, the higher root uses the seats above and the lower root uses the seats below, and the middle row is used when two chords would otherwise leave it empty. Anything past that goes to a further column, which also uses the middle row. A one-chord remainder takes one chord from the previous column when that column keeps at least one.

**Out-of-key roots after that.** Walk left to right. On the far left of the white keys, and on the far right, the root nearer the white keys goes first. Each root tries the higher neighbour, then the lower one. A root left of every white key has only the leftmost. A root right of every white key has only the rightmost.

Room means free chord seats above and below, counted together. The white key is not a free seat. A spill column is not a neighbour. The root joins only when every one of its chords fits. Light chords take free seats above, dark chords take free seats below, and a chord that does not fit there uses a free seat on the other side. If it does not fit, none of its chords move. If both neighbours are full, the root gets its own column at its own pitch and can use the middle row. It does not replace a chord that is already there.

**Then delete every column that has no chip.** A white key with no song chord stays.

Chips in one column are the same height. Every open row is at least 44px tall. The sideways gap is 1.5px of margin on each chip, so a chip that spans two tracks is not split. Side gutters stay closed, so that width goes to the columns. The grid scrolls sideways only when the columns, at 44px plus the 3px gap, are wider than the grid.

## Examples

Examples only. Not rules. These tables are one run of the rules above. A star is an out-of-key chip.

First song, first appearance: E, G♯m, A, B, G♯, C♯m, E/B, F♯m, A/B, C♯7, G♯7, F, D7, Gm, B♭/C, C, Dm. White keys, low to high: C♯ D♯ E F♯ G♯ A B.

The plain triads that sound the same as their white keys are left out before seating. Three rows. The root left of the keys joins the first white key, on the free seat below. The root between the 4th and 5th white keys finds the higher one full, so it joins the 4th. Seven columns. No spill.

| | h | white | s |
|---|---|---|---|
| 1 | C♯7 | white | C* |
| 2 | D7* | white | Dm* |
| 3 | E/B | white | |
| 4 | F* | white | Gm* |
| 5 | G♯ | white | G♯7 |
| 6 | A/B | white | |
| 7 | B♭/C* | white | |

Four rows. The two light chords on the first white key use both seats above. The dark chord between the 4th and 5th white keys now fits below the 5th. Seven columns.

| | b | h | white | s |
|---|---|---|---|---|
| 1 | C* | C♯7 | white | |
| 2 | | D7* | white | Dm* |
| 3 | | E/B | white | |
| 4 | | F* | white | |
| 5 | G♯7 | G♯ | white | Gm* |
| 6 | | A/B | white | |
| 7 | | B♭/C* | white | |

Five rows draw the same four. The extra seat below is unused, so that row is not opened. Seven columns.

Second song, no out-of-key root. First appearance: E♭maj7, G7♯9, Cm9, Fm7♭5, Gm7, Fm7, B♭13, A♭maj7, A♭m9, Cm7, Dm7♭5. Three rows and four rows draw the same three rows, because four rows still have one seat below and the extra row above is unused. Five rows put both dark chords of a pair below. Seven columns either way.

## Defaults

These are the choices the planner uses until a later answer changes them.

1. Both neighbours full: the out-of-key root gets its own column. It does not replace a chord already seated. Answered.
2. A free seat on the other side still counts as room. Default: yes.
3. A seat freed by a one-chord spill is room for a later out-of-key root. Default: yes.
4. The chord that goes with a single leftover is the one furthest from the white key. Default: yes.
5. The left-hand root is seated first. On the far left or far right, the root closer to the white keys goes first. Default: yes.
6. Four open rows means two seats above and one below. Default: yes.
7. A white key with no song chord stays. A column with zero chips is deleted. Default: yes.
8. One root spilling into a gap may use both sides and the middle row. Two roots spilling into one gap each keep their own side, higher root above, and a two-chord column uses the middle row. Default: yes.
