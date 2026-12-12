// ledger.js — 学习账本（Task 3）：spec §8 数据形状，§12-1/3/5 语义
import store from './store.js';

// 科目允许集（§12-5）
export const SUBJECTS = {
  professional: ['acct', 'audit', 'tax', 'eco', 'fin', 'stra'],
  comprehensive: ['comp'],
};

export const SUBJECT_LABELS = {
  acct: '会计', audit: '审计', tax: '税法',
  eco: '经济法', fin: '财管', stra: '战略', comp: '综合测试',
};

const EXAM_DEFAULT = { stage: 'professional', targetDate: '2027-08-28', timers: [25, 30, 60, 90] };

function pad(n) { return String(n).padStart(2, '0'); }

// 本地时区 YYYY-MM-DD
export function today(now = new Date()) {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function shiftDate(dateISO, deltaDays) {
  const d = new Date(dateISO + 'T00:00:00');
  d.setDate(d.getDate() + deltaDays);
  return today(d);
}

// 测试钩子：桩住"今天"，让写今日的方法可确定性测试
let todayOverride = null;
function currentDayISO() {
  return todayOverride || today();
}

function loadAll() {
  return store.get('ledger', {});
}

function saveAll(all) {
  store.set('ledger', all);
}

function ensureDay(all, dateISO) {
  if (!all[dateISO]) {
    all[dateISO] = { min: 0, subjects: {}, tasks: { total: 0, done: 0 } };
  }
  return all[dateISO];
}

const ledger = {
  today,
  subjectSets: SUBJECTS,
  subjectLabels: SUBJECT_LABELS,

  // 测试钩子
  _setToday(dateISO) { todayOverride = dateISO; },
  _resetToday() { todayOverride = null; },

  getExam() {
    return store.get('exam', EXAM_DEFAULT);
  },

  setExam(patch) {
    store.set('exam', { ...this.getExam(), ...patch });
  },

  // 写入当日（或指定日）分钟数，科目打标签受 stage 门禁（§12-5）
  appendMinute(subjectKey, minutes, stage = 'professional', dateISO = null) {
    const allowed = SUBJECTS[stage] || SUBJECTS.professional;
    if (!allowed.includes(subjectKey)) {
      throw new Error('subject-not-allowed: ' + subjectKey + ' @ ' + stage);
    }
    if (typeof minutes !== 'number' || !isFinite(minutes) || minutes <= 0) {
      throw new Error('append-minute: need positive minutes');
    }
    const all = loadAll();
    const day = ensureDay(all, dateISO || currentDayISO());
    day.min += minutes;
    day.subjects[subjectKey] = (day.subjects[subjectKey] || 0) + minutes;
    saveAll(all);
    return day;
  },

  markTaskDone(dateISO = null) {
    const all = loadAll();
    const day = ensureDay(all, dateISO || currentDayISO());
    day.tasks.total += 1;
    day.tasks.done += 1;
    saveAll(all);
  },

  setMood(mood, dateISO = null) {
    const all = loadAll();
    ensureDay(all, dateISO || currentDayISO()).mood = mood;
    saveAll(all);
  },

  setScore(n, dateISO = null) {
    const all = loadAll();
    ensureDay(all, dateISO || currentDayISO()).score = Math.max(0, Math.min(10, Number(n) || 0));
    saveAll(all);
  },

  addMistake(dateISO = null) {
    const all = loadAll();
    const day = ensureDay(all, dateISO || currentDayISO());
    day.mistakesAdded = (day.mistakesAdded || 0) + 1;
    saveAll(all);
  },

  setNotesCount(n, dateISO = null) {
    const all = loadAll();
    ensureDay(all, dateISO || currentDayISO()).notesCount = n;
    saveAll(all);
  },

  // 一键补记（§12-1）：累加，不允许负数
  backfill(dateISO, hours) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateISO)) throw new Error('backfill: bad date');
    if (hours <= 0) throw new Error('backfill-invalid');
    const all = loadAll();
    ensureDay(all, dateISO).min += Math.round(hours * 60);
    saveAll(all);
  },

  // 打卡日（§12-3）：当日账本有 min>0 或 tasks.done>0
  isCheckinDay(dateISO) {
    const d = loadAll()[dateISO];
    if (!d) return false;
    return (d.min || 0) > 0 || (d.tasks && d.tasks.done > 0);
  },

  // 连续打卡天数（含"今天"桩；今天尚未打卡则从今天前一日起算，不破坏连击）
  streakDays() {
    let cursor = currentDayISO();
    if (!this.isCheckinDay(cursor)) cursor = shiftDate(cursor, -1);
    let n = 0;
    while (this.isCheckinDay(cursor)) {
      n += 1;
      cursor = shiftDate(cursor, -1);
      if (n > 3660) break; // 防御
    }
    return n;
  },

  day(dateISO) {
    return loadAll()[dateISO] || null;
  },

  all() {
    return loadAll();
  },
};

export default ledger;
