const test = require('node:test');
const assert = require('node:assert/strict');
const {
  createBlock,
  addBlock,
  removeBlock,
  moveBlock,
  countBlocks,
  findBlock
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
