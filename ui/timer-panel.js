// ui/timer-panel.js — 专注计时环形面板（Task 7）
import timer from '../timer.js';
import store from '../store.js';
import ledger, { SUBJECTS, SUBJECT_LABELS } from '../ledger.js';

function fmt(sec) {
  sec = Math.max(0, sec);
  const m = Math.floor(sec / 60), s = sec % 60;
  return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
}

export function renderTimerPanel(el, now) {
  const exam = ledger.getExam();
  const stage = exam.stage;
  const allowed = SUBJECTS[stage] || SUBJECTS.professional;
  const timers = exam.timers || timer.presets;

  // 中断补记提示（§12-2）
  const interrupted = timer.interruptedMinutes();

  el.innerHTML = `
    ${interrupted > 0 ? `<div class="timer-notice">检测到上次计时中断 ${interrupted} 分钟
      <button class="btn" data-recover>补记</button>
      <button class="btn btn-ghost" data-discard>放弃</button></div>` : ''}
    <h3>专注计时</h3>
    <div class="timer-face">
      <svg width="120" height="120" viewBox="0 0 120 120" aria-hidden="true">
        <circle cx="60" cy="60" r="52" fill="none" stroke="var(--accent-soft)" stroke-width="6"/>
        <circle id="timer-ring" cx="60" cy="60" r="52" fill="none" stroke="var(--accent)" stroke-width="6"
          stroke-linecap="round" stroke-dasharray="${(2 * Math.PI * 52).toFixed(1)}" stroke-dashoffset="0"
          transform="rotate(-90 60 60)" style="transition:stroke-dashoffset var(--motion) ease-out"/>
      </svg>
      <div id="timer-display" class="num">--:--</div>
      <select id="timer-subject" aria-label="科目">
        ${allowed.map((k) => `<option value="${k}">${SUBJECT_LABELS[k] || k}</option>`).join('')}
      </select>
      <div class="timer-presets" id="timer-presets">
        ${timers.map((m) => `<button class="chip" data-min="${m}">${m} min</button>`).join('')}
      </div>
      <div class="timer-actions">
        <button class="btn btn-primary" id="timer-start">开始</button>
        <button class="btn" id="timer-stop">结束</button>
      </div>
    </div>
  `;

  const rec = el.querySelector('[data-recover]');
  if (rec) rec.addEventListener('click', () => {
    const m = timer.recoverInterrupted();
    renderTimerPanel(el, now);
    const t = document.createElement('div');
    t.className = 'timer-done';
    t.textContent = m > 0 ? `已补记 ${m} 分钟` : '无计时';
    el.appendChild(t);
    setTimeout(() => t.remove(), 1600);
  });
  // "放弃"：只清理未结算的会话，不写账本（I1）
  const disc = el.querySelector('[data-discard]');
  if (disc) disc.addEventListener('click', () => {
    store.remove('timer');
    renderTimerPanel(el, now);
  });

  let running = false, deadline = 0, totalSec = 0, tick = null;
  const display = el.querySelector('#timer-display');
  const ring = el.querySelector('#timer-ring');
  const c = 2 * Math.PI * 52;

  function paint(secLeft) {
    display.textContent = fmt(secLeft);
    const done = totalSec ? (totalSec - secLeft) / totalSec : 0;
    ring.setAttribute('stroke-dashoffset', (c * (1 - done)).toFixed(1));
  }

  el.querySelectorAll('#timer-presets .chip').forEach((ch) => ch.addEventListener('click', () => {
    el.querySelectorAll('#timer-presets .chip').forEach((x) => x.classList.remove('is-active'));
    ch.classList.add('is-active');
    totalSec = Number(ch.dataset.min) * 60;
    paint(totalSec);
  }));
  el.querySelector('#timer-presets .chip')?.classList.add('is-active');
  totalSec = Number(el.querySelector('#timer-presets .chip').dataset.min) * 60;
  paint(totalSec);

  el.querySelector('#timer-start').addEventListener('click', () => {
    if (running) return;
    const min = Number(el.querySelector('#timer-presets .chip.is-active')?.dataset.min || 25);
    const subjectKey = el.querySelector('#timer-subject').value;
    timer.start({ minutes: min, subjectKey, stage });
    running = true;
    totalSec = min * 60;
    deadline = Date.now() + totalSec * 1000;
    tick = setInterval(() => {
      const left = Math.round((deadline - Date.now()) / 1000);
      if (left <= 0) {
        clearInterval(tick); tick = null; running = false;
        const m = timer.stop();
        paint(0);
        display.textContent = '✓ 完成';
        el.insertAdjacentHTML('beforeend', `<div class="timer-done">已记录 ${m} 分钟（${SUBJECT_LABELS[subjectKey] || subjectKey}）</div>`);
        setTimeout(() => { el.querySelector('.timer-done')?.remove(); }, 2500);
      } else {
        paint(left);
      }
    }, 1000);
  });

  el.querySelector('#timer-stop').addEventListener('click', () => {
    if (tick) { clearInterval(tick); tick = null; }
    const m = timer.stop();
    running = false;
    paint(totalSec);
    el.insertAdjacentHTML('beforeend', `<div class="timer-done">结束，记录 ${m} 分钟</div>`);
    setTimeout(() => { el.querySelector('.timer-done')?.remove(); }, 2000);
  });
}
