const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');
const ts = require('typescript');

function loadTsModule(filePath, mocks = {}) {
  const exports = {};
  const code = ts.transpileModule(readFileSync(filePath, 'utf8'), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  runInNewContext(code, {
    exports,
    require: (specifier) => {
      if (specifier in mocks) return mocks[specifier];
      throw new Error(`Unexpected require: ${specifier}`);
    },
  });
  return exports;
}

const leaderboard = loadTsModule('lib/leaderboard.ts');
const paretoAxes = loadTsModule('components/charts/pareto-axes.ts', {
  '@/lib/leaderboard': leaderboard,
});
const paretoScale = loadTsModule('components/charts/pareto-scale.ts', {
  '@/components/charts/pareto-axes': paretoAxes,
});
const paretoLayout = loadTsModule('components/charts/pareto-layout.ts');

test('log scale spreads wide cost ranges evenly across decades with readable ticks', () => {
  const costs = [15.47, 33.55, 349.16, 1358.25, 1987.33, 16492.76];
  const spec = paretoScale.buildParetoXScale('cost', costs, 900, 'log');

  assert.equal(spec.mode, 'log');
  assert.ok(spec.ticks.length >= 4, 'produces multiple major ticks');
  assert.ok(spec.minorTicks.length > 0, 'produces minor log ticks');

  // Monotonically increasing and within plot bounds.
  for (const cost of costs) {
    const px = spec.scale(cost);
    assert.ok(px >= 0 && px <= 900, `scaled cost ${cost} in bounds (${px})`);
  }
  const d1 = spec.scale(100) - spec.scale(10);
  const d2 = spec.scale(1000) - spec.scale(100);
  assert.ok(Math.abs(d1 - d2) < 1e-6, 'each decade spans equal pixels');

  // No major tick labels collide at narrow or wide widths.
  for (const width of [360, 900]) {
    const sized = paretoScale.buildParetoXScale('cost', costs, width, 'log');
    for (let i = 1; i < sized.ticks.length; i++) {
      const gap = sized.scale(sized.ticks[i]) - sized.scale(sized.ticks[i - 1]);
      assert.ok(gap >= 55, `tick gap ${gap} >= 55px at width ${width}`);
    }
  }
});

test('log scale for time uses clean hour multiples instead of awkward powers of 10 seconds', () => {
  const timesSec = [39732, 400719, 1397088, 3284490]; // ~11h to ~912h
  const spec = paretoScale.buildParetoXScale('time', timesSec, 900, 'log');

  assert.equal(spec.mode, 'log');
  assert.ok(spec.ticks.length >= 3);
  for (const tick of spec.ticks) {
    assert.equal(tick % 3600, 0, `time log tick ${tick}s is a whole hour`);
  }
  const formatted = spec.ticks.map(paretoAxes.PARETO_AXES.time.format);
  assert.ok(formatted.includes('100h'), `expected 100h tick in ${formatted.join(', ')}`);
});

test('log scale handles single-point filtered datasets safely', () => {
  const spec = paretoScale.buildParetoXScale('cost', [350], 420, 'log');
  assert.equal(spec.mode, 'log');
  assert.ok(spec.ticks.length >= 2);
  const px = spec.scale(350);
  assert.ok(px > 100 && px < 320, `single point sits near center (${px})`);
});

test('release_date stays linear even when log scale is requested', () => {
  const dates = [Date.parse('2026-02-19'), Date.parse('2026-12-11')];
  const spec = paretoScale.buildParetoXScale('release_date', dates, 900, 'log');
  assert.equal(spec.mode, 'linear');
  assert.equal(spec.minorTicks.length, 0);
  assert.equal(spec.ticks.length, 5);
});

test('axis formatting trims trailing .0 on ticks and keeps detail precision', () => {
  assert.equal(paretoAxes.PARETO_AXES.cost.format(1000), '$1k');
  assert.equal(paretoAxes.PARETO_AXES.cost.format(2000), '$2k');
  assert.equal(paretoAxes.PARETO_AXES.cost.format(1500), '$1.5k');
  assert.equal(paretoAxes.PARETO_AXES.cost.formatDetail(1987.33), '$1,987');
  assert.equal(paretoAxes.PARETO_AXES.cost.formatDetail(15.47), '$15.47');
  assert.equal(paretoAxes.PARETO_AXES.tokens.format(1e9), '1B');
  assert.equal(paretoAxes.PARETO_AXES.tokens.format(500e6), '500M');
  assert.equal(paretoAxes.PARETO_AXES.time.format(0), '0');
  assert.equal(paretoAxes.PARETO_AXES.accuracy.formatDetail(71.21), '71.2%');
});

test('identical non-frontier labels are deduplicated so the same model is not repeated', () => {
  const bounds = { left: 72, right: 960, top: 24, bottom: 486 };
  const points = [
    { id: 'f1', cx: 200, cy: 150, half: 4.5, onFrontier: true, y: 70, yCiTop: null, yCiBottom: null, model: 'Top Model', tail: '', agent: 'Codex', reasoning: 'max' },
    { id: 'o1', cx: 600, cy: 200, half: 3.5, onFrontier: false, y: 55, yCiTop: null, yCiBottom: null, model: 'Opus 5', tail: '', agent: 'Claude Code', reasoning: 'xhigh' },
    { id: 'o2', cx: 700, cy: 260, half: 3.5, onFrontier: false, y: 45, yCiTop: null, yCiBottom: null, model: 'Opus 5', tail: '', agent: 'Claude Code', reasoning: 'medium' },
  ];
  const labels = paretoLayout.placeParetoLabels(points, bounds, []);
  const opusLabels = [...labels.values()].filter((l) => l.model === 'Opus 5');
  assert.equal(opusLabels.length, 1);
  assert.equal(opusLabels[0].id, 'o1');
});

test('label placement places all frontier points without overlapping labels or markers', () => {
  const bounds = { left: 72, right: 960, top: 24, bottom: 486 };
  const points = [
    { id: 'f1', cx: 110, cy: 430, half: 4.5, onFrontier: true, y: 11.8, yCiTop: 416, yCiBottom: 444, model: 'Hy4 Flash', tail: '', agent: 'mini-swe-agent', reasoning: 'none' },
    { id: 'f2', cx: 210, cy: 268, half: 4.5, onFrontier: true, y: 47.3, yCiTop: 251, yCiBottom: 285, model: 'Muse Ember 1.1', tail: '', agent: 'Muse Code', reasoning: 'xhigh' },
    { id: 'f3', cx: 510, cy: 202, half: 4.5, onFrontier: true, y: 61.5, yCiTop: 189, yCiBottom: 215, model: 'GPT-6.2 Sol', tail: '', agent: 'Codex', reasoning: 'max' },
    { id: 'f4', cx: 685, cy: 188, half: 4.5, onFrontier: true, y: 64.6, yCiTop: 173, yCiBottom: 203, model: 'Gemini 4 Carbon', tail: '', agent: 'Antigravity CLI', reasoning: 'high' },
    { id: 'f5', cx: 710, cy: 171, half: 4.5, onFrontier: true, y: 68.2, yCiTop: 161, yCiBottom: 181, model: 'GPT-6.3 Astra', tail: '', agent: 'Codex', reasoning: 'max' },
    { id: 'f6', cx: 734, cy: 157, half: 4.5, onFrontier: true, y: 71.2, yCiTop: 144, yCiBottom: 170, model: 'Copilot Fusion', tail: '', agent: 'GitHub Copilot', reasoning: 'max' },
    { id: 'o1', cx: 930, cy: 182, half: 3.5, onFrontier: false, y: 65.8, yCiTop: 169, yCiBottom: 195, model: 'Fable 5.2', tail: '', agent: 'Claude Code', reasoning: 'max' },
  ];
  const frontierPolyline = points
    .filter((p) => p.onFrontier)
    .map((p) => ({ x: p.cx, y: p.cy }));

  const labels = paretoLayout.placeParetoLabels(points, bounds, frontierPolyline);

  for (const p of points.filter((pt) => pt.onFrontier)) {
    assert.ok(labels.has(p.id), `frontier point ${p.model} must receive a label`);
  }

  const placed = [...labels.values()];
  for (let i = 0; i < placed.length; i++) {
    const a = placed[i];
    const boxA = { left: a.x, right: a.x + a.width, top: a.y - a.height / 2, bottom: a.y + a.height / 2 };
    assert.ok(boxA.left >= bounds.left && boxA.right <= bounds.right, `${a.model} inside X bounds`);
    assert.ok(boxA.top >= bounds.top && boxA.bottom <= bounds.bottom, `${a.model} inside Y bounds`);
    for (let j = i + 1; j < placed.length; j++) {
      const b = placed[j];
      const boxB = { left: b.x, right: b.x + b.width, top: b.y - b.height / 2, bottom: b.y + b.height / 2 };
      const overlap =
        boxA.left < boxB.right &&
        boxB.left < boxA.right &&
        boxA.top < boxB.bottom &&
        boxB.top < boxA.bottom;
      assert.equal(overlap, false, `${a.model} must not overlap ${b.model}`);
    }
    for (const p of points) {
      const mBox = { left: p.cx - p.half, right: p.cx + p.half, top: p.cy - p.half, bottom: p.cy + p.half };
      const overlap =
        boxA.left < mBox.right &&
        mBox.left < boxA.right &&
        boxA.top < mBox.bottom &&
        mBox.top < boxA.bottom;
      assert.equal(overlap, false, `${a.model} must not overlap marker ${p.model}`);
    }
  }
});

test('duplicate frontier model names are automatically disambiguated by reasoning or agent', () => {
  const bounds = { left: 72, right: 960, top: 24, bottom: 486 };
  const points = [
    { id: 'a', cx: 240, cy: 250, half: 4.5, onFrontier: true, y: 50.9, yCiTop: null, yCiBottom: null, model: 'GPT-6 Astra', tail: '', agent: 'Codex', reasoning: 'low' },
    { id: 'b', cx: 310, cy: 225, half: 4.5, onFrontier: true, y: 55.2, yCiTop: null, yCiBottom: null, model: 'GPT-6 Astra', tail: '', agent: 'Codex', reasoning: 'medium' },
  ];
  const labels = paretoLayout.placeParetoLabels(points, bounds, []);
  assert.equal(labels.get('a').tail, '(low)');
  assert.equal(labels.get('b').tail, '(medium)');
});
