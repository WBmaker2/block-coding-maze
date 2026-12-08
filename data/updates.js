(function (global) {
  'use strict';

  // docs/UPDATELOG.md와 같은 내용을 날짜별로 유지한다.
  const UPDATES = [
    {
      date: '2026-12-08',
      items: [
        '반복 블록은 5번까지만 겹칠 수 있고, 6번째부터는 안내 문구와 함께 막습니다.',
        '반복·만약 블록을 추가하고 전체 레벨을 18개로 늘렸습니다.',
        '반복 블록 안에 블록을 넣고 횟수를 0~99번으로 조절할 수 있습니다.',
        '만약 블록은 앞이 벽이면 참(만약) 분기, 아니면 거짓(아니면) 분기를 실행합니다.',
        '＋ 슬롯으로 분기 안쪽에 블록을 넣고, 키보드로도 선택·이동·삭제할 수 있습니다.',
        '휴대폰 화면에서도 중첩 프로그램이 가로 스크롤 없이 보입니다.'
      ]
    },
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
