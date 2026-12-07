# 블록 코딩 미로 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `block-coding-maze.md` 설계의 Phase 1(MVP)을 서버·빌드·외부 라이브러리 없이 동작하는 정적 웹 게임으로 구현한다.

**Architecture:** 실행 엔진(`executor.js`)·프로그램 모델(`program.js`)·저장(`storage.js`)은 DOM과 분리된 순수 모듈로 만들고, `render.js`가 화면을, `app.js`가 상태와 이벤트를 담당한다. 레벨은 `data/levels.js`에 배열로 내장하고, 클래식 스크립트와 UMD-lite 네임스페이스를 사용해 `index.html`을 더블클릭해도(`file://`) 동작하게 한다. 저장은 `localStorage`를 쓰고 실패하면 메모리 폴백을 사용한다.

**Tech Stack:** HTML5, CSS3(CSS Grid), Vanilla JavaScript(ES2020), Node.js 20+의 `node:test`(테스트 전용). 외부 라이브러리, 번들러, 서버, API 없음.

**Spec:** `block-coding-maze.md`

---

## Global Constraints

- **서버·API·외부 라이브러리·빌드 도구를 추가하지 않는다.** 앱은 정적 파일만으로 동작해야 한다.
- **클래식 스크립트를 사용한다.** `<script type="module">`을 쓰지 않는다. `file://`에서도 로드되도록 각 모듈은 UMD-lite 패턴으로 `window.BlockMaze`에 붙인다.
- **레벨은 `data/levels.js`에 내장한다.** `fetch`로 JSON을 불러오지 않는다.
- **Phase 1 블록은 `move`, `turnLeft`, `turnRight` 3종이다.** `repeat`·`if` UI는 Phase 2로 미룬다. 단, 실행 엔진의 `flatten`과 프로그램 노드 구조는 처음부터 `repeat`을 처리할 수 있게 만든다.
- **12개 레벨**을 제공하고, 이전 레벨을 클리어해야 다음 레벨이 열린다.
- **별점:** 클리어 1★, `maxBlocks` 이하 2★, `referenceSolution.length` 이하 3★. `maxBlocks`는 하드 캡이 아니라 2★ 기준선이다.
- **실행 속도:** 기본 300ms/스텝, 0.5×·1×·2×·4×. `prefers-reduced-motion`에서는 애니메이션을 끈다.
- **안전장치:** 평탄화된 명령은 최대 1,000개, 레벨별 `maxSteps`를 넘으면 `stepLimit`으로 종료한다.
- **저장 키:** `block-maze:v1`. `localStorage`가 막히면 메모리 폴백을 쓰고 앱은 계속 동작해야 한다.
- **접근성:** 모든 조작은 키보드로 가능해야 하고, 결과는 `aria-live`로 알린다. 색만으로 정보를 전달하지 않는다.
- **한국어 UI.** 초등 3~6학년이 읽을 수 있는 짧은 문장을 쓴다.
- **문서 위치:** 프로젝트 문서는 `docs/`에 둔다. 구현이 끝나면 `docs/UPDATELOG.md`를 갱신한다.
- **테스트:** `npm test`가 통과해야 한다. 브라우저 확인은 `python3 -m http.server 8000` 또는 `index.html` 직접 열기로 한다.

---

## Scope Decisions (설계 문서 해석)

설계 문서 안에 다음 차이가 있어, 구현 전에 다음과 같이 확정한다.

1. **MVP 블록 수:** 3.1과 10장의 “기본 블록 3종, 12레벨”을 따른다. 2장 커리큘럼의 4~6레벨 반복, 10~12레벨 조건은 Phase 2에서 도입한다. Phase 1의 12레벨은 **순차 → 긴 경로/경로 설계 → 디버깅 → 최소 블록 도전**으로 구성한다.
2. **repeat 엔진 선반영:** 4.2의 `flatten`, 4.3의 노드 구조, 9.1의 `flatten` 테스트를 위해 실행 엔진은 `repeat`을 처음부터 지원한다. Phase 1 UI에는 노출하지 않는다.
3. **디버깅 레벨:** 2장의 7~9레벨 “주어진 코드의 오류 고치기”를 위해 레벨 스키마에 `starterProgram`을 추가한다. Phase 1에서는 `l07`~`l09`만 사용한다.
4. **`maxBlocks` 의미:** 프로그램을 `maxBlocks`에서 강제로 자르지 않는다. `maxBlocks`는 2★ 기준선이고, UI 안전을 위해 프로그램은 최대 100블록까지 허용한다. 그래야 1★ 클리어가 가능하다.
5. **파일 경로:** 설계 문서의 `apps/block-maze/`는 이 저장소가 앱 전용이므로 **저장소 루트**로 옮긴다. 즉 `index.html`, `js/`, `data/`, `tests/`가 루트에 온다.
6. **로컬 실행:** 클래식 스크립트 + 내장 레벨로 `file://` 실행을 지원한다. `localStorage`가 `file://`에서 막히는 브라우저에서는 메모리 폴백으로 동작한다.
7. **애니메이션/스케줄:** 캐릭터 이동은 CSS transition, 실행 간격은 `setTimeout`으로 처리한다. 프레임 단위 JS 애니메이션이 없어 `requestAnimationFrame`은 쓰지 않는다. 모션 감소는 CSS 미디어 쿼리로 처리한다.
8. **사운드:** MVP에서는 소리 기능을 넣지 않는다. 저장 스키마의 `sound` 필드는 Phase 2 호환을 위해 유지한다.

---

## File Map

```
block-coding-maze/
├── index.html                 # 앱 셸, 헤더, #screen, aria-live 영역
├── styles.css                 # 전체 스타일
├── package.json               # 테스트/로컬 서버 스크립트
├── .gitignore
├── data/
│   ├── levels.js              # 12개 레벨 배열
│   └── updates.js             # 업데이트 내역(업데이트 모달용)
├── js/
│   ├── executor.js            # 상태, step, flatten, run 제너레이터
│   ├── program.js             # 블록 트리 추가/삭제/이동/집계
│   ├── storage.js             # localStorage + 메모리 폴백, 진행도
│   ├── render.js              # 레벨 선택/게임/미로/프로그램/모달 렌더링
│   └── app.js                 # 앱 상태, 이벤트, 실행 루프
├── tests/
│   ├── executor.test.js
│   ├── program.test.js
│   ├── storage.test.js
│   ├── levels.test.js
│   ├── render.test.js
│   └── updates.test.js
├── docs/
│   ├── IMPLEMENTATION_PLAN.md # 이 문서
│   ├── QA_CHECKLIST.md        # Task 10에서 작성
│   └── UPDATELOG.md
└── README.md                  # Task 10에서 작성
```

**각 파일의 책임**

- `executor.js`: DOM을 모르는 순수 실행 엔진. 상태 전이와 제너레이터만 담당.
- `program.js`: 블록 배열/트리 조작. ID 생성, 추가, 삭제, 이동, 개수 세기.
- `storage.js`: 저장 데이터 스키마, 진행도 갱신, 잠금 해제 판정.
- `render.js`: HTML 문자열/요소 생성과 화면 갱신. 앱 상태를 바꾸지 않는다.
- `app.js`: 단일 상태 객체, 이벤트 위임, 실행 타이머, 모달/레벨 전환.
- `levels.js`: 레벨 데이터만. 검증 테스트가 이 파일을 보호한다.

---

## Task 1: 프로젝트 뼈대와 테스트 환경

**Files:**
- Create: `package.json`
- Create: `.gitignore`
- Create: `index.html`
- Create: `styles.css`
- Create: `tests/smoke.test.js`
- Create(empty): `js/executor.js`, `js/program.js`, `js/storage.js`, `js/render.js`, `js/app.js`, `data/levels.js`, `data/updates.js`

**Interfaces:**
- Consumes: 없음
- Produces: `npm test`로 실행되는 Node 테스트 환경, `index.html` 셸, `styles.css`의 기본 토큰/레이아웃

- [ ] **Step 1: Git 저장소와 폴더 구조 만들기**

```bash
git init
mkdir -p js data tests docs
touch js/executor.js js/program.js js/storage.js js/render.js js/app.js data/levels.js data/updates.js
```

Git이 설치되어 있지 않으면 `git init`과 이후 커밋 단계는 건너뛰고 파일 작업만 진행한다.

- [ ] **Step 2: `package.json` 작성**

```json
{
  "name": "block-coding-maze",
  "version": "0.1.0",
  "private": true,
  "description": "블록을 조립해 미로를 탈출하는 초등 코딩 학습 게임",
  "scripts": {
    "test": "node --test tests/*.test.js",
    "start": "python3 -m http.server 8000"
  },
  "engines": {
    "node": ">=20"
  }
}
```

- [ ] **Step 3: `.gitignore` 작성**

```gitignore
.DS_Store
node_modules/
*.log
```

- [ ] **Step 4: `index.html` 셸 작성**

```html
<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#0f1b2d">
  <title>블록 코딩 미로</title>
  <link rel="stylesheet" href="styles.css">
</head>
<body>
  <a class="skip-link" href="#screen">본문으로 건너뛰기</a>
  <div class="app">
    <header class="app-header">
      <button type="button" class="brand" data-action="home">블록 코딩 미로</button>
      <p id="starTotal" class="star-total" aria-label="별 0개, 전체 36개">⭐ 0/36</p>
    </header>
    <main id="screen" class="screen" tabindex="-1"></main>
  </div>
  <div id="liveRegion" class="sr-only" aria-live="assertive" aria-atomic="true"></div>
  <script src="js/executor.js"></script>
  <script src="js/program.js"></script>
  <script src="js/storage.js"></script>
  <script src="data/levels.js"></script>
  <script src="data/updates.js"></script>
  <script src="js/render.js"></script>
  <script src="js/app.js"></script>
</body>
</html>
```

- [ ] **Step 5: `styles.css` 기본 토큰과 셸 작성**

```css
:root {
  --bg: #0f1b2d;
  --bg-soft: #16263d;
  --panel: #fffaf0;
  --ink: #1f2937;
  --muted: #64748b;
  --line: #e2d9c7;
  --accent: #2563eb;
  --accent-2: #c2410c;
  --accent-3: #7c3aed;
  --success: #16a34a;
  --danger: #dc2626;
  --gold: #fbbf24;
  --cell: 44px;
  --radius: 20px;
  --shadow: 0 16px 36px rgba(2, 6, 23, 0.28);
  --font: "Pretendard", "Apple SD Gothic Neo", "Malgun Gothic", system-ui, sans-serif;
}

* {
  box-sizing: border-box;
}

html {
  min-height: 100%;
}

body {
  min-height: 100vh;
  margin: 0;
  font-family: var(--font);
  color: var(--ink);
  background:
    radial-gradient(circle at 15% 10%, rgba(37, 99, 235, 0.28), transparent 32rem),
    radial-gradient(circle at 85% 0%, rgba(124, 58, 237, 0.22), transparent 28rem),
    var(--bg);
}

button,
select,
input {
  font: inherit;
}

button {
  cursor: pointer;
}

button:disabled {
  cursor: not-allowed;
}

[hidden] {
  display: none !important;
}

:focus-visible {
  outline: 3px solid var(--gold);
  outline-offset: 3px;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
  border: 0;
}

.skip-link {
  position: absolute;
  left: 12px;
  top: -60px;
  z-index: 100;
  padding: 10px 14px;
  border-radius: 0 0 12px 12px;
  background: var(--gold);
  color: #111827;
  font-weight: 800;
  text-decoration: none;
  transition: top 120ms ease;
}

.skip-link:focus {
  top: 0;
}

.app {
  width: min(1240px, 100%);
  margin: 0 auto;
  padding: 24px 20px 48px;
}

.app-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 20px;
}

.brand {
  padding: 0;
  border: 0;
  background: transparent;
  color: #f8fafc;
  font-size: 1.15rem;
  font-weight: 900;
  letter-spacing: -0.03em;
}

.star-total {
  margin: 0;
  padding: 8px 12px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.08);
  color: var(--gold);
  font-size: 0.9rem;
  font-weight: 900;
  white-space: nowrap;
}

.screen:focus {
  outline: none;
}

@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.001ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.001ms !important;
    scroll-behavior: auto !important;
  }
}
```

- [ ] **Step 6: 스모크 테스트 작성**

`tests/smoke.test.js`:

```js
const test = require('node:test');
const assert = require('node:assert/strict');

test('테스트 환경이 동작한다', () => {
  assert.equal(1 + 1, 2);
});
```

- [ ] **Step 7: 테스트 실행**

```bash
npm test
```

Expected: `pass 1` (또는 `1 passing`).

- [ ] **Step 8: 커밋**

```bash
git add -A
git commit -m "chore: scaffold block coding maze"
```

---

## Task 2: 실행 엔진 — 상태와 한 명령

**Files:**
- Modify: `js/executor.js`
- Create: `tests/executor.test.js`

**Interfaces:**
- Consumes: 없음
- Produces:
  - `DIR_DELTA: Record<'N'|'E'|'S'|'W', [number, number]>`
  - `LEFT`, `RIGHT: Record<Direction, Direction>`
  - `cellAt(grid: string[], x: number, y: number): string | null`
  - `isWall(grid: string[], x: number, y: number): boolean`
  - `createState(level): { grid, x, y, dir, status: 'running' }`
  - `step(state, command): state`

