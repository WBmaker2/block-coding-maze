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
