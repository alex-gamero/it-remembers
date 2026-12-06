function loadRuns() {
  try {
    const memory = JSON.parse(localStorage.getItem('it-remembers:memory:v1'));
    return memory?.runHistory ?? [];
  } catch {
    return [];
  }
}

const all = loadRuns();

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
  document.querySelector('#detail').textContent = ['Run ' + run.run, run.modelPredictions
    ? 'Model predicted ' + run.modelCorrect + ' of ' + run.modelPredictions + ' scored dashes.'
    : 'No model forecasts scored this run.'].join(' · ');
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
  for (const run of all.slice().reverse()) picker.append(new Option('Run #' + run.run, String(run.run)));
  const latest = all.at(-1);
  picker.value = String(latest.run);
  drawRecap(latest);
  picker.onchange = () => drawRecap(all.find(run => String(run.run) === picker.value));
}

const wins = all.filter(run => run.won).length;
const panel = element('div', undefined, 'mode');
panel.append(element('b', 'Player win rate'), element('strong', all.length ? accuracy(wins, all.length) : '—'),
  element('small', all.length ? wins + (wins === 1 ? ' win / ' : ' wins / ') + all.length + (all.length === 1 ? ' fight' : ' fights') : 'No completed fights'));
document.querySelector('#wins').append(panel);

const table = document.querySelector('#accuracy');
for (const run of all.slice().reverse()) {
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
if (!all.length) document.querySelector('#empty').textContent = 'Finish a fight to see prediction scores.';

const button = document.querySelector('#export');
button.disabled = !all.length;
button.onclick = () => {
  const fields = ['run', 'won', 'seconds', 'bossHealthLeft', 'dashes', 'shots', 'hitsTaken',
    'firstShotMs', 'meanShotIntervalMs', 'modelCorrect', 'modelPredictions', 'countCorrect', 'countPredictions'];
  const rows = all.map(run => fields.map(key => run[key] ?? '').join(','));
  const url = URL.createObjectURL(new Blob([[fields.join(','), ...rows].join('\r\n')], { type: 'text/csv' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'it-remembers-runs.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
