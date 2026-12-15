import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  HISTORY_VERSION, emptyHistory, loadHistory, localDayKey, recordSnapshot,
  saveHistory, startOfLocalDay, summarizeHistory,
} from '../lib/history.mjs';

const DAY_MS = 86400000;
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-aliyun-history-test-'));
after(() => { fs.rmSync(scratch, { recursive: true, force: true }); });

/** Local wall-clock time so day boundaries match the plugin's local-day logic. */
const local = (month, day, hour, minute = 0, year = 2026) => new Date(year, month - 1, day, hour, minute, 0, 0).getTime();

test('localDayKey and startOfLocalDay use the local calendar', () => {
  const noon = local(12, 15, 12, 30);
  assert.equal(localDayKey(noon), '2026-12-15');
  assert.equal(startOfLocalDay(noon), local(12, 15, 0));
  assert.equal(localDayKey(local(1, 1, 0, 5, 2027)), '2027-01-01');
});

test('recordSnapshot keeps changes and day anchors, skips same-day duplicates and old points', () => {
  let state = emptyHistory();
  const morning = local(12, 14, 10);
  state = recordSnapshot(state, { t: morning, total: 300, count: 1 });
  assert.deepEqual(state.snapshots, [{ t: morning, total: 300, count: 1 }]);

  const duplicate = recordSnapshot(state, { t: morning + 60000, total: 300, count: 1 });
  assert.equal(duplicate, state, 'unchanged value on the same day returns the same reference');

  state = recordSnapshot(state, { t: morning + 7200000, total: 281.255, count: 1 });
  assert.equal(state.snapshots.length, 2);
  assert.equal(state.snapshots[1].total, 281.26, 'amounts round to two decimals');

  const nextDay = local(12, 15, 0, 5);
  state = recordSnapshot(state, { t: nextDay, total: 281.26, count: 1 });
  assert.equal(state.snapshots.length, 3, 'a new local day anchors the day even with unchanged value');
  assert.equal(localDayKey(state.snapshots[2].t), '2026-12-15');

  const older = recordSnapshot(state, { t: morning + 1, total: 1, count: 1 });
  assert.equal(older, state, 'out-of-order points are ignored');
  const invalid = recordSnapshot(state, { t: 'nope', total: 1 });
  assert.equal(invalid, state);
});

test('recordSnapshot trims points older than the retention window', () => {
  let state = emptyHistory();
  state = recordSnapshot(state, { t: local(11, 1, 10), total: 300, count: 1 });
  const recent = local(12, 15, 10);
  state = recordSnapshot(state, { t: recent, total: 250, count: 1 });
  assert.equal(state.snapshots.length, 1);
  assert.equal(state.snapshots[0].t, recent);
});

test('summarizeHistory computes today usage and the 7-day daily series', () => {
  let state = emptyHistory();
  for (const point of [
    { t: local(12, 12, 10), total: 300, count: 1 },
    { t: local(12, 12, 18), total: 270, count: 1 },
    { t: local(12, 14, 8), total: 250, count: 1 },
    { t: local(12, 15, 9), total: 200, count: 1 },
  ]) state = recordSnapshot(state, point);
  const now = local(12, 15, 12);
  const summary = summarizeHistory({ ...state, snapshots: [...state.snapshots, { t: now, total: 185.5, count: 1 }] }, now);

  assert.equal(summary.todayUsed, 64.5, 'opening is the last value before today (250), not today\'s first sample');
  assert.equal(summary.todayAdded, 0);
  assert.equal(summary.weekUsed, 114.5);
  assert.equal(summary.maxDailyUsed, 64.5);
  assert.equal(summary.daily.length, 7);
  assert.deepEqual(summary.daily.map(day => day.date), [
    '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13', '2026-12-14', '2026-12-15',
  ]);
  assert.deepEqual(summary.daily.map(day => day.used), [0, 0, 0, 30, 0, 20, 64.5]);
  assert.equal(summary.daily[3].label, '12-12');
  assert.equal(summary.daily[3].weekday, new Date(local(12, 12, 0)).getDay());
  assert.deepEqual(summary.daily.map(day => day.isToday), [false, false, false, false, false, false, true]);
});

