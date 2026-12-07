const test = require('node:test');
const assert = require('node:assert/strict');
const {
  directionName,
  wallDistance,
  describeState,
  describeMaze,
  starsText
} = require('../js/render.js');

const LEVEL = {
  grid: [
    '#######',
    '#S....#',
    '#.###.#',
    '#...#G#',
    '#######'
  ],
  start: { x: 1, y: 1, dir: 'E' }
};

test('directionName은 한국어 방향 이름을 돌려준다', () => {
  assert.equal(directionName('N'), '북쪽');
  assert.equal(directionName('E'), '동쪽');
  assert.equal(directionName('S'), '남쪽');
  assert.equal(directionName('W'), '서쪽');
});

test('wallDistance는 앞쪽 벽까지의 칸 수를 센다', () => {
  assert.equal(wallDistance(LEVEL.grid, 1, 1, 'E'), 4);
  assert.equal(wallDistance(LEVEL.grid, 1, 1, 'S'), 2);
  assert.equal(wallDistance(LEVEL.grid, 1, 1, 'W'), 0);
});

test('describeState는 위치와 방향, 벽까지의 거리를 설명한다', () => {
  const state = {
    grid: LEVEL.grid,
    x: 1,
    y: 1,
    dir: 'E'
  };
  assert.equal(
    describeState(LEVEL, state),
    '캐릭터는 2행 2열, 동쪽을 보고 있어요. 앞쪽 벽까지 4칸.'
  );
});

test('describeMaze는 미로 크기와 시작/목표 위치를 설명한다', () => {
  assert.equal(
    describeMaze(LEVEL),
    '5행 7열 미로. 시작은 2행 2열, 목표는 4행 6열.'
  );
});

test('starsText는 3칸 기준으로 별을 표시한다', () => {
  assert.equal(starsText(0), '☆☆☆');
  assert.equal(starsText(2), '★★☆');
  assert.equal(starsText(3), '★★★');
  assert.equal(starsText(9), '★★★');
});
