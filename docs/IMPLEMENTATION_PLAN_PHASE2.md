# 블록 코딩 미로 Phase 2 구현 계획 (repeat + if/else)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 반복(`repeat`)과 조건(`if`/`else`) 블록을 UI·실행 엔진·레벨에 추가해 학습 커리큘럼의 2·4단계를 완성한다.

**Architecture:** 프로그램 모델은 `repeat { count, children }`과 `if { children, elseChildren }` 트리로 확장한다. 실행 엔진은 트리를 실행 중 상태에 따라 지연 확장(lazy expansion)하며, `if`는 "앞이 벽"일 때 then, 아니면 else를 실행한다. UI는 중첩 행 목록과 명시적 삽입 슬롯(slot)으로 조작한다. 레벨은 13~18을 추가하고 `referenceProgram`·`optimalBlocks` 필드로 검증한다.

**Tech Stack:** Phase 1과 동일. HTML5, CSS3, Vanilla JS(UMD-lite), `node:test`. 외부 라이브러리·서버·빌드 없음.

**Spec:** `block-coding-maze.md` (4.3 프로그램 모델, 3.2 확장 기능, 2장 커리큘럼)

---

## Global Constraints

Phase 1의 제약을 그대로 따른다.

- 서버·API·외부 라이브러리·빌드 도구 없음. 정적 파일만.
- 클래식 스크립트 + UMD-lite (`window.BlockMaze`), `file://` 동작.
- 레벨은 `data/levels.js`에 내장.
- 저장 키 `block-maze:v1`, localStorage + 메모리 폴백.
- 한국어 UI, 키보드 조작, `aria-live`, 색만으로 정보 전달 금지.
- `npm test` 통과. Node 20+.
- repeat 깊이 최대 5, 실행 명령 최대 1,000개, 레벨별 `maxSteps`.
- 문서는 `docs/`, 변경 시 `docs/UPDATELOG.md`와 `data/updates.js` 갱신.

## Design Decisions

1. **노드 스키마**
   - `{ id, type: 'repeat', count: number, children: BlockNode[] }`
   - `{ id, type: 'if', children: BlockNode[], elseChildren: BlockNode[] }`
   - `count`는 0~99 정수, 기본 2.
2. **삽입은 슬롯 기반.** 각 분기(루트/then/else) 끝에 `＋` 슬롯 버튼을 둔다. 슬롯 선택 후 팔레트를 누르면 그 위치에 삽입된다. 블록을 선택한 상태에서 팔레트를 누르면 그 블록 다음(같은 분기)에 삽입된다. 아무것도 선택하지 않으면 루트 끝에 삽입.
3. **조건은 "앞이 벽" 하나만.** 미로 밖도 벽으로 본다. `if` 블록은 항상 then/else 두 분기를 렌더링한다(else가 비어 있으면 빈 슬롯만).
4. **실행 엔진은 지연 확장.** `run`은 노드를 실행 시점에 펼친다. `repeat`은 자식 출력이 없으면 한 번만 시도하고 중단(Phase 1 수정 유지), `if`는 현재 상태로 분기 선택. `flatten`은 반복 전용 호환 API로 유지한다(기존 테스트 보존).
5. **블록 수는 편집기에 놓인 블록 수**(`countBlocks`, 컨테이너 포함, 자식 각 1개)로 센다. repeat은 같은 자식을 여러 번 실행해도 자식은 1회로 센다.
6. **레벨 13~18 추가.** 13~15 repeat, 16~18 if/else. 레벨 스키마에 `referenceProgram`(트리)과 `optimalBlocks`(3★ 기준)를 선택 필드로 추가한다. 없으면 Phase 1처럼 `referenceSolution.length`.
7. **별점:** `optimalBlocks ?? referenceSolution.length` 이하 3★, `maxBlocks` 이하 2★, 클리어 1★.
8. **팔레트:** 레벨의 `allowedBlocks`에 `repeat`/`if`가 있을 때만 노출. 기존 12레벨은 그대로 유지.

---

## File Map

```
js/program.js      # if 노드, 분기 탐색/삽입, repeat count 변경
js/executor.js     # frontIsWall, 지연 확장 run (if 지원)
js/render.js       # 중첩 행 렌더링, repeat/if 메타, 슬롯, count 컨트롤
js/app.js          # 슬롯 선택, 트리 삽입/삭제/이동, count 변경, 별점 기준
data/levels.js     # 레벨 13~18 + referenceProgram/optimalBlocks
styles.css         # 중첩 들여쓰기, 분기 라벨, 슬롯, count 컨트롤
tests/program.test.js
tests/executor.test.js
tests/render.test.js
tests/levels.test.js
docs/QA_CHECKLIST.md, docs/UPDATELOG.md, data/updates.js, README.md
```

