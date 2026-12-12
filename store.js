// store.js — localStorage 封装 + 损坏数据恢复（Task 2）
// 键自动加前缀 'cpad.'。浏览器用 localStorage；Node/测试注入 backend。
// 本文件是真正的 ES 模块（项目根 package.json 的 "type":"module" 让 Node 也按 ESM 加载）。

const PREFIX = 'cpad.';

export function memoryBackend() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { m.set(k, String(v)); },
    removeItem: (k) => { m.delete(k); },
    _wipe: () => { m.clear(); },
    _list: () => [...m.keys()].filter((k) => k.startsWith(PREFIX)).map((k) => k.slice(PREFIX.length)),
  };
}

let backend = null;
function getBackend() {
  if (backend) return backend;
  if (typeof localStorage !== 'undefined') return localStorage;
  backend = memoryBackend();
  return backend;
}

const store = {
  repairInfo: { checked: 0, bad: 0, _badKeys: new Set() },

  _setBackend(b) {
    backend = b;
    store.repairInfo = { checked: 0, bad: 0, _badKeys: new Set() };
  },

  _wipe() {
    const b = getBackend();
    if (b._wipe) b._wipe();
    else if (typeof localStorage !== 'undefined') {
      // 只清 cpad.* 前缀，避免误删同域其他应用的 key
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const k = localStorage.key(i);
        if (k && k.startsWith(PREFIX)) localStorage.removeItem(k);
      }
    }
  },

  get(key, fallback) {
    const raw = getBackend().getItem(PREFIX + key);
    if (raw == null) return fallback;
    store.repairInfo.checked++;
    try {
      return JSON.parse(raw);
    } catch (e) {
      store.repairInfo._badKeys.add(PREFIX + key);
      store.repairInfo.bad = store.repairInfo._badKeys.size;
      return fallback;
    }
  },

  set(key, value) {
    getBackend().setItem(PREFIX + key, JSON.stringify(value));
  },

  remove(key) {
    const b = getBackend();
    if (b.removeItem) b.removeItem(PREFIX + key);
  },

  // 原始字符串（备份用，不经过 JSON.parse，损坏数据也能原样导出）
  raw(key) {
    return getBackend().getItem(PREFIX + key);
  },

  keys() {
    const b = getBackend();
    if (b._list) return b._list();
    if (typeof localStorage !== 'undefined') {
      const out = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(PREFIX)) out.push(k.slice(PREFIX.length));
      }
      return out;
    }
    return [];
  },
};

export default store;
