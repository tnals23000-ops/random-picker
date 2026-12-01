// S003 뽑기판 · 순수 로직 (DOM 없음, Node 단위 테스트 대상)
// 무작위 추출은 crypto.getRandomValues 기반이며 모듈로 편향을 거절 샘플링으로 제거한다.

export const MAX_NAMES = 500;

const SEPARATOR = /\r\n|[\n\r,;\t]/;

/** 이름 목록을 줄바꿈·쉼표·세미콜론·탭으로 나누고, 앞뒤 공백과 빈 줄을 없앤다. */
export function parseNames(text) {
  if (typeof text !== 'string') return [];
  return text
    .split(SEPARATOR)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

/** 같은 이름(앞뒤 공백 제거 후 완전 일치)의 뒤엣것을 뺀다. 동명이인은 지우지 않는다. */
export function dedupeNames(names) {
  const seen = new Set();
  const kept = [];
  let removed = 0;
  for (const name of names) {
    if (seen.has(name)) {
      removed += 1;
      continue;
    }
    seen.add(name);
    kept.push(name);
  }
  return { names: kept, removed };
}

/**
 * 입력 문자열 → 뽑기에 쓸 명단.
 * @returns {{names: string[], removed: number, total: number, tooMany: boolean}}
 */
export function prepareNames(text, { dedupe = false } = {}) {
  const all = parseNames(text);
  const base = dedupe ? dedupeNames(all) : { names: all.slice(), removed: 0 };
  return {
    names: base.names,
    removed: base.removed,
    total: all.length,
    tooMany: base.names.length > MAX_NAMES,
  };
}

function defaultBytes(size) {
  const view = new Uint8Array(size);
  globalThis.crypto.getRandomValues(view);
  return view;
}

/**
 * 균등한 0..max-1 정수를 돌려주는 함수를 만든다.
 * 32비트 난수를 max로 나눴을 때 남는 구간을 버려 모듈로 편향을 없앤다.
 */
export function createRandomInt(bytesFn = defaultBytes) {
  return function randomInt(max) {
    if (!Number.isInteger(max) || max < 1) {
      throw new RangeError('max must be a positive integer');
    }
    if (max === 1) return 0;
    const range = 4294967296; // 2^32
    const limit = Math.floor(range / max) * max;
    for (let attempt = 0; attempt < 128; attempt += 1) {
      const b = bytesFn(4);
      const value = (b[0] * 0x1000000 + (b[1] << 16) + (b[2] << 8) + b[3]) >>> 0;
      if (value < limit) return value % max;
    }
    throw new Error('random source did not produce a usable value');
  };
}

export const randomInt = createRandomInt();

/** Fisher-Yates. 입력 배열은 바꾸지 않는다. */
export function shuffle(items, rnd = randomInt) {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = rnd(i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** 중복 없이 count명을 뽑아 뽑힌 순서대로 돌려준다. */
export function drawWinners(names, count, rnd = randomInt) {
  if (!Array.isArray(names)) throw new TypeError('names must be an array');
  if (names.length === 0) throw new RangeError('names is empty');
  if (!Number.isInteger(count) || count < 1) throw new RangeError('count must be a positive integer');
  if (count > names.length) throw new RangeError('count exceeds names length');
  return shuffle(names, rnd).slice(0, count);
}

/** 전체 인원의 발표 순서(1번~끝번)를 정한다. */
export function pickOrder(names, rnd = randomInt) {
  if (!Array.isArray(names)) throw new TypeError('names must be an array');
  if (names.length === 0) throw new RangeError('names is empty');
  return shuffle(names, rnd);
}

/** 뽑을 인원 입력값을 1..명단 인원 안의 정수로 다듬는다. */
export function clampCount(value, max) {
  const parsed = Number.parseInt(String(value).trim(), 10);
  const safeMax = Math.max(1, Math.floor(max) || 0);
  if (!Number.isFinite(parsed)) return Math.min(1, safeMax);
  return Math.min(Math.max(parsed, 1), safeMax);
}

// CSV·스프레드시트 수식 인젝션 방지: = + - @ 로 시작하는 셀은 ' 를 붙인다.
const FORMULA_START = /^[=+\-@\t\r]/;
const NEEDS_QUOTE = /[",\n\r]|^\s|\s$/;

export function csvCell(value) {
  let text = String(value ?? '');
  if (FORMULA_START.test(text)) text = `'${text}`;
  if (NEEDS_QUOTE.test(text)) text = `"${text.replace(/"/g, '""')}"`;
  return text;
}

/**
 * 순위 순서의 이름 배열을 CSV 문자열로 만든다. 엑셀 한글 깨짐을 막는 BOM을 앞에 둔다.
 * @param {string[]} names 뽑힌 순서(또는 발표 순서)의 이름
 * @param {{header?: [string, string]}} options
 */
export function buildCsv(names, { header = ['순서', '이름'] } = {}) {
  const lines = [header.map(csvCell).join(',')];
  names.forEach((name, index) => {
    lines.push([String(index + 1), csvCell(name)].join(','));
  });
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

/** 복사·붙여넣기용 결과 텍스트: 1. 이름 형식의 여러 줄. */
export function formatResultText(names) {
  return names.map((name, index) => `${index + 1}. ${name}`).join('\n');
}

export const SAMPLE_NAMES = {
  ko: ['김민지', '이서연', '박지훈', '최유진', '정현우', '한지민', '오세훈', '윤아름', '강태민', '서지우'],
  en: ['Mia', 'Noah', 'Ava', 'Liam', 'Zoe', 'Ethan', 'Ivy', 'Leo', 'Nora', 'Kai'],
};

/** CSV 파일 이름: pickdraw-result-YYYYMMDD-HHMM.csv */
export function csvFileName(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `pickdraw-result-${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}.csv`;
}
