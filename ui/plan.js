// ui/plan.js — 今日计划（M2）：添加/勾选/删除 + tab + 环形进度 + 预计投入（Task 6）
import store from '../store.js';
import ledger, { SUBJECTS, SUBJECT_LABELS } from '../ledger.js';

export const TABS = ['all', 'pending', 'done'];

// 纯逻辑
export function filterTasks(tasks, tab) {
  if (tab === 'pending') return tasks.filter((t) => !t.done);
  if (tab === 'done') return tasks.filter((t) => t.done);
  return tasks;
}
export function planStats(tasks) {
  const total = tasks.length;
  const done = tasks.filter((t) => t.done).length;
  const minutes = tasks.reduce((s, t) => s + (t.min || 0), 0);
  return { total, done, minutes, pct: total ? done / total : 0 };
}

let idSeq = 1;
export function newTask({ text, min = 30, subject = null, stage = 'professional' }) {
  return { id: 't' + Date.now().toString(36) + (idSeq++), text, done: false, min, subject, stage, ts: Date.now() };
}
export function addTask(task) {
  const tasks = store.get('tasks', []);
  tasks.push(task);
  store.set('tasks', tasks);
}
export function toggleTask(id) {
  const tasks = store.get('tasks', []);
  const t = tasks.find((x) => x.id === id);
  if (!t) return;
  t.done = !t.done;
  store.set('tasks', tasks);
  if (t.done) ledger.markTaskDone();
}
export function removeTask(id) {
  store.set('tasks', store.get('tasks', []).filter((x) => x.id !== id));
}

function ring(pct) {
  const r = 26, c = 2 * Math.PI * r;
  return `
    <svg class="ring" width="64" height="64" viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="${r}" fill="none" stroke="var(--accent-soft)" stroke-width="5"/>
      <circle cx="32" cy="32" r="${r}" fill="none" stroke="var(--accent)" stroke-width="5"
        stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${(c * (1 - pct)).toFixed(1)}"
        transform="rotate(-90 32 32)" style="transition:stroke-dashoffset var(--motion) ease-out"/>
      <text x="32" y="34" text-anchor="middle" class="num" style="font-size:14px;fill:var(--ink)">${Math.round(pct * 100)}%</text>
    </svg>`;
}

export function renderPlan(el, now, tab = 'all') {
  const tasks = store.get('tasks', []);
  const s = planStats(tasks);
  const shown = filterTasks(tasks, tab);

  el.innerHTML = `
    <div class="plan-head">
      <h3>今日计划</h3>
      ${ring(s.pct)}
    </div>
    <div class="tabs" role="tablist">
      ${TABS.map((k) => `<button class="tab-btn ${k === tab ? 'is-active' : ''}" data-tab="${k}" role="tab">${k === 'all' ? '全部' : k === 'pending' ? '待完成' : '已完成'}（${k === 'all' ? s.total : k === 'pending' ? s.total - s.done : s.done}）</button>`).join('')}
    </div>
    <ul class="task-list">${shown.map((t) => taskRow(t)).join('')}</ul>
    <div class="task-add">
      <input type="text" id="new-task-text" placeholder="新增一项今日任务" aria-label="任务内容">
      <button class="btn btn-primary" id="new-task-add">添加</button>
    </div>
    ${s.total ? `<p class="plan-foot">预计投入 <span class="num">${(s.minutes / 60).toFixed(1)}</span> 小时 · 完成 <span class="num">${s.done}/${s.total}</span></p>` : ''}
  `;

  el.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => renderPlan(el, now, b.dataset.tab)));
  el.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', () => { removeTask(b.dataset.del); renderPlan(el, now, tab); }));
  el.querySelectorAll('[data-toggle]').forEach((b) => b.addEventListener('click', () => { toggleTask(b.dataset.toggle); renderPlan(el, now, tab); }));
  const add = el.querySelector('#new-task-add');
  add.addEventListener('click', () => {
    const txt = el.querySelector('#new-task-text').value.trim();
    if (!txt) return;
    addTask(newTask({ text: txt, min: 30 }));
    renderPlan(el, now, tab);
  });
}

function taskRow(t) {
  const subj = t.subject ? `<span class="tag">${SUBJECT_LABELS[t.subject] || t.subject}</span>` : '';
  return `
    <li class="task ${t.done ? 'is-done' : ''}">
      <button class="task-check ${t.done ? 'on' : ''}" data-toggle="${t.id}" aria-label="勾选" aria-pressed="${t.done}">${t.done ? '✓' : ''}</button>
      <span class="task-text" data-toggle="${t.id}">${escapeHTML(t.text)}</span>
      ${subj}<span class="task-min num">${t.min}m</span>
      <button class="task-del" data-del="${t.id}" aria-label="删除">×</button>
    </li>`;
}

function escapeHTML(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
