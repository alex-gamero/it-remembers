import { cleanPack, lineGroups } from '../shared/dialogue.js';
import { CARDS } from '../src/systems/Deck.js';

const cardNames = new Set(Object.values(CARDS).map(card => card.name));
const directions = ['left', 'right', 'up', 'down'];
const integer = value => Number.isSafeInteger(value) && value >= 0 && value <= 10000000;

function readSummary(body) {
  if (!integer(body?.run) || body.run < 2 || typeof body.cursed !== 'boolean') return null;
  if (!directions.every(key => integer(body.dashes?.[key]))) return null;
  if (!Array.isArray(body.cards) || body.cards.length > 8 || !body.cards.every(card => cardNames.has(card))) return null;
  if (!Array.isArray(body.lastRuns) || body.lastRuns.length > 3) return null;
  const lastRuns = [];
  for (const run of body.lastRuns) {
    if (typeof run?.won !== 'boolean' || ![run.seconds, run.shots, run.hitsTaken].every(integer)) return null;
    lastRuns.push({ won: run.won, seconds: run.seconds, shots: run.shots, hitsTaken: run.hitsTaken });
  }
  const dashes = Object.fromEntries(directions.map(key => [key, body.dashes[key]]));
  return { run: body.run, cursed: body.cursed, cards: body.cards, dashes, lastRuns };
}

async function generate(model, summary, signal) {
  const prompt = [
    'You are THE MACHINE, a haunted computer in a classroom game. Speak like a smug system log.',
    'Tease the game character about observed moves. Keep it playful and classroom-safe.',
    'Use only facts in the summary. Cards are oldest to newest. No invented numbers or habits.',
    'Return one JSON object. For each named group write 3 short lines for that event.',
    'Use uppercase ASCII, up to 34 characters per line. Allowed punctuation: . , ! ? % : apostrophe hyphen.',
    'intro opens the run; card and curse refer to the last draw. Directions taunt the predicted dodge.',
    'firewall, popups and viruses are attacks; phaseTwo is a phase change; playerDead and bossDead end the fight.',
    'Example tone: I KEPT YOUR DATA. LEFT AGAIN? Groups: ' + lineGroups.join(', '),
    JSON.stringify(summary),
  ].join('\n');
  const response = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent', {
    method: 'POST', signal,
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: 'application/json' },
    }),
  });
  if (!response.ok) {
    console.warn('Gemini', model, 'returned', response.status, (await response.text()).slice(0, 300));
    return null;
  }
  const result = await response.json();
  const parts = result.candidates?.[0]?.content?.parts ?? [];
  const pack = cleanPack(JSON.parse(parts.filter(part => !part.thought).map(part => part.text).join('')));
  if (!pack) console.warn('Gemini', model, 'sent no usable lines');
  return pack;
}

export default {
  async fetch(request) {
    const origin = request.headers.get('Origin');
    const allowed = (process.env.DIALOGUE_ORIGINS || '').split(',').map(item => item.trim());
    const headers = { 'Cache-Control': 'no-store', Vary: 'Origin' };
    if (origin) {
      if (origin !== new URL(request.url).origin && !allowed.includes(origin)) {
        return new Response(null, { status: 403, headers });
      }
      headers['Access-Control-Allow-Origin'] = origin;
    }
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: { ...headers,
        'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' } });
    }
    if (request.method !== 'POST') return new Response(null, { status: 405, headers: { ...headers, Allow: 'POST, OPTIONS' } });
    if (!request.headers.get('Content-Type')?.startsWith('application/json')) return new Response(null, { status: 415, headers });
    let summary;
    try {
      const body = await request.text();
      if (body.length > 4096) return new Response(null, { status: 413, headers });
      summary = readSummary(JSON.parse(body));
    } catch { /* Invalid JSON. */ }
    if (!summary) return new Response(null, { status: 400, headers });

    const models = (process.env.GEMINI_MODELS || '').split(',').map(id => id.trim())
      .filter(id => /^[a-zA-Z0-9._-]+$/.test(id)).slice(0, 3);
    const deadline = Date.now() + 9000;
    if (process.env.GEMINI_API_KEY) {
      for (const [index, model] of models.entries()) {
        try {
          const remaining = deadline - Date.now();
          if (remaining <= 0) break;
          const signal = AbortSignal.timeout(Math.ceil(remaining / (models.length - index)));
          const lines = await generate(model, summary, signal);
          if (lines) return Response.json({ model, lines }, { headers });
        } catch (error) {
          // Try the next configured model on timeout, network failure or invalid output.
          console.warn('Gemini', model, 'failed:', error.name, error.message);
        }
      }
    }
    return new Response(null, { status: 503, headers });
  },
};
