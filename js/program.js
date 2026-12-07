(function (global) {
  'use strict';

  let nextIdValue = 0;

  function nextId(prefix = 'b') {
    nextIdValue += 1;
    return `${prefix}_${nextIdValue}`;
  }

  function createBlock(type, id = nextId(type === 'repeat' ? 'r' : 'b')) {
    if (type === 'repeat') {
      return { id, type, count: 2, children: [] };
    }
    return { id, type };
  }

  function addBlock(program, type, index = program.length) {
    const block = createBlock(type);
    const next = program.slice();
    const at = Math.max(0, Math.min(index, next.length));
    next.splice(at, 0, block);
    return next;
  }

  function removeBlock(program, id) {
    return program
      .filter((node) => node.id !== id)
      .map((node) => node.type === 'repeat'
        ? { ...node, children: removeBlock(node.children || [], id) }
        : node);
  }

  function moveBlock(program, id, delta) {
    const index = program.findIndex((node) => node.id === id);

    if (index === -1) {
      return program.map((node) => node.type === 'repeat'
        ? { ...node, children: moveBlock(node.children || [], id, delta) }
        : node);
    }

    const target = index + delta;
    if (delta === 0 || target < 0 || target >= program.length) {
      return program.slice();
    }

    const next = program.slice();
    const [block] = next.splice(index, 1);
    next.splice(target, 0, block);
    return next;
  }

  function countBlocks(program) {
    return program.reduce((total, node) => {
      if (node.type === 'repeat') {
        return total + 1 + countBlocks(node.children || []);
      }
      return total + 1;
    }, 0);
  }

  function findBlock(program, id) {
    for (const node of program) {
      if (node.id === id) return node;
      if (node.type === 'repeat') {
        const found = findBlock(node.children || [], id);
        if (found) return found;
      }
    }
    return null;
  }

  const api = {
    nextId,
    createBlock,
    addBlock,
    removeBlock,
    moveBlock,
    countBlocks,
    findBlock
  };

  if (typeof module === 'object' && module.exports) module.exports = api;
  else (global.BlockMaze = global.BlockMaze || {}).program = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
