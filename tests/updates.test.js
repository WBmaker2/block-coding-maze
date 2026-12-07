const test = require('node:test');
const assert = require('node:assert/strict');
const { UPDATES } = require('../data/updates.js');

test('업데이트 내역은 최신 날짜부터 정렬되어 있다', () => {
  assert.ok(UPDATES.length >= 1);
  const dates = UPDATES.map((entry) => entry.date);
  assert.deepEqual(dates, [...dates].sort().reverse());
});

test('각 업데이트는 날짜와 항목을 가진다', () => {
  for (const entry of UPDATES) {
    assert.match(entry.date, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(Array.isArray(entry.items));
    assert.ok(entry.items.length > 0);
    assert.ok(
      entry.items.every(
        (item) => typeof item === 'string' && item.trim().length > 0
      )
    );
  }
});
