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
