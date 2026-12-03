import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { loader } from './helpers/rescue-warning-loader.cjs';

const api = readFileSync(new URL('../src/pages/admin/reports/reportApi.ts', import.meta.url), 'utf8');
const screen = readFileSync(new URL('../src/pages/admin/reports/AdminReportsUiScreen.tsx', import.meta.url), 'utf8');
const management = readFileSync(new URL('../src/pages/admin/flood-area/FloodAreaManagementScreen.tsx', import.meta.url), 'utf8');
const totals = readFileSync(new URL('../src/pages/admin/flood-area/components/FloodAreaTotals.tsx', import.meta.url), 'utf8');

const summary = (flood, lowLying, unclassified) => ({
  total: flood + lowLying + unclassified,
  byAreaType: { flood, low_lying: lowLying, unclassified },
});

function statistics({ history = [], radar = [], managed = summary(0, 0, 0) } = {}) {
  const requests = [];
  const { fetchFloodAreaStatistics } = loader({
    '../../../api/http': { apiGet: async (path, token) => { requests.push([path, token]); return managed; } },
    './historicalMapService': {
      fetchHistoricalAreas: async () => ({ features: await history }),
      fetchHistoricalRadar: async () => ({ features: await radar }),
    },
  })('pages/admin/flood-area/floodAreaStatistics.ts');
  return { result: fetchFloodAreaStatistics('test-token'), requests };
}

test('SOS summary uses server from/to while warning summary has no date query', () => {
  assert.match(api, /\/admin\/rescue-requests\/summary\?\$\{query\}/);
  assert.match(api, /\/admin\/flood-alerts\/summary"/);
  assert.match(api, /timeZone: "Asia\/Ho_Chi_Minh"/);
  assert.match(api, /setUTCDate/);
  assert.match(api, /parseApiSummary/);
});

test('V2 schema validates global counts without converting errors to zero', () => {
  assert.match(api, /data\.schemaVersion !== 2/);
  assert.match(api, /data\.active as number\) \+ \(data\.inactive as number\)/);
  assert.match(screen, /value=\{warning\.data\.total\}/);
  assert.doesNotMatch(screen, /Không có biểu đồ theo ngày/);
});

test('both screens use the same area request and total cards independent of SOS range', () => {
  assert.match(screen, /const areaRequest = fetchFloodAreaStatistics\(token\)/);
  assert.match(screen, /<FloodAreaTotals data=\{areas\.data\}/);
  assert.match(management, /fetchFloodAreaStatistics\(token\)/);
  assert.match(management, /<FloodAreaTotals data=\{systemResult\?\.data \?\? null\} showDescription=\{false\}/);
  assert.match(management, /onClick=\{\(\) => \{ refresh\(\); refreshHistory\(\); \}\}/);
  assert.match(management, /JSON\.stringify\(\[token, revision, historyRound\]\)/);
  assert.doesNotMatch(management, /Thống kê vùng Admin|admin-area-stats/);
  assert.match(totals, /Tổng vùng không bao gồm vùng Admin chưa phân loại/);
  assert.match(screen, /if \(allowed\(\)\) setAreas\(\{ data: null, loading: false, error: failed\(cause\), stale: false \}\)/);
});

test('area statistics deduplicate map records, add Admin records by type and exclude unclassified', async () => {
  const historical = { properties: { id: 'test-history' } };
  const geometry = { type: 'Polygon', coordinates: [[[1, 1], [2, 1], [1, 2], [1, 1]]] };
  const result = statistics({
    history: [historical, historical],
    radar: [{ geometry }, { geometry, properties: { name: 'Duplicate' } }],
    managed: summary(1, 2, 3),
  });
  const combined = await result.result;
  assert.deepEqual(result.requests, [['/admin/flood-areas/summary', 'test-token']]);
  assert.deepEqual({ ...combined }, { total: 5, flood: 2, lowLying: 3 });
});

test('the shared summary renders three cards with or without the description', () => {
  const { FloodAreaTotals } = loader({
    '../../components/KpiCard': { KpiCard: 'test-kpi' },
  })('pages/admin/flood-area/components/FloodAreaTotals.tsx');
  const cards = (data, showDescription) => Array.from(FloodAreaTotals({ data, showDescription }).props.children[1].props.children,
    ({ props }) => [props.label, props.value]);
  assert.deepEqual(cards({ total: 5, flood: 2, lowLying: 3 }),
    [['Tổng vùng', '5'], ['Vùng ngập', '2'], ['Vùng trũng', '3']]);
  assert.deepEqual(cards({ total: 0, flood: 0, lowLying: 0 }),
    [['Tổng vùng', '0'], ['Vùng ngập', '0'], ['Vùng trũng', '0']]);
  assert.deepEqual(cards(null, false),
    [['Tổng vùng', '—'], ['Vùng ngập', '—'], ['Vùng trũng', '—']]);
  assert.equal(FloodAreaTotals({ data: null }).props.children[0].type, 'p');
  assert.equal(FloodAreaTotals({ data: null, showDescription: false }).props.children[0], false);
});

test('report removes stale data on range change and blocks late responses and access denial', () => {
  assert.match(screen, /setRange\(next\); setSos\(empty\(\)\)/);
  assert.match(screen, /current === generation\.current/);
  assert.match(screen, /cause\.status === 401 \|\| cause\.status === 403/);
  assert.match(screen, /setLocked\(true\)/);
});

test('empty Admin list can coexist with historical records', async () => {
  const { result } = statistics({ history: [{ properties: { id: 'test-history' } }] });
  assert.deepEqual({ ...await result }, { total: 1, flood: 1, lowLying: 0 });
});

test('a failed map layer or missing Admin counts rejects the total', async () => {
  const unavailable = statistics({ radar: Promise.reject(new Error('Radar unavailable')) });
  await assert.rejects(unavailable.result, /Radar unavailable/);
  const missing = statistics({ managed: { total: 0, byAreaType: { flood: 0, low_lying: 0 } } });
  await assert.rejects(missing.result, /không khớp/);
  const invalidHistory = statistics({ history: [{ properties: {} }] });
  await assert.rejects(invalidHistory.result, /thiếu mã định danh/);
});

test('safe location counts derive only from authenticated Admin catalogue and known type labels', () => {
  assert.match(api, /fetchAdminSafeLocations\(token\)/);
  assert.match(api, /location\.type \?\? "unclassified"/);
  assert.match(screen, /fetchSafeLocationReport\(token\)/);
  assert.doesNotMatch(screen, /capacity|availableBeds|onlineTeams/);
});
