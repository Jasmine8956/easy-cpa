// ui/notes.js — 随手记（M6）：自由文本 + 标签，debounce 自动保存（Task 8）
import store from '../store.js';
import ledger from '../ledger.js';

export const TAGS = ['study', 'reminder', 'idea'];

// 纯逻辑
export function filterNotes(notes, tag) {
  if (!tag || tag === 'all') return notes;
  return notes.filter((n) => n.tag === tag);
}

export function newNote({ text, tag = 'study' }) {
  return { id: 'n' + Date.now().toString(36) + Math.floor(Math.random() * 1e4), text, tag, ts: Date.now() };
}

export function addNote(n) {
  const all = store.get('notes', []);
  all.push(n);
  store.set('notes', all);
  ledger.setNotesCount(all.length);
}

export function removeNote(id) {
  const all = store.get('notes', []).filter((n) => n.id !== id);
  store.set('notes', all);
  ledger.setNotesCount(all.length);
}

// debounce：输入后 800ms 自动保存
export function debounce(fn, wait = 800) {
  let id = null;
  const deb = (...args) => {
    if (id) clearTimeout(id);
    id = setTimeout(() => { id = null; fn(...args); }, wait);
  };
  deb.cancel = () => { if (id) clearTimeout(id); id = null; };
  return deb;
}

export function renderNotes(el, now) {
  const notes = store.get('notes', []);
  el.innerHTML = `
    <h3>随手记</h3>
    <div class="note-tags">
      <button class="chip is-active" data-tag="all">全部</button>
      ${TAGS.map((t) => `<button class="chip" data-tag="${t}">${{ study: '学习', reminder: '提醒', idea: '灵感' }[t]}</button>`).join('')}
    </div>
    <div class="note-composer">
      <input type="text" id="note-text" placeholder="记下此刻，稍后整理">
      <select id="note-tag">${TAGS.map((t) => `<option value="${t}">${{ study: '学习', reminder: '提醒', idea: '灵感' }[t]}</option>`).join('')}</select>
      <button class="btn" id="note-add">记</button>
    </div>
    <p class="hint">输入后自动保存在本机。</p>
    <ul class="note-list" id="note-list"></ul>
  `;

  const list = el.querySelector('#note-list');
  function paint(tag) {
    const shown = filterNotes(notes, tag);
    list.innerHTML = shown.length
      ? shown.map((n) => `<li class="note ${n.tag}" data-rm="${n.id}"><span class="note-text">${escapeHTML(n.text)}</span><button class="note-rm" data-rm="${n.id}" aria-label="删除">×</button></li>`).join('')
      : '<li class="empty">暂无便签。</li>';
    list.querySelectorAll('.note-rm').forEach((b) => b.addEventListener('click', () => { removeNote(b.dataset.rm); el.querySelector('.note-tags .chip.is-active').click(); }));
  }

  const autoSave = debounce(() => {
    const txt = el.querySelector('#note-text').value.trim();
    const tag = el.querySelector('#note-tag').value;
    if (!txt) return;
    addNote(newNote({ text: txt, tag }));
    el.querySelector('#note-text').value = '';
    const active = el.querySelector('.note-tags .chip.is-active');
    if (active) active.click();
  }, 800);

  el.querySelector('#note-text').addEventListener('input', autoSave);
  el.querySelector('#note-add').addEventListener('click', () => { autoSave.cancel(); autoSave(); });
  el.querySelectorAll('.note-tags .chip').forEach((c) => c.addEventListener('click', () => {
    el.querySelectorAll('.note-tags .chip').forEach((x) => x.classList.remove('is-active'));
    c.classList.add('is-active');
    paint(c.dataset.tag === 'all' ? null : c.dataset.tag);
  }));

  paint(null);
}

function escapeHTML(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export default { renderNotes, filterNotes, newNote, addNote, removeNote, debounce, TAGS };
