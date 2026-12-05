import { CARDS } from './Deck.js';
import { mode } from './Study.js';
import { cleanPack } from '../../shared/dialogue.js';

let requestedRun;
let currentPack;
export const linesFor = group => currentPack?.[group];

export function buildSummary(recorder, deck) {
  return {
    run: recorder.runs + 1,
    dashes: { ...recorder.memory.dashCounts },
    cards: deck.cards.slice(-8).map(id => CARDS[id].name),
    cursed: deck.data.curse,
    lastRuns: recorder.memory.runHistory.slice(-3).map(({ won, seconds, shots, hitsTaken }) =>
      ({ won, seconds, shots, hitsTaken })),
  };
}

export async function prepareDialogue(recorder, deck, endpoint = import.meta.env?.VITE_DIALOGUE_URL) {
  const run = recorder.runs + 1;
  if (requestedRun === run) return;
  requestedRun = run;
  currentPack = null;
  if (run === 1 || mode === 'control' || !endpoint) return;
  try {
    const response = await fetch(endpoint, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(buildSummary(recorder, deck)), signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error('Dialogue unavailable');
    const data = await response.json();
    if (requestedRun !== run) return;
    currentPack = cleanPack(data.lines);
    console.info('Run', run, currentPack ? 'Gemini: ' + data.model : 'authored dialogue');
  } catch {
    console.info('Run', run, 'authored dialogue');
  }
}
