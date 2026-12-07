const test = require('node:test');
const assert = require('node:assert/strict');
const {
  directionName,
  wallDistance,
  describeState,
  describeMaze,
  starsText,
  flattenRows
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

const NESTED_PROGRAM = [
  { id: 'b_1', type: 'move' },
  {
    id: 'r_2',
    type: 'repeat',
    count: 3,
    children: [
      { id: 'b_3', type: 'turnLeft' },
      {
        id: 'i_4',
        type: 'if',
        children: [{ id: 'b_5', type: 'move' }],
        elseChildren: [{ id: 'b_6', type: 'turnRight' }]
      }
    ]
  }
];

function rowById(rows, id) {
  return rows.find((row) => row.id === id);
}

test('flattenRows는 중첩 블록의 깊이를 계산한다', () => {
  const rows = flattenRows(NESTED_PROGRAM);

  assert.equal(rowById(rows, 'b_1').depth, 0);
  assert.equal(rowById(rows, 'r_2').depth, 0);
  assert.equal(rowById(rows, 'b_3').depth, 1);
  assert.equal(rowById(rows, 'i_4').depth, 1);
  assert.equal(rowById(rows, 'b_5').depth, 2);
  assert.equal(rowById(rows, 'b_6').depth, 2);
});

test('flattenRows는 if의 만약/아니면 라벨 행을 분기 순서대로 만든다', () => {
  const labels = flattenRows(NESTED_PROGRAM)
    .filter((row) => row.type === 'label')
    .map(({ branchLabel, depth }) => ({ branchLabel, depth }));

  assert.deepEqual(labels, [
    { branchLabel: '만약', depth: 2 },
    { branchLabel: '아니면', depth: 2 }
  ]);
});

test('flattenRows는 각 블록의 분기와 분기 안 순서를 담는다', () => {
  const rows = flattenRows(NESTED_PROGRAM);

  assert.equal(rowById(rows, 'b_1').branch, 'root');
  assert.equal(rowById(rows, 'b_1').index, 0);
  assert.equal(rowById(rows, 'r_2').branch, 'root');
  assert.equal(rowById(rows, 'r_2').index, 1);
  assert.equal(rowById(rows, 'b_3').branch, 'then');
  assert.equal(rowById(rows, 'b_3').index, 0);
  assert.equal(rowById(rows, 'b_5').branch, 'then');
  assert.equal(rowById(rows, 'b_5').branchLabel, '만약');
  assert.equal(rowById(rows, 'b_6').branch, 'else');
  assert.equal(rowById(rows, 'b_6').branchLabel, '아니면');
});

test('flattenRows는 repeat 행에 반복 횟수를 담는다', () => {
  const repeat = rowById(flattenRows(NESTED_PROGRAM), 'r_2');

  assert.equal(repeat.type, 'repeat');
  assert.equal(repeat.count, 3);
});

test('flattenRows는 각 분기 끝에 삽입 슬롯을 만든다', () => {
  const slots = flattenRows(NESTED_PROGRAM)
    .filter((row) => row.type === 'slot')
    .map(({ parentId, branch, index, depth }) => ({
      parentId,
      branch,
      index,
      depth
    }));

  assert.deepEqual(slots, [
    { parentId: 'i_4', branch: 'then', index: 1, depth: 2 },
    { parentId: 'i_4', branch: 'else', index: 1, depth: 2 },
    { parentId: 'r_2', branch: 'then', index: 2, depth: 1 },
    { parentId: null, branch: 'root', index: 2, depth: 0 }
  ]);
});

test('flattenRows는 빈 프로그램에도 루트 슬롯을 만든다', () => {
  assert.deepEqual(flattenRows([]), [
    { type: 'slot', parentId: null, branch: 'root', index: 0, depth: 0 }
  ]);
});
