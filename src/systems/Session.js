import { Deck } from './Deck.js';
import { Recorder } from './Recorder.js';
import { Predictor } from './Predictor.js';

// Keep the same session across Phaser scenes, including when browser storage is blocked.
export const recorder = new Recorder();
export const deck = new Deck();
export const predictor = new Predictor(recorder);