---

## Task 1: 프로그램 모델 v2 (if 노드 + 분기 연산)

**Files:**
- Modify: `js/program.js`
- Modify: `tests/program.test.js`

**Interfaces:**
- Consumes: 없음
- Produces:
  - `createBlock('if')` → `{ id: 'i_N', type: 'if', children: [], elseChildren: [] }`
  - `findLocation(program, id)` → `{ parentId: string|null, branch: 'root'|'then'|'else', index: number } | null`
  - `insertBlock(program, block, target)` → new tree (target: `{ parentId, branch, index }`)
  - `updateRepeatCount(program, id, count)` → new tree, count clamped to 0~99 integer
  - `countBlocks` counts `if` as 1 + then children + else children
  - `removeBlock`, `moveBlock` operate inside both if branches

- [ ] **Step 1: 실패하는 테스트 작성**
  - if 노드 생성(children/elseChildren 빈 배열, id `i_` 접두사)
  - 중첩 repeat/if 안의 블록 `findLocation` (root/then/else 각 1케이스)
  - `insertBlock`으로 root 끝, repeat children 중간, if else 분기에 삽입
  - `insertBlock` 후 원본 불변
  - if 안 블록 `removeBlock`, 같은 분기 안 `moveBlock`
  - `countBlocks`: if(then 2, else 1) + repeat(2) = 7
  - `updateRepeatCount`: 0과 99로 클램프, 소수는 내림
- [ ] **Step 2: 테스트가 실패하는지 확인** (`npm test`)
- [ ] **Step 3: 구현**
- [ ] **Step 4: 테스트 통과 확인** (`npm test`)
- [ ] **Step 5: 커밋** `feat: extend program model with if branches`

---

## Task 2: 실행 엔진 지연 확장 + if 조건

**Files:**
- Modify: `js/executor.js`
- Modify: `tests/executor.test.js`

**Interfaces:**
- Consumes: Task 1의 노드 스키마
- Produces:
  - `frontIsWall(grid, x, y, dir): boolean` (미로 밖 포함)
  - `run(program, level, options)`가 지연 확장으로 동작. 기존 프레임 계약 유지: `{ state, command, index, done }`, 초기 프레임 1개, 명령마다 1개, 종료 상태(`won`/`collision`/`outOfBounds`/`stepLimit`/`incomplete`).
  - `flatten`은 기존 API 유지(반복 전용).

- [ ] **Step 1: 실패하는 테스트 작성**
  - `frontIsWall`: 벽/길/미로 밖
  - if then: 앞이 벽이면 then 실행 (예: 벽 앞에서 turnLeft)
  - if else: 앞이 길이면 else 실행 (move)
  - if 안에서 이동 후 다음 if의 조건이 새 위치 기준으로 평가됨
  - 중첩 repeat+if가 명령 순서대로 실행됨
  - 명령 1,000개 상한과 repeat 깊이 초과가 여전히 방어됨
  - 기존 17개 executor 테스트가 그대로 통과
- [ ] **Step 2: 테스트가 실패하는지 확인**
- [ ] **Step 3: 구현** (지연 확장, 카운터는 실행한 리프 명령 수)
- [ ] **Step 4: 테스트 통과 확인**
- [ ] **Step 5: 커밋** `feat: execute if branches lazily`

---

## Task 3: 렌더링 v2 (중첩 행 + repeat/if + 슬롯)

**Files:**
- Modify: `js/render.js`
- Modify: `tests/render.test.js`

**Interfaces:**
- Consumes: Task 1 노드 스키마
- Produces:
  - `flattenRows(program)` → `Row[]`: `{ id, type, depth, branch, branchLabel, index, count? }` (분기 라벨 행은 `{ type: 'label', branchLabel: '만약'|'아니면', depth }`)
  - `renderProgram(listEl, program, options)` 재귀 렌더링. options: `{ selectedId, selectedSlot, activeId, failedId, editable }`
  - 슬롯 버튼: `data-action="select-slot" data-parent="" data-branch="root|then|else" data-index="N"`, `aria-label="여기에 블록 추가"`
  - repeat count 버튼: `data-action="repeat-dec"|"repeat-inc" data-id`, `aria-label="반복 횟수 줄이기/늘리기"`
  - `BLOCK_META`에 repeat/if 추가
  - 기존 5개 렌더 테스트 유지 + `flattenRows` 테스트(중첩 깊이, 분기 순서, 라벨)

- [ ] **Step 1: 실패하는 테스트 작성** (`flattenRows` 순수 함수)
- [ ] **Step 2: 테스트가 실패하는지 확인**
- [ ] **Step 3: 구현**
- [ ] **Step 4: 테스트 통과 확인**
- [ ] **Step 5: 커밋** `feat: render nested repeat and if programs`

