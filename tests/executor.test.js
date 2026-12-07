const test = require('node:test');
const assert = require('node:assert/strict');
const {
  createState,
  step,
  isWall,
  frontIsWall,
  cellAt,
  flatten,
  run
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

test('flatten은 중첩 repeat을 순서대로 펼친다', () => {
  const program = [
    {
      id: 'r1',
      type: 'repeat',
      count: 2,
      children: [
        { id: 'm1', type: 'move' },
        {
          id: 'r2',
          type: 'repeat',
          count: 2,
          children: [{ id: 't1', type: 'turnLeft' }]
        }
      ]
    }
  ];

  assert.deepEqual(
    flatten(program).map((node) => node.type),
    ['move', 'turnLeft', 'turnLeft', 'move', 'turnLeft', 'turnLeft']
  );
});

test('flatten은 총 명령을 1,000개로 제한한다', () => {
  const program = [
    {
      id: 'r1',
      type: 'repeat',
      count: 2000,
      children: [{ id: 'm1', type: 'move' }]
    }
  ];
  assert.equal(flatten(program).length, 1000);
});

test('flatten은 repeat 깊이 5까지 허용하고 6에서 거부한다', () => {
  function nested(depth) {
    let node = { id: 'm', type: 'move' };
    for (let i = 0; i < depth; i += 1) {
      node = { id: `r${i}`, type: 'repeat', count: 1, children: [node] };
    }
    return [node];
  }

  assert.doesNotThrow(() => flatten(nested(5)));
  assert.throws(() => flatten(nested(6)), RangeError);
});

test('run은 초기 상태부터 한 명령씩 yield한다', () => {
  const frames = [
    ...run(
      [
        { id: 'm1', type: 'move' },
        { id: 'm2', type: 'move' }
      ],
      LEVEL
    )
  ];

  assert.equal(frames.length, 3);
  assert.equal(frames[0].command, null);
  assert.equal(frames[1].state.x, 2);
  assert.equal(frames[2].state.status, 'won');
});

test('목표에 도착하면 남은 명령을 실행하지 않는다', () => {
  const frames = [
    ...run(
      [
        { id: 'm1', type: 'move' },
        { id: 'm2', type: 'move' },
        { id: 'm3', type: 'move' }
      ],
      LEVEL
    )
  ];

  assert.equal(frames.length, 3);
  assert.equal(frames.at(-1).state.status, 'won');
});

test('maxSteps를 넘으면 stepLimit 상태로 끝난다', () => {
  const level = { ...LEVEL, maxSteps: 1 };
  const frames = [
    ...run(
      [
        { id: 'm1', type: 'move' },
        { id: 'm2', type: 'move' }
      ],
      level
    )
  ];

  assert.equal(frames.at(-1).state.status, 'stepLimit');
});

test('명령이 끝났는데 목표가 아니면 incomplete 상태가 된다', () => {
  const level = {
    grid: ['####', '#S.#', '####'],
    start: { x: 1, y: 1, dir: 'E' },
    maxSteps: 10
  };
  const frames = [
    ...run([{ id: 'm1', type: 'move' }], level)
  ];

  assert.equal(frames.at(-1).state.status, 'incomplete');
});

test('충돌이 나면 즉시 실행을 멈춘다', () => {
  const state = { ...createState(LEVEL), dir: 'N' };
  const frames = [
    ...run([{ id: 'm1', type: 'move' }], {
      ...LEVEL,
      start: { x: state.x, y: state.y, dir: 'N' }
    })
  ];

  assert.equal(frames.at(-1).state.status, 'collision');
});

test('flatten은 출력이 없는 중첩 repeat에서 무한 반복하지 않는다', () => {
  const program = [
    {
      id: 'r1',
      type: 'repeat',
      count: 1000,
      children: [
        {
          id: 'r2',
          type: 'repeat',
          count: 1000,
          children: [
            {
              id: 'r3',
              type: 'repeat',
              count: 1000,
              children: [
                {
                  id: 'r4',
                  type: 'repeat',
                  count: 1000,
                  children: [
                    {
                      id: 'r5',
                      type: 'repeat',
                      count: 1000,
                      children: []
                    }
                  ]
                }
              ]
            }
          ]
        }
      ]
    }
  ];

  assert.equal(flatten(program).length, 0);
});

test('frontIsWall은 앞 칸이 벽이거나 미로 밖이면 true다', () => {
  assert.equal(frontIsWall(LEVEL.grid, 1, 1, 'E'), false);
  assert.equal(frontIsWall(LEVEL.grid, 1, 1, 'N'), true);
  assert.equal(frontIsWall(LEVEL.grid, 1, 1, 'S'), true);
  assert.equal(frontIsWall(LEVEL.grid, 0, 1, 'W'), true);
  assert.equal(frontIsWall(LEVEL.grid, 2, 1, 'E'), false);
  assert.equal(frontIsWall(LEVEL.grid, 3, 1, 'E'), true);
});

test('if는 앞이 벽이면 then 분기를 실행한다', () => {
  const level = { ...LEVEL, start: { x: 1, y: 1, dir: 'N' } };
  const program = [
    {
      id: 'i1',
      type: 'if',
      children: [{ id: 'then1', type: 'turnLeft' }],
      elseChildren: [{ id: 'else1', type: 'move' }]
    }
  ];

  const frames = [...run(program, level)];

  assert.deepEqual(
    frames.map((frame) => frame.command && frame.command.id),
    [null, 'then1', null]
  );
  assert.equal(frames[1].state.dir, 'W');
});

test('if는 앞이 길이면 else 분기를 실행한다', () => {
  const program = [
    {
      id: 'i1',
      type: 'if',
      children: [{ id: 'then1', type: 'turnLeft' }],
      elseChildren: [{ id: 'else1', type: 'move' }]
    }
  ];

  const frames = [...run(program, LEVEL)];

  assert.deepEqual(
    frames.map((frame) => frame.command && frame.command.id),
    [null, 'else1', null]
  );
  assert.equal(frames[1].state.x, 2);
});

test('if 조건은 앞선 명령으로 이동한 뒤 새 위치에서 다시 평가된다', () => {
  const level = {
    grid: ['#####', '#S.##', '#####'],
    start: { x: 1, y: 1, dir: 'E' },
    maxSteps: 10
  };
  const program = [
    {
      id: 'i1',
      type: 'if',
      children: [{ id: 'turn1', type: 'turnLeft' }],
      elseChildren: [{ id: 'move1', type: 'move' }]
    },
    {
      id: 'i2',
      type: 'if',
      children: [{ id: 'turn2', type: 'turnRight' }],
      elseChildren: [{ id: 'move2', type: 'move' }]
    }
  ];

  const frames = [...run(program, level)];

  assert.deepEqual(
    frames.map((frame) => frame.command && frame.command.id),
    [null, 'move1', 'turn2', null]
  );
  assert.equal(frames.at(-2).state.dir, 'S');
});

test('중첩 repeat 안의 if가 명령 순서대로 실행된다', () => {
  const level = {
    grid: ['#####', '#S.#', '#####'],
    start: { x: 1, y: 1, dir: 'E' },
    maxSteps: 10
  };
  const program = [
    {
      id: 'r1',
      type: 'repeat',
      count: 2,
      children: [
        {
          id: 'i1',
          type: 'if',
          children: [{ id: 'turn1', type: 'turnLeft' }],
          elseChildren: [{ id: 'move1', type: 'move' }]
        }
      ]
    }
  ];

  const frames = [...run(program, level)];

  assert.deepEqual(
    frames.map((frame) => frame.command && frame.command.id),
    [null, 'move1', 'turn1', null]
  );
  assert.equal(frames.at(-1).state.dir, 'N');
});

test('if 안의 repeat도 명령 순서대로 실행된다', () => {
  const level = { ...LEVEL, start: { x: 1, y: 1, dir: 'N' } };
  const program = [
    {
      id: 'i1',
      type: 'if',
      children: [
        {
          id: 'r1',
          type: 'repeat',
          count: 2,
          children: [{ id: 'turn1', type: 'turnLeft' }]
        }
      ],
      elseChildren: [{ id: 'move1', type: 'move' }]
    }
  ];

  const frames = [...run(program, level)];

  assert.deepEqual(
    frames.map((frame) => frame.command && frame.command.id),
    [null, 'turn1', 'turn1', null]
  );
  assert.equal(frames.at(-1).state.dir, 'S');
});

test('if는 elseChildren이 없으면 아무것도 실행하지 않는다', () => {
  const program = [{ id: 'i1', type: 'if', children: [] }];

  const frames = [...run(program, LEVEL)];

  assert.equal(frames.length, 2);
  assert.equal(frames.at(-1).state.status, 'incomplete');
});

test('run은 출력이 없는 repeat에서 무한 반복하지 않는다', () => {
  const program = [
    {
      id: 'r1',
      type: 'repeat',
      count: 1000,
      children: [
        { id: 'i1', type: 'if', children: [], elseChildren: [] }
      ]
    }
  ];

  const frames = [...run(program, LEVEL)];

  assert.equal(frames.length, 2);
  assert.equal(frames.at(-1).state.status, 'incomplete');
});

test('run은 실행한 명령이 1,000개를 넘지 않는다', () => {
  const program = [
    {
      id: 'r1',
      type: 'repeat',
      count: 2000,
      children: [{ id: 'turn1', type: 'turnLeft' }]
    }
  ];

  const frames = [...run(program, { ...LEVEL, maxSteps: 5000 })];

  assert.equal(frames.filter((frame) => frame.command).length, 1000);
  assert.equal(frames.at(-1).state.status, 'incomplete');
});

test('run은 repeat 깊이 5까지 허용하고 6에서 거부한다', () => {
  function nested(depth) {
    let node = { id: 'm', type: 'move' };
    for (let i = 0; i < depth; i += 1) {
      node = { id: `r${i}`, type: 'repeat', count: 1, children: [node] };
    }
    return [node];
  }

  assert.equal([...run(nested(5), LEVEL)].length, 3);
  assert.throws(() => [...run(nested(6), LEVEL)], RangeError);
});
