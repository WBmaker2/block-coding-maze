const test = require('node:test');
const assert = require('node:assert/strict');
const {
  createBlock,
  addBlock,
  removeBlock,
  moveBlock,
  countBlocks,
  findBlock,
  findLocation,
  insertBlock,
  moveBlockTo,
  updateRepeatCount,
  maxRepeatDepth,
  sanitizeProgram
} = require('../js/program.js');

test('addBlock은 원본을 바꾸지 않고 블록을 추가한다', () => {
  const original = [];
  const next = addBlock(original, 'move');

  assert.equal(original.length, 0);
  assert.equal(next.length, 1);
  assert.equal(next[0].type, 'move');
  assert.match(next[0].id, /^b_/);
});

test('addBlock은 지정한 위치에 블록을 넣는다', () => {
  const program = [
    createBlock('move'),
    createBlock('turnLeft')
  ];
  const next = addBlock(program, 'turnRight', 1);

  assert.deepEqual(
    next.map((node) => node.type),
    ['move', 'turnRight', 'turnLeft']
  );
  assert.deepEqual(
    program.map((node) => node.type),
    ['move', 'turnLeft']
  );
});

test('createBlock은 repeat 노드를 만든다', () => {
  const repeat = createBlock('repeat');
  assert.equal(repeat.type, 'repeat');
  assert.equal(repeat.count, 2);
  assert.deepEqual(repeat.children, []);
  assert.match(repeat.id, /^r_/);
});

test('removeBlock은 중첩된 블록도 삭제한다', () => {
  const repeat = {
    id: 'r1',
    type: 'repeat',
    count: 2,
    children: [
      { id: 'm1', type: 'move' },
      { id: 'm2', type: 'move' }
    ]
  };
  const next = removeBlock([repeat], 'm1');

  assert.equal(next[0].children.length, 1);
  assert.equal(next[0].children[0].id, 'm2');
  assert.equal(repeat.children.length, 2);
  assert.notEqual(next[0], repeat);
});

test('moveBlock은 같은 배열 안에서 순서를 바꾼다', () => {
  const program = [
    createBlock('move'),
    createBlock('turnLeft'),
    createBlock('turnRight')
  ];
  const next = moveBlock(program, program[2].id, -1);

  assert.deepEqual(
    next.map((node) => node.type),
    ['move', 'turnRight', 'turnLeft']
  );
  assert.equal(next[0], program[0]);
});

test('moveBlock은 범위를 벗어나면 복사본만 돌려준다', () => {
  const program = [createBlock('move'), createBlock('turnLeft')];
  const next = moveBlock(program, program[0].id, -1);

  assert.deepEqual(
    next.map((node) => node.id),
    program.map((node) => node.id)
  );
  assert.notEqual(next, program);
});

test('countBlocks는 repeat 컨테이너와 자식 블록을 모두 센다', () => {
  const program = [
    {
      id: 'r1',
      type: 'repeat',
      count: 2,
      children: [
        { id: 'm1', type: 'move' },
        { id: 'm2', type: 'move' }
      ]
    },
    { id: 'm3', type: 'move' }
  ];

  assert.equal(countBlocks(program), 4);
});

test('findBlock은 중첩된 블록을 찾는다', () => {
  const program = [
    {
      id: 'r1',
      type: 'repeat',
      count: 2,
      children: [
        { id: 'm1', type: 'move' },
        { id: 'm2', type: 'move' }
      ]
    }
  ];

  assert.equal(findBlock(program, 'm2').id, 'm2');
  assert.equal(findBlock(program, 'nope'), null);
});

test('createBlock은 if 노드를 만든다', () => {
  const ifBlock = createBlock('if');

  assert.equal(ifBlock.type, 'if');
  assert.deepEqual(ifBlock.children, []);
  assert.deepEqual(ifBlock.elseChildren, []);
  assert.match(ifBlock.id, /^i_/);
});

test('findLocation은 root, then, else 분기의 위치를 찾는다', () => {
  const program = [
    {
      id: 'r1',
      type: 'repeat',
      count: 2,
      children: [
        { id: 'm1', type: 'move' },
        {
          id: 'i1',
          type: 'if',
          children: [{ id: 'm2', type: 'move' }],
          elseChildren: [{ id: 't1', type: 'turnLeft' }]
        }
      ]
    },
    { id: 'm3', type: 'move' }
  ];

  assert.deepEqual(findLocation(program, 'm3'), { parentId: null, branch: 'root', index: 1 });
  assert.deepEqual(findLocation(program, 'm1'), { parentId: 'r1', branch: 'then', index: 0 });
  assert.deepEqual(findLocation(program, 'm2'), { parentId: 'i1', branch: 'then', index: 0 });
  assert.deepEqual(findLocation(program, 't1'), { parentId: 'i1', branch: 'else', index: 0 });
  assert.equal(findLocation(program, 'nope'), null);
});

