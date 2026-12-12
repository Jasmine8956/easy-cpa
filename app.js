// app.js — 视图切换 + 各模块挂载 + PWA 离线（Task 1 骨架 + Task 6–11 接线）
import { mount as mountToday } from './ui/today.js';
import { renderTimerPanel } from './ui/timer-panel.js';
import { renderSubjects } from './ui/subjects.js';
import { renderMistakes } from './ui/mistakes.js';
import { renderNotes } from './ui/notes.js';
import { renderStats } from './ui/stats-page.js';
import { renderSettings } from './ui/settings.js';

const VIEWS = ['today', 'stats', 'mistakes', 'notes', 'settings'];

function applyHash() {
  const hash = (location.hash || '#today').replace('#', '');
  const view = VIEWS.includes(hash) ? hash : 'today';
  document.querySelectorAll('.view').forEach((sec) => sec.classList.toggle('is-active', sec.dataset.view === view));
  document.querySelectorAll('.tab, .rail-ic').forEach((a) => a.classList.toggle('is-active', a.getAttribute('href') === '#' + view));
  // 懒挂载：首次进入才渲染，之后复用
  const el = document.getElementById('view-' + view);
  if (el && el.dataset.mounted !== 'true') {
    mountView(view, el);
    el.dataset.mounted = 'true';
  }
}

function mountView(view, el) {
  const now = new Date();
  if (view === 'today') {
    mountToday(el, now);
    const hooks = el.__hooks;
    if (hooks) {
      renderTimerPanel(hooks.timer, now);
      renderSubjects(hooks.subjects, now);
      renderNotes(hooks.notes, now);
    }
  } else if (view === 'stats') renderStats(el, now);
  else if (view === 'mistakes') renderMistakes(el, now);
  else if (view === 'notes') renderNotes(el, now);
  else if (view === 'settings') renderSettings(el, now);
}

document.addEventListener('DOMContentLoaded', () => {
  applyHash();
  window.addEventListener('hashchange', applyHash);

  // PWA：service worker + 离线横幅
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
  const banner = document.getElementById('offline-banner');
  const sync = () => { banner.hidden = navigator.onLine; };
  window.addEventListener('online', sync);
  window.addEventListener('offline', sync);
  sync();

  // 计时面板在 today 视图首次渲染时（renderTimerPanel）会检测并提示上次中断的计时（§12-2）
});
