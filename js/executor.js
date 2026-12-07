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

  function* run(program, level, options = {}) {
    const commands = flatten(program);
    const maxSteps = options.maxSteps ?? level.maxSteps ?? 500;
    let state = createState(level);

    yield { state, command: null, index: -1, done: false };

    for (let i = 0; i < commands.length; i += 1) {
      if (i >= maxSteps) {
        yield {
          state: { ...state, status: 'stepLimit' },
          command: commands[i],
          index: i,
          done: false
        };
        return;
      }

      state = step(state, commands[i]);
      yield { state, command: commands[i], index: i, done: false };

      if (state.status !== 'running') return;
    }

    if (state.status === 'running') {
      yield {
        state: { ...state, status: 'incomplete' },
        command: null,
        index: commands.length,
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
    createState,
    step,
    flatten,
    run
  };

  if (typeof module === 'object' && module.exports) module.exports = api;
  else (global.BlockMaze = global.BlockMaze || {}).executor = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
