// ui/today.js — "今日"页组装：问候/日期/倒计时/连击 + 待复习入口 + 各卡片（Task 6）
import ledger from '../ledger.js';
import stats from '../stats.js';
import badges from '../badges.js';
import { renderPlan } from './plan.js';
import { renderReview } from './review.js';

// 纯逻辑（可单测，Task 6 smoke 用）
export function greetingFor(hour) {
  if (hour < 6) return ['凌晨好', '夜深了，今天也走得很稳。'];
  if (hour < 12) return ['上午好', '趁脑子清醒，先啃最难的。'];
  if (hour < 18) return ['下午好', '今天也要稳稳向前。'];
  return ['晚上好', '把今天的努力，沉淀成底气。'];
}

export function countdownDays(targetISO, todayISO) {
  const t = new Date(targetISO + 'T00:00:00');
  const d = new Date(todayISO + 'T00:00:00');
  return Math.max(0, Math.round((t - d) / 86400000));
}

export function todaySectionHTML(now, dueTodayCount, streak, countdown) {
  const [greet, sub] = greetingFor(now.getHours());
  return `
    <div class="card today-head">
      <h2 class="greet">${greet}，稳住节奏。</h2>
      <p class="greet-sub">${sub}</p>
      <div class="meta">
        <span>今天 ${now.getMonth() + 1} 月 ${now.getDate()} 日</span>
        <span class="num">距考试 ${countdown} 天</span>
        <span class="num">已连续打卡 ${streak} 天</span>
      </div>
      ${dueTodayCount > 0 ? `<button class="btn" data-act="due">今日待复习 ${dueTodayCount} 条 →</button>` : ''}
    </div>
  `;
}

export function mount(rootEl, now = new Date()) {
  const exam = ledger.getExam();
  const dueTodayCount = stats.dueToday(null, now);
  const streak = ledger.streakDays();
  const countdown = countdownDays(exam.targetDate, ledger.today(now));

  rootEl.innerHTML = `
    ${todaySectionHTML(now, dueTodayCount, streak, countdown)}
    <div class="two-col">
      <div class="card" id="plan-card"></div>
      <div class="card timer-card" id="timer-card"></div>
    </div>
    <div class="card" id="subjects-card"></div>
    <div class="two-col">
      <div class="card" id="notes-card"></div>
      <div class="card" id="review-card"></div>
    </div>
  `;

  renderPlan(document.getElementById('plan-card'), now);
  renderReview(document.getElementById('review-card'), now);

  // 计时器 / 科目 / 随手记 由 Task 7/8 挂到这些 id 节点
  const hooks = {
    timer: document.getElementById('timer-card'),
    subjects: document.getElementById('subjects-card'),
    notes: document.getElementById('notes-card'),
  };
  rootEl.__hooks = hooks;

  // 徽章解锁提示
  const neu = badges.newlyUnlocked();
  if (neu.length) {
    const b = badges.list().find((x) => x.id === neu[0]);
    const t = document.createElement('div');
    t.className = 'toast';
    t.textContent = '解锁徽章：' + b.title;
    rootEl.appendChild(t);
    setTimeout(() => t.remove(), 3000);
  }

  // 待复习跳转
  const due = rootEl.querySelector('[data-act="due"]');
  if (due) due.addEventListener('click', () => { location.hash = '#mistakes'; });
}

export default { mount, greetingFor, countdownDays };
