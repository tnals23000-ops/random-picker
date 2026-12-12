// S003 뽑기판 · 화면 조작. 데이터는 이 파일 안에서만 다룬다(전송·저장 없음).
import {
  prepareNames,
  drawWinners,
  pickOrder,
  shuffle,
  randomInt,
  buildCsv,
  formatResultText,
  csvFileName,
  MAX_NAMES,
  SAMPLE_NAMES,
} from './core.js';
import { t } from './i18n.js';
import { Wheel } from './wheel.js';

const MAX_CARDS = 40;
const $ = (id) => document.getElementById(id);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const state = {
  lang: new URLSearchParams(location.search).get('lang') === 'en' ? 'en' : 'ko',
  tab: 'cards',
  mode: 'draw',
  names: [],
  removed: 0,
  tooMany: false,
  results: [],
  running: false,
  pending: null,
  lastVerdict: null,
};

const el = {
  language: $('language'),
  names: $('names'),
  nameNumber: $('name-count-number'),
  nameUnit: $('name-count-unit'),
  sample: $('sample'),
  clearNames: $('clear-names'),
  dedupe: $('dedupe'),
  namesNote: $('names-note'),
  tabCards: $('tab-cards'),
  tabWheel: $('tab-wheel'),
  viewCards: $('view-cards'),
  viewWheel: $('view-wheel'),
  deck: $('deck'),
  stageCaption: $('stage-caption'),
  verdict: $('verdict'),
  verdictLabel: document.querySelector('#verdict .verdict-label'),
  verdictName: document.querySelector('#verdict .verdict-name'),
  modeDraw: $('mode-draw'),
  modeOrder: $('mode-order'),
  countField: $('count-field'),
  count: $('count'),
  countUnit: $('count-unit'),
  draw: $('draw'),
  status: $('status'),
  resultsEmpty: $('results-empty'),
  resultList: $('result-list'),
  resultCount: $('result-count'),
  resultActions: $('result-actions'),
  copy: $('copy'),
  csv: $('csv'),
  presentBtn: $('present-btn'),
  redraw: $('redraw'),
  clearResults: $('clear-results'),
  overlay: $('present-overlay'),
  presentKicker: document.querySelector('#present-overlay .present-kicker'),
  presentTitle: $('present-title'),
  presentList: $('present-list'),
  presentClose: $('present-close'),
};

const wheel = new Wheel($('wheel'));

function tt(key, vars) {
  return t(state.lang, key, vars);
}

function countText(n) {
  if (state.lang === 'ko') return `${n}명`;
  return `${n} ${n === 1 ? 'person' : 'people'}`;
}

function setCaption(text) {
  el.stageCaption.textContent = text;
}

function showStatus(text, isError = false) {
  el.status.textContent = text || '';
  el.status.classList.toggle('error', Boolean(isError));
}

/* ── 언어 ───────────────────────────────────────────── */

