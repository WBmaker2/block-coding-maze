(function (global) {
  'use strict';

  const MAX_REPEAT_COUNT = 99;
  const MAX_PROGRAM_DEPTH = 5;
  const MAX_PROGRAM_NODES = 200;

  let nextIdValue = 0;

  function nextId(prefix = 'b') {
    nextIdValue += 1;
    return `${prefix}_${nextIdValue}`;
  }

  function idPrefix(type) {
    if (type === 'repeat') return 'r';
    if (type === 'if') return 'i';
    return 'b';
  }

  function createBlock(type, id = nextId(idPrefix(type))) {
    if (type === 'repeat') {
      return { id, type, count: 2, children: [] };
    }
    if (type === 'if') {
      return { id, type, children: [], elseChildren: [] };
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

  function branchChildren(node, branch) {
    if (branch === 'else') return node.elseChildren || null;
    return node.children || null;
  }

  function mapBranches(node, mapper) {
    if (node.type === 'repeat') {
      return { ...node, children: mapper(node.children || []) };
    }
    if (node.type === 'if') {
      return {
        ...node,
        children: mapper(node.children || []),
        elseChildren: mapper(node.elseChildren || [])
      };
    }
    return node;
  }

  function locate(program, id, parentId, branch) {
    for (let index = 0; index < program.length; index += 1) {
      const node = program[index];
      if (node.id === id) return { parentId, branch, index };
      if (node.type === 'repeat') {
        const found = locate(node.children || [], id, node.id, 'then');
        if (found) return found;
      } else if (node.type === 'if') {
        const found = locate(node.children || [], id, node.id, 'then')
          || locate(node.elseChildren || [], id, node.id, 'else');
        if (found) return found;
      }
    }
    return null;
  }

  function findLocation(program, id) {
    return locate(program, id, null, 'root');
  }

  function insertBlock(program, block, target = {}) {
    const parentId = target.parentId ?? null;
    const branch = target.branch || 'root';
    const index = target.index ?? 0;

    if (parentId === null) {
      const next = program.slice();
      const at = Math.max(0, Math.min(index, next.length));
      next.splice(at, 0, block);
      return next;
    }

    return program.map((node) => {
      if (node.id === parentId) {
        const children = branchChildren(node, branch);
        if (!children) return node;
        const at = Math.max(0, Math.min(index, children.length));
        const updated = children.slice();
        updated.splice(at, 0, block);
        return branch === 'else'
          ? { ...node, elseChildren: updated }
          : { ...node, children: updated };
      }
      return mapBranches(node, (children) => insertBlock(children, block, target));
    });
  }

  function removeBlock(program, id) {
    return program
      .filter((node) => node.id !== id)
      .map((node) => mapBranches(node, (children) => removeBlock(children, id)));
  }

  function moveBlock(program, id, delta) {
    const index = program.findIndex((node) => node.id === id);

    if (index === -1) {
      return program.map((node) => mapBranches(
        node,
        (children) => moveBlock(children, id, delta)
      ));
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

  function subtreeHas(node, id) {
    if (!node) return false;
    if (node.id === id) return true;
    const children = [
      ...(node.children || []),
      ...(node.elseChildren || [])
    ];
    return children.some((child) => subtreeHas(child, id));
  }

  function moveBlockTo(program, id, target = {}) {
    const source = findLocation(program, id);
    const block = findBlock(program, id);
    if (!source || !block) return program;

    const parentId = target.parentId ?? null;
    const branch = target.branch || 'root';
    let index = target.index ?? 0;

    if (parentId !== null) {
      const parent = findBlock(program, parentId);
      if (!parent) return program;
      if (subtreeHas(block, parentId)) return program;
      const children = branch === 'else' ? parent.elseChildren : parent.children;
      if (!Array.isArray(children)) return program;
    }

    if (source.parentId === parentId && source.branch === branch && source.index < index) {
      index -= 1;
    }

    const without = removeBlock(program, id);
    return insertBlock(without, block, { parentId, branch, index });
  }

  function countBlocks(program) {
    return program.reduce((total, node) => {
      if (node.type === 'repeat') {
        return total + 1 + countBlocks(node.children || []);
      }
      if (node.type === 'if') {
        return total + 1 + countBlocks(node.children || []) + countBlocks(node.elseChildren || []);
      }
      return total + 1;
    }, 0);
  }

  function maxRepeatDepth(program) {
    return (program || []).reduce((deepest, node) => {
      if (node.type === 'repeat') {
        return Math.max(deepest, 1 + maxRepeatDepth(node.children || []));
      }
      if (node.type === 'if') {
        return Math.max(
          deepest,
          maxRepeatDepth(node.children || []),
          maxRepeatDepth(node.elseChildren || [])
        );
      }
      return deepest;
    }, 0);
  }

  function findBlock(program, id) {
    for (const node of program) {
      if (node.id === id) return node;
      if (node.type === 'repeat') {
        const found = findBlock(node.children || [], id);
        if (found) return found;
      } else if (node.type === 'if') {
        const found = findBlock(node.children || [], id)
          || findBlock(node.elseChildren || [], id);
        if (found) return found;
      }
    }
    return null;
  }

  function clampRepeatCount(count) {
    const value = Math.floor(Number(count));
    if (!Number.isFinite(value)) return 0;
    return Math.max(0, Math.min(MAX_REPEAT_COUNT, value));
  }

  function updateRepeatCount(program, id, count) {
    const value = clampRepeatCount(count);
    return program.map((node) => {
      if (node.id === id && node.type === 'repeat') {
        return { ...node, count: value };
      }
      return mapBranches(node, (children) => updateRepeatCount(children, id, count));
    });
  }

  function sanitizeProgram(nodes, depth = 0, budget = { left: MAX_PROGRAM_NODES }) {
    if (!Array.isArray(nodes) || depth > MAX_PROGRAM_DEPTH) return [];

    const out = [];
    for (const node of nodes) {
      if (budget.left <= 0) break;
      if (!node || typeof node !== 'object') continue;

      if (node.type === 'move' || node.type === 'turnLeft' || node.type === 'turnRight') {
        out.push(createBlock(node.type));
        budget.left -= 1;
      } else if (node.type === 'repeat' && depth < MAX_PROGRAM_DEPTH) {
        const block = createBlock('repeat');
        block.count = clampRepeatCount(node.count);
        block.children = sanitizeProgram(node.children, depth + 1, budget);
        out.push(block);
        budget.left -= 1;
      } else if (node.type === 'if') {
        const block = createBlock('if');
        block.children = sanitizeProgram(node.children, depth, budget);
        block.elseChildren = sanitizeProgram(node.elseChildren, depth, budget);
        out.push(block);
        budget.left -= 1;
      }
    }
    return out;
  }

  const api = {
    nextId,
    createBlock,
    sanitizeProgram,
    addBlock,
    removeBlock,
    moveBlock,
    moveBlockTo,
    countBlocks,
    findBlock,
    findLocation,
    insertBlock,
    updateRepeatCount,
    maxRepeatDepth
  };

  if (typeof module === 'object' && module.exports) module.exports = api;
  else (global.BlockMaze = global.BlockMaze || {}).program = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
