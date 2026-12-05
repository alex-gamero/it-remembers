import test from 'node:test';
import assert from 'node:assert/strict';
import { Recorder } from '../src/systems/Recorder.js';
import { Predictor } from '../src/systems/Predictor.js';
import { Deck } from '../src/systems/Deck.js';
import { buildSummary, prepareDialogue, linesFor } from '../src/systems/Dialogue.js';
import handler from '../api/boss-lines.js';

const context = { distanceToBoss: 96, bossSide: 'left', health: 3, phase: 1 };

test('train between runs, then score an unseen dash against model and counting baseline', async () => {
  const recorder = new Recorder();
  const predictor = new Predictor(recorder);
  recorder.startRun();
  assert.equal(predictor.predictDash(context), null);
  for (let i = 0; i < 32; i++) recorder.recordDash('left', context, null, predictor.countPrediction());
  recorder.recordShot();
  recorder.recordShot();
  recorder.endRun(false, 70);
  const first = recorder.memory.runHistory[0];
  assert.equal(first.countPredictions, 28);
  assert.equal(first.modelPredictions, 0);
  assert.ok(Number.isFinite(first.meanShotIntervalMs));
  await predictor.trainBetweenRuns();
  recorder.startRun();
  const prediction = predictor.modelPrediction(context);
  assert.equal(prediction.direction, 'left');
  assert.ok(prediction.confidence > 0.5 && prediction.confidence <= 1);
  recorder.recordDash('right', context, prediction, predictor.countPrediction());
  recorder.endRun(true, 0);
  const second = recorder.memory.runHistory[1];
  assert.equal(second.modelCorrect, 0);
  assert.equal(second.modelPredictions, 1);
  assert.equal(second.mode, 'adaptive');
  assert.equal(second.meanShotIntervalMs, null);
  predictor.model.dispose();
});

function request(body, origin = 'https://game.test') {
  return new Request('https://game.test/api/boss-lines', { method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: origin }, body: JSON.stringify(body) });
}

test('Gemini retries, cleans a partial pack, and falls back on unusable output', async t => {
  const recorder = new Recorder();
  recorder.startRun();
  recorder.endRun(false, 80);
  const deck = new Deck();
  deck.pick('split');
  const summary = buildSummary(recorder, deck);
  assert.equal((await handler.fetch(request(summary, 'https://foreign.test'))).status, 403);
  assert.equal((await handler.fetch(request({}))).status, 400);
  t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 429 }));
  const old = { GEMINI_API_KEY: process.env.GEMINI_API_KEY, GEMINI_MODELS: process.env.GEMINI_MODELS };
  t.after(() => {
    for (const [key, value] of Object.entries(old)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  process.env.GEMINI_API_KEY = 'fixture';
  process.env.GEMINI_MODELS = 'first,second';
  fetch.mock.mockImplementationOnce(async () => Response.json({
    candidates: [{ content: { parts: [{ text: JSON.stringify({ intro: ['run 2.', 'X'.repeat(35)] }) }] } }],
  }), 1);
  const response = await handler.fetch(request(summary));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { model: 'second', lines: { intro: ['RUN 2.'] } });
  assert.equal((await handler.fetch(request(summary))).status, 503);
  assert.equal(fetch.mock.callCount(), 4);
  fetch.mock.mockImplementation(async () => Response.json({ candidates: [{ content: { parts: [{ text: 'bad json' }] } }] }));
  assert.equal((await handler.fetch(request(summary))).status, 503);
  fetch.mock.mockImplementation(async () => { throw new DOMException('Timed out', 'TimeoutError'); });
  assert.equal((await handler.fetch(request(summary))).status, 503);
});

test('late dialogue from an earlier run cannot replace the current pack', async t => {
  const recorder = new Recorder();
  const deck = new Deck();
  const pending = [];
  t.mock.method(globalThis, 'fetch', () => new Promise(resolve => pending.push(resolve)));
  await prepareDialogue(recorder, deck, '/api/boss-lines');
  assert.equal(pending.length, 0);
  recorder.memory.runs = 1;
  const older = prepareDialogue(recorder, deck, '/api/boss-lines');
  await prepareDialogue(recorder, deck, '/api/boss-lines');
  recorder.memory.runs = 2;
  const newer = prepareDialogue(recorder, deck, '/api/boss-lines');
  assert.equal(pending.length, 2);
  pending[1](Response.json({ lines: { intro: ['RUN 3.'] }, model: 'fixture' }));
  await newer;
  pending[0](Response.json({ lines: { intro: ['RUN 2.'] }, model: 'fixture' }));
  await older;
  assert.deepEqual(linesFor('intro'), ['RUN 3.']);
});
