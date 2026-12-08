(function (global) {
  'use strict';

  const DIR_NAME = { N: '북쪽', E: '동쪽', S: '남쪽', W: '서쪽' };
  const DIR_DEG = { N: 0, E: 90, S: 180, W: 270 };
  const DIR_DELTA = {
    N: [0, -1],
    E: [1, 0],
    S: [0, 1],
    W: [-1, 0]
  };

  const BLOCK_META = {
    move: { label: '앞으로', icon: '↑', className: 'block-move' },
    turnLeft: { label: '왼쪽으로', icon: '↰', className: 'block-turn-left' },
    turnRight: { label: '오른쪽으로', icon: '↱', className: 'block-turn-right' },
    repeat: { label: '반복', icon: '⟳', className: 'block-repeat' },
    if: { label: '만약', icon: '?', className: 'block-if' }
  };

  const EDITOR_TOOLS = [
    { tool: 'wall', label: '벽', icon: '■' },
    { tool: 'path', label: '길', icon: '·' },
    { tool: 'start', label: '시작', icon: 'S' },
    { tool: 'goal', label: '목표', icon: 'G' }
  ];

  const EDITOR_BLOCKS = ['move', 'turnLeft', 'turnRight', 'repeat', 'if'];

  const CELL_CLASS = {
    벽: 'is-wall',
    길: 'is-path',
    시작: 'is-start',
    목표: 'is-goal'
  };

  // 블록이(로봇 마스코트): 얼굴은 항상 똑바로 두고,
  // 눈과 바닥 화살표만 방향을 가리킨다.
  const ROBOT_SVG = `
    <svg class="robot-svg" viewBox="0 0 44 44" aria-hidden="true" focusable="false">
      <g class="robot-bob">
        <g class="robot-hop">
          <line class="robot-antenna" x1="22" y1="8" x2="22" y2="4.6"></line>
          <circle class="robot-antenna-ball" cx="22" cy="3.4" r="2.2"></circle>
          <circle class="robot-bolt" cx="7.2" cy="17.5" r="2.1"></circle>
          <circle class="robot-bolt" cx="36.8" cy="17.5" r="2.1"></circle>
          <rect class="robot-head" x="9" y="7.5" width="26" height="20" rx="7.5"></rect>
          <rect class="robot-face" x="12.5" y="11" width="19" height="13" rx="5"></rect>
          <g class="robot-look">
            <g class="robot-eyes">
              <ellipse cx="18" cy="16.5" rx="2.5" ry="3.1"></ellipse>
              <ellipse cx="26" cy="16.5" rx="2.5" ry="3.1"></ellipse>
              <circle class="robot-eye-shine" cx="18.9" cy="15.4" r="0.9"></circle>
              <circle class="robot-eye-shine" cx="26.9" cy="15.4" r="0.9"></circle>
            </g>
          </g>
          <circle class="robot-cheek" cx="14.6" cy="21.4" r="1.5"></circle>
          <circle class="robot-cheek" cx="29.4" cy="21.4" r="1.5"></circle>
          <path class="robot-mouth" d="M19.6 20.6 Q22 22.8 24.4 20.6"></path>
          <rect class="robot-body" x="17" y="28.5" width="10" height="5.5" rx="2.5"></rect>
          <rect class="robot-foot" x="16.6" y="33.4" width="4.4" height="2.6" rx="1.3"></rect>
          <rect class="robot-foot" x="23" y="33.4" width="4.4" height="2.6" rx="1.3"></rect>
        </g>
      </g>
      <g class="robot-arrow">
        <path d="M22 38 L26.3 42.4 L17.7 42.4 Z"></path>
      </g>
    </svg>
  `;

  let announceTimer = null;

  function escapeHtml(value) {
    return String(value)
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#39;');
  }

  function directionName(dir) {
    return DIR_NAME[dir] || dir;
  }

  function wallDistance(grid, x, y, dir) {
    const [dx, dy] = DIR_DELTA[dir] || [0, 0];
    let distance = 0;
    let cx = x;
    let cy = y;

    while (true) {
      cx += dx;
      cy += dy;
      if (cy < 0 || cy >= grid.length) break;
      if (cx < 0 || cx >= grid[0].length) break;
      if (grid[cy][cx] === '#') break;
      distance += 1;
    }

    return distance;
  }

  function describeState(level, state) {
    const distance = wallDistance(state.grid, state.x, state.y, state.dir);
    return `캐릭터는 ${state.y + 1}행 ${state.x + 1}열, ${directionName(state.dir)}을 보고 있어요. 앞쪽 벽까지 ${distance}칸.`;
  }

  function describeMaze(level) {
    let goal = null;
    level.grid.forEach((row, y) => {
      const x = row.indexOf('G');
      if (x !== -1) goal = { x, y };
    });

    return `${level.grid.length}행 ${level.grid[0].length}열 미로. 시작은 ${level.start.y + 1}행 ${level.start.x + 1}열, 목표는 ${goal.y + 1}행 ${goal.x + 1}열.`;
  }

  function starsText(stars) {
    const safe = Math.max(0, Math.min(3, Number(stars) || 0));
    return '★'.repeat(safe) + '☆'.repeat(3 - safe);
  }

  function blockMeta(type) {
    return BLOCK_META[type] || {
      label: type,
      icon: '?',
      className: 'block-unknown'
    };
  }

  function draftCellLabel(draft, x, y) {
    const source = draft || {};
    const start = source.start || {};
    const goal = source.goal || {};
    const row = (source.cells || [])[y] || [];
    const cell = row[x];
    const position = `${y + 1}행 ${x + 1}열`;

    if (start.x === x && start.y === y) {
      return { kind: '시작', label: `${position}, 시작 칸` };
    }
    if (goal.x === x && goal.y === y) {
      return { kind: '목표', label: `${position}, 목표 칸` };
    }
    if (cell === '#') {
      return { kind: '벽', label: `${position}, 벽` };
    }
    return { kind: '길', label: `${position}, 길` };
  }

  function renderMaze(level, state) {
    const maze = document.createElement('div');
    maze.id = 'maze';
    maze.className = 'maze';
    maze.style.setProperty('--cols', String(level.grid[0].length));
    maze.style.setProperty('--rows', String(level.grid.length));
    maze.setAttribute('role', 'img');
    maze.setAttribute('aria-label', describeMaze(level));

    level.grid.forEach((row, y) => {
      [...row].forEach((char, x) => {
        const cell = document.createElement('div');
        cell.className = `cell ${char === '#' ? 'wall' : 'path'}`;
        if (char === 'S') cell.classList.add('start');
        if (char === 'G') {
          cell.classList.add('goal');
          const mark = document.createElement('span');
          mark.className = 'goal-mark';
          mark.setAttribute('aria-hidden', 'true');
          mark.textContent = '★';
          cell.append(mark);
        }
        cell.dataset.x = String(x);
        cell.dataset.y = String(y);
        maze.append(cell);
      });
    });

    const character = document.createElement('div');
    character.className = 'character';
    character.setAttribute('aria-hidden', 'true');
    character.innerHTML = ROBOT_SVG;
    character.dataset.dir = state.dir;
    character.style.setProperty('--x', String(state.x));
    character.style.setProperty('--y', String(state.y));
    character.style.setProperty('--rot', `${DIR_DEG[state.dir] || 0}deg`);
    maze.append(character);

    return maze;
  }

  function updateMaze(mazeEl, state) {
    const character = mazeEl.querySelector('.character');
    if (!character) return;

    character.style.setProperty('--x', String(state.x));
    character.style.setProperty('--y', String(state.y));
    character.style.setProperty('--rot', `${DIR_DEG[state.dir] || 0}deg`);
    character.dataset.dir = state.dir;
    mazeEl.dataset.status = state.status;
  }

  function updateSummary(el, level, state) {
    if (!el) return;
    el.textContent = describeState(level, state);
  }

  function renderLevelSelect(root, { levels, data, customLevels = [], resume = null }) {
    const cleared = levels.filter(
      (level) => data.progress[level.id]?.cleared
    ).length;
    const totalStars = levels.reduce(
      (sum, level) => sum + (data.progress[level.id]?.stars || 0),
      0
    );

    const unlockedFlags = levels.map(
      (level, index) => index === 0
        || Boolean(data.progress[levels[index - 1].id]?.cleared)
    );
    const nextIndex = levels.findIndex(
      (level, index) => unlockedFlags[index] && !data.progress[level.id]?.cleared
    );

    const cards = levels.map((level, index) => {
      const unlocked = unlockedFlags[index];
      const record = data.progress[level.id];
      const stars = record?.stars || 0;
      const clearedClass = record?.cleared ? ' is-cleared' : '';
      const lockedClass = unlocked ? '' : ' is-locked';
      const pulseClass = index === nextIndex ? ' btn-pulse' : '';
      const aria = unlocked
        ? `레벨 ${index + 1}, ${level.title}, ${level.concept}, 별 ${stars}개`
        : `레벨 ${index + 1}, 잠김. 레벨 ${index}을 먼저 클리어하세요.`;
      const lock = unlocked
        ? ''
        : '<span class="level-lock" aria-hidden="true">🔒</span>';
      const badge = record?.cleared
        ? '<span class="level-badge">완료</span>'
        : '';

      return `
        <button type="button" class="level-card${clearedClass}${lockedClass}${pulseClass}"
          ${unlocked ? `data-action="select-level" data-index="${index}"` : 'disabled'}
          aria-label="${escapeHtml(aria)}">
          <span class="level-card-top">
            <span class="level-no">${String(index + 1).padStart(2, '0')}</span>
            ${badge}${lock}
          </span>
          <span class="level-card-title">${escapeHtml(level.title)}</span>
          <span class="level-card-concept">${escapeHtml(level.concept)}</span>
          <span class="level-card-stars" aria-hidden="true">${starsText(stars)}</span>
        </button>
      `;
    }).join('');

    const customList = Array.isArray(customLevels) ? customLevels : [];
    const customCards = customList.map((level, index) => {
      const record = data.progress[level.id];
      const stars = record?.stars || 0;
      const title = typeof level.title === 'string' && level.title.trim()
        ? level.title
        : '내 미로';
      const id = typeof level.id === 'string' ? level.id : '';
      const blockCount = Array.isArray(level.allowedBlocks)
        ? level.allowedBlocks.length
        : 0;
      const clearedClass = record?.cleared ? ' is-cleared' : '';
      const headingId = `customLevelTitle${index}`;

      return `
        <article class="level-card custom-card${clearedClass}" aria-labelledby="${headingId}">
          <span class="level-card-top">
            <span class="level-no">내 미로</span>
            <span class="level-card-stars" aria-label="별 ${stars}개, 3개 중">${starsText(stars)}</span>
          </span>
          <h4 id="${headingId}" class="level-card-title">${escapeHtml(title)}</h4>
          <span class="level-card-concept">${blockCount}가지 블록으로 도전</span>
          <div class="custom-card-actions">
            <button type="button" class="btn primary" data-action="play-custom" data-id="${escapeHtml(id)}" aria-label="${escapeHtml(title)} 플레이">플레이</button>
            <button type="button" class="btn" data-action="edit-custom" data-id="${escapeHtml(id)}" aria-label="${escapeHtml(title)} 수정">수정</button>
            <button type="button" class="btn" data-action="share-custom" data-id="${escapeHtml(id)}" aria-label="${escapeHtml(title)} 공유">공유</button>
            <button type="button" class="btn ghost" data-action="delete-custom" data-id="${escapeHtml(id)}" aria-label="${escapeHtml(title)} 삭제">삭제</button>
          </div>
        </article>
      `;
    }).join('');

    const customSection = customList.length
      ? `
        <section class="custom-levels" aria-labelledby="customLevelsTitle">
          <div class="custom-levels-head">
            <h3 id="customLevelsTitle">내가 만든 미로</h3>
            <p>${customList.length}개 · 잠금 없이 언제든 플레이할 수 있어요.</p>
          </div>
          <div class="level-grid custom-grid">${customCards}</div>
        </section>
      `
      : '';

    root.innerHTML = `
      <section class="level-select" aria-labelledby="levelSelectTitle">
        <div class="level-select-head">
          <div>
            <p class="eyebrow">블록을 조립해 미로를 탈출해요</p>
            <h2 id="levelSelectTitle" tabindex="-1">레벨 선택</h2>
            <p class="level-select-sub">이전 레벨을 깨면 다음 레벨이 열려요.</p>
          </div>
          <div class="progress-pill" aria-label="클리어 ${cleared}개, 전체 ${levels.length}개">
            클리어 <strong>${cleared}</strong>/${levels.length}
            <span class="progress-stars" aria-hidden="true">⭐ ${totalStars}/${levels.length * 3}</span>
          </div>
        </div>
        ${resume ? `
          <div class="resume-row">
            <button type="button" class="btn primary resume-btn" data-action="resume-level" aria-label="${escapeHtml(resume.title)} 이어하기">
              ▶ 이어하기: ${escapeHtml(resume.title)}
            </button>
          </div>
        ` : ''}
        <div class="level-grid">${cards}</div>
        ${customSection}
        <div class="level-select-foot">
          <div class="level-select-actions">
            <button type="button" class="btn primary" data-action="start-editor">＋ 미로 만들기</button>
            <button type="button" class="btn" data-action="import-level">가져오기</button>
            <button type="button" class="btn ghost updates-btn" data-action="show-updates">업데이트 내역</button>
            <button type="button" class="btn ghost" data-action="reset-progress">진행도 초기화</button>
          </div>
        </div>
      </section>
    `;
  }

  function focusLevelSelect() {
    const heading = document.getElementById('levelSelectTitle');
    if (heading) heading.focus();
  }

  function focusLevelHeading() {
    const heading = document.getElementById('levelHeading');
    if (heading) heading.focus();
  }

  function focusEditorHeading() {
    const heading = document.getElementById('editorTitle');
    if (heading) heading.focus();
  }

  function renderEditor(root, { draft, tool = 'wall', errors = [] } = {}) {
    if (!root || !draft) return;

    const cells = Array.isArray(draft.cells) ? draft.cells : [];
    const size = Number.isInteger(draft.size)
      ? draft.size
      : (cells[0] ? cells[0].length : 9);
    const startDir = DIR_NAME[draft.start?.dir] ? draft.start.dir : 'E';
    const allowed = Array.isArray(draft.allowedBlocks) ? draft.allowedBlocks : [];
    const title = typeof draft.title === 'string' ? draft.title : '';
    const hint = typeof draft.hint === 'string' ? draft.hint : '';
    const teaching = typeof draft.teaching === 'string' ? draft.teaching : '';
    const errorList = (Array.isArray(errors) ? errors : []).map(
      (message) => `<li>${escapeHtml(message)}</li>`
    ).join('');

    const tools = EDITOR_TOOLS.map((item) => {
      const active = item.tool === tool;
      return `
        <button type="button" class="tool-btn is-${item.tool}${active ? ' is-active' : ''}"
          data-action="set-tool" data-tool="${item.tool}"
          aria-pressed="${active}">
          <span aria-hidden="true">${item.icon}</span> ${item.label}
        </button>
      `;
    }).join('');

    const grid = cells.map((row, y) => row.map((_, x) => {
      const info = draftCellLabel(draft, x, y);
      const mark = info.kind === '시작' ? 'S' : (info.kind === '목표' ? 'G' : '');
      const content = mark
        ? `<span aria-hidden="true">${mark}</span>`
        : '';

      return `
        <button type="button" class="editor-cell ${CELL_CLASS[info.kind] || 'is-path'}"
          data-action="paint-cell" data-x="${x}" data-y="${y}"
          aria-label="${escapeHtml(info.label)}">${content}</button>
      `;
    }).join('')).join('');

    const dirOptions = ['N', 'E', 'S', 'W'].map((dir) => `
      <option value="${dir}"${dir === startDir ? ' selected' : ''}>${DIR_NAME[dir]}</option>
    `).join('');

    const blockChoices = EDITOR_BLOCKS.map((type) => {
      const meta = blockMeta(type);
      const checked = allowed.includes(type) ? ' checked' : '';
      return `
        <label class="editor-check">
          <input type="checkbox" data-field="allowedBlocks" value="${type}"${checked}>
          <span>${meta.label}</span>
        </label>
      `;
    }).join('');

    root.innerHTML = `
      <section class="editor-screen" aria-labelledby="editorTitle">
        <div class="editor-topbar">
          <button type="button" class="btn ghost back-btn" data-action="back">← 레벨 선택</button>
          <div class="level-heading">
            <p class="level-kicker">나만의 미로</p>
            <h2 id="editorTitle" tabindex="-1">미로 만들기</h2>
          </div>
          <p class="editor-size" aria-hidden="true">${size}×${size}</p>
        </div>
        <div class="editor-layout">
          <section class="panel editor-board-panel" aria-labelledby="editorBoardTitle">
            <h3 id="editorBoardTitle">미로 그리기</h3>
            <p class="panel-help">도구를 고르고 칸을 눌러 칠해요. 테두리는 벽이에요.</p>
            <div class="editor-tools" role="group" aria-label="그리기 도구">${tools}</div>
            <div class="editor-grid" style="--cols: ${size}" role="group" aria-label="미로 칸">${grid}</div>
            <p class="editor-legend"><span aria-hidden="true">S</span> 시작 · <span aria-hidden="true">G</span> 목표 · 어두운 칸은 벽</p>
          </section>
          <section class="panel editor-meta-panel" aria-labelledby="editorMetaTitle">
            <h3 id="editorMetaTitle">미로 정보</h3>
            <div class="editor-field">
              <label for="editorTitleInput">제목</label>
              <input id="editorTitleInput" type="text" data-field="title" value="${escapeHtml(title)}" maxlength="40">
            </div>
            <div class="editor-field">
              <label for="editorDir">시작 방향</label>
              <select id="editorDir" data-field="dir">${dirOptions}</select>
            </div>
            <div class="editor-fields-row">
              <div class="editor-field">
                <label for="editorMaxBlocks">블록 수 제한</label>
                <input id="editorMaxBlocks" type="number" data-field="maxBlocks" min="1" max="100" value="${escapeHtml(String(draft.maxBlocks ?? 20))}">
              </div>
              <div class="editor-field">
                <label for="editorMaxSteps">실행 단계 제한</label>
                <input id="editorMaxSteps" type="number" data-field="maxSteps" min="1" max="500" value="${escapeHtml(String(draft.maxSteps ?? 40))}">
              </div>
            </div>
            <fieldset class="editor-field editor-blocks">
              <legend>허용 블록</legend>
              ${blockChoices}
            </fieldset>
            <div class="editor-field">
              <label for="editorHint">힌트</label>
              <textarea id="editorHint" data-field="hint" rows="2">${escapeHtml(hint)}</textarea>
            </div>
            <div class="editor-field">
              <label for="editorTeaching">배움</label>
              <textarea id="editorTeaching" data-field="teaching" rows="2">${escapeHtml(teaching)}</textarea>
            </div>
            <div id="editorErrors" class="editor-errors" role="status" aria-live="polite">${errorList ? `<ul>${errorList}</ul>` : ''}</div>
            <div class="editor-actions">
              <button type="button" class="btn" data-action="validate-draft">검사</button>
              <button type="button" class="btn primary" data-action="save-draft">저장</button>
              <button type="button" class="btn" data-action="play-draft">플레이</button>
            </div>
          </section>
        </div>
      </section>
    `;
  }

  function renderGame(root, { level, index, program, state, data, selectedId }) {
    const record = data.progress[level.id];
    const stars = record?.stars || 0;
    const speed = Number(data.settings.speed) || 1;
    const kicker = Number.isInteger(index)
      ? `레벨 ${String(index + 1).padStart(2, '0')} · ${escapeHtml(level.concept)}`
      : `내 미로 · ${escapeHtml(level.concept)}`;

    const palette = level.allowedBlocks.map((type) => {
      const meta = blockMeta(type);
      return `
        <button type="button" class="block-btn ${meta.className}" data-action="add-block" data-type="${type}">
          <span class="block-icon" aria-hidden="true">${meta.icon}</span>
          <span>${meta.label}</span>
        </button>
      `;
    }).join('');

    root.innerHTML = `
      <section class="game-screen" aria-labelledby="levelHeading">
        <div class="game-topbar">
          <button type="button" class="btn ghost back-btn" data-action="home">← 레벨 선택</button>
          <div class="level-heading">
            <p class="level-kicker">${kicker}</p>
            <h2 id="levelHeading" tabindex="-1">${escapeHtml(level.title)}</h2>
          </div>
          <p class="level-stars" aria-label="이 레벨 최고 별 ${stars}개">${starsText(stars)}</p>
        </div>
        <p class="teaching"><span class="teaching-label">배움</span> ${escapeHtml(level.teaching)}</p>
        <div class="game-layout">
          <aside class="panel palette-panel" aria-labelledby="paletteTitle">
            <h3 id="paletteTitle">블록</h3>
            <p class="panel-help">선택한 블록 뒤에 추가돼요.</p>
            <div class="palette">${palette}</div>
            <p class="hint"><strong>힌트</strong> ${escapeHtml(level.hint)}</p>
          </aside>
          <section class="panel program-panel" aria-labelledby="programTitle">
            <div class="panel-head">
              <h3 id="programTitle">내 프로그램</h3>
              <p class="block-count">
                <strong id="blockCount" aria-live="polite">${program.length}</strong>개
                <span class="target">3별 목표 ${level.optimalBlocks ?? level.referenceSolution.length}개</span>
              </p>
            </div>
            <p class="program-empty" id="programEmpty">블록을 눌러 프로그램을 만들어 보세요.</p>
            <ol id="programList" class="program-list" aria-label="내 프로그램 블록"></ol>
            <p class="program-help">블록을 선택하고 <kbd>Alt</kbd>+<kbd>↑</kbd>/<kbd>↓</kbd>로 순서를 바꿔요. <kbd>Delete</kbd>로 지워요.</p>
            <div class="controls" role="group" aria-label="실행 제어">
              <button type="button" class="btn primary" data-action="run"><span aria-hidden="true">▶</span> <span class="run-label">실행</span></button>
              <button type="button" class="btn" data-action="pause" disabled><span aria-hidden="true">⏸</span> 일시정지</button>
              <button type="button" class="btn" data-action="step"><span aria-hidden="true">⏭</span> 한 단계</button>
              <button type="button" class="btn ghost" data-action="reset" disabled><span aria-hidden="true">↺</span> 처음으로</button>
            </div>
            <label class="speed-control">속도
              <select id="speedSelect">
                <option value="0.5">0.5×</option>
                <option value="1">1×</option>
                <option value="2">2×</option>
                <option value="4">4×</option>
              </select>
            </label>
          </section>
          <section class="panel maze-panel" aria-labelledby="mazeTitle">
            <h3 id="mazeTitle" class="sr-only">미로</h3>
            <div class="maze-wrap" id="mazeWrap"></div>
            <p id="mazeSummary" class="sr-only"></p>
            <div id="feedback" class="feedback" role="status" hidden></div>
            <p class="maze-caption">캐릭터가 목표 ★에 도착하면 탈출!</p>
          </section>
        </div>
      </section>
    `;

    const mazeWrap = root.querySelector('#mazeWrap');
    mazeWrap.append(renderMaze(level, state));

    const speedSelect = root.querySelector('#speedSelect');
    if (speedSelect) speedSelect.value = String(speed);

    renderProgram(root.querySelector('#programList'), program, {
      selectedId,
      activeId: null,
      failedId: null,
      editable: true
    });
    updateSummary(root.querySelector('#mazeSummary'), level, state);
  }

  function flattenRows(program) {
    const rows = [];

    function pushBranch(nodes, { depth, branch, branchLabel, parentId }) {
      const list = nodes || [];

      list.forEach((node, index) => {
        const row = {
          id: node.id,
          type: node.type,
          depth,
          branch,
          branchLabel,
          index,
          parentId
        };
        if (node.type === 'repeat') row.count = Number(node.count) || 0;
        rows.push(row);

        if (node.type === 'repeat') {
          pushBranch(node.children, {
            depth: depth + 1,
            branch: 'then',
            branchLabel: '반복',
            parentId: node.id
          });
        } else if (node.type === 'if') {
          rows.push({ type: 'label', branchLabel: '만약', depth: depth + 1 });
          pushBranch(node.children, {
            depth: depth + 1,
            branch: 'then',
            branchLabel: '만약',
            parentId: node.id
          });
          rows.push({ type: 'label', branchLabel: '아니면', depth: depth + 1 });
          pushBranch(node.elseChildren, {
            depth: depth + 1,
            branch: 'else',
            branchLabel: '아니면',
            parentId: node.id
          });
        }
      });

      rows.push({
        type: 'slot',
        parentId,
        branch,
        index: list.length,
        depth
      });
    }

    pushBranch(program, {
      depth: 0,
      branch: 'root',
      branchLabel: null,
      parentId: null
    });

    return rows;
  }

  function renderProgram(listEl, program, options = {}) {
    if (!listEl) return;

    const {
      selectedId = null,
      selectedSlot = null,
      activeId = null,
      failedId = null,
      editable = true
    } = options;

    const rows = flattenRows(program);
    const blockRows = rows.filter(
      (row) => row.type !== 'label' && row.type !== 'slot'
    );

    listEl.innerHTML = '';
    listEl.hidden = false;

    const empty = document.getElementById('programEmpty');
    const count = document.getElementById('blockCount');
    if (count) count.textContent = String(blockRows.length);
    if (empty) empty.hidden = blockRows.length > 0;

    const branchSizes = new Map();
    blockRows.forEach((row) => {
      const key = `${row.parentId ?? ''}|${row.branch}`;
      branchSizes.set(key, (branchSizes.get(key) || 0) + 1);
    });

    rows.forEach((row) => {
      const li = document.createElement('li');
      li.style.setProperty('--depth', String(row.depth));

      if (row.type === 'label') {
        li.className = 'branch-label';
        li.textContent = row.branchLabel;
        listEl.append(li);
        return;
      }

      if (row.type === 'slot') {
        const selected = selectedSlot
          && (selectedSlot.parentId || null) === row.parentId
          && (selectedSlot.branch || 'root') === row.branch
          && Number(selectedSlot.index) === row.index;

        li.className = 'program-slot';
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'slot-btn';
        button.dataset.action = 'select-slot';
        button.dataset.parent = row.parentId ?? '';
        button.dataset.branch = row.branch;
        button.dataset.index = String(row.index);
        button.setAttribute('aria-label', '여기에 블록 추가');
        button.textContent = '＋';
        if (selected) button.classList.add('is-selected');
        if (!editable) button.disabled = true;
        li.append(button);
        listEl.append(li);
        return;
      }

      const meta = blockMeta(row.type);
      li.className = 'program-item';
      li.dataset.id = row.id;
      li.dataset.action = 'select-block';
      li.tabIndex = 0;
      if (editable) li.draggable = true;

      const selectedText = row.id === selectedId ? ', 선택됨' : '';
      const branchText = row.branchLabel ? `${row.branchLabel} 분기, ` : '';
      li.setAttribute(
        'aria-label',
        `${branchText}${row.index + 1}번째 블록, ${meta.label}${selectedText}`
      );

      if (row.id === selectedId) li.classList.add('is-selected');
      if (row.id === activeId) li.classList.add('is-active');
      if (row.id === failedId) li.classList.add('is-failed');
      if (!editable) li.classList.add('is-readonly');

      const siblings = branchSizes.get(`${row.parentId ?? ''}|${row.branch}`) || 1;
      const canMoveUp = editable && row.index > 0;
      const canMoveDown = editable && row.index < siblings - 1;

      const repeatControls = row.type === 'repeat'
        ? `
          <span class="repeat-control" role="group" aria-label="반복 횟수">
            <button type="button" class="icon-btn" data-action="repeat-dec" data-id="${row.id}" aria-label="반복 횟수 줄이기" ${editable && row.count > 0 ? '' : 'disabled'}>−</button>
            <span class="repeat-count">${row.count}×</span>
            <button type="button" class="icon-btn" data-action="repeat-inc" data-id="${row.id}" aria-label="반복 횟수 늘리기" ${editable && row.count < 99 ? '' : 'disabled'}>＋</button>
          </span>
        `
        : '';

      li.innerHTML = `
        <span class="block-index" aria-hidden="true">${row.index + 1}</span>
        <span class="program-block ${meta.className}">
          <span aria-hidden="true">${meta.icon}</span> ${meta.label}
        </span>
        ${repeatControls}
        <span class="item-actions">
          <button type="button" class="icon-btn" data-action="move-up" data-id="${row.id}" aria-label="${meta.label} 블록 위로 이동" ${canMoveUp ? '' : 'disabled'}>↑</button>
          <button type="button" class="icon-btn" data-action="move-down" data-id="${row.id}" aria-label="${meta.label} 블록 아래로 이동" ${canMoveDown ? '' : 'disabled'}>↓</button>
          <button type="button" class="icon-btn danger" data-action="delete-block" data-id="${row.id}" aria-label="${meta.label} 블록 삭제" ${editable ? '' : 'disabled'}>×</button>
        </span>
      `;

      listEl.append(li);
    });

    const active = listEl.querySelector('.is-active');
    if (active) {
      const reduced = global.matchMedia
        && global.matchMedia('(prefers-reduced-motion: reduce)').matches;
      active.scrollIntoView({
        block: 'nearest',
        behavior: reduced ? 'auto' : 'smooth'
      });
    }
  }

  function updateLevelStars(el, stars) {
    if (!el) return;
    el.textContent = starsText(stars);
    el.setAttribute('aria-label', `이 레벨 최고 별 ${stars}개`);
  }

  function showFeedback(message, type = 'info') {
    const el = document.getElementById('feedback');
    if (!el) return;
    el.textContent = message;
    el.className = `feedback is-${type}`;
    el.hidden = false;
  }

  function clearFeedback() {
    const el = document.getElementById('feedback');
    if (!el) return;
    el.textContent = '';
    el.className = 'feedback';
    el.hidden = true;
  }

  function announce(message) {
    const live = document.getElementById('liveRegion');
    if (!live) return;

    if (announceTimer) global.clearTimeout(announceTimer);
    live.textContent = '';
    announceTimer = global.setTimeout(() => {
      live.textContent = message;
      announceTimer = null;
    }, 30);
  }

  function showWinDialog({ stars, blocks, bestBlocks, optimal, hasNext, isFinal }) {
    closeWinDialog();

    const dialog = document.createElement('dialog');
    dialog.id = 'winDialog';
    dialog.className = 'win-dialog';
    dialog.setAttribute('aria-labelledby', 'winTitle');

    const message = stars >= 3
      ? '완벽해요! 최소 블록으로 탈출했어요.'
      : stars === 2
        ? `좋아요! 3별 목표는 ${optimal}개 이하예요.`
        : '탈출 성공! 블록 수를 줄이면 별을 더 받을 수 있어요.';
    const nextLabel = hasNext ? '다음 레벨 →' : '레벨 선택으로';

    dialog.innerHTML = `
      <div class="win-card">
        <p class="win-kicker">${isFinal ? '모든 레벨 클리어' : '레벨 클리어'}</p>
        <h2 id="winTitle">탈출 성공!</h2>
        <p class="win-stars" aria-label="별 ${stars}개, 3개 중">${starsText(stars)}</p>
        <dl class="win-stats">
          <div><dt>사용한 블록</dt><dd>${blocks}개</dd></div>
          <div><dt>최고 기록</dt><dd>${bestBlocks}개</dd></div>
          <div><dt>3별 목표</dt><dd>${optimal}개 이하</dd></div>
        </dl>
        <p class="win-message">${message}</p>
        <div class="win-actions">
          <button type="button" class="btn primary btn-pulse" data-action="next-level" autofocus>${nextLabel}</button>
          <button type="button" class="btn" data-action="retry">다시 풀기</button>
          <button type="button" class="btn ghost" data-action="home">레벨 선택</button>
        </div>
      </div>
    `;

    document.body.append(dialog);
    dialog.addEventListener('close', () => dialog.remove());
    dialog.showModal();
  }

  function closeWinDialog() {
    const dialog = document.getElementById('winDialog');
    if (dialog && dialog.open) dialog.close();
    if (dialog) dialog.remove();
  }

  function showUpdatesDialog(updates) {
    closeUpdatesDialog();

    const dialog = document.createElement('dialog');
    dialog.id = 'updatesDialog';
    dialog.className = 'win-dialog updates-dialog';
    dialog.setAttribute('aria-labelledby', 'updatesTitle');

    const sections = (updates || []).map((entry) => `
      <section class="update-entry">
        <h3>${escapeHtml(entry.date)}</h3>
        <ul>${entry.items.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>
      </section>
    `).join('') || '<p class="update-empty">아직 업데이트 내역이 없어요.</p>';

    dialog.innerHTML = `
      <div class="win-card updates-card">
        <p class="win-kicker">업데이트 내역</p>
        <h2 id="updatesTitle">이렇게 발전했어요</h2>
        <div class="updates-list">${sections}</div>
        <div class="win-actions">
          <button type="button" class="btn primary" data-action="close-updates" autofocus>닫기</button>
        </div>
      </div>
    `;

    document.body.append(dialog);
    dialog.addEventListener('close', () => dialog.remove());
    dialog.showModal();
  }

  function closeUpdatesDialog() {
    const dialog = document.getElementById('updatesDialog');
    if (dialog && dialog.open) dialog.close();
    if (dialog) dialog.remove();
  }

  function showShareDialog({ level, json } = {}) {
    closeShareDialog();

    const dialog = document.createElement('dialog');
    dialog.id = 'shareDialog';
    dialog.className = 'win-dialog share-dialog';
    dialog.setAttribute('aria-labelledby', 'shareTitle');

    const title = level && typeof level.title === 'string' && level.title
      ? level.title
      : '내 미로';

    dialog.innerHTML = `
      <div class="win-card share-card">
        <p class="win-kicker">미로 공유</p>
        <h2 id="shareTitle">${escapeHtml(title)}</h2>
        <p class="win-message">아래 내용을 복사해 친구에게 보내면 친구도 같은 미로로 놀 수 있어요.</p>
        <textarea id="shareJson" class="share-json" readonly rows="8" aria-label="미로 JSON"></textarea>
        <div class="win-actions">
          <button type="button" class="btn primary" data-action="copy-level" autofocus>복사하기</button>
          <button type="button" class="btn" data-action="download-level">파일로 내려받기</button>
          <button type="button" class="btn ghost" data-action="close-share">닫기</button>
        </div>
      </div>
    `;

    document.body.append(dialog);

    const textarea = dialog.querySelector('#shareJson');
    if (textarea) {
      textarea.value = typeof json === 'string'
        ? json
        : JSON.stringify(json ?? level ?? {}, null, 2);
    }

    dialog.addEventListener('close', () => dialog.remove());
    dialog.showModal();
  }

  function closeShareDialog() {
    const dialog = document.getElementById('shareDialog');
    if (dialog && dialog.open) dialog.close();
    if (dialog) dialog.remove();
  }

  function showImportDialog() {
    closeImportDialog();

    const dialog = document.createElement('dialog');
    dialog.id = 'importDialog';
    dialog.className = 'win-dialog import-dialog';
    dialog.setAttribute('aria-labelledby', 'importTitle');

    dialog.innerHTML = `
      <div class="win-card import-card">
        <p class="win-kicker">미로 가져오기</p>
        <h2 id="importTitle">공유받은 미로 열기</h2>
        <p class="win-message">JSON 텍스트를 붙여넣거나 .json 파일을 골라 주세요.</p>
        <div class="editor-field import-field">
          <label for="importText">JSON 텍스트</label>
          <textarea id="importText" data-field="import-text" rows="7"></textarea>
        </div>
        <div class="editor-field import-field">
          <label for="importFile">.json 파일</label>
          <input id="importFile" data-field="import-file" type="file" accept="application/json,.json">
        </div>
        <p id="importError" class="editor-errors" role="status" aria-live="polite"></p>
        <div class="win-actions">
          <button type="button" class="btn primary" data-action="confirm-import" autofocus>가져오기</button>
          <button type="button" class="btn ghost" data-action="close-import">닫기</button>
        </div>
      </div>
    `;

    document.body.append(dialog);
    dialog.addEventListener('close', () => dialog.remove());
    dialog.showModal();
  }

  function closeImportDialog() {
    const dialog = document.getElementById('importDialog');
    if (dialog && dialog.open) dialog.close();
    if (dialog) dialog.remove();
  }

  const api = {
    directionName,
    wallDistance,
    describeState,
    describeMaze,
    starsText,
    draftCellLabel,
    renderMaze,
    updateMaze,
    updateSummary,
    renderLevelSelect,
    focusLevelSelect,
    focusLevelHeading,
    focusEditorHeading,
    renderEditor,
    renderGame,
    flattenRows,
    renderProgram,
    updateLevelStars,
    showFeedback,
    clearFeedback,
    announce,
    showWinDialog,
    closeWinDialog,
    showUpdatesDialog,
    closeUpdatesDialog,
    showShareDialog,
    closeShareDialog,
    showImportDialog,
    closeImportDialog
  };

  if (typeof module === 'object' && module.exports) module.exports = api;
  else (global.BlockMaze = global.BlockMaze || {}).render = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
