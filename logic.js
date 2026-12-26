// Pure functions behind the four demos. Tested in tests/logic.test.mjs.

const STOP = new Set('a an and at does down if in is it of on or so than that the this to when why with'.split(' '));
export const words = (text) =>
  (text.toLowerCase().match(/[a-z]+/g) || []).filter((w) => !STOP.has(w)).map((w) => w.replace(/s$/, ''));

// Okapi BM25, same k1 and b as GraphMind. Returns ids of matching passages, best first.
export function bm25(query, docs, k1 = 1.5, b = 0.75) {
  const bags = docs.map((d) => words(d.text));
  const avg = bags.reduce((n, bag) => n + bag.length, 0) / bags.length;
  return docs
    .map((d, i) => {
      let score = 0;
      for (const term of new Set(words(query))) {
        const tf = bags[i].filter((w) => w === term).length;
        const df = bags.filter((bag) => bag.includes(term)).length;
        const idf = Math.log(1 + (docs.length - df + 0.5) / (df + 0.5));
        score += (idf * tf * (k1 + 1)) / (tf + k1 * (1 - b + (b * bags[i].length) / avg));
      }
      return { id: d.id, score };
    })
    .filter((r) => r.score > 0)
    .sort((x, y) => y.score - x.score)
    .map((r) => r.id);
}

// Reciprocal rank fusion. Ties go to the passage with the better single rank.
export function fuse(lists, k = 60) {
  const seen = new Map();
  for (const list of lists)
    list.forEach((id, i) => {
      const s = seen.get(id) || { score: 0, best: Infinity };
      seen.set(id, { score: s.score + 1 / (k + i + 1), best: Math.min(s.best, i + 1) });
    });
  return [...seen].sort(([, x], [, y]) => y.score - x.score || x.best - y.best).map(([id]) => id);
}

// Every scene of a binary search lesson, as plain data.
export function searchScenes({ values, target }) {
  const scenes = [];
  let low = 0;
  let high = values.length - 1;
  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    const result = values[mid] === target ? 'found' : values[mid] < target ? 'go right' : 'go left';
    scenes.push({ low, mid, high, result });
    if (result === 'found') return scenes;
    if (result === 'go right') low = mid + 1;
    else high = mid - 1;
  }
  scenes.push({ low, mid: null, high, result: 'not found' });
  return scenes;
}

// Confusion-matrix arithmetic. Precision is null when nobody is flagged.
export function scoreModel({ total, leavers, caught, falseAlarms }) {
  return {
    accuracy: (total - leavers - falseAlarms + caught) / total,
    recall: caught / leavers,
    precision: caught + falseAlarms ? caught / (caught + falseAlarms) : null,
  };
}

// FocusGuard's event rules, ported from its Python desktop adapter and browser extension.
const BROWSERS = new Set(['chrome.exe', 'msedge.exe', 'firefox.exe', 'brave.exe', 'opera.exe', 'vivaldi.exe', 'arc.exe']);
const PRIVATE = [
  /[A-Za-z]:[/\\].{1,200}/g, // file paths
  /[\w.-]+@[\w.-]+\.\w+/g, // email addresses
  /\b(?:\d{1,3}\.){3}\d{1,3}\b/g, // IP addresses
  /[?#&][\w%=&+.]+/g, // query strings
  /\b(password|token|secret|key|auth|bearer)\s*[:=]\s*\S+/gi,
];

// Returns the event to send, or null when a browser window must not be counted twice.
export function desktopEvent({ path, title }) {
  const process = path.split(/[/\\]/).pop();
  if (BROWSERS.has(process.toLowerCase())) return null;
  const clean = PRIVATE.reduce((text, pattern) => text.replace(pattern, '[redacted]'), title);
  return { source: 'system_agent', process, title: clean };
}

// shortcut: skips the extension's token and hash filters, port them if a sample path needs one
export function browserEvent({ url, title }) {
  const { hostname, pathname } = new URL(url);
  return { source: 'extension', name: hostname.replace(/^www\./, ''), pathname, title };
}
