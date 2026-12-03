# Song grid packing

The rules are in [GRID-LOGIC.md](GRID-LOGIC.md). This note is only the result of that plan.

Each white key has one column. Light chords sit above it and dark chords sit below it. The white key uses one row, so the chords beside it are one fewer than the open rows. An out-of-key root moves all of its chords into the higher white key when that column has room, then the lower one. It gets its own column only when both neighbours are full. A column with no chip is not drawn. A white key with no song chord stays.

The gap between chips is 3px. A column is at least 44px wide and a row is at least 44px tall. Side gutters are closed. Chips in one column are the same height.

A song chord that sounds the same as its white key is left out before seating, so it does not take a seat.

## Column counts

Chord columns are the columns that hold a song chord. The screen also draws every white key, so the pitch count is at least seven.

| Song | Viewport | Open rows | Chord columns |
|---|---|---|---|
| All I Ask | 780×360, 844×390, 915×412 | 3 | 7 |
| All I Ask | 360×640 | 4 | 7 |
| All I Ask | tall screens | 4 drawn (the fifth is unused) | 7 |
| Anh Đã Ổn Hơn | each of these | 3 or 4 drawn | 7 |

All I Ask leaves out the plain triads that match their white keys, so every remaining chord fits on the seven white keys. Anh's chords all add a tone the white key does not play, so none are left out. Anh has no out-of-key root, so it stays on its seven white keys.
