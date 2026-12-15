/**
 * Local balance history used for the "used today" figure and the 7-day bar
 * chart. Snapshots hold only amounts and timestamps — never credentials — and
 * are compacted to value changes plus one observation per local day.
 */
import fs from 'node:fs';
import path from 'node:path';

export const HISTORY_VERSION = 1;
const DAY_MS = 86400000;
const KEEP_DAYS = 16;
const MAX_SNAPSHOTS = 5000;

function roundMoney(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function pad2(number) {
  return String(number).padStart(2, '0');
}

/** Local calendar day as YYYY-MM-DD (not UTC). */
export function localDayKey(timeMs) {
  const date = new Date(timeMs);
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

/** Epoch milliseconds of local midnight for the day containing `timeMs`. */
export function startOfLocalDay(timeMs) {
  const date = new Date(timeMs);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

/** An empty, immutable-shaped history document. */
export function emptyHistory() {
  return { version: HISTORY_VERSION, snapshots: [] };
}

function isValidSnapshot(point) {
  return point !== null && typeof point === 'object'
    && Number.isFinite(point.t)
    && Number.isFinite(point.total);
}

/**
 * Append one observation if it carries new information.
 * Same-day duplicate values are skipped; a new local day always adds one
 * observation, which anchors day boundaries for the daily summaries.
 * @returns the same state reference when the point was not recorded.
 */
export function recordSnapshot(state, snapshot) {
  const base = state ?? emptyHistory();
  if (!isValidSnapshot(snapshot)) return base;
  const snapshots = Array.isArray(base?.snapshots) ? base.snapshots : [];
  const point = {
    t: Math.round(Number(snapshot.t)),
    total: roundMoney(Number(snapshot.total)),
    count: Number.isFinite(snapshot.count) ? Math.round(Number(snapshot.count)) : 0,
  };
  const last = snapshots[snapshots.length - 1];
  if (last !== undefined) {
    if (point.t < last.t) return base;
    if (last.total === point.total && last.count === point.count && localDayKey(last.t) === localDayKey(point.t)) {
      return base;
    }
  }
  const cutoff = startOfLocalDay(point.t) - KEEP_DAYS * DAY_MS;
  const next = [...snapshots, point].filter(entry => entry.t >= cutoff);
  if (next.length > MAX_SNAPSHOTS) next.splice(0, next.length - MAX_SNAPSHOTS);
  return { version: HISTORY_VERSION, snapshots: next };
}

function valueBefore(snapshots, boundary) {
  let found = null;
  for (const point of snapshots) {
    if (point.t < boundary) found = point.total;
    else break;
  }
  return found;
}

function firstInRange(snapshots, start, end) {
  let found = null;
  for (const point of snapshots) {
    if (point.t >= start && point.t < end) { found = point.total; break; }
    if (point.t >= end) break;
  }
  return found;
}

/**
 * Derive today's observed change and the last seven local days.
 *
 * Past days prefer `officialBills` (a `{ 'YYYY-MM-DD': amount }` map of
 * Alibaba Cloud daily voucher deductions). When a past day is absent there,
 * the recorded snapshots are used instead and marked `source: 'local'`; a day
 * with neither an official bill nor enough local observations is marked
 * `available: false` instead of pretending it was zero. Today is always the
 * live local estimate (the official bill for the current day is not final).
 *
 * When no observation exists before a day starts, the day's first observation
 * is its opening baseline, so a freshly installed plugin reports usage since
 * its first observation rather than inventing history.
 */
export function summarizeHistory(state, now = Date.now(), officialBills = {}) {
  const snapshots = (Array.isArray(state?.snapshots) ? state.snapshots : [])
    .filter(isValidSnapshot)
    .filter(point => point.t <= now)
    .sort((left, right) => left.t - right.t);
  const hasSnapshots = snapshots.length > 0;
  const hasOfficial = officialBills !== null && typeof officialBills === 'object'
    && Object.keys(officialBills).length > 0;
  if (!hasSnapshots && !hasOfficial) {
    return {
      todayUsed: 0, todayAdded: 0, weekUsed: 0, maxDailyUsed: 0,
      officialComplete: false, daily: [],
    };
  }
  const todayStart = startOfLocalDay(now);
  const latest = hasSnapshots ? snapshots[snapshots.length - 1].total : null;
  let todayDelta = 0;
  if (hasSnapshots) {
    const todayOpening = valueBefore(snapshots, todayStart)
      ?? firstInRange(snapshots, todayStart, todayStart + DAY_MS)
      ?? latest;
    todayDelta = roundMoney(todayOpening - latest);
  }

  const daily = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const cursor = new Date(todayStart);
    cursor.setDate(cursor.getDate() - offset);
    const dayStart = cursor.getTime();
    const nextCursor = new Date(dayStart);
    nextCursor.setDate(nextCursor.getDate() + 1);
    const nextStart = nextCursor.getTime();
    const isToday = offset === 0;
    const date = localDayKey(dayStart);
    let opening = null;
    let closing = null;
    let localObserved = false;
    if (hasSnapshots) {
      opening = valueBefore(snapshots, dayStart) ?? firstInRange(snapshots, dayStart, nextStart);
      closing = isToday ? latest : valueBefore(snapshots, nextStart);
      localObserved = opening !== null && closing !== null;
    }
    const localUsed = localObserved ? Math.max(0, roundMoney(opening - closing)) : 0;
    const rawOfficial = !isToday && Object.prototype.hasOwnProperty.call(officialBills, date)
      ? Number(officialBills[date])
      : NaN;
    const official = Number.isFinite(rawOfficial) ? Math.max(0, roundMoney(rawOfficial)) : null;

    let used;
    let source;
    let available;
    if (!isToday && official !== null) {
      used = official;
      source = 'bill';
      available = true;
    } else if (localObserved) {
      used = localUsed;
      source = 'local';
      available = true;
    } else {
      used = 0;
      source = 'none';
      available = false;
    }
    daily.push({
      date,
      label: `${pad2(new Date(dayStart).getMonth() + 1)}-${pad2(new Date(dayStart).getDate())}`,
      weekday: new Date(dayStart).getDay(),
      isToday,
      used,
      source,
      available,
    });
  }
  return {
    todayUsed: Math.max(0, todayDelta),
    todayAdded: Math.max(0, roundMoney(-todayDelta)),
    weekUsed: roundMoney(daily.reduce((sum, day) => sum + day.used, 0)),
    maxDailyUsed: daily.reduce((max, day) => Math.max(max, day.used), 0),
    officialComplete: daily.slice(0, 6).every(day => day.source === 'bill'),
    daily,
  };
}

/** Read the history document for one Alibaba Cloud account; unreadable files reset. */
export function loadHistory(filePath, accountKey) {
  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    if (parsed?.version !== HISTORY_VERSION || parsed?.accountKey !== accountKey || !Array.isArray(parsed.snapshots)) {
      return emptyHistory();
    }
    const snapshots = parsed.snapshots.filter(isValidSnapshot).map(point => ({
      t: Math.round(point.t),
      total: roundMoney(point.total),
      count: Number.isFinite(point.count) ? Math.round(point.count) : 0,
    }));
    return { version: HISTORY_VERSION, snapshots };
  } catch {
    return emptyHistory();
  }
}

/** Atomically persist history (write a sibling temp file, then rename). */
export function saveHistory(filePath, accountKey, state) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const temporary = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  const body = JSON.stringify({ version: HISTORY_VERSION, accountKey, snapshots: state.snapshots });
  try {
    fs.writeFileSync(temporary, body, { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(temporary, filePath);
  } catch (error) {
    try { fs.rmSync(temporary, { force: true }); } catch { /* best-effort temp cleanup */ }
    throw error;
  }
}
