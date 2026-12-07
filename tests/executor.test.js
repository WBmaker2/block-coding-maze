const test = require('node:test');
const assert = require('node:assert/strict');
const {
  createState,
  step,
  isWall,
  cellAt
} = require('../js/executor.js');

const LEVEL = {
  grid: [
    '#####',
    '#S.G#',
    '#####'
  ],
  start: { x: 1, y: 1, dir: 'E' },
  maxSteps: 10
};

function command(type, id = type) {
  return { id, type };
}

test('createState는 시작 위치와 방향을 복사한다', () => {
  const state = createState(LEVEL);
  assert.deepEqual(
    { x: state.x, y: state.y, dir: state.dir, status: state.status },
    { x: 1, y: 1, dir: 'E', status: 'running' }
  );
  state.x = 99;
  assert.equal(LEVEL.start.x, 1);
});

test('move는 바라보는 방향으로 한 칸 이동한다', () => {
  const start = createState(LEVEL);
  const moved = step(start, command('move'));
  assert.equal(moved.x, 2);
  assert.equal(moved.y, 1);
  assert.equal(moved.status, 'running');
  assert.equal(start.x, 1);
});

test('turnLeft와 turnRight는 방향을 바꾼다', () => {
  const start = createState(LEVEL);
  assert.equal(step(start, command('turnLeft')).dir, 'N');
  assert.equal(step(start, command('turnRight')).dir, 'S');
});

test('벽으로 이동하면 collision 상태가 된다', () => {
  const state = { ...createState(LEVEL), dir: 'N' };
  const result = step(state, command('move'));
  assert.equal(result.status, 'collision');
  assert.equal(result.y, 1);
});

test('미로 밖으로 나가면 outOfBounds 상태가 된다', () => {
  const level = {
    grid: ['S.G'],
    start: { x: 0, y: 0, dir: 'W' }
  };
  const result = step(createState(level), command('move'));
  assert.equal(result.status, 'outOfBounds');
});

test('목표 칸에 도착하면 won 상태가 된다', () => {
  const state = { ...createState(LEVEL), x: 2, y: 1 };
  const result = step(state, command('move'));
  assert.equal(result.status, 'won');
  assert.equal(result.x, 3);
});

test('terminal 상태에서는 추가 명령을 실행하지 않는다', () => {
  const won = { ...createState(LEVEL), status: 'won' };
  assert.equal(step(won, command('move')), won);
});

test('isWall은 벽과 미로 밖을 모두 벽으로 본다', () => {
  assert.equal(isWall(LEVEL.grid, 0, 0), true);
  assert.equal(isWall(LEVEL.grid, 2, 1), false);
  assert.equal(isWall(LEVEL.grid, -1, 1), true);
  assert.equal(isWall(LEVEL.grid, 9, 9), true);
  assert.equal(cellAt(LEVEL.grid, 2, 1), '.');
  assert.equal(cellAt(LEVEL.grid, -1, 1), null);
});
