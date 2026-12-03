# Song grid packing

The rules are in [GRID-LOGIC.md](GRID-LOGIC.md). This note is only the result of that plan.

Each white key has one column. Light chords sit above it and dark chords sit below it. The white key uses one row, so the chords beside it are one fewer than the open rows. An out-of-key root moves all of its chords into the higher white key when that column has room, then the lower one. It gets its own column only when both neighbours are full. A column with no chip is not drawn. A white key with no song chord stays.

The gap between chips is 3px. A column is at least 44px wide. Chips in one column are the same height.

## Column counts

Chord columns are the columns that hold a song chord. The screen also draws every white key, so the pitch count is at least seven.

| Song | Viewport | Open rows | Chord columns | Pitch columns |
|---|---|---|---|---|
| All I Ask | 780×360, 844×390 | 3 | 9 | 9 |
| All I Ask | 915×412, 360×640 | 4 | 7 | 7 |
| All I Ask | tall screens | 5 | 7 | 7 |
| Anh Đã Ổn Hơn | 3, 4, or 5 | 3 or 4 drawn | 7 | 7 |

At three rows one white key has three chords and only two chord seats, so one chord spills into the next column and a later out-of-key root uses the seat that move frees. At four and five rows that root fits, and every out-of-key root joins a neighbour. Anh has no out-of-key root, so it stays on its seven white keys.