test('summarizeHistory reports a negative net change as added balance, not usage', () => {
  let state = emptyHistory();
  state = recordSnapshot(state, { t: local(12, 15, 9), total: 100, count: 1 });
  state = recordSnapshot(state, { t: local(12, 15, 12), total: 150, count: 2 });
  const summary = summarizeHistory(state, local(12, 15, 12));
  assert.equal(summary.todayUsed, 0);
  assert.equal(summary.todayAdded, 50);
  assert.equal(summary.weekUsed, 0);
  assert.equal(summary.maxDailyUsed, 0);
});

test('a single fresh observation reports zero usage and a full seven-day series', () => {
  const t = local(12, 15, 10);
  let state = recordSnapshot(emptyHistory(), { t, total: 281.25, count: 1 });
  const summary = summarizeHistory(state, t + 1000);
  assert.equal(summary.todayUsed, 0);
  assert.equal(summary.todayAdded, 0);
  assert.equal(summary.weekUsed, 0);
  assert.equal(summary.daily.length, 7);
  assert.ok(summary.daily.every(day => day.used === 0));
  state = emptyHistory();
  assert.deepEqual(summarizeHistory(state, t), {
    todayUsed: 0, todayAdded: 0, weekUsed: 0, maxDailyUsed: 0, officialComplete: false, daily: [],
  });
});

test('day boundaries respect variable day lengths across a DST-style calendar', () => {
  const start = startOfLocalDay(local(3, 30, 12));
  const next = new Date(start);
  next.setDate(next.getDate() + 1);
  const now = local(3, 30, 23, 59);
  let state = emptyHistory();
  state = recordSnapshot(state, { t: start + 1000, total: 300, count: 1 });
  state = recordSnapshot(state, { t: start + 3600000, total: 280, count: 1 });
  const summary = summarizeHistory(state, start + 7200000);
  assert.equal(summary.todayUsed, 20);
  assert.equal(summary.daily[6].date, localDayKey(start));
  assert.ok(next.getTime() > start);
  assert.ok(now >= start);
});

test('saveHistory and loadHistory round-trip per account without storing extra fields', () => {
  const file = path.join(scratch, 'nested', 'history.json');
  let state = emptyHistory();
  state = recordSnapshot(state, { t: local(12, 15, 10), total: 200, count: 2 });
  saveHistory(file, 'account-a', state);
  assert.deepEqual(loadHistory(file, 'account-a'), { version: HISTORY_VERSION, snapshots: [{ t: local(12, 15, 10), total: 200, count: 2 }] });
  assert.deepEqual(loadHistory(file, 'account-b'), emptyHistory(), 'another account must not inherit the history');
  const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.deepEqual(Object.keys(raw).sort(), ['accountKey', 'snapshots', 'version']);
  assert.deepEqual(Object.keys(raw.snapshots[0]).sort(), ['count', 't', 'total']);
  assert.deepEqual(fs.readdirSync(path.dirname(file)), ['history.json'], 'no temp file is left behind');
});

test('loadHistory treats corrupt or foreign files as empty history', () => {
  const file = path.join(scratch, 'corrupt.json');
  fs.writeFileSync(file, '{not json');
  assert.deepEqual(loadHistory(file, 'account-a'), emptyHistory());
  fs.writeFileSync(file, JSON.stringify({ version: 99, accountKey: 'account-a', snapshots: [{ t: 1, total: 1 }] }));
  assert.deepEqual(loadHistory(file, 'account-a'), emptyHistory());
  assert.deepEqual(loadHistory(path.join(scratch, 'missing.json'), 'account-a'), emptyHistory());
});

