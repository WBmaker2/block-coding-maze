# 블록 코딩 미로 Phase 3 구현 계획 (드래그 앤 드롭 · 미로 에디터 · 공유)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task.

**Goal:** 사용자가 직접 미로를 만들고, 저장·공유하고, 드래그 앤 드롭으로 블록을 조립할 수 있게 한다.

**Architecture:** 레벨 초안(draft) 연산·검증·직렬화는 DOM 없는 순수 모듈 `js/editor.js`로 분리한다. 커스텀 레벨 영속화는 `js/storage.js`에 별도 키로 추가하고, 화면은 `js/render.js`, 이벤트·라우팅은 `js/app.js`가 담당한다. 블록 이동은 `js/program.js`의 `moveBlockTo`로 일반화해 드래그 앤 드롭과 키보드가 같은 연산을 쓴다.

**Tech Stack:** Phase 1·2와 동일. 정적 파일, Vanilla JS(UMD-lite), `node:test`. 외부 라이브러리·서버·빌드 없음.

**Spec:** `block-coding-maze.md` (3.2 확장 기능, 10장 Phase 3)

---

## Global Constraints

Phase 1·2의 제약을 그대로 따른다.

- 서버·API·외부 라이브러리·빌드 도구 없음.
- 클래식 스크립트 + UMD-lite, `file://` 동작.
- 저장 키: 진행도 `block-maze:v1`, 커스텀 레벨 `block-maze:custom:v1`. localStorage 불가 시 메모리 폴백.
- 한국어 UI, 키보드 조작, `aria-live`, 색만으로 정보 전달 금지.
- `npm test` 통과.
- 문서는 `docs/`, 변경 시 `docs/UPDATELOG.md`와 `data/updates.js` 갱신.
- 드래그 앤 드롭은 보조 수단: 클릭/키보드 조작이 항상 가능해야 한다.

## Design Decisions

1. **에디터 그리드는 9×9 고정.** 테두리는 벽, 안쪽은 길로 시작한다. 시작 `(1,1)` 동쪽, 목표 `(7,7)`.
2. **그리기 도구:** 벽 / 길 / 시작 / 목표. 시작·목표 칸은 항상 길이며 벽으로 칠할 수 없다. 시작·목표를 다시 찍으면 이전 표시가 지워진다.
3. **검증 오류(저장 불가):** 제목 없음, 시작=목표, 시작/목표가 미로 밖, 길이 시작점과 연결되지 않음, 허용 블록 없음, `maxBlocks` 1~100 밖, `maxSteps` 1~500 밖.
4. **커스텀 레벨 ID:** `c_<timestamp>_<난수4>` (가져오기 시 항상 새 ID 발급). 내장 레벨 잠금 해제 규칙은 적용하지 않고 항상 열려 있다.
5. **진행도:** 커스텀 레벨도 같은 progress 맵에 별점을 저장한다(잠금 없음).
6. **드래그 앤 드롭:** HTML5 DnD로 데스크톱만 지원. `program-item`을 드래그해 `program-slot`에 드롭하면 그 슬롯 위치로 이동한다. 자기 자신의 하위 트리로는 이동할 수 없다. 모바일·키보드는 기존 클릭 흐름을 그대로 쓴다.
7. **공유 형식:** 레벨 JSON 하나를 텍스트로 내보내고, 붙여넣기 또는 `.json` 파일로 가져온다. `navigator.clipboard`가 없으면 텍스트 선택으로 안내한다.
8. **에디터 진입:** 레벨 선택 화면의 `미로 만들기` 버튼. 커스텀 레벨 카드에는 플레이/수정/공유/삭제 버튼을 둔다.

---

## File Map

```
js/editor.js       # draft 생성/그리기/검증/level 변환/JSON 직렬화·파싱 (순수)
js/storage.js      # 커스텀 레벨 CRUD + 메모리 폴백
js/program.js      # moveBlockTo (드래그 이동)
js/render.js       # 에디터 화면, 커스텀 카드, 공유/가져오기 모달, draggable 속성
js/app.js          # 라우팅, 그리기, 저장/플레이/수정/삭제, import/export, DnD
styles.css
tests/editor.test.js
tests/storage.test.js
tests/program.test.js
docs/QA_CHECKLIST.md, docs/UPDATELOG.md, data/updates.js, README.md
```

---

## Task 1: 레벨 편집 도메인 (js/editor.js)

