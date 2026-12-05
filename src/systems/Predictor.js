import { mode } from './Study.js';

const MINIMUM_DASHES = 4;

export const DIRECTION_VECTORS = {
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
};

export class Predictor {
  constructor(recorder) {
    this.recorder = recorder;
    this.model = null;
  }

  async trainBetweenRuns() {
    const history = this.recorder.memory.dashes;
    if (mode === 'control' || history.length < 20) return;
    try {
      const { trainDashModel } = await import('./DashModel.js');
      const next = await trainDashModel(history);
      this.model?.dispose();
      this.model = next;
    } catch {
      console.info('Dash model unavailable. Using the previous predictor.');
    }
  }

  modelPrediction(context) {
    if (!this.model) return null;
    try {
      return this.model.predict({ ...context, run: this.recorder.runs + 1 }, this.recorder.memory.dashes);
    } catch {
      this.model.dispose();
      this.model = null;
      return null;
    }
  }

  predictDash(context) {
    if (mode === 'control') return null;
    return this.modelPrediction(context) ?? this.countPrediction();
  }

  countPrediction() {
    const counts = this.recorder.memory.dashCounts;
    const total = this.recorder.totalDashes();
    if (total < MINIMUM_DASHES) return null;

    let bestDirection = 'left';
    for (const direction of Object.keys(counts)) {
      if (counts[direction] > counts[bestDirection]) bestDirection = direction;
    }
    return { direction: bestDirection, confidence: counts[bestDirection] / total };
  }
}
