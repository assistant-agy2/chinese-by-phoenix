/**
 * IndexedDB Local Store + 1-Secret-Gist 4-File Cloud Sync
 * Files inside the single Secret Gist:
 *   - shared_custom.json : Custom lessons, custom vocab (merged by id!), obfuscated Gemini API key, profile metadata (names/PINs/avatars)
 *   - profile_1.json     : User 1 independent SRS progress, weak-word notebook, dictation/writing history, studyLog, placementHistory, streak
 *   - profile_2.json     : User 2 independent progress
 *   - profile_3.json     : User 3 independent progress
 */

const DB_NAME = 'chinese_by_phoenix_db';
const DB_VERSION = 1;
const STORE = 'kv';

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function idbGet(key, fallback = null) {
  try {
    const db = await openDB();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE, 'readonly');
      const req = tx.objectStore(STORE).get(key);
      req.onsuccess = () => resolve(req.result !== undefined ? req.result : fallback);
      req.onerror = () => resolve(fallback);
    });
  } catch {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }
}

export async function idbSet(key, value) {
  try {
    const db = await openDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(value, key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {}
  }
}

/** Unique per-browser/device ID so Phone + PC study seconds merge additively without overwriting */
export function getDeviceId() {
  try {
    let id = localStorage.getItem('phoenix-device-id');
    if (!id) {
      id = `dev_${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-4)}`;
      localStorage.setItem('phoenix-device-id', id);
    }
    return id;
  } catch {
    return 'dev_default';
  }
}

export function getLocalDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const HSK_LEVEL_META = {
  1: { tier: 'Sơ cấp', sub: 'Nhập môn', hint: 'Sơ cấp · Nhập môn' },
  2: { tier: 'Sơ cấp', sub: 'Cơ bản', hint: 'Sơ cấp · Cơ bản' },
  3: { tier: 'Sơ cấp', sub: 'Thông dụng', hint: 'Sơ cấp · Thông dụng' },
  4: { tier: 'Trung cấp', sub: 'Mở rộng', hint: 'Trung cấp · Mở rộng' },
  5: { tier: 'Trung cấp', sub: 'Thảo luận', hint: 'Trung cấp · Thảo luận' },
  6: { tier: 'Trung cấp', sub: 'Lưu loát', hint: 'Trung cấp · Lưu loát' },
  7: { tier: 'Cao cấp', sub: 'Học thuật', hint: 'Cao cấp · Học thuật' },
  8: { tier: 'Cao cấp', sub: 'Chuyên môn', hint: 'Cao cấp · Chuyên môn' },
  9: { tier: 'Cao cấp', sub: 'Thành thạo', hint: 'Cao cấp · Thành thạo' },
};

/** SRS Intervals (days) + Level 6 = Graduated ("Tốt nghiệp" — sleeps unless missed later) */
const SRS_DAYS_BY_LEVEL = {
  0: 0,
  1: 1,
  2: 3,
  3: 7,
  4: 21,
  5: 60,
};

export function computeUpdatedWordProgress(cur = {}, delta = 0, writeScores = null, now = Date.now()) {
  const prevLevel = Number(cur.level || 0);
  const wasGraduated = Boolean(cur.graduated);

  if (delta < 0) {
    // Missed or marked "Hay quên" -> wake from graduation if needed, review tomorrow
    const nextLvl = Math.max(1, Math.min(3, prevLevel - 1));
    return {
      ...cur,
      level: nextLvl,
      graduated: false,
      right: cur.right || 0,
      wrong: (cur.wrong || 0) + 1,
      nextReviewAt: now + 12 * 3600 * 1000, // Remind after 12h / next day
      writeScores: writeScores ? { ...(cur.writeScores || {}), ...writeScores } : cur.writeScores || {},
      updatedAt: now,
    };
  }

  if (delta > 0) {
    if (prevLevel >= 5 || wasGraduated) {
      // Answering right again at Level 5 -> Graduates! Sleeps permanently unless missed later
      return {
        ...cur,
        level: 5,
        graduated: true,
        right: (cur.right || 0) + 1,
        wrong: cur.wrong || 0,
        nextReviewAt: null,
        writeScores: writeScores ? { ...(cur.writeScores || {}), ...writeScores } : cur.writeScores || {},
        updatedAt: now,
      };
    }
    const nextLvl = Math.min(5, prevLevel + delta);
    const days = SRS_DAYS_BY_LEVEL[nextLvl] ?? 1;
    return {
      ...cur,
      level: nextLvl,
      graduated: false,
      right: (cur.right || 0) + 1,
      wrong: cur.wrong || 0,
      nextReviewAt: now + days * 86400 * 1000,
      writeScores: writeScores ? { ...(cur.writeScores || {}), ...writeScores } : cur.writeScores || {},
      updatedAt: now,
    };
  }

  return {
    ...cur,
    writeScores: writeScores ? { ...(cur.writeScores || {}), ...writeScores } : cur.writeScores || {},
    updatedAt: now,
  };
}

export const UNLEARNED_SNOOZE_MS = 5 * 86400 * 1000;

/**
 * Check whether a word is currently locked as "Chưa học":
 *  - `true`: manually locked in Vocab Sheet (permanent until unchecked)
 *  - `number` (timestamp): snoozed from Review for 5 days, automatically unlocks once `now >= ts`!
 */
export function isWordUnlearnedActive(unlearnedMap = {}, wordId, now = Date.now()) {
  const v = unlearnedMap?.[wordId];
  if (v === true) return true;
  if (typeof v === 'number' && v > now) return true;
  return false;
}

export function getUnlearnedDaysLeft(unlearnedMap = {}, wordId, now = Date.now()) {
  const v = unlearnedMap?.[wordId];
  if (typeof v === 'number' && v > now) {
    return Math.max(1, Math.ceil((v - now) / 86400000));
  }
  return 0;
}

/**
 * Select Smart Daily Review Queue with anti-burnout cap (default max 10 words/day!)
 * Priority:
 *  1. Words in weakWords notebook or high wrong count
 *  2. Newly learned fragile words (level 1-2)
 *  3. Words matching current targetHsk
 *  4. Level 3-5 words whose nextReviewAt <= now (excluding graduated words!)
 */
export function buildDueReviewQueue({
  vocabList = [],
  vocabProgress = {},
  unlearnedMap = {},
  weakWords = [],
  targetHsk = 1,
  cap = 10,
  now = Date.now(),
}) {
  const weakSet = new Set((weakWords || []).map((w) => w.hanzi));
  const candidates = [];

  for (const w of vocabList) {
    if (isWordUnlearnedActive(unlearnedMap, w.id, now)) continue; // Strictly exclude active "Chưa học"!
    const p = vocabProgress[w.id];
    const isWeak = weakSet.has(w.hanzi);
    if (!p && !isWeak) continue;
    if (p?.graduated && !isWeak) continue;

    const lvl = p?.level ?? 0;
    const dueAt = p?.nextReviewAt ?? 0;
    const isDue = isWeak || !p || lvl <= 1 || dueAt <= now;
    if (!isDue) continue;

    let priority = 0;
    if (isWeak) priority += 100;
    priority += Math.min(40, (p?.wrong || 0) * 12);
    if (lvl <= 2) priority += 30 - lvl * 8;
    if (w.hsk === targetHsk) priority += 15;
    if (dueAt > 0 && now > dueAt) {
      priority += Math.min(20, Math.floor((now - dueAt) / 86400000));
    }

    candidates.push({ word: w, progress: p, priority });
  }

  candidates.sort((a, b) => b.priority - a.priority);
  return {
    totalDueEligible: candidates.length,
    queue: candidates.slice(0, cap).map((c) => c.word),
    allOrdered: candidates.map((c) => c.word),
  };
}

export const DEFAULT_PROFILES_META = [
  { id: 1, name: 'User 1', avatar: '🔥', color: 'from-indigo-500 to-violet-600', pin: '' },
  { id: 2, name: 'User 2', avatar: '🌸', color: 'from-emerald-500 to-teal-600', pin: '' },
  { id: 3, name: 'User 3', avatar: '⚡', color: 'from-amber-500 to-orange-600', pin: '' },
];

export function makeEmptyProfileData(profileId) {
  return {
    profileId,
    targetHsk: 1,
    dailyGoalMinutes: 20,
    dismissedSuggestedHsk: 0,
    streak: { count: 0, lastDate: '' },
    studyLog: {},          // dateKey 'YYYY-MM-DD' -> { devices: { [deviceId]: { totalSec, byTab: { listen, vocab, sentence, other } } } }
    placementHistory: [],  // [{ id, takenAt, recommendedHsk, scorePct, breakdown: { listen, vocab, grammar } }]
    vocabProgress: {},     // wordId -> { level: 0..5, graduated, nextReviewAt, right, wrong, writeScores: {} }
    unlearnedIds: {},      // wordId -> true (Per-user "Chưa học" lock — excluded from Review until unchecked!)
    radicalsProgress: {},  // radicalChar -> { level: 0..5, right, wrong, writeScore }
    weakWords: [],         // array of word objects saved from dictation/writing mistakes
    dictationDone: {},     // lessonId -> { bestScore, completedAt, lastSentIdx }
    topicDone: {},         // situationId -> { completedAt }
    writingDone: {},       // promptId -> { bestScore, lastAnswer, updatedAt }
    updatedAt: Date.now(),
  };
}

export function makeEmptySharedData() {
  return {
    profilesMeta: DEFAULT_PROFILES_META,
    customVocab: [],       // merged by id
    customLessons: [],     // merged by id
    geminiKeyEnc: '',      // lightweight base64 obfuscation inside Secret Gist
    geminiModel: 'gemini-2.5-flash',
    updatedAt: Date.now(),
  };
}

/** Record active study seconds into current device's bucket for today */
export function addStudySecondsToLog(studyLog = {}, secondsToAdd = 5, tab = 'vocab', dateKey = getLocalDateKey()) {
  const devId = getDeviceId();
  const dayEntry = studyLog?.[dateKey] || { devices: {} };
  const devMap = dayEntry.devices || {};
  const prevDev = devMap[devId] || { totalSec: 0, byTab: {} };
  const bucket = ['listen', 'vocab', 'sentence'].includes(tab) ? tab : 'other';

  return {
    ...(studyLog || {}),
    [dateKey]: {
      devices: {
        ...devMap,
        [devId]: {
          totalSec: (prevDev.totalSec || 0) + secondsToAdd,
          byTab: {
            ...(prevDev.byTab || {}),
            [bucket]: (prevDev.byTab?.[bucket] || 0) + secondsToAdd,
          },
          updatedAt: Date.now(),
        },
      },
    },
  };
}

/** Merge studyLog across devices by taking max per (dateKey, deviceId) — 100% immune to Phone/PC overwrite! */
export function mergeStudyLogs(localLog = {}, remoteLog = {}) {
  const allDates = new Set([...Object.keys(remoteLog || {}), ...Object.keys(localLog || {})]);
  const out = {};

  allDates.forEach((dk) => {
    const lDevs = localLog?.[dk]?.devices || {};
    const rDevs = remoteLog?.[dk]?.devices || {};
    const devIds = new Set([...Object.keys(rDevs), ...Object.keys(lDevs)]);
    const mergedDevs = {};

    devIds.forEach((did) => {
      const a = lDevs[did];
      const b = rDevs[did];
      if (!a) mergedDevs[did] = b;
      else if (!b) mergedDevs[did] = a;
      else {
        mergedDevs[did] = (a.totalSec || 0) >= (b.totalSec || 0) ? a : b;
      }
    });

    out[dk] = { devices: mergedDevs };
  });

  return out;
}

/** Aggregate study metrics for Personal Study Time Dashboard */
export function computeStudyStats(studyLog = {}, dailyGoalMinutes = 20) {
  const getDayTotals = (dk) => {
    const devs = studyLog?.[dk]?.devices || {};
    let sec = 0;
    const byTab = { listen: 0, vocab: 0, sentence: 0, other: 0 };
    Object.values(devs).forEach((d) => {
      sec += d?.totalSec || 0;
      Object.entries(d?.byTab || {}).forEach(([k, v]) => {
        byTab[k] = (byTab[k] || 0) + (v || 0);
      });
    });
    return { sec, byTab };
  };

  const todayKey = getLocalDateKey();
  const todaySec = getDayTotals(todayKey).sec;

  let cumulativeSec = 0;
  let activeDaysCount = 0;
  const skillSec = { listen: 0, vocab: 0, sentence: 0, other: 0 };

  Object.keys(studyLog || {}).forEach((dk) => {
    const { sec, byTab } = getDayTotals(dk);
    if (sec > 0) {
      cumulativeSec += sec;
      if (sec >= 30) activeDaysCount += 1;
      skillSec.listen += byTab.listen || 0;
      skillSec.vocab += byTab.vocab || 0;
      skillSec.sentence += byTab.sentence || 0;
      skillSec.other += byTab.other || 0;
    }
  });

  // Last 7 days bar chart (oldest -> today)
  const last7Days = [];
  let last7Sec = 0;
  const weekdayShort = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
  for (let i = 6; i >= 0; i--) {
    const dt = new Date();
    dt.setDate(dt.getDate() - i);
    const dk = getLocalDateKey(dt);
    const sec = getDayTotals(dk).sec;
    last7Sec += sec;
    last7Days.push({
      dateKey: dk,
      label: i === 0 ? 'Nay' : weekdayShort[dt.getDay()],
      minutes: Math.round((sec / 60) * 10) / 10,
      sec,
      isToday: i === 0,
    });
  }

  const avgActiveDayMin = activeDaysCount > 0 ? Math.round(cumulativeSec / 60 / activeDaysCount) : 0;
  const avgLast7Min = Math.round(last7Sec / 60 / 7);

  return {
    todaySec,
    todayMin: Math.floor(todaySec / 60),
    dailyGoalMinutes: dailyGoalMinutes || 20,
    goalPct: Math.min(100, Math.round((todaySec / ((dailyGoalMinutes || 20) * 60)) * 100)),
    cumulativeSec,
    activeDaysCount,
    avgActiveDayMin,
    avgLast7Min,
    last7Days,
    skillSec,
  };
}

export function formatDurationVi(totalSec = 0) {
  const sec = Math.max(0, Math.floor(totalSec));
  if (sec < 60) return `${sec} giây`;
  const totalMin = Math.floor(sec / 60);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h === 0) return `${totalMin} phút`;
  return m > 0 ? `${h} giờ ${m} phút` : `${h} giờ`;
}