**Files:**
- Create: `js/editor.js`
- Create: `tests/editor.test.js`

**Interfaces:**
- Consumes: 없음
- Produces (UMD-lite, `BlockMaze.editor`):
  - `createDraft(overrides?)` → draft `{ title, size: 9, cells: string[][], start: {x,y,dir}, goal: {x,y}, allowedBlocks, maxBlocks, maxSteps, hint, teaching }`
  - `toGrid(draft)` → `string[]` (`S`, `G` 포함)
  - `paintCell(draft, x, y, tool)` → new draft. tool: `'wall'|'path'|'start'|'goal'`
  - `validateDraft(draft)` → `{ ok, errors: string[] }`
  - `draftToLevel(draft, id)` → 내장 레벨과 같은 스키마의 레벨 (referenceSolution: [], starterProgram: [], custom: true)
  - `serializeLevel(level)` → JSON 문자열
  - `parseLevelJson(text)` → `{ ok: true, level } | { ok: false, error: string }` (항상 새 `c_` ID 발급)
  - `levelToDraft(level)` → draft (수정용)

- [ ] **Step 1: 실패하는 테스트 작성**
  - `createDraft` 기본값(9×9, 테두리 벽, 내부 길, S/G 좌표)
  - `toGrid`가 S/G를 올바른 위치에 표시
  - `paintCell`: 벽/길 칠하기, 시작 이동 시 이전 S 제거, 시작 칸에 벽 칠하기 무시, 원본 불변
  - `validateDraft`: 정상 초안 ok / 시작=목표 / 고립된 길(BFS) / 허용 블록 없음 / maxBlocks 범위 밖
  - `draftToLevel` 필드와 `custom: true`
  - `serializeLevel` → `parseLevelJson` 왕복, 새 ID
  - `parseLevelJson` 오류: 깨진 JSON, 그리드 아님, S/G 없음, start가 S 위가 아님
- [ ] **Step 2: 실패 확인** (`npm test`)
- [ ] **Step 3: 구현**
- [ ] **Step 4: 통과 확인** (`npm test`)
- [ ] **Step 5: 커밋** `feat: add maze editor domain`

---

## Task 2: 데이터 계층 확장 (storage CRUD + moveBlockTo)

**Files:**
- Modify: `js/storage.js`, `js/program.js`
- Modify: `tests/storage.test.js`, `tests/program.test.js`

**Interfaces:**
- Consumes: Task 1 레벨 스키마
- Produces:
  - storage: `CUSTOM_STORAGE_KEY = 'block-maze:custom:v1'`, `loadCustomLevels()`, `saveCustomLevels(levels)`, `upsertCustomLevel(level)`, `deleteCustomLevel(id)`, `_resetMemory()`가 두 메모리를 모두 초기화
  - program: `moveBlockTo(program, id, target)` → new tree. target `{ parentId, branch, index }`. 자기 하위 트리로 이동하면 원본을 그대로 반환. 같은 분기에서 뒤로 이동할 때 인덱스 보정.

- [ ] **Step 1: 실패하는 테스트 작성**
  - storage: 저장/불러오기, upsert 추가·수정, delete, 깨진 JSON 복구, localStorage 차단 시 메모리 폴백
  - program: 같은 분기 재정렬(위/아래), repeat 안으로 이동, if else 분기로 이동, 자기 하위 트리 거부, 원본 불변
- [ ] **Step 2: 실패 확인**
- [ ] **Step 3: 구현**
- [ ] **Step 4: 통과 확인**
- [ ] **Step 5: 커밋** `feat: extend storage and program moves`

---

## Task 3: 화면 렌더링 (에디터 · 커스텀 카드 · 공유 모달 · DnD 속성)

**Files:**
- Modify: `js/render.js`, `tests/render.test.js`

