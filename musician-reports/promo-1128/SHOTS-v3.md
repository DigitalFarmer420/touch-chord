# Touch Chord promo clips v3: live production

- **Build:** https://digitalfarmer420.github.io/touch-chord/, loaded with a cache-busting `?_=<timestamp>` and a fresh browser profile on every clip. `meta[name=tc-build]` = **2026.11.24.1-3a71e3f**, checked on every clip and unchanged since v2. origin/main is still 3a71e3f. No dev badge.
- **Recorded:** Nov 25, 2026, about 2:45–2:58 PM PT.
- **Setup:** the same as v2.
  - **Look:** dark "lamp" look. Chrome ran with TZ=UTC, so the browser clock read 22:00.
  - **Device:** 360x640 CSS at DPR 3, giving 1080x1920.
  - **Input:** CDP touch with injected tap dots.
  - **Padding:** about 2.3 s before the first action and about 2 s after the last.
  - **Format:** H.264 CRF 18 at 30 fps, AAC 48 kHz at 192k.
  - **Before recording:** the audio-unlock tap and the style and progression picks happened before recording started.
- **Expert style clips:** C major, Lock **off** (checked: `aria-pressed=false`).
- **On-screen names:**
  - Style button: "**Jazz**", "**R&B**", "**Ballad**".
  - Style menu rows: "Jazz 7ths, 9ths", "R&B smooth 9ths", "Ballad slow, add9".
  - Progression button and menu, which drop the style prefix: "**Turnaround**" (Jazz Turnaround), "**Classic**" (R&B Classic), "**50s**" (Ballad 50s).

| # | File | Res | Dur (s) | Mean / max dB | What's shown | Notes / deviations |
|---|---|---|---|---|---|---|
| 4a | clips-v3/04a-style-jazz.mp4 | 1080x1920 | 12.1 | -31.8 / -14.8 | Expert, **Jazz · Turnaround** (Cmaj7 Am7 Dm7 G7), opening on step 1. ▶ at about 2.3 s, then about 6.6 s of playing (Cmaj7 → Am7 → Dm7). ▶ is tapped to stop, then a short ring-out. | Before ▶, the Now box shows the app's default "C / C E G". Once playing starts it shows **Cmaj7, which is cut off** (see below). G7 isn't reached in 6.6 s. |
| 4b | clips-v3/04b-style-rnb.mp4 | 1080x1920 | 12.1 | -30.5 / -14.5 | Expert, **R&B · Classic** (Cmaj7 Am7 Fmaj7 G7), opening on step 1. About 6.6 s of playing (Cmaj7 → Am7 → Fmaj7), then stop. | Same as 4a. **Cmaj7 and Fmaj7 are cut off in the Now box.** |
| 4c | clips-v3/04c-style-ballad50s.mp4 | 1080x1920 | 12.1 | -31.5 / -16.9 | Expert, **Ballad · 50s** (C Am F G), opening on step 1 (C). About 6.6 s of playing (C → Am → F), then stop. | All names fit. |
| 7 | clips-v3/07-band-jazz.mp4 | 1080x1920 | 19.6 | -24.6 / -8.2 | Expert, Jazz · Turnaround. ▶ plays at **Band Off** for about 4.6 s (Cmaj7 → Am7). Then **Sound** opens and **Band** is dragged from Off to **100** (checked value = 100) mid-loop. It gets about 7–8 dB louder (from about -29 to about -21.5 dB RMS) and plays to the end. | The Sound sheet shows Jazz's own sound: E.Piano with Voicing drop. The sheet covers the Now box once it's open. |
| 11 | clips-v3/11-key-swipe.mp4 | 1080x1920 | 14.6 | -32.0 / -15.0 | **Simple** upright, chosen because Expert's key is a menu, not a swipe. The home chord is played, then the key box is swiped up and back down, with the home (I) chord replayed after each swipe: **C → D → E → F → E → D → C**. Each swipe and replay takes about 1 s. The key name, Now box and grid move with it, and the pitch is clearly heard rising and falling. The action runs about 10 s, from 2.3 s to about 12.6 s. | The chord is replayed after each swipe rather than held through it, because a held chord doesn't retune when the key changes. Steps are whole tones except E–F. The picker reads "Four-Cho…" (the cut-off name from v2). |

## Now-box check (every chord, every progression)
Checked separately, without recording: Expert, C major, each progression stepped with Next. The name's text extent was measured against the Now card, and a frame was captured for each chord. Results are in `frames-v3/now-box-check-all-chords.png` and `frames-v3/now-box-check.json`.
- **Cut off:** **Cmaj7** (text spans x −3.9 to 97.9 CSS px; card 8–86), in both Jazz Turnaround and R&B Classic. **Fmaj7** (text spans −2.3 to 96.3), in R&B Classic. Both lose their first and last letters, so they read like "maj" with partial letters at the edges. The name stays at 38 px and doesn't shrink to fit the box.
- **Fit, but just touching the border:** Am7 and Dm7.
- **Fit fully:** G7, C, Am, F, G.

Frames: mid-clip PNGs in `frames-v3/`. All were viewed, with no blank screens, dev badge or errors. Page errors captured during each recording: none.
