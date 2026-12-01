import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_NAMES,
  parseNames,
  dedupeNames,
  prepareNames,
  createRandomInt,
  shuffle,
  drawWinners,
  pickOrder,
  clampCount,
  csvCell,
  buildCsv,
  formatResultText,
  csvFileName,
  SAMPLE_NAMES,
} from '../src/core.js';

/** 정해진 바이트를 순서대로 돌려주는 난수 원천 (모듈로 거절 샘플링 검증용) */
function bytesFrom(sequence) {
  let cursor = 0;
  return (size) => {
    const out = new Uint8Array(size);
    for (let i = 0; i < size; i += 1) {
      out[i] = sequence[cursor % sequence.length];
      cursor += 1;
    }
    return out;
  };
}

test('parseNames: 줄바꿈·쉼표·탭 혼용, 빈 줄과 앞뒤 공백 제거', () => {
  const text = ' 김민지 \n이서연, 박지훈\r\n\t최유진\r\n\r\n , ,\n정현우;한지민';
  assert.deepEqual(parseNames(text), ['김민지', '이서연', '박지훈', '최유진', '정현우', '한지민']);
});

test('parseNames: 빈 입력·공백만 있는 입력은 빈 배열', () => {
  assert.deepEqual(parseNames(''), []);
  assert.deepEqual(parseNames('  \n\n , ,\t'), []);
  assert.deepEqual(parseNames(null), []);
});

test('parseNames: 이름 안의 공백은 그대로 둔다', () => {
  assert.deepEqual(parseNames('김 민지\n이서 연'), ['김 민지', '이서 연']);
});

test('dedupeNames: 뒤엣 중복만 빼고 개수를 센다 (동명이인 임의 삭제 없음)', () => {
  const result = dedupeNames(['김민지', '이서연', '김민지', '김민지', '박지훈']);
  assert.deepEqual(result.names, ['김민지', '이서연', '박지훈']);
  assert.equal(result.removed, 2);
});

test('prepareNames: 중복 제거는 선택이고 기본은 유지', () => {
  const kept = prepareNames('a,b,a');
  assert.deepEqual(kept.names, ['a', 'b', 'a']);
  assert.equal(kept.removed, 0);
  assert.equal(kept.total, 3);

  const removed = prepareNames('a,b,a', { dedupe: true });
  assert.deepEqual(removed.names, ['a', 'b']);
  assert.equal(removed.removed, 1);
  assert.equal(removed.total, 3);
});

test('prepareNames: 500명 초과 표시', () => {
  const many = Array.from({ length: MAX_NAMES + 1 }, (_, i) => `사람${i}`);
  const result = prepareNames(many.join('\n'));
  assert.equal(result.names.length, MAX_NAMES + 1);
  assert.equal(result.tooMany, true);
  assert.equal(prepareNames(many.slice(0, MAX_NAMES).join('\n')).tooMany, false);
});

test('createRandomInt: 범위 안의 정수만 나온다', () => {
  const rnd = createRandomInt();
  for (let i = 0; i < 2000; i += 1) {
    const value = rnd(7);
    assert.ok(Number.isInteger(value) && value >= 0 && value < 7, `out of range: ${value}`);
  }
});

test('createRandomInt: max가 1이면 0, 잘못된 max는 RangeError', () => {
  const rnd = createRandomInt();
  assert.equal(rnd(1), 0);
  assert.throws(() => rnd(0), RangeError);
  assert.throws(() => rnd(-3), RangeError);
  assert.throws(() => rnd(2.5), RangeError);
});

test('createRandomInt: 2^32 경계값을 버려 모듈로 편향을 막는다', () => {
  // max=3 → limit 4294967295. 0xFFFFFFFF는 거절되고 다음 0x00000000이 쓰인다.
  const rnd = createRandomInt(bytesFrom([0xff, 0xff, 0xff, 0xff, 0x00, 0x00, 0x00, 0x00]));
  assert.equal(rnd(3), 0);
});

test('createRandomInt: 10개 구간 분포가 한쪽으로 쏠리지 않는다', () => {
  const rnd = createRandomInt();
  const buckets = new Array(10).fill(0);
  for (let i = 0; i < 6000; i += 1) buckets[rnd(10)] += 1;
  buckets.forEach((count, index) => {
    assert.ok(count > 480 && count < 720, `bucket ${index} skewed: ${count}`);
  });
});

test('shuffle: 입력을 바꾸지 않고 같은 원소 집합을 돌려준다', () => {
  const source = ['a', 'b', 'c', 'd', 'e'];
  const copy = source.slice();
  const shuffled = shuffle(source);
  assert.deepEqual(source, copy);
  assert.equal(shuffled.length, source.length);
  assert.deepEqual([...shuffled].sort(), [...source].sort());
});

