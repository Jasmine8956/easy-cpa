// badges.js — 成就徽章（派生，不存储）+ 年度回顾 + 分享图（Task 5）
import store from './store.js';
import stats from './stats.js';
import { SUBJECT_LABELS } from './ledger.js';

function pad(n) { return String(n).padStart(2, '0'); }
function isoOf(d) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
function dayDiff(aISO, bISO) {
  return Math.round((new Date(bISO + 'T00:00:00') - new Date(aISO + 'T00:00:00')) / 86400000);
}

function checkin(L, d) {
  const x = L[d];
  return !!x && ((x.min || 0) > 0 || (x.tasks && x.tasks.done > 0));
}
function hasMood(L, d) {
  const x = L[d];
  return !!x && x.mood !== undefined && x.mood !== null;
}

function totalHoursAll(L) {
  let s = 0;
  for (const d of Object.keys(L)) s += L[d].min || 0;
  return s / 60;
}
function maxSingleDay(L) {
  let m = 0;
  for (const d of Object.keys(L)) m = Math.max(m, L[d].min || 0);
  return m / 60;
}
function longestStreakAll(L) {
  const dates = Object.keys(L).filter((d) => checkin(L, d)).sort();
  let longest = 0, run = 0, prev = null;
  for (const d of dates) {
    run = (prev && dayDiff(prev, d) === 1) ? run + 1 : 1;
    if (run > longest) longest = run;
    prev = d;
  }
  return longest;
}
function longestMoodStreak(L) {
  const dates = Object.keys(L).filter((d) => hasMood(L, d)).sort();
  let longest = 0, run = 0, prev = null;
  for (const d of dates) {
    run = (prev && dayDiff(prev, d) === 1) ? run + 1 : 1;
    if (run > longest) longest = run;
    prev = d;
  }
  return longest;
}
function max7DayWindow(L) {
  const entries = Object.keys(L).map((k) => [k, L[k].min || 0]).sort((a, b) => (a[0] < b[0] ? -1 : 1));
  let best = 0;
  for (let i = 0; i < entries.length; i++) {
    const [startISO] = entries[i];
    let s = 0;
    for (let j = i; j < entries.length; j++) {
      if (dayDiff(startISO, entries[j][0]) >= 7) break;
      s += entries[j][1];
    }
    if (s > best) best = s;
  }
  return best; // minutes
}

