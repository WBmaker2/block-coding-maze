const test = require('node:test');
const assert = require('node:assert/strict');
const {
  createDraft,
  toGrid,
  paintCell,
  validateDraft,
  draftToLevel,
  serializeLevel,
  parseLevelJson,
  levelToDraft
} = require('../js/editor.js');

test('createDraft는 9×9 기본 미로 초안을 만든다', () => {
  const draft = createDraft();

  assert.equal(draft.size, 9);
  assert.equal(draft.cells.length, 9);
  draft.cells.forEach((row) => assert.equal(row.length, 9));

  for (let i = 0; i < 9; i += 1) {
    assert.equal(draft.cells[0][i], '#');
    assert.equal(draft.cells[8][i], '#');
    assert.equal(draft.cells[i][0], '#');
    assert.equal(draft.cells[i][8], '#');
  }
  for (let y = 1; y < 8; y += 1) {
    for (let x = 1; x < 8; x += 1) {
      assert.equal(draft.cells[y][x], '.');
    }
  }

  assert.deepEqual(draft.start, { x: 1, y: 1, dir: 'E' });
  assert.deepEqual(draft.goal, { x: 7, y: 7 });
  assert.ok(typeof draft.title === 'string' && draft.title.length > 0);
  assert.deepEqual(draft.allowedBlocks, ['move', 'turnLeft', 'turnRight']);
  assert.ok(draft.maxBlocks >= 1);
  assert.ok(draft.maxSteps >= 1);
  assert.equal(draft.hint, '');
  assert.equal(draft.teaching, '');
});

test('createDraft는 넘긴 값을 반영하고 배열을 공유하지 않는다', () => {
  const allowedBlocks = ['move'];
  const cells = createDraft().cells;
  const draft = createDraft({
    title: '테스트 미로',
    cells,
    allowedBlocks,
    maxBlocks: 3,
    maxSteps: 10,
    start: { x: 2, y: 2 }
  });

  assert.equal(draft.title, '테스트 미로');
  assert.deepEqual(draft.start, { x: 2, y: 2, dir: 'E' });
  assert.deepEqual(draft.allowedBlocks, ['move']);
  assert.equal(draft.maxBlocks, 3);
  assert.equal(draft.maxSteps, 10);

  allowedBlocks.push('turnLeft');
  cells[1][1] = '#';
  assert.deepEqual(draft.allowedBlocks, ['move']);
  assert.equal(draft.cells[1][1], '.');
});

test('toGrid는 시작과 목표를 S/G로 표시한다', () => {
  const grid = toGrid(createDraft());

  assert.equal(grid.length, 9);
  assert.equal(grid[0], '#########');
  assert.equal(grid[8], '#########');
  assert.equal(grid[1][1], 'S');
  assert.equal(grid[7][7], 'G');
  assert.equal(grid[1][7], '.');
  assert.equal(grid[7][1], '.');
});

test('paintCell은 벽과 길을 칠하고 원본을 바꾸지 않는다', () => {
  const draft = createDraft();
  const walled = paintCell(draft, 3, 3, 'wall');

  assert.notEqual(walled, draft);
  assert.notEqual(walled.cells[3], draft.cells[3]);
  assert.notEqual(walled.start, draft.start);
  assert.equal(walled.cells[3][3], '#');
  assert.equal(draft.cells[3][3], '.');

  const back = paintCell(walled, 3, 3, 'path');
  assert.equal(back.cells[3][3], '.');
  assert.equal(walled.cells[3][3], '#');
});

test('paintCell로 시작을 옮기면 이전 S 표시가 지워진다', () => {
  const moved = paintCell(createDraft(), 2, 2, 'start');
  const grid = toGrid(moved);

  assert.deepEqual(moved.start, { x: 2, y: 2, dir: 'E' });
  assert.equal(grid[2][2], 'S');
  assert.equal(grid[1][1], '.');
});

test('paintCell로 목표를 옮기면 이전 G 표시가 지워진다', () => {
  const moved = paintCell(createDraft(), 5, 4, 'goal');
  const grid = toGrid(moved);

  assert.deepEqual(moved.goal, { x: 5, y: 4 });
  assert.equal(grid[4][5], 'G');
  assert.equal(grid[7][7], '.');
});