- [ ] **Step 1: 실패하는 테스트 작성**

`tests/executor.test.js`:

```js
const test = require('node:test');
const assert = require('node:assert/strict');
const {
  createState,
  step,
  isWall,
  cellAt
} = require('../js/executor.js');

const LEVEL = {
  grid: [
    '#####',
    '#S.G#',
    '#####'
  ],
  start: { x: 1, y: 1, dir: 'E' },
  maxSteps: 10
};

function command(type, id = type) {
  return { id, type };
}

test('createState는 시작 위치와 방향을 복사한다', () => {
  const state = createState(LEVEL);
  assert.deepEqual(
    { x: state.x, y: state.y, dir: state.dir, status: state.status },
    { x: 1, y: 1, dir: 'E', status: 'running' }
  );
  state.x = 99;
  assert.equal(LEVEL.start.x, 1);
});

test('move는 바라보는 방향으로 한 칸 이동한다', () => {
  const start = createState(LEVEL);
  const moved = step(start, command('move'));
  assert.equal(moved.x, 2);
  assert.equal(moved.y, 1);
  assert.equal(moved.status, 'running');
  assert.equal(start.x, 1);
});

test('turnLeft와 turnRight는 방향을 바꾼다', () => {
  const start = createState(LEVEL);
  assert.equal(step(start, command('turnLeft')).dir, 'N');
  assert.equal(step(start, command('turnRight')).dir, 'S');
});

test('벽으로 이동하면 collision 상태가 된다', () => {
  const state = { ...createState(LEVEL), dir: 'N' };
  const result = step(state, command('move'));
  assert.equal(result.status, 'collision');
  assert.equal(result.y, 1);
});

test('미로 밖으로 나가면 outOfBounds 상태가 된다', () => {
  const level = {
    grid: ['S.G'],
    start: { x: 0, y: 0, dir: 'W' }
  };
  const result = step(createState(level), command('move'));
  assert.equal(result.status, 'outOfBounds');
});

test('목표 칸에 도착하면 won 상태가 된다', () => {
  const state = { ...createState(LEVEL), x: 2, y: 1 };
  const result = step(state, command('move'));
  assert.equal(result.status, 'won');
  assert.equal(result.x, 3);
});

test('terminal 상태에서는 추가 명령을 실행하지 않는다', () => {
  const won = { ...createState(LEVEL), status: 'won' };
  assert.equal(step(won, command('move')), won);
});

test('isWall은 벽과 미로 밖을 모두 벽으로 본다', () => {
  assert.equal(isWall(LEVEL.grid, 0, 0), true);
  assert.equal(isWall(LEVEL.grid, 2, 1), false);
  assert.equal(isWall(LEVEL.grid, -1, 1), true);
  assert.equal(isWall(LEVEL.grid, 9, 9), true);
  assert.equal(cellAt(LEVEL.grid, 2, 1), '.');
  assert.equal(cellAt(LEVEL.grid, -1, 1), null);
});
```

스모크 테스트는 역할을 다했으므로 삭제한다.

```bash
rm tests/smoke.test.js
```

- [ ] **Step 2: 테스트가 실패하는지 확인**

```bash
npm test
```

Expected: `createState is not a function` 또는 같은 모듈 export 오류로 FAIL.

- [ ] **Step 3: 실행 엔진의 상태/이동 구현**

`js/executor.js`:

```js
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
```

- [ ] **Step 4: 테스트 통과 확인**

```bash
npm test
```

Expected: executor 테스트 전부 PASS.

- [ ] **Step 5: 커밋**

```bash
git add js/executor.js tests/executor.test.js tests/smoke.test.js
git commit -m "feat: add maze executor state and movement"
```

---

## Task 3: 실행 엔진 — flatten과 run 제너레이터

**Files:**
- Modify: `js/executor.js`
- Modify: `tests/executor.test.js`

**Interfaces:**
- Consumes: Task 2의 `createState`, `step`
- Produces:
  - `flatten(program: BlockNode[], limit = 1000): BlockNode[]`
  - `run(program: BlockNode[], level, options?: { maxSteps?: number }): Generator<RunFrame>`
  - `RunFrame = { state, command: BlockNode | null, index: number, done: false }`
  - 상태에 `'incomplete'` 추가 (프로그램이 끝났지만 목표 미도달)

- [ ] **Step 1: flatten/run 실패 테스트 추가**

`tests/executor.test.js`의 import를 아래처럼 바꾼다.

```js
const {
  createState,
  step,
  isWall,
  cellAt,
  flatten,
  run
} = require('../js/executor.js');
```

파일 끝에 다음 테스트를 추가한다.

```js
test('flatten은 중첩 repeat을 순서대로 펼친다', () => {
  const program = [
    {
      id: 'r1',
      type: 'repeat',
      count: 2,
      children: [
        { id: 'm1', type: 'move' },
        {
          id: 'r2',
          type: 'repeat',
          count: 2,
          children: [{ id: 't1', type: 'turnLeft' }]
        }
      ]
    }
  ];

  assert.deepEqual(
    flatten(program).map((node) => node.type),
    ['move', 'turnLeft', 'turnLeft', 'move', 'turnLeft', 'turnLeft']
  );
});

test('flatten은 총 명령을 1,000개로 제한한다', () => {
  const program = [
    {
      id: 'r1',
      type: 'repeat',
      count: 2000,
      children: [{ id: 'm1', type: 'move' }]
    }
  ];
  assert.equal(flatten(program).length, 1000);
});

test('flatten은 repeat 깊이 5까지 허용하고 6에서 거부한다', () => {
  function nested(depth) {
    let node = { id: 'm', type: 'move' };
    for (let i = 0; i < depth; i += 1) {
      node = { id: `r${i}`, type: 'repeat', count: 1, children: [node] };
    }
    return [node];
  }

  assert.doesNotThrow(() => flatten(nested(5)));
  assert.throws(() => flatten(nested(6)), RangeError);
});

test('run은 초기 상태부터 한 명령씩 yield한다', () => {
  const frames = [
    ...run(
      [
        { id: 'm1', type: 'move' },
        { id: 'm2', type: 'move' }
      ],
      LEVEL
    )
  ];

  assert.equal(frames.length, 3);
  assert.equal(frames[0].command, null);
  assert.equal(frames[1].state.x, 2);
  assert.equal(frames[2].state.status, 'won');
});

test('목표에 도착하면 남은 명령을 실행하지 않는다', () => {
  const frames = [
    ...run(
      [
        { id: 'm1', type: 'move' },
        { id: 'm2', type: 'move' },
        { id: 'm3', type: 'move' }
      ],
      LEVEL
    )
  ];

  assert.equal(frames.length, 3);
  assert.equal(frames.at(-1).state.status, 'won');
});

test('maxSteps를 넘으면 stepLimit 상태로 끝난다', () => {
  const level = { ...LEVEL, maxSteps: 1 };
  const frames = [
    ...run(
      [
        { id: 'm1', type: 'move' },
        { id: 'm2', type: 'move' }
      ],
      level
    )
  ];

  assert.equal(frames.at(-1).state.status, 'stepLimit');
});

test('명령이 끝났는데 목표가 아니면 incomplete 상태가 된다', () => {
  const level = {
    grid: ['####', '#S.#', '####'],
    start: { x: 1, y: 1, dir: 'E' },
    maxSteps: 10
  };
  const frames = [
    ...run([{ id: 'm1', type: 'move' }], level)
  ];

  assert.equal(frames.at(-1).state.status, 'incomplete');
});

test('충돌이 나면 즉시 실행을 멈춘다', () => {
  const state = { ...createState(LEVEL), dir: 'N' };
  const frames = [
    ...run([{ id: 'm1', type: 'move' }], {
      ...LEVEL,
      start: { x: state.x, y: state.y, dir: 'N' }
    })
  ];

  assert.equal(frames.at(-1).state.status, 'collision');
});
```

- [ ] **Step 2: 테스트가 실패하는지 확인**

```bash
npm test
```

Expected: `flatten is not a function`으로 FAIL.

- [ ] **Step 3: flatten과 run 구현**

`js/executor.js`에서 `step` 함수 아래에 다음을 추가한다.

```js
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
            visit(node.children || [], depth + 1);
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
```

파일 끝의 `api` 객체를 아래처럼 교체한다.

```js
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
```

- [ ] **Step 4: 테스트 통과 확인**

```bash
npm test
```

Expected: executor 테스트 전부 PASS.

- [ ] **Step 5: 커밋**

```bash
git add js/executor.js tests/executor.test.js
git commit -m "feat: add flatten and generator runner"
```

## Task 4: 프로그램 모델

**Files:**
- Create: `js/program.js`
- Create: `tests/program.test.js`

**Interfaces:**
- Consumes: 없음
- Produces:
  - `nextId(prefix?: string): string`
  - `createBlock(type, id?): BlockNode`
  - `addBlock(program, type, index?): BlockNode[]`
  - `removeBlock(program, id): BlockNode[]`
  - `moveBlock(program, id, delta): BlockNode[]`
  - `countBlocks(program): number` (repeat 컨테이너도 1개로 센다)
  - `findBlock(program, id): BlockNode | null`

- [ ] **Step 1: 실패하는 테스트 작성**

`tests/program.test.js`:

```js
const test = require('node:test');
const assert = require('node:assert/strict');
const {
  createBlock,
  addBlock,
  removeBlock,
  moveBlock,
  countBlocks,
  findBlock
} = require('../js/program.js');

test('addBlock은 원본을 바꾸지 않고 블록을 추가한다', () => {
  const original = [];
  const next = addBlock(original, 'move');

  assert.equal(original.length, 0);
  assert.equal(next.length, 1);
  assert.equal(next[0].type, 'move');
  assert.match(next[0].id, /^b_/);
});

test('addBlock은 지정한 위치에 블록을 넣는다', () => {
  const program = [
    createBlock('move'),
    createBlock('turnLeft')
  ];
  const next = addBlock(program, 'turnRight', 1);

  assert.deepEqual(
    next.map((node) => node.type),
    ['move', 'turnRight', 'turnLeft']
  );
  assert.deepEqual(
    program.map((node) => node.type),
    ['move', 'turnLeft']
  );
});

test('createBlock은 repeat 노드를 만든다', () => {
  const repeat = createBlock('repeat');
  assert.equal(repeat.type, 'repeat');
  assert.equal(repeat.count, 2);
  assert.deepEqual(repeat.children, []);
  assert.match(repeat.id, /^r_/);
});

test('removeBlock은 중첩된 블록도 삭제한다', () => {
  const repeat = {
    id: 'r1',
    type: 'repeat',
    count: 2,
    children: [
      { id: 'm1', type: 'move' },
      { id: 'm2', type: 'move' }
    ]
  };
  const next = removeBlock([repeat], 'm1');

  assert.equal(next[0].children.length, 1);
  assert.equal(next[0].children[0].id, 'm2');
  assert.equal(repeat.children.length, 2);
  assert.notEqual(next[0], repeat);
});

test('moveBlock은 같은 배열 안에서 순서를 바꾼다', () => {
  const program = [
    createBlock('move'),
    createBlock('turnLeft'),
    createBlock('turnRight')
  ];
  const next = moveBlock(program, program[2].id, -1);

  assert.deepEqual(
    next.map((node) => node.type),
    ['move', 'turnRight', 'turnLeft']
  );
  assert.equal(next[0], program[0]);
});

test('moveBlock은 범위를 벗어나면 복사본만 돌려준다', () => {
  const program = [createBlock('move'), createBlock('turnLeft')];
  const next = moveBlock(program, program[0].id, -1);

  assert.deepEqual(
    next.map((node) => node.id),
    program.map((node) => node.id)
  );
  assert.notEqual(next, program);
});

test('countBlocks는 repeat 컨테이너와 자식 블록을 모두 센다', () => {
  const program = [
    {
      id: 'r1',
      type: 'repeat',
      count: 2,
      children: [
        { id: 'm1', type: 'move' },
        { id: 'm2', type: 'move' }
      ]
    },
    { id: 'm3', type: 'move' }
  ];

  assert.equal(countBlocks(program), 4);
});

test('findBlock은 중첩된 블록을 찾는다', () => {
  const program = [
    {
      id: 'r1',
      type: 'repeat',
      count: 2,
      children: [
        { id: 'm1', type: 'move' },
        { id: 'm2', type: 'move' }
      ]
    }
  ];

  assert.equal(findBlock(program, 'm2').id, 'm2');
  assert.equal(findBlock(program, 'nope'), null);
});
```

- [ ] **Step 2: 테스트가 실패하는지 확인**

```bash
npm test
```

Expected: `createBlock is not a function`으로 FAIL.

- [ ] **Step 3: 프로그램 모델 구현**

`js/program.js`:

```js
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
```

- [ ] **Step 4: 테스트 통과 확인**

```bash
npm test
```

Expected: program 테스트 전부 PASS.

- [ ] **Step 5: 커밋**

```bash
git add js/program.js tests/program.test.js
git commit -m "feat: add program block model"
```

---

## Task 5: 저장과 진행도

**Files:**
- Create: `js/storage.js`
- Create: `tests/storage.test.js`

