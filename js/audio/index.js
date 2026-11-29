// Builds the one ChordAudio api (window.ChordAudio) and its Band.
// Load every audio part first so all ChordAudio/Band prototype methods exist before the api is built.
import "./engine.js?v=2026.11.29.11";
import "./synths.js?v=2026.11.29.11";
import "./effects.js?v=2026.11.29.11";
import "./bass.js?v=2026.11.29.11";
import "./band.js?v=2026.11.29.11";
import { Band } from "./band.js?v=2026.11.29.11";
import { ChordAudio } from "./engine.js?v=2026.11.29.11";
import { installGuitarPluck } from "./guitar-pluck.js?v=2026.11.29.11";
installGuitarPluck(ChordAudio);

var api = new ChordAudio();
export { api };
api.band = new Band(api);   // v75: off (level 0) until the Config Band slider is raised
if (typeof window !== "undefined") { window.ChordAudio = api; window.__tcAudioWake = function () { api.wake(); }; }