test('paintCell은 시작·목표 칸에 벽을 칠하지 않는다', () => {
  const draft = createDraft();
  const onStart = paintCell(draft, draft.start.x, draft.start.y, 'wall');
  const onGoal = paintCell(draft, draft.goal.x, draft.goal.y, 'wall');

  assert.equal(onStart.cells[1][1], '.');
  assert.equal(onGoal.cells[7][7], '.');
  assert.deepEqual(onStart.start, draft.start);
  assert.deepEqual(onGoal.goal, draft.goal);
});

test('paintCell은 테두리와 미로 밖 칠하기를 무시한다', () => {
  const draft = createDraft();

  assert.equal(paintCell(draft, 0, 0, 'path').cells[0][0], '#');
  assert.equal(paintCell(draft, 8, 0, 'path').cells[0][8], '#');

  const outside = paintCell(draft, 99, 99, 'wall');
  assert.notEqual(outside, draft);
  assert.deepEqual(outside.cells, draft.cells);
  assert.deepEqual(outside.start, draft.start);
});

test('paintCell에서 길 칠하기는 시작 표시를 지우지 않는다', () => {
  const painted = paintCell(createDraft(), 1, 1, 'path');
  assert.deepEqual(painted.start, { x: 1, y: 1, dir: 'E' });
});

test('validateDraft는 정상 초안을 통과시킨다', () => {
  assert.deepEqual(validateDraft(createDraft()), { ok: true, errors: [] });
});

test('validateDraft는 제목이 비면 오류를 낸다', () => {
  const result = validateDraft(createDraft({ title: '   ' }));
  assert.equal(result.ok, false);
  assert.ok(result.errors.some((error) => error.includes('제목')));
});

test('validateDraft는 시작과 목표가 같으면 오류를 낸다', () => {
  const result = validateDraft(createDraft({ goal: { x: 1, y: 1 } }));
  assert.equal(result.ok, false);
  assert.ok(result.errors.some(
    (error) => error.includes('시작') && error.includes('목표')
  ));
});

test('validateDraft는 시작 위치가 미로 밖이면 오류를 낸다', () => {
  const result = validateDraft(createDraft({ start: { x: -1, y: 1 } }));
  assert.equal(result.ok, false);
  assert.ok(result.errors.some(
    (error) => error.includes('시작') && error.includes('밖')
  ));
});

test('validateDraft는 시작점과 이어지지 않은 길을 찾아낸다', () => {
  const draft = createDraft();
  const cells = draft.cells.map((row) => row.slice());
  cells[2][3] = '#';
  cells[4][3] = '#';
  cells[3][2] = '#';
  cells[3][4] = '#';

  const result = validateDraft({ ...draft, cells });
  assert.equal(result.ok, false);
  assert.ok(result.errors.some((error) => error.includes('이어지지')));
});

test('validateDraft는 허용 블록이 없으면 오류를 낸다', () => {
  const result = validateDraft(createDraft({ allowedBlocks: [] }));
  assert.equal(result.ok, false);
  assert.ok(result.errors.some((error) => error.includes('블록')));
});

test('validateDraft는 블록·단계 제한 범위를 확인한다', () => {
  assert.equal(validateDraft(createDraft({ maxBlocks: 0 })).ok, false);
  assert.equal(validateDraft(createDraft({ maxBlocks: 101 })).ok, false);
  assert.equal(validateDraft(createDraft({ maxSteps: 0 })).ok, false);
  assert.equal(validateDraft(createDraft({ maxSteps: 501 })).ok, false);
  assert.equal(validateDraft(createDraft({ maxBlocks: 100, maxSteps: 500 })).ok, true);
});

test('draftToLevel은 내장 레벨과 같은 모양의 레벨을 만든다', () => {
  const draft = createDraft({ title: '공유 미로', hint: '힌트', teaching: '배움' });
  const level = draftToLevel(draft, 'c_1');

  assert.equal(level.id, 'c_1');
  assert.equal(level.title, '공유 미로');
  assert.equal(typeof level.concept, 'string');
  assert.deepEqual(level.grid, toGrid(draft));
  assert.deepEqual(level.start, draft.start);
  assert.deepEqual(level.allowedBlocks, draft.allowedBlocks);
  assert.equal(level.maxBlocks, draft.maxBlocks);
  assert.equal(level.maxSteps, draft.maxSteps);
  assert.equal(level.hint, '힌트');
  assert.equal(level.teaching, '배움');
  assert.deepEqual(level.referenceSolution, []);
  assert.deepEqual(level.starterProgram, []);
  assert.equal(level.custom, true);
});

