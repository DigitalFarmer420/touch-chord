# Touch Chord promo clips v4: iPad landscape, live production

- **Build:** https://digitalfarmer420.github.io/touch-chord/, loaded with a cache-busting `?_=<timestamp>` and a fresh profile on every clip. `meta[name=tc-build]` = **2026.11.24.1-3a71e3f**, checked on every clip. It is unchanged since v2 and has no dev badge.
- **Recorded:** Nov 25, 2026, about 9:35–9:50 PM PT.
- **Size:** **iPad landscape**, CSS viewport **1180x820** at DPR 2, captured at **2360x1640**. The app reports `sz-regular lay-pad-land`, its own iPad landscape layout. Portrait wasn't needed, because everything fits in landscape.
- **Setup:** the same as v3.
  - **Look:** dark lamp look; the browser clock was the real PT evening time (hour 21).
  - **Input:** CDP touch with injected tap dots.
  - **Audio:** the app's real audio from a private PulseAudio sink.
  - **Format:** H.264 CRF 18 at 30 fps, AAC 48 kHz at 192k.
  - **Padding:** about 2.3 s before the first action and about 2 s after the last.
  - **Expert clips:** C major, Lock **off** (checked `aria-pressed=false`).
- **Style names on screen:**
  - Style button: "Jazz", "R&B", "Ballad".
  - Progression button: "Turnaround", "Classic", "50s".

| # | File | Res | Dur (s) | Mean / max dB | What's shown |
|---|---|---|---|---|---|
| 4a | clips-v4-ipad/04a-style-jazz.mp4 | 2360x1640 | 18.6 | -29.9 / -15.9 | Expert **Jazz · Turnaround**. Now shows **Cmaj7** from the first frame. ▶ is tapped at 2.3 s and plays the **full pass and lands back on C**: Cmaj7 → Am7 (2.7 s in) → Dm7 (5.7) → G7 (8.7) → Cmaj7 (11.7). About 1.5 s into the return to Cmaj7, ▶ is tapped to stop, and the end padding rings out. |
| 4b | clips-v4-ipad/04b-style-rnb.mp4 | 2360x1640 | 18.7 | -29.2 / -14.2 | Expert **R&B · Classic**: Cmaj7 → Am7 → **Fmaj7** → G7 → **Cmaj7**, then stop. Same timing as 4a. |
| 4c | clips-v4-ipad/04c-style-ballad50s.mp4 | 2360x1640 | 18.6 | -30.6 / -15.5 | Expert **Ballad · 50s**: C → Am → F → G → **C**, then stop. Same timing. |
| 7 | clips-v4-ipad/07-band-jazz.mp4 | 2360x1640 | 19.6 | -24.5 / -9.0 | Expert Jazz · Turnaround. Now shows Cmaj7 from the first frame. ▶ plays at **Band Off** for about 4.6 s (Cmaj7 → Am7). Then **Sound** opens and **Band** is dragged from Off to **100** (checked value 100) mid-loop. It gets about 8 dB louder (from about -29 to about -21.5 dB RMS) and plays to the end. |
| 11 | clips-v4-ipad/11-key-swipe.mp4 | 2360x1640 | 15.6 | -32.0 / -14.9 | **Simple** in iPad landscape: the home (I) chord is replayed after each key swipe, **C → D → E → F → E → D → C**. The key, the Now box and the grid move with it, and the pitch is clearly heard rising and falling. The action runs about 11 s. |

## Now-box truncation check (iPad landscape 1180x820)
Each progression was stepped with Next, without recording. The name's text extent was measured against the Now card, which is 184 px wide here (it was 78 px on the phone). Results are in `frames-v4/now-box-check-ipad-landscape.png` and `.json`.
- **Every chord fits fully:** Cmaj7 (57–159 inside the 16–200 card), Am7, Dm7, G7, **Fmaj7** (59–157), C, Am, F, G.
- **Cmaj7 and Fmaj7 fit.** The text is the same 38 px as on the phone, but the box is more than twice as wide.
- **Also confirmed in the recorded clips:** `frames-v4/now-box-in-clips-04a-04b.png`, taken at 0.2 s, 3.3 s and 9.5 s of 04a and at five points in 04b.

## Deviations / notes
- **"Press Play before the first frame":** before recording I tapped ▶ and then stopped it right away. That puts Cmaj7 or C in the Now box and keeps the progression on step 1, so the default "C / C E G" never appears. Recording then starts with that state, and the on-camera ▶ tap plays from step 1. That gives clean padding and a visible ▶ tap. The playback log confirms each pass starts on step 1. The leftover sound from that priming tap in the first 2 s is about -80 to -95 dB, which is silent.
- **11 key swipe:** the chord is replayed after each swipe rather than held, because a held chord doesn't retune. During a swipe the Now box briefly shows the in-between key (for example D♭ on the way from C to D) before the chord plays.
- **7 band:** the Sound sheet covers part of the grid and the Now box while it's open, as on the phone.
- The Simple picker shows "Pop Four-Chord" in full on iPad. The phone's "Four-Cho…" cut-off doesn't happen at this size.

Frames: mid-clip PNGs in `frames-v4/`. All were viewed, with no blank screens, dev badge or errors. Page errors captured during each recording: none. Total clip size: 5.2 MB.
