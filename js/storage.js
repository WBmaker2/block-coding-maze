(function (global) {
  'use strict';

  const STORAGE_KEY = 'block-maze:v1';
  const CUSTOM_STORAGE_KEY = 'block-maze:custom:v1';
  const RESUME_STORAGE_KEY = 'block-maze:resume:v1';

  let memory = null;
  let customMemory = null;
  let resumeMemory = null;

  function defaultData() {
    return {
      progress: {},
      settings: { speed: 1, sound: true }
    };
  }

  function load() {
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY);
      if (!raw) return memory || defaultData();

      const parsed = JSON.parse(raw);
      return {
        progress: parsed.progress && typeof parsed.progress === 'object'
          ? parsed.progress
          : {},
        settings: {
          speed: 1,
          sound: true,
          ...(parsed.settings || {})
        }
      };
    } catch (error) {
      return memory || defaultData();
    }
  }

  function save(data) {
    memory = data;
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      return true;
    } catch (error) {
      return false;
    }
  }

  function recordResult(data, levelId, result) {
    const previous = data.progress[levelId] || {
      cleared: false,
      stars: 0,
      bestBlocks: null
    };
    const bestBlocks = previous.bestBlocks == null
      ? result.blocks
      : Math.min(previous.bestBlocks, result.blocks);

    return {
      ...data,
      progress: {
        ...data.progress,
        [levelId]: {
          cleared: true,
          stars: Math.max(previous.stars || 0, result.stars),
          bestBlocks
        }
      }
    };
  }

  function isUnlocked(data, levels, index) {
    if (index === 0) return true;
    const previous = levels[index - 1];
    return Boolean(data.progress[previous.id] && data.progress[previous.id].cleared);
  }

  function totalStars(data, levels) {
    return levels.reduce(
      (sum, level) => sum + (data.progress[level.id]?.stars || 0),
      0
    );
  }

  function _resetMemory() {
    memory = null;
    customMemory = null;
    resumeMemory = null;
  }

  function loadCustomLevels() {
    try {
      const raw = global.localStorage.getItem(CUSTOM_STORAGE_KEY);
      if (!raw) return customMemory || [];

      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : (customMemory || []);
    } catch (error) {
      return customMemory || [];
    }
  }

  function saveCustomLevels(levels) {
    const list = Array.isArray(levels) ? levels : [];
    customMemory = list;
    try {
      global.localStorage.setItem(CUSTOM_STORAGE_KEY, JSON.stringify(list));
      return true;
    } catch (error) {
      return false;
    }
  }

  function upsertCustomLevel(level) {
    const levels = loadCustomLevels();
    if (!level || typeof level !== 'object' || !level.id) return levels;

    const index = levels.findIndex((item) => item && item.id === level.id);
    const next = levels.slice();
    if (index === -1) next.push(level);
    else next[index] = level;

    saveCustomLevels(next);
    return next;
  }

  function deleteCustomLevel(id) {
    const next = loadCustomLevels().filter((level) => !level || level.id !== id);
    saveCustomLevels(next);
    return next;
  }

  function loadResume() {
    try {
      const raw = global.localStorage.getItem(RESUME_STORAGE_KEY);
      if (!raw) return resumeMemory || null;

      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object'
        ? parsed
        : (resumeMemory || null);
    } catch (error) {
      return resumeMemory || null;
    }
  }

  function saveResume(resume) {
    resumeMemory = resume || null;
    try {
      if (!resume) global.localStorage.removeItem(RESUME_STORAGE_KEY);
      else global.localStorage.setItem(RESUME_STORAGE_KEY, JSON.stringify(resume));
      return true;
    } catch (error) {
      return false;
    }
  }

  function clearResume() {
    return saveResume(null);
  }

  const api = {
    STORAGE_KEY,
    CUSTOM_STORAGE_KEY,
    RESUME_STORAGE_KEY,
    load,
    save,
    recordResult,
    isUnlocked,
    totalStars,
    loadCustomLevels,
    saveCustomLevels,
    upsertCustomLevel,
    deleteCustomLevel,
    loadResume,
    saveResume,
    clearResume,
    _resetMemory
  };

  if (typeof module === 'object' && module.exports) module.exports = api;
  else (global.BlockMaze = global.BlockMaze || {}).storage = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
