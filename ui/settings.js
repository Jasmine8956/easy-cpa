// ui/settings.js — 设置页（M9）：日期/阶段/计时预设/导出导入/清空（Task 10）
import store from '../store.js';
import ledger from '../ledger.js';

export const STAGES = [
  { key: 'professional', label: '专业阶段（六科）' },
  { key: 'comprehensive', label: '综合阶段' },
];

// ---- 导出/导入 纯逻辑（node 可测）----

// 把整站 cpad.* 备份打成一个带版本的对象
export function buildBackup() {
  const payload = {};
  for (const key of store.keys()) {
    payload[key] = store.get(key, null);
  }
  return { app: 'cpa-study-desk', version: 1, exportedAt: new Date().toISOString(), data: payload };
}

// 校验导入：必须是合法对象、有 app 标识、有 data
export function validateBackup(obj) {
  if (!obj || typeof obj !== 'object') return { ok: false, reason: 'not-object' };
  if (obj.app !== 'cpa-study-desk') return { ok: false, reason: 'wrong-app' };
  if (!obj.data || typeof obj.data !== 'object') return { ok: false, reason: 'no-data' };
  return { ok: true, keys: Object.keys(obj.data) };
}

// 应用备份：整体替换所有 cpad.*（先清后写）
export function applyBackup(obj, { wipe = true } = {}) {
  const v = validateBackup(obj);
  if (!v.ok) throw new Error('import-invalid: ' + v.reason);
  if (wipe) {
    for (const key of store.keys()) store.remove(key);
  }
  for (const [k, val] of Object.entries(obj.data)) {
    store.set(k, val);
  }
  return v.keys.length;
}

// 清空（保留 exam 默认？不，全清）
export function clearAll() {
  for (const key of store.keys()) store.remove(key);
}

function todayISO() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function renderSettings(el, now) {
  const exam = ledger.getExam();
  const timers = exam.timers || [25, 30, 60, 90];
  const repair = store.repairInfo;

  el.innerHTML = `
    <h2 class="page-title">设置</h2>

    ${repair.bad > 0 ? `<div class="alert">检测到 ${repair.bad} 项数据损坏，已忽略。</div>` : ''}

    <div class="card">
      <h3>考试目标</h3>
      <label class="field"><span>目标日期</span><input type="date" id="set-target" value="${exam.targetDate}"></label>
      <label class="field"><span>阶段</span>
        <select id="set-stage">${STAGES.map((s) => `<option value="${s.key}" ${exam.stage === s.key ? 'selected' : ''}>${s.label}</option>`).join('')}</select>
      </label>
      <p class="hint">打卡日定义：当日有计时 / 勾选任务 / 补记即算。切换阶段后计时标签、科目进度与统计随之收敛。</p>
      <button class="btn btn-primary" id="set-exam-save">保存考试设置</button>
    </div>

    <div class="card">
      <h3>计时时长预设（分钟）</h3>
      <div class="chip-row" id="timer-chips">${timers.map((t) => `<span class="chip">${t}<button class="chip-x" data-t="${t}" aria-label="移除">×</button></span>`).join('')}</div>
      <div class="timer-add"><input type="number" id="timer-new" min="1" max="240" placeholder="自定义分钟"><button class="btn" id="timer-add">加</button></div>
    </div>

    <div class="card">
      <h3>数据</h3>
      <div class="btn-row">
        <button class="btn" id="export">导出 JSON</button>
        <button class="btn" id="import">导入 JSON</button>
        <input type="file" id="import-file" accept="application/json" hidden>
      </div>
      <div class="btn-row"><button class="btn btn-danger" id="clear">清空全部数据</button></div>
      <p class="hint">数据仅存本机；导出文件用于备份与跨设备迁移。</p>
    </div>
  `;

  // 保存考试设置
  el.querySelector('#set-exam-save').addEventListener('click', () => {
    ledger.setExam({
      targetDate: el.querySelector('#set-target').value || exam.targetDate,
      stage: el.querySelector('#set-stage').value,
    });
    el.insertAdjacentHTML('beforeend', toast('已保存考试设置'));
  });

  // 计时预设增删
  const rerenderChips = () => {
    const ex = ledger.getExam();
    el.querySelector('#timer-chips').innerHTML = (ex.timers || []).map((t) => `<span class="chip">${t}<button class="chip-x" data-t="${t}" aria-label="移除">×</button></span>`).join('');
    el.querySelectorAll('#timer-chips .chip-x').forEach((b) => b.addEventListener('click', () => {
      const cur = ledger.getExam();
      const timers2 = (cur.timers || []).filter((x) => x !== Number(b.dataset.t));
      ledger.setExam({ timers: timers2 });
      rerenderChips();
    }));
  };
  el.querySelectorAll('#timer-chips .chip-x').forEach((b) => b.addEventListener('click', () => {
    const cur = ledger.getExam();
    ledger.setExam({ timers: (cur.timers || []).filter((x) => x !== Number(b.dataset.t)) });
    rerenderChips();
  }));
  el.querySelector('#timer-add').addEventListener('click', () => {
    const v = Number(el.querySelector('#timer-new').value);
    if (!v || v < 1) return;
    const cur = ledger.getExam();
    const timers2 = Array.from(new Set([...(cur.timers || []), v])).sort((a, b) => a - b);
    ledger.setExam({ timers: timers2 });
    el.querySelector('#timer-new').value = '';
    rerenderChips();
  });

  // 导出
  el.querySelector('#export').addEventListener('click', () => {
    const backup = buildBackup();
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cpad-backup-${todayISO()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  });

  // 导入
  el.querySelector('#import').addEventListener('click', () => el.querySelector('#import-file').click());
  el.querySelector('#import-file').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const obj = JSON.parse(String(reader.result));
        const n = applyBackup(obj);
        toastInto(el, `已导入 ${n} 项数据。`);
        location.reload();
      } catch (err) {
        toastInto(el, '导入失败：' + err.message);
      }
    };
    reader.readAsText(file);
  });

  // 清空（双确认）
  el.querySelector('#clear').addEventListener('click', () => {
    if (!confirm('确定清空全部学习数据？此操作不可撤销。')) return;
    if (!confirm('再次确认：真的要全部删除吗？')) return;
    clearAll();
    location.reload();
  });

  function toast(msg) {
    const t = document.createElement('div');
    t.className = 'toast';
    t.textContent = msg;
    return t.outerHTML;
  }
  function toastInto(root, msg) {
    const t = document.createElement('div');
    t.className = 'toast';
    t.textContent = msg;
    root.appendChild(t);
    setTimeout(() => t.remove(), 2500);
  }
}

export default {
  renderSettings, buildBackup, validateBackup, applyBackup, clearAll,
  STAGES,
};
