# Song grid packing

The rules are the Plain version in [GRID-LOGIC.md](GRID-LOGIC.md). This note does not add rules.

Each white key has one column. Before seating, a song chord is left out only when its sounding notes, built by the same function the audio uses, match the white key in its column: that degree's triad, the same voicing, and the same bass. Nothing in the plan names a chord, a note, or a song. Light chords sit above the white key and dark chords sit below it. The white key uses the middle row, so the chords beside it are one fewer than the open rows. A column with no white key uses the middle row too. An out-of-key root moves all of its chords into the higher white key when that column has room, then the lower one. It gets its own column only when both neighbours are full. A column with no chip is not drawn. A white key with no song chord stays.

The gap between chips is 3px. A column is at least 44px wide and a row is at least 44px tall. Side gutters are closed. Chips in one column are the same height.

## Column counts

Examples only, not rules. Chord columns are the columns that hold a song chord. The screen also draws every white key, so the pitch count is at least seven.

| Song | Viewport | Open rows | Chord columns |
|---|---|---|---|
| All I Ask | 780×360, 844×390, 915×412 | 3 | 7 |
| All I Ask | 360×640 | 4 | 7 |
| All I Ask | tall screens | 4 drawn (the fifth is unused) | 7 |
| Anh Đã Ổn Hơn | each of these | 3 or 4 drawn | 7 |

In these examples, a plain triad that sounds the same as its white key is left out, so the remaining chords fit on the seven white keys. A song whose every chord adds a tone the white key does not play leaves none out. A song with no out-of-key root stays on its seven white keys.