**Interfaces:**
- Consumes: 없음
- Produces:
  - `STORAGE_KEY = 'block-maze:v1'`
  - `load(): { progress, settings }`
  - `save(data): boolean`
  - `recordResult(data, levelId, { stars, blocks }): data`
  - `isUnlocked(data, levels, index): boolean`
  - `totalStars(data, levels): number`
  - `_resetMemory(): void` (테스트 전용)

- [ ] **Step 1: 실패하는 테스트 작성**

`tests/storage.test.js`:

```js
const test = require('node:test');
const assert = require('node:assert/strict');
const storage = require('../js/storage.js');

function reset() {
  storage._resetMemory();
  delete global.localStorage;
}

function installMockLocalStorage() {
  const store = new Map();
  global.localStorage = {
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      store.set(key, String(value));
    },
    removeItem(key) {
      store.delete(key);
    }
  };
  return store;
}

test('저장된 값이 없으면 기본 데이터를 돌려준다', () => {
  reset();
  const data = storage.load();
  assert.deepEqual(data.progress, {});
  assert.equal(data.settings.speed, 1);
  assert.equal(data.settings.sound, true);
});

test('save와 load가 localStorage를 사용한다', () => {
  reset();
  installMockLocalStorage();
  const data = storage.load();
  data.settings.speed = 2;
  assert.equal(storage.save(data), true);
  assert.equal(storage.load().settings.speed, 2);
});

test('깨진 JSON은 기본 데이터로 복구한다', () => {
  reset();
  global.localStorage = {
    getItem() {
      return '{broken';
    },
    setItem() {}
  };
  assert.deepEqual(storage.load().progress, {});
});

test('localStorage가 막히면 메모리에 저장한다', () => {
  reset();
  global.localStorage = {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      throw new Error('blocked');
    }
  };

  const data = storage.load();
  data.settings.speed = 4;
  assert.equal(storage.save(data), false);
  assert.equal(storage.load().settings.speed, 4);
});

test('recordResult는 최고 별과 최소 블록 수를 유지한다', () => {
  let data = { progress: {}, settings: { speed: 1, sound: true } };
  data = storage.recordResult(data, 'l01', { stars: 2, blocks: 8 });
  data = storage.recordResult(data, 'l01', { stars: 1, blocks: 6 });

  assert.deepEqual(data.progress.l01, {
    cleared: true,
    stars: 2,
    bestBlocks: 6
  });

  data = storage.recordResult(data, 'l01', { stars: 3, blocks: 9 });
  assert.deepEqual(data.progress.l01, {
    cleared: true,
    stars: 3,
    bestBlocks: 6
  });
});

test('isUnlocked는 이전 레벨 클리어 여부로 판정한다', () => {
  const levels = [{ id: 'l01' }, { id: 'l02' }, { id: 'l03' }];
  const empty = { progress: {} };

  assert.equal(storage.isUnlocked(empty, levels, 0), true);
  assert.equal(storage.isUnlocked(empty, levels, 1), false);

  const cleared = { progress: { l01: { cleared: true } } };
  assert.equal(storage.isUnlocked(cleared, levels, 1), true);
  assert.equal(storage.isUnlocked(cleared, levels, 2), false);
});

test('totalStars는 모든 레벨의 최고 별을 합산한다', () => {
  const levels = [{ id: 'l01' }, { id: 'l02' }, { id: 'l03' }];
  const data = {
    progress: {
      l01: { cleared: true, stars: 3 },
      l02: { cleared: true, stars: 2 }
    }
  };
  assert.equal(storage.totalStars(data, levels), 5);
});
```

- [ ] **Step 2: 테스트가 실패하는지 확인**

```bash
npm test
```

Expected: `storage.load is not a function`으로 FAIL.

- [ ] **Step 3: 저장 모듈 구현**

`js/storage.js`:

```js
(function (global) {
  'use strict';

  const STORAGE_KEY = 'block-maze:v1';

  let memory = null;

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
  }

  const api = {
    STORAGE_KEY,
    load,
    save,
    recordResult,
    isUnlocked,
    totalStars,
    _resetMemory
  };

  if (typeof module === 'object' && module.exports) module.exports = api;
  else (global.BlockMaze = global.BlockMaze || {}).storage = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
```

- [ ] **Step 4: 테스트 통과 확인**

```bash
npm test
```

Expected: storage 테스트 전부 PASS.

- [ ] **Step 5: 커밋**

```bash
git add js/storage.js tests/storage.test.js
git commit -m "feat: add progress storage with memory fallback"
```

---

## Task 6: 12개 레벨 데이터와 검증

**Files:**
- Create: `data/levels.js`
- Create: `tests/levels.test.js`

**Interfaces:**
- Consumes: Task 3의 `run`, `createState`
- Produces: `LEVELS: Level[]`
  - `Level = { id, title, concept, grid, start, allowedBlocks, maxBlocks, maxSteps, hint, teaching, referenceSolution, starterProgram }`
  - `referenceSolution`, `starterProgram`은 `'move' | 'turnLeft' | 'turnRight'` 문자열 배열

**레벨 요약**

| ID | 제목 | 개념 | 참조 풀이 | 2★ 기준 | 목표 |
| --- | --- | --- | ---: | ---: | --- |
| l01 | 곧장 가기 | 순차 | 4 | 6 | 직선 이동 |
| l02 | 한 번 꺾기 | 순차 | 7 | 10 | L자 경로 |
| l03 | U턴 | 순차 | 14 | 18 | U자 경로 |
| l04 | S자 미로 | 순차 | 15 | 20 | S자 경로 |
| l05 | 갈림길 | 경로 설계 | 16 | 21 | 막힌 길 피하기 |
| l06 | 돌아가는 길 | 경로 설계 | 16 | 21 | 중간 장애물 우회 |
| l07 | 코드 고치기 1 | 디버깅 | 12 | 16 | 빠진 이동 찾기 |
| l08 | 코드 고치기 2 | 디버깅 | 11 | 16 | 과한 이동 찾기 |
| l09 | 코드 고치기 3 | 디버깅 | 10 | 14 | 빠진 회전 찾기 |
| l10 | 계단 미로 | 종합 | 21 | 27 | 긴 경로 |
| l11 | 숨은 길 | 종합 | 17 | 23 | 연결 경로 확인 |
| l12 | 최종 탈출 | 종합 | 26 | 32 | 9×9 미로 |

- [ ] **Step 1: 실패하는 레벨 검증 테스트 작성**

`tests/levels.test.js`:

```js
const test = require('node:test');
const assert = require('node:assert/strict');
const { LEVELS } = require('../data/levels.js');
const { createState, run } = require('../js/executor.js');

function toProgram(types) {
  return types.map((type, index) => ({
    id: `test_${index}`,
    type
  }));
}

function finish(level, types) {
  let last = createState(level);
  for (const frame of run(toProgram(types), level)) {
    last = frame.state;
  }
  return last;
}

function passableCells(level) {
  const cells = [];
  level.grid.forEach((row, y) => {
    [...row].forEach((char, x) => {
      if (char !== '#') cells.push([x, y]);
    });
  });
  return cells;
}

function reachableFrom(level) {
  const seen = new Set();
  const queue = [[level.start.x, level.start.y]];

  while (queue.length) {
    const [x, y] = queue.shift();
    const key = `${x},${y}`;
    if (seen.has(key)) continue;
    seen.add(key);

    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const ny = y + dy;
      if (ny < 0 || ny >= level.grid.length) continue;
      if (nx < 0 || nx >= level.grid[0].length) continue;
      if (level.grid[ny][nx] === '#') continue;
      if (!seen.has(`${nx},${ny}`)) queue.push([nx, ny]);
    }
  }

  return seen;
}

test('레벨 ID는 l01부터 순서대로다', () => {
  assert.ok(LEVELS.length >= 12);
  assert.deepEqual(
    LEVELS.map((level) => level.id),
    Array.from({ length: LEVELS.length }, (_, index) => `l${String(index + 1).padStart(2, '0')}`)
  );
});

for (const level of LEVELS) {
  test(`${level.id} 기본 구조와 참조 풀이가 올바르다`, () => {
    assert.ok(level.title);
    assert.ok(level.concept);
    assert.ok(level.hint);
    assert.ok(level.teaching);

    assert.equal(new Set(level.grid.map((row) => row.length)).size, 1);
    assert.ok(level.grid.length >= 3);

    const chars = level.grid.join('');
    assert.equal([...chars].filter((char) => char === 'S').length, 1);
    assert.equal([...chars].filter((char) => char === 'G').length, 1);
    assert.equal(level.grid[level.start.y][level.start.x], 'S');
    assert.ok(['N', 'E', 'S', 'W'].includes(level.start.dir));

    assert.deepEqual(level.allowedBlocks, ['move', 'turnLeft', 'turnRight']);
    assert.ok(level.referenceSolution.length <= level.maxBlocks);
    assert.ok(level.referenceSolution.length <= level.maxSteps);
    assert.ok(level.referenceSolution.every((type) => level.allowedBlocks.includes(type)));

    const result = finish(level, level.referenceSolution);
    assert.equal(result.status, 'won', `${level.id} 참조 풀이가 목표에 도착해야 한다`);

    const reachable = reachableFrom(level);
    const passable = passableCells(level);
    assert.equal(
      reachable.size,
      passable.length,
      `${level.id}의 모든 길이 시작점과 연결되어야 한다`
    );

    for (let x = 0; x < level.grid[0].length; x += 1) {
      assert.equal(level.grid[0][x], '#');
      assert.equal(level.grid[level.grid.length - 1][x], '#');
    }
    for (let y = 0; y < level.grid.length; y += 1) {
      assert.equal(level.grid[y][0], '#');
      assert.equal(level.grid[y][level.grid[y].length - 1], '#');
    }
  });
}

test('디버깅 레벨은 l07~l09이고 시작 프로그램은 아직 클리어하지 못한다', () => {
  const debugLevels = LEVELS.filter((level) => level.starterProgram.length > 0);
  assert.deepEqual(debugLevels.map((level) => level.id), ['l07', 'l08', 'l09']);

  for (const level of debugLevels) {
    assert.ok(
      level.starterProgram.every((type) => level.allowedBlocks.includes(type))
    );
    assert.notEqual(
      finish(level, level.starterProgram).status,
      'won',
      `${level.id} 시작 프로그램은 실패해야 한다`
    );
  }
});
```

- [ ] **Step 2: 테스트가 실패하는지 확인**

```bash
npm test
```

Expected: `LEVELS`가 `undefined`이거나 레벨 검증에서 FAIL.

- [ ] **Step 3: 12개 레벨 데이터 작성**

`data/levels.js`:

