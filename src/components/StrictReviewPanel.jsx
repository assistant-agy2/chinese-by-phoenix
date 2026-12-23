import React, { useEffect, useMemo, useRef, useState } from 'react';
import HanziWriter from 'hanzi-writer';
import { speakChinese } from '../lib/audioEngine';
import {
  compareMeaningAnswer,
  comparePinyinAnswer,
  fireConfetti,
  hanOnly,
  liveNumToTone,
  Sound,
  stripPinyinTones,
} from '../lib/pinyinUtils';
import {
  buildDueReviewQueue,
  getLocalDateKey,
  isWordUnlearnedActive,
  UNLEARNED_SNOOZE_MS,
} from '../lib/storageAndSync';
import { Btn, CARD, cx, Segmented, SpeakButton } from './SharedUI';

const DAILY_CAP = 10;
const WRITE_PASS = 60;

function ToneQuickBar({ onInsert }) {
  const keys = [
    ['1', 'ā'],
    ['2', 'á'],
    ['3', 'ǎ'],
    ['4', 'à'],
    ['ü', 'ü'],
  ];
  return (
    <div className="inline-flex gap-1">
      {keys.map(([k, label]) => (
        <button
          key={k}
          type="button"
          tabIndex={-1}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onInsert(k)}
          className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-indigo-100 hover:text-indigo-700 dark:bg-slate-800 dark:hover:bg-indigo-500/20 text-xs font-bold transition"
        >
          {label}
        </button>
      ))}
    </div>
  );
}

const STATUS_MSG = {
  correct: ['fa-circle-check text-emerald-500', 'Chính xác!'],
  nearly: ['fa-circle-check text-amber-500', 'Đúng nghĩa (thiếu dấu tiếng Việt)'],
  tone: ['fa-triangle-exclamation text-amber-500', 'Đúng âm nhưng SAI THANH ĐIỆU!'],
  wrong: ['fa-circle-xmark text-rose-500', 'Chưa đúng'],
  empty: ['fa-circle-xmark text-rose-500', 'Bỏ trống (tính chưa thuộc)'],
};

/**
 * Strict Zero-Hint Active Recall Review Engine — Upgraded with Chinese-Vocabulary UX:
 *  - Strictly excludes words marked `Chưa học` (`unlearnedMap`)!
 *  - Supports filtering by Textbook Lesson (`Bài 1 -> Bài 30`)!
 *  - `Bỏ qua (Esc)`: Skips without marking wrong, re-inserts 3-5 items later in queue!
 *  - `Enter` key advances seamlessly from Check -> Next Question!
 *  - Combo 🔥 streak counter + per-character handwriting score badges + offline keyboard fallback!
 */