test('insertBlock은 root 끝에 블록을 넣는다', () => {
  const program = [createBlock('move')];
  const block = createBlock('turnLeft');
  const next = insertBlock(program, block, { parentId: null, branch: 'root', index: 1 });

  assert.equal(next.length, 2);
  assert.equal(next[1], block);
});

test('insertBlock은 repeat 자식 중간에 블록을 넣는다', () => {
  const program = [
    {
      id: 'r1',
      type: 'repeat',
      count: 2,
      children: [
        { id: 'm1', type: 'move' },
        { id: 'm2', type: 'move' }
      ]
    }
  ];
  const block = createBlock('turnRight');
  const next = insertBlock(program, block, { parentId: 'r1', branch: 'then', index: 1 });

  assert.deepEqual(next[0].children.map((node) => node.id), ['m1', block.id, 'm2']);
});

test('insertBlock은 if의 else 분기에 블록을 넣는다', () => {
  const program = [
    {
      id: 'i1',
      type: 'if',
      children: [],
      elseChildren: [{ id: 'm1', type: 'move' }]
    }
  ];
  const block = createBlock('turnLeft');
  const next = insertBlock(program, block, { parentId: 'i1', branch: 'else', index: 0 });

  assert.deepEqual(next[0].elseChildren.map((node) => node.id), [block.id, 'm1']);
});

test('insertBlock은 원본 프로그램을 바꾸지 않는다', () => {
  const program = [{ id: 'i1', type: 'if', children: [], elseChildren: [] }];
  const next = insertBlock(program, createBlock('move'), {
    parentId: 'i1',
    branch: 'then',
    index: 0
  });

  assert.equal(program[0].children.length, 0);
  assert.equal(next[0].children.length, 1);
  assert.notEqual(next[0], program[0]);
});

test('removeBlock은 if의 두 분기 안 블록도 삭제한다', () => {
  const program = [
    {
      id: 'i1',
      type: 'if',
      children: [
        { id: 'm1', type: 'move' },
        { id: 'm2', type: 'move' }
      ],
      elseChildren: [{ id: 't1', type: 'turnLeft' }]
    }
  ];
  const afterThen = removeBlock(program, 'm1');
  const afterElse = removeBlock(program, 't1');

  assert.deepEqual(afterThen[0].children.map((node) => node.id), ['m2']);
  assert.deepEqual(afterThen[0].elseChildren.map((node) => node.id), ['t1']);
  assert.deepEqual(afterElse[0].children.map((node) => node.id), ['m1', 'm2']);
  assert.deepEqual(afterElse[0].elseChildren, []);
  assert.equal(program[0].children.length, 2);
  assert.equal(program[0].elseChildren.length, 1);
});

test('moveBlock은 같은 if 분기 안에서만 순서를 바꾼다', () => {
  const program = [
    {
      id: 'i1',
      type: 'if',
      children: [
        { id: 'm1', type: 'move' },
        { id: 't1', type: 'turnLeft' }
      ],
      elseChildren: [
        { id: 'm2', type: 'move' },
        { id: 't2', type: 'turnRight' }
      ]
    }
  ];
  const thenMoved = moveBlock(program, 't1', -1);
  const elseMoved = moveBlock(program, 'm2', 1);

  assert.deepEqual(thenMoved[0].children.map((node) => node.id), ['t1', 'm1']);
  assert.deepEqual(thenMoved[0].elseChildren.map((node) => node.id), ['m2', 't2']);
  assert.deepEqual(elseMoved[0].children.map((node) => node.id), ['m1', 't1']);
  assert.deepEqual(elseMoved[0].elseChildren.map((node) => node.id), ['t2', 'm2']);
});

test('moveBlock은 분기 경계를 넘어가지 않는다', () => {
  const program = [
    {
      id: 'i1',
      type: 'if',
      children: [{ id: 'm1', type: 'move' }],
      elseChildren: [{ id: 'm2', type: 'move' }]
    }
  ];
  const next = moveBlock(program, 'm1', -1);

  assert.deepEqual(next[0].children.map((node) => node.id), ['m1']);
  assert.deepEqual(next[0].elseChildren.map((node) => node.id), ['m2']);
});

test('countBlocks는 if의 then과 else 자식을 모두 센다', () => {
  const program = [
    {
      id: 'i1',
      type: 'if',
      children: [
        { id: 'm1', type: 'move' },
        { id: 'm2', type: 'move' }
      ],
      elseChildren: [{ id: 't1', type: 'turnLeft' }]
    },
    {
      id: 'r1',
      type: 'repeat',
      count: 2,
      children: [
        { id: 'm3', type: 'move' },
        { id: 'm4', type: 'move' }
      ]
    }
  ];

  assert.equal(countBlocks(program), 7);
});

