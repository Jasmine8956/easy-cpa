// ui/review.js — 每日复盘（M7）：情绪选择器 + 三问 + 0–10 自评，按天存档（Task 6）
// emoji 仅允许出现在此处（spec §3）
import store from '../store.js';
import ledger from '../ledger.js';

export const MOODS = [
  { key: 'low', emoji: '😮‍💨', label: '低迷' },
  { key: 'normal', emoji: '😐', label: '普通' },
  { key: 'good', emoji: '🙂', label: '不错' },
  { key: 'great', emoji: '🔥', label: '高效' },
  { key: 'peak', emoji: '⚡', label: '极佳' },
];

export const QUESTIONS = [
  { key: 'best', label: '今天完成得最好的一件事' },
  { key: 'block', label: '今天卡住我的问题' },
  { key: 'plan', label: '明天最重要的一件事' },
];

// 纯逻辑
export function moodLabel(key) {
  const m = MOODS.find((x) => x.key === key);
  return m ? m.label : '';
}

function archiveKey(dateISO) { return 'review-' + dateISO; }

export function saveReview(dateISO, review) {
  store.set(archiveKey(dateISO), review);
  if (review.mood) ledger.setMood(review.mood, dateISO);
  if (review.score !== undefined && review.score !== null) ledger.setScore(review.score, dateISO);
}
export function loadReview(dateISO) {
  return store.get(archiveKey(dateISO), { mood: null, best: '', block: '', plan: '', score: 5 });
}

export function renderReview(el, now) {
  const dateISO = ledger.today(now);
  const r = loadReview(dateISO);

  el.innerHTML = `
    <h3>每日复盘</h3>
    <div class="moods" role="radiogroup" aria-label="今日状态">
      ${MOODS.map((m) => `<button class="mood ${r.mood === m.key ? 'is-active' : ''}" data-mood="${m.key}" role="radio" aria-checked="${r.mood === m.key}"><span aria-hidden="true">${m.emoji}</span>${m.label}</button>`).join('')}
    </div>
    <div class="review-q">
      ${QUESTIONS.map((q, i) => `
        <label class="q">
          <span>${q.label}</span>
          <textarea data-q="${q.key}" rows="2">${r[q.key] || ''}</textarea>
        </label>`).join('')}
    </div>
    <label class="score">
      <span>今日自评 <b class="num" id="score-num">${r.score}</b> / 10</span>
      <input type="range" min="0" max="10" value="${r.score}" id="score" aria-label="今日自评">
    </label>
    <button class="btn btn-primary" id="save-review">保存今日复盘</button>
  `;

  el.querySelectorAll('[data-mood]').forEach((b) => b.addEventListener('click', () => {
    el.querySelectorAll('[data-mood]').forEach((x) => { x.classList.remove('is-active'); x.setAttribute('aria-checked', 'false'); });
    b.classList.add('is-active');
    b.setAttribute('aria-checked', 'true');
  }));

  const score = el.querySelector('#score');
  score.addEventListener('input', () => { el.querySelector('#score-num').textContent = score.value; });

  el.querySelector('#save-review').addEventListener('click', () => {
    const cur = loadReview(dateISO);
    const active = el.querySelector('[data-mood].is-active');
    saveReview(dateISO, {
      mood: active ? active.dataset.mood : null,
      best: el.querySelector('[data-q="best"]').value,
      block: el.querySelector('[data-q="block"]').value,
      plan: el.querySelector('[data-q="plan"]').value,
      score: Number(score.value),
    });
    el.querySelector('#save-review').textContent = '已保存 ✓';
    setTimeout(() => { el.querySelector('#save-review').textContent = '保存今日复盘'; }, 1500);
  });
}
