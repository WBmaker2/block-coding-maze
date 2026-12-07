const test = require('node:test');
const assert = require('node:assert/strict');
const storage = require('../js/storage.js');

function reset() {
  storage._resetMemory();
  delete global.localStorage;
}

function installMockLocalStorage() {
  const store = new Map();
  global.localStorage = {
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      store.set(key, String(value));
    },
    removeItem(key) {
      store.delete(key);
    }
  };
  return store;
}

test('저장된 값이 없으면 기본 데이터를 돌려준다', () => {
  reset();
  const data = storage.load();
  assert.deepEqual(data.progress, {});
  assert.equal(data.settings.speed, 1);
  assert.equal(data.settings.sound, true);
});

test('save와 load가 localStorage를 사용한다', () => {
  reset();
  installMockLocalStorage();
  const data = storage.load();
  data.settings.speed = 2;
  assert.equal(storage.save(data), true);
  assert.equal(storage.load().settings.speed, 2);
});

test('깨진 JSON은 기본 데이터로 복구한다', () => {
  reset();
  global.localStorage = {
    getItem() {
      return '{broken';
    },
    setItem() {}
  };
  assert.deepEqual(storage.load().progress, {});
});

test('localStorage가 막히면 메모리에 저장한다', () => {
  reset();
  global.localStorage = {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      throw new Error('blocked');
    }
  };

  const data = storage.load();
  data.settings.speed = 4;
  assert.equal(storage.save(data), false);
  assert.equal(storage.load().settings.speed, 4);
});

test('recordResult는 최고 별과 최소 블록 수를 유지한다', () => {
  let data = { progress: {}, settings: { speed: 1, sound: true } };
  data = storage.recordResult(data, 'l01', { stars: 2, blocks: 8 });
  data = storage.recordResult(data, 'l01', { stars: 1, blocks: 6 });

  assert.deepEqual(data.progress.l01, {
    cleared: true,
    stars: 2,
    bestBlocks: 6
  });

  data = storage.recordResult(data, 'l01', { stars: 3, blocks: 9 });
  assert.deepEqual(data.progress.l01, {
    cleared: true,
    stars: 3,
    bestBlocks: 6
  });
});

test('isUnlocked는 이전 레벨 클리어 여부로 판정한다', () => {
  const levels = [{ id: 'l01' }, { id: 'l02' }, { id: 'l03' }];
  const empty = { progress: {} };

  assert.equal(storage.isUnlocked(empty, levels, 0), true);
  assert.equal(storage.isUnlocked(empty, levels, 1), false);

  const cleared = { progress: { l01: { cleared: true } } };
  assert.equal(storage.isUnlocked(cleared, levels, 1), true);
  assert.equal(storage.isUnlocked(cleared, levels, 2), false);
});

test('totalStars는 모든 레벨의 최고 별을 합산한다', () => {
  const levels = [{ id: 'l01' }, { id: 'l02' }, { id: 'l03' }];
  const data = {
    progress: {
      l01: { cleared: true, stars: 3 },
      l02: { cleared: true, stars: 2 }
    }
  };
  assert.equal(storage.totalStars(data, levels), 5);
});