test('updateRepeatCount는 0과 99 사이로 클램프하고 소수는 내린다', () => {
  const program = [{ id: 'r1', type: 'repeat', count: 2, children: [] }];

  assert.equal(updateRepeatCount(program, 'r1', -4)[0].count, 0);
  assert.equal(updateRepeatCount(program, 'r1', 150)[0].count, 99);
  assert.equal(updateRepeatCount(program, 'r1', 4.9)[0].count, 4);
  assert.equal(program[0].count, 2);
});

test('updateRepeatCount는 중첩된 repeat도 갱신한다', () => {
  const program = [
    {
      id: 'i1',
      type: 'if',
      children: [{ id: 'r1', type: 'repeat', count: 2, children: [] }],
      elseChildren: [{ id: 'r2', type: 'repeat', count: 3, children: [] }]
    }
  ];

  assert.equal(updateRepeatCount(program, 'r1', 5)[0].children[0].count, 5);
  assert.equal(updateRepeatCount(program, 'r2', 8)[0].elseChildren[0].count, 8);
  assert.equal(program[0].children[0].count, 2);
  assert.equal(program[0].elseChildren[0].count, 3);
});

test('findBlock은 if 분기 안의 블록도 찾는다', () => {
  const program = [
    {
      id: 'i1',
      type: 'if',
      children: [{ id: 'm1', type: 'move' }],
      elseChildren: [{ id: 't1', type: 'turnLeft' }]
    }
  ];

  assert.equal(findBlock(program, 'm1').id, 'm1');
  assert.equal(findBlock(program, 't1').id, 't1');
});

test('maxRepeatDepth는 repeat이 없으면 0이다', () => {
  assert.equal(maxRepeatDepth([]), 0);
  assert.equal(maxRepeatDepth([{ id: 'm1', type: 'move' }]), 0);
});

test('maxRepeatDepth는 repeat 한 겹이면 1이다', () => {
  const program = [
    {
      id: 'r1',
      type: 'repeat',
      count: 2,
      children: [{ id: 'm1', type: 'move' }]
    }
  ];

  assert.equal(maxRepeatDepth(program), 1);
});

test('maxRepeatDepth는 중첩 repeat을 깊이만큼 센다', () => {
  const program = [
    {
      id: 'r1',
      type: 'repeat',
      count: 2,
      children: [
        {
          id: 'r2',
          type: 'repeat',
          count: 2,
          children: [
            {
              id: 'r3',
              type: 'repeat',
              count: 2,
              children: [{ id: 'm1', type: 'move' }]
            }
          ]
        }
      ]
    }
  ];

  assert.equal(maxRepeatDepth(program), 3);
});

test('maxRepeatDepth는 if 분기 안의 repeat을 같은 깊이로 센다', () => {
  const program = [
    {
      id: 'i1',
      type: 'if',
      children: [{ id: 'r1', type: 'repeat', count: 2, children: [] }],
      elseChildren: []
    }
  ];

  assert.equal(maxRepeatDepth(program), 1);
});

test('maxRepeatDepth는 repeat 안의 if를 추가 깊이로 세지 않는다', () => {
  const program = [
    {
      id: 'r1',
      type: 'repeat',
      count: 2,
      children: [
        {
          id: 'i1',
          type: 'if',
          children: [{ id: 'm1', type: 'move' }],
          elseChildren: []
        }
      ]
    }
  ];

  assert.equal(maxRepeatDepth(program), 1);
});

test('maxRepeatDepth는 가장 깊은 분기의 깊이를 돌려준다', () => {
  const program = [
    {
      id: 'i1',
      type: 'if',
      children: [{ id: 'r1', type: 'repeat', count: 2, children: [] }],
      elseChildren: [
        {
          id: 'r2',
          type: 'repeat',
          count: 2,
          children: [
            { id: 'r3', type: 'repeat', count: 2, children: [] }
          ]
        }
      ]
    }
  ];

  assert.equal(maxRepeatDepth(program), 2);
});

test('moveBlockTo는 같은 분기에서 뒤로 옮길 때 인덱스를 보정한다', () => {
  const program = [
    { id: 'm1', type: 'move' },
    { id: 'm2', type: 'move' },
    { id: 'm3', type: 'move' }
  ];
  const next = moveBlockTo(program, 'm1', { parentId: null, branch: 'root', index: 2 });

  assert.deepEqual(next.map((node) => node.id), ['m2', 'm1', 'm3']);
});

