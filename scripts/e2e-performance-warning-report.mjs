// Advisory comparison of independent run medians against the pilot budgets.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const [corePath, supplementalPath] = process.argv.slice(2);
assert(corePath && supplementalPath, 'Usage: node scripts/e2e-performance-warning-report.mjs CORE.json SUPPLEMENTAL.ndjson');
const core = JSON.parse(await readFile(corePath, 'utf8'));
const [metadata, ...supplemental] = (await readFile(supplementalPath, 'utf8')).trim().split('\n').map(line => JSON.parse(line));
assert.equal(core.chromium, metadata.chromium, 'Use the same Chromium version for both sets');
assert.equal(core.cpuThrottle, metadata.cpuThrottle, 'Use the same CPU throttling for both sets');

const labels = ['Calendar first', 'Dashboard first', 'Notes first', 'Calendar repeat', 'Dashboard repeat', 'Notes repeat'];
const views = ['calendar', 'dashboard', 'notes', 'calendar', 'dashboard', 'notes'];
const results = [];
for (const [layout, budgets] of [
  ['desktop', [3700, 1400, 1100, 900, 700, 350, 950]],
  ['phone', [2850, 1300, 950, 700, 550, 400, 600]],
]) {
  const runs = core[layout];
  assert(runs?.every(run => run.readiness === 'planner and all five default widgets'), 'Collect content-ready view samples');
  compare(layout, 'Populated reload', runs.map(run => run.startupMs), budgets[0]);
  for (const [index, label] of labels.entries()) {
    compare(layout, label, runs.map(run => {
      assert.equal(run.timings[index].view, views[index], 'Unexpected view order');
      return run.timings[index].ms;
    }), budgets[index + 1]);
  }
}

const interactions = core.interactions;
compare('desktop', 'Settings first', interactions.map(run => run.settingsMs[0]), 525);
compare('desktop', 'Settings median of seven', interactions.map(run => median(run.settingsMs)), 425);
compare('desktop', 'Commands & notes', interactions.map(run => run.popupMs['Commands & notes']), 550);
compare('desktop', 'Outline options', interactions.map(run => run.popupMs['Outline options']), 275);
compare('desktop', 'Notes scroll median', interactions.map(run => run.scrollMedianMs), 60);
compare('desktop', 'Notes scroll p95', interactions.map(run => run.scrollP95Ms), 160);

for (const [phone, budgets] of [
  [false, [5100, 6400, 1950, 3000, 90, 275, 250, 500]],
  [true, [6100, 7500, 850, 3300, 75, 275, 230, 600]],
]) {
  const layout = phone ? 'phone' : 'desktop';
  const runs = supplemental.filter(run => run.phone === phone);
  assert.equal(runs.length, metadata.runs, 'Missing supplemental runs for ' + layout);
  const measurements = [
    ['Fresh HTTP cache startup', run => run.coldStartup.ms],
    ['Cached startup', run => run.warmStartup.ms],
    ['300-item Grid open', run => run.gridMs],
    ['1,000-block Page open', run => run.pageOpenMs],
    ['Ordinary note typing median', run => run.noteTyping.medianMs],
    ['Ordinary note typing p95', run => run.noteTyping.p95Ms],
    ['Page typing median', run => run.pageTyping.medianMs],
    ['Page typing p95', run => run.pageTyping.p95Ms],
  ];
  for (const [index, [label, measure]] of measurements.entries()) {
    compare(layout, label, runs.map(measure), budgets[index]);
  }
}
console.table(results);

function compare(layout, action, samples, budget) {
  const middle = median(samples);
  results.push({
    layout, action, runs: samples.length,
    medianMs: Math.round(middle), minMs: Math.round(Math.min(...samples)), maxMs: Math.round(Math.max(...samples)),
    budgetMs: budget, advisory: middle > budget ? 'WARNING' : '',
  });
}

function median(samples) {
  assert(samples.length >= 3 && samples.every(Number.isFinite), 'Collect at least three valid results for each measurement');
  const sorted = samples.toSorted((left, right) => left - right);
  return (sorted[Math.floor((sorted.length - 1) / 2)] + sorted[Math.ceil((sorted.length - 1) / 2)]) / 2;
}
