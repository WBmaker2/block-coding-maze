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

  const api = {
    DIR_DELTA,
    LEFT,
    RIGHT,
    cellAt,
    isWall,
    createState,
    step
  };

  if (typeof module === 'object' && module.exports) module.exports = api;
  else (global.BlockMaze = global.BlockMaze || {}).executor = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