**Interfaces:**
- Consumes: Task 1 draft, Task 2 커스텀 레벨
- Produces:
  - `renderEditor(root, { draft, tool, errors })`: 도구 버튼(`data-action="set-tool"`), 9×9 셀 버튼(`data-action="paint-cell"` + `data-x/y`, `aria-label`), 메타 입력(`data-field`: title, dir, maxBlocks, maxSteps, hint, teaching, allowedBlocks 체크박스), 동작 버튼(`validate-draft`, `save-draft`, `play-draft`, `back`)
  - `renderLevelSelect`에 `미로 만들기`(`start-editor`)와 `가져오기`(`import-level`) 버튼, 커스텀 레벨 카드(`play-custom`, `edit-custom`, `share-custom`, `delete-custom`)
  - `renderProgram`의 블록 행에 `draggable="true"`(editable일 때)와 `data-id`; 슬롯은 드롭 대상 클래스 `program-slot`
  - `showShareDialog({ level, json })`: 읽기 전용 textarea, `copy-level`, `download-level`, `close-share`
  - `showImportDialog()`: textarea(`import-text`), 파일 입력(`import-file`), `confirm-import`, `close-import`
  - 순수 헬퍼: `draftCellLabel(draft, x, y)` → `'벽'|'길'|'시작'|'목표'` 중 하나 + `aria-label` 문자열

- [ ] **Step 1: 실패하는 테스트 작성** (`draftCellLabel` 순수 함수)
- [ ] **Step 2: 실패 확인**
- [ ] **Step 3: 구현**
- [ ] **Step 4: 통과 확인**
- [ ] **Step 5: 커밋** `feat: render editor and sharing screens`

---

## Task 4: 앱 통합 (에디터 · 커스텀 플레이 · 공유 · DnD)

**Files:**
- Modify: `js/app.js`

**Interfaces:**
- Consumes: Task 1~3 전체
- Produces: 동작하는 UI. `app.view`(`'levels'|'game'|'editor'`), `app.draft`, `app.tool`, `app.editingId`.
  - 에디터: 칠하기, 메타 변경(`input`/`change` 이벤트 위임), 검사 후 오류 표시, 저장(upsert → 레벨 선택), 플레이(저장 없이 임시 레벨), 뒤로.
  - 커스텀 레벨: 플레이(잠금 없음, 별점 기록), 수정(에디터로), 공유(모달), 삭제(confirm).
  - 가져오기: 텍스트/파일 → `parseLevelJson` → 저장.
  - 공유/내보내기: JSON textarea, 복사(clipboard 시도, 실패 시 선택 안내), 파일 다운로드(Blob).
  - DnD: `dragstart`로 블록 id 보관, 슬롯 `dragover`(preventDefault) / `drop` → `moveBlockTo` → 재렌더·포커스·announce.
  - 기존 레벨 1~18 흐름 회귀 없음.

- [ ] **Step 1: 구현**
- [ ] **Step 2: `node --check js/app.js`**
- [ ] **Step 3: `npm test` 통과 확인**
- [ ] **Step 4: 브라우저 수동 확인** (가능하면 ego lite): 미로 그리기→저장→플레이, 공유 JSON 복사, 가져오기, DnD로 블록 이동, 375px. 불가하면 보고서에 명시.
- [ ] **Step 5: 커밋** `feat: wire editor, sharing, and drag and drop`

---

## Task 5: 스타일 · 문서 · QA

**Files:**
- Modify: `styles.css`, `README.md`, `docs/QA_CHECKLIST.md`, `docs/UPDATELOG.md`, `data/updates.js`

- [ ] **Step 1: CSS** 에디터 툴바/그리드/폼, 커스텀 카드, 공유 모달, 드롭 하이라이트(`.program-slot.is-drop-target`), 44px 터치 타깃, 375px 가로 스크롤 없음.
- [ ] **Step 2: 브라우저 확인** (가능하면): 에디터 375px, DnD 하이라이트, 공유 모달.
- [ ] **Step 3: 문서 갱신** README(에디터·공유 사용법, 저장 키), QA 체크리스트(Phase 3 항목), UPDATELOG(2026-12-08 섹션에 추가), data/updates.js(새 항목).
- [ ] **Step 4: 최종 `npm test` + `node --check`**
- [ ] **Step 5: 커밋** `docs: record phase 3 features`

---

## Definition of Done

- [ ] `npm test` 통과
- [ ] 미로를 칠해 만들고, 검사·저장·플레이·수정·삭제할 수 있다
- [ ] 커스텀 레벨 JSON을 내보내고 붙여넣기/파일로 가져올 수 있다
- [ ] 블록을 드래그해 다른 위치·분기로 옮길 수 있고, 자기 하위 트리로는 이동되지 않는다
- [ ] 클릭/키보드 조작이 드래그 없이도 그대로 동작한다
- [ ] 375px에서 에디터와 공유 모달이 가로 스크롤 없이 보인다
- [ ] 문서·업데이트 내역이 갱신되어 있다
