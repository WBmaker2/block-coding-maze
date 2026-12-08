# 블록 코딩 미로

블록을 조립해 캐릭터를 움직이고 미로를 탈출하는 초등 코딩 학습 게임입니다. 순차 실행, 반복, 조건, 경로 설계, 디버깅을 게임으로 익힙니다.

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
4. `＋` 슬롯을 누르면 반복·만약 블록 안쪽이나 분기 끝에 블록을 넣을 수 있습니다.
5. 반복 블록의 `−`/`＋`로 반복 횟수를 0~99번 사이에서 바꿉니다.
6. `실행`으로 한 블록씩 실행합니다.
7. 목표 ★에 도착하면 클리어입니다.

## 블록

| 블록 | 설명 |
| --- | --- |
| 앞으로 | 바라보는 방향으로 한 칸 이동 |
| 왼쪽으로 | 제자리에서 왼쪽으로 회전 |
| 오른쪽으로 | 제자리에서 오른쪽으로 회전 |
| 반복 | 안쪽 블록을 정한 횟수만큼 반복 (0~99번) |
| 만약 | 앞이 벽이면 `만약` 분기, 아니면 `아니면` 분기를 실행 |

## 별점

- 클리어: ★
- `maxBlocks` 이하: ★★
- `optimalBlocks` 이하: ★★★

`optimalBlocks`가 없는 레벨은 `referenceSolution.length`를 3별 기준으로 씁니다. `maxBlocks`는 하드 제한이 아니라 2별 기준입니다. 프로그램은 최대 100블록까지 넣을 수 있습니다.

## 레벨 추가

`data/levels.js`의 `LEVELS` 배열에 레벨을 추가합니다.

```js
{
  id: 'l13',
  title: '반복 시작',
  concept: '반복',
  grid: [
    '#######',
    '#S..###',
    '###.###',
    '#G..###',
    '#######',
    '#######',
    '#######'
  ],
  start: { x: 1, y: 1, dir: 'E' },
  allowedBlocks: ['move', 'turnLeft', 'turnRight', 'repeat'],
  maxBlocks: 8,
  maxSteps: 20,
  hint: '같은 동작이 세 번 반복돼요. 반복 블록 안에 이동 두 번과 오른쪽 회전을 넣어 보세요.',
  teaching: '같은 명령이 여러 번 나오면 반복 블록으로 묶어 횟수만 적어요.',
  referenceSolution: ['move', 'move', 'turnRight', 'move', 'move', 'turnRight', 'move', 'move'],
  referenceProgram: [
    {
      id: 'l13_repeat',
      type: 'repeat',
      count: 3,
      children: [
        { id: 'l13_move1', type: 'move' },
        { id: 'l13_move2', type: 'move' },
        { id: 'l13_turn', type: 'turnRight' }
      ]
    }
  ],
  optimalBlocks: 4,
  starterProgram: []
}
```

`#` 벽, `.` 길, `S` 시작, `G` 목표입니다. `allowedBlocks`에 `repeat`·`if`를 넣으면 팔레트에 반복·만약 블록이 나옵니다.

- `referenceSolution`: 블록 타입만 나열한 기본 풀이입니다.
- `referenceProgram`: 반복·만약을 쓴 중첩 풀이입니다. 테스트가 이 프로그램이 실제로 목표에 도착하는지 확인합니다.
- `optimalBlocks`: 3별 목표 블록 수입니다. 없으면 `referenceSolution.length`를 씁니다.
- `starterProgram`: 레벨을 열었을 때 미리 들어 있는 블록입니다.

레벨을 추가한 뒤 `npm test`를 실행하면 구조·참조 풀이·연결성을 자동으로 검증합니다.

## 구조

- `js/executor.js`: 상태 전이, `flatten`, `run` 제너레이터
- `js/program.js`: 블록 추가/삭제/이동, 분기 위치 찾기, 반복 횟수 변경
- `js/storage.js`: localStorage + 메모리 폴백, 진행도
- `js/render.js`: 레벨 선택/게임/미로/중첩 프로그램/모달 렌더링
- `js/app.js`: 앱 상태, 이벤트, 실행 타이머
- `data/levels.js`: 18개 레벨
- `tests/`: `node:test` 단위 테스트

## 저장

키는 `block-maze:v1`입니다. `localStorage`가 막히면 메모리 폴백을 사용합니다.

## 업데이트 내역

레벨 선택 화면 아래의 `업데이트 내역` 버튼에서 지금까지의 변경 내용을 날짜별로 볼 수 있습니다. `data/updates.js`와 `docs/UPDATELOG.md`를 함께 갱신합니다.

## 다음 계획

- 보너스 별(경로 위 ★ 수집)
- 드래그 앤 드롭
- 내 미로 만들기와 JSON 공유
- 소리 효과

## 접근성

- 모든 조작은 키보드로 가능합니다.
- 블록은 색 + 아이콘 + 텍스트로 구분합니다.
- 결과는 `aria-live`로 알립니다.
- `prefers-reduced-motion`을 존중합니다.
