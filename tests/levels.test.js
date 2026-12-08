const test = require('node:test');
const assert = require('node:assert/strict');
const { LEVELS } = require('../data/levels.js');
const { createState, run } = require('../js/executor.js');
const { countBlocks } = require('../js/program.js');

const BASE_BLOCKS = ['move', 'turnLeft', 'turnRight'];
const PHASE2_BLOCKS = ['repeat', 'if'];
const REPEAT_LEVELS = ['l13', 'l14', 'l15'];
const IF_LEVELS = ['l16', 'l17', 'l18'];

function isPhase2Level(level) {
  return Number(level.id.slice(1)) > 12;
}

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

function finishProgram(level, program) {
  let last = createState(level);
  for (const frame of run(program, level)) {
    last = frame.state;
  }
  return last;
}

function blockTypes(program) {
  const types = new Set();

  const visit = (nodes) => {
    for (const node of nodes) {
      types.add(node.type);
      if (node.type === 'repeat') visit(node.children || []);
      if (node.type === 'if') {
        visit(node.children || []);
        visit(node.elseChildren || []);
      }
    }
  };

  visit(program);
  return types;
}

function flatProgramsOfLength(length) {
  const types = ['move', 'turnLeft', 'turnRight'];
  let programs = [[]];

  for (let i = 0; i < length; i += 1) {
    const next = [];
    for (const program of programs) {
      for (const type of types) next.push([...program, type]);
    }
    programs = next;
  }

  return programs;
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

    for (const type of BASE_BLOCKS) {
      assert.ok(level.allowedBlocks.includes(type), `${level.id}는 ${type}를 허용한다`);
    }
    for (const type of level.allowedBlocks) {
      assert.ok(
        [...BASE_BLOCKS, ...PHASE2_BLOCKS].includes(type),
        `${level.id}의 알 수 없는 블록: ${type}`
      );
    }
    if (isPhase2Level(level)) {
      // 새 레벨은 7×7 또는 9×9 미로를 쓴다 (l18은 마지막 레벨이라 9×9).
      assert.ok(
        [7, 9].includes(level.grid.length) && level.grid.length === level.grid[0].length,
        `${level.id}는 7×7 또는 9×9 미로다`
      );
    } else {
      assert.deepEqual(level.allowedBlocks, BASE_BLOCKS);
    }

    assert.ok(level.referenceSolution.length <= level.maxBlocks);
    assert.ok(level.referenceSolution.length <= level.maxSteps);
    assert.ok(level.referenceSolution.every((type) => level.allowedBlocks.includes(type)));

    const result = finish(level, level.referenceSolution);
    assert.equal(result.status, 'won', `${level.id} 참조 풀이가 목표에 도착해야 한다`);

    if (level.referenceProgram) {
      assert.equal(
        countBlocks(level.referenceProgram),
        level.optimalBlocks,
        `${level.id} optimalBlocks는 참조 프로그램의 블록 수와 같다`
      );
      assert.ok(level.optimalBlocks <= level.maxBlocks, `${level.id} 3별 목표는 maxBlocks 이하다`);
      assert.ok(
        level.optimalBlocks < level.referenceSolution.length,
        `${level.id} 참조 프로그램은 평면 풀이보다 적은 블록을 쓴다`
      );
      for (const type of blockTypes(level.referenceProgram)) {
        assert.ok(level.allowedBlocks.includes(type), `${level.id}는 ${type}를 허용한다`);
      }
      assert.equal(
        finishProgram(level, level.referenceProgram).status,
        'won',
        `${level.id} 참조 프로그램이 목표에 도착해야 한다`
      );
    } else {
      assert.equal(level.optimalBlocks, undefined);
    }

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

test('레벨 13~18은 repeat와 if를 가르친다', () => {
  const byId = new Map(LEVELS.map((level) => [level.id, level]));

  for (const id of REPEAT_LEVELS) {
    const level = byId.get(id);
    assert.ok(level, `${id}가 있어야 한다`);
    assert.ok(level.allowedBlocks.includes('repeat'), `${id}는 repeat를 허용한다`);
    assert.ok(level.referenceProgram, `${id}는 참조 프로그램이 있다`);
    assert.ok(
      blockTypes(level.referenceProgram).has('repeat'),
      `${id} 참조 프로그램은 repeat을 쓴다`
    );
  }

  for (const id of IF_LEVELS) {
    const level = byId.get(id);
    assert.ok(level, `${id}가 있어야 한다`);
    assert.ok(level.allowedBlocks.includes('if'), `${id}는 if를 허용한다`);
    assert.ok(level.referenceProgram, `${id}는 참조 프로그램이 있다`);
    assert.ok(
      blockTypes(level.referenceProgram).has('if'),
      `${id} 참조 프로그램은 if를 쓴다`
    );
  }
});

test('if 레벨은 if 없이 optimalBlocks 이하의 블록으로 풀 수 없다', () => {
  const ifLevels = LEVELS.filter((level) => level.allowedBlocks.includes('if'));
  assert.ok(ifLevels.length > 0);

  for (const level of ifLevels) {
    // 지름길 탐색은 블록 수가 적을 때만 한다 (3^1 + ... + 3^5 = 363가지).
    assert.ok(level.optimalBlocks <= 5, `${level.id} 지름길 탐색 범위를 넘었다`);

    for (let length = 1; length <= level.optimalBlocks; length += 1) {
      for (const program of flatProgramsOfLength(length)) {
        assert.notEqual(
          finish(level, program).status,
          'won',
          `${level.id}는 ${program.join(', ')} (${length}블록)만으로 풀 수 없어야 한다`
        );
      }
    }
  }
});
