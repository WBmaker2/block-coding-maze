const test = require('node:test');
const assert = require('node:assert/strict');
const { LEVELS } = require('../data/levels.js');
const { createState, run } = require('../js/executor.js');

function toProgram(types) {
  return types.map((type, index) => ({
    id: `test_${index}`,
    type
  }));
}

function finish(level, types) {
  let last = createState(level);
  for (const frame of run(toProgram(types), level)) {
    last = frame.state;
  }
  return last;
}

function passableCells(level) {
  const cells = [];
  level.grid.forEach((row, y) => {
    [...row].forEach((char, x) => {
      if (char !== '#') cells.push([x, y]);
    });
  });
  return cells;
}

function reachableFrom(level) {
  const seen = new Set();
  const queue = [[level.start.x, level.start.y]];

  while (queue.length) {
    const [x, y] = queue.shift();
    const key = `${x},${y}`;
    if (seen.has(key)) continue;
    seen.add(key);

    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const ny = y + dy;
      if (ny < 0 || ny >= level.grid.length) continue;
      if (nx < 0 || nx >= level.grid[0].length) continue;
      if (level.grid[ny][nx] === '#') continue;
      if (!seen.has(`${nx},${ny}`)) queue.push([nx, ny]);
    }
  }

  return seen;
}

test('레벨 ID는 l01부터 순서대로다', () => {
  assert.ok(LEVELS.length >= 12);
  assert.deepEqual(
    LEVELS.map((level) => level.id),
    Array.from({ length: LEVELS.length }, (_, index) => `l${String(index + 1).padStart(2, '0')}`)
  );
});

for (const level of LEVELS) {
  test(`${level.id} 기본 구조와 참조 풀이가 올바르다`, () => {
    assert.ok(level.title);
    assert.ok(level.concept);
    assert.ok(level.hint);
    assert.ok(level.teaching);

    assert.equal(new Set(level.grid.map((row) => row.length)).size, 1);
    assert.ok(level.grid.length >= 3);

    const chars = level.grid.join('');
    assert.equal([...chars].filter((char) => char === 'S').length, 1);
    assert.equal([...chars].filter((char) => char === 'G').length, 1);
    assert.equal(level.grid[level.start.y][level.start.x], 'S');
    assert.ok(['N', 'E', 'S', 'W'].includes(level.start.dir));

    assert.deepEqual(level.allowedBlocks, ['move', 'turnLeft', 'turnRight']);
    assert.ok(level.referenceSolution.length <= level.maxBlocks);
    assert.ok(level.referenceSolution.length <= level.maxSteps);
    assert.ok(level.referenceSolution.every((type) => level.allowedBlocks.includes(type)));

    const result = finish(level, level.referenceSolution);
    assert.equal(result.status, 'won', `${level.id} 참조 풀이가 목표에 도착해야 한다`);

    const reachable = reachableFrom(level);
    const passable = passableCells(level);
    assert.equal(
      reachable.size,
      passable.length,
      `${level.id}의 모든 길이 시작점과 연결되어야 한다`
    );

    for (let x = 0; x < level.grid[0].length; x += 1) {
      assert.equal(level.grid[0][x], '#');
      assert.equal(level.grid[level.grid.length - 1][x], '#');
    }
    for (let y = 0; y < level.grid.length; y += 1) {
      assert.equal(level.grid[y][0], '#');
      assert.equal(level.grid[y][level.grid[y].length - 1], '#');
    }
  });
}

test('디버깅 레벨은 l07~l09이고 시작 프로그램은 아직 클리어하지 못한다', () => {
  const debugLevels = LEVELS.filter((level) => level.starterProgram.length > 0);
  assert.deepEqual(debugLevels.map((level) => level.id), ['l07', 'l08', 'l09']);

  for (const level of debugLevels) {
    assert.ok(
      level.starterProgram.every((type) => level.allowedBlocks.includes(type))
    );
    assert.notEqual(
      finish(level, level.starterProgram).status,
      'won',
      `${level.id} 시작 프로그램은 실패해야 한다`
    );
  }
});