function applyStatic() {
  document.documentElement.lang = state.lang;
  document.title = tt('title');
  document.querySelector('meta[name="description"]')?.setAttribute('content', tt('description'));
  // Keep ?lang=en shareable: hreflang points at it, and a shared link should open in English.
  try {
    const address = new URL(location.href);
    if (state.lang === 'en') address.searchParams.set('lang', 'en');
    else address.searchParams.delete('lang');
    history.replaceState(null, '', address.pathname + (address.search || '') + address.hash);
  } catch { /* ignore */ }
  document.querySelectorAll('[data-i18n]').forEach((node) => {
    node.textContent = tt(node.dataset.i18n);
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach((node) => {
    node.placeholder = tt(node.dataset.i18nPlaceholder);
  });
  document.querySelectorAll('[data-i18n-aria]').forEach((node) => {
    node.setAttribute('aria-label', tt(node.dataset.i18nAria));
  });
  el.language.textContent = tt('langBtn');
  el.language.lang = state.lang === 'ko' ? 'en' : 'ko';
  el.countUnit.textContent = tt('pickUnit');
}

/* ── 명단 ───────────────────────────────────────────── */

function syncNames() {
  const prepared = prepareNames(el.names.value, { dedupe: el.dedupe.checked });
  const changed =
    prepared.names.length !== state.names.length ||
    prepared.names.some((name, index) => name !== state.names[index]);
  state.names = prepared.names;
  state.removed = prepared.removed;
  state.tooMany = prepared.tooMany;
  if (changed) state.pending = null;

  el.nameNumber.textContent = String(state.names.length);
  el.nameUnit.textContent = state.lang === 'ko' ? '명' : state.names.length === 1 ? 'person' : 'people';

  let note = '';
  if (state.tooMany) note = tt('tooManyNote', { max: MAX_NAMES });
  else if (state.removed > 0) note = tt('dedupeNote', { n: state.removed });
  el.namesNote.textContent = note;
  el.namesNote.hidden = note === '';

  el.count.max = String(Math.max(1, state.names.length));
  renderDeck();
  if (state.tab === 'wheel') refreshWheel();
  updateDrawButton();
}

function renderDeck() {
  el.deck.textContent = '';
  const shown = state.names.slice(0, MAX_CARDS);
  if (shown.length === 0) {
    for (let i = 0; i < 8; i += 1) {
      const ghost = document.createElement('div');
      ghost.className = 'card ghost';
      ghost.setAttribute('aria-hidden', 'true');
      el.deck.append(ghost);
    }
    return;
  }
  shown.forEach((name) => el.deck.append(buildCard(name)));
  if (state.names.length > MAX_CARDS) {
    const more = document.createElement('div');
    more.className = 'card more';
    more.textContent = `+${state.names.length - MAX_CARDS}`;
    el.deck.append(more);
  }
}

function buildCard(name) {
  const card = document.createElement('div');
  card.className = 'card';
  card.dataset.name = name;

  const inner = document.createElement('div');
  inner.className = 'card-inner';

  const front = document.createElement('div');
  front.className = 'card-face front';
  const frontName = document.createElement('span');
  frontName.textContent = name;
  front.append(frontName);

  const back = document.createElement('div');
  back.className = 'card-face back';
  const rank = document.createElement('b');
  const backName = document.createElement('span');
  backName.textContent = name;
  back.append(rank, backName);

  inner.append(front, back);
  card.append(inner);
  return card;
}

function flipCardFor(name) {
  const cards = el.deck.querySelectorAll('.card');
  for (const card of cards) {
    if (card.dataset.name === name && !card.classList.contains('flipped')) {
      card.classList.add('flipped');
      return true;
    }
  }
  return false;
}

function markWinnerCard(name, rank) {
  const cards = el.deck.querySelectorAll('.card');
  for (const card of cards) {
    if (card.dataset.name === name && !card.dataset.rank) {
      card.dataset.rank = String(rank);
      const rankEl = card.querySelector('.card-face.back b');
      if (rankEl) rankEl.textContent = String(rank);
      return;
    }
  }
}

function dimLosingCards() {
  el.deck.querySelectorAll('.card').forEach((card) => {
    if (!card.dataset.rank) card.classList.add('dimmed');
  });
}

/* ── 탭·모드 ────────────────────────────────────────── */

function setTab(tab) {
  state.tab = tab;
  const cards = tab === 'cards';
  el.tabCards.setAttribute('aria-selected', String(cards));
  el.tabWheel.setAttribute('aria-selected', String(!cards));
  el.viewCards.hidden = !cards;
  el.viewWheel.hidden = cards;
  if (cards) {
    renderDeck();
  } else {
    wheel.resize();
    refreshWheel();
  }
  if (!state.running && state.results.length === 0) {
    setCaption(cards ? tt('stageCardsEmpty') : tt('stageWheelEmpty'));
  }
}

function setMode(mode) {
  state.mode = mode;
  state.pending = null;
  el.modeDraw.setAttribute('aria-pressed', String(mode === 'draw'));
  el.modeOrder.setAttribute('aria-pressed', String(mode === 'order'));
  el.countField.hidden = mode === 'order';
  clearResults({ keepCaption: false });
  if (state.tab === 'wheel') refreshWheel();
  updateDrawButton();
}

function wheelCandidates() {
  if (state.mode === 'draw' && state.pending) return state.pending.candidates;
  return state.names.map((name, index) => ({ name, index }));
}

function refreshWheel() {
  wheel.setItems(wheelCandidates().map((entry) => entry.name));
}

/* ── 결과 ───────────────────────────────────────────── */

function updateDrawButton() {
  if (state.running) {
    el.draw.disabled = true;
    return;
  }
  el.draw.disabled = state.names.length === 0 || state.tooMany;
  if (state.mode === 'draw' && state.pending && state.pending.picked.length > 0) {
    el.draw.textContent = tt('drawNext', {
      done: state.pending.picked.length,
      total: state.pending.total,
    });
  } else if (state.results.length > 0) {
    el.draw.textContent = tt('drawAgain');
  } else {
    el.draw.textContent = state.mode === 'order' ? tt('drawOrder') : tt('drawBtn');
  }
}

function updateResultMeta() {
  const count = state.results.length;
  el.resultCount.hidden = count === 0;
  el.resultCount.textContent = countText(count);
  el.resultsEmpty.hidden = count > 0;
  el.resultActions.hidden = count === 0;
}

function appendResultItem(name, rank = state.results.length) {
  const item = document.createElement('li');
  item.className = 'result-item';
  const rankEl = document.createElement('span');
  rankEl.className = 'rank';
  rankEl.textContent = String(rank);
  const nameEl = document.createElement('span');
  nameEl.className = 'name';
  nameEl.textContent = name;
  item.append(rankEl, nameEl);
  el.resultList.append(item);
  updateResultMeta();
}

function renderResultList() {
  el.resultList.textContent = '';
  state.results.forEach((name, index) => appendResultItem(name, index + 1));
  updateResultMeta();
}

function clearResults({ keepCaption = true } = {}) {
  state.results = [];
  state.pending = null;
  state.lastVerdict = null;
  el.resultList.textContent = '';
  el.verdict.hidden = true;
  el.verdictName.textContent = '';
  el.verdictLabel.textContent = '';
  updateResultMeta();
  el.deck.querySelectorAll('.card').forEach((card) => {
    card.classList.remove('flipped', 'dimmed');
    delete card.dataset.rank;
    const rankEl = card.querySelector('.card-face.back b');
    if (rankEl) rankEl.textContent = '';
  });
  if (!keepCaption || !state.running) {
    setCaption(state.tab === 'cards' ? tt('stageCardsEmpty') : tt('stageWheelEmpty'));
  }
  updateDrawButton();
}

function showVerdict(rank, name, kind) {
  state.lastVerdict = { rank, name, kind };
  el.verdictLabel.textContent = kind === 'rank' ? tt('verdictRank', { n: rank }) : tt('verdictPick');
  el.verdictName.textContent = name;
  el.verdict.hidden = false;
  el.verdict.classList.remove('pop');
  void el.verdict.offsetWidth;
  el.verdict.classList.add('pop');
}

function refreshVerdict() {
  if (!state.lastVerdict) return;
  const { rank, name, kind } = state.lastVerdict;
  showVerdict(rank, name, kind);
}

function finish(note) {
  state.running = false;
  setBusy(false);
  updateResultMeta();
  updateDrawButton();
  if (note) setCaption(note);
}

function setBusy(busy) {
  state.running = busy;
  el.draw.disabled = busy;
  el.tabCards.disabled = busy;
  el.tabWheel.disabled = busy;
  el.modeDraw.disabled = busy;
  el.modeOrder.disabled = busy;
  el.redraw.disabled = busy;
}

/* ── 카드 애니메이션 ─────────────────────────────────── */

async function shuffleCards() {
  const cards = Array.from(el.deck.querySelectorAll('.card'));
  if (cards.length === 0 || typeof cards[0].animate !== 'function') {
    await sleep(200);
    return;
  }
  const animations = cards.map((card, i) => {
    const dx = randomInt(140) - 70;
    const dy = randomInt(90) - 45;
    const rotate = randomInt(50) - 25;
    return card
      .animate(
        [
          { transform: 'translate(0px, 0px) rotate(0deg)' },
          { transform: `translate(${dx}px, ${dy}px) rotate(${rotate}deg)`, offset: 0.45 },
          { transform: 'translate(0px, 0px) rotate(0deg)' },
        ],
        {
          duration: 460 + (i % 4) * 70,
          iterations: 2,
          delay: i * 6,
          easing: 'cubic-bezier(.35,.1,.25,1)',
        },
      )
      .finished.catch(() => {});
  });
  await Promise.all(animations);
}

/* ── 뽑기 ───────────────────────────────────────────── */

async function startDraw() {
  if (state.running) return;
  syncNames();
  showStatus('');

  if (state.names.length === 0) {
    showStatus(tt('errEmpty'), true);
    return;
  }
  if (state.tooMany) {
    showStatus(tt('tooManyNote', { max: MAX_NAMES }), true);
    return;
  }

  if (state.mode === 'order') {
    await runOrder();
    return;
  }

  const raw = Number.parseInt(el.count.value, 10);
  if (!Number.isFinite(raw) || raw < 1 || raw > state.names.length) {
    showStatus(tt('errCount'), true);
    return;
  }

  if (state.tab === 'wheel') await runWheelPick(raw);
  else await runCardPick(raw);
}

async function runCardPick(count) {
  setBusy(true);
  clearResults({ keepCaption: true });
  el.resultList.textContent = '';
  renderDeck();
  setCaption(tt('stageShuffling'));
  await shuffleCards();

  let winners;
  try {
    winners = drawWinners(state.names, count);
  } catch {
    setBusy(false);
    showStatus(tt('errCount'), true);
    return;
  }

  for (let i = 0; i < winners.length; i += 1) {
    const name = winners[i];
    state.results.push(name);
    markWinnerCard(name, i + 1);
    flipCardFor(name);
    showVerdict(i + 1, name, 'pick');
    appendResultItem(name);
    await sleep(380);
  }
  dimLosingCards();
  finish(tt('drawNote', { total: state.names.length, n: state.results.length }));
}

async function runOrder() {
  setBusy(true);
  clearResults({ keepCaption: true });
  el.resultList.textContent = '';

  if (state.tab === 'wheel') {
    await runWheelOrder();
    return;
  }

  renderDeck();
  setCaption(tt('stageShuffling'));
  await shuffleCards();

  const order = pickOrder(state.names);
  const gap = Math.max(70, Math.min(220, 2400 / Math.max(order.length, 1)));
  for (let i = 0; i < order.length; i += 1) {
    const name = order[i];
    state.results.push(name);
    markWinnerCard(name, i + 1);
    flipCardFor(name);
    showVerdict(i + 1, name, 'rank');
    appendResultItem(name);
    if (i % 4 === 3) await sleep(gap);
  }
  dimLosingCards();
  finish(tt('orderNote', { n: state.results.length }));
}

async function runWheelPick(total) {
  if (!state.pending) {
    state.pending = {
      total,
      picked: [],
      candidates: state.names.map((name, index) => ({ name, index })),
    };
    state.results = [];
    el.resultList.textContent = '';
    el.verdict.hidden = true;
    updateResultMeta();
  }
  setBusy(true);
  setCaption(tt('stageSpinning'));

  const candidates = state.pending.candidates;
  wheel.resize();
  wheel.setItems(candidates.map((entry) => entry.name));
  const index = randomInt(candidates.length);
  await sleep(80);
  await wheel.spin(index);

  const winner = candidates.splice(index, 1)[0];
  state.pending.picked.push(winner);
  state.results.push(winner.name);
  wheel.setItems(candidates.map((entry) => entry.name));
  showVerdict(state.pending.picked.length, winner.name, 'pick');
  appendResultItem(winner.name);

  setBusy(false);
  const done = state.pending.picked.length;
  if (done >= state.pending.total) {
    state.pending = null;
    finish(tt('drawNote', { total: state.names.length, n: done }));
    el.draw.textContent = tt('drawAgain');
  } else {
    setCaption(tt('wheelPickNote', { done, total }));
    updateDrawButton();
  }
}

async function runWheelOrder() {
  const candidates = state.names.map((name, index) => ({ name, index }));
  wheel.resize();
  wheel.setItems(candidates.map((entry) => entry.name));
  setCaption(tt('stageSpinning'));
  const index = randomInt(candidates.length);
  await sleep(80);
  await wheel.spin(index);

  const first = candidates[index];
  const rest = shuffle(state.names.filter((_, i) => i !== first.index));
  state.results = [first.name, ...rest];
  showVerdict(1, first.name, 'rank');
  renderResultList();
  setBusy(false);
  finish(tt('wheelOrderNote'));
}

/* ── 복사·CSV·발표 ──────────────────────────────────── */

function legacyCopy(text) {
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.className = 'offscreen';
    document.body.append(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  } catch {
    return false;
  }
}

async function copyResult() {
  if (state.results.length === 0) return;
  const text = formatResultText(state.results);
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      showStatus(tt('copied'));
      return;
    }
    throw new Error('clipboard unavailable');
  } catch {
    if (legacyCopy(text)) showStatus(tt('copied'));
    else showStatus(tt('copyFailed'), true);
  }
}