```js
(function (global) {
  'use strict';

  const LEVELS = [
    {
      id: 'l01',
      title: '곧장 가기',
      concept: '순차',
      grid: [
        '#######',
        '#S...G#',
        '#######'
      ],
      start: { x: 1, y: 1, dir: 'E' },
      allowedBlocks: ['move', 'turnLeft', 'turnRight'],
      maxBlocks: 6,
      maxSteps: 30,
      hint: '오른쪽으로 네 번 이동해 보세요.',
      teaching: '명령은 위에서부터 차례대로 실행돼요.',
      referenceSolution: ['move', 'move', 'move', 'move'],
      starterProgram: []
    },
    {
      id: 'l02',
      title: '한 번 꺾기',
      concept: '순차',
      grid: [
        '#######',
        '#S....#',
        '#.###.#',
        '#...#G#',
        '#######'
      ],
      start: { x: 1, y: 1, dir: 'E' },
      allowedBlocks: ['move', 'turnLeft', 'turnRight'],
      maxBlocks: 10,
      maxSteps: 30,
      hint: '오른쪽 끝에서 아래로 방향을 바꿔 보세요.',
      teaching: '이동과 회전을 순서대로 조합하면 길을 만들 수 있어요.',
      referenceSolution: ['move', 'move', 'move', 'move', 'turnRight', 'move', 'move'],
      starterProgram: []
    },
    {
      id: 'l03',
      title: 'U턴',
      concept: '순차',
      grid: [
        '#######',
        '#S....#',
        '#####.#',
        '#####.#',
        '#####.#',
        '#G....#',
        '#######'
      ],
      start: { x: 1, y: 1, dir: 'E' },
      allowedBlocks: ['move', 'turnLeft', 'turnRight'],
      maxBlocks: 18,
      maxSteps: 40,
      hint: '오른쪽 벽을 따라 내려간 뒤 아래쪽 길로 가세요.',
      teaching: '같은 명령도 캐릭터가 바라보는 방향에 따라 결과가 달라져요.',
      referenceSolution: [
        'move', 'move', 'move', 'move',
        'turnRight',
        'move', 'move', 'move', 'move',
        'turnRight',
        'move', 'move', 'move', 'move'
      ],
      starterProgram: []
    },
    {
      id: 'l04',
      title: 'S자 미로',
      concept: '순차',
      grid: [
        '#######',
        '#S....#',
        '#####.#',
        '#.....#',
        '#.#####',
        '#G....#',
        '#######'
      ],
      start: { x: 1, y: 1, dir: 'E' },
      allowedBlocks: ['move', 'turnLeft', 'turnRight'],
      maxBlocks: 20,
      maxSteps: 40,
      hint: '오른쪽, 아래, 왼쪽, 아래 순서로 움직여 보세요.',
      teaching: '긴 프로그램도 위에서부터 하나씩 실행돼요.',
      referenceSolution: [
        'move', 'move', 'move', 'move',
        'turnRight',
        'move', 'move',
        'turnRight',
        'move', 'move', 'move', 'move',
        'turnLeft',
        'move', 'move'
      ],
      starterProgram: []
    },
    {
      id: 'l05',
      title: '갈림길',
      concept: '경로 설계',
      grid: [
        '#######',
        '#S..#.#',
        '###.#.#',
        '#...#.#',
        '#.###.#',
        '#....G#',
        '#######'
      ],
      start: { x: 1, y: 1, dir: 'E' },
      allowedBlocks: ['move', 'turnLeft', 'turnRight'],
      maxBlocks: 21,
      maxSteps: 40,
      hint: '오른쪽으로 두 칸 간 뒤 아래로 내려가 보세요.',
      teaching: '막힌 길을 만나면 돌아가는 경로를 찾아야 해요.',
      referenceSolution: [
        'move', 'move',
        'turnRight',
        'move', 'move',
        'turnRight',
        'move', 'move',
        'turnLeft',
        'move', 'move',
        'turnLeft',
        'move', 'move', 'move', 'move'
      ],
      starterProgram: []
    },
    {
      id: 'l06',
      title: '돌아가는 길',
      concept: '경로 설계',
      grid: [
        '#######',
        '#S....#',
        '#####.#',
        '#.#...#',
        '#.#.###',
        '#....G#',
        '#######'
      ],
      start: { x: 1, y: 1, dir: 'E' },
      allowedBlocks: ['move', 'turnLeft', 'turnRight'],
      maxBlocks: 21,
      maxSteps: 40,
      hint: '오른쪽, 아래, 왼쪽, 아래, 오른쪽 순서를 찾아보세요.',
      teaching: '같은 모양의 길이 이어지면 규칙을 찾아볼 수 있어요.',
      referenceSolution: [
        'move', 'move', 'move', 'move',
        'turnRight',
        'move', 'move',
        'turnRight',
        'move', 'move',
        'turnLeft',
        'move', 'move',
        'turnLeft',
        'move', 'move'
      ],
      starterProgram: []
    },
    {
      id: 'l07',
      title: '코드 고치기 1',
      concept: '디버깅',
      grid: [
        '#######',
        '#S#...#',
        '#.###.#',
        '#...#.#',
        '###.#.#',
        '#....G#',
        '#######'
      ],
      start: { x: 1, y: 1, dir: 'E' },
      allowedBlocks: ['move', 'turnLeft', 'turnRight'],
      maxBlocks: 16,
      maxSteps: 30,
      hint: '마지막에 한 칸 더 움직여야 해요.',
      teaching: '실행이 끝났는데 목표에 없으면 명령이 부족한지 확인해요.',
      referenceSolution: [
        'turnRight',
        'move', 'move',
        'turnLeft',
        'move', 'move',
        'turnRight',
        'move', 'move',
        'turnLeft',
        'move', 'move'
      ],
      starterProgram: [
        'turnRight',
        'move', 'move',
        'turnLeft',
        'move', 'move',
        'turnRight',
        'move', 'move',
        'turnLeft',
        'move'
      ]
    },
    {
      id: 'l08',
      title: '코드 고치기 2',
      concept: '디버깅',
      grid: [
        '#######',
        '#S..#.#',
        '###.#.#',
        '#.#...#',
        '#.###.#',
        '#....G#',
        '#######'
      ],
      start: { x: 1, y: 1, dir: 'E' },
      allowedBlocks: ['move', 'turnLeft', 'turnRight'],
      maxBlocks: 16,
      maxSteps: 30,
      hint: '세 번째 이동 블록이 벽으로 가고 있어요.',
      teaching: '벽에 부딪히면 문제가 된 블록을 찾아 고쳐요.',
      referenceSolution: [
        'move', 'move',
        'turnRight',
        'move', 'move',
        'turnLeft',
        'move', 'move',
        'turnRight',
        'move', 'move'
      ],
      starterProgram: [
        'move', 'move', 'move',
        'turnRight',
        'move', 'move',
        'turnLeft',
        'move', 'move',
        'turnRight',
        'move', 'move'
      ]
    },
    {
      id: 'l09',
      title: '코드 고치기 3',
      concept: '디버깅',
      grid: [
        '#######',
        '#S#...#',
        '#.#.#.#',
        '#.#.#.#',
        '#.###.#',
        '#....G#',
        '#######'
      ],
      start: { x: 1, y: 1, dir: 'E' },
      allowedBlocks: ['move', 'turnLeft', 'turnRight'],
      maxBlocks: 14,
      maxSteps: 30,
      hint: '아래로 내려간 뒤 오른쪽으로 가려면 왼쪽으로 돌아야 해요.',
      teaching: '빠진 회전 블록을 찾아 알맞은 위치에 넣어요.',
      referenceSolution: [
        'turnRight',
        'move', 'move', 'move', 'move',
        'turnLeft',
        'move', 'move', 'move', 'move'
      ],
      starterProgram: [
        'turnRight',
        'move', 'move', 'move', 'move',
        'move', 'move', 'move', 'move'
      ]
    },
    {
      id: 'l10',
      title: '계단 미로',
      concept: '종합',
      grid: [
        '#######',
        '#S#...#',
        '#.#.#.#',
        '#.#.#.#',
        '#.#.#.#',
        '#...#G#',
        '#######'
      ],
      start: { x: 1, y: 1, dir: 'E' },
      allowedBlocks: ['move', 'turnLeft', 'turnRight'],
      maxBlocks: 27,
      maxSteps: 50,
      hint: '아래-오른쪽-위-오른쪽-아래 순서로 움직여요.',
      teaching: '여러 번 방향을 바꾸며 긴 경로를 완성해요.',
      referenceSolution: [
        'turnRight',
        'move', 'move', 'move', 'move',
        'turnLeft',
        'move', 'move',
        'turnLeft',
        'move', 'move', 'move', 'move',
        'turnRight',
        'move', 'move',
        'turnRight',
        'move', 'move', 'move', 'move'
      ],
      starterProgram: []
    },
    {
      id: 'l11',
      title: '숨은 길',
      concept: '종합',
      grid: [
        '#######',
        '#S#...#',
        '#.###.#',
        '#.#...#',
        '#.#.#.#',
        '#...#G#',
        '#######'
      ],
      start: { x: 1, y: 1, dir: 'E' },
      allowedBlocks: ['move', 'turnLeft', 'turnRight'],
      maxBlocks: 23,
      maxSteps: 40,
      hint: '오른쪽 아래에서 위로 올라가는 길을 찾아보세요.',
      teaching: '짧아 보이는 길보다 실제로 이어지는 길을 확인해요.',
      referenceSolution: [
        'turnRight',
        'move', 'move', 'move', 'move',
        'turnLeft',
        'move', 'move',
        'turnLeft',
        'move', 'move',
        'turnRight',
        'move', 'move',
        'turnRight',
        'move', 'move'
      ],
      starterProgram: []
    },
    {
      id: 'l12',
      title: '최종 탈출',
      concept: '종합',
      grid: [
        '#########',
        '#S....#.#',
        '#####.#.#',
        '#.....#.#',
        '#.#####.#',
        '#.....#.#',
        '#####.#.#',
        '#......G#',
        '#########'
      ],
      start: { x: 1, y: 1, dir: 'E' },
      allowedBlocks: ['move', 'turnLeft', 'turnRight'],
      maxBlocks: 32,
      maxSteps: 60,
      hint: '바깥쪽을 따라 시계 방향으로 돌아보세요.',
      teaching: '지금까지 배운 순서와 방향을 모두 사용해 탈출해요.',
      referenceSolution: [
        'move', 'move', 'move', 'move',
        'turnRight',
        'move', 'move',
        'turnRight',
        'move', 'move', 'move', 'move',
        'turnLeft',
        'move', 'move',
        'turnLeft',
        'move', 'move', 'move', 'move',
        'turnRight',
        'move', 'move',
        'turnLeft',
        'move', 'move'
      ],
      starterProgram: []
    }
  ];

  if (typeof module === 'object' && module.exports) module.exports = { LEVELS };
  else (global.BlockMaze = global.BlockMaze || {}).levels = { LEVELS };
})(typeof globalThis !== 'undefined' ? globalThis : this);
```

- [ ] **Step 4: 레벨 검증 테스트 통과 확인**

```bash
npm test
```

Expected: 12개 레벨 검증과 디버깅 레벨 테스트 전부 PASS.

- [ ] **Step 5: 레벨 데이터 수동 검토**

브라우저 없이도 다음을 확인한다.

- `l01`~`l12`가 모두 `referenceSolution`으로 목표에 도착한다.
- `l07`은 마지막 `move`가 하나 부족하고, `l08`은 세 번째 `move`가 벽으로 가며, `l09`는 `turnLeft`가 빠져 있다.
- 모든 레벨의 바깥 테두리가 `#`이고, 시작점과 목표가 길 위에 있다.

- [ ] **Step 6: 커밋**

```bash
git add data/levels.js tests/levels.test.js
git commit -m "feat: add twelve validated maze levels"
```

## Task 7: 렌더링 계층

**Files:**
- Create: `js/render.js`
- Create: `tests/render.test.js`

**Interfaces:**
- Consumes: 레벨 객체, 상태 객체
- Produces:
  - `directionName(dir): string`
  - `wallDistance(grid, x, y, dir): number`
  - `describeState(level, state): string`
  - `describeMaze(level): string`
  - `starsText(stars): string`
  - `renderMaze(level, state): HTMLElement`
  - `updateMaze(mazeEl, state): void`
  - `updateSummary(el, level, state): void`
  - `renderLevelSelect(root, { levels, data }): void`
  - `renderGame(root, { level, index, program, state, data, selectedId }): void`
  - `renderProgram(listEl, program, options): void`
  - `updateLevelStars(el, stars): void`
  - `showFeedback(message, type): void`
  - `clearFeedback(): void`
  - `announce(message): void`
  - `showWinDialog(options): void`
  - `closeWinDialog(): void`
  - `showUpdatesDialog(updates): void`
  - `closeUpdatesDialog(): void`
  - `focusLevelSelect(): void`
  - `focusLevelHeading(): void`

- [ ] **Step 1: 순수 렌더링 헬퍼 실패 테스트 작성**

`tests/render.test.js`:

```js
const test = require('node:test');
const assert = require('node:assert/strict');
const {
  directionName,
  wallDistance,
  describeState,
  describeMaze,
  starsText
} = require('../js/render.js');

const LEVEL = {
  grid: [
    '#######',
    '#S....#',
    '#.###.#',
    '#...#G#',
    '#######'
  ],
  start: { x: 1, y: 1, dir: 'E' }
};

test('directionName은 한국어 방향 이름을 돌려준다', () => {
  assert.equal(directionName('N'), '북쪽');
  assert.equal(directionName('E'), '동쪽');
  assert.equal(directionName('S'), '남쪽');
  assert.equal(directionName('W'), '서쪽');
});

test('wallDistance는 앞쪽 벽까지의 칸 수를 센다', () => {
  assert.equal(wallDistance(LEVEL.grid, 1, 1, 'E'), 4);
  assert.equal(wallDistance(LEVEL.grid, 1, 1, 'S'), 2);
  assert.equal(wallDistance(LEVEL.grid, 1, 1, 'W'), 0);
});

test('describeState는 위치와 방향, 벽까지의 거리를 설명한다', () => {
  const state = {
    grid: LEVEL.grid,
    x: 1,
    y: 1,
    dir: 'E'
  };
  assert.equal(
    describeState(LEVEL, state),
    '캐릭터는 2행 2열, 동쪽을 보고 있어요. 앞쪽 벽까지 4칸.'
  );
});

test('describeMaze는 미로 크기와 시작/목표 위치를 설명한다', () => {
  assert.equal(
    describeMaze(LEVEL),
    '5행 7열 미로. 시작은 2행 2열, 목표는 4행 6열.'
  );
});

test('starsText는 3칸 기준으로 별을 표시한다', () => {
  assert.equal(starsText(0), '☆☆☆');
  assert.equal(starsText(2), '★★☆');
  assert.equal(starsText(3), '★★★');
  assert.equal(starsText(9), '★★★');
});
```

- [ ] **Step 2: 테스트가 실패하는지 확인**

```bash
npm test
```

Expected: `directionName is not a function`으로 FAIL.

- [ ] **Step 3: 렌더링 모듈 구현**

`js/render.js`:

