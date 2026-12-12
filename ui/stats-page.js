// ui/stats-page.js — 统计页（M8）：周/月/年 + 徽章墙 + 年度回顾 + 分享 + 补记（Task 9）
import store from '../store.js';
import ledger, { SUBJECT_LABELS } from '../ledger.js';
import stats from '../stats.js';
import badges from '../badges.js';

// 热力色阶（level 0–4，最浅→暖赭石）
export const HEAT_COLORS = ['#E7E0CF', '#E4C9B4', '#D3A583', '#B5744A', '#A64B2A'];

// ---- 纯几何（node 可测）----
export function weekBarsSVG(days, w = 300, h = 120) {
  const max = Math.max(1, ...days.map((d) => d.hours));
  const n = days.length;
  const gap = 6;
  const bw = (w - gap * (n - 1)) / n;
  let rects = '';
  for (let i = 0; i < n; i++) {
    const x = i * (bw + gap);
    const bh = days[i].hours ? Math.max(4, (days[i].hours / max) * (h - 22)) : 0;
    const y = h - 18 - bh;
    rects += `<rect x="${x.toFixed(1)}" y="${bh ? y.toFixed(1) : (h - 18).toFixed(1)}" width="${bw.toFixed(1)}" height="${bh || 3}" rx="3" fill="${days[i].hours ? 'var(--accent)' : 'var(--card-border)'}" data-date="${days[i].date}"><title>${days[i].date} · ${days[i].hours.toFixed(1)}h</title></rect>`;
  }
  return `<svg class="chart" width="100%" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" role="img" aria-label="近 7 日学习时长">${rects}</svg>`;
}

export function monthHeatHTML(cells) {
  const cols = 7;
  const rows = Math.ceil(cells.length / cols);
  let html = '<div class="heat" role="img" aria-label="当月学习热力图">';
  for (let i = 0; i < cells.length; i++) {
    const c = cells[i];
    html += `<span class="heat-cell" style="background:${HEAT_COLORS[c.level]}" data-date="${c.date}" title="${c.date} · ${c.hours.toFixed(1)}h"></span>`;
  }
  html += '</div>';
  return html;
}

export function yearAreaSVG(months, w = 320, h = 120) {
  const max = Math.max(1, ...months.map((m) => m.hours));
  const n = months.length;
  const stepX = w / (n - 1);
  const pts = months.map((m, i) => {
    const x = i * stepX;
    const y = h - 16 - (m.hours / max) * (h - 36);
    return [x, y];
  });
  const line = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
  const area = line + ` L ${w} ${h - 16} L 0 ${h - 16} Z`;
  return `<svg class="chart" width="100%" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" role="img" aria-label="全年学习时长">${
    `<path d="${area}" fill="var(--accent-soft)" opacity="0.6"/>` +
    `<path d="${line}" fill="none" stroke="var(--accent)" stroke-width="2.5"/>` +
    pts.map((p, i) => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3" fill="var(--accent)"><title>${i + 1} 月 · ${months[i].hours.toFixed(1)}h</title></circle>`).join('')
  }</svg>`;
}

const RING_COLORS = ['#A64B2A', '#C07856', '#D8A488', '#8A5A3B', '#6E4A30', '#4E3626', '#2B2721'];

// SVG 环形占比图（stroke-dasharray，无渐变）+ 图例
export function shareRingHTML(subjectShare, labels, size = 120) {
  const entries = Object.entries(subjectShare).filter(([, h]) => h > 0);
  if (!entries.length) return '<p class="empty">还没有科目记录。</p>';
  const total = entries.reduce((s, [, h]) => s + h, 0);
  const r = 44, cx = 50, cy = 50, C = 2 * Math.PI * r;
  let offset = 0;
  const segs = entries.map(([k, h], i) => {
    const frac = h / total;
    const len = frac * C;
    const seg = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${RING_COLORS[i % RING_COLORS.length]}" stroke-width="14" stroke-dasharray="${len.toFixed(2)} ${(C - len).toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}" transform="rotate(-90 ${cx} ${cy})"><title>${labels[k] || k} · ${h.toFixed(1)}h（${Math.round(frac * 100)}%）</title></circle>`;
    offset += len;
    return seg;
  }).join('');
  const legend = entries.map(([k, h], i) => `<span class="lg"><i style="background:${RING_COLORS[i % RING_COLORS.length]}"></i>${labels[k] || k} ${Math.round((h / total) * 100)}%</span>`).join('');
  return `<div class="ringwrap"><svg width="${size}" height="${size}" viewBox="0 0 100 100" role="img" aria-label="科目占比"><circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="var(--card-border)" stroke-width="14"/>${segs}</svg><div class="ring-legend">${legend}</div></div>`;
}

