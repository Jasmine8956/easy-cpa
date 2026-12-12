// stats.js — 周/月/年统计（Task 4）：纯派生，只读 cpad.ledger / cpad.mistakes / cpad.exam
import store from './store.js';
import ledger, { SUBJECTS, today } from './ledger.js';

function pad(n) { return String(n).padStart(2, '0'); }
function isoOf(d) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
function shift(dateISO, delta) { const d = new Date(dateISO + 'T00:00:00'); d.setDate(d.getDate() + delta); return isoOf(d); }

function readLedger() { return store.get('ledger', {}); }

function isCheckin(L, dateISO) {
  const d = L[dateISO];
  return !!d && ((d.min || 0) > 0 || (d.tasks && d.tasks.done > 0));
}

function streakEnding(L, refISO) {
  let cur = refISO;
  if (!isCheckin(L, cur)) cur = shift(cur, -1);
  let n = 0;
  while (isCheckin(L, cur)) { n += 1; cur = shift(cur, -1); if (n > 3660) break; }
  return n;
}

function allowedSubjects() {
  const exam = store.get('exam', { stage: 'professional' });
  return SUBJECTS[exam.stage] || SUBJECTS.professional;
}

function levelOf(hours) {
  if (hours <= 0) return 0;
  if (hours <= 1) return 1;
  if (hours <= 3) return 2;
  if (hours <= 5) return 3;
  return 4;
}

function monthTotalHours(L, year, monthNum) {
  const daysInMonth = new Date(year, monthNum, 0).getDate();
  let s = 0;
  for (let d = 1; d <= daysInMonth; d++) {
    const day = L[`${year}-${pad(monthNum)}-${pad(d)}`];
    if (day) s += day.min || 0;
  }
  return s / 60;
}

// 汇总一组日期的科目小时（仅当前阶段允许科目，§12-5）
function subjectShareFor(L, dateList) {
  const allow = allowedSubjects();
  const raw = {};
  for (const dateISO of dateList) {
    const d = L[dateISO];
    if (!d || !d.subjects) continue;
    for (const k of allow) raw[k] = (raw[k] || 0) + (d.subjects[k] || 0);
  }
  const out = {};
  for (const k of allow) out[k] = (raw[k] || 0) / 60;
  return { share: out, allow };
}

const stats = {
  // 近 7 个自然日（今天-6…今天，跨月正确）
  weekView(now) {
    const L = readLedger();
    const t = now ? isoOf(now) : today();
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const date = shift(t, -i);
      const d = L[date];
      days.push({ date, hours: d ? (d.min || 0) / 60 : 0 });
    }
    const totalHours = days.reduce((s, x) => s + x.hours, 0);
    const longestDay = days.reduce(
      (best, x) => (x.hours > best.hours ? { date: x.date, hours: x.hours } : best),
      { date: '', hours: 0 }
    );
    const { share } = subjectShareFor(L, days.map((d) => d.date));
    return { days, totalHours, longestDay, subjectShare: share, streakDays: streakEnding(L, t) };
  },

  // 月视图：31 格 level(0–4) + 月累计 + 较上月增减 + 科目占比
  monthView(year, monthNum, now) {
    const L = readLedger();
    const daysInMonth = new Date(year, monthNum, 0).getDate();
    const cells = [];
    for (let d = 1; d <= daysInMonth; d++) {
      const date = `${year}-${pad(monthNum)}-${pad(d)}`;
      const day = L[date];
      const hours = day ? (day.min || 0) / 60 : 0;
      cells.push({ date, hours, level: levelOf(hours) });
    }
    const totalHours = cells.reduce((s, c) => s + c.hours, 0);
    const [py, pm] = monthNum === 1 ? [year - 1, 12] : [year, monthNum - 1];
    const deltaHours = totalHours - monthTotalHours(L, py, pm);
    const { share } = subjectShareFor(L, cells.map((c) => c.date));
    let topSubject = null;
    for (const k of Object.keys(share)) {
      if (share[k] > 0 && (!topSubject || share[k] > share[topSubject.key])) {
        topSubject = { key: k, hours: share[k] };
      }
    }
    return { cells, totalHours, deltaHours, subjectShare: share, topSubject };
  },

  // 年度：12 月面积数据 + 总时长/日均/最拼月/最长连续/科目 Top
  yearView(year, now) {
    const L = readLedger();
    const months = [];
    for (let m = 1; m <= 12; m++) {
      months.push({ label: pad(m), hours: monthTotalHours(L, year, m) });
    }
    const totalHours = months.reduce((s, x) => s + x.hours, 0);
    // study days（当年有 min>0 的天数）
    let studyDays = 0;
    for (const x of months) {
      const dim = new Date(year, parseInt(x.label, 10), 0).getDate();
      for (let d = 1; d <= dim; d++) {
        const day = L[`${year}-${x.label}-${pad(d)}`];
        if (day && (day.min || 0) > 0) studyDays++;
      }
    }
    const avgPerStudyDay = studyDays ? totalHours / studyDays : 0;
    const busiest = months.reduce((best, x) => (x.hours > best.hours ? x : best), months[0]);
    // 最长连续（当年逐日扫描）
    let longest = 0;
    {
      const dayCount = new Date(year + 1, 0, 0) - new Date(year, 0, 0);
      const totalDays = Math.round(dayCount / 86400000);
      let run = 0;
      for (let i = 0; i < totalDays; i++) {
        const iso = isoOf(new Date(year, 0, 1 + i));
        if (isCheckin(L, iso)) { run += 1; if (run > longest) longest = run; } else { run = 0; }
      }
    }
    const { share, allow } = subjectShareFor(L,
      (() => { const all = []; for (const m of months) for (let d = 1; d <= new Date(year, parseInt(m.label, 10), 0).getDate(); d++) all.push(`${year}-${m.label}-${pad(d)}`); return all; })()
    );
    const topSubjects = Object.keys(share)
      .map((k) => ({ key: k, hours: share[k] }))
      .filter((x) => x.hours > 0)
      .sort((a, b) => b.hours - a.hours);
    return {
      year, months, totalHours, avgPerStudyDay,
      busiestMonth: busiest.label, longestStreak: longest,
      topSubjects,
    };
  },

  // 今日到期错题数（§12-4）
  dueToday(mistakes, now) {
    const list = mistakes || store.get('mistakes', []);
    const t = now ? isoOf(now) : today();
    return list.filter((m) => !m.mastered && m.nextReview === t).length;
  },
};

export default stats;