```js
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
    repeat: { label: '반복', icon: '⟳', className: 'block-repeat' }
  };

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

  function renderLevelSelect(root, { levels, data }) {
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
        <div class="level-grid">${cards}</div>
        <div class="level-select-foot">
          <button type="button" class="btn ghost updates-btn" data-action="show-updates">업데이트 내역</button>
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

  function renderGame(root, { level, index, program, state, data, selectedId }) {
    const record = data.progress[level.id];
    const stars = record?.stars || 0;
    const speed = Number(data.settings.speed) || 1;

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
            <p class="level-kicker">레벨 ${String(index + 1).padStart(2, '0')} · ${escapeHtml(level.concept)}</p>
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
                <span class="target">3별 목표 ${level.referenceSolution.length}개</span>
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

  function renderProgram(listEl, program, options = {}) {
    if (!listEl) return;

    const {
      selectedId = null,
      activeId = null,
      failedId = null,
      editable = true
    } = options;

    listEl.innerHTML = '';

    const empty = document.getElementById('programEmpty');
    const count = document.getElementById('blockCount');
    if (count) count.textContent = String(program.length);
    if (empty) empty.hidden = program.length > 0;
    listEl.hidden = program.length === 0;

    program.forEach((node, index) => {
      const meta = blockMeta(node.type);
      const li = document.createElement('li');
      li.className = 'program-item';
      li.dataset.id = node.id;
      li.dataset.action = 'select-block';
      li.tabIndex = 0;

      const selectedText = node.id === selectedId ? ', 선택됨' : '';
      li.setAttribute(
        'aria-label',
        `${index + 1}번째 블록, ${meta.label}${selectedText}`
      );

      if (node.id === selectedId) li.classList.add('is-selected');
      if (node.id === activeId) li.classList.add('is-active');
      if (node.id === failedId) li.classList.add('is-failed');
      if (!editable) li.classList.add('is-readonly');

      li.innerHTML = `
        <span class="block-index" aria-hidden="true">${index + 1}</span>
        <span class="program-block ${meta.className}">
          <span aria-hidden="true">${meta.icon}</span> ${meta.label}
        </span>
        <span class="item-actions">
          <button type="button" class="icon-btn" data-action="move-up" data-id="${node.id}" aria-label="${meta.label} 블록 위로 이동" ${editable && index > 0 ? '' : 'disabled'}>↑</button>
          <button type="button" class="icon-btn" data-action="move-down" data-id="${node.id}" aria-label="${meta.label} 블록 아래로 이동" ${editable && index < program.length - 1 ? '' : 'disabled'}>↓</button>
          <button type="button" class="icon-btn danger" data-action="delete-block" data-id="${node.id}" aria-label="${meta.label} 블록 삭제" ${editable ? '' : 'disabled'}>×</button>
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

  const api = {
    directionName,
    wallDistance,
    describeState,
    describeMaze,
    starsText,
    renderMaze,
    updateMaze,
    updateSummary,
    renderLevelSelect,
    focusLevelSelect,
    focusLevelHeading,
    renderGame,
    renderProgram,
    updateLevelStars,
    showFeedback,
    clearFeedback,
    announce,
    showWinDialog,
    closeWinDialog,
    showUpdatesDialog,
    closeUpdatesDialog
  };

  if (typeof module === 'object' && module.exports) module.exports = api;
  else (global.BlockMaze = global.BlockMaze || {}).render = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
