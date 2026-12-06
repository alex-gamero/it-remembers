import * as tf from '@tensorflow/tfjs';
import { ROOM } from '../config.js';

const directions = ['left', 'right', 'up', 'down'];
const oneHot = (direction) => directions.map((label) => Number(label === direction));

function features(context, history, index) {
  const previous = (offset) => {
    const dash = history[index - offset];
    return dash?.run === context.run ? dash.direction : null;
  };
  return [
    ...oneHot(previous(1)), ...oneHot(previous(2)),
    context.distanceToBoss / Math.hypot(ROOM.width, ROOM.height),
    Number(context.bossSide === 'left'), Math.min(context.health, 10) / 10,
    Number(context.phase === 2),
  ];
}

export async function trainDashModel(history) {
  // CPU avoids competing with Phaser for the WebGL context on small laptops.
  await tf.setBackend('cpu');
  const model = tf.sequential();
  model.add(tf.layers.dense({ inputShape: [12], units: 16, activation: 'relu' }));
  model.add(tf.layers.dense({ units: 4, activation: 'softmax' }));
  const optimizer = tf.train.adam(0.02);
  const inputs = tf.tensor2d(history.map((dash, index) => features(dash, history, index)));
  const labels = tf.tensor2d(history.map((dash) => oneHot(dash.direction)));
  try {
    model.compile({ optimizer, loss: 'categoricalCrossentropy' });
    await model.fit(inputs, labels, { epochs: 12, batchSize: 32, verbose: 0 });
  } catch (error) {
    model.dispose();
    throw error;
  } finally {
    inputs.dispose();
    labels.dispose();
    optimizer.dispose();
  }
  return {
    predict(context, dashes) {
      return tf.tidy(() => {
        const input = tf.tensor2d([features(context, dashes, dashes.length)]);
        const probabilities = model.predict(input).dataSync();
        const confidence = Math.max(...probabilities);
        return { direction: directions[probabilities.indexOf(confidence)], confidence };
      });
    },
    dispose: () => model.dispose(),
  };
}
