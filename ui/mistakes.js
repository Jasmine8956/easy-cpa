// ui/mistakes.js — 错题本（M5）：知识点/科目/错因/1-3-7 天复习/已掌握（Task 8）
import store from '../store.js';
import ledger from '../ledger.js';

const MARKS = ['d1', 'd3', 'd7'];

// 纯逻辑
export function filterMistakes(mistakes, filter) {
  if (!filter || filter === 'all') return mistakes;
  if (filter === 'today') {
    const t = ledger.today();
    return mistakes.filter((m) => !m.mastered && m.nextReview === t);
  }
  return mistakes.filter((m) => m.subject === filter);
}

export function newMistake({ subject, point, reason, reviewMarks }) {
  const marks = reviewMarks && reviewMarks.length ? reviewMarks : MARKS;
  const next = nextReviewFrom(0, marks);
  return {
    id: 'm' + Date.now().toString(36),
    subject, point, reason,
    reviewMarks: marks,
    nextReview: next,
    mastered: false,
    ts: Date.now(),
  };
}

// 第 offset 次复习（0=首次）距今天数
export function nextReviewFrom(offset, marks) {
  const d = marks[offset] ? parseInt(marks[offset].slice(1), 10) : 1;
  return shiftISO(d);
}

function shiftISO(deltaDays) {
  const base = ledger.today();
  const dt = new Date(base + 'T00:00:00');
  dt.setDate(dt.getDate() + deltaDays);
  const p = (n) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}-${p(dt.getMonth() + 1)}-${p(dt.getDate())}`;
}

export function addMistake(m) {
  const all = store.get('mistakes', []);
  all.push(m);
  store.set('mistakes', all);
  ledger.addMistake();
}
export function toggleMastered(id) {
  const all = store.get('mistakes', []);
  const m = all.find((x) => x.id === id);
  if (!m) return;
  m.mastered = !m.mastered;
  store.set('mistakes', all);
}
export function removeMistake(id) {
  store.set('mistakes', store.get('mistakes', []).filter((x) => x.id !== id));
}

export function renderMistakes(el, now) {
  const mistakes = store.get('mistakes', []);
  const allowed = ledger.getExam().stage === 'comprehensive' ? ['comp'] : ledger.subjectSets.professional;
  const labels = ledger.subjectLabels;

  el.innerHTML = `
    <h3>错题本 <span class="num">${mistakes.filter((m) => !m.mastered).length} 待掌握</span></h3>
    <div class="mistake-filters">
      <button class="chip is-active" data-filter="all">全部</button>
      <button class="chip" data-filter="today">今日到期</button>
      ${allowed.map((k) => `<button class="chip" data-filter="${k}">${labels[k] || k}</button>`).join('')}
    </div>
    <form class="mistake-form" id="mistake-form">
      <input type="text" name="point" placeholder="知识点 / 题目" required>
      <input type="text" name="reason" placeholder="错因（选填）">
      <select name="subject">${allowed.map((k) => `<option value="${k}">${labels[k] || k}</option>`).join('')}</select>
      <button class="btn btn-primary" type="submit">添加</button>
    </form>
    <ul class="mistake-list" id="mistake-list"></ul>
  `;

  const list = el.querySelector('#mistake-list');
  function paint(filter) {
    const shown = filterMistakes(mistakes, filter);
    list.innerHTML = shown.length ? shown.map((m) => `
      <li class="mistake ${m.mastered ? 'is-mastered' : ''}">
        <div class="mistake-main">
          <span class="tag">${labels[m.subject] || m.subject}</span>
          <b>${m.point}</b>
          ${m.reason ? `<span class="mistake-reason">${m.reason}</span>` : ''}
        </div>
        <div class="mistake-actions">
          <button data-master="${m.id}">${m.mastered ? '重新打开' : '已掌握 ✓'}</button>
          <button data-rm="${m.id}">×</button>
        </div>
      </li>`).join('') : '<li class="empty">暂无错题。</li>';
    list.querySelectorAll('[data-master]').forEach((b) => b.addEventListener('click', () => {
      toggleMastered(b.dataset.master);
      el.querySelectorAll('.mistake-filters .chip.is-active')[0]?.click();
    }));
    list.querySelectorAll('[data-rm]').forEach((b) => b.addEventListener('click', () => {
      removeMistake(b.dataset.rm);
      el.querySelectorAll('.mistake-filters .chip.is-active')[0]?.click();
    }));
  }

  el.querySelectorAll('.mistake-filters .chip').forEach((c) => c.addEventListener('click', () => {
    el.querySelectorAll('.mistake-filters .chip').forEach((x) => x.classList.remove('is-active'));
    c.classList.add('is-active');
    paint(c.dataset.filter);
  }));

  el.querySelector('#mistake-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    addMistake(newMistake({ subject: f.get('subject'), point: f.get('point'), reason: f.get('reason') }));
    e.target.reset();
    const active = el.querySelector('.mistake-filters .chip.is-active');
    if (active) active.click();
  });

  paint('all');
}

export default { renderMistakes, filterMistakes, newMistake, addMistake, toggleMastered, removeMistake, nextReviewFrom };
