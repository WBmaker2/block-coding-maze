(function (global) {
  'use strict';

  const DIR_DELTA = {
    N: [0, -1],
    E: [1, 0],
    S: [0, 1],
    W: [-1, 0]
  };

  const LEFT = { N: 'W', W: 'S', S: 'E', E: 'N' };
  const RIGHT = { N: 'E', E: 'S', S: 'W', W: 'N' };

  function cellAt(grid, x, y) {
    if (y < 0 || y >= grid.length) return null;
    if (x < 0 || x >= grid[y].length) return null;
    return grid[y][x];
  }

  function isWall(grid, x, y) {
    const cell = cellAt(grid, x, y);
    return cell === null || cell === '#';
  }

  function frontIsWall(grid, x, y, dir) {
    const [dx, dy] = DIR_DELTA[dir];
    return isWall(grid, x + dx, y + dy);
  }

  function createState(level) {
    return {
      grid: level.grid,
      x: level.start.x,
      y: level.start.y,
      dir: level.start.dir,
      status: 'running'
    };
  }

  function step(state, command) {
    if (state.status !== 'running') return state;

    if (command.type === 'turnLeft') {
      return { ...state, dir: LEFT[state.dir] };
    }
    if (command.type === 'turnRight') {
      return { ...state, dir: RIGHT[state.dir] };
    }
    if (command.type !== 'move') {
      throw new Error(`알 수 없는 블록: ${command.type}`);
    }

    const [dx, dy] = DIR_DELTA[state.dir];
    const nx = state.x + dx;
    const ny = state.y + dy;
    const cell = cellAt(state.grid, nx, ny);

    if (cell === null) {
      return { ...state, status: 'outOfBounds' };
    }
    if (cell === '#') {
      return { ...state, status: 'collision' };
    }

    const next = { ...state, x: nx, y: ny };
    if (cell === 'G') next.status = 'won';
    return next;
  }

  const MAX_COMMANDS = 1000;
  const MAX_REPEAT_DEPTH = 5;

  // 반복 전용 호환 API. if 분기는 run이 실행 시점에 평가한다.
  function flatten(program, limit = MAX_COMMANDS) {
    const out = [];

    function visit(nodes, depth) {
      if (depth > MAX_REPEAT_DEPTH) {
        throw new RangeError('반복 블록이 너무 깊어요');
      }
      for (const node of nodes) {
        if (out.length >= limit) return;
        if (node.type === 'repeat') {
          const count = Math.max(
            0,
            Math.min(Number(node.count) || 0, limit)
          );
          for (let i = 0; i < count && out.length < limit; i += 1) {
            const before = out.length;
            visit(node.children || [], depth + 1);
            if (out.length === before) break;
          }
        } else {
          out.push(node);
        }
      }
    }

    visit(program, 0);
    return out;
  }

  // 프로그램 트리를 실행 시점에 펼친다. if는 readState()의 현재 상태로 분기를
  // 고르고, repeat은 자식 출력이 없으면 한 번만 시도하고 중단한다.
  function* expand(program, readState, limit = MAX_COMMANDS) {
    let issued = 0;

    function* visit(nodes, depth) {
      if (depth > MAX_REPEAT_DEPTH) {
        throw new RangeError('반복 블록이 너무 깊어요');
      }
      for (const node of nodes) {
        if (issued >= limit) return;
        if (node.type === 'repeat') {
          const count = Math.max(0, Math.min(Number(node.count) || 0, limit));
          for (let i = 0; i < count && issued < limit; i += 1) {
            const before = issued;
            yield* visit(node.children || [], depth + 1);
            if (issued === before) break;
          }
        } else if (node.type === 'if') {
          const state = readState();
          const branch = frontIsWall(state.grid, state.x, state.y, state.dir)
            ? node.children
            : node.elseChildren;
          yield* visit(branch || [], depth);
        } else {
          issued += 1;
          yield node;
        }
      }
    }

    yield* visit(program, 0);
  }

  function* run(program, level, options = {}) {
    const maxSteps = options.maxSteps ?? level.maxSteps ?? 500;
    let state = createState(level);
    const commands = expand(program, () => state);
    let index = 0;

    yield { state, command: null, index: -1, done: false };

    for (const command of commands) {
      if (index >= maxSteps) {
        yield {
          state: { ...state, status: 'stepLimit' },
          command,
          index,
          done: false
        };
        return;
      }

      state = step(state, command);
      yield { state, command, index, done: false };
      index += 1;

      if (state.status !== 'running') return;
    }

    if (state.status === 'running') {
      yield {
        state: { ...state, status: 'incomplete' },
        command: null,
        index,
        done: false
      };
    }
  }

  const api = {
    DIR_DELTA,
    LEFT,
    RIGHT,
    MAX_COMMANDS,
    MAX_REPEAT_DEPTH,
    cellAt,
    isWall,
    frontIsWall,
    createState,
    step,
    flatten,
    run
  };

  if (typeof module === 'object' && module.exports) module.exports = api;
  else (global.BlockMaze = global.BlockMaze || {}).executor = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