---

## Task 4: 앱 컨트롤러 v2 (슬롯 삽입, count 편집, 트리 이동/삭제)

**Files:**
- Modify: `js/app.js`
- Modify: `index.html` (필요 시 스크립트 순서 확인만)

**Interfaces:**
- Consumes: Task 1의 program API, Task 3의 render API
- Produces: 동작하는 UI. `app.selectedSlot` 상태.
  - `select-slot` 클릭 → 슬롯 선택(블록 선택 해제), 포커스 유지
  - 팔레트 클릭 → 선택 슬롯에 삽입; 블록 선택 시 그 다음; 없으면 루트 끝
  - `repeat-inc`/`repeat-dec` → count 변경 후 같은 버튼 포커스
  - 삭제 후 같은 분기의 이웃 블록(또는 슬롯)으로 포커스
  - `Alt+↑/↓`는 같은 분기 안에서만 이동
  - 블록 수 표시와 100개 상한은 `countBlocks`
  - 3★ 기준은 `optimalBlocks ?? referenceSolution.length`

- [ ] **Step 1: 구현** (DOM 통합이라 단위 테스트 없음; `node --check`)
- [ ] **Step 2: 브라우저 수동 확인** (가능하면 ego lite): repeat 삽입/중첩/카운트, if then/else 삽입, 삭제/이동, 실행, 별점
- [ ] **Step 3: `npm test` 통과 확인**
- [ ] **Step 4: 커밋** `feat: edit nested programs with slots`

---

## Task 5: 레벨 13~18 + 스키마 확장

**Files:**
- Modify: `data/levels.js`
- Modify: `js/app.js` (별점 기준)
- Modify: `tests/levels.test.js`

**Interfaces:**
- Consumes: Task 2 executor, Task 1 countBlocks
- Produces:
  - Level 선택 필드: `referenceProgram?: BlockNode[]`, `optimalBlocks?: number`
  - l13~l15: `allowedBlocks`에 `repeat` 포함. l16~l18: `if` 포함.
  - 검증 테스트: `referenceProgram`이 있으면 실행해 `won`, `countBlocks(referenceProgram) === optimalBlocks`, `optimalBlocks <= maxBlocks`, `allowedBlocks`에 쓰인 타입 포함.

- [ ] **Step 1: 실패하는 검증 테스트 작성**
- [ ] **Step 2: 실패 확인**
- [ ] **Step 3: 레벨 6개 설계** (7×7, 테두리 벽, 모든 길 연결, 시작 S/목표 G)
  - repeat 레벨은 `repeat n { ... }`이 평면 풀이보다 적은 블록 수가 되도록 설계
  - if 레벨은 "앞이 벽이면 회전, 아니면 이동" 패턴이 필요하도록 설계
- [ ] **Step 4: 테스트 통과 확인**
- [ ] **Step 5: 커밋** `feat: add repeat and if levels`

---

## Task 6: 스타일·문서·QA

**Files:**
- Modify: `styles.css`
- Modify: `README.md`, `docs/QA_CHECKLIST.md`, `docs/UPDATELOG.md`, `data/updates.js`

**Interfaces:**
- Consumes: Task 3/4 DOM
- Produces: 중첩 들여쓰기(`--depth`), 분기 라벨, 슬롯 버튼, count 컨트롤 스타일. 모바일에서도 깨지지 않음.

- [ ] **Step 1: CSS 추가** (repeat/if 컨테이너, 분기 라벨, 슬롯, count 버튼, 44px 터치 타깃)
- [ ] **Step 2: 브라우저 확인** (가능하면): 375px에서 중첩 3단계가 가로 스크롤 없이 보임
- [ ] **Step 3: 문서 갱신** (README 블록 표, 레벨 스키마, QA 항목, UPDATELOG, data/updates.js)
- [ ] **Step 4: 최종 `npm test` + `node --check`**
- [ ] **Step 5: 커밋** `docs: record phase 2 features`

---

## Definition of Done

- [ ] `npm test` 통과 (기존 53개 + 신규)
- [ ] repeat/if 블록을 중첩해 만들고 실행할 수 있다
- [ ] if는 현재 위치 기준으로 then/else를 고른다
- [ ] repeat count를 0~99 범위에서 조절할 수 있다
- [ ] 레벨 13~18이 열리고 클리어 가능하며 3★ 기준이 `optimalBlocks`를 쓴다
- [ ] 키보드로 슬롯 선택, 블록 이동/삭제, count 조절이 가능하다
- [ ] 375px에서 중첩 프로그램이 가로 스크롤 없이 보인다
- [ ] 문서·업데이트 내역이 갱신되어 있다