test('serializeLevel과 parseLevelJson은 왕복하고 새 c_ ID를 발급한다', () => {
  const level = draftToLevel(createDraft({ title: '왕복 미로' }), 'c_old');
  const parsed = parseLevelJson(serializeLevel(level));

  assert.equal(parsed.ok, true);
  assert.equal(parsed.level.title, '왕복 미로');
  assert.deepEqual(parsed.level.grid, level.grid);
  assert.deepEqual(parsed.level.start, level.start);
  assert.deepEqual(parsed.level.allowedBlocks, level.allowedBlocks);
  assert.equal(parsed.level.maxBlocks, level.maxBlocks);
  assert.equal(parsed.level.maxSteps, level.maxSteps);
  assert.equal(parsed.level.custom, true);
  assert.match(parsed.level.id, /^c_/);
  assert.notEqual(parsed.level.id, 'c_old');

  const again = parseLevelJson(serializeLevel(level));
  assert.equal(again.ok, true);
  assert.notEqual(again.level.id, parsed.level.id);
});

test('parseLevelJson은 깨진 JSON을 오류로 돌려준다', () => {
  const result = parseLevelJson('{not json');
  assert.equal(result.ok, false);
  assert.match(result.error, /JSON/);
});

test('parseLevelJson은 그리드가 아닌 데이터를 오류로 돌려준다', () => {
  const result = parseLevelJson(JSON.stringify({ title: '그리드 없음' }));
  assert.equal(result.ok, false);
  assert.match(result.error, /그리드/);
});

test('parseLevelJson은 S나 G가 없는 그리드를 오류로 돌려준다', () => {
  const noStart = parseLevelJson(JSON.stringify({
    grid: ['#####', '#...#', '#####'],
    start: { x: 1, y: 1, dir: 'E' }
  }));
  assert.equal(noStart.ok, false);
  assert.match(noStart.error, /S/);

  const noGoal = parseLevelJson(JSON.stringify({
    grid: ['#####', '#S..#', '#####'],
    start: { x: 1, y: 1, dir: 'E' }
  }));
  assert.equal(noGoal.ok, false);
  assert.match(noGoal.error, /G/);
});

test('parseLevelJson은 시작 위치가 S 칸과 다르면 오류로 돌려준다', () => {
  const level = draftToLevel(createDraft(), 'c_x');
  const result = parseLevelJson(JSON.stringify({
    ...level,
    start: { x: 2, y: 2, dir: 'E' }
  }));

  assert.equal(result.ok, false);
  assert.match(result.error, /시작 위치/);
});

test('parseLevelJson은 줄 길이가 다른 그리드를 오류로 돌려준다', () => {
  const result = parseLevelJson(JSON.stringify({
    grid: ['####', '#SG#', '###'],
    start: { x: 1, y: 1, dir: 'E' }
  }));

  assert.equal(result.ok, false);
  assert.match(result.error, /길이/);
});

test('levelToDraft는 레벨을 다시 편집할 초안으로 바꾼다', () => {
  const draft = createDraft({
    title: '수정 미로',
    maxBlocks: 7,
    maxSteps: 12,
    hint: '힌트',
    teaching: '배움'
  });
  const edited = paintCell(paintCell(draft, 4, 4, 'wall'), 3, 3, 'start');
  const restored = levelToDraft(draftToLevel(edited, 'c_edit'));

  assert.equal(restored.size, 9);
  assert.equal(restored.title, '수정 미로');
  assert.deepEqual(restored.cells, edited.cells);
  assert.deepEqual(restored.start, edited.start);
  assert.deepEqual(restored.goal, edited.goal);
  assert.deepEqual(restored.allowedBlocks, edited.allowedBlocks);
  assert.equal(restored.maxBlocks, 7);
  assert.equal(restored.maxSteps, 12);
  assert.equal(restored.hint, '힌트');
  assert.equal(restored.teaching, '배움');

  const chars = restored.cells.flat();
  assert.ok(!chars.includes('S'));
  assert.ok(!chars.includes('G'));
});

test('levelToDraft는 시작 방향을 그대로 보존한다', () => {
  const draft = createDraft({ start: { x: 1, y: 1, dir: 'W' } });
  const restored = levelToDraft(draftToLevel(draft, 'c_dir'));
  assert.equal(restored.start.dir, 'W');
});
