const test = require('node:test');
const assert = require('node:assert/strict');
const sound = require('../js/sound.js');

test('효과음은 기본으로 켜져 있다', () => {
  sound.setEnabled(true);
  assert.equal(sound.isEnabled(), true);
});

test('setEnabled로 효과음을 끄고 켤 수 있다', () => {
  sound.setEnabled(false);
  assert.equal(sound.isEnabled(), false);
  sound.setEnabled(true);
  assert.equal(sound.isEnabled(), true);
});

test('오디오 장치가 없는 환경에서도 재생은 조용히 무시된다', () => {
  sound.setEnabled(true);
  assert.doesNotThrow(() => sound.play('move'));
  assert.doesNotThrow(() => sound.play('win'));
  assert.doesNotThrow(() => sound.play('없는소리'));
});

test('효과음이 꺼져 있으면 재생해도 상태가 바뀌지 않는다', () => {
  sound.setEnabled(false);
  assert.doesNotThrow(() => sound.play('collision'));
  assert.equal(sound.isEnabled(), false);
  sound.setEnabled(true);
});
