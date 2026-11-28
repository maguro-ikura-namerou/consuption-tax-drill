'use strict';

// 消費税法 5問ドリル
// 問題データ（questions.json）と学習履歴（localStorage）は分離して扱う。

const STORAGE_KEY = 'ctd_history_v1';
const SCHEMA = 1;
const SESSION_SIZE = 5;
const EXCLUDED_STATUS = ['excluded'];

const CONF_LABEL = { understood: '理解できた', unsure: '迷った', not_understood: '理解できなかった' };
const EXAM_STATUS_LABEL = {
  verified_2027: '2027年度：確認済',
  provisional_2027: '2027年度：暫定',
  needs_update: '2027年度：要更新',
  excluded: '2027年度：除外'
};

let questions = [];
let store = null;
let session = null;
let storageOk = true;

const $ = (id) => document.getElementById(id);

// ---------- 日付 ----------
function todayStr(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
function addDays(dateStr, days) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return todayStr(new Date(y, m - 1, d + days));
}
function formatDate(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return `${m}月${d}日`;
}

// ---------- 学習履歴 ----------
function emptyHistory() {
  return { schema: SCHEMA, items: {}, studyDates: [], today: emptyToday() };
}

// 当日回答履歴：問題文・選択肢・解説は保存せず、questionIdで questions.json から引く
function emptyToday(date = todayStr()) {
  return { date, ids: [], answers: [] };
}

function validAnswer(a, date) {
  return a && a.date === date && typeof a.questionId === 'string' &&
    Number.isInteger(a.selectedAnswerIndex) && typeof a.isCorrect === 'boolean' &&
    typeof a.confidence === 'string' && typeof a.answeredAt === 'string';
}

function loadHistory() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyHistory();
    return normalizeHistory(JSON.parse(raw));
  } catch (e) {
    storageOk = false;
    return emptyHistory();
  }
}

function normalizeHistory(h) {
  if (!h || typeof h !== 'object' || h.schema !== SCHEMA || typeof h.items !== 'object' || h.items === null) {
    throw new Error('学習履歴の形式が正しくありません。');
  }
  const out = emptyHistory();
  out.items = h.items;
  out.studyDates = Array.isArray(h.studyDates) ? h.studyDates.filter((s) => typeof s === 'string') : [];
  const t = todayStr();
  if (h.today && h.today.date === t && Array.isArray(h.today.ids)) {
    out.today = {
      date: t,
      ids: h.today.ids.filter((id) => typeof id === 'string'),
      answers: Array.isArray(h.today.answers) ? h.today.answers.filter((a) => validAnswer(a, t)) : []
    };
  }
  return out;
}

function saveHistory() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    storageOk = true;
  } catch (e) {
    storageOk = false;
  }
}

function rollToday() {
  const t = todayStr();
  if (!store.today || store.today.date !== t) store.today = emptyToday(t);
  if (!Array.isArray(store.today.answers)) store.today.answers = [];
}

// 回答結果から次回復習日を決める
function nextInterval(entry, correct, confidence) {
  if (!correct) return 1;
  if (confidence !== 'understood') return 2;
  if (entry.streak >= 4) return 30;
  if (entry.streak === 3) return 14;
  if (entry.streak === 2) return 7;
  return 3;
}

function recordAnswer(q, correct, confidence, selectedIndex) {
  const t = todayStr();
  const e = store.items[q.id] || {
    attempts: 0, correctCount: 0, wrongCount: 0, streak: 0,
    confidence: null, lastAnswered: null, nextReview: null, masteryLevel: 0,
    lastResult: null, qVersion: q.version
  };
  e.attempts += 1;
  if (correct) { e.correctCount += 1; e.streak += 1; } else { e.wrongCount += 1; e.streak = 0; }
  e.confidence = confidence;
  e.lastResult = correct ? 'correct' : 'wrong';
  e.lastAnswered = t;
  e.nextReview = addDays(t, nextInterval(e, correct, confidence));
  e.masteryLevel = !correct ? 0 : (confidence === 'understood' ? Math.min(e.streak, 4) : 1);
  e.qVersion = q.version;
  store.items[q.id] = e;

  rollToday();
  if (!store.today.ids.includes(q.id)) store.today.ids.push(q.id);
  // その日の最初の回答だけを記録（問題文・解説は保存しない）
  if (Number.isInteger(selectedIndex) && !store.today.answers.some((a) => a.questionId === q.id)) {
    store.today.answers.push({
      date: t,
      questionId: q.id,
      selectedAnswerIndex: selectedIndex,
      isCorrect: correct,
      confidence,
      answeredAt: new Date().toISOString()
    });
  }
  if (!store.studyDates.includes(t)) store.studyDates.push(t);
  store.studyDates = store.studyDates.sort().slice(-400);
  saveHistory();
  return e;
}