test('a same-day update is recorded and persisted after an atomic save', () => {
  const file = path.join(scratch, 'live.json');
  let state = loadHistory(file, 'account-a');
  const t = local(12, 15, 10);
  state = recordSnapshot(state, { t, total: 281.25, count: 1 });
  saveHistory(file, 'account-a', state);
  state = recordSnapshot(state, { t: t + DAY_MS, total: 281.25, count: 2 });
  saveHistory(file, 'account-a', state);
  const reloaded = loadHistory(file, 'account-a');
  assert.equal(reloaded.snapshots.length, 2);
  assert.equal(reloaded.snapshots[1].count, 2);
});

test('official daily bills replace local estimates for past days while today stays local', () => {
  let state = emptyHistory();
  state = recordSnapshot(state, { t: local(12, 16, 2), total: 294.44, count: 1 });
  state = recordSnapshot(state, { t: local(12, 16, 10), total: 294.25, count: 1 });
  const bills = {
    '2026-12-10': 0, '2026-12-11': 0, '2026-12-12': 0,
    '2026-12-13': 0, '2026-12-14': 0, '2026-12-15': 4.93,
  };
  const summary = summarizeHistory(state, local(12, 16, 10), bills);
  assert.equal(summary.todayUsed, 0.19);
  assert.equal(summary.weekUsed, 5.12, 'yesterday 4.93 from the bill plus today 0.19 locally observed');
  assert.equal(summary.maxDailyUsed, 4.93);
  assert.equal(summary.officialComplete, true);
  assert.deepEqual(summary.daily.map(day => day.used), [0, 0, 0, 0, 0, 4.93, 0.19]);
  assert.deepEqual(summary.daily.map(day => day.source), ['bill', 'bill', 'bill', 'bill', 'bill', 'bill', 'local']);
  assert.deepEqual(summary.daily.map(day => day.available), [true, true, true, true, true, true, true]);
  assert.equal(summary.daily[5].label, '12-15');
  assert.equal(summary.daily[6].label, '12-16');
});

test('without official bill data, past days fall back to local snapshots and unknown days are not shown as zero', () => {
  let state = emptyHistory();
  state = recordSnapshot(state, { t: local(12, 15, 9), total: 280, count: 1 });
  state = recordSnapshot(state, { t: local(12, 15, 18), total: 260, count: 1 });
  state = recordSnapshot(state, { t: local(12, 16, 9), total: 250, count: 1 });
  const partialBills = { '2026-12-15': 19.75 };
  const withPartial = summarizeHistory(state, local(12, 16, 12), partialBills);
  assert.equal(withPartial.officialComplete, false);
  assert.equal(withPartial.daily[5].used, 19.75, 'official value wins when present');
  assert.equal(withPartial.daily[5].source, 'bill');
  assert.equal(withPartial.daily[4].source, 'none');
  assert.equal(withPartial.daily[4].available, false);
  assert.equal(withPartial.daily[4].used, 0);
  assert.equal(withPartial.daily[6].source, 'local');

  const fallback = summarizeHistory(state, local(12, 16, 12), {});
  assert.equal(fallback.officialComplete, false);
  assert.equal(fallback.daily[5].used, 20, 'local 280 -> 260 estimate');
  assert.equal(fallback.daily[5].source, 'local');
  assert.equal(fallback.daily[5].available, true);
  assert.equal(fallback.daily[4].source, 'none');
  assert.equal(fallback.daily[6].used, 10);
  assert.equal(fallback.weekUsed, 30);
});

test('official bills alone can build a chart even before any local snapshot exists', () => {
  const summary = summarizeHistory(emptyHistory(), local(12, 16, 1), { '2026-12-15': 4.93 });
  assert.equal(summary.weekUsed, 4.93);
  assert.equal(summary.todayUsed, 0);
  assert.equal(summary.daily[5].source, 'bill');
  assert.equal(summary.daily[6].source, 'none');
  assert.equal(summary.daily[6].available, false);
});
