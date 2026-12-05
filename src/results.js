import { storageKey } from './systems/Study.js';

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
function rate(n, total) {
  return total ? Math.round(100 * n / total) + '% (' + n + '/' + total + ')' : 'No observations';
}
function winRate(runs) {
  return rate(runs.filter(run => run.won).length, runs.length);
}
document.querySelector('#wins').textContent = 'Adaptive: ' + winRate(adaptive) + ' · Control: ' + winRate(control);
const table = document.querySelector('#accuracy');
for (const run of adaptive) {
  const row = table.insertRow();
  row.insertCell().textContent = run.run;
  for (const name of ['model', 'count']) {
    const cell = row.insertCell();
    const total = run[name + 'Predictions'];
    const correct = run[name + 'Correct'];
    if (total) {
      const bar = document.createElement('meter');
      bar.value = correct / total;
      bar.setAttribute('aria-label', name + ' accuracy');
      cell.append(bar);
    }
    cell.append(rate(correct, total));
  }
}
if (!adaptive.length) document.querySelector('#empty').textContent = 'Complete an adaptive run to see its accuracy here.';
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