function downloadCsv() {
  if (state.results.length === 0) return;
  const header = state.lang === 'en' ? ['No.', 'Name'] : ['순서', '이름'];
  const blob = new Blob([buildCsv(state.results, { header })], {
    type: 'text/csv;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = csvFileName();
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  showStatus(tt('csvSaved'));
}

function openPresentation() {
  if (state.results.length === 0) return;
  el.presentList.textContent = '';
  state.results.forEach((name, index) => {
    const item = document.createElement('li');
    const rankEl = document.createElement('span');
    rankEl.className = 'rank';
    rankEl.textContent = String(index + 1);
    const nameEl = document.createElement('span');
    nameEl.className = 'name';
    nameEl.textContent = name;
    item.append(rankEl, nameEl);
    el.presentList.append(item);
  });
  el.presentKicker.textContent = tt('presentTitle');
  el.presentTitle.textContent = state.mode === 'order' ? tt('presentOrder') : tt('presentWinners');
  el.overlay.hidden = false;
  document.body.classList.add('is-presenting');
  el.presentClose.focus();
  el.overlay.requestFullscreen?.().catch(() => {});
}

function closePresentation() {
  if (el.overlay.hidden) return;
  el.overlay.hidden = true;
  document.body.classList.remove('is-presenting');
  if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
  el.presentBtn.focus();
}

/* ── 이벤트 ─────────────────────────────────────────── */

el.language.addEventListener('click', () => {
  state.lang = state.lang === 'ko' ? 'en' : 'ko';
  applyStatic();
  el.nameNumber.textContent = String(state.names.length);
  el.nameUnit.textContent = state.lang === 'ko' ? '명' : state.names.length === 1 ? 'person' : 'people';
  el.countUnit.textContent = tt('pickUnit');
  updateResultMeta();
  updateDrawButton();
  refreshVerdict();
  if (!el.overlay.hidden) {
    el.presentKicker.textContent = tt('presentTitle');
    el.presentTitle.textContent = state.mode === 'order' ? tt('presentOrder') : tt('presentWinners');
  }
  if (!state.running && state.results.length === 0) {
    setCaption(state.tab === 'cards' ? tt('stageCardsEmpty') : tt('stageWheelEmpty'));
  }
  if (!state.running && state.results.length > 0) {
    setCaption(
      state.mode === 'order'
        ? tt('orderNote', { n: state.results.length })
        : tt('drawNote', { total: state.names.length, n: state.results.length }),
    );
  }
  showStatus('');
  if (state.tab === 'wheel') refreshWheel();
});

el.names.addEventListener('input', () => {
  syncNames();
  if (state.results.length === 0) {
    setCaption(state.tab === 'cards' ? tt('stageCardsEmpty') : tt('stageWheelEmpty'));
  }
});

el.dedupe.addEventListener('change', syncNames);

el.sample.addEventListener('click', () => {
  const sample = SAMPLE_NAMES[state.lang] || SAMPLE_NAMES.ko;
  el.names.value = sample.join('\n');
  syncNames();
  clearResults();
  showStatus(tt('sampleNote', { n: sample.length }));
});

el.clearNames.addEventListener('click', () => {
  el.names.value = '';
  syncNames();
  clearResults();
  el.names.focus();
});

el.tabCards.addEventListener('click', () => setTab('cards'));
el.tabWheel.addEventListener('click', () => setTab('wheel'));

document.querySelector('.tabs').addEventListener('keydown', (event) => {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  event.preventDefault();
  const next = state.tab === 'cards' ? 'wheel' : 'cards';
  setTab(next);
  (next === 'cards' ? el.tabCards : el.tabWheel).focus();
});

el.modeDraw.addEventListener('click', () => setMode('draw'));
el.modeOrder.addEventListener('click', () => setMode('order'));

el.draw.addEventListener('click', startDraw);
el.redraw.addEventListener('click', startDraw);
el.clearResults.addEventListener('click', () => clearResults());
el.copy.addEventListener('click', copyResult);
el.csv.addEventListener('click', downloadCsv);
el.presentBtn.addEventListener('click', openPresentation);
el.presentClose.addEventListener('click', closePresentation);
el.overlay.addEventListener('click', (event) => {
  if (event.target === el.overlay) closePresentation();
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closePresentation();
});

let resizeTimer = null;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (state.tab === 'wheel') {
      wheel.resize();
      refreshWheel();
    }
  }, 160);
});

/* ── 시작 ───────────────────────────────────────────── */

applyStatic();
syncNames();
updateResultMeta();
updateDrawButton();
setCaption(tt('stageCardsEmpty'));
if (state.tab === 'wheel') {
  wheel.resize();
  refreshWheel();
}
