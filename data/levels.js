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
    },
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
      referenceSolution: [
        'move', 'move', 'turnRight',
        'move', 'move', 'turnRight',
        'move', 'move'
      ],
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
    },
    {
      id: 'l14',
      title: '계단 반복',
      concept: '반복',
      grid: [
        '#######',
        '#S.####',
        '##..###',
        '###..##',
        '####..#',
        '#####G#',
        '#######'
      ],
      start: { x: 1, y: 1, dir: 'E' },
      allowedBlocks: ['move', 'turnLeft', 'turnRight', 'repeat'],
      maxBlocks: 15,
      maxSteps: 30,
      hint: '아래로 갈 땐 오른쪽으로 돌고, 오른쪽으로 갈 땐 왼쪽으로 돌아요. 계단이 네 번 이어져요.',
      teaching: '반복 블록 안에는 이동과 회전을 여러 개 넣을 수 있어요.',
      referenceSolution: [
        'move', 'turnRight', 'move', 'turnLeft',
        'move', 'turnRight', 'move', 'turnLeft',
        'move', 'turnRight', 'move', 'turnLeft',
        'move', 'turnRight', 'move'
      ],
      referenceProgram: [
        {
          id: 'l14_repeat',
          type: 'repeat',
          count: 4,
          children: [
            { id: 'l14_move1', type: 'move' },
            { id: 'l14_turnRight', type: 'turnRight' },
            { id: 'l14_move2', type: 'move' },
            { id: 'l14_turnLeft', type: 'turnLeft' }
          ]
        }
      ],
      optimalBlocks: 5,
      starterProgram: []
    },
    {
      id: 'l15',
      title: '반복 속 반복',
      concept: '반복',
      grid: [
        '#######',
        '#S....#',
        '#####.#',
        '#####.#',
        '#####.#',
        '#####G#',
        '#######'
      ],
      start: { x: 1, y: 1, dir: 'E' },
      allowedBlocks: ['move', 'turnLeft', 'turnRight', 'repeat'],
      maxBlocks: 9,
      maxSteps: 20,
      hint: '큰 반복 안에 작은 반복을 넣어 보세요. 작은 반복은 네 번 이동해요.',
      teaching: '반복 블록 안에 또 반복 블록을 넣을 수 있어요.',
      referenceSolution: [
        'move', 'move', 'move', 'move',
        'turnRight',
        'move', 'move', 'move', 'move'
      ],
      referenceProgram: [
        {
          id: 'l15_repeatOuter',
          type: 'repeat',
          count: 2,
          children: [
            {
              id: 'l15_repeatInner',
              type: 'repeat',
              count: 4,
              children: [{ id: 'l15_move', type: 'move' }]
            },
            { id: 'l15_turn', type: 'turnRight' }
          ]
        }
      ],
      optimalBlocks: 4,
      starterProgram: []
    },
    {
      id: 'l16',
      title: '만약 벽이면',
      concept: '조건',
      grid: [
        '#######',
        '#S...##',
        '####.##',
        '##.G.##',
        '##...##',
        '#######',
        '#######'
      ],
      start: { x: 1, y: 1, dir: 'E' },
      allowedBlocks: ['move', 'turnLeft', 'turnRight', 'repeat', 'if'],
      maxBlocks: 14,
      maxSteps: 30,
      hint: '앞이 벽이면 오른쪽으로 돌고, 아니면 앞으로 가요. 반복 안에 만약 블록을 넣어 보세요.',
      teaching: '만약 블록은 앞을 확인하고, 맞을 때만 안쪽 명령을 실행해요.',
      referenceSolution: [
        'move', 'move', 'move',
        'turnRight',
        'move', 'move', 'move',
        'turnRight',
        'move', 'move',
        'turnRight',
        'move',
        'turnRight',
        'move'
      ],
      referenceProgram: [
        {
          id: 'l16_repeat',
          type: 'repeat',
          count: 14,
          children: [
            {
              id: 'l16_if',
              type: 'if',
              children: [{ id: 'l16_turn', type: 'turnRight' }],
              elseChildren: [{ id: 'l16_move', type: 'move' }]
            }
          ]
        }
      ],
      optimalBlocks: 4,
      starterProgram: []
    },
    {
      id: 'l17',
      title: '조건으로 따라가기',
      concept: '조건',
      grid: [
        '#######',
        '#S....#',
        '#####.#',
        '##..G.#',
        '##.##.#',
        '##....#',
        '#######'
      ],
      start: { x: 1, y: 1, dir: 'E' },
      allowedBlocks: ['move', 'turnLeft', 'turnRight', 'repeat', 'if'],
      maxBlocks: 19,
      maxSteps: 40,
      hint: '벽을 만날 때마다 오른쪽으로 돌면 길이 이어져요. 반복 횟수는 넉넉하게 정해도 돼요.',
      teaching: '조건을 쓰면 같은 프로그램으로 여러 모양의 길을 따라갈 수 있어요.',
      referenceSolution: [
        'move', 'move', 'move', 'move',
        'turnRight',
        'move', 'move', 'move', 'move',
        'turnRight',
        'move', 'move', 'move',
        'turnRight',
        'move', 'move',
        'turnRight',
        'move', 'move'
      ],
      referenceProgram: [
        {
          id: 'l17_repeat',
          type: 'repeat',
          count: 19,
          children: [
            {
              id: 'l17_if',
              type: 'if',
              children: [{ id: 'l17_turn', type: 'turnRight' }],
              elseChildren: [{ id: 'l17_move', type: 'move' }]
            }
          ]
        }
      ],
      optimalBlocks: 4,
      starterProgram: []
    },
    {
      id: 'l18',
      title: '조건 미로 탈출',
      concept: '종합',
      grid: [
        '#########',
        '#......S#',
        '#.#######',
        '#.#....##',
        '#.#.##.##',
        '#.#G##.##',
        '#.####.##',
        '#......##',
        '#########'
      ],
      start: { x: 7, y: 1, dir: 'W' },
      allowedBlocks: ['move', 'turnLeft', 'turnRight', 'repeat', 'if'],
      maxBlocks: 31,
      maxSteps: 60,
      hint: '이번에는 벽을 만나면 왼쪽으로 돌아요. 만약 블록 안의 회전만 바꿔 보세요.',
      teaching: '만약 블록 안의 명령만 바꾸면 다른 미로도 탈출할 수 있어요.',
      referenceSolution: [
        'move', 'move', 'move', 'move', 'move', 'move',
        'turnLeft',
        'move', 'move', 'move', 'move', 'move', 'move',
        'turnLeft',
        'move', 'move', 'move', 'move', 'move',
        'turnLeft',
        'move', 'move', 'move', 'move',
        'turnLeft',
        'move', 'move', 'move',
        'turnLeft',
        'move', 'move'
      ],
      referenceProgram: [
        {
          id: 'l18_repeat',
          type: 'repeat',
          count: 31,
          children: [
            {
              id: 'l18_if',
              type: 'if',
              children: [{ id: 'l18_turn', type: 'turnLeft' }],
              elseChildren: [{ id: 'l18_move', type: 'move' }]
            }
          ]
        }
      ],
      optimalBlocks: 4,
      starterProgram: []
    }
  ];

  if (typeof module === 'object' && module.exports) module.exports = { LEVELS };
  else (global.BlockMaze = global.BlockMaze || {}).levels = { LEVELS };
})(typeof globalThis !== 'undefined' ? globalThis : this);