// ---------- 出題選択 ----------
function activeQuestions() {
  return questions.filter((q) => q.status === 'active' && !EXCLUDED_STATUS.includes(q.examYearStatus));
}

// 1:復習日到来 2:前回不正解 3:迷った 4:未学習 5:習熟
function bucketOf(q, t) {
  const e = store.items[q.id];
  if (!e) return 4;
  if (e.nextReview && e.nextReview <= t) return 1;
  if (e.lastResult === 'wrong') return 2;
  if (e.confidence && e.confidence !== 'understood') return 3;
  return 5;
}

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function eligibleToday() {
  rollToday();
  const done = new Set(store.today.ids);
  return activeQuestions().filter((q) => !done.has(q.id));
}

function pickSession() {
  const t = todayStr();
  const ranked = shuffle(eligibleToday()).map((q) => {
    const e = store.items[q.id];
    const b = bucketOf(q, t);
    // 同じ区分内では、前回不正解 → 復習日の早い順（同順位はシャッフル順）
    const wrongFirst = e && e.lastResult === 'wrong' ? 0 : 1;
    return { q, b, wrongFirst, due: (e && e.nextReview) || '' };
  });
  ranked.sort((x, y) => x.b - y.b || x.wrongFirst - y.wrongFirst || (x.due < y.due ? -1 : x.due > y.due ? 1 : 0));
  return ranked.slice(0, SESSION_SIZE).map((r) => r.q);
}

// 4択は正解位置が偏らないよう、正解を置く位置を順番に割り当てる
function buildPresentation(list) {
  let slots = shuffle([0, 1, 2, 3]);
  let k = 0;
  return list.map((q) => {
    const order = q.choices.map((_, i) => i);
    if (q.questionType === 'multiple_choice') {
      if (k >= slots.length) { slots = shuffle([0, 1, 2, 3]); k = 0; }
      const target = slots[k++];
      const others = shuffle(order.filter((i) => i !== q.answerIndex));
      others.splice(target, 0, q.answerIndex);
      return { q, order: others };
    }
    return { q, order }; // 2択・○×は表示順固定（正解位置はデータ側で分散）
  });
}

// ---------- 集計 ----------
function homeStats() {
  const t = todayStr();
  const act = activeQuestions();
  rollToday();
  const done = new Set(store.today.ids);
  const review = act.filter((q) => {
    const e = store.items[q.id];
    return e && e.nextReview && e.nextReview <= t && !done.has(q.id);
  }).length;
  const fresh = act.filter((q) => !store.items[q.id]).length;
  const todayCount = Math.min(SESSION_SIZE, act.length - [...done].filter((id) => act.some((q) => q.id === id)).length);
  const answers = todayAnswers();
  const completed = answers.length > 0 && (answers.length >= SESSION_SIZE || todayCount <= 0);
  return {
    review, fresh, todayCount: Math.max(0, todayCount), doneCount: done.size, total: act.length,
    completed, todayAnswered: answers.length, todayCorrect: answers.filter((a) => a.isCorrect).length
  };
}

// 今日（端末の日付）に回答した記録だけを返す。前日分は表示しない。
function todayAnswers() {
  rollToday();
  const t = todayStr();
  return store.today.answers.filter((a) => a.date === t);
}

function studyStreak() {
  const set = new Set(store.studyDates);
  let d = todayStr();
  if (!set.has(d)) d = addDays(d, -1);
  let n = 0;
  while (set.has(d)) { n += 1; d = addDays(d, -1); }
  return n;
}

// ---------- 画面 ----------
function show(id) {
  ['screen-home', 'screen-quiz', 'screen-result', 'screen-review', 'screen-error'].forEach((s) => { $(s).hidden = s !== id; });
  window.scrollTo(0, 0);
}

function setMessage(text, isError = false) {
  const m = $('home-message');
  m.textContent = text;
  m.classList.toggle('error', isError);
}