export default function StrictReviewPanel({
  vocab = [],
  vocabProgress = {},
  unlearnedMap = {},
  weakWords = [],
  lessonFilter = 0,
  onChangeLessonFilter,
  jumpWordId = '',
  targetHsk = 1,
  dark = true,
  onUpdateWordProgress,
  onMarkKnownPermanent,
  onSnoozeUnlearned5Days,
  onAddWeakWord,
  onInspectChar,
  onGoSheet,
}) {
  const [mode, setMode] = useState(() => localStorage.getItem('phoenix-strict-mode') || 'A');
  const [scope, setScope] = useState('daily10'); // 'daily10' | 'all'
  const [cap, setCap] = useState(DAILY_CAP);

  const [queueIds, setQueueIds] = useState([]);
  const [pos, setPos] = useState(0);
  const [inputs, setInputs] = useState({ hanzi: '', pinyin: '', meaning: '' });
  const [hintLevel, setHintLevel] = useState(0);
  const [result, setResult] = useState(null);
  const [session, setSession] = useState({ right: 0, total: 0, combo: 0, skipped: 0 });
  const [skipMsg, setSkipMsg] = useState('');

  // Mode C Handwriting per-character state
  const [charIdx, setCharIdx] = useState(0);
  const [charScores, setCharScores] = useState({}); // idx -> numeric score 0..100
  const [padNonce, setPadNonce] = useState(0);
  const [padErr, setPadErr] = useState(false);
  const [useKbFallback, setUseKbFallback] = useState(false);
  const writerRef = useRef(null);
  const boxRef = useRef(null);

  useEffect(() => {
    localStorage.setItem('phoenix-strict-mode', mode);
  }, [mode]);

  const availableLessons = useMemo(() => {
    const s = new Set();
    vocab.forEach((w) => {
      if (w.lesson > 0) s.add(w.lesson);
    });
    return Array.from(s).sort((a, b) => a - b);
  }, [vocab]);

  // Filter out words marked "Chưa học" (permanent or active 5-day snooze) & words marked "Đã thuộc / Đã biết sẵn" (graduated!)
  const eligibleVocab = useMemo(() => {
    const now = Date.now();
    return vocab.filter((w) => {
      if (w.id === jumpWordId) return true;
      if (isWordUnlearnedActive(unlearnedMap, w.id, now)) return false;
      if (vocabProgress?.[w.id]?.graduated) return false;
      if (lessonFilter > 0 && Number(w.lesson) !== Number(lessonFilter)) return false;
      return true;
    });
  }, [vocab, unlearnedMap, vocabProgress, lessonFilter, jumpWordId]);

  // 4-Metric Vocab Summary Strip (Đã biết sẵn | Đã học | Chưa học | Học hôm nay)
  const vocabStats = useMemo(() => {
    const now = Date.now();
    const todayKey = getLocalDateKey(new Date(now));
    let known = 0;
    let learned = 0;
    let unlearned = 0;
    let todayCount = 0;
    vocab.forEach((w) => {
      const p = vocabProgress?.[w.id];
      const isUn = isWordUnlearnedActive(unlearnedMap, w.id, now);
      if (p?.updatedAt && getLocalDateKey(new Date(p.updatedAt)) === todayKey) {
        todayCount++;
      }
      if (isUn) {
        unlearned++;
      } else if (p?.graduated) {
        known++;
      } else if ((p?.level || 0) >= 1) {
        learned++;
      } else {
        unlearned++;
      }
    });
    return { known, learned, unlearned, todayCount, total: vocab.length };
  }, [vocab, vocabProgress, unlearnedMap]);

  // Build ordered queue whenever scope / lessonFilter / targetHsk / jumpWordId changes
  const rebuildQueue = () => {
    if (!eligibleVocab.length) {
      setQueueIds([]);
      setPos(0);
      return;
    }
    if (jumpWordId && eligibleVocab.some((w) => w.id === jumpWordId)) {
      const rest = eligibleVocab.filter((w) => w.id !== jumpWordId).map((w) => w.id);
      setQueueIds([jumpWordId, ...rest.slice(0, cap - 1)]);
      setPos(0);
      return;
    }
    if (scope === 'daily10' && !lessonFilter) {
      const due = buildDueReviewQueue({
        vocabList: eligibleVocab,
        vocabProgress,
        unlearnedMap,
        weakWords,
        targetHsk,
        cap,
      });
      const list = due.queue.length > 0 ? due.queue : eligibleVocab.slice(0, cap);
      setQueueIds(list.map((w) => w.id));
      setPos(0);
      return;
    }
    // Sort lower-mastery words first with gentle randomization (like Chinese-Vocabulary!)
    const weighted = eligibleVocab.map((w) => ({
      id: w.id,
      k: (vocabProgress[w.id]?.level || 0) + Math.random() * 2.2,
    }));
    weighted.sort((a, b) => a.k - b.k);
    setQueueIds(weighted.map((x) => x.id));
    setPos(0);
  };

  useEffect(() => {
    rebuildQueue();
  }, [scope, cap, lessonFilter, targetHsk, jumpWordId, eligibleVocab.length]);

  const safePos = pos < queueIds.length ? pos : 0;
  const word = useMemo(
    () => eligibleVocab.find((w) => w.id === queueIds[safePos]) || eligibleVocab[0] || null,
    [eligibleVocab, queueIds, safePos]
  );
  const wordChars = useMemo(() => (word ? Array.from(hanOnly(word.hanzi)) : []), [word?.id]);
  const activeChar = wordChars[charIdx] || wordChars[0] || '';

  const resetQuestionState = () => {
    setInputs({ hanzi: '', pinyin: '', meaning: '' });
    setHintLevel(0);
    setResult(null);
    setSkipMsg('');
    setCharIdx(0);
    setCharScores({});
    setPadErr(false);
    setUseKbFallback(false);
  };

  useEffect(() => {
    resetQuestionState();
  }, [word?.id, mode]);

  // Enter to advance when result is already visible
  const nextRef = useRef(null);
  useEffect(() => {
    if (!result) return;
    const onKey = (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        nextRef.current?.();
      }
    };
    const t = setTimeout(() => window.addEventListener('keydown', onKey), 180);
    return () => {
      clearTimeout(t);
      window.removeEventListener('keydown', onKey);
    };
  }, [result]);

  // Mode C: Blank Mi-Zi-Ge Handwriting Pad (Zero outline, per-character score badge, offline fallback!)
  useEffect(() => {
    if (mode !== 'C' || useKbFallback || !activeChar || !boxRef.current || result) return;
    if (charScores[charIdx] !== undefined) return;
    boxRef.current.innerHTML = '';
    setPadErr(false);
    let cancelled = false;
    let mistakes = 0;
    let usedHint = false;

    try {
      const writer = HanziWriter.create(boxRef.current, activeChar, {
        width: 224,
        height: 224,
        padding: 14,
        showOutline: false,
        showCharacter: false,
        highlightOnComplete: true,
        strokeColor: dark ? '#e2e8f0' : '#0f172a',
        highlightColor: '#10b981',
        drawingColor: '#4f46e5',
        drawingWidth: 7,
        onLoadCharDataError: () => {
          if (!cancelled) setPadErr(true);
        },
      });
      writerRef.current = {
        hint: () => {
          usedHint = true;
          writer.hintStroke?.();
        },
      };
      writer.quiz({
        leniency: 1.15,
        showHintAfterMisses: false,
        onMistake: (d) => {
          if (cancelled) return;
          mistakes = d.totalMistakes;
          Sound.play('wrong');
        },
        onCorrectStroke: () => {
          if (cancelled) return;
          Sound.play('tick');
        },
        onComplete: () => {
          if (cancelled) return;
          const rawScore = Math.max(35, 100 - mistakes * 12);
          const finalCharScore = usedHint ? Math.min(60, rawScore) : rawScore;
          Sound.play('correct');
          setCharScores((prev) => {
            const next = { ...prev, [charIdx]: finalCharScore };
            if (charIdx + 1 < wordChars.length) {
              setTimeout(() => {
                if (!cancelled) setCharIdx((c) => c + 1);
              }, 420);
            }
            return next;
          });
        },
      });
    } catch {
      setPadErr(true);
    }
    return () => {
      cancelled = true;
      if (boxRef.current) boxRef.current.innerHTML = '';
    };
  }, [mode, useKbFallback, activeChar, charIdx, padNonce, dark, result]);

  const handleToneInsert = (k) => {
    setInputs((s) => ({
      ...s,
      pinyin: k === 'ü' ? `${s.pinyin}ü` : liveNumToTone(`${s.pinyin}${k}`),
    }));
  };

  const finalizeGrade = (gradeObj, writeScoreMap = null) => {
    setResult(gradeObj);
    const nextCombo = gradeObj.ok ? session.combo + 1 : 0;
    setSession((s) => ({
      ...s,
      right: s.right + (gradeObj.ok ? 1 : 0),
      total: s.total + 1,
      combo: nextCombo,
    }));
    if (gradeObj.ok) {
      Sound.play(nextCombo >= 5 && nextCombo % 5 === 0 ? 'perfect' : 'correct');
      if (nextCombo >= 5 && nextCombo % 5 === 0) fireConfetti(55);
      onUpdateWordProgress?.(word.id, 1, writeScoreMap);
    } else {
      Sound.play('wrong');
      onUpdateWordProgress?.(word.id, -1, writeScoreMap);
      onAddWeakWord?.(word);
    }
    setTimeout(() => speakChinese(word.hanzi, { rate: 0.95 }), 220);
  };

  const handleCheck = (e) => {
    e?.preventDefault?.();
    if (!word || result) return;

    if (mode === 'A') {
      const p = comparePinyinAnswer(inputs.pinyin, word.pinyin);
      const m = compareMeaningAnswer(inputs.meaning, word.meaning);
      const ok = p === 'correct' && (m === 'correct' || m === 'nearly');
      finalizeGrade({ ok, p, m });
      return;
    }

    if (mode === 'B' || (mode === 'C' && useKbFallback)) {
      const gotH = hanOnly(inputs.hanzi);
      const expH = hanOnly(word.hanzi);
      const h = !gotH ? 'empty' : gotH === expH ? 'correct' : 'wrong';
      const p = comparePinyinAnswer(inputs.pinyin, word.pinyin);
      const ok = h === 'correct' && p === 'correct';
      finalizeGrade({ ok, h, p });
      return;
    }

    // Mode C Handwriting verdict
    const allWrittenPass =
      wordChars.length > 0 && wordChars.every((_, idx) => (charScores[idx] ?? 0) >= WRITE_PASS);
    const h = Object.keys(charScores).length === 0 ? 'empty' : allWrittenPass ? 'correct' : 'wrong';
    const p = comparePinyinAnswer(inputs.pinyin, word.pinyin);
    const ok = h === 'correct' && p === 'correct';
    const perCharMap = {};
    wordChars.forEach((ch, idx) => {
      if (charScores[idx] !== undefined) perCharMap[ch] = charScores[idx];
    });
    finalizeGrade({ ok, h, p }, perCharMap);
  };

  // Skip ("Bỏ qua" / Esc): Does NOT penalize score; re-inserts word 3-5 positions later!
  const handleSkip = () => {
    if (!word || result) return;
    Sound.play('tick');
    resetQuestionState();
    setSession((s) => ({ ...s, skipped: s.skipped + 1 }));
    setQueueIds((q) => {
      if (q.length <= 1) return q;
      const nq = [...q];
      const [removed] = nq.splice(safePos, 1);
      const insertAt = Math.min(nq.length, safePos + 3 + Math.floor(Math.random() * 3));
      nq.splice(insertAt, 0, removed);
      return nq;
    });
    setSkipMsg('⏭️ Đã tạm bỏ qua — từ này sẽ hỏi lại sau vài câu (không trừ điểm).');
  };

  const handleMarkKnownPermanent = () => {
    if (!word) return;
    Sound.play('perfect');
    const removedId = word.id;
    onMarkKnownPermanent?.(removedId);
    resetQuestionState();
    setQueueIds((q) => {
      const next = q.filter((id) => id !== removedId);
      if (safePos >= next.length) setPos(0);
      return next;
    });
    setSkipMsg(`✅ Đã đánh dấu “${word.hanzi}” là Đã thuộc — từ này sẽ không xuất hiện lại nữa!`);
  };

  const handleSnoozeUnlearned = () => {
    if (!word) return;
    Sound.play('tick');
    const removedId = word.id;
    onSnoozeUnlearned5Days?.(removedId, Date.now() + UNLEARNED_SNOOZE_MS);
    resetQuestionState();
    setQueueIds((q) => {
      const next = q.filter((id) => id !== removedId);
      if (safePos >= next.length) setPos(0);
      return next;
    });
    setSkipMsg(`⏳ Đã chuyển “${word.hanzi}” sang Chưa học — sẽ tự hiện lại sau 5 ngày!`);
  };

  const handleFailGiveUp = () => {
    if (!word || result) return;
    finalizeGrade({
      ok: false,
      gaveUp: true,
      h: mode !== 'A' ? 'empty' : undefined,
      p: comparePinyinAnswer(inputs.pinyin, word.pinyin),
      m: mode === 'A' ? compareMeaningAnswer(inputs.meaning, word.meaning) : undefined,
    });
  };

  const handleNextWord = () => {
    resetQuestionState();
    if (safePos + 1 >= queueIds.length) {
      rebuildQueue();
    } else {
      setPos(safePos + 1);
    }
  };
  nextRef.current = handleNextWord;

  const onInputKeyDown = (e) => {
    if (e.nativeEvent?.isComposing || e.keyCode === 229) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      handleSkip();
    }
  };

  if (!word) {
    return (
      <div className={cx(CARD, 'p-6 text-center space-y-3')}>
        <div className="text-3xl">📚</div>
        <div className="font-extrabold text-base">
          Tất cả từ ở bộ lọc này đang được tích “Chưa học”!
        </div>
        <p className="text-xs text-slate-400 max-w-md mx-auto">
          Hãy sang bảng <b>Kho từ</b> và bỏ dấu tích cột <b>Chưa học</b> cho những từ bạn muốn đưa vào ôn tập nhé.
        </p>
        <Btn icon="fa-table-list" onClick={onGoSheet}>
          Mở Kho từ vựng để chọn từ học
        </Btn>
      </div>
    );
  }

  const renderFieldFeedback = (st) => {
    if (!st || !STATUS_MSG[st]) return null;
    return (
      <div className="mt-1 text-xs font-semibold flex items-center gap-1.5">
        <i className={cx('fa-solid', STATUS_MSG[st][0])} />
        <span>{STATUS_MSG[st][1]}</span>
      </div>
    );
  };

  return (
    <div className="space-y-3">
      {/* Top Bar: 3 Modes + Lesson Filter + Session Combo Badges */}
      <div className={cx(CARD, 'p-3 sm:p-3.5 space-y-2.5')}>
        <div className="flex items-center justify-between flex-wrap gap-2">
          <Segmented
            value={mode}
            onChange={setMode}
            options={[
              { value: 'A', label: '1. Hán tự → Pinyin & Nghĩa', icon: 'fa-language' },
              { value: 'B', label: '2. Nghĩa → Gõ Chữ & Pinyin', icon: 'fa-keyboard' },
              { value: 'C', label: '3. Nghĩa → Viết tay & Pinyin', icon: 'fa-pen-nib' },
            ]}
          />

          <div className="flex items-center gap-1.5 flex-wrap text-xs">
            <select
              value={lessonFilter}
              onChange={(e) => onChangeLessonFilter?.(Number(e.target.value))}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 font-bold text-indigo-400"
            >
              <option value={0}>Mọi bài đã mở ({eligibleVocab.length})</option>
              {availableLessons.map((n) => (
                <option key={n} value={n}>
                  Ôn Bài {n}
                </option>
              ))}
            </select>

            {!lessonFilter && (
              <button
                type="button"
                onClick={() => setScope((s) => (s === 'daily10' ? 'all' : 'daily10'))}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 font-bold text-slate-300"
              >
                {scope === 'daily10' ? `Trần ${cap} từ` : 'Tất cả'}
              </button>
            )}

            <span className="px-2.5 py-1.5 rounded-xl bg-emerald-500/15 text-emerald-300 font-extrabold">
              ✓ {session.right}/{session.total}
            </span>
            {session.combo >= 2 && (
              <span className="px-2 py-1.5 rounded-xl bg-amber-500/20 text-amber-300 font-extrabold">
                🔥 x{session.combo}
              </span>
            )}
          </div>
        </div>

        {/* Thin Progress Bar */}
        <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-indigo-500 to-emerald-500 transition-all duration-300"
            style={{ width: `${((safePos + (result ? 1 : 0)) / Math.max(1, queueIds.length)) * 100}%` }}
          />
        </div>
      </div>

      {skipMsg && (
        <div className="text-xs text-center text-indigo-400 font-semibold anim-fade-up">{skipMsg}</div>
      )}

      {/* Compact 4-Metric Progress Strip (Đã biết sẵn | Đã học | Chưa học | Học hôm nay) */}
      <div className={cx(CARD, 'px-3 py-2.5')}>
        <div className="grid grid-cols-4 gap-1.5 text-center">
          <div className="rounded-xl bg-emerald-500/10 py-1.5 px-1">
            <div className="text-base sm:text-lg font-extrabold text-emerald-500 dark:text-emerald-400 leading-none tabular-nums">
              {vocabStats.known}
            </div>
            <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 mt-1 truncate">
              Đã biết sẵn
            </div>
          </div>
          <div className="rounded-xl bg-indigo-500/10 py-1.5 px-1">
            <div className="text-base sm:text-lg font-extrabold text-indigo-500 dark:text-indigo-400 leading-none tabular-nums">
              {vocabStats.learned}
            </div>
            <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 mt-1 truncate">
              Đã học
            </div>
          </div>
          <div className="rounded-xl bg-slate-500/10 py-1.5 px-1">
            <div className="text-base sm:text-lg font-extrabold text-slate-600 dark:text-slate-300 leading-none tabular-nums">
              {vocabStats.unlearned}
            </div>
            <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 mt-1 truncate">
              Chưa học
            </div>
          </div>
          <div className="rounded-xl bg-amber-500/10 py-1.5 px-1">
            <div className="text-base sm:text-lg font-extrabold text-amber-500 dark:text-amber-400 leading-none tabular-nums">
              {vocabStats.todayCount}
            </div>
            <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 mt-1 truncate">
              Học hôm nay
            </div>
          </div>
        </div>
      </div>

      {/* Main Question Card */}
      <div className={cx(CARD, 'p-4 sm:p-6 space-y-4')}>
        <div className="flex items-center justify-between flex-wrap gap-1.5 text-xs text-slate-400">
          <span className="font-bold">
            Câu {safePos + 1} / {queueIds.length}
            {word.lesson > 0 ? ` · Bài ${word.lesson}` : ''}
          </span>

          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={handleMarkKnownPermanent}
              title="Đánh dấu đã thuộc hẳn — từ này sẽ không bao giờ xuất hiện lại trong Ôn tập"
              className="inline-flex items-center gap-1 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-300 hover:bg-emerald-500 hover:text-white transition"
            >
              <i className="fa-solid fa-check-double" />
              <span>Đã thuộc</span>
            </button>
            <button
              type="button"
              onClick={handleSnoozeUnlearned}
              title="Đánh dấu Chưa học — ẩn khỏi Ôn tập và hẹn 5 ngày sau mới hiện lại"
              className="inline-flex items-center gap-1 rounded-xl border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-[11px] font-bold text-amber-600 dark:text-amber-300 hover:bg-amber-500 hover:text-white transition"
            >
              <i className="fa-regular fa-clock" />
              <span>Chưa học (5 ngày)</span>
            </button>
            {!result && (
              <button
                type="button"
                onClick={() => {
                  setHintLevel((h) => h + 1);
                  if (mode === 'C' && writerRef.current) writerRef.current.hint?.();
                }}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-[11px] font-bold text-slate-400 hover:border-indigo-400 hover:text-indigo-400 transition"
              >
                <i className="fa-solid fa-lightbulb" />
                <span>Gợi ý</span>
              </button>
            )}
          </div>
        </div>

        {/* Strictly Zero-Spoiler Stimulus Box */}
        <div
          className={cx(
            'rounded-3xl py-6 sm:py-8 px-4 text-center relative transition-colors',
            result
              ? result.ok
                ? 'bg-emerald-50 dark:bg-emerald-500/10'
                : 'bg-rose-50 dark:bg-rose-500/10'
              : 'bg-gradient-to-br from-indigo-50/80 to-slate-50 dark:from-indigo-500/10 dark:to-slate-900'
          )}
        >
          {mode === 'A' ? (
            <>
              <div className="font-han text-6xl sm:text-7xl font-bold text-slate-900 dark:text-white leading-none">
                {word.hanzi}
              </div>
              <div className="mt-3 flex justify-center">
                <SpeakButton text={word.hanzi} size="sm" label="Nghe" />
              </div>
              {hintLevel >= 1 && !result && (
                <div className="mt-2.5 text-xs text-indigo-400 anim-fade-up">
                  Gợi ý: Chữ cái đầu Pinyin là “<b>{stripPinyinTones(word.pinyin)[0]}</b>”
                  {hintLevel >= 2 && word.hanViet ? ` · Hán Việt: ${word.hanViet.toUpperCase()}` : ''}
                </div>
              )}
            </>
          ) : (
            <>
              <div className="text-[11px] uppercase tracking-widest text-slate-400 font-bold mb-1.5">
                Nghĩa tiếng Việt
              </div>
              <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
                {word.meaning}
              </div>
              {hintLevel >= 1 && !result && (
                <div className="mt-2.5 text-xs text-indigo-400 anim-fade-up">
                  Gợi ý: Gồm <b>{wordChars.length} chữ Hán</b>
                  {word.hanViet ? ` · Hán Việt: ${word.hanViet.toUpperCase()}` : ''}
                  {hintLevel >= 2 ? ` · Pinyin không dấu: “${stripPinyinTones(word.pinyin)}”` : ''}
                </div>
              )}
            </>
          )}

          {result && (
            <span
              className={cx(
                'absolute top-3 right-3 px-2.5 py-1 rounded-full text-[11px] font-extrabold',
                result.ok ? 'bg-emerald-500 text-white' : 'bg-rose-500 text-white'
              )}
            >
              {result.ok ? '✓ ĐÚNG' : result.gaveUp ? 'ĐÁP ÁN' : '✗ SAI'}
            </span>
          )}
        </div>

        {/* Mode C Handwriting Section with Per-Character Score Badges + Offline Keyboard Fallback! */}
        {mode === 'C' && !result && !useKbFallback && (
          <div className="flex flex-col items-center space-y-2.5">
            <div className="flex items-center justify-between w-full max-w-[240px] text-xs">
              <span className="font-extrabold uppercase tracking-wider text-slate-400">
                Viết nét tay
              </span>
              <div className="flex gap-1.5">
                {wordChars.map((ch, idx) => {
                  const sc = charScores[idx];
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setCharIdx(idx)}
                      className={cx(
                        'relative w-9 h-9 rounded-xl border-2 font-han text-lg font-bold flex items-center justify-center transition',
                        idx === charIdx
                          ? 'border-indigo-500 bg-white dark:bg-slate-950'
                          : sc !== undefined
                          ? 'border-emerald-500 bg-emerald-500/10 text-emerald-400'
                          : 'border-dashed border-slate-400/50 text-slate-400'
                      )}
                    >
                      {sc !== undefined ? ch : '?'}
                      {sc !== undefined && (
                        <span
                          className={cx(
                            'absolute -top-1.5 -right-1.5 text-[9px] font-sans font-extrabold px-1 rounded',
                            sc >= WRITE_PASS ? 'bg-emerald-500 text-white' : 'bg-amber-500 text-white'
                          )}
                        >
                          {sc}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {padErr ? (
              <div className="rounded-2xl bg-amber-500/10 border border-amber-500/30 p-3.5 text-xs text-amber-200 text-center space-y-2 max-w-xs">
                <div>⚠️ Chưa tải được dữ liệu nét chữ (cần mạng lần đầu). Bạn có thể chuyển sang gõ bàn phím:</div>
                <Btn variant="soft" icon="fa-keyboard" onClick={() => setUseKbFallback(true)}>
                  Gõ Chữ Hán bằng bàn phím
                </Btn>
              </div>
            ) : (
              <>
                <div
                  className="relative rounded-2xl bg-white dark:bg-slate-950 border-2 border-rose-300 dark:border-rose-500/40 shadow-inner overflow-hidden"
                  style={{ width: 224, height: 224 }}
                >
                  <svg
                    viewBox="0 0 224 224"
                    className="absolute inset-0 w-full h-full pointer-events-none stroke-rose-200 dark:stroke-rose-500/20"
                  >
                    <line x1="112" y1="0" x2="112" y2="224" strokeDasharray="5,5" />
                    <line x1="0" y1="112" x2="224" y2="112" strokeDasharray="5,5" />
                    <line x1="0" y1="0" x2="224" y2="224" strokeDasharray="5,5" />
                    <line x1="224" y1="0" x2="0" y2="224" strokeDasharray="5,5" />
                  </svg>
                  {charScores[charIdx] !== undefined ? (
                    <div className="relative z-10 w-full h-full flex flex-col items-center justify-center bg-emerald-500/10">
                      <span className="font-han text-6xl font-bold text-emerald-400">
                        {wordChars[charIdx]}
                      </span>
                      <span className="text-xs font-bold text-emerald-400 mt-1">
                        ✓ {charScores[charIdx]} điểm
                      </span>
                    </div>
                  ) : (
                    <div
                      ref={boxRef}
                      className="writer-target relative z-10"
                      style={{ width: 224, height: 224, touchAction: 'none' }}
                    />
                  )}
                </div>

                <div className="flex gap-2">
                  <Btn
                    variant="ghost"
                    icon="fa-rotate-left"
                    className="text-xs py-1 px-2.5"
                    onClick={() => {
                      setCharScores((prev) => {
                        const n = { ...prev };
                        delete n[charIdx];
                        return n;
                      });
                      setPadNonce((n) => n + 1);
                    }}
                  >
                    Viết lại
                  </Btn>
                  <Btn
                    variant="soft"
                    icon="fa-lightbulb"
                    className="text-xs py-1 px-2.5"
                    disabled={charScores[charIdx] !== undefined}
                    onClick={() => writerRef.current?.hint?.()}
                  >
                    Gợi ý 1 nét
                  </Btn>
                </div>
              </>
            )}
          </div>
        )}

        {/* Input Form */}
        <form onSubmit={handleCheck} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(mode === 'B' || (mode === 'C' && useKbFallback)) && (
              <div>
                <label className="text-xs font-extrabold uppercase tracking-wider text-slate-400 block mb-1.5">
                  Chữ Hán
                </label>
                <input
                  type="text"
                  disabled={!!result}
                  value={inputs.hanzi}
                  onKeyDown={onInputKeyDown}
                  onChange={(e) => setInputs((s) => ({ ...s, hanzi: e.target.value }))}
                  placeholder="VD: 你好"
                  lang="zh-CN"
                  autoComplete="off"
                  className="w-full rounded-2xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-4 py-3 text-lg font-han focus:outline-none focus:border-indigo-500"
                />
                {result && renderFieldFeedback(result.h)}
              </div>
            )}

            <div className={mode === 'C' && !useKbFallback ? 'sm:col-span-2' : ''}>
              <div className="flex items-center justify-between mb-1.5 gap-2">
                <label className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
                  Pinyin
                </label>
                {!result && <ToneQuickBar onInsert={handleToneInsert} />}
              </div>
              <input
                type="text"
                disabled={!!result}
                value={inputs.pinyin}
                onKeyDown={onInputKeyDown}
                onChange={(e) => setInputs((s) => ({ ...s, pinyin: liveNumToTone(e.target.value) }))}
                placeholder="VD: ni3 hao3 → nǐ hǎo"
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                className="w-full rounded-2xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-4 py-3 text-base sm:text-lg font-semibold focus:outline-none focus:border-indigo-500"
              />
              {result && renderFieldFeedback(result.p)}
            </div>

            {mode === 'A' && (
              <div>
                <label className="text-xs font-extrabold uppercase tracking-wider text-slate-400 block mb-1.5">
                  Nghĩa tiếng Việt
                </label>
                <input
                  type="text"
                  disabled={!!result}
                  value={inputs.meaning}
                  onKeyDown={onInputKeyDown}
                  onChange={(e) => setInputs((s) => ({ ...s, meaning: e.target.value }))}
                  placeholder="VD: xin chào"
                  autoComplete="off"
                  className="w-full rounded-2xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-4 py-3 text-base sm:text-lg focus:outline-none focus:border-indigo-500"
                />
                {result && renderFieldFeedback(result.m)}
              </div>
            )}
          </div>

          {!result ? (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Btn type="submit" icon="fa-check" className="flex-1 sm:flex-none py-2.5">
                Kiểm tra
              </Btn>
              <Btn
                variant="ghost"
                icon="fa-forward"
                onClick={handleSkip}
                title="Chưa kịp nhớ -> Tạm bỏ qua hỏi lại sau vài câu (không trừ điểm)"
              >
                Bỏ qua
              </Btn>
              <Btn variant="outline" icon="fa-eye" onClick={handleFailGiveUp}>
                Xem đáp án
              </Btn>
              <span className="hidden sm:inline text-[11px] text-slate-500 ml-auto">
                <kbd className="px-1.5 py-0.5 rounded bg-slate-800">Enter</kbd> kiểm tra ·{' '}
                <kbd className="px-1.5 py-0.5 rounded bg-slate-800">Esc</kbd> bỏ qua
              </span>
            </div>
          ) : (
            <div className="space-y-3 pt-1 anim-fade-up">
              <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/50 p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-3.5">
                    <span
                      onClick={() => onInspectChar?.(word.hanzi)}
                      className="font-han text-4xl sm:text-5xl font-bold cursor-pointer hover:text-indigo-400"
                    >
                      {word.hanzi}
                    </span>
                    <div>
                      <div className="text-lg font-extrabold text-indigo-400">
                        {word.pinyin}
                        {word.hanViet && (
                          <span className="text-xs uppercase text-emerald-400 ml-2">[{word.hanViet}]</span>
                        )}
                      </div>
                      <div className="text-sm sm:text-base font-semibold">{word.meaning}</div>
                    </div>
                  </div>
                  <div className="flex gap-1.5">
                    <SpeakButton text={word.hanzi} label="Nghe" />
                    <Btn
                      variant="outline"
                      icon="fa-magnifying-glass"
                      onClick={() => onInspectChar?.(word.hanzi)}
                    />
                  </div>
                </div>

                {word.mnemonic && (
                  <div className="text-xs text-amber-200 bg-amber-500/10 rounded-xl px-3 py-2">
                    💡 <b>Mẹo nhớ chữ:</b> {word.mnemonic}
                  </div>
                )}

                {word.example && (
                  <div className="pt-2 border-t border-slate-200 dark:border-slate-700/60 flex items-start justify-between gap-2 text-xs">
                    <div>
                      <div className="font-han text-base">{word.example}</div>
                      <div className="text-indigo-400">{word.examplePinyin}</div>
                      <div className="text-slate-400 italic">{word.exampleMeaning}</div>
                    </div>
                    <SpeakButton text={word.example} size="sm" />
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2">
                <Btn
                  variant={result.ok ? 'success' : 'primary'}
                  icon="fa-arrow-right"
                  className="flex-1 sm:flex-none py-2.5"
                  onClick={handleNextWord}
                >
                  Câu tiếp theo
                </Btn>
                <span className="hidden sm:inline text-xs text-slate-400 ml-auto">
                  Nhấn <kbd className="px-1.5 py-0.5 rounded bg-slate-800">Enter</kbd> để sang câu tiếp
                </span>
              </div>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