```

- [ ] **Step 4: 테스트 통과 확인**

```bash
npm test
```

Expected: render 헬퍼 테스트 전부 PASS.

- [ ] **Step 5: 커밋**

```bash
git add js/render.js tests/render.test.js
git commit -m "feat: add render layer for maze and screens"
```

---

## Task 8: 앱 컨트롤러

**Files:**
- Create: `js/app.js`
- Modify: `data/updates.js`
- Create: `tests/updates.test.js`

**Interfaces:**
- Consumes: `window.BlockMaze.levels.LEVELS`, `updates.UPDATES`, `executor`, `program`, `storage`, `render`
- Produces: 전역 앱 부트스트랩. `index.html` 마지막에서 `app.js`가 로드되면 바로 실행된다.

**동작 요약**

- 레벨 선택 → 게임 화면 전환
- 블록 추가(선택한 블록 뒤), 삭제, 위/아래 이동, 키보드 조작
- 실행/일시정지/한 단계/처음으로, 속도 변경
- 성공 시 별점 계산·저장·모달, 실패 시 피드백·실패 블록 표시
- 이전 레벨 클리어 시 다음 레벨 잠금 해제

- [ ] **Step 1: `app.js` 전체 작성**

```js
(function (global) {
  'use strict';

  const { LEVELS } = global.BlockMaze.levels;
  const { UPDATES } = global.BlockMaze.updates || { UPDATES: [] };
  const executor = global.BlockMaze.executor;
  const programLib = global.BlockMaze.program;
  const storage = global.BlockMaze.storage;
  const render = global.BlockMaze.render;

  const screenEl = document.getElementById('screen');
  const starTotalEl = document.getElementById('starTotal');
  const ALLOWED_SPEEDS = [0.5, 1, 2, 4];

  const app = {
    levelIndex: 0,
    level: null,
    program: [],
    selectedId: null,
    state: null,
    data: storage.load(),
    mode: 'idle',
    run: null,
    timer: null,
    winTimer: null,
    activeId: null,
    failedId: null,
    speed: 1
  };

  function init() {
    const storedSpeed = Number(app.data.settings.speed);
    app.speed = ALLOWED_SPEEDS.includes(storedSpeed) ? storedSpeed : 1;

    document.addEventListener('click', onClick);
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('change', onChange);

    updateStarTotal();
    showLevelSelect();
    render.announce('블록 코딩 미로에 오신 것을 환영합니다.');
  }

  function showLevelSelect() {
    clearRunTimer();
    clearWinTimer();
    render.closeWinDialog();
    render.closeUpdatesDialog();

    app.level = null;
    app.program = [];
    app.selectedId = null;
    app.state = null;
    app.mode = 'idle';
    app.run = null;
    app.activeId = null;
    app.failedId = null;

    updateStarTotal();
    render.renderLevelSelect(screenEl, { levels: LEVELS, data: app.data });
    render.focusLevelSelect();
  }

  function enterLevel(index) {
    if (!Number.isInteger(index) || index < 0 || index >= LEVELS.length) return;
    if (!storage.isUnlocked(app.data, LEVELS, index)) {
      render.announce('이전 레벨을 먼저 클리어해야 해요.');
      return;
    }

    clearRunTimer();
    clearWinTimer();
    render.closeWinDialog();
    render.closeUpdatesDialog();

    app.levelIndex = index;
    app.level = LEVELS[index];
    app.program = app.level.starterProgram.map((type) => programLib.createBlock(type));
    app.selectedId = null;
    app.state = executor.createState(app.level);
    app.mode = 'idle';
    app.run = null;
    app.activeId = null;
    app.failedId = null;

    render.renderGame(screenEl, {
      level: app.level,
      index,
      program: app.program,
      state: app.state,
      data: app.data,
      selectedId: app.selectedId
    });

    applySpeed();
    syncControls();
    render.focusLevelHeading();
  }

  function onClick(event) {
    const target = event.target.closest('[data-action]');
    if (!target) return;

    const action = target.dataset.action;
    switch (action) {
      case 'home':
        event.preventDefault();
        showLevelSelect();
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
    if (event.target.id !== 'speedSelect') return;

    app.speed = Number(event.target.value) || 1;
    app.data = {
      ...app.data,
      settings: { ...app.data.settings, speed: app.speed }
    };
    storage.save(app.data);
    applySpeed();
    render.announce(`속도 ${app.speed}배`);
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

    let index = app.program.length;
    if (app.selectedId) {
      const selectedIndex = app.program.findIndex(
        (node) => node.id === app.selectedId
      );
      if (selectedIndex !== -1) index = selectedIndex + 1;
    }

    app.program = programLib.addBlock(app.program, type, index);
    const added = app.program[index];
    app.selectedId = added.id;

    render.renderProgram(document.getElementById('programList'), app.program, {
      selectedId: app.selectedId,
      activeId: null,
      failedId: null,
      editable: true
    });
    focusBlock(added.id);
    render.announce(`${blockLabel(type)} 블록을 추가했어요.`);
  }

  function selectBlock(id) {
    if (!app.program.some((node) => node.id === id)) return;

    app.selectedId = id;
    render.renderProgram(document.getElementById('programList'), app.program, {
      selectedId: app.selectedId,
      activeId: app.activeId,
      failedId: app.failedId,
      editable: app.mode !== 'running' && app.mode !== 'paused'
    });
    focusBlock(id);
  }

  function moveBlock(id, delta) {
    if (!app.level || !prepareEdit()) return;

    const before = app.program.map((node) => node.id).join(',');
    app.program = programLib.moveBlock(app.program, id, delta);
    const after = app.program.map((node) => node.id).join(',');
    if (before === after) return;

    app.selectedId = id;
    render.renderProgram(document.getElementById('programList'), app.program, {
      selectedId: app.selectedId,
      activeId: null,
      failedId: null,
      editable: true
    });
    focusBlock(id);
    render.announce('블록 순서를 바꿨어요.');
  }

  function deleteBlock(id) {
    if (!app.level || !prepareEdit()) return;

    const index = app.program.findIndex((node) => node.id === id);
    if (index === -1) return;

    const nextProgram = programLib.removeBlock(app.program, id);
    app.program = nextProgram;
    const neighbor = nextProgram[Math.min(index, nextProgram.length - 1)];
    app.selectedId = neighbor ? neighbor.id : null;

    render.renderProgram(document.getElementById('programList'), app.program, {
      selectedId: app.selectedId,
      activeId: null,
      failedId: null,
      editable: true
    });
    if (neighbor) focusBlock(neighbor.id);
    render.announce('블록을 삭제했어요.');
  }

  function focusBlock(id) {
    const el = document.querySelector(`.program-item[data-id="${id}"]`);
    if (el) el.focus();
  }

  function startOrResume() {
    if (!app.level || app.mode === 'running') return;

    if (app.mode === 'paused') {
      app.mode = 'running';
      syncControls();
      scheduleTick(0);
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
    render.renderProgram(document.getElementById('programList'), app.program, {
      selectedId: app.selectedId,
      activeId: null,
      failedId: null,
      editable: false
    });
    syncControls();
    scheduleTick(0);
  }

  function scheduleTick(delay) {
    clearRunTimer();
    app.timer = global.setTimeout(tick, delay);
  }

  function tick() {
    if (app.mode !== 'running' || !app.run) return;

    const frame = app.run.next();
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

    if (app.mode === 'finished') {
      resetRun({ silent: true });
    }
    if (app.program.length === 0) {
      render.announce('먼저 블록을 추가하세요.');
      return;
    }

    if (!app.run) {
      app.run = executor.run(app.program, app.level);
      app.run.next();
      app.mode = 'paused';
      app.failedId = null;
      render.clearFeedback();
    }

    const frame = app.run.next();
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

    const maze = document.getElementById('maze');
    if (maze) render.updateMaze(maze, app.state);
    render.updateSummary(document.getElementById('mazeSummary'), app.level, app.state);
    render.renderProgram(document.getElementById('programList'), app.program, {
      selectedId: app.selectedId,
      activeId: app.activeId,
      failedId: app.failedId,
      editable: false
    });
  }

  function finishRun(state) {
    clearRunTimer();
    app.state = state;
    app.mode = 'finished';

    if (state.status === 'won') {
      app.activeId = null;
      app.failedId = null;

      const blocks = programLib.countBlocks(app.program);
      const stars = calcStars(blocks, app.level);
      app.data = storage.recordResult(app.data, app.level.id, { stars, blocks });
      storage.save(app.data);
      updateStarTotal();
      render.updateLevelStars(document.querySelector('.level-stars'), stars);

      render.renderProgram(document.getElementById('programList'), app.program, {
        selectedId: app.selectedId,
        activeId: null,
        failedId: null,
        editable: true
      });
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
    render.renderProgram(document.getElementById('programList'), app.program, {
      selectedId: app.selectedId,
      activeId: app.activeId,
      failedId: app.failedId,
      editable: true
    });
    syncControls();
    render.announce(message);
  }

  function calcStars(blocks, level) {
    if (blocks <= level.referenceSolution.length) return 3;
    if (blocks <= level.maxBlocks) return 2;
    return 1;
  }

  function showWinDialog(stars, blocks) {
    if (!app.level) return;
    const record = app.data.progress[app.level.id];
    render.showWinDialog({
      stars,
      blocks,
      bestBlocks: record.bestBlocks,
      optimal: app.level.referenceSolution.length,
      hasNext: app.levelIndex < LEVELS.length - 1,
      isFinal: app.levelIndex === LEVELS.length - 1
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
    render.renderProgram(document.getElementById('programList'), app.program, {
      selectedId: app.selectedId,
      activeId: null,
      failedId: null,
      editable: true
    });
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
    if (app.levelIndex < LEVELS.length - 1) {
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
      repeat: '반복'
    }[type] || type;
  }

  init();
})(typeof globalThis !== 'undefined' ? globalThis : this);
```

- [ ] **Step 2: 문법 확인**

```bash
node --check js/app.js
node --check js/render.js
```

Expected: 출력 없이 종료(문법 오류 없음).

- [ ] **Step 3: 브라우저에서 기본 동작 확인**

```bash
python3 -m http.server 8000
```

브라우저에서 `http://localhost:8000`을 연다. CSS는 Task 9에서 입히므로 지금은 투박하게 보여도 된다. 다음을 확인한다.

- 레벨 선택에서 `l01`만 열려 있고 나머지는 잠겨 있다.
- `l01`에 들어가면 미로와 캐릭터가 보인다.
- 팔레트에서 `앞으로`를 4번 눌러 블록 4개를 만들 수 있다.
- 블록을 클릭해 선택하고 `Alt+↑/↓`로 순서를 바꿀 수 있다.
- `Delete`로 블록을 지울 수 있다.
- `실행`을 누르면 캐릭터가 네 번 이동하고 성공 피드백이 나온다.
- 성공 모달에서 별 3개와 `다음 레벨` 버튼이 보인다.
- `다음 레벨`을 누르면 `l02`로 이동한다.
- 새로고침 후 `l01`의 별과 `l02` 잠금 해제가 유지된다.

- [ ] **Step 4: 콘솔 오류 확인**

브라우저 개발자 도구 Console에 오류가 없어야 한다. 특히 다음을 확인한다.

- `BlockMaze.levels`, `BlockMaze.updates`, `BlockMaze.executor`, `BlockMaze.program`, `BlockMaze.storage`, `BlockMaze.render`가 모두 정의되어 있다.
- `dialog.showModal` 오류가 없다.
- `localStorage` 접근 오류가 나도 앱이 계속 동작한다.

- [ ] **Step 5: 업데이트 내역 데이터와 테스트 작성**

`data/updates.js`:

```js
(function (global) {
  'use strict';

  // docs/UPDATELOG.md와 같은 내용을 날짜별로 유지한다.
  const UPDATES = [
    {
      date: '2026-12-07',
      items: [
        '블록 코딩 미로를 처음 공개했습니다.',
        '12개 레벨과 앞으로·왼쪽으로·오른쪽으로 블록을 추가했습니다.',
        '실행·일시정지·한 단계·처음으로와 속도 조절을 넣었습니다.',
        '별점, 잠금 해제, 최고 기록 저장을 추가했습니다.',
        '키보드 조작과 모션 감소 설정을 지원합니다.'
      ]
    }
  ];

  if (typeof module === 'object' && module.exports) module.exports = { UPDATES };
  else (global.BlockMaze = global.BlockMaze || {}).updates = { UPDATES };
})(typeof globalThis !== 'undefined' ? globalThis : this);
```

`tests/updates.test.js`:

```js
const test = require('node:test');
const assert = require('node:assert/strict');
const { UPDATES } = require('../data/updates.js');

test('업데이트 내역은 최신 날짜부터 정렬되어 있다', () => {
  assert.ok(UPDATES.length >= 1);
  const dates = UPDATES.map((entry) => entry.date);
  assert.deepEqual(dates, [...dates].sort().reverse());
});

test('각 업데이트는 날짜와 항목을 가진다', () => {
  for (const entry of UPDATES) {
    assert.match(entry.date, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(Array.isArray(entry.items));
    assert.ok(entry.items.length > 0);
    assert.ok(
      entry.items.every(
        (item) => typeof item === 'string' && item.trim().length > 0
      )
    );
  }
});
```

레벨 선택 화면 아래의 `업데이트 내역` 버튼을 눌러 날짜별 항목이 보이는지, `닫기`와 Esc로 닫히는지 확인한다.

- [ ] **Step 6: 커밋**

```bash
git add js/app.js data/updates.js tests/updates.test.js
git commit -m "feat: wire app state, editor, runner, and progress"
```

## Task 9: 전체 스타일과 반응형·모션 설정

**Files:**
- Modify: `styles.css`

**Interfaces:**
- Consumes: Task 7의 DOM 클래스 이름, Task 8의 화면 구조
- Produces: 레벨 선택·게임·미로·프로그램·모달의 최종 스타일, 모바일 레이아웃, `prefers-reduced-motion` 대응

- [ ] **Step 1: Task 1의 기본 스타일 아래에 컴포넌트 스타일 추가**

`styles.css` 파일 끝에 다음을 추가한다. Task 1에서 만든 `:root`, `body`, `.app`, `.app-header`, `.sr-only`, `.skip-link`는 그대로 둔다.

```css
/* 레벨 선택 */
.level-select {
  color: #f8fafc;
}

.level-select-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 24px;
  margin-bottom: 22px;
}

.eyebrow {
  margin: 0 0 6px;
  color: #93c5fd;
  font-size: 0.75rem;
  font-weight: 900;
  letter-spacing: 0.12em;
}

.level-select h2 {
  margin: 0;
  font-size: clamp(2rem, 4vw, 3.2rem);
  letter-spacing: -0.04em;
}

.level-select-sub {
  margin: 8px 0 0;
  color: #cbd5e1;
  font-size: 0.92rem;
}

.progress-pill {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 10px 16px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.08);
  color: #e2e8f0;
  font-size: 0.88rem;
  font-weight: 800;
  white-space: nowrap;
}

.progress-stars {
  color: var(--gold);
  font-size: 0.82rem;
  font-weight: 900;
}

.level-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 14px;
}

.level-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  min-height: 132px;
  padding: 16px;
  border: 2px solid rgba(255, 255, 255, 0.08);
  border-radius: 18px;
  background: var(--panel);
  color: var(--ink);
  text-align: left;
  box-shadow: 0 14px 30px rgba(2, 6, 23, 0.22);
  transition: transform 160ms ease, border-color 160ms ease, box-shadow 160ms ease;
}

.level-card:hover:not(:disabled) {
  transform: translateY(-3px);
  border-color: #60a5fa;
  box-shadow: 0 18px 36px rgba(2, 6, 23, 0.3);
}

.level-card.is-cleared {
  border-color: rgba(22, 163, 74, 0.35);
}

.level-card.is-locked {
  opacity: 0.62;
  filter: grayscale(0.55);
}

.level-card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
}

.level-no {
  color: #64748b;
  font-size: 0.8rem;
  font-weight: 900;
  letter-spacing: 0.08em;
}

.level-badge {
  padding: 3px 8px;
  border-radius: 999px;
  background: #dcfce7;
  color: #166534;
  font-size: 0.68rem;
  font-weight: 800;
}

.level-lock {
  font-size: 1rem;
}

.level-card-title {
  font-size: 1.08rem;
  font-weight: 900;
  letter-spacing: -0.02em;
}

.level-card-concept {
  color: #64748b;
  font-size: 0.78rem;
  font-weight: 700;
}

.level-card-stars {
  margin-top: auto;
  color: #f59e0b;
  font-size: 1.15rem;
  letter-spacing: 0.08em;
}

.level-card.btn-pulse::after {
  border-radius: 20px;
}

.level-select-foot {
  display: flex;
  justify-content: center;
  margin-top: 20px;
}

.updates-btn {
  border-color: rgba(255, 255, 255, 0.25);
  color: #e2e8f0;
}

/* 업데이트 내역 모달 */
.win-dialog.updates-dialog {
  max-width: 520px;
}

.updates-list {
  max-height: 50vh;
  margin: 0 0 16px;
  padding-right: 4px;
  overflow-y: auto;
  text-align: left;
}

.update-entry {
  padding: 12px 0;
  border-top: 1px solid var(--line);
}

.update-entry:first-child {
  padding-top: 0;
  border-top: 0;
}

.update-entry h3 {
  margin: 0 0 8px;
  color: #b45309;
  font-size: 0.9rem;
  letter-spacing: 0.04em;
}

.update-entry ul {
  margin: 0;
  padding-left: 20px;
  color: #475569;
  font-size: 0.85rem;
  line-height: 1.6;
}

.update-entry li + li {
  margin-top: 4px;
}

.update-empty {
  color: #64748b;
  font-size: 0.85rem;
  text-align: center;
}

/* 게임 화면 */
.game-screen {
  color: #e2e8f0;
}

.game-topbar {
  display: grid;
  grid-template-columns: auto 1fr auto;
  align-items: center;
  gap: 16px;
  margin-bottom: 14px;
}

.back-btn {
  justify-self: start;
  border-color: rgba(255, 255, 255, 0.2);
  color: #e2e8f0;
}

.level-heading {
  text-align: center;
}

.level-kicker {
  margin: 0 0 2px;
  color: #93c5fd;
  font-size: 0.78rem;
  font-weight: 800;
  letter-spacing: 0.06em;
}

.level-heading h2 {
  margin: 0;
  font-size: clamp(1.6rem, 3vw, 2.4rem);
  letter-spacing: -0.03em;
}

.level-stars {
  justify-self: end;
  margin: 0;
  color: var(--gold);
  font-size: 1.5rem;
  letter-spacing: 0.08em;
}

.teaching {
  display: flex;
  align-items: baseline;
  gap: 10px;
  margin: 0 0 16px;
  padding: 10px 14px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.07);
  color: #dbeafe;
  font-size: 0.9rem;
}

.teaching-label {
  flex: none;
  color: var(--gold);
  font-size: 0.75rem;
  font-weight: 900;
  letter-spacing: 0.08em;
}

.game-layout {
  display: grid;
  grid-template-columns: 190px minmax(280px, 1fr) minmax(320px, 1.05fr);
  align-items: start;
  gap: 16px;
}

.panel {
  padding: 16px;
  border-radius: var(--radius);
  background: var(--panel);
  color: var(--ink);
  box-shadow: var(--shadow);
}

.panel h3 {
  margin: 0;
  font-size: 1rem;
  letter-spacing: -0.02em;
}

.panel-help {
  margin: 4px 0 12px;
  color: var(--muted);
  font-size: 0.78rem;
  line-height: 1.4;
}

/* 팔레트 */
.palette {
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.block-btn {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 11px 12px;
  border: 0;
  border-radius: 12px;
  color: #fff;
  font-weight: 800;
  text-align: left;
  box-shadow: 0 4px 0 rgba(15, 23, 42, 0.18);
  transition: transform 120ms ease, filter 120ms ease;
}

.block-btn:hover:not(:disabled) {
  filter: brightness(1.05);
  transform: translateY(-1px);
}

.block-btn:active:not(:disabled) {
  box-shadow: 0 2px 0 rgba(15, 23, 42, 0.18);
  transform: translateY(1px);
}

.block-btn:disabled {
  opacity: 0.45;
}

.block-icon {
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.2);
  font-size: 1rem;
}

.block-move {
  background: var(--accent);
}

.block-turn-left {
  background: var(--accent-2);
}

.block-turn-right {
  background: var(--accent-3);
}

.block-repeat {
  background: #0f766e;
}

.hint {
  margin: 16px 0 0;
  padding-top: 12px;
  border-top: 1px solid var(--line);
  color: #475569;
  font-size: 0.82rem;
  line-height: 1.5;
}

.hint strong {
  color: #0f172a;
}

/* 프로그램 */
.panel-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 10px;
}

.block-count {
  margin: 0;
  color: var(--muted);
  font-size: 0.82rem;
  white-space: nowrap;
}

.block-count strong {
  color: #0f172a;
  font-size: 1rem;
}

.block-count .target {
  color: #b45309;
  font-weight: 700;
}

.program-empty {
  display: grid;
  place-items: center;
  min-height: 160px;
  margin: 0;
  padding: 20px;
  border: 2px dashed var(--line);
  border-radius: 14px;
  color: #64748b;
  font-size: 0.9rem;
  line-height: 1.5;
  text-align: center;
}

.program-list {
  display: flex;
  flex-direction: column;
  gap: 7px;
  max-height: 340px;
  margin: 0;
  padding: 4px;
  overflow-y: auto;
  border-radius: 14px;
  list-style: none;
}

.program-item {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 5px;
  border: 2px solid transparent;
  border-radius: 12px;
  background: #f4ecdc;
  outline: none;
}

.program-item.is-selected {
  border-color: var(--accent);
}

.program-item.is-active {
  border-color: #f59e0b;
  box-shadow: 0 0 0 3px rgba(245, 158, 11, 0.25);
}

.program-item.is-failed {
  border-color: var(--danger);
  background: #fee2e2;
  animation: block-shake 320ms ease;
}

.program-item.is-readonly .item-actions {
  opacity: 0.55;
}

.block-index {
  flex: none;
  width: 22px;
  color: #64748b;
  font-size: 0.78rem;
  font-weight: 800;
  text-align: center;
}

.program-block {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 8px;
  min-width: 0;
  padding: 8px 10px;
  border-radius: 9px;
  color: #fff;
  font-size: 0.9rem;
  font-weight: 800;
}

.item-actions {
  display: flex;
  flex: none;
  gap: 2px;
}

.icon-btn {
  width: 32px;
  height: 32px;
  border: 0;
  border-radius: 8px;
  background: #e2e8f0;
  color: #0f172a;
  font-weight: 900;
  line-height: 1;
}

.icon-btn:hover:not(:disabled) {
  background: #cbd5e1;
}

.icon-btn.danger {
  color: #b91c1c;
}

.icon-btn:disabled {
  opacity: 0.3;
}

.program-help {
  margin: 8px 2px 12px;
  color: #64748b;
  font-size: 0.72rem;
  line-height: 1.5;
}

kbd {
  padding: 1px 4px;
  border: 1px solid #cbd5e1;
  border-bottom-width: 2px;
  border-radius: 5px;
  background: #f8fafc;
  font-size: 0.7rem;
}

/* 실행 제어 */
.controls {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
}

.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 9px 12px;
  border: 0;
  border-radius: 11px;
  background: #e2e8f0;
  color: #0f172a;
  font-size: 0.86rem;
  font-weight: 800;
}

.btn.primary {
  background: var(--accent);
  color: #fff;
}

.btn.ghost {
  border: 1px solid #cbd5e1;
  background: transparent;
}

.btn:hover:not(:disabled) {
  filter: brightness(1.05);
}

.btn:disabled {
  opacity: 0.4;
}

.speed-control {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 10px;
  color: var(--muted);
  font-size: 0.8rem;
  font-weight: 700;
}

.speed-control select {
  padding: 4px 6px;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  background: #fff;
  color: #0f172a;
}

/* 미로 */
.maze-wrap {
  display: flex;
  justify-content: center;
  padding: 8px 0;
}

.maze {
  --cell: 44px;
  --move-ms: 180ms;
  position: relative;
  display: grid;
  grid-template-columns: repeat(var(--cols), var(--cell));
  grid-template-rows: repeat(var(--rows), var(--cell));
  overflow: hidden;
  border-radius: 14px;
  background: #e2e8f0;
  box-shadow: inset 0 0 0 3px #0f172a, 0 18px 30px rgba(2, 6, 23, 0.25);
}

.cell {
  width: var(--cell);
  height: var(--cell);
}

.cell.wall {
  background: #1e293b;
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.03);
}

.cell.path {
  background: #fbf5e8;
  box-shadow: inset 0 0 0 1px rgba(120, 90, 40, 0.08);
}

.cell.start {
  display: grid;
  place-items: center;
  background: #fef3c7;
}

.cell.start::after {
  content: "";
  width: 34%;
  height: 34%;
  border: 2px dashed #b45309;
  border-radius: 50%;
}

.cell.goal {
  display: grid;
  place-items: center;
  background: #dcfce7;
}

.goal-mark {
  color: #15803d;
  font-size: calc(var(--cell) * 0.55);
  line-height: 1;
  animation: goal-pulse 2.4s ease-in-out infinite;
}

.character {
  position: absolute;
  top: 0;
  left: 0;
  z-index: 2;
  display: grid;
  place-items: center;
  width: var(--cell);
  height: var(--cell);
  pointer-events: none;
  transform: translate(
    calc(var(--x) * var(--cell)),
    calc(var(--y) * var(--cell))
  ) rotate(var(--rot));
  transition: transform var(--move-ms) ease;
}

.character::before {
  content: "";
  width: 72%;
  height: 72%;
  border: 3px solid #92400e;
  border-radius: 50%;
  background: var(--gold);
  box-shadow: inset 0 -4px 0 rgba(146, 64, 14, 0.18);
}

.character::after {
  content: "";
  position: absolute;
  top: 10%;
  left: 50%;
  width: 0;
  height: 0;
  border-right: 5px solid transparent;
  border-bottom: 9px solid #92400e;
  border-left: 5px solid transparent;
  transform: translateX(-50%);
}

.maze.is-shaking {
  animation: maze-shake 320ms ease;
}

.feedback {
  margin-top: 12px;
  padding: 10px 12px;
  border-radius: 12px;
  font-size: 0.84rem;
  font-weight: 700;
  line-height: 1.45;
}

.feedback.is-error {
  border: 1px solid #fecaca;
  background: #fee2e2;
  color: #991b1b;
}

.feedback.is-success {
  border: 1px solid #bbf7d0;
  background: #dcfce7;
  color: #166534;
}

.feedback.is-info {
  border: 1px solid #bae6fd;
  background: #e0f2fe;
  color: #075985;
}

.maze-caption {
  margin: 10px 0 0;
  color: #64748b;
  font-size: 0.75rem;
  text-align: center;
}

/* 성공 모달 */
.win-dialog {
  width: calc(100% - 32px);
  max-width: 440px;
  padding: 0;
  border: 0;
  background: transparent;
}

.win-dialog::backdrop {
  background: rgba(8, 15, 30, 0.72);
  backdrop-filter: blur(4px);
}

.win-card {
  position: relative;
  max-height: calc(100vh - 32px);
  padding: 26px 24px;
  overflow-y: auto;
  border-radius: 24px;
  background: var(--panel);
  color: var(--ink);
  text-align: center;
  box-shadow: 0 30px 80px rgba(2, 6, 23, 0.55);
}

.win-kicker {
  margin: 0 0 4px;
  color: #b45309;
  font-size: 0.75rem;
  font-weight: 900;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.win-card h2 {
  margin: 0;
  font-size: 1.9rem;
  letter-spacing: -0.03em;
}

.win-stars {
  margin: 10px 0 14px;
  color: #f59e0b;
  font-size: 2.4rem;
  letter-spacing: 0.08em;
}

.win-stats {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  margin: 0 0 14px;
}

.win-stats div {
  padding: 8px 6px;
  border-radius: 12px;
  background: #f4ecdc;
}

.win-stats dt {
  color: #57534e;
  font-size: 0.68rem;
  font-weight: 700;
}

.win-stats dd {
  margin: 2px 0 0;
  color: #0f172a;
  font-size: 0.95rem;
  font-weight: 900;
}

.win-message {
  margin: 0 0 16px;
  color: #57534e;
  font-size: 0.85rem;
  line-height: 1.5;
}

.win-actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.win-actions .btn {
  width: 100%;
}

.btn-pulse {
  position: relative;
}

.btn-pulse::after {
  content: "";
  position: absolute;
  inset: -4px;
  border: 2px solid var(--gold);
  border-radius: 14px;
  animation: pulse-ring 1.8s ease-out infinite;
  pointer-events: none;
}

/* 애니메이션 */
@keyframes pulse-ring {
  0% {
    opacity: 0.9;
    transform: scale(0.98);
  }
  70% {
    opacity: 0;
    transform: scale(1.08);
  }
  100% {
    opacity: 0;
    transform: scale(1.08);
  }
}

@keyframes goal-pulse {
  0%,
  100% {
    transform: scale(1);
  }
  50% {
    transform: scale(1.12);
  }
}

@keyframes maze-shake {
  0%,
  100% {
    transform: translateX(0);
  }
  25% {
    transform: translateX(-5px);
  }
  50% {
    transform: translateX(5px);
  }
  75% {
    transform: translateX(-3px);
  }
}

@keyframes block-shake {
  0%,
  100% {
    transform: translateX(0);
  }
  25% {
    transform: translateX(-3px);
  }
  75% {
    transform: translateX(3px);
  }
}

/* 태블릿: 미로를 위에, 프로그램/팔레트를 아래에 */
@media (max-width: 1120px) {
  .level-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .game-layout {
    grid-template-columns: 1fr 1fr;
    grid-template-areas:
      "maze maze"
      "program palette";
  }

  .maze-panel {
    grid-area: maze;
  }

  .program-panel {
    grid-area: program;
  }

  .palette-panel {
    grid-area: palette;
  }
}

/* 모바일: 미로 → 프로그램/버튼 → 팔레트 */
@media (max-width: 720px) {
  .app {
    padding: 16px 12px 40px;
  }

  .level-select-head {
    flex-direction: column;
    align-items: flex-start;
    gap: 12px;
  }

  .level-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .game-topbar {
    grid-template-columns: 1fr auto;
  }

  .back-btn {
    grid-column: 1 / -1;
    justify-self: start;
  }

  .level-heading {
    text-align: left;
  }

  .game-layout {
    grid-template-columns: 1fr;
    grid-template-areas:
      "maze"
      "program"
      "palette";
  }

  .program-panel {
    display: flex;
    flex-direction: column;
  }

  .program-panel .panel-head {
    order: 0;
  }

  .program-panel .controls {
    order: 1;
    margin-bottom: 8px;
  }

  .program-panel .program-empty,
  .program-panel .program-list {
    order: 2;
  }

  .program-panel .program-help {
    order: 3;
  }

  .program-panel .speed-control {
    order: 4;
  }

  .program-list {
    max-height: 260px;
  }

  .maze {
    --cell: min(9vw, 40px);
  }

  .win-stats {
    grid-template-columns: 1fr;
  }
}

/* 모션 감소: 캐릭터 이동과 펄스 제거 */
@media (prefers-reduced-motion: reduce) {
  .character {
    transition: none;
  }

  .btn-pulse::after,
  .goal-mark {
    animation: none;
  }

  .btn-pulse::after {
    display: none;
  }
}
```

- [ ] **Step 2: 데스크톱 레이아웃 확인**

`python3 -m http.server 8000`으로 열고 너비 1280px에서 확인한다.

- 팔레트(왼쪽) → 프로그램(가운데) → 미로(오른쪽) 3열이다.
- 미로가 패널 안에 들어가고 캐릭터가 셀 크기에 맞게 움직인다.
- 블록 색과 아이콘, 텍스트가 함께 보인다.
- 성공 모달이 화면 가운데 뜨고 `다음 레벨` 버튼에 금빛 펄스가 보인다.

- [ ] **Step 3: 모바일 레이아웃 확인**

브라우저 반응형 모드에서 375px, 414px, 768px을 확인한다.

- 375px: 미로 → 프로그램/실행 버튼 → 팔레트 순서다.
- 9×9 미로(레벨 12)가 가로 스크롤 없이 들어간다.
- 실행 버튼과 블록 조작 버튼이 손가락으로 누를 수 있는 크기다.
- 레벨 카드가 2열로 보인다.

- [ ] **Step 4: 모션 감소 확인**

macOS 시스템 설정에서 “동작 줄이기”를 켜거나 브라우저 개발자 도구의 Rendering 패널에서 `prefers-reduced-motion: reduce`를 에뮬레이트한다.

- 캐릭터가 순간이동하듯 이동하고 긴 전환 애니메이션이 없다.
- 목표 별과 다음 레벨 버튼의 펄스가 멈춘다.
- 앱 기능은 그대로 동작한다.

- [ ] **Step 5: 커밋**

```bash
git add styles.css
git commit -m "feat: style game screens and responsive layout"
```

---

## Task 10: QA, 문서, 업데이트 내역

**Files:**
- Create: `README.md`
- Create: `docs/QA_CHECKLIST.md`
- Modify: `docs/UPDATELOG.md`

**Interfaces:**
- Consumes: Task 1~9의 전체 앱
- Produces: 실행 방법·구조·레벨 추가 방법 문서, QA 체크리스트, 업데이트 내역

- [ ] **Step 1: 전체 자동 테스트 실행**

```bash
npm test
```

Expected: 모든 테스트 PASS. 다음을 포함한다.

- executor: 이동, 회전, 충돌, 범위 초과, 목표 도달, 스텝 한도, flatten 중첩/제한/깊이
- program: 추가, 삭제, 이동, repeat 집계
- storage: 저장/불러오기, 깨진 JSON, 메모리 폴백, 최고 기록, 잠금 해제
- levels: 12개 레벨 구조, 참조 풀이, 모든 길 연결, 디버깅 시작 프로그램 실패
- render: 방향 이름, 벽 거리, 상태 설명, 미로 설명, 별 문자열
- updates: 날짜 정렬, 날짜 형식, 비어 있지 않은 항목

- [ ] **Step 2: JS 문법 검사**

```bash
node --check js/executor.js
node --check js/program.js
node --check js/storage.js
node --check js/render.js
node --check js/app.js
node --check data/levels.js
```

Expected: 모두 출력 없이 종료.

- [ ] **Step 3: `docs/QA_CHECKLIST.md` 작성**

```markdown
# 블록 코딩 미로 QA 체크리스트

- 확인 날짜: 2026-12-07
- 확인 브라우저: [ ] Chrome [ ] Safari [ ] Firefox
- 확인 화면: [ ] 375px [ ] 768px [ ] 1280px

## 자동 테스트

- [ ] `npm test` 전부 통과
- [ ] `node --check`로 모든 JS 파일 문법 오류 없음

## 레벨 진행

- [ ] `l01`만 열려 있고 `l02`~`l12`는 잠겨 있다.
- [ ] 다음에 풀 레벨 카드에 금빛 펄스가 보인다.
- [ ] `l01`을 4블록으로 클리어하면 별 3개가 나온다.
- [ ] `l01` 클리어 후 `l02`가 열린다.
- [ ] `l07`~`l09`는 시작 프로그램이 미리 들어 있고, 실행하면 실패한다.
- [ ] `l07`은 마지막 이동 1개를 추가하면 클리어된다.
- [ ] `l08`은 세 번째 이동 1개를 삭제하면 클리어된다.
- [ ] `l09`는 첫 4번 이동 뒤에 `왼쪽으로`를 넣으면 클리어된다.
- [ ] `l12`까지 순서대로 클리어할 수 있다.
- [ ] 마지막 레벨 클리어 후 `레벨 선택으로` 버튼이 나온다.

## 실행 제어

- [ ] `실행`을 누르면 300ms 간격으로 한 블록씩 실행된다.
- [ ] `일시정지` 후 `계속`으로 이어서 실행된다.
- [ ] `한 단계`는 명령을 한 번만 실행한다.
- [ ] `처음으로`는 캐릭터와 강조를 초기화하고 프로그램은 유지한다.
- [ ] 속도 0.5×, 1×, 2×, 4×가 모두 동작한다.
- [ ] 실행 중에는 팔레트와 블록 편집 버튼이 비활성화된다.
- [ ] 벽 충돌 시 캐릭터/미로가 흔들리고 실패 블록이 빨갛게 표시된다.
- [ ] 명령이 끝나고 목표가 아니면 “블록을 더 추가” 안내가 나온다.
- [ ] 미로 밖으로 나가는 경우는 `outOfBounds` 안내가 나온다.

## 별점과 저장

- [ ] 참조 풀이와 같은 블록 수면 별 3개다.
- [ ] `maxBlocks` 이하이면 별 2개다.
- [ ] `maxBlocks`를 넘기면 별 1개다.
- [ ] 최고 별점과 최소 블록 수가 유지된다.
- [ ] 새로고침 후 별점, 최소 블록, 잠금 해제가 유지된다.
- [ ] localStorage를 막아도 앱이 동작하고 메모리 폴백을 쓴다.

## 접근성

- [ ] Tab으로 레벨 카드, 팔레트, 블록, 실행 버튼, 속도 선택에 접근할 수 있다.
- [ ] 블록에서 `Alt+↑/↓`로 순서를 바꾸고 `Delete`로 삭제할 수 있다.
- [ ] 블록 추가/삭제/이동 후 포커스가 새 블록 또는 이웃 블록으로 돌아간다.
- [ ] `aria-live`로 성공/실패 메시지가 읽힌다.
- [ ] 미로 상태가 텍스트로도 제공된다(캐릭터 행/열, 방향, 벽까지 거리).
- [ ] 색을 구분하지 않아도 블록 아이콘과 텍스트로 구분된다.
- [ ] 성공 모달에서 포커스가 `다음 레벨`로 가고, Esc로 닫을 수 있다.
- [ ] `prefers-reduced-motion`에서 애니메이션과 금빛 펄스가 꺼진다.

## 업데이트 내역

- [ ] 레벨 선택 화면 아래에 `업데이트 내역` 버튼이 있다.
- [ ] 버튼을 누르면 날짜별 변경 내용이 최신순으로 보인다.
- [ ] `닫기` 버튼과 Esc로 모달이 닫힌다.

## 화면/브라우저

- [ ] 레벨 선택 → 게임 전환이 눈에 띄는 지연 없이 즉시 이루어진다.
- [ ] 375px에서 가로 스크롤이 없다.
- [ ] 768px에서 미로가 위, 프로그램/팔레트가 아래에 온다.
- [ ] 1280px에서 3열 레이아웃이다.
- [ ] `http://localhost:8000`에서 콘솔 오류가 없다.
- [ ] `index.html`을 직접 열어도(`file://`) 화면이 뜬다.
- [ ] 새로고침/뒤로 가기 후 앱이 깨지지 않는다.
```

- [ ] **Step 4: `README.md` 작성**

````markdown
# 블록 코딩 미로

블록을 조립해 캐릭터를 움직이고 미로를 탈출하는 초등 코딩 학습 게임입니다. 순차 실행, 경로 설계, 디버깅을 게임으로 익힙니다.

## 실행

가장 간단한 방법은 `index.html`을 브라우저에서 여는 것입니다. 로컬 서버를 쓰려면:

```bash
npm start
```

그다음 `http://localhost:8000`을 엽니다.

서버, API, 외부 라이브러리, 빌드 과정이 없습니다.

## 테스트

```bash
npm test
```

Node.js 20 이상이 필요합니다. 브라우저 앱 자체는 Node 없이 동작합니다.

## 게임 방법

1. 레벨을 고릅니다.
2. 왼쪽 팔레트에서 블록을 눌러 프로그램을 만듭니다.
3. 블록을 선택한 뒤 팔레트를 누르면 그 블록 뒤에 추가됩니다.
4. `실행`으로 한 블록씩 실행합니다.
5. 목표 ★에 도착하면 클리어입니다.

## 블록

| 블록 | 설명 |
| --- | --- |
| 앞으로 | 바라보는 방향으로 한 칸 이동 |
| 왼쪽으로 | 제자리에서 왼쪽으로 회전 |
| 오른쪽으로 | 제자리에서 오른쪽으로 회전 |

## 별점

- 클리어: ★
- `maxBlocks` 이하: ★★
- `referenceSolution.length` 이하: ★★★

`maxBlocks`는 하드 제한이 아니라 2별 기준입니다. 프로그램은 최대 100블록까지 넣을 수 있습니다.

## 레벨 추가

`data/levels.js`의 `LEVELS` 배열에 레벨을 추가합니다.

```js
{
  id: 'l13',
  title: '새 미로',
  concept: '종합',
  grid: [
    '#######',
    '#S...G#',
    '#######'
  ],
  start: { x: 1, y: 1, dir: 'E' },
  allowedBlocks: ['move', 'turnLeft', 'turnRight'],
  maxBlocks: 8,
  maxSteps: 30,
  hint: '오른쪽으로 이동해 보세요.',
  teaching: '명령은 위에서부터 실행돼요.',
  referenceSolution: ['move', 'move', 'move', 'move'],
  starterProgram: []
}
```

`#` 벽, `.` 길, `S` 시작, `G` 목표입니다. 레벨을 추가한 뒤 `npm test`를 실행하면 구조·참조 풀이·연결성을 자동으로 검증합니다.

## 구조

- `js/executor.js`: 상태 전이, `flatten`, `run` 제너레이터
- `js/program.js`: 블록 추가/삭제/이동
- `js/storage.js`: localStorage + 메모리 폴백, 진행도
- `js/render.js`: 레벨 선택/게임/미로/모달 렌더링
- `js/app.js`: 앱 상태, 이벤트, 실행 타이머
- `data/levels.js`: 12개 레벨
- `tests/`: `node:test` 단위 테스트

## 저장

키는 `block-maze:v1`입니다. `localStorage`가 막히면 메모리 폴백을 사용합니다.

## 업데이트 내역

레벨 선택 화면 아래의 `업데이트 내역` 버튼에서 지금까지의 변경 내용을 날짜별로 볼 수 있습니다. `data/updates.js`와 `docs/UPDATELOG.md`를 함께 갱신합니다.

## Phase 2 예정

- `repeat n { }` 반복 블록과 중첩 UI
- `if (앞이 벽) { } else { }` 조건 블록
- 보너스 별(경로 위 ★ 수집)
- 드래그 앤 드롭
- 내 미로 만들기와 JSON 공유
- 소리 효과

## 접근성

- 모든 조작은 키보드로 가능합니다.
- 블록은 색 + 아이콘 + 텍스트로 구분합니다.
- 결과는 `aria-live`로 알립니다.
- `prefers-reduced-motion`을 존중합니다.
````

- [ ] **Step 5: `docs/UPDATELOG.md` 갱신**

기존 `## 2026-12-07` 섹션에 다음 항목을 추가한다. 날짜가 바뀌었다면 실제 완료 날짜의 섹션을 만들고 그 아래에 넣는다.

```markdown
- Phase 1 MVP를 구현했습니다: 12개 레벨, `앞으로`·`왼쪽으로`·`오른쪽으로` 블록, 실행/일시정지/한 단계/처음으로, 속도 조절.
- 별점·잠금 해제·최고 기록 저장과 성공 모달을 추가했습니다.
- 레벨 선택 화면에 업데이트 내역 버튼과 날짜별 모달을 추가했습니다.
- 실행 엔진·프로그램 모델·저장·레벨·렌더링·업데이트 내역 테스트와 QA 체크리스트를 추가했습니다.
```

- [ ] **Step 6: 전체 수동 플레이스루**

`python3 -m http.server 8000`으로 서버를 열고 다음을 확인한다.

1. `l01`~`l06`을 참조 풀이대로 클리어한다.
2. `l07`~`l09`는 시작 프로그램을 실행해 실패를 확인한 뒤, 안내에 따라 블록을 고쳐 클리어한다.
3. `l10`~`l12`를 클리어한다.
4. 각 레벨에서 별 3개가 나오는지 확인한다.
5. 새로고침 후 전체 별 합계가 `⭐ 36/36`인지 확인한다.
6. 레벨 선택으로 돌아가 모든 카드가 `완료` 상태인지 확인한다.

에이전트 환경에서 브라우저 확인이 필요하면 전역 규칙에 따라 ego-browser(ego lite)를 사용한다.

- [ ] **Step 7: 콘솔·네트워크 확인**

브라우저 개발자 도구에서 확인한다.

- Console 오류 0개
- Network 실패 0개 (`index.html`, `styles.css`, 7개 JS 파일만 로드)
- `fetch` 요청 0개

- [ ] **Step 8: 최종 테스트와 커밋**

```bash
npm test
git add README.md docs/QA_CHECKLIST.md docs/UPDATELOG.md
git commit -m "docs: add readme, qa checklist, and update log"
```

---

## Phase 2 로드맵 (별도 계획)

Phase 2는 이 계획에 포함하지 않는다. MVP가 안정된 뒤 별도 구현 계획으로 진행한다.

1. **repeat UI**
   - `allowedBlocks`에 `repeat` 추가, 팔레트에 `반복` 블록.
   - 프로그램 목록을 재귀 렌더링하고, repeat 안에 블록을 넣는 삽입 규칙 정의.
   - `flatten`은 이미 준비되어 있으므로 실행 엔진 변경은 작다.
   - 레벨 4~6을 repeat 중심으로 재구성하거나 13~24레벨 추가.

2. **if/else UI**
   - `ifWall` 노드와 `else` 자식 추가.
   - 실행 엔진에 조건 평가 추가: 앞 칸이 벽/미로 밖이면 then, 아니면 else.
   - 레벨 10~12를 조건 중심으로 재구성하거나 25~36레벨 추가.

3. **보너스 별**
   - `grid`에 `★` 셀 추가, 상태에 `collected` 배열.
   - 성공 조건에 보너스 별 수집 포함.
   - 별점과 별도로 보너스 별 표시.

4. **드래그 앤 드롭**
   - HTML5 Drag and Drop API 또는 포인터 이벤트.
   - 키보드/클릭 조작은 그대로 유지해 접근성 회귀 방지.

5. **미로 에디터·공유**
   - 레벨 JSON 내보내기/가져오기.
   - 편집 모드에서 `#`, `.`, `S`, `G` 칠하기.
   - 가져온 레벨은 `localStorage`에 저장하고 검증 테스트와 같은 BFS 검사를 실행.

6. **사운드**
   - Web Audio로 짧은 이동/회전/성공 효과음.
   - `sound` 설정과 음소거 버튼 추가.

---

## Definition of Done

- [ ] `npm test`가 모두 통과한다.
- [ ] 12개 레벨을 순서대로 클리어할 수 있고, 이전 레벨 클리어 시 다음 레벨이 열린다.
- [ ] 3종 블록으로 프로그램을 만들고, 실행/일시정지/한 단계/처음으로/속도 조절이 동작한다.
- [ ] 충돌·범위 초과·스텝 한도·미완료 상태에 맞는 피드백이 나오고 실패 블록이 표시된다.
- [ ] 별점(1~3)과 최소 블록 기록이 저장되고 새로고침 후 유지된다.
- [ ] `localStorage`가 막혀도 메모리 폴백으로 앱이 동작한다.
- [ ] 키보드만으로 레벨 선택, 블록 추가/이동/삭제, 실행, 모달 조작이 가능하다.
- [ ] `prefers-reduced-motion`에서 애니메이션이 꺼진다.
- [ ] 375px·768px·1280px에서 가로 스크롤 없이 사용할 수 있다.
- [ ] `index.html`을 직접 열어도 동작한다.
- [ ] 레벨 선택 화면에서 `업데이트 내역` 모달을 열고 날짜별 변경 내용을 볼 수 있다.
- [ ] README, QA 체크리스트, UPDATELOG가 최신 상태다.

---

## 리스크와 메모

- **레벨 난이도:** `l10`~`l12`는 21~26블록으로 길다. 초등 학습자 테스트에서 너무 길면 `l12`를 두 개로 나누거나 `maxBlocks`를 조정한다. 레벨 데이터는 격리되어 있고 검증 테스트가 있으므로 수정 비용이 낮다.
- **`file://` 저장:** 브라우저에 따라 `file://`에서 `localStorage`가 제한될 수 있다. 이때는 메모리 폴백으로 동작하며 새로고침하면 진행도가 사라진다. 교실 배포는 정적 서버(GitHub Pages 등)를 권장한다.
- **`<dialog>` 지원:** 최신 브라우저는 지원한다. 아주 오래된 브라우저가 필요하면 모달을 `div` + 포커스 트랩으로 대체해야 한다.
- **Phase 2 repeat 통합:** `renderProgram`과 `program.js`는 repeat을 계산할 수 있지만, Phase 1 UI는 1차원 목록만 보여 준다. Phase 2에서 재귀 렌더링과 삽입 규칙을 추가할 때 `countBlocks`와 `flatten`을 그대로 재사용한다.
- **별점 기준:** `maxBlocks`를 2★ 기준으로 해석했다. 기획 의도가 “하드 캡”이면 `calcStars`와 `addBlock`의 100블록 제한을 조정한다.
- **테스트 범위:** DOM 동작은 단위 테스트 대신 QA 체크리스트와 브라우저 플레이스루로 확인한다. jsdom 같은 외부 의존성을 추가하지 않는다.

---

## 실행 인수인계

이 계획을 실행할 때는 다음 순서를 지킨다.

1. Task 1~3으로 실행 엔진을 먼저 고정한다.
2. Task 4~6으로 데이터/상태 모델을 고정한다.
3. Task 7~8로 화면과 앱을 연결한다.
4. Task 9로 스타일을 입힌다.
5. Task 10에서 전체 플레이스루와 문서를 마무리한다.

각 Task의 커밋 메시지는 예시이며, 저장소 규칙이 있으면 그 규칙을 우선한다. 구현을 마치면 `docs/UPDATELOG.md`에 사용자용 쉬운 말로 변경 내용을 기록한다.