function renderHome() {
  const s = homeStats();
  $('stat-today').textContent = `${s.todayCount}問`;
  $('stat-review').textContent = `${s.review}問`;
  $('stat-new').textContent = `${s.fresh}問`;
  $('stat-streak').textContent = `${studyStreak()}日`;
  $('today-info').textContent = `全${s.total}問中、今日回答済み ${s.doneCount}問`;
  $('today-done').hidden = !s.completed;
  if (s.completed) $('today-correct').textContent = `今日の正解数 ${s.todayCorrect} / ${s.todayAnswered}問`;
  const btn = $('btn-start');
  btn.classList.toggle('btn-primary', !s.completed);
  if (s.todayCount === 0) {
    btn.disabled = true;
    btn.textContent = '今日の問題はすべて回答済みです';
  } else {
    btn.disabled = false;
    btn.textContent = s.doneCount > 0 ? `続けて${s.todayCount}問を開始` : '今日の5問を開始';
  }
  if (!storageOk) setMessage('この環境ではlocalStorageを利用できないため、学習履歴は保存されません。', true);
  show('screen-home');
}

function startSession() {
  const list = pickSession();
  if (list.length === 0) { renderHome(); return; }
  session = { items: buildPresentation(list), index: 0, results: [] };
  renderQuestion();
}

function renderQuestion() {
  const { q, order } = session.items[session.index];
  session.answered = false;
  session.confidence = null;

  $('q-progress').textContent = `${session.index + 1} / ${session.items.length}`;
  $('q-status').textContent = EXAM_STATUS_LABEL[q.examYearStatus] || q.examYearStatus || '';
  $('q-category').textContent = `${q.category} ＞ ${q.subCategory}`;
  $('q-text').textContent = q.question;

  const box = $('q-choices');
  box.textContent = '';
  box.classList.toggle('tf', q.questionType === 'true_false');
  order.forEach((ci, pos) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn choice';
    b.dataset.choice = String(ci);
    if (q.questionType === 'true_false') {
      b.textContent = q.choices[ci];
      b.setAttribute('aria-label', q.choices[ci] === '○' ? '○（正しい）' : '×（誤り）');
    } else {
      const num = document.createElement('span');
      num.className = 'num';
      num.textContent = `${pos + 1}.`;
      b.append(num, document.createTextNode(q.choices[ci]));
    }
    b.addEventListener('click', () => answer(ci));
    box.appendChild(b);
  });

  $('q-feedback').hidden = true;
  document.querySelectorAll('.conf').forEach((c) => c.setAttribute('aria-pressed', 'false'));
  $('btn-next').disabled = true;
  $('btn-next').textContent = session.index === session.items.length - 1 ? '結果を見る' : '次へ';
  show('screen-quiz');
}

function answer(ci) {
  if (session.answered) return;
  session.answered = true;
  const { q } = session.items[session.index];
  const correct = ci === q.answerIndex;
  session.current = { q, correct, selected: ci };

  document.querySelectorAll('#q-choices .choice').forEach((b) => {
    const idx = Number(b.dataset.choice);
    b.disabled = true;
    if (idx === q.answerIndex) b.classList.add('correct');
    else if (idx === ci) b.classList.add('wrong');
  });

  const judge = $('q-judge');
  judge.textContent = correct ? '正解' : '不正解';
  judge.className = `judge ${correct ? 'ok' : 'ng'}`;
  const ans = q.choices[q.answerIndex];
  $('q-answer').textContent = q.questionType === 'true_false' ? (ans === '○' ? '○（正しい）' : '×（誤り）') : ans;
  $('q-explanation').textContent = q.explanation;
  $('q-source').textContent = q.sourceTitle;
  $('q-location').textContent = q.sourceLocation;
  $('q-legal').textContent = (q.legalBasis || []).join('、');
  $('q-feedback').hidden = false;
  $('q-feedback').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function chooseConfidence(conf) {
  if (!session || !session.answered) return;
  session.confidence = conf;
  document.querySelectorAll('.conf').forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.conf === conf)));
  $('btn-next').disabled = false;
}

function next() {
  if (!session.answered || !session.confidence) return;
  const { q, correct, selected } = session.current;
  const entry = recordAnswer(q, correct, session.confidence, selected);
  session.results.push({ q, correct, confidence: session.confidence, nextReview: entry.nextReview });
  session.index += 1;
  if (session.index < session.items.length) renderQuestion();
  else renderResult();
}

