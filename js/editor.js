(function (global) {
  'use strict';

  const DEFAULT_SIZE = 9;
  const DEFAULT_TITLE = '나만의 미로';
  const DEFAULT_CONCEPT = '커스텀';
  const DEFAULT_ALLOWED_BLOCKS = ['move', 'turnLeft', 'turnRight'];
  const KNOWN_BLOCKS = ['move', 'turnLeft', 'turnRight', 'repeat', 'if'];
  const DIRECTIONS = ['N', 'E', 'S', 'W'];
  const DEFAULT_MAX_BLOCKS = 20;
  const DEFAULT_MAX_STEPS = 40;
  const MAX_BLOCKS_LIMIT = 100;
  const MAX_STEPS_LIMIT = 500;

  let lastCustomId = '';

  function isDirection(value) {
    return DIRECTIONS.includes(value);
  }

  function newCustomId() {
    let id = '';
    do {
      const stamp = Date.now();
      const random = Math.random().toString(36).slice(2, 6).padEnd(4, '0');
      id = `c_${stamp}_${random}`;
    } while (id === lastCustomId);
    lastCustomId = id;
    return id;
  }

  function buildCells(size) {
    const cells = [];
    for (let y = 0; y < size; y += 1) {
      const row = [];
      for (let x = 0; x < size; x += 1) {
        const border = x === 0 || y === 0 || x === size - 1 || y === size - 1;
        row.push(border ? '#' : '.');
      }
      cells.push(row);
    }
    return cells;
  }

  function createDraft(overrides = {}) {
    const size = Number.isInteger(overrides.size) && overrides.size >= 3
      ? overrides.size
      : DEFAULT_SIZE;
    const cells = Array.isArray(overrides.cells)
      ? overrides.cells.map((row) => (Array.isArray(row) ? row.slice() : []))
      : buildCells(size);

    const start = { x: 1, y: 1, dir: 'E', ...(overrides.start || {}) };
    if (!isDirection(start.dir)) start.dir = 'E';
    const goal = { x: size - 2, y: size - 2, ...(overrides.goal || {}) };

    return {
      title: overrides.title !== undefined ? overrides.title : DEFAULT_TITLE,
      size,
      cells,
      start,
      goal,
      allowedBlocks: Array.isArray(overrides.allowedBlocks)
        ? overrides.allowedBlocks.slice()
        : DEFAULT_ALLOWED_BLOCKS.slice(),
      maxBlocks: overrides.maxBlocks !== undefined
        ? overrides.maxBlocks
        : DEFAULT_MAX_BLOCKS,
      maxSteps: overrides.maxSteps !== undefined
        ? overrides.maxSteps
        : DEFAULT_MAX_STEPS,
      hint: overrides.hint !== undefined ? overrides.hint : '',
      teaching: overrides.teaching !== undefined ? overrides.teaching : ''
    };
  }

  function cloneDraft(draft) {
    return {
      ...draft,
      cells: (draft.cells || []).map((row) => row.slice()),
      start: { ...(draft.start || {}) },
      goal: { ...(draft.goal || {}) },
      allowedBlocks: Array.isArray(draft.allowedBlocks)
        ? draft.allowedBlocks.slice()
        : []
    };
  }

  function inBounds(cells, x, y) {
    return Number.isInteger(x) && Number.isInteger(y)
      && y >= 0 && y < cells.length
      && x >= 0 && x < cells[y].length;
  }

  function isBorder(cells, x, y) {
    return x === 0 || y === 0
      || y === cells.length - 1
      || x === cells[y].length - 1;
  }

  function toGrid(draft) {
    const start = draft.start || {};
    const goal = draft.goal || {};
    return (draft.cells || []).map((row, y) => row.map((cell, x) => {
      if (x === start.x && y === start.y) return 'S';
      if (x === goal.x && y === goal.y) return 'G';
      return cell === '#' ? '#' : '.';
    }).join(''));
  }

  function paintCell(draft, x, y, tool) {
    const next = cloneDraft(draft);
    if (!inBounds(next.cells, x, y) || isBorder(next.cells, x, y)) return next;

    const onStart = next.start.x === x && next.start.y === y;
    const onGoal = next.goal.x === x && next.goal.y === y;

    if (tool === 'start') {
      next.start = { ...next.start, x, y };
      next.cells[y][x] = '.';
    } else if (tool === 'goal') {
      next.goal = { ...next.goal, x, y };
      next.cells[y][x] = '.';
    } else if (tool === 'wall') {
      if (!onStart && !onGoal) next.cells[y][x] = '#';
    } else if (tool === 'path') {
      next.cells[y][x] = '.';
    }

    return next;
  }

  function reachableCells(cells, start) {
    const seen = new Set();
    const key = (x, y) => `${x},${y}`;
    const queue = [[start.x, start.y]];
    seen.add(key(start.x, start.y));

    while (queue.length) {
      const [x, y] = queue.shift();
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => {
        const nx = x + dx;
        const ny = y + dy;
        if (!inBounds(cells, nx, ny)) return;
        if (cells[ny][nx] === '#') return;
        if (seen.has(key(nx, ny))) return;
        seen.add(key(nx, ny));
        queue.push([nx, ny]);
      });
    }

    return seen;
  }

  function validateDraft(draft) {
    const errors = [];
    const cells = Array.isArray(draft.cells) ? draft.cells : [];
    const start = draft.start || {};
    const goal = draft.goal || {};

    if (typeof draft.title !== 'string' || !draft.title.trim()) {
      errors.push('제목을 입력해 주세요.');
    }

    const startInside = inBounds(cells, start.x, start.y);
    const goalInside = inBounds(cells, goal.x, goal.y);

    if (startInside && goalInside && start.x === goal.x && start.y === goal.y) {
      errors.push('시작과 목표가 같은 칸이에요.');
    }
    if (!startInside) errors.push('시작 위치가 미로 밖에 있어요.');
    if (!goalInside) errors.push('목표 위치가 미로 밖에 있어요.');

    if (startInside) {
      const reachable = reachableCells(cells, start);
      let disconnected = false;
      for (let y = 0; y < cells.length && !disconnected; y += 1) {
        for (let x = 0; x < cells[y].length; x += 1) {
          if (cells[y][x] !== '#' && !reachable.has(`${x},${y}`)) {
            disconnected = true;
            break;
          }
        }
      }
      if (disconnected) errors.push('시작점과 이어지지 않은 길이 있어요.');
    }

    if (!Array.isArray(draft.allowedBlocks) || draft.allowedBlocks.length === 0) {
      errors.push('허용 블록을 하나 이상 골라 주세요.');
    }

    const maxBlocks = Number(draft.maxBlocks);
    if (!Number.isInteger(maxBlocks) || maxBlocks < 1 || maxBlocks > MAX_BLOCKS_LIMIT) {
      errors.push('블록 수 제한은 1~100 사이여야 해요.');
    }

    const maxSteps = Number(draft.maxSteps);
    if (!Number.isInteger(maxSteps) || maxSteps < 1 || maxSteps > MAX_STEPS_LIMIT) {
      errors.push('실행 단계 제한은 1~500 사이여야 해요.');
    }

    return { ok: errors.length === 0, errors };
  }

  function numeric(value, fallback) {
    const number = Number(value);
    return Number.isFinite(number) ? number : fallback;
  }

  function draftToLevel(draft, id = newCustomId()) {
    const start = draft.start || {};
    return {
      id,
      title: typeof draft.title === 'string' ? draft.title : '',
      concept: DEFAULT_CONCEPT,
      grid: toGrid(draft),
      start: {
        x: start.x,
        y: start.y,
        dir: isDirection(start.dir) ? start.dir : 'E'
      },
      allowedBlocks: Array.isArray(draft.allowedBlocks)
        ? draft.allowedBlocks.slice()
        : [],
      maxBlocks: numeric(draft.maxBlocks, DEFAULT_MAX_BLOCKS),
      maxSteps: numeric(draft.maxSteps, DEFAULT_MAX_STEPS),
      hint: typeof draft.hint === 'string' ? draft.hint : '',
      teaching: typeof draft.teaching === 'string' ? draft.teaching : '',
      referenceSolution: [],
      starterProgram: [],
      custom: true
    };
  }

  function serializeLevel(level) {
    return JSON.stringify(level, null, 2);
  }

  function normalizeBlocks(value) {
    if (!Array.isArray(value)) return DEFAULT_ALLOWED_BLOCKS.slice();
    const blocks = value.filter((block) => KNOWN_BLOCKS.includes(block));
    return blocks.length ? blocks : DEFAULT_ALLOWED_BLOCKS.slice();
  }

  function clampInt(value, fallback, min, max) {
    const number = Math.floor(Number(value));
    if (!Number.isFinite(number)) return fallback;
    return Math.max(min, Math.min(max, number));
  }

  function findMarker(grid, marker) {
    for (let y = 0; y < grid.length; y += 1) {
      const x = grid[y].indexOf(marker);
      if (x !== -1) return { x, y };
    }
    return null;
  }

  function parseLevelJson(text) {
    let data;
    try {
      data = JSON.parse(String(text).replace(/^\uFEFF/, ''));
    } catch (error) {
      return { ok: false, error: 'JSON 형식이 올바르지 않아요.' };
    }

    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      return { ok: false, error: '레벨 데이터 형식이 올바르지 않아요.' };
    }

    if (!Array.isArray(data.grid) || data.grid.length === 0
      || !data.grid.every((row) => typeof row === 'string' && row.length > 0)) {
      return { ok: false, error: '미로 그리드가 없어요.' };
    }

    const width = data.grid[0].length;
    if (!data.grid.every((row) => row.length === width)) {
      return { ok: false, error: '그리드의 모든 줄 길이가 같아야 해요.' };
    }

    const startCell = findMarker(data.grid, 'S');
    const goalCell = findMarker(data.grid, 'G');
    if (!startCell) return { ok: false, error: '시작(S) 칸이 없어요.' };
    if (!goalCell) return { ok: false, error: '목표(G) 칸이 없어요.' };

    const start = data.start;
    if (!start || typeof start !== 'object') {
      return { ok: false, error: '시작 위치가 없어요.' };
    }
    if (start.x !== startCell.x || start.y !== startCell.y) {
      return { ok: false, error: '시작 위치가 S 칸과 맞지 않아요.' };
    }

    const grid = data.grid.map((row, y) => [...row].map((cell, x) => {
      if (x === startCell.x && y === startCell.y) return 'S';
      if (x === goalCell.x && y === goalCell.y) return 'G';
      return cell === '#' ? '#' : '.';
    }).join(''));

    return {
      ok: true,
      level: {
        id: newCustomId(),
        title: typeof data.title === 'string' && data.title.trim()
          ? data.title
          : '가져온 미로',
        concept: typeof data.concept === 'string' && data.concept
          ? data.concept
          : DEFAULT_CONCEPT,
        grid,
        start: {
          x: startCell.x,
          y: startCell.y,
          dir: isDirection(start.dir) ? start.dir : 'E'
        },
        allowedBlocks: normalizeBlocks(data.allowedBlocks),
        maxBlocks: clampInt(data.maxBlocks, DEFAULT_MAX_BLOCKS, 1, MAX_BLOCKS_LIMIT),
        maxSteps: clampInt(data.maxSteps, DEFAULT_MAX_STEPS, 1, MAX_STEPS_LIMIT),
        hint: typeof data.hint === 'string' ? data.hint : '',
        teaching: typeof data.teaching === 'string' ? data.teaching : '',
        referenceSolution: [],
        starterProgram: [],
        custom: true
      }
    };
  }

  function levelToDraft(level = {}) {
    const grid = Array.isArray(level.grid)
      ? level.grid.filter((row) => typeof row === 'string')
      : [];
    const height = grid.length;
    const width = height ? grid[0].length : DEFAULT_SIZE;

    const meta = {
      title: typeof level.title === 'string' ? level.title : DEFAULT_TITLE,
      allowedBlocks: Array.isArray(level.allowedBlocks) && level.allowedBlocks.length
        ? level.allowedBlocks
        : undefined,
      maxBlocks: numeric(level.maxBlocks, DEFAULT_MAX_BLOCKS),
      maxSteps: numeric(level.maxSteps, DEFAULT_MAX_STEPS),
      hint: typeof level.hint === 'string' ? level.hint : '',
      teaching: typeof level.teaching === 'string' ? level.teaching : ''
    };

    if (!height) return createDraft(meta);

    let start = {
      x: Number.isInteger(level.start?.x) ? level.start.x : 1,
      y: Number.isInteger(level.start?.y) ? level.start.y : 1,
      dir: isDirection(level.start?.dir) ? level.start.dir : 'E'
    };
    let goal = { x: Math.max(1, width - 2), y: Math.max(1, height - 2) };

    const cells = grid.map((row, y) => [...row].map((cell, x) => {
      if (cell === 'S') {
        start = { x, y, dir: start.dir };
        return '.';
      }
      if (cell === 'G') {
        goal = { x, y };
        return '.';
      }
      return cell === '#' ? '#' : '.';
    }));

    return createDraft({
      ...meta,
      size: height,
      cells,
      start,
      goal
    });
  }

  const api = {
    createDraft,
    toGrid,
    paintCell,
    validateDraft,
    draftToLevel,
    serializeLevel,
    parseLevelJson,
    levelToDraft,
    newCustomId
  };

  if (typeof module === 'object' && module.exports) module.exports = api;
  else (global.BlockMaze = global.BlockMaze || {}).editor = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