test('moveBlockTo는 같은 분기에서 앞으로 옮긴다', () => {
  const program = [
    { id: 'm1', type: 'move' },
    { id: 'm2', type: 'move' },
    { id: 'm3', type: 'move' }
  ];
  const next = moveBlockTo(program, 'm3', { parentId: null, branch: 'root', index: 0 });

  assert.deepEqual(next.map((node) => node.id), ['m3', 'm1', 'm2']);
  assert.deepEqual(program.map((node) => node.id), ['m1', 'm2', 'm3']);
});

test('moveBlockTo는 repeat 안으로 블록을 옮긴다', () => {
  const program = [
    { id: 'm1', type: 'move' },
    {
      id: 'r1',
      type: 'repeat',
      count: 2,
      children: [{ id: 'm2', type: 'move' }]
    }
  ];
  const next = moveBlockTo(program, 'm1', { parentId: 'r1', branch: 'then', index: 1 });

  assert.deepEqual(next.map((node) => node.id), ['r1']);
  assert.deepEqual(next[0].children.map((node) => node.id), ['m2', 'm1']);
});

test('moveBlockTo는 if의 else 분기로 블록을 옮긴다', () => {
  const program = [
    { id: 'm1', type: 'move' },
    { id: 'i1', type: 'if', children: [], elseChildren: [] }
  ];
  const next = moveBlockTo(program, 'm1', { parentId: 'i1', branch: 'else', index: 0 });

  assert.deepEqual(next.map((node) => node.id), ['i1']);
  assert.deepEqual(next[0].children, []);
  assert.deepEqual(next[0].elseChildren.map((node) => node.id), ['m1']);
});

test('moveBlockTo는 자기 하위 트리로 이동하면 원본을 그대로 돌려준다', () => {
  const program = [
    {
      id: 'r1',
      type: 'repeat',
      count: 2,
      children: [{ id: 'm1', type: 'move' }]
    }
  ];

  assert.equal(
    moveBlockTo(program, 'r1', { parentId: 'r1', branch: 'then', index: 0 }),
    program
  );
  assert.equal(
    moveBlockTo(program, 'r1', { parentId: 'm1', branch: 'root', index: 0 }),
    program
  );
});

test('moveBlockTo는 원본 프로그램을 바꾸지 않는다', () => {
  const program = [
    { id: 'm1', type: 'move' },
    { id: 'r1', type: 'repeat', count: 2, children: [] }
  ];
  const next = moveBlockTo(program, 'm1', { parentId: 'r1', branch: 'then', index: 0 });

  assert.equal(program.length, 2);
  assert.equal(program[1].children.length, 0);
  assert.equal(next[0].children[0].id, 'm1');
  assert.notEqual(next[0], program[1]);
});

test('sanitizeProgram은 유효한 프로그램을 새 블록으로 복원한다', () => {
  const input = [
    { id: 'x1', type: 'move' },
    { id: 'x2', type: 'repeat', count: 3, children: [{ id: 'x3', type: 'turnLeft' }] },
    {
      id: 'x4',
      type: 'if',
      children: [{ id: 'x5', type: 'move' }],
      elseChildren: [{ id: 'x6', type: 'turnRight' }]
    }
  ];

  const out = sanitizeProgram(input);
  assert.deepEqual(out.map((node) => node.type), ['move', 'repeat', 'if']);
  assert.equal(out[1].count, 3);
  assert.equal(out[1].children[0].type, 'turnLeft');
  assert.equal(out[2].children[0].type, 'move');
  assert.equal(out[2].elseChildren[0].type, 'turnRight');
  assert.notEqual(out[0].id, 'x1');
});

test('sanitizeProgram은 알 수 없는 블록과 잘못된 값을 걸러낸다', () => {
  const out = sanitizeProgram([
    { id: 'a', type: 'move' },
    { id: 'b', type: 'hack' },
    null,
    { id: 'c', type: 'repeat', count: 500, children: [{ id: 'd', type: 'move' }] },
    { id: 'e', type: 'repeat', count: -3, children: [] }
  ]);

  assert.deepEqual(out.map((node) => node.type), ['move', 'repeat', 'repeat']);
  assert.equal(out[1].count, 99);
  assert.equal(out[2].count, 0);
  assert.deepEqual(sanitizeProgram('nope'), []);
});

test('sanitizeProgram은 5단계보다 깊은 반복을 자른다', () => {
  let node = { id: 'leaf', type: 'move' };
  for (let i = 0; i < 6; i += 1) {
    node = { id: `r${i}`, type: 'repeat', count: 1, children: [node] };
  }

  let depth = 0;
  let current = sanitizeProgram([node])[0];
  while (current && current.type === 'repeat') {
    depth += 1;
    current = current.children[0];
  }
  assert.equal(depth, 5);
});