function renderResult() {
  const r = session.results;
  $('r-correct').textContent = `${r.filter((x) => x.correct).length}問`;
  $('r-wrong').textContent = `${r.filter((x) => !x.correct).length}問`;
  $('r-unsure').textContent = `${r.filter((x) => x.confidence === 'unsure').length}問`;

  const topics = $('r-topics');
  topics.textContent = '';
  const wrong = r.filter((x) => !x.correct);
  if (wrong.length === 0) {
    const li = document.createElement('li');
    li.className = 'none';
    li.textContent = 'なし（全問正解）';
    topics.appendChild(li);
  } else {
    wrong.forEach((x) => {
      const li = document.createElement('li');
      li.textContent = `${x.q.category}：${x.q.topic}`;
      topics.appendChild(li);
    });
  }

  const sch = $('r-schedule');
  sch.textContent = '';
  r.slice().sort((a, b) => (a.nextReview < b.nextReview ? -1 : 1)).forEach((x) => {
    const li = document.createElement('li');
    li.textContent = `${formatDate(x.nextReview)}　${x.q.topic}（${x.correct ? '正解' : '不正解'}・${CONF_LABEL[x.confidence]}）`;
    sch.appendChild(li);
  });
  session = null;
  show('screen-result');
}

// ---------- 今日の解説（閲覧専用：学習履歴は一切変更しない） ----------
const REVIEW_FILTERS = {
  all: () => true,
  wrong: (a) => !a.isCorrect,
  unsure: (a) => a.confidence === 'unsure'
};

function choiceText(q, i) {
  const c = q.choices[i];
  if (q.questionType === 'true_false') return c === '○' ? '○（正しい）' : '×（誤り）';
  return c;
}

function el(tag, className, text) {
  const n = document.createElement(tag);
  if (className) n.className = className;
  if (text !== undefined) n.textContent = text;
  return n;
}

function infoRow(label, value) {
  const p = el('p', 'row');
  p.append(el('span', 'label', label), el('span', 'value', value));
  return p;
}

function reviewCard(a, no) {
  const card = el('article', `review-card ${a.isCorrect ? 'is-ok' : 'is-ng'}`);
  const q = questions.find((x) => x.id === a.questionId);
  const head = el('div', 'review-head');
  head.append(el('span', 'review-no', `問題${no}`), el('span', `judge-tag ${a.isCorrect ? 'ok' : 'ng'}`, a.isCorrect ? '正解' : '不正解'));
  card.appendChild(head);
  if (!q) {
    card.appendChild(el('p', 'muted', `この問題（${a.questionId}）は現在の問題データにないため表示できません。`));
    return card;
  }
  card.appendChild(el('p', 'category', `${q.category} ＞ ${q.subCategory}`));
  card.appendChild(el('p', 'review-question', q.question));

  const list = el('ul', `review-choices${q.questionType === 'true_false' ? ' tf' : ''}`);
  q.choices.forEach((_, i) => {
    const isAns = i === q.answerIndex;
    const isMine = i === a.selectedAnswerIndex;
    const li = el('li', `review-choice${isAns ? ' correct' : ''}${isMine && !isAns ? ' wrong' : ''}`);
    li.appendChild(el('span', 'choice-text', choiceText(q, i)));
    const tags = el('span', 'tags');
    if (isMine) tags.appendChild(el('span', `tag ${isAns ? 'tag-ok' : 'tag-ng'}`, 'あなたの回答'));
    if (isAns) tags.appendChild(el('span', 'tag tag-ok', '正解'));
    li.appendChild(tags);
    list.appendChild(li);
  });
  card.appendChild(list);

  const sum = el('div', 'review-summary');
  if (a.isCorrect) {
    sum.appendChild(infoRow('結果', `あなたの回答「${choiceText(q, a.selectedAnswerIndex)}」は正答です`));
  } else {
    sum.appendChild(infoRow('あなたの回答', choiceText(q, a.selectedAnswerIndex)));
    sum.appendChild(infoRow('正解', choiceText(q, q.answerIndex)));
  }
  sum.appendChild(infoRow('自信度', CONF_LABEL[a.confidence] || a.confidence));
  card.appendChild(sum);

  card.appendChild(el('p', 'explanation', q.explanation));
  const src = el('div', 'source');
  src.append(
    infoRow('根拠資料', q.sourceTitle),
    infoRow('該当箇所', q.sourceLocation),
    infoRow('法令等', (q.legalBasis || []).join('、'))
  );
  card.appendChild(src);
  return card;
}