export function renderStats(el, now) {
  const d = now || new Date();
  const y = d.getFullYear(), m = d.getMonth() + 1;
  const exam = ledger.getExam();
  const labels = ledger.subjectLabels;

  el.innerHTML = `
    <h2 class="page-title">学习统计</h2>
    <div class="stats-tabs" role="tablist">
      <button class="tab-btn is-active" data-stab="week">周</button>
      <button class="tab-btn" data-stab="month">月</button>
      <button class="tab-btn" data-stab="year">年</button>
    </div>
    <div id="stats-panel"></div>
    <div class="card" id="badge-wall"></div>
    <div class="card" id="wrapped"></div>
    <div class="card" id="backfill">
      <h3>补记时长</h3>
      <div class="backfill-row">
        <input type="date" id="bf-date" value="${ledger.today(d)}">
        <input type="number" id="bf-hours" min="0" step="0.5" placeholder="小时">
        <button class="btn btn-primary" id="bf-go">补记</button>
      </div>
      <p class="hint">忘记打卡的日子，补一笔，统计立即联动。</p>
    </div>
  `;

  const panel = el.querySelector('#stats-panel');
  function paint(tab) {
    if (tab === 'week') {
      const wv = stats.weekView(d);
      panel.innerHTML = `
        <div class="card">
          <h3>近 7 日</h3>
          ${weekBarsSVG(wv.days)}
          <div class="stat-line">周共 <b class="num">${wv.totalHours.toFixed(1)}</b>h · 最长 <b class="num">${wv.longestDay.hours.toFixed(1)}</b>h（${wv.longestDay.date}）· 连击 <b class="num">${wv.streakDays}</b> 天</div>
          <h3>科目占比</h3>${shareRingHTML(wv.subjectShare, labels)}
        </div>`;
    } else if (tab === 'month') {
      const mv = stats.monthView(y, m, d);
      panel.innerHTML = `
        <div class="card">
          <h3>${y} 年 ${m} 月</h3>
          ${monthHeatHTML(mv.cells)}
          <div class="stat-line">月共 <b class="num">${mv.totalHours.toFixed(1)}</b>h · 较上月 <b class="num">${mv.deltaHours >= 0 ? '+' : ''}${mv.deltaHours.toFixed(1)}</b>h</div>
          ${mv.topSubject ? `<div class="stat-line">主力：${labels[mv.topSubject.key] || mv.topSubject.key}</div>` : ''}
        </div>`;
    } else {
      const yv = stats.yearView(y, d);
      panel.innerHTML = `
        <div class="card">
          <h3>${y} 年度</h3>
          ${yearAreaSVG(yv.months)}
          <div class="stat-line">全年 <b class="num">${yv.totalHours.toFixed(1)}</b>h · 日均 <b class="num">${yv.avgPerStudyDay.toFixed(1)}</b>h · 最拼 ${yv.busiestMonth} 月 · 最长连续 <b class="num">${yv.longestStreak}</b> 天</div>
        </div>`;
    }
  }
  paint('week');
  el.querySelectorAll('[data-stab]').forEach((b) => b.addEventListener('click', () => {
    el.querySelectorAll('[data-stab]').forEach((x) => x.classList.remove('is-active'));
    b.classList.add('is-active');
    paint(b.dataset.stab);
  }));

  // 徽章墙
  const wall = el.querySelector('#badge-wall');
  const list = badges.list();
  wall.innerHTML = `
    <h3>成就徽章</h3>
    <div class="badge-grid">
      ${list.map((b) => `
        <div class="badge ${b.unlocked ? 'is-on' : ''}">
          <div class="badge-face">${b.unlocked ? '✓' : lockSVG()}</div>
          <div class="badge-title">${b.title}</div>
          <div class="badge-prog num">${b.unlocked ? '已解锁' : `${b.progress.cur}/${b.progress.target}`}</div>
        </div>`).join('')}
    </div>`;

  // 年度回顾
  const wrapped = el.querySelector('#wrapped');
  const wd = badges.annual.wrapped(d, exam.stage);
  wrapped.innerHTML = `
    <h3>年度回顾 · ${wd.year}</h3>
    <div class="wrapped-grid">
      <div class="w-num"><b class="num">${wd.totalHours}h</b><span>累计时长</span></div>
      <div class="w-num"><b>${wd.topSubjectLabel}</b><span>主力科目</span></div>
      <div class="w-num"><b class="num">${wd.longestStreak} 天</b><span>最长连续</span></div>
      <div class="w-num"><b class="num">${wd.badgeCount} 枚</b><span>解锁徽章</span></div>
    </div>
    <p class="wrapped-line">${wd.oneLiner}</p>
    <button class="btn" id="share">生成分享图</button>`;
  wrapped.querySelector('#share').addEventListener('click', () => {
    const c = badges.share.drawPng(wd, document.createElement('canvas'));
    const a = document.createElement('a');
    a.download = `cpa-wrapped-${wd.year}.png`;
    a.href = c.toDataURL('image/png');
    a.click();
  });

  // 补记
  el.querySelector('#bf-go').addEventListener('click', () => {
    const date = el.querySelector('#bf-date').value;
    const hours = Number(el.querySelector('#bf-hours').value);
    if (!date || isNaN(hours) || hours <= 0) return;
    try {
      ledger.backfill(date, hours);
      el.querySelector('#bf-hours').value = '';
      el.querySelectorAll('.tab-btn.is-active, [data-stab].is-active');
      paint(el.querySelector('[data-stab].is-active').dataset.stab);
      const flash = document.createElement('p');
      flash.className = 'toast';
      flash.textContent = `已补记 ${hours}h（${date}）`;
      el.querySelector('#backfill').appendChild(flash);
      setTimeout(() => flash.remove(), 2000);
    } catch (e) {
      alert('补记失败：' + e.message);
    }
  });
}

function lockSVG() {
  return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';
}

export default {
  renderStats, weekBarsSVG, monthHeatHTML, yearAreaSVG, HEAT_COLORS,
};
