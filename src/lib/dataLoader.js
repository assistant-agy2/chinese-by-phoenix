const jsonCache = new Map();

async function fetchJson(relPath, fallback = []) {
  if (jsonCache.has(relPath)) return jsonCache.get(relPath);
  try {
    const res = await fetch(`./data/${relPath}`);
    if (!res.ok) return fallback;
    const data = await res.json();
    jsonCache.set(relPath, data);
    return data;
  } catch {
    return fallback;
  }
}

export async function loadHskPack(level = 1) {
  return fetchJson(`hsk${level}.json`, []);
}

export async function loadMultipleHskPacks(levels = [1]) {
  const results = await Promise.all(levels.map((l) => loadHskPack(l)));
  return results.flat();
}

export async function loadHanziDecomp() {
  return fetchJson('hanzi_decomp.json', { CVM_HZ: {}, CVM_NAMES: {}, CVM_LAYOUT: {} });
}

export async function loadHanziFamilies() {
  return fetchJson('hanzi_families.json', []);
}

export async function loadConfusablePairs() {
  return fetchJson('confusable_pairs.json', []);
}

export async function loadListeningLessons() {
  return fetchJson('listening_lessons.json', []);
}

export async function loadWritingPrompts() {
  return fetchJson('writing_prompts.json', []);
}

export async function loadGuides() {
  return fetchJson('guides.json', []);
}

export async function loadTopicSpeaking() {
  return fetchJson('topic_speaking.json', []);
}

export async function loadVocabLookup() {
  return fetchJson('vocab_lookup.json', {});
}

export async function loadPinyinDrills() {
  return fetchJson('pinyin_drills.json', { groups: [] });
}

export async function loadYangdexinPlaylist() {
  return fetchJson('yangdexin_playlist.json', []);
}

/* IDS Decomposition Parser for Radical Breakdown & Lego Component Game */
const IDS2 = '⿰⿱⿴⿵⿶⿷⿸⿹⿺⿻';
const IDS3 = '⿲⿳';

export function parseIDS(str = '') {
  const arr = Array.from(str);
  let i = 0;
  const node = () => {
    if (i >= arr.length) return null;
    const c = arr[i++];
    if (IDS2.includes(c)) {
      const k1 = node();
      const k2 = node();
      return { op: c, kids: [k1, k2].filter(Boolean) };
    }
    if (IDS3.includes(c)) {
      const k1 = node();
      const k2 = node();
      const k3 = node();
      return { op: c, kids: [k1, k2, k3].filter(Boolean) };
    }
    return { ch: c };
  };
  try {
    return node();
  } catch {
    return null;
  }
}

export function leavesOfIDS(tree, out = []) {
  if (!tree) return out;
  if (tree.ch) out.push(tree.ch);
  else (tree.kids || []).forEach((k) => leavesOfIDS(k, out));
  return out;
}

export function getCharBreakdownInfo(ch, decomp) {
  const HZ = decomp?.CVM_HZ || {};
  const NAMES = decomp?.CVM_NAMES || {};
  const LAYOUT = decomp?.CVM_LAYOUT || {};
  const rec = HZ[ch];
  if (!rec) return null;
  const [ids, rad, type, ph, se] = rec;
  const tree = parseIDS(ids);
  const leaves = leavesOfIDS(tree).filter((x) => x && x !== ch && !IDS2.includes(x) && !IDS3.includes(x));
  const getPartMeta = (c) => {
    const n = NAMES[c];
    return n ? { ch: c, py: n[0], hv: n[1], vi: n[2] } : { ch: c, py: '', hv: '', vi: '' };
  };
  return {
    ch,
    ids,
    radical: rad ? getPartMeta(rad) : null,
    type, // 'p' phonetic-semantic, 'i' ideographic, 'x' pictographic
    phonetic: ph || '',
    semantic: se || '',
    layoutLabel: tree?.op ? LAYOUT[tree.op] || '' : '',
    parts: leaves.map((l) => ({
      ...getPartMeta(l),
      role: type === 'p' ? (l === se ? 'nghĩa' : l === ph ? 'âm' : '') : '',
    })),
  };
}
