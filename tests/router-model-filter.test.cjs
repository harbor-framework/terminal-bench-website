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
const chartLabels = loadTsModule('components/charts/chart-labels.ts', {
  '@/lib/leaderboard': leaderboard,
});
const filters = loadTsModule('components/leaderboard/use-leaderboard-filters.ts', {
  nuqs: { parseAsStringLiteral: () => ({ withDefault: () => ({ withOptions: () => ({}) }) }), useQueryState: () => [] },
  react: { useMemo: (fn) => fn() },
  '@/components/charts/chart-labels': chartLabels,
  '@/components/leaderboard/leaderboard-toolbar': {},
  '@/lib/leaderboard': leaderboard,
  '@/lib/leaderboard-url-state': {},
});

function makeRow({ id, rank, model, agent = 'Test Agent', accuracy, isRouter }) {
  return {
    id,
    leaderboard_id: 'lb',
    rank,
    metadata: {
      model_display: typeof model === 'string' ? { url: 'https://example.com', label: model } : model,
      agent_display: { url: 'https://example.com', label: agent },
      reasoning_effort: 'max',
      ...(isRouter !== undefined ? { is_router: isRouter } : {}),
    },
    metrics: { accuracy },
    status: 'display',
    created_at: '2026-11-17T00:00:00Z',
    updated_at: '2026-11-17T00:00:00Z',
    n_trials: 330,
  };
}

test('identifies Copilot Fusion and explicit metadata flags as router models', () => {
  const fusion = makeRow({ id: '1', rank: 1, model: 'Copilot Fusion', accuracy: 71.21 });
  const astra = makeRow({ id: '2', rank: 2, model: 'GPT-6.3 Astra', accuracy: 68.18 });
  const explicitRouter = makeRow({ id: '3', rank: 3, model: 'Custom Auto', accuracy: 60, isRouter: true });
  const explicitNonRouter = makeRow({ id: '4', rank: 4, model: 'Copilot Fusion', accuracy: 50, isRouter: false });

  assert.equal(leaderboard.getModelDisplayLabel(fusion), 'Copilot Fusion');
  assert.equal(leaderboard.isRouterModelLabel('Copilot Fusion'), true);
  assert.equal(leaderboard.isRouterModelLabel(' copilot fusion '), true);
  assert.equal(leaderboard.isRouterModelLabel('Opus 5.5'), false);

  assert.equal(leaderboard.isRouterModel(fusion), true);
  assert.equal(leaderboard.isRouterModel(astra), false);
  assert.equal(leaderboard.isRouterModel(explicitRouter), true);
  assert.equal(leaderboard.isRouterModel(explicitNonRouter), false);
});

test('excluding router models removes Copilot Fusion and renumbers remaining ranks', () => {
  const rows = [
    makeRow({ id: '1', rank: 1, model: 'Copilot Fusion', agent: 'GitHub Copilot', accuracy: 71.21 }),
    makeRow({ id: '2', rank: 2, model: 'GPT-6.3 Astra', agent: 'Codex', accuracy: 68.18 }),
    makeRow({ id: '3', rank: 3, model: 'Opus 5.5', agent: 'Claude Code', accuracy: 67.5 }),
  ];

  const included = filters.keepBestEffortRows(filters.applyRouterMode(rows, 'include'));
  assert.deepEqual(
    included.map((r) => [r.rank, leaderboard.getModelDisplayLabel(r)]),
    [
      [1, 'Copilot Fusion'],
      [2, 'GPT-6.3 Astra'],
      [3, 'Opus 5.5'],
    ],
  );

  const excluded = filters.keepBestEffortRows(filters.applyRouterMode(rows, 'exclude'));
  assert.deepEqual(
    excluded.map((r) => [r.rank, leaderboard.getModelDisplayLabel(r)]),
    [
      [1, 'GPT-6.3 Astra'],
      [2, 'Opus 5.5'],
    ],
  );
});