function renderReview(filter = 'all') {
  const all = todayAnswers(); // 読み取りのみ。saveHistory() は呼ばない
  const counts = { all: all.length, wrong: all.filter(REVIEW_FILTERS.wrong).length, unsure: all.filter(REVIEW_FILTERS.unsure).length };
  document.querySelectorAll('.review-filter').forEach((b) => {
    const f = b.dataset.filter;
    b.setAttribute('aria-pressed', String(f === filter));
    b.textContent = `${b.dataset.label}（${counts[f]}）`;
  });
  const box = $('review-list');
  box.textContent = '';
  const shown = all.map((a, i) => ({ a, no: i + 1 })).filter(({ a }) => REVIEW_FILTERS[filter](a));
  if (shown.length === 0) {
    box.appendChild(el('p', 'empty', '該当する問題はありません'));
  } else {
    shown.forEach(({ a, no }) => box.appendChild(reviewCard(a, no)));
  }
  $('review-date').textContent = `${formatDate(todayStr())}に回答した問題`;
  show('screen-review');
}

// ---------- バックアップ／復元／初期化 ----------
function backup() {
  const payload = { app: 'consumption-tax-drill', schema: SCHEMA, exportedAt: new Date().toISOString(), history: store };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `consumption-tax-drill-backup-${todayStr().replace(/-/g, '')}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  setMessage('学習履歴をJSONファイルとしてダウンロードしました。');
}

function restoreFromFile(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(String(reader.result));
      if (!data || data.app !== 'consumption-tax-drill') throw new Error('このアプリのバックアップファイルではありません。');
      const restored = normalizeHistory(data.history);
      const count = Object.keys(restored.items).length;
      if (!window.confirm(`バックアップ（${count}問分の履歴）で現在の学習履歴を置き換えます。よろしいですか？`)) return;
      store = restored;
      saveHistory();
      renderHome();
      setMessage(`学習履歴を復元しました（${count}問分）。`);
    } catch (e) {
      setMessage(`復元できませんでした：${e.message}`, true);
    }
  };
  reader.onerror = () => setMessage('ファイルを読み込めませんでした。', true);
  reader.readAsText(file);
}

function resetHistory() {
  if (!window.confirm('学習履歴をすべて削除します。元に戻せません。先にバックアップすることをおすすめします。削除しますか？')) return;
  store = emptyHistory();
  saveHistory();
  renderHome();
  setMessage('学習履歴を初期化しました。');
}

// ---------- 起動 ----------
async function init() {
  $('btn-start').addEventListener('click', startSession);
  $('btn-next').addEventListener('click', next);
  $('btn-home').addEventListener('click', renderHome);
  $('btn-result-review').addEventListener('click', () => renderReview('all'));
  $('btn-home-review').addEventListener('click', () => renderReview('all'));
  $('btn-review-home').addEventListener('click', renderHome);
  $('btn-review-home-bottom').addEventListener('click', renderHome);
  document.querySelectorAll('.review-filter').forEach((b) => b.addEventListener('click', () => renderReview(b.dataset.filter)));
  $('btn-backup').addEventListener('click', backup);
  $('btn-restore').addEventListener('click', () => $('file-restore').click());
  $('file-restore').addEventListener('change', (ev) => {
    const f = ev.target.files && ev.target.files[0];
    if (f) restoreFromFile(f);
    ev.target.value = '';
  });
  $('btn-reset').addEventListener('click', resetHistory);
  document.querySelectorAll('.conf').forEach((c) => c.addEventListener('click', () => chooseConfidence(c.dataset.conf)));

  store = loadHistory();
  try {
    const res = await fetch('questions.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!Array.isArray(data)) throw new Error('questions.jsonの形式が正しくありません。');
    questions = data;
  } catch (e) {
    $('error-text').textContent =
      `問題データ（questions.json）を読み込めませんでした（${e.message}）。` +
      'HTMLファイルを直接開いた場合は読み込めません。GitHub PagesまたはローカルのWebサーバー経由で開いてください。';
    show('screen-error');
    return;
  }
  renderHome();
}

document.addEventListener('DOMContentLoaded', init);
