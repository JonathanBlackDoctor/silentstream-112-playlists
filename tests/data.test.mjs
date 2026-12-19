import test from 'node:test';
import assert from 'node:assert/strict';
import { dateRange, recentItems, mergeFeed, rangeTitle } from '../data.mjs';
const now = new Date('2026-11-16T05:00:00Z');
const item = (date, id = 'PL_example') => ({ date, status: 'ready', url: `https://www.youtube.com/playlist?list=${id}` });
const feed = items => ({ room: 'm112', items });
test('Korea date rollover controls the inclusive 30-day window', () => {
  assert.deepEqual(dateRange(now), { from: '2026-10-18', to: '2026-11-16' });
  assert.deepEqual(dateRange(new Date('2026-11-16T15:00:00Z')), { from: '2026-10-19', to: '2026-11-17' });
});
test('keep the oldest included day and exclude past/future days', () => {
  assert.deepEqual(recentItems(feed([item('2026-10-17'), item('2026-10-18'), item('2026-11-16'), item('2026-11-17')]), now).map(x => x.date), ['2026-11-16', '2026-10-18']);
});
test('reject unsafe URLs, malformed source and incomplete playlists', () => {
  const rows = [item('2026-11-16'), { ...item('2026-11-15'), url: 'javascript:alert(1)' }, { ...item('2026-11-14'), url: 'https://www.youtube.com.evil.test/playlist?list=PLx' }, { ...item('2026-11-13'), status: 'creating' }, { ...item('2026-11-12'), url: 'https://evil@www.youtube.com/playlist?list=PLx' }];
  assert.equal(recentItems(feed(rows), now).length, 1);
  assert.throws(() => recentItems({ room: 'm113', items: [] }, now));
});
test('merge retains month history and takes corrected URLs from the new feed', () => {
  const result = mergeFeed(feed([item('2026-10-19'), item('2026-11-13', 'PL_old')]), feed([item('2026-11-13', 'PL_new'), item('2026-11-16')]), now);
  assert.deepEqual(result.map(x => x.date), ['2026-11-16', '2026-11-13', '2026-10-19']);
  assert.ok(result[1].url.endsWith('PL_new'));
  assert.throws(() => mergeFeed(feed(result), { items: [] }, now));
});
test('December 2026 exposes the semester and restores 30 days at Korean midnight January 1', () => {
  const start = new Date('2026-11-30T15:00:00Z');
  const end = new Date('2026-12-31T14:59:59Z');
  const january = new Date('2026-12-31T15:00:00Z');
  assert.deepEqual(dateRange(new Date(+start - 1)), { from: '2026-11-01', to: '2026-11-30' });
  assert.deepEqual(dateRange(start), { from: '2026-09-01', to: '2026-12-01' });
  assert.deepEqual(dateRange(end), { from: '2026-09-01', to: '2026-12-31' });
  assert.deepEqual(dateRange(january), { from: '2026-12-03', to: '2027-01-01' });
  assert.equal(rangeTitle(end), '2학기 전체');
  assert.equal(rangeTitle(january), '최근 30일');
  const rows = feed([item('2026-08-31'), item('2026-09-01'), item('2026-11-20'), item('2026-12-18'), item('2027-01-02')]);
  assert.deepEqual(mergeFeed(rows, feed([item('2026-12-19')]), end).map(x => x.date), ['2026-12-19', '2026-12-18', '2026-11-20', '2026-09-01']);
  assert.deepEqual(recentItems(rows, january).map(x => x.date), ['2026-12-18']);
});
