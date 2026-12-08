const test = require('node:test');
const assert = require('node:assert/strict');
const {
  directionName,
  wallDistance,
  describeState,
  describeMaze,
  starsText,
  flattenRows,
  draftCellLabel,
  renderEditor,
  renderLevelSelect
} = require('../js/render.js');
const { createDraft } = require('../js/editor.js');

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

const DRAFT = {
  size: 3,
  cells: [
    ['#', '#', '#'],
    ['#', '.', '.'],
    ['#', '.', '#']
  ],
  start: { x: 1, y: 1, dir: 'E' },
  goal: { x: 2, y: 2 }
};

test('draftCellLabel은 벽 칸을 벽으로 알려준다', () => {
  assert.deepEqual(draftCellLabel(DRAFT, 0, 0), {
    kind: '벽',
    label: '1행 1열, 벽'
  });
});

test('draftCellLabel은 길 칸을 길로 알려준다', () => {
  assert.deepEqual(draftCellLabel(DRAFT, 2, 1), {
    kind: '길',
    label: '2행 3열, 길'
  });
});

test('draftCellLabel은 시작 칸을 알려준다', () => {
  assert.deepEqual(draftCellLabel(DRAFT, 1, 1), {
    kind: '시작',
    label: '2행 2열, 시작 칸'
  });
});

test('draftCellLabel은 목표 칸을 알려준다', () => {
  assert.deepEqual(draftCellLabel(DRAFT, 2, 2), {
    kind: '목표',
    label: '3행 3열, 목표 칸'
  });
});

test('draftCellLabel은 벽 위에 있어도 시작·목표를 먼저 알려준다', () => {
  const draft = { ...DRAFT, start: { x: 0, y: 0, dir: 'E' } };

  assert.equal(draftCellLabel(draft, 0, 0).kind, '시작');
  assert.equal(draftCellLabel(draft, 2, 1).kind, '길');
});

test('renderEditor는 9×9 칸과 메타 입력, 동작 버튼을 그린다', () => {
  const root = { innerHTML: '' };
  const draft = createDraft({ title: '테스트 미로', hint: '<script>' });

  renderEditor(root, {
    draft,
    tool: 'wall',
    errors: ['제목을 입력해 주세요.']
  });

  const cells = root.innerHTML.match(/data-action="paint-cell"/g) || [];
  assert.equal(cells.length, 81);
  assert.match(
    root.innerHTML,
    /data-action="paint-cell"[^>]*data-x="0"[^>]*data-y="0"[^>]*aria-label="1행 1열, 벽"/
  );

  for (const tool of ['wall', 'path', 'start', 'goal']) {
    assert.match(
      root.innerHTML,
      new RegExp(`data-action="set-tool"[^>]*data-tool="${tool}"`)
    );
  }
  for (const field of [
    'title',
    'dir',
    'maxBlocks',
    'maxSteps',
    'hint',
    'teaching',
    'allowedBlocks'
  ]) {
    assert.match(root.innerHTML, new RegExp(`data-field="${field}"`));
  }
  for (const action of ['validate-draft', 'save-draft', 'play-draft', 'back']) {
    assert.match(root.innerHTML, new RegExp(`data-action="${action}"`));
  }

  assert.match(root.innerHTML, /id="editorTitle"[^>]*tabindex="-1"/);

  assert.match(root.innerHTML, /제목을 입력해 주세요\./);
  assert.match(root.innerHTML, /&lt;script&gt;/);
});

test('renderLevelSelect는 미로 만들기·가져오기 버튼과 커스텀 카드 동작을 그린다', () => {
  const root = { innerHTML: '' };

  renderLevelSelect(root, {
    levels: [
      {
        id: 'l1',
        title: '첫 미로',
        concept: '순서',
        teaching: '',
        hint: '',
        grid: ['###', '#S#', '#G#'],
        start: { x: 1, y: 1 }
      }
    ],
    data: { progress: {} },
    customLevels: [
      {
        id: 'c_1',
        title: '내 미로',
        allowedBlocks: ['move'],
        grid: ['###', '#S#', '#G#'],
        start: { x: 1, y: 1 }
      }
    ]
  });

  assert.match(root.innerHTML, /data-action="start-editor"/);
  assert.match(root.innerHTML, /data-action="import-level"/);
  assert.match(root.innerHTML, /내 미로/);

  for (const action of ['play-custom', 'edit-custom', 'share-custom', 'delete-custom']) {
    assert.match(
      root.innerHTML,
      new RegExp(`data-action="${action}"[^>]*data-id="c_1"`)
    );
  }
});
