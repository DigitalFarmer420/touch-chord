# Song grid audit (develop b887337 = 2026.11.27.24)
See report.json (summary), report-full.json (per config), shots/ (key screenshots).
Short: ss-chip filtering is correct (no unplayed chip visible, no played chord without a button). The unplayed visible buttons are the white scale-row (.ss-note) buttons, which layoutSongGrid never filters. Overlap = playback.js:170 fallback when more chips are needed than free cells; playback.js:144 reserves cells for hidden chips.
