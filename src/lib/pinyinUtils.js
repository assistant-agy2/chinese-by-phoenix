import { pinyin } from 'pinyin-pro';

export const HAN_RE = /[\u4e00-\u9fff]/g;
export const PUNCT_RE = /[，。！？、；：“”‘’（）《》,.!?;:"'()\s\-—…]/g;

export function hanOnly(str = '') {
  return (str.match(HAN_RE) || []).join('');
}

export function cleanSentence(str = '') {
  return str.replace(PUNCT_RE, '').trim();
}

const TONE_MAP = {
  a: ['ā', 'á', 'ǎ', 'à', 'a'],
  e: ['ē', 'é', 'ě', 'è', 'e'],
  i: ['ī', 'í', 'ǐ', 'ì', 'i'],
  o: ['ō', 'ó', 'ǒ', 'ò', 'o'],
  u: ['ū', 'ú', 'ǔ', 'ù', 'u'],
  ü: ['ǖ', 'ǘ', 'ǚ', 'ǜ', 'ü'],
  v: ['ǖ', 'ǘ', 'ǚ', 'ǜ', 'ü'],
};

const INLINE_TONE_STR = {
  a: 'āáǎà',
  e: 'ēéěè',
  i: 'īíǐì',
  o: 'ōóǒò',
  u: 'ūúǔù',
  ü: 'ǖǘǚǜ',
  A: 'ĀÁǍÀ',
  E: 'ĒÉĚÈ',
  I: 'ĪÍǏÌ',
  O: 'ŌÓǑÒ',
  U: 'ŪÚǓÙ',
  Ü: 'ǕǗǙǛ',
};

const REVERSE_TONE = {};
Object.entries(TONE_MAP).forEach(([base, arr]) => {
  arr.forEach((ch, idx) => {
    const b = base === 'v' ? 'v' : base === 'ü' ? 'v' : base;
    REVERSE_TONE[ch] = [b, idx + 1];
  });
});

/** Convert tone-marked syllable (e.g. "nǐ") to numbered ("ni3") */
export function toNumberedSyllable(syl = '') {
  let tone = 5;
  let out = '';
  for (const ch of syl.toLowerCase().trim()) {
    if (REVERSE_TONE[ch]) {
      const [b, t] = REVERSE_TONE[ch];
      out += b;
      if (t >= 1 && t <= 4) tone = t;
    } else if (/[1-5]/.test(ch)) {
      tone = Number(ch);
    } else if (/[a-z]/.test(ch)) {
      out += ch;
    }
  }
  if (!out) return '';
  return `${out}${tone}`;
}

/** Live inline converter: typing "ni3 hao3" or "lv4" immediately turns into "nǐ hǎo" / "lǜ" */
export function markSyllableInline(syl = '', tone = '5') {
  const s = syl.replace(/u:/g, 'ü').replace(/U:/g, 'Ü').replace(/v/g, 'ü').replace(/V/g, 'Ü');
  const t = parseInt(tone, 10);
  if (!t || t === 5) return s;
  const low = s.toLowerCase();
  let idx = -1;
  if (low.includes('a')) idx = low.indexOf('a');
  else if (low.includes('e')) idx = low.indexOf('e');
  else if (low.includes('ou')) idx = low.indexOf('o');
  else {
    for (let i = low.length - 1; i >= 0; i--) {
      if ('aeiouü'.includes(low[i])) {
        idx = i;
        break;
      }
    }
  }
  if (idx < 0) return s + tone;
  const ch = s[idx];
  const rep = INLINE_TONE_STR[ch]?.[t - 1];
  return rep ? s.slice(0, idx) + rep + s.slice(idx + 1) : s + tone;
}

export function liveNumToTone(str = '') {
  return (str || '').replace(/([a-zA-ZüÜvV:]+)([1-5])/g, (_, s, t) => markSyllableInline(s, t));
}

/** Convert numbered pinyin input (e.g. "ni3 hao3") to tone marks ("nǐ hǎo") */
export function numberedToToneMarks(input = '') {
  return liveNumToTone(input);
}

export function stripPinyinTones(s = '') {
  return (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC');
}

export function normPinyinCompare(s = '') {
  return liveNumToTone((s || '').trim())
    .toLowerCase()
    .normalize('NFC')
    .replace(/u:|v/g, 'ü')
    .replace(/[\s'’\-·.,!?，。！？]/g, '');
}

/**
 * Compare user Pinyin against expected Pinyin (supports tone marks OR numbered ni3 hao3, ignores spaces)
 * Returns: 'empty' | 'correct' | 'tone' | 'wrong'
 */
export function comparePinyinAnswer(input = '', answer = '') {
  const a = normPinyinCompare(input);
  const b = normPinyinCompare(answer);
  if (!a) return 'empty';
  if (a === b) return 'correct';
  if (stripPinyinTones(a) === stripPinyinTones(b)) return 'tone';
  return 'wrong';
}

const stripViDiacritics = (s = '') =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');

const normViText = (s = '') =>
  (s || '')
    .toLowerCase()
    .normalize('NFC')
    .replace(/\(.*?\)/g, ' ')
    .replace(/[.,;:!?"'“”…\-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * Smart Vietnamese meaning matcher:
 *  - Accepts any single synonym OR multiple synonyms in ANY order (e.g. "Quá, lắm" vs "lắm, quá, rất")!
 *  - Supports unaccented Vietnamese ('nearly').
 * Returns: 'empty' | 'correct' | 'nearly' | 'wrong'
 */
export function compareMeaningAnswer(input = '', meaning = '') {
  const a = normViText(input);
  if (!a) return 'empty';

  const splitParts = (str = '') =>
    str
      .replace(/\(.*?\)/g, '')
      .split(/[,;/·]|\bhoặc\b|\bvà\b/i)
      .map(normViText)
      .filter(Boolean);

  const alts = Array.from(new Set([normViText(meaning), ...splitParts(meaning)].filter(Boolean)));
  const userParts = splitParts(input);

  const matchOne = (x, alt) => {
    if (!x || !alt) return false;
    if (x === alt) return true;
    const X = ` ${x} `;
    const A = ` ${alt} `;
    if (A.includes(X) && x.length / alt.length >= 0.5) return true;
    if (X.includes(A) && alt.length / x.length >= 0.5) return true;
    return false;
  };

  const checkAllParts = (useStrip) => {
    const targetList = useStrip ? alts.map(stripViDiacritics) : alts;
    const whole = useStrip ? stripViDiacritics(a) : a;
    if (targetList.some((alt) => matchOne(whole, alt))) return true;
    if (userParts.length >= 2) {
      const parts = useStrip ? userParts.map(stripViDiacritics) : userParts;
      return parts.every((pt) => targetList.some((alt) => matchOne(pt, alt)));
    }
    return false;
  };

  if (checkAllParts(false)) return 'correct';
  if (checkAllParts(true)) return 'nearly';
  return 'wrong';
}

export function getAutoPinyin(hanzi = '') {
  try {
    return pinyin(hanzi, { toneType: 'symbol' });
  } catch {
    return '';
  }
}

/**
 * Live Pinyin Validator against Chinese characters (for Smart VocabForm & PinyinAuditModal):
 * Detects missing syllables, extra syllables, tone mismatches, or spelling mismatches,
 * and returns a 1-click auto-fix suggestion (`fixed`).
 */
export function auditWordPinyin(hanzi = '', userPy = '') {
  const cleanH = hanOnly(hanzi);
  if (!cleanH || !(userPy || '').trim()) {
    return { status: 'empty', message: '', fixed: '' };
  }
  const expectedSym = getAutoPinyin(cleanH);
  const cmp = comparePinyinAnswer(userPy, expectedSym);
  if (cmp === 'correct') {
    return { status: 'ok', message: '', fixed: expectedSym };
  }
  if (cmp === 'tone') {
    return {
      status: 'tone',
      message: `Lệch thanh điệu so với chữ Hán (gợi ý chuẩn: “${expectedSym}”).`,
      fixed: expectedSym,
    };
  }
  // Check polyphone readings per character before flagging hard error
  try {
    const chars = Array.from(cleanH);
    const allReadingsPerChar = chars.map((ch) =>
      pinyin(ch, { multiple: true, toneType: 'num', type: 'array' }).map(toNumberedSyllable)
    );
    const gotNums = liveNumToTone(userPy)
      .trim()
      .split(/[\s'’\-]+/)
      .filter(Boolean)
      .map(toNumberedSyllable);
    if (
      gotNums.length === chars.length &&
      gotNums.every((g, i) =>
        allReadingsPerChar[i].some(
          (r) => r === g || r.slice(0, -1) === g.slice(0, -1)
        )
      )
    ) {
      return {
        status: 'note',
        message: `Chữ đa âm hoặc biến điệu (âm phổ biến: “${expectedSym}”).`,
        fixed: expectedSym,
      };
    }
  } catch {}

  return {
    status: 'error',
    message: `Pinyin không khớp chữ Hán “${cleanH}” (chuẩn: “${expectedSym}”).`,
    fixed: expectedSym,
  };
}

export function getSyllablesArray(hanzi = '') {
  const chars = Array.from(hanOnly(hanzi));
  if (!chars.length) return [];
  try {
    const nums = pinyin(chars.join(''), { toneType: 'num', type: 'array' });
    const syms = pinyin(chars.join(''), { toneType: 'symbol', type: 'array' });
    return chars.map((ch, i) => ({
      ch,
      num: toNumberedSyllable(nums[i] || ''),
      sym: syms[i] || '',
    }));
  } catch {
    return chars.map((ch) => ({ ch, num: '', sym: '' }));
  }
}

/**
 * Compare user dictation answer against target sentence.
 * Supports mode = 'hanzi' (character diff) or 'pinyin' (syllable + tone number diff).
 */
export function diffDictation(targetHanzi, userInput, mode = 'hanzi') {
  const expected = getSyllablesArray(targetHanzi);
  if (!expected.length) return { score: 100, exact: true, tokens: [] };

  if (mode === 'pinyin') {
    const rawTokens = userInput
      .trim()
      .replace(/[.,!?;:，。！？]/g, ' ')
      .split(/\s+/)
      .filter(Boolean)
      .map(toNumberedSyllable);

    let okCount = 0;
    const tokens = expected.map((exp, i) => {
      const got = rawTokens[i] || '';
      const exact = got === exp.num || (exp.num.endsWith('5') && got.slice(0, -1) === exp.num.slice(0, -1));
      const baseOnly = !exact && got && got.slice(0, -1) === exp.num.slice(0, -1);
      if (exact) okCount += 1;
      else if (baseOnly) okCount += 0.5;
      return {
        ch: exp.ch,
        sym: exp.sym,
        expected: exp.num,
        got,
        status: exact ? 'ok' : baseOnly ? 'tone' : 'miss',
      };
    });
    const score = Math.round((okCount / expected.length) * 100);
    return { score, exact: score === 100 && rawTokens.length === expected.length, tokens };
  }

  // Hanzi mode
  const gotChars = Array.from(hanOnly(userInput));
  let okCount = 0;
  const tokens = expected.map((exp, i) => {
    const got = gotChars[i] || '';
    const exact = got === exp.ch;
    let sameSound = false;
    if (!exact && got) {
      try {
        const gotNum = toNumberedSyllable(pinyin(got, { toneType: 'num' }));
        sameSound = gotNum === exp.num;
      } catch {}
    }
    if (exact) okCount += 1;
    else if (sameSound) okCount += 0.4;
    return {
      ch: exp.ch,
      sym: exp.sym,
      got,
      status: exact ? 'ok' : sameSound ? 'homophone' : 'miss',
    };
  });
  const score = Math.round((okCount / expected.length) * 100);
  return { score, exact: score === 100 && gotChars.length === expected.length, tokens };
}

/* Subtle Sound & Confetti helpers (Indigo-Slate signature feel) */
let audioCtx = null;
export const Sound = {
  play(type = 'tick', muted = false) {
    if (muted) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      if (type === 'correct') {
        osc.frequency.setValueAtTime(587.33, now);
        osc.frequency.setValueAtTime(880, now + 0.08);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        osc.start(now);
        osc.stop(now + 0.25);
      } else if (type === 'perfect') {
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.setValueAtTime(659.25, now + 0.07);
        osc.frequency.setValueAtTime(1046.5, now + 0.15);
        gain.gain.setValueAtTime(0.09, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
        osc.start(now);
        osc.stop(now + 0.36);
      } else if (type === 'wrong') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(220, now);
        osc.frequency.setValueAtTime(165, now + 0.1);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
        osc.start(now);
        osc.stop(now + 0.26);
      } else {
        osc.frequency.setValueAtTime(660, now);
        gain.gain.setValueAtTime(0.03, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
        osc.start(now);
        osc.stop(now + 0.06);
      }
    } catch {}
  },
};

export function fireConfetti(count = 60) {
  const colors = ['#4f46e5', '#6366f1', '#10b981', '#f59e0b', '#f43f5e', '#8b5cf6'];
  for (let i = 0; i < count; i++) {
    const el = document.createElement('div');
    el.className = 'confetti-piece';
    el.style.left = `${Math.random() * 100}vw`;
    el.style.width = `${6 + Math.random() * 6}px`;
    el.style.height = `${8 + Math.random() * 8}px`;
    el.style.background = colors[i % colors.length];
    el.style.setProperty('--dx', `${(Math.random() - 0.5) * 220}px`);
    el.style.setProperty('--rot', `${360 + Math.random() * 720}deg`);
    el.style.setProperty('--dur', `${1.4 + Math.random() * 1.1}s`);
    el.style.setProperty('--delay', `${Math.random() * 0.25}s`);
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 2900);
  }
}