export function encodeSecret(str = '') {
  if (!str) return '';
  try {
    return btoa(unescape(encodeURIComponent(`phx:${str}`)));
  } catch {
    return '';
  }
}

export function decodeSecret(enc = '') {
  if (!enc) return '';
  try {
    const raw = decodeURIComponent(escape(atob(enc)));
    return raw.startsWith('phx:') ? raw.slice(4) : raw;
  } catch {
    return '';
  }
}

/** Merge two arrays of items by `id`, keeping latest `updatedAt` so items are NEVER lost (fixes 130 vs 122 bug!) */
export function mergeById(localArr = [], remoteArr = []) {
  const map = new Map();
  [...remoteArr, ...localArr].forEach((item) => {
    if (!item || !item.id) return;
    const prev = map.get(item.id);
    if (!prev || (item.updatedAt || 0) >= (prev.updatedAt || 0)) {
      map.set(item.id, item);
    }
  });
  return Array.from(map.values());
}

/** Merge profile progress safely so studying offline then reconnecting keeps highest progress */
export function mergeProfileData(localP, remoteP) {
  if (!remoteP) return localP;
  if (!localP) return remoteP;
  const vocabProgress = { ...(remoteP.vocabProgress || {}) };
  Object.entries(localP.vocabProgress || {}).forEach(([wid, lp]) => {
    const rp = vocabProgress[wid];
    if (!rp || (lp.updatedAt || 0) >= (rp.updatedAt || 0)) {
      vocabProgress[wid] = lp;
    }
  });

  const weakWords = mergeById(localP.weakWords || [], remoteP.weakWords || []);
  const unlearnedIds =
    (localP.updatedAt || 0) >= (remoteP.updatedAt || 0)
      ? localP.unlearnedIds || remoteP.unlearnedIds || {}
      : remoteP.unlearnedIds || localP.unlearnedIds || {};
  const radicalsProgress = { ...(remoteP.radicalsProgress || {}), ...(localP.radicalsProgress || {}) };
  const dictationDone = { ...(remoteP.dictationDone || {}), ...(localP.dictationDone || {}) };
  const topicDone = { ...(remoteP.topicDone || {}), ...(localP.topicDone || {}) };
  const writingDone = { ...(remoteP.writingDone || {}), ...(localP.writingDone || {}) };
  const studyLog = mergeStudyLogs(localP.studyLog || {}, remoteP.studyLog || {});
  const placementHistory = mergeById(localP.placementHistory || [], remoteP.placementHistory || []);

  const streak =
    (localP.streak?.lastDate || '') >= (remoteP.streak?.lastDate || '')
      ? localP.streak
      : remoteP.streak;

  return {
    ...remoteP,
    ...localP,
    vocabProgress,
    unlearnedIds,
    radicalsProgress,
    weakWords,
    dictationDone,
    topicDone,
    writingDone,
    studyLog,
    placementHistory,
    streak: streak || { count: 0, lastDate: '' },
    updatedAt: Math.max(localP.updatedAt || 0, remoteP.updatedAt || 0),
  };
}