test('shuffle: 같은 난수 원천이면 같은 결과(결정적)', () => {
  const first = shuffle(['a', 'b', 'c', 'd'], createRandomInt(bytesFrom([7, 1, 2, 3])));
  const second = shuffle(['a', 'b', 'c', 'd'], createRandomInt(bytesFrom([7, 1, 2, 3])));
  assert.deepEqual(first, second);
  assert.notDeepEqual(first, ['a', 'b', 'c', 'd']);
});

test('drawWinners: 중복 없이 count명', () => {
  const names = ['가', '나', '다', '라', '마', '바'];
  const winners = drawWinners(names, 4);
  assert.equal(winners.length, 4);
  assert.equal(new Set(winners).size, 4);
  winners.forEach((name) => assert.ok(names.includes(name)));
});

test('drawWinners: 인원 초과·0명·빈 명단은 RangeError', () => {
  assert.throws(() => drawWinners(['가', '나'], 3), RangeError);
  assert.throws(() => drawWinners(['가', '나'], 0), RangeError);
  assert.throws(() => drawWinners([], 1), RangeError);
  assert.throws(() => drawWinners(['가'], 1.5), RangeError);
});

test('drawWinners: 계속 뽑아도 매번 명단 안에서만 나온다', () => {
  const names = Array.from({ length: 12 }, (_, i) => `사람${i}`);
  for (let i = 0; i < 30; i += 1) {
    const winners = drawWinners(names, 5);
    assert.equal(new Set(winners).size, 5);
  }
});

test('pickOrder: 전원에게 1:1 순서 배정', () => {
  const names = ['가', '나', '다', '라'];
  const order = pickOrder(names);
  assert.equal(order.length, names.length);
  assert.deepEqual([...order].sort(), [...names].sort());
  assert.throws(() => pickOrder([]), RangeError);
});

test('pickOrder: 명단 순서 그대로가 아닌 경우가 나온다', () => {
  const names = Array.from({ length: 30 }, (_, i) => `사람${i}`);
  const first = pickOrder(names).join(',');
  let differed = false;
  for (let i = 0; i < 5 && !differed; i += 1) {
    if (pickOrder(names).join(',') !== names.join(',')) differed = true;
  }
  assert.ok(differed, `항상 원래 순서: ${first}`);
});

test('clampCount: 1..max 정수로 다듬는다', () => {
  assert.equal(clampCount('5', 10), 5);
  assert.equal(clampCount('0', 10), 1);
  assert.equal(clampCount('99', 10), 10);
  assert.equal(clampCount('abc', 10), 1);
  assert.equal(clampCount('', 10), 1);
});

test('csvCell: 쉼표·따옴표·줄바꿈은 감싸고 따옴표는 두 번', () => {
  assert.equal(csvCell('김민지'), '김민지');
  assert.equal(csvCell('김,민지'), '"김,민지"');
  assert.equal(csvCell('그는 "안녕"이라 했다'), '"그는 ""안녕""이라 했다"');
  assert.equal(csvCell('줄\n바꿈'), '"줄\n바꿈"');
});

test('csvCell: 스프레드시트 수식 시작 문자를 무력화한다', () => {
  ['=1+1', '+82', '-3', '@SUM(A1)', '\tcmd', '\rcmd'].forEach((value) => {
    const cell = csvCell(value);
    const inner = cell.startsWith('"') ? cell.slice(1) : cell;
    assert.ok(inner.startsWith("'"), `작은따옴표 없음: ${JSON.stringify(cell)}`);
  });
});

test('buildCsv: BOM·헤더·순번·안전한 셀', () => {
  const csv = buildCsv(['김민지', '=SUM(A1)', 'a,b']);
  assert.ok(csv.startsWith('\uFEFF'));
  const lines = csv.replace('\uFEFF', '').trim().split('\r\n');
  assert.deepEqual(lines[0], '순서,이름');
  assert.deepEqual(lines[1], '1,김민지');
  assert.deepEqual(lines[2], "2,'=SUM(A1)");
  assert.deepEqual(lines[3], '3,"a,b"');
});

test('buildCsv: 영어 헤더를 받는다', () => {
  const csv = buildCsv(['Mia'], { header: ['No.', 'Name'] }).replace('\uFEFF', '').trim();
  assert.deepEqual(csv.split('\r\n'), ['No.,Name', '1,Mia']);
});

test('formatResultText: 1. 이름 여러 줄', () => {
  assert.equal(formatResultText(['김민지', '이서연']), '1. 김민지\n2. 이서연');
  assert.equal(formatResultText([]), '');
});

test('csvFileName: 날짜 기반 파일 이름', () => {
  const name = csvFileName(new Date(2026, 11, 1, 20, 17));
  assert.equal(name, 'pickdraw-result-20261201-2017.csv');
});

test('SAMPLE_NAMES: 샘플도 같은 파서로 10명', () => {
  assert.equal(parseNames(SAMPLE_NAMES.ko.join('\n')).length, 10);
  assert.equal(parseNames(SAMPLE_NAMES.en.join(', ')).length, 10);
});
