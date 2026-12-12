// ui/subjects.js — 科目进度（M3）：已完成学时只读累计自账本，计划值可编辑（Task 8）
import store from '../store.js';
import ledger, { SUBJECTS, SUBJECT_LABELS } from '../ledger.js';

// 纯逻辑
export function subjectHoursDone(ledgerObj) {
  const out = {};
  for (const dateISO in ledgerObj || {}) {
    const subs = (ledgerObj[dateISO] && ledgerObj[dateISO].subjects) || {};
    for (const k in subs) out[k] = (out[k] || 0) + subs[k];
  }
  const hours = {};
  for (const k in out) hours[k] = Math.round(out[k] / 60 * 10) / 10;
  return hours;
}

export function visibleSubjects(stage) {
  return SUBJECTS[stage] || SUBJECTS.professional;
}

export function renderSubjects(el, now) {
  const exam = ledger.getExam();
  const stage = exam.stage;
  const allowed = visibleSubjects(stage);
  const subjects = store.get('subjects', {});
  const done = subjectHoursDone(ledger.all());
  const readOnly = stage === 'comprehensive';

  el.innerHTML = `
    <h3>科目进度 · ${stage === 'comprehensive' ? '综合阶段' : '专业六科'}</h3>
    <div class="subject-grid">
      ${allowed.map((k) => {
        const planned = (subjects[k] && subjects[k].plannedHours) || 0;
        const h = done[k] || 0;
        const pct = planned ? Math.min(1, h / planned) : 0;
        return `
          <div class="subject">
            <div class="subject-top"><span class="subject-name">${SUBJECT_LABELS[k] || k}</span><span class="num">${h} / ${planned}h</span></div>
            <div class="bar"><i style="width:${Math.round(pct * 100)}%"></i></div>
            ${readOnly ? '' : `<input type="number" class="subject-plan" data-subject="${k}" value="${planned}" min="0" step="5" aria-label="${SUBJECT_LABELS[k] || k} 计划学时">`}
          </div>`;
      }).join('')}
    </div>
    ${readOnly ? '<p class="hint">综合阶段仅统计综合测试；六科进度保留为只读。</p>' : ''}
  `;

  el.querySelectorAll('.subject-plan').forEach((inp) => inp.addEventListener('change', () => {
    const s = store.get('subjects', {});
    s[inp.dataset.subject] = { ...(s[inp.dataset.subject] || {}), plannedHours: Number(inp.value) || 0 };
    store.set('subjects', s);
    renderSubjects(el, now);
  }));
}

export default { renderSubjects, subjectHoursDone, visibleSubjects };
