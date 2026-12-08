(function (global) {
  'use strict';

  const { LEVELS } = global.BlockMaze.levels;
  const { UPDATES } = global.BlockMaze.updates || { UPDATES: [] };
  const executor = global.BlockMaze.executor;
  const programLib = global.BlockMaze.program;
  const storage = global.BlockMaze.storage;
  const render = global.BlockMaze.render;
  const editorLib = global.BlockMaze.editor;
  const sound = global.BlockMaze.sound;

  const screenEl = document.getElementById('screen');
  const starTotalEl = document.getElementById('starTotal');
  const ALLOWED_SPEEDS = [0.5, 1, 2, 4];
  const MAX_REPEAT_DEPTH = 5;
  const REPEAT_DEPTH_MESSAGE = '반복은 5번까지만 겹칠 수 있어요.';
  const UNSAVED_DRAFT_MESSAGE = '만든 미로를 저장하지 않고 나갈까요?';

  const app = {
    view: 'levels',
    levelIndex: 0,
    level: null,
    customLevels: [],
    program: [],
    selectedId: null,
    selectedSlot: null,
    state: null,
    data: storage.load(),
    mode: 'idle',
    run: null,
    timer: null,
    winTimer: null,
    activeId: null,
    failedId: null,
    speed: 1,
    draft: null,
    draftDirty: false,
    tool: 'wall',
    editingId: null,
    editorErrors: [],
    dragId: null
  };

  function init() {
    const storedSpeed = Number(app.data.settings.speed);
    app.speed = ALLOWED_SPEEDS.includes(storedSpeed) ? storedSpeed : 1;
    sound.setEnabled(app.data.settings.sound !== false);
    updateSoundToggle();

    document.addEventListener('click', onClick);
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('change', onChange);
    document.addEventListener('input', onInput);
    document.addEventListener('dragstart', onDragStart);
    document.addEventListener('dragover', onDragOver);
    document.addEventListener('dragleave', onDragLeave);
    document.addEventListener('drop', onDrop);
    document.addEventListener('dragend', onDragEnd);

    updateStarTotal();
    showLevelSelect();
    render.announce('블록 코딩 미로에 오신 것을 환영합니다.');
  }

  function showLevelSelect() {
    clearRunTimer();
    clearWinTimer();
    render.closeWinDialog();
    render.closeUpdatesDialog();

    app.view = 'levels';
    app.level = null;
    app.program = [];
    app.selectedId = null;
    app.selectedSlot = null;
    app.state = null;
    app.mode = 'idle';
    app.run = null;
    app.activeId = null;
    app.failedId = null;
    app.draft = null;
    app.draftDirty = false;
    app.editingId = null;
    app.editorErrors = [];
    app.dragId = null;
    app.customLevels = storage.loadCustomLevels();

    updateStarTotal();
    render.renderLevelSelect(screenEl, {
      levels: LEVELS,
      data: app.data,
      customLevels: app.customLevels,
      resume: resumeInfo()
    });
    render.focusLevelSelect();
  }

  function resumeInfo() {
    const resume = storage.loadResume();
    if (!resume || typeof resume.levelId !== 'string') return null;

    const index = LEVELS.findIndex((level) => level.id === resume.levelId);
    if (index !== -1) {
      return {
        levelId: resume.levelId,
        title: `레벨 ${String(index + 1).padStart(2, '0')} · ${LEVELS[index].title}`
      };
    }

    const custom = app.customLevels.find(
      (level) => level && level.id === resume.levelId
    );
    if (custom) {
      return {
        levelId: resume.levelId,
        title: `내 미로 · ${custom.title || '내 미로'}`
      };
    }

    storage.clearResume();
    return null;
  }

  function resumeLevel() {
    const resume = storage.loadResume();
    if (!resume) {
      render.announce('이어할 레벨이 없어요.');
      return;
    }

    const program = Array.isArray(resume.program)
      ? programLib.sanitizeProgram(resume.program)
      : null;
    const index = LEVELS.findIndex((level) => level.id === resume.levelId);

    if (index !== -1) {
      if (!storage.isUnlocked(app.data, LEVELS, index)) {
        storage.clearResume();
        render.announce('이 레벨은 아직 열려 있지 않아요.');
        showLevelSelect();
        return;
      }
      enterLevel(index, program);
      return;
    }

    const custom = app.customLevels.find(
      (level) => level && level.id === resume.levelId
    );
    if (custom) {
      startCustomLevel(custom, program);
      return;
    }

    storage.clearResume();
    render.announce('이어할 레벨을 찾지 못했어요.');
    showLevelSelect();
  }

  function persistResume() {
    if (!app.level) return;
    storage.saveResume({
      levelId: app.level.id,
      program: app.program,
      updatedAt: Date.now()
    });
  }

  function resetProgress() {
    const ok = global.confirm(
      '모든 레벨의 별점과 잠금 해제를 초기화할까요? 내가 만든 미로는 지워지지 않아요.'
    );
    if (!ok) return;

    app.data = { ...app.data, progress: {} };
    storage.save(app.data);
    storage.clearResume();
    showLevelSelect();
    render.announce('진행도를 초기화했어요.');
  }

  function enterLevel(index, program = null) {
    if (!Number.isInteger(index) || index < 0 || index >= LEVELS.length) return;
    if (!storage.isUnlocked(app.data, LEVELS, index)) {
      render.announce('이전 레벨을 먼저 클리어해야 해요.');
      return;
    }
    openLevel(LEVELS[index], index, { program });
  }

  function startCustomLevel(level, program = null) {
    if (!level) return;
    // 게임 화면·별점·성공 팝업이 같은 3별 목표를 쓰도록 여기서 한 번 정한다.
    openLevel(
      { ...level, optimalBlocks: level.optimalBlocks ?? level.maxBlocks ?? 1 },
      -1,
      { program }
    );
    render.announce('내가 만든 미로를 시작해요.');
  }

  function openLevel(level, index, { program = null } = {}) {
    clearRunTimer();
    clearWinTimer();
    render.closeWinDialog();
    render.closeUpdatesDialog();

    app.view = 'game';
    app.levelIndex = index;
    app.level = level;
    app.program = Array.isArray(program)
      ? programLib.sanitizeProgram(program)
      : (level.starterProgram || []).map(
        (type) => programLib.createBlock(type)
      );
    app.selectedId = null;
    app.selectedSlot = null;
    app.state = executor.createState(level);
    app.mode = 'idle';
    app.run = null;
    app.activeId = null;
    app.failedId = null;
    app.draft = null;
    app.draftDirty = false;
    app.editingId = null;
    app.editorErrors = [];
    app.dragId = null;

    render.renderGame(screenEl, {
      level,
      index: index >= 0 ? index : null,
      program: app.program,
      state: app.state,
      data: app.data,
      selectedId: app.selectedId
    });

    applySpeed();
    syncControls();
    persistResume();
    render.focusLevelHeading();
  }

  function openEditor({ draft, editingId = null } = {}) {
    clearRunTimer();
    clearWinTimer();
    render.closeWinDialog();
    render.closeUpdatesDialog();

    app.view = 'editor';
    app.level = null;
    app.program = [];
    app.selectedId = null;
    app.selectedSlot = null;
    app.state = null;
    app.mode = 'idle';
    app.run = null;
    app.activeId = null;
    app.failedId = null;
    app.draft = draft || editorLib.createDraft();
    app.draftDirty = false;
    app.editingId = editingId;
    app.tool = 'wall';
    app.editorErrors = [];
    app.dragId = null;

    renderDraftEditor();
    render.focusEditorHeading();
    render.announce(editingId ? '저장한 미로를 고쳐요.' : '새 미로를 만들어요.');
  }

  function renderDraftEditor() {
    render.renderEditor(screenEl, {
      draft: app.draft,
      tool: app.tool,
      errors: app.editorErrors
    });
  }

  function focusAction(action) {
    const el = screenEl.querySelector(`[data-action="${action}"]`);
    if (el) el.focus();
  }

  function setTool(tool) {
    if (!['wall', 'path', 'start', 'goal'].includes(tool)) return;
    app.tool = tool;
    renderDraftEditor();
    const el = screenEl.querySelector(`[data-action="set-tool"][data-tool="${tool}"]`);
    if (el) el.focus();
  }

  function paintDraftCell(x, y) {
    if (!app.draft) return;
    app.draft = editorLib.paintCell(app.draft, x, y, app.tool);
    app.draftDirty = true;
    renderDraftEditor();
    const el = screenEl.querySelector(
      `[data-action="paint-cell"][data-x="${x}"][data-y="${y}"]`
    );
    if (el) el.focus();
  }

  function updateDraftField(target) {
    if (!app.draft) return;
    const field = target.dataset.field;

    if (field === 'title' || field === 'hint' || field === 'teaching') {
      app.draft[field] = target.value;
    } else if (field === 'dir') {
      app.draft.start = { ...app.draft.start, dir: target.value };
    } else if (field === 'maxBlocks' || field === 'maxSteps') {
      const value = target.value === '' ? '' : Number(target.value);
      app.draft[field] = Number.isNaN(value) ? '' : value;
    } else if (field === 'allowedBlocks') {
      const blocks = new Set(app.draft.allowedBlocks || []);
      if (target.checked) blocks.add(target.value);
      else blocks.delete(target.value);
      app.draft.allowedBlocks = [...blocks];
    } else {
      return;
    }

    app.draftDirty = true;
  }

  function checkDraft() {
    const result = editorLib.validateDraft(app.draft);
    app.editorErrors = result.errors;
    return result;
  }

  function showDraftErrors(result, verb) {
    renderDraftEditor();
    focusAction('validate-draft');
    render.announce(`${verb} 수 없어요. ${result.errors[0]}`);
  }

  function validateDraftAction() {
    if (!app.draft) return;
    const result = checkDraft();
    renderDraftEditor();
    focusAction('validate-draft');
    if (result.ok) {
      render.announce('저장할 수 있는 미로예요.');
    } else {
      render.announce(`고칠 점이 ${result.errors.length}개 있어요. ${result.errors[0]}`);
    }
  }

  function draftLevelId() {
    return app.editingId || editorLib.newCustomId();
  }

  function saveDraft() {
    if (!app.draft) return;
    const result = checkDraft();
    if (!result.ok) {
      showDraftErrors(result, '저장할');
      return;
    }

    const level = editorLib.draftToLevel(app.draft, draftLevelId());
    storage.upsertCustomLevel(level);
    showLevelSelect();
    render.announce('미로를 저장했어요.');
  }

  function playDraft() {
    if (!app.draft) return;
    const result = checkDraft();
    if (!result.ok) {
      showDraftErrors(result, '플레이할');
      return;
    }

    // 별점이 임시 id에 기록되지 않도록 플레이 전에 저장한다.
    const level = editorLib.draftToLevel(app.draft, draftLevelId());
    storage.upsertCustomLevel(level);
    startCustomLevel(level);
  }

  function findCustomLevel(id) {
    return (app.customLevels || []).find((level) => level && level.id === id) || null;
  }

  function playCustom(id) {
    const level = findCustomLevel(id);
    if (!level) return;
    startCustomLevel(level);
  }

  function editCustom(id) {
    const level = findCustomLevel(id);
    if (!level) return;
    openEditor({ draft: editorLib.levelToDraft(level), editingId: id });
  }

  function shareCustom(id) {
    const level = findCustomLevel(id);
    if (!level) return;
    render.showShareDialog({
      level,
      json: editorLib.serializeLevel(level)
    });
  }

  function deleteCustom(id) {
    const level = findCustomLevel(id);
    if (!level) return;
    const title = level.title || '내 미로';
    if (!global.confirm(`'${title}' 미로를 삭제할까요?`)) return;
    app.customLevels = storage.deleteCustomLevel(id);
    showLevelSelect();
    render.announce('미로를 삭제했어요.');
  }

  function copyShareJson() {
    const textarea = document.getElementById('shareJson');
    if (!textarea) return;

    const clipboard = global.navigator && global.navigator.clipboard;
    if (clipboard && typeof clipboard.writeText === 'function') {
      try {
        clipboard.writeText(textarea.value).then(
          () => render.announce('미로 JSON을 복사했어요.'),
          () => selectShareJson(textarea)
        );
        return;
      } catch (error) {
        // fall back to selecting the text
      }
    }
    selectShareJson(textarea);
  }

  function selectShareJson(textarea) {
    textarea.focus();
    textarea.select();
    render.announce('복사가 어려우면 선택된 내용을 직접 복사해 주세요.');
  }

  function downloadShareJson() {
    const textarea = document.getElementById('shareJson');
    if (!textarea) return;

    let title = 'block-maze';
    try {
      const parsed = JSON.parse(textarea.value);
      if (parsed && typeof parsed.title === 'string' && parsed.title.trim()) {
        title = parsed.title.trim();
      }
    } catch (error) {
      // keep the default file name
    }

    const safeTitle = title.replace(/[\\/:*?"<>|]+/g, '-').slice(0, 40) || 'block-maze';
    const blob = new global.Blob([textarea.value], { type: 'application/json' });
    const url = global.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${safeTitle}.json`;
    document.body.append(link);
    link.click();
    link.remove();
    global.setTimeout(() => global.URL.revokeObjectURL(url), 0);
    render.announce('미로 파일을 내려받았어요.');
  }

  function readImportFile(input) {
    const file = input.files && input.files[0];
    if (!file) return;

    const reader = new global.FileReader();
    reader.onload = () => {
      const textarea = document.getElementById('importText');
      if (textarea) textarea.value = String(reader.result || '');
    };
    reader.onerror = () => {
      const errorEl = document.getElementById('importError');
      if (errorEl) errorEl.textContent = '파일을 읽지 못했어요.';
    };
    reader.readAsText(file);
  }

  function confirmImport() {
    const textarea = document.getElementById('importText');
    const errorEl = document.getElementById('importError');
    const result = editorLib.parseLevelJson(textarea ? textarea.value : '');

    if (!result.ok) {
      if (errorEl) errorEl.textContent = result.error;
      if (textarea) textarea.focus();
      return;
    }

    storage.upsertCustomLevel(result.level);
    render.closeImportDialog();
    showLevelSelect();
    render.announce(`'${result.level.title}' 미로를 가져왔어요.`);
  }

  function confirmLeaveEditor() {
    if (app.view !== 'editor' || !app.draftDirty) return true;
    return global.confirm(UNSAVED_DRAFT_MESSAGE);
  }

  function onClick(event) {
    const target = event.target.closest('[data-action]');
    if (!target) return;

    sound.unlock();

    const action = target.dataset.action;
    switch (action) {
      case 'toggle-sound':
        toggleSound();
        break;
      case 'home':
        event.preventDefault();
        if (confirmLeaveEditor()) showLevelSelect();
        break;
      case 'back':
        if (confirmLeaveEditor()) showLevelSelect();
        break;
      case 'start-editor':
        openEditor();
        break;
      case 'set-tool':
        setTool(target.dataset.tool);
        break;
      case 'paint-cell':
        paintDraftCell(Number(target.dataset.x), Number(target.dataset.y));
        break;
      case 'validate-draft':
        validateDraftAction();
        break;
      case 'save-draft':
        saveDraft();
        break;
      case 'play-draft':
        playDraft();
        break;
      case 'play-custom':
        playCustom(target.dataset.id);
        break;
      case 'edit-custom':
        editCustom(target.dataset.id);
        break;
      case 'share-custom':
        shareCustom(target.dataset.id);
        break;
      case 'delete-custom':
        deleteCustom(target.dataset.id);
        break;
      case 'import-level':
        render.showImportDialog();
        break;
      case 'confirm-import':
        confirmImport();
        break;
      case 'close-import':
        render.closeImportDialog();
        break;
      case 'copy-level':
        copyShareJson();
        break;
      case 'download-level':
        downloadShareJson();
        break;
      case 'close-share':
        render.closeShareDialog();
        break;
      case 'select-level':
        enterLevel(Number(target.dataset.index));
        break;
      case 'add-block':
        addBlock(target.dataset.type);
        break;
      case 'select-block':
        selectBlock(target.dataset.id);
        break;
      case 'select-slot':
        selectSlot(target.dataset.parent, target.dataset.branch, Number(target.dataset.index));
        break;
      case 'repeat-inc':
        changeRepeat(target.dataset.id, 1);
        break;
      case 'repeat-dec':
        changeRepeat(target.dataset.id, -1);
        break;
      case 'move-up':
        moveBlock(target.dataset.id, -1);
        break;
      case 'move-down':
        moveBlock(target.dataset.id, 1);
        break;
      case 'delete-block':
        deleteBlock(target.dataset.id);
        break;
      case 'run':
        startOrResume();
        break;
      case 'pause':
        pauseRun();
        break;
      case 'step':
        stepOnce();
        break;
      case 'reset':
        resetRun();
        break;
      case 'next-level':
        goNextLevel();
        break;
      case 'retry':
        retryLevel();
        break;
      case 'show-updates':
        render.showUpdatesDialog(UPDATES);
        break;
      case 'close-updates':
        render.closeUpdatesDialog();
        break;
      case 'resume-level':
        resumeLevel();
        break;
      case 'reset-progress':
        resetProgress();
        break;
      default:
        break;
    }
  }

  function onKeyDown(event) {
    const item = event.target.closest('.program-item');
    if (!item || event.target !== item) return;

    const id = item.dataset.id;

    if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault();
      deleteBlock(id);
      return;
    }
    if (event.altKey && event.key === 'ArrowUp') {
      event.preventDefault();
      moveBlock(id, -1);
      return;
    }
    if (event.altKey && event.key === 'ArrowDown') {
      event.preventDefault();
      moveBlock(id, 1);
      return;
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      selectBlock(id);
    }
  }

  function onChange(event) {
    const target = event.target;

    if (target.id === 'speedSelect') {
      app.speed = Number(target.value) || 1;
      app.data = {
        ...app.data,
        settings: { ...app.data.settings, speed: app.speed }
      };
      storage.save(app.data);
      applySpeed();
      render.announce(`속도 ${app.speed}배`);
      return;
    }

    if (target.dataset.field === 'import-file') {
      readImportFile(target);
      return;
    }

    if (app.view === 'editor' && target.closest('.editor-screen')) {
      updateDraftField(target);
    }
  }

  function onInput(event) {
    const target = event.target;
    if (app.view !== 'editor' || !app.draft) return;
    if (!target.closest('.editor-screen')) return;
    updateDraftField(target);
  }

  function closestFromEvent(event, selector) {
    const target = event.target;
    return target && target.closest ? target.closest(selector) : null;
  }

  function onDragStart(event) {
    const item = closestFromEvent(event, '.program-item');
    if (!item || !item.draggable) return;

    app.dragId = item.dataset.id;
    item.classList.add('is-dragging');
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move';
      try {
        event.dataTransfer.setData('text/plain', app.dragId);
      } catch (error) {
        // some browsers reject custom data; the id is kept in memory
      }
    }
  }

  function clearDropTargets() {
    document.querySelectorAll('.program-slot.is-drop-target').forEach((el) => {
      el.classList.remove('is-drop-target');
    });
  }

  function onDragOver(event) {
    const slot = closestFromEvent(event, '.program-slot');
    if (!slot || !app.dragId) return;

    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
    if (!slot.classList.contains('is-drop-target')) {
      clearDropTargets();
      slot.classList.add('is-drop-target');
    }
  }

  function onDragLeave(event) {
    const slot = closestFromEvent(event, '.program-slot');
    if (!slot) return;
    if (event.relatedTarget && slot.contains(event.relatedTarget)) return;
    slot.classList.remove('is-drop-target');
  }

  function onDrop(event) {
    const slot = closestFromEvent(event, '.program-slot');
    if (!slot) return;

    event.preventDefault();
    const button = slot.querySelector('.slot-btn');
    const id = app.dragId;
    app.dragId = null;
    clearDropTargets();
    document.querySelectorAll('.program-item.is-dragging').forEach((el) => {
      el.classList.remove('is-dragging');
    });

    if (!id || !button || !app.level || !prepareEdit()) return;

    const target = {
      parentId: button.dataset.parent || null,
      branch: button.dataset.branch || 'root',
      index: Number(button.dataset.index) || 0
    };
    const next = programLib.moveBlockTo(app.program, id, target);
    const unchanged = next === app.program
      || JSON.stringify(next) === JSON.stringify(app.program);
    if (unchanged) {
      render.announce('이 위치로는 옮길 수 없어요.');
      return;
    }

    if (programLib.maxRepeatDepth(next) > MAX_REPEAT_DEPTH) {
      render.announce(REPEAT_DEPTH_MESSAGE);
      return;
    }

    app.program = next;
    app.selectedId = id;
    app.selectedSlot = null;
    persistResume();
    renderEditor({ activeId: null, failedId: null, editable: true });
    focusBlock(id);
    render.announce('블록을 옮겼어요.');
  }

  function onDragEnd() {
    app.dragId = null;
    clearDropTargets();
    document.querySelectorAll('.program-item.is-dragging').forEach((el) => {
      el.classList.remove('is-dragging');
    });
  }

  function prepareEdit() {
    if (app.mode === 'running' || app.mode === 'paused') {
      render.announce('실행 중에는 프로그램을 고칠 수 없어요. 먼저 처음으로 돌아가세요.');
      return false;
    }
    if (app.mode === 'finished') {
      resetRun({ silent: true });
    }
    return true;
  }

  function addBlock(type) {
    if (!app.level || !prepareEdit()) return;
    if (!app.level.allowedBlocks.includes(type)) return;

    if (programLib.countBlocks(app.program) >= 100) {
      render.announce('블록은 100개까지만 넣을 수 있어요.');
      return;
    }

    let target = { parentId: null, branch: 'root', index: app.program.length };
    if (app.selectedSlot) {
      target = { ...app.selectedSlot };
    } else if (app.selectedId) {
      const location = programLib.findLocation(app.program, app.selectedId);
      if (location) {
        target = {
          parentId: location.parentId,
          branch: location.branch,
          index: location.index + 1
        };
      }
    }

    const block = programLib.createBlock(type);
    const next = programLib.insertBlock(app.program, block, target);
    if (type === 'repeat' && programLib.maxRepeatDepth(next) > MAX_REPEAT_DEPTH) {
      render.announce(REPEAT_DEPTH_MESSAGE);
      return;
    }
    app.program = next;
    app.selectedId = block.id;
    app.selectedSlot = null;
    persistResume();

    renderEditor({ activeId: null, failedId: null, editable: true });
    focusBlock(block.id);
    sound.play('add');
    render.announce(`${blockLabel(type)} 블록을 추가했어요.`);
  }

  function selectBlock(id) {
    if (!programLib.findBlock(app.program, id)) return;

    app.selectedId = id;
    app.selectedSlot = null;
    renderEditor({
      editable: app.mode !== 'running' && app.mode !== 'paused'
    });
    focusBlock(id);
  }

  function selectSlot(parentId, branch, index) {
    if (!app.level || !prepareEdit()) return;

    app.selectedId = null;
    app.selectedSlot = {
      parentId: parentId || null,
      branch: branch || 'root',
      index: Number(index) || 0
    };
    renderEditor({ editable: true });
    focusSlot(app.selectedSlot);
  }

  function moveBlock(id, delta) {
    if (!app.level || !prepareEdit()) return;

    const location = programLib.findLocation(app.program, id);
    if (!location) return;

    const siblings = branchList(app.program, location.parentId, location.branch);
    const before = (siblings || []).map((node) => node.id).join(',');
    app.program = programLib.moveBlock(app.program, id, delta);
    const after = (
      branchList(app.program, location.parentId, location.branch) || []
    ).map((node) => node.id).join(',');
    if (before === after) return;

    app.selectedId = id;
    app.selectedSlot = null;
    persistResume();
    renderEditor({ activeId: null, failedId: null, editable: true });
    focusBlock(id);
    render.announce('블록 순서를 바꿨어요.');
  }

  function deleteBlock(id) {
    if (!app.level || !prepareEdit()) return;

    const location = programLib.findLocation(app.program, id);
    if (!location) return;

    app.program = programLib.removeBlock(app.program, id);
    persistResume();

    const siblings = branchList(app.program, location.parentId, location.branch) || [];
    const neighbor = siblings[Math.min(location.index, siblings.length - 1)] || null;

    if (neighbor) {
      app.selectedId = neighbor.id;
      app.selectedSlot = null;
    } else {
      app.selectedId = null;
      app.selectedSlot = {
        parentId: location.parentId,
        branch: location.branch,
        index: 0
      };
    }

    renderEditor({ activeId: null, failedId: null, editable: true });
    if (neighbor) focusBlock(neighbor.id);
    else focusSlot(app.selectedSlot);
    sound.play('remove');
    render.announce('블록을 삭제했어요.');
  }

  function changeRepeat(id, delta) {
    if (!app.level || !prepareEdit()) return;

    const block = programLib.findBlock(app.program, id);
    if (!block || block.type !== 'repeat') return;

    const count = (Number(block.count) || 0) + delta;
    if (count < 0 || count > 99) return;

    app.program = programLib.updateRepeatCount(app.program, id, count);
    persistResume();
    renderEditor({ activeId: null, failedId: null, editable: true });
    focusRepeatButton(id, delta < 0 ? 'repeat-dec' : 'repeat-inc');
    render.announce(`반복 횟수를 ${count}번으로 바꿨어요.`);
  }

  function branchList(program, parentId, branch) {
    if (!parentId) return program;
    const parent = programLib.findBlock(program, parentId);
    if (!parent) return null;
    if (branch === 'else') return parent.elseChildren || null;
    return parent.children || null;
  }

  function renderEditor(options = {}) {
    const listEl = document.getElementById('programList');
    if (!listEl) return;

    const editable = options.editable !== undefined
      ? options.editable
      : app.mode !== 'running' && app.mode !== 'paused';

    render.renderProgram(listEl, app.program, {
      selectedId: app.selectedId,
      selectedSlot: app.selectedSlot,
      activeId: options.activeId !== undefined ? options.activeId : app.activeId,
      failedId: options.failedId !== undefined ? options.failedId : app.failedId,
      editable
    });

    const count = document.getElementById('blockCount');
    if (count) count.textContent = String(programLib.countBlocks(app.program));
  }

  function focusBlock(id) {
    const el = document.querySelector(`.program-item[data-id="${id}"]`);
    if (el) el.focus();
  }

  function focusSlot(slot) {
    if (!slot) return;
    const el = document.querySelector(
      `.slot-btn[data-parent="${slot.parentId ?? ''}"][data-branch="${slot.branch}"][data-index="${slot.index}"]`
    );
    if (el) el.focus();
  }

  function focusRepeatButton(id, action) {
    const el = document.querySelector(`[data-action="${action}"][data-id="${id}"]`);
    if (el && !el.disabled) {
      el.focus();
      return;
    }
    focusBlock(id);
  }

  function startOrResume() {
    if (!app.level || app.mode === 'running') return;

    if (app.mode === 'paused') {
      app.mode = 'running';
      syncControls();
      scheduleTick(0);
      return;
    }

    if (programLib.maxRepeatDepth(app.program) > MAX_REPEAT_DEPTH) {
      render.announce(REPEAT_DEPTH_MESSAGE);
      return;
    }

    if (app.program.length === 0) {
      render.announce('먼저 블록을 추가하세요.');
      return;
    }

    if (app.mode === 'finished') {
      resetRun({ silent: true });
    }

    app.run = executor.run(app.program, app.level);
    app.mode = 'running';
    app.activeId = null;
    app.failedId = null;
    render.clearFeedback();
    renderEditor({ activeId: null, failedId: null, editable: false });
    syncControls();
    scheduleTick(0);
  }

  function scheduleTick(delay) {
    clearRunTimer();
    app.timer = global.setTimeout(tick, delay);
  }

  function recoverFromRepeatDepthError() {
    render.announce(REPEAT_DEPTH_MESSAGE);
    resetRun({ silent: true });
    syncControls();
  }

  function tick() {
    if (app.mode !== 'running' || !app.run) return;

    let frame;
    try {
      frame = app.run.next();
    } catch (error) {
      recoverFromRepeatDepthError();
      return;
    }

    if (frame.done) {
      finishRun(app.state);
      return;
    }

    applyFrame(frame.value);
    if (isTerminal(app.state.status)) {
      finishRun(app.state);
      return;
    }

    scheduleTick(300 / app.speed);
  }

  function pauseRun() {
    if (app.mode !== 'running') return;
    clearRunTimer();
    app.mode = 'paused';
    syncControls();
    render.announce('일시정지했어요.');
  }

  function stepOnce() {
    if (!app.level || app.mode === 'running') return;

    if (programLib.maxRepeatDepth(app.program) > MAX_REPEAT_DEPTH) {
      render.announce(REPEAT_DEPTH_MESSAGE);
      return;
    }

    if (app.mode === 'finished') {
      resetRun({ silent: true });
    }
    if (app.program.length === 0) {
      render.announce('먼저 블록을 추가하세요.');
      return;
    }

    if (!app.run) {
      app.run = executor.run(app.program, app.level);
      try {
        app.run.next();
      } catch (error) {
        recoverFromRepeatDepthError();
        return;
      }
      app.mode = 'paused';
      app.failedId = null;
      render.clearFeedback();
    }

    let frame;
    try {
      frame = app.run.next();
    } catch (error) {
      recoverFromRepeatDepthError();
      return;
    }

    if (frame.done) {
      finishRun(app.state);
      return;
    }

    app.mode = 'paused';
    applyFrame(frame.value);
    if (isTerminal(app.state.status)) {
      finishRun(app.state);
      return;
    }
    syncControls();
  }

  function applyFrame(frame) {
    app.state = frame.state;
    app.activeId = frame.command ? frame.command.id : null;

    if (frame.command) {
      if (frame.command.type === 'move') sound.play('move');
      else if (frame.command.type === 'turnLeft' || frame.command.type === 'turnRight') sound.play('turn');
    }

    const maze = document.getElementById('maze');
    if (maze) render.updateMaze(maze, app.state);
    render.updateSummary(document.getElementById('mazeSummary'), app.level, app.state);
    renderEditor({ activeId: app.activeId, failedId: app.failedId, editable: false });
  }

  function finishRun(state) {
    clearRunTimer();
    app.state = state;
    app.mode = 'finished';

    if (state.status === 'won') {
      app.activeId = null;
      app.failedId = null;
      sound.play('win');

      const blocks = programLib.countBlocks(app.program);
      const stars = calcStars(blocks, app.level);
      app.data = storage.recordResult(app.data, app.level.id, { stars, blocks });
      storage.save(app.data);
      storage.clearResume();
      updateStarTotal();
      render.updateLevelStars(document.querySelector('.level-stars'), stars);

      renderEditor({ activeId: null, failedId: null, editable: true });
      syncControls();
      render.showFeedback('목표에 도착했어요!', 'success');
      render.announce(`목표에 도착했어요. 별 ${stars}개를 받았어요.`);

      clearWinTimer();
      app.winTimer = global.setTimeout(() => {
        if (app.mode !== 'finished' || !app.level) return;
        showWinDialog(stars, blocks);
      }, 500);
      return;
    }

    app.failedId = app.activeId;
    sound.play('collision');
    const maze = document.getElementById('maze');
    if (maze) {
      render.updateMaze(maze, app.state);
      if (state.status === 'collision') {
        maze.classList.remove('is-shaking');
        void maze.offsetWidth;
        maze.classList.add('is-shaking');
      }
    }

    const message = failureMessage(state.status);
    render.showFeedback(message, 'error');
    renderEditor({ activeId: app.activeId, failedId: app.failedId, editable: true });
    syncControls();
    render.announce(message);
  }

  function optimalBlocks(level) {
    if (level.optimalBlocks != null) return level.optimalBlocks;
    const reference = Array.isArray(level.referenceSolution)
      ? level.referenceSolution.length
      : 0;
    return reference || level.maxBlocks || 1;
  }

  function calcStars(blocks, level) {
    if (blocks <= optimalBlocks(level)) return 3;
    if (blocks <= level.maxBlocks) return 2;
    return 1;
  }

  function showWinDialog(stars, blocks) {
    if (!app.level) return;
    const record = app.data.progress[app.level.id];
    const isBuiltIn = app.levelIndex >= 0;
    render.showWinDialog({
      stars,
      blocks,
      bestBlocks: record.bestBlocks,
      optimal: optimalBlocks(app.level),
      hasNext: isBuiltIn && app.levelIndex < LEVELS.length - 1,
      isFinal: isBuiltIn && app.levelIndex === LEVELS.length - 1
    });
  }

  function failureMessage(status) {
    switch (status) {
      case 'collision':
        return '벽에 부딪혔어요! 빨간색으로 표시된 블록을 확인해 보세요.';
      case 'outOfBounds':
        return '미로 밖으로 나갔어요. 방향을 확인해 보세요.';
      case 'stepLimit':
        return '명령이 너무 많아요. 더 짧은 경로를 찾아보세요.';
      case 'incomplete':
        return '명령이 끝났지만 목표에 도착하지 못했어요. 블록을 더 추가해 보세요.';
      default:
        return '다시 시도해 보세요.';
    }
  }

  function resetRun(options = {}) {
    clearRunTimer();
    clearWinTimer();

    app.run = null;
    app.activeId = null;
    app.failedId = null;
    app.mode = 'idle';

    if (!app.level) return;

    app.state = executor.createState(app.level);
    const maze = document.getElementById('maze');
    if (maze) {
      maze.classList.remove('is-shaking');
      render.updateMaze(maze, app.state);
    }
    render.updateSummary(document.getElementById('mazeSummary'), app.level, app.state);
    renderEditor({ activeId: null, failedId: null, editable: true });
    render.clearFeedback();
    syncControls();

    if (!options.silent) render.announce('처음 상태로 돌아왔어요.');
  }

  function retryLevel() {
    render.closeWinDialog();
    resetRun({ silent: true });
    render.focusLevelHeading();
    render.announce('같은 레벨을 다시 시작해요.');
  }

  function goNextLevel() {
    render.closeWinDialog();
    if (app.levelIndex >= 0 && app.levelIndex < LEVELS.length - 1) {
      enterLevel(app.levelIndex + 1);
    } else {
      showLevelSelect();
    }
  }

  function syncControls() {
    const runBtn = document.querySelector('[data-action="run"]');
    if (!runBtn) return;

    const editing = app.mode === 'idle' || app.mode === 'finished';

    runBtn.disabled = app.mode === 'running';
    const label = runBtn.querySelector('.run-label');
    if (label) {
      label.textContent = app.mode === 'paused' ? '계속' : '실행';
    }

    const pauseBtn = document.querySelector('[data-action="pause"]');
    const stepBtn = document.querySelector('[data-action="step"]');
    const resetBtn = document.querySelector('[data-action="reset"]');

    if (pauseBtn) pauseBtn.disabled = app.mode !== 'running';
    if (stepBtn) stepBtn.disabled = app.mode === 'running';
    if (resetBtn) resetBtn.disabled = app.mode === 'idle';

    document.querySelectorAll('.palette [data-action="add-block"]').forEach((el) => {
      el.disabled = !editing;
    });
  }

  function toggleSound() {
    const next = !sound.isEnabled();
    sound.setEnabled(next);
    app.data = {
      ...app.data,
      settings: { ...app.data.settings, sound: next }
    };
    storage.save(app.data);
    updateSoundToggle();
    if (next) sound.play('add');
    render.announce(next ? '효과음을 켰어요.' : '효과음을 껐어요.');
  }

  function updateSoundToggle() {
    const button = document.getElementById('soundToggle');
    if (!button) return;
    const enabled = sound.isEnabled();
    button.textContent = enabled ? '🔊' : '🔇';
    button.setAttribute('aria-pressed', String(enabled));
    const label = enabled ? '효과음 끄기' : '효과음 켜기';
    button.setAttribute('aria-label', label);
    button.title = label;
  }

  function updateStarTotal() {
    const total = storage.totalStars(app.data, LEVELS);
    const max = LEVELS.length * 3;
    starTotalEl.textContent = `⭐ ${total}/${max}`;
    starTotalEl.setAttribute('aria-label', `별 ${total}개, 전체 ${max}개`);
  }

  function applySpeed() {
    const maze = document.getElementById('maze');
    if (!maze) return;
    const stepMs = 300 / app.speed;
    maze.style.setProperty('--move-ms', `${Math.min(180, stepMs * 0.6)}ms`);
  }

  function clearRunTimer() {
    if (app.timer) {
      global.clearTimeout(app.timer);
      app.timer = null;
    }
  }

  function clearWinTimer() {
    if (app.winTimer) {
      global.clearTimeout(app.winTimer);
      app.winTimer = null;
    }
  }

  function isTerminal(status) {
    return status !== 'running';
  }

  function blockLabel(type) {
    return {
      move: '앞으로',
      turnLeft: '왼쪽으로',
      turnRight: '오른쪽으로',
      repeat: '반복',
      if: '만약'
    }[type] || type;
  }

  init();
})(typeof globalThis !== 'undefined' ? globalThis : this);
