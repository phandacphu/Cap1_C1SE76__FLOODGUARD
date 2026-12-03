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
  return { ...fetchFloodAreaStatistics('test-token'), requests };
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
  assert.match(screen, /fetchFloodAreaStatistics\(token\)\.combined/);
  assert.match(screen, /<FloodAreaTotals data=\{areas\.data\}/);
  assert.match(management, /fetchFloodAreaStatistics\(token\)/);
  assert.match(management, /<FloodAreaTotals data=\{systemResult\?\.data \?\? null\}/);
  assert.match(management, /onClick=\{\(\) => \{ refresh\(\); refreshHistory\(\); \}\}/);
  assert.match(management, /JSON\.stringify\(\[token, revision, historyRound\]\)/);
  assert.match(totals, /label="Vùng phân tích radar"/);
  assert.doesNotMatch(totals, /label="Vùng trũng"/);
  assert.match(totals, /\?\? "—"/);
});

test('area summary includes unclassified Admin records and deduplicates each map source', async () => {
  const historical = { properties: { id: 'test-history' } };
  const geometry = { type: 'Polygon', coordinates: [[[1, 1], [2, 1], [1, 2], [1, 1]]] };
  const result = statistics({
    history: [historical, historical],
    radar: [{ geometry }, { geometry, properties: { name: 'Duplicate' } }],
    managed: summary(1, 2, 3),
  });
  const [managed, combined] = await Promise.all([result.managed, result.combined]);
  assert.deepEqual(result.requests, [['/admin/flood-areas/summary', 'test-token']]);
  assert.equal(combined.managed, managed);
  assert.deepEqual({ ...managed }, { total: 6, flood: 1, lowLying: 2, unclassified: 3 });
  assert.deepEqual({ ...combined, managed: { ...managed } }, {
    total: 8, historicalPolygons: 1, radarAreas: 1,
    managed: { total: 6, flood: 1, lowLying: 2, unclassified: 3 },
  });
});

test('report removes stale data on range change and blocks late responses and access denial', () => {
  assert.match(screen, /setRange\(next\); setSos\(empty\(\)\)/);
  assert.match(screen, /current === generation\.current/);
  assert.match(screen, /cause\.status === 401 \|\| cause\.status === 403/);
  assert.match(screen, /setLocked\(true\)/);
});

test('empty Admin list can coexist with historical records', async () => {
  const { combined } = statistics({ history: [{ properties: { id: 'test-history' } }] });
  const result = await combined;
  assert.equal(result.managed.total, 0);
  assert.equal(result.historicalPolygons, 1);
  assert.equal(result.total, 1);
});

test('a failed map layer leaves Admin counts available, while missing Admin counts reject the total', async () => {
  const unavailable = statistics({ radar: Promise.reject(new Error('Radar unavailable')) });
  await assert.rejects(unavailable.combined, /Radar unavailable/);
  assert.equal((await unavailable.managed).total, 0);
  const missing = statistics({ managed: { total: 0, byAreaType: { flood: 0, low_lying: 0 } } });
  await assert.rejects(missing.combined, /không khớp/);
  await assert.rejects(missing.managed, /không khớp/);
  const invalidHistory = statistics({ history: [{ properties: {} }] });
  await assert.rejects(invalidHistory.combined, /thiếu mã định danh/);
});

test('safe location counts derive only from authenticated Admin catalogue and known type labels', () => {
  assert.match(api, /fetchAdminSafeLocations\(token\)/);
  assert.match(api, /location\.type \?\? "unclassified"/);
  assert.match(screen, /fetchSafeLocationReport\(token\)/);
  assert.doesNotMatch(screen, /capacity|availableBeds|onlineTeams/);
});