const badges = {
  // 返回全部徽章（含解锁状态与进度）
  list() {
    const L = store.get('ledger', {});
    const mistakes = store.get('mistakes', []);
    const totalH = totalHoursAll(L);
    const singleH = maxSingleDay(L);
    const streak = longestStreakAll(L);
    const moodStreak = longestMoodStreak(L);
    const weekH = max7DayWindow(L) / 60;
    const cleared = mistakes.length > 0 && mistakes.every((m) => m.mastered);

    const defs = [
      { id: 'streak-7', target: 7, val: streak, cur: Math.min(streak, 7), title: '连续 7 天', desc: '连续打卡 7 天', ok: streak >= 7 },
      { id: 'streak-30', target: 30, val: streak, cur: Math.min(streak, 30), title: '连续 30 天', desc: '连续打卡 30 天', ok: streak >= 30 },
      { id: 'streak-100', target: 100, val: streak, cur: Math.min(streak, 100), title: '连续 100 天', desc: '连续打卡 100 天', ok: streak >= 100 },
      { id: 'hours-50', target: 50, cur: Math.min(totalH, 50), title: '累计 50 小时', desc: '累计学习 50 小时', ok: totalH >= 50 },
      { id: 'hours-100', target: 100, cur: Math.min(totalH, 100), title: '累计 100 小时', desc: '累计学习 100 小时', ok: totalH >= 100 },
      { id: 'hours-500', target: 500, cur: Math.min(totalH, 500), title: '累计 500 小时', desc: '累计学习 500 小时', ok: totalH >= 500 },
      { id: 'hours-1000', target: 1000, cur: Math.min(totalH, 1000), title: '累计 1000 小时', desc: '累计学习 1000 小时', ok: totalH >= 1000 },
      { id: 'day-8h', target: 8, cur: Math.min(singleH, 8), title: '单日 8 小时', desc: '单日学习达 8 小时', ok: singleH >= 8 },
      { id: 'mistakes-cleared', target: 1, cur: cleared ? 1 : 0, title: '错题清零', desc: '所有错题均已掌握', ok: cleared },
      { id: 'review-30', target: 30, cur: Math.min(moodStreak, 30), title: '复盘 30 天', desc: '连续 30 天完成复盘', ok: moodStreak >= 30 },
      { id: 'week-40h', target: 40, cur: Math.min(weekH, 40), title: '单周 40 小时', desc: '任意连续 7 天学习达 40 小时', ok: weekH >= 40 },
    ];

    return defs.map((d) => ({
      id: d.id, title: d.title, desc: d.desc,
      unlocked: d.ok,
      progress: { cur: Math.round(d.cur * 10) / 10, target: d.target },
    }));
  },

  // 相对上次快照新解锁的徽章（UI 弹解锁提示用）
  newlyUnlocked(prevSnapshot) {
    const prev = prevSnapshot || store.get('badge-snap', {});
    const nowSet = {};
    for (const b of this.list()) if (b.unlocked) nowSet[b.id] = true;
    const out = [];
    for (const id of Object.keys(nowSet)) {
      if (!prev[id]) out.push(id);
    }
    store.set('badge-snap', nowSet);
    return out;
  },

  annual: {
    // 1–3 月默认看上一年（Review Focus #5），其余看当年
    wrapped(now, stage) {
      const d = now || new Date();
      const year = d.getMonth() < 3 ? d.getFullYear() - 1 : d.getFullYear();
      const yv = stats.yearView(year, d);
      const badgesList = badges.list();
      const badgeCount = badgesList.filter((b) => b.unlocked).length;
      const top = yv.topSubjects && yv.topSubjects[0];
      const topKey = top ? top.key : null;
      const topLabel = topKey ? (SUBJECT_LABELS[topKey] || topKey) : '全科目';
      const pct = yv.totalHours > 0 && top ? Math.round((top.hours / yv.totalHours) * 100) : 0;
      const oneLiner = `${year} 年，${topLabel} 占了 ${pct}% 的时长，最长连续 ${yv.longestStreak} 天`;
      return {
        year,
        month: yv.busiestMonth, // 最拼月份（两位字符串）
        totalHours: Math.round(yv.totalHours * 10) / 10,
        topSubjectLabel: topLabel,
        longestStreak: yv.longestStreak,
        badgeCount,
        oneLiner,
      };
    },
  },

  share: {
    // 生成 1080×1920 分享图。canvas 可注入（Node 测试用 stub）
    drawPng(w, canvas) {
      let c = canvas;
      if (!c && typeof document !== 'undefined') c = document.createElement('canvas');
      if (!c) throw new Error('drawPng: no canvas available');
      c.width = 1080;
      c.height = 1920;
      const ctx = c.getContext('2d');
      // 背景（暖纸）
      ctx.fillStyle = '#F6F1E7';
      ctx.fillRect(0, 0, 1080, 1920);
      // 强调色块
      ctx.fillStyle = '#A64B2A';
      ctx.fillRect(0, 0, 1080, 12);
      // 标题
      ctx.fillStyle = '#2B2721';
      ctx.font = '64px Georgia, "Noto Serif SC", serif';
      ctx.fillText(`CPA 年度回顾 · ${w.year}`, 80, 200);
      // 主数字
      ctx.font = '160px ui-monospace, Consolas, monospace';
      ctx.fillText(`${w.totalHours} h`, 80, 420);
      ctx.font = '40px "Noto Sans SC", sans-serif';
      ctx.fillText('累计学习时长', 84, 480);
      // 要点
      ctx.font = '34px "Noto Sans SC", sans-serif';
      ctx.fillText(`主力科目：${w.topSubjectLabel}`, 80, 640);
      ctx.fillText(`最长连续：${w.longestStreak} 天`, 80, 700);
      ctx.fillText(`解锁徽章：${w.badgeCount} 枚`, 80, 760);
      // 一句话
      ctx.fillText(w.oneLiner, 80, 900);
      return c;
    },
  },
};

export default badges;
