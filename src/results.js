import { mode, storageKey } from './systems/Study.js';

function loadRuns(condition) {
  try {
    const memory = JSON.parse(localStorage.getItem(storageKey('memory', condition)));
    return (memory?.runHistory ?? []).filter(run => run.mode === condition);
  } catch {
    return [];
  }
}

const adaptive = loadRuns('adaptive');
const control = loadRuns('control');
const all = [...adaptive, ...control];

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function accuracy(correct, total) {
  return Math.round(100 * correct / total) + '%';
}

function drawRecap(run) {
  document.querySelector('#outcome').textContent = run.won ? 'Machine offline' : 'Player defeated';
  const description = [run.mode === 'adaptive' ? 'Adaptive boss' : 'Control boss', 'Run ' + run.run];
  if (run.mode === 'adaptive') {
    description.push(run.modelPredictions
      ? 'Model predicted ' + run.modelCorrect + ' of ' + run.modelPredictions + ' scored dashes.'
      : 'No model forecasts scored this run.');
  }
  document.querySelector('#detail').textContent = description.join(' · ');
  const stats = document.querySelector('#stats');
  stats.replaceChildren();
  for (const [label, value] of [
    ['Run time', run.seconds + 's'], ['Dashes', run.dashes], ['Volleys', run.shots],
    ['Hits taken', run.hitsTaken], ['Boss HP left', Math.ceil(run.bossHealthLeft)],
  ]) {
    const item = element('div');
    item.append(element('dt', label), element('dd', value));
    stats.append(item);
  }
}

const picker = document.querySelector('#run');
if (all.length) {
  document.querySelector('#picker').hidden = false;
  for (const condition of ['adaptive', 'control']) {
    const group = element('optgroup');
    group.label = condition === 'adaptive' ? 'Adaptive boss' : 'Control boss';
    const runs = condition === 'adaptive' ? adaptive : control;
    for (const run of runs.slice().reverse()) {
      const option = new Option(group.label.split(' ')[0] + ' #' + run.run, condition + '-' + run.run);
      group.append(option);
    }
    if (runs.length) picker.append(group);
  }
  const latest = (mode === 'control' ? control : adaptive).at(-1) ?? all.at(-1);
  picker.value = latest.mode + '-' + latest.run;
  drawRecap(latest);
  picker.onchange = () => drawRecap(all.find(run => run.mode + '-' + run.run === picker.value));
}

for (const [label, runs] of [['Adaptive boss', adaptive], ['Control boss', control]]) {
  const wins = runs.filter(run => run.won).length;
  const panel = element('div', undefined, 'mode');
  panel.append(element('b', label), element('strong', runs.length ? accuracy(wins, runs.length) : '—'),
    element('small', runs.length ? wins + ' wins / ' + runs.length + ' fights' : 'No completed fights'));
  document.querySelector('#wins').append(panel);
}

const table = document.querySelector('#accuracy');
for (const run of adaptive.slice().reverse()) {
  const row = table.insertRow();
  row.insertCell().textContent = '#' + run.run;
  for (const name of ['model', 'count']) {
    const cell = row.insertCell();
    const total = run[name + 'Predictions'];
    if (!total) {
      cell.textContent = 'No forecasts';
      continue;
    }
    const correct = run[name + 'Correct'];
    const fraction = accuracy(correct, total);
    cell.append(fraction + ' (' + correct + '/' + total + ')');
    const track = element('span', undefined, 'track');
    const fill = element('span', undefined, 'fill');
    fill.style.width = fraction;
    track.append(fill);
    cell.append(track);
  }
}
if (!adaptive.length) document.querySelector('#empty').textContent = 'Complete an adaptive fight to see prediction scores.';

const button = document.querySelector('#export');
button.disabled = !all.length;
button.onclick = () => {
  const fields = ['mode', 'run', 'won', 'seconds', 'bossHealthLeft', 'dashes', 'shots', 'hitsTaken',
    'firstShotMs', 'meanShotIntervalMs', 'modelCorrect', 'modelPredictions', 'countCorrect', 'countPredictions'];
  const rows = all.map(run => fields.map(key => run[key] ?? '').join(','));
  const url = URL.createObjectURL(new Blob([[fields.join(','), ...rows].join('\r\n')], { type: 'text/csv' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'it-remembers-runs.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
