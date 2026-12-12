// timer.js — 专注计时核心（Task 7）：番茄钟 + 科目标签 + 杀进程中断补记（§12-2）
import store from './store.js';
import ledger from './ledger.js';

export const PRESETS = [25, 30, 60, 90];
const KEY = 'timer';

let clockFn = null;
function nowMs() { return clockFn ? clockFn() : Date.now(); }

const timer = {
  presets: PRESETS,

  // 测试注入时钟（默认真实 Date.now）
  _setClock(fn) { clockFn = fn || null; },

  // 开始计时。minutes 必须 ∈ 预设（§3 / Task 7 Review）
  start({ minutes, subjectKey, stage = 'professional' }) {
    if (!PRESETS.includes(minutes)) throw new Error('timer-preset-invalid');
    const allowed = ledger.subjectSets[stage] || ledger.subjectSets.professional;
    if (!allowed.includes(subjectKey)) throw new Error('subject-not-allowed');
    store.set(KEY, { startedAt: nowMs(), minutes, subjectKey, stage });
    return store.get(KEY, null);
  },

  // 当前进行中的会话
  active() {
    return store.get(KEY, null);
  },

  // 停止：结算本次分钟数并写账本（§12-2 记录起止时间戳补算）
  stop() {
    const s = store.get(KEY, null);
    if (!s) return 0;
    const elapsedMin = Math.max(0, Math.round((nowMs() - s.startedAt) / 60000));
    const minutes = Math.min(elapsedMin, s.minutes);
    if (minutes > 0) ledger.appendMinute(s.subjectKey, minutes, s.stage);
    store.remove(KEY);
    return minutes;
  },

  // 页面加载时：若发现上次没结算的会话，返回中断分钟数（§12-2 补记入口）
  interruptedMinutes() {
    const s = store.get(KEY, null);
    if (!s) return 0;
    return Math.min(Math.round((nowMs() - s.startedAt) / 60000), s.minutes);
  },

  // 一键补记中断时长并清理
  recoverInterrupted() {
    const s = store.get(KEY, null);
    if (!s) return 0;
    const minutes = this.interruptedMinutes();
    if (minutes > 0) ledger.appendMinute(s.subjectKey, minutes, s.stage);
    store.remove(KEY);
    return minutes;
  },
};

export default timer;