/** Create a brand-new Secret Gist with 4 separated JSON files */
export async function createPhoenixGist(token, sharedData, p1, p2, p3) {
  const res = await fetch('https://api.github.com/gists', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token.trim()}`,
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      description: 'Chinese by Phoenix — Cloud Sync (3 Profiles + Shared Custom Lessons)',
      public: false,
      files: {
        'shared_custom.json': { content: JSON.stringify(sharedData, null, 2) },
        'profile_1.json': { content: JSON.stringify(p1, null, 2) },
        'profile_2.json': { content: JSON.stringify(p2, null, 2) },
        'profile_3.json': { content: JSON.stringify(p3, null, 2) },
      },
    }),
  });
  if (!res.ok) {
    throw new Error(`GitHub Gist lỗi (${res.status}): Kiểm tra lại quyền 'gist' của Token.`);
  }
  const data = await res.json();
  return data.id;
}

/** Pull from Gist and merge ONLY active profile + shared data without clobbering other users! */
export async function syncWithGist({ token, gistId, activeProfileId, localShared, localProfile, pushChanges = true }) {
  const headers = {
    Authorization: `Bearer ${token.trim()}`,
    Accept: 'application/vnd.github+json',
    'Content-Type': 'application/json',
  };

  const getRes = await fetch(`https://api.github.com/gists/${gistId.trim()}`, { headers });
  if (!getRes.ok) {
    throw new Error(`Không đọc được Gist (${getRes.status}). Hãy kiểm tra Token hoặc Gist ID.`);
  }
  const gist = await getRes.json();
  const files = gist.files || {};

  const parseFile = (name, fallback) => {
    try {
      return files[name]?.content ? JSON.parse(files[name].content) : fallback;
    } catch {
      return fallback;
    }
  };

  const remoteShared = parseFile('shared_custom.json', makeEmptySharedData());
  const profileFileName = `profile_${activeProfileId}.json`;
  const remoteProfile = parseFile(profileFileName, makeEmptyProfileData(activeProfileId));

  // Merge shared custom items by ID (never drops words/lessons!)
  const mergedShared = {
    ...remoteShared,
    ...localShared,
    profilesMeta:
      (localShared.updatedAt || 0) >= (remoteShared.updatedAt || 0)
        ? localShared.profilesMeta
        : remoteShared.profilesMeta || DEFAULT_PROFILES_META,
    customVocab: mergeById(localShared.customVocab, remoteShared.customVocab),
    customLessons: mergeById(localShared.customLessons, remoteShared.customLessons),
    geminiKeyEnc: localShared.geminiKeyEnc || remoteShared.geminiKeyEnc || '',
    geminiModel: localShared.geminiModel || remoteShared.geminiModel || 'gemini-2.5-flash',
    updatedAt: Date.now(),
  };

  const mergedProfile = mergeProfileData(localProfile, remoteProfile);

  if (pushChanges) {
    // CRITICAL: Only send shared_custom.json + active user's profile_X.json!
    // Other users' profile files in the Gist remain 100% untouched!
    const patchRes = await fetch(`https://api.github.com/gists/${gistId.trim()}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({
        files: {
          'shared_custom.json': { content: JSON.stringify(mergedShared, null, 2) },
          [profileFileName]: { content: JSON.stringify(mergedProfile, null, 2) },
        },
      }),
    });
    if (!patchRes.ok) {
      throw new Error(`Ghi lên Gist thất bại (${patchRes.status}).`);
    }
  }

  return { mergedShared, mergedProfile };
}

/** Build Pair URL for User 1 / User 2 / User 3 (uses URL hash so token is never sent over HTTP referer) */
export function buildPairUrl({ token, gistId, profileId }) {
  const payload = btoa(
    unescape(
      encodeURIComponent(
        JSON.stringify({
          t: token.trim(),
          g: gistId.trim(),
          p: profileId,
        })
      )
    )
  );
  const base = `${location.origin}${location.pathname}`;
  return `${base}#pair=${payload}`;
}

export function consumePairUrlFromHash() {
  try {
    if (!location.hash.startsWith('#pair=')) return null;
    const raw = location.hash.slice(6);
    const parsed = JSON.parse(decodeURIComponent(escape(atob(raw))));
    history.replaceState(null, '', location.pathname + location.search);
    if (parsed?.t && parsed?.g) {
      return {
        token: parsed.t,
        gistId: parsed.g,
        profileId: [1, 2, 3].includes(Number(parsed.p)) ? Number(parsed.p) : 1,
      };
    }
  } catch {}
  return null;
}

export function touchDailyStreak(streak = { count: 0, lastDate: '' }) {
  const today = getLocalDateKey();
  if (streak.lastDate === today) return streak;
  const yDate = new Date();
  yDate.setDate(yDate.getDate() - 1);
  const yesterday = getLocalDateKey(yDate);
  const count = streak.lastDate === yesterday ? (streak.count || 0) + 1 : 1;
  return { count, lastDate: today };
}
