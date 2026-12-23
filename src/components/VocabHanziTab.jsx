import React, { useEffect, useMemo, useRef, useState } from 'react';
import HanziWriter from 'hanzi-writer';
import { getCharBreakdownInfo } from '../lib/dataLoader';
import { fireConfetti, hanOnly, Sound } from '../lib/pinyinUtils';
import { buildDueReviewQueue } from '../lib/storageAndSync';
import RadicalsPanel from './RadicalsPanel';
import {
  Btn,
  CARD,
  cx,
  HskStepperPicker,
  ScoreRing,
  Segmented,
  SpeakButton,
} from './SharedUI';
import StrictReviewPanel from './StrictReviewPanel';
import VocabSheetView from './VocabSheetView';

export default function VocabHanziTab({
  vocab = [],
  allKnownVocab = [],
  vocabLookup = {},
  families = [],
  confusables = [],
  decomp,
  dark,
  targetHsk = 1,
  onChangeTargetHsk,
  vocabProgress = {},
  unlearnedMap = {},
  radicalsProgress = {},
  weakWords = [],
  forceOpenReviewSignal = 0,
  externalLessonSignal = null,
  onUpdateWordProgress,
  onMarkKnownPermanent,
  onSnoozeUnlearned5Days,
  onSetWordsUnlearned,
  onUpdateRadicalProgress,
  onToggleMastered,
  onSpeakSingleWord,
  onUpsertCustomWord,
  onBulkAddCustomWords,
  onDeleteCustomWord,
  onAddWeakWord,
  onInspectChar,
}) {
  const [subTab, setSubTab] = useState('review'); // 'review' | 'sheet' | 'radicals' | 'stroke' | 'context' | 'families' | 'lego' | 'reflex'
  const [lessonFilter, setLessonFilter] = useState(0); // 0 = all, 1..30 = Hanyu Jiaocheng Lesson!
  const [jumpWordId, setJumpWordId] = useState('');
  const [wordIdx, setWordIdx] = useState(0);
  const [hidePinyin, setHidePinyin] = useState(false);

  // Family state
  const [famIdx, setFamIdx] = useState(0);

  // Lego Radical Puzzle state
  const [legoPos, setLegoPos] = useState(0);
  const [legoPicked, setLegoPicked] = useState([]);
  const [legoStatus, setLegoStatus] = useState('');

  // Confusable 2-second Flash Reflex state
  const [reflexIdx, setReflexIdx] = useState(0);
  const [reflexTarget, setReflexTarget] = useState(0);
  const [reflexFlashHide, setReflexFlashHide] = useState(false);
  const [reflexPicked, setReflexPicked] = useState(null);
  const [reflexScore, setReflexScore] = useState({ right: 0, total: 0 });

  // HanziWriter Stroke Trainer state — DEFAULT IS NOW 'test' (Tự viết ô trống, KHÔNG chạy mẫu, KHÔNG viết mờ!)
  const [strokeMode, setStrokeMode] = useState('test'); // 'test' (Mặc định tự nhớ!) | 'guided' | 'animate'
  const [charPos, setCharPos] = useState(0);
  const [strokeStat, setStrokeStat] = useState({ done: 0, total: 0, mistakes: 0, score: null });
  const writerRef = useRef(null);
  const canvasRef = useRef(null);
  const touchStartRef = useRef(null);

  const dueCount = useMemo(
    () =>
      buildDueReviewQueue({
        vocabList: vocab,
        vocabProgress,
        unlearnedMap,
        weakWords,
        targetHsk,
        cap: 10,
      }).queue.length,
    [vocab, vocabProgress, unlearnedMap, weakWords, targetHsk]
  );

  const lastHandledLessonTsRef = useRef(0);

  useEffect(() => {
    if (externalLessonSignal?.ts && externalLessonSignal.ts !== lastHandledLessonTsRef.current) {
      lastHandledLessonTsRef.current = externalLessonSignal.ts;
      setSubTab('sheet');
      setLessonFilter(externalLessonSignal.lesson || 0);
      setJumpWordId('');
      return;
    }
    setLessonFilter(0);
    setJumpWordId('');
  }, [targetHsk, externalLessonSignal]);

  useEffect(() => {
    if (forceOpenReviewSignal > 0) {
      setSubTab('review');
    }
  }, [forceOpenReviewSignal]);

  const safeWordIdx = wordIdx < vocab.length ? wordIdx : 0;
  const currentWord = vocab[safeWordIdx] || null;

  useEffect(() => {
    setWordIdx(0);
  }, [targetHsk]);

  useEffect(() => {
    setCharPos(0);
    // Reset back to strict blind 'test' mode whenever moving to a new word so it never spoils the character!
    setStrokeMode('test');
  }, [safeWordIdx]);

  // Lego Radical Puzzle list
  const legoItems = useMemo(() => {
    const out = [];
    const seen = new Set();
    vocab.forEach((w) => {
      Array.from(hanOnly(w.hanzi)).forEach((ch) => {
        if (seen.has(ch)) return;
        const info = getCharBreakdownInfo(ch, decomp);
        if (info && info.parts.length >= 2 && info.parts.length <= 3) {
          seen.add(ch);
          out.push({
            ch,
            word: w.hanzi,
            pinyin: w.pinyin,
            meaning: w.meaning,
            hanViet: w.hanViet,
            parts: info.parts.map((p) => p.ch),
            layout: info.layoutLabel,
          });
        }
      });
    });
    return out;
  }, [vocab, decomp]);

  const currentLego = legoItems[legoPos % Math.max(1, legoItems.length)] || null;
  const legoPool = useMemo(() => {
    if (!currentLego) return [];
    const distractors = ['氵', '讠', '扌', '口', '亻', '女', '木', '日', '目', '忄', '艹', '辶', '钅', '土'].filter(
      (d) => !currentLego.parts.includes(d)
    );
    const mixed = [...currentLego.parts, ...distractors.slice(0, 4)];
    return mixed.sort((a, b) => a.charCodeAt(0) - b.charCodeAt(0));
  }, [currentLego]);

  // Confusable Flash Reflex setup
  const currentConf = confusables[reflexIdx % Math.max(1, confusables.length)] || null;
  useEffect(() => {
    if (subTab !== 'reflex' || !currentConf) return;
    const t = Math.floor(Math.random() * currentConf.items.length);
    setReflexTarget(t);
    setReflexPicked(null);
    setReflexFlashHide(false);
    const timer = setTimeout(() => setReflexFlashHide(true), 2000);
    return () => clearTimeout(timer);
  }, [subTab, reflexIdx, confusables.length]);

  // HanziWriter lifecycle (Strict: showOutline = false & showHintAfterMisses = false in 'test' mode!)
  const wordChars = currentWord ? Array.from(hanOnly(currentWord.hanzi)) : [];
  const activeStrokeChar = wordChars[charPos < wordChars.length ? charPos : 0] || '';

  useEffect(() => {
    if (subTab !== 'stroke' || !activeStrokeChar || !canvasRef.current) return;
    canvasRef.current.innerHTML = '';
    setStrokeStat({ done: 0, total: 0, mistakes: 0, score: null });
    let cancelled = false;
    try {
      const writer = HanziWriter.create(canvasRef.current, activeStrokeChar, {
        width: 236,
        height: 236,
        padding: 14,
        showOutline: strokeMode === 'guided' || strokeMode === 'animate', // NO outline in default 'test' mode!
        showCharacter: strokeMode === 'animate',
        strokeAnimationSpeed: 1.1,
        delayBetweenStrokes: 240,
        strokeColor: dark ? '#e2e8f0' : '#1e293b',
        radicalColor: strokeMode === 'animate' ? '#4f46e5' : null,
        outlineColor: dark ? '#334155' : '#cbd5e1',
        highlightColor: '#10b981',
        drawingColor: '#4f46e5',
        drawingWidth: 7,
        onLoadCharDataSuccess: (d) => {
          if (!cancelled) setStrokeStat((s) => ({ ...s, total: d.strokes.length }));
        },
      });
      writerRef.current = writer;
      if (strokeMode === 'animate') {
        writer.animateCharacter();
      } else {
        let mistakesTotal = 0;
        writer.quiz({
          leniency: strokeMode === 'guided' ? 1.3 : 1.1,
          // CRITICAL: Never auto-flash stroke hint in 'test' mode unless user clicks [Gợi ý 1 nét]!
          showHintAfterMisses: strokeMode === 'guided' ? 2 : false,
          onMistake: (d) => {
            if (cancelled) return;
            mistakesTotal = d.totalMistakes;
            Sound.play('wrong');
            setStrokeStat((s) => ({ ...s, mistakes: d.totalMistakes }));
          },
          onCorrectStroke: (d) => {
            if (cancelled) return;
            Sound.play('tick');
            setStrokeStat((s) => ({ ...s, done: d.strokeNum + 1, mistakes: d.totalMistakes }));
          },
          onComplete: () => {
            if (cancelled) return;
            const sc = Math.max(35, 100 - mistakesTotal * 12);
            setStrokeStat((s) => ({ ...s, score: sc }));
            if (sc >= 88) {
              Sound.play('perfect');
              fireConfetti(45);
            } else {
              Sound.play('correct');
            }
            if (currentWord) {
              onUpdateWordProgress?.(currentWord.id, sc >= 75 ? 1 : 0, { [activeStrokeChar]: sc });
            }
          },
        });
      }
    } catch {}
    return () => {
      cancelled = true;
      if (canvasRef.current) canvasRef.current.innerHTML = '';
    };
  }, [subTab, activeStrokeChar, strokeMode, dark]);

  const handleLegoTap = (part) => {
    if (!currentLego || legoStatus === 'ok') return;
    const next = [...legoPicked, part];
    setLegoPicked(next);
    if (next.length === currentLego.parts.length) {
      const match = next.every((p, idx) => p === currentLego.parts[idx]);
      if (match) {
        setLegoStatus('ok');
        Sound.play('perfect');
      } else {
        setLegoStatus('wrong');
        Sound.play('wrong');
        setTimeout(() => {
          setLegoPicked([]);
          setLegoStatus('');
        }, 750);
      }
    }
  };

  const onCardTouchStart = (e) => {
    if (subTab !== 'context' || !vocab.length) return;
    const t = e.touches?.[0];
    if (t) touchStartRef.current = { x: t.clientX, y: t.clientY };
  };

  const onCardTouchEnd = (e) => {
    if (subTab !== 'context' || !touchStartRef.current || !vocab.length) return;
    const t = e.changedTouches?.[0];
    if (!t) return;
    const dx = t.clientX - touchStartRef.current.x;
    const dy = t.clientY - touchStartRef.current.y;
    touchStartRef.current = null;
    if (Math.abs(dx) >= 58 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      if (dx < 0) setWordIdx((safeWordIdx + 1) % vocab.length);
      else setWordIdx((safeWordIdx - 1 + vocab.length) % vocab.length);
    }
  };

  return (
    <div className="space-y-3.5 anim-fade-up">
      {/* Mobile-First 2-Row Stack on Small Screens (NO squished menu!) + 1-Row on Desktop */}
      <div className={cx(CARD, 'p-2.5 sm:p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2')}>
        <div className="flex items-center justify-between gap-2 sm:order-2 shrink-0">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 sm:hidden">
            Cấp độ học
          </span>
          <HskStepperPicker value={targetHsk} onChange={onChangeTargetHsk} />
        </div>
        <Segmented
          value={subTab}
          onChange={(t) => {
            setJumpWordId('');
            setSubTab(t);
          }}
          className="w-full sm:flex-1 sm:min-w-0 sm:order-1"
          options={[
            { value: 'review', label: 'Ôn tập', icon: 'fa-brain', badge: dueCount },
            { value: 'sheet', label: 'Kho từ', icon: 'fa-table-list' },
            { value: 'radicals', label: 'Bộ thủ', icon: 'fa-shapes' },
            { value: 'stroke', label: 'Tập viết', icon: 'fa-pen-nib' },
            { value: 'context', label: 'Thẻ học', icon: 'fa-layer-group' },
            { value: 'families', label: 'Họ chữ', icon: 'fa-sitemap' },
            { value: 'lego', label: 'Ghép Lego', icon: 'fa-puzzle-piece' },
            { value: 'reflex', label: 'Phản xạ 2s', icon: 'fa-bolt' },
          ]}
        />
      </div>

      {/* ================= 1. STRICT 3-MODE ACTIVE RECALL REVIEW ================= */}
      {subTab === 'review' && (
        <StrictReviewPanel
          vocab={vocab}
          vocabProgress={vocabProgress}
          unlearnedMap={unlearnedMap}
          weakWords={weakWords}
          lessonFilter={lessonFilter}
          onChangeLessonFilter={setLessonFilter}
          jumpWordId={jumpWordId}
          targetHsk={targetHsk}
          dark={dark}
          onUpdateWordProgress={onUpdateWordProgress}
          onMarkKnownPermanent={onMarkKnownPermanent}
          onSnoozeUnlearned5Days={onSnoozeUnlearned5Days}
          onAddWeakWord={onAddWeakWord}
          onInspectChar={onInspectChar}
          onGoSheet={() => setSubTab('sheet')}
        />
      )}

      {/* ================= 2. VOCAB SHEET (UNLEARNED CHECKBOX + PINYIN AUDIT + ADD CUSTOM WORDS!) ================= */}
      {subTab === 'sheet' && (
        <VocabSheetView
          vocab={vocab}
          allKnownVocab={allKnownVocab}
          decomp={decomp}
          vocabLookup={vocabLookup}
          vocabProgress={vocabProgress}
          unlearnedMap={unlearnedMap}
          lessonFilter={lessonFilter}
          onChangeLessonFilter={setLessonFilter}
          targetHsk={targetHsk}
          onInspectChar={onInspectChar}
          onSpeakSingleWord={onSpeakSingleWord}
          onJumpPracticeWord={(wid, dest) => {
            const idx = vocab.findIndex((w) => w.id === wid);
            if (idx >= 0) setWordIdx(idx);
            setJumpWordId(wid);
            if (dest === 'stroke') setStrokeMode('test');
            setSubTab(dest);
          }}
          onSetWordsUnlearned={onSetWordsUnlearned}
          onToggleMastered={onToggleMastered}
          onUpsertCustomWord={onUpsertCustomWord}
          onBulkAddCustomWords={onBulkAddCustomWords}
          onDeleteCustomWord={onDeleteCustomWord}
        />
      )}

      {/* ================= 2B. RADICALS LOOKUP, NAME QUIZ & STROKE TRAINER ================= */}
      {subTab === 'radicals' && (
        <RadicalsPanel
          decomp={decomp}
          vocab={vocab}
          radicalsProgress={radicalsProgress}
          dark={dark}
          onUpdateRadicalProgress={onUpdateRadicalProgress}
          onInspectChar={onInspectChar}
        />
      )}

      {/* ================= 3. FLASHCARD STUDY MODE (FOR FIRST-TIME LEARNING) ================= */}
      {subTab === 'context' && currentWord && (
        <div
          onTouchStart={onCardTouchStart}
          onTouchEnd={onCardTouchEnd}
          className={cx(CARD, 'p-4 sm:p-6 space-y-4')}
        >
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-300">
                HSK {currentWord.hsk} · {currentWord.topic}
              </span>
              <span className="text-xs text-slate-400 tabular-nums">
                {safeWordIdx + 1}/{vocab.length}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setHidePinyin((v) => !v)}
                className="text-xs font-semibold px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700"
              >
                {hidePinyin ? 'Hiện Pinyin' : 'Ẩn Pinyin'}
              </button>
              <button
                type="button"
                onClick={() => setSubTab('review')}
                className="text-xs font-bold px-2.5 py-1 rounded-lg bg-indigo-600 text-white"
              >
                Sang Ôn tập kiểm tra →
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
            <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/50 p-4 sm:p-5 flex flex-col justify-between space-y-3.5">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div
                      onClick={() => onInspectChar(currentWord.hanzi)}
                      title="Bấm để soi bộ thủ"
                      className="font-han text-5xl sm:text-6xl font-bold tracking-wide cursor-pointer hover:text-indigo-600 transition"
                    >
                      {currentWord.hanzi}
                    </div>
                    {!hidePinyin && (
                      <div className="text-lg sm:text-xl font-bold text-indigo-600 dark:text-indigo-300 mt-1.5">
                        {currentWord.pinyin}
                      </div>
                    )}
                  </div>
                  <div className="flex gap-1.5">
                    <SpeakButton text={currentWord.hanzi} label="Nghe" />
                    <Btn
                      variant="outline"
                      icon="fa-magnifying-glass"
                      title="Giải phẫu bộ thủ"
                      onClick={() => onInspectChar(currentWord.hanzi)}
                    />
                  </div>
                </div>

                <div className="mt-2.5 flex items-center gap-2 flex-wrap">
                  {currentWord.hanViet && (
                    <span className="text-xs font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-lg bg-violet-100 text-violet-800 dark:bg-violet-500/20 dark:text-violet-300">
                      {currentWord.hanViet}
                    </span>
                  )}
                  <span className="text-base sm:text-lg font-bold text-slate-800 dark:text-slate-100">
                    {currentWord.meaning}
                  </span>
                </div>
              </div>

              {currentWord.mnemonic && (
                <div className="rounded-xl bg-amber-50/90 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 p-3 text-xs sm:text-sm text-amber-950 dark:text-amber-200">
                  <div className="font-bold mb-0.5">
                    <i className="fa-solid fa-lightbulb text-amber-500 mr-1.5" />
                    Mẹo nhớ mặt chữ:
                  </div>
                  {currentWord.mnemonic}
                </div>
              )}
            </div>

            <div className="space-y-3.5 flex flex-col justify-between">
              <div className="space-y-3">
                {currentWord.collocations?.length > 0 && (
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                      Cụm từ đi kèm
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {currentWord.collocations.map((col, idx) => (
                        <span
                          key={idx}
                          onClick={() => onInspectChar(col)}
                          className="cursor-pointer rounded-xl bg-indigo-50/80 dark:bg-indigo-500/10 border border-indigo-200/70 dark:border-indigo-500/25 px-2.5 py-1 text-xs sm:text-sm font-han font-medium hover:border-indigo-400"
                        >
                          {col}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {currentWord.example && (
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        Câu ví dụ
                      </span>
                      <SpeakButton text={currentWord.example} size="sm" label="Nghe câu" />
                    </div>
                    <div className="font-han text-lg sm:text-xl font-medium">{currentWord.example}</div>
                    {!hidePinyin && (
                      <div className="text-xs text-indigo-600 dark:text-indigo-300">
                        {currentWord.examplePinyin}
                      </div>
                    )}
                    <div className="text-xs sm:text-sm text-slate-500 italic">{currentWord.exampleMeaning}</div>
                  </div>
                )}
              </div>

              <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
                <div className="flex gap-1.5 flex-1 sm:flex-initial">
                  <Btn
                    variant="outline"
                    icon="fa-arrow-left"
                    onClick={() => setWordIdx((safeWordIdx - 1 + vocab.length) % vocab.length)}
                  >
                    Trước
                  </Btn>
                  <Btn
                    icon="fa-arrow-right"
                    onClick={() => setWordIdx((safeWordIdx + 1) % vocab.length)}
                  >
                    Từ tiếp
                  </Btn>
                </div>

                <Btn
                  variant="soft"
                  icon="fa-pen-nib"
                  onClick={() => {
                    setStrokeMode('test');
                    setSubTab('stroke');
                  }}
                >
                  Tự viết chữ này
                </Btn>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= 4. HANZIWRITER STROKE TRAINER (DEFAULT = BLIND SELF-WRITE, NO SPOILERS!) ================= */}
      {subTab === 'stroke' && currentWord && (
        <div className={cx(CARD, 'p-4 sm:p-6 space-y-4')}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              {/* CRITICAL FIX: Hide Hanzi in header when in 'test' mode & unfinished so user isn't given the answer! */}
              <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                {strokeMode === 'test' && strokeStat.score === null
                  ? 'Nhìn nghĩa & Pinyin → Tự nhớ và viết nét vào ô trống:'
                  : 'Đang luyện viết từ:'}
              </div>
              <div className="mt-0.5 flex items-center gap-2 flex-wrap">
                {(strokeMode !== 'test' || strokeStat.score !== null) && (
                  <b className="font-han text-2xl text-indigo-600 dark:text-indigo-300">{currentWord.hanzi}</b>
                )}
                <span className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                  “{currentWord.meaning}”
                </span>
                <span className="text-sm font-bold text-indigo-600 dark:text-indigo-300">
                  ({currentWord.pinyin})
                </span>
              </div>
            </div>

            <Segmented
              value={strokeMode}
              onChange={setStrokeMode}
              options={[
                { value: 'test', label: 'Tự viết (Ô trống)', icon: 'fa-pen-nib' },
                { value: 'guided', label: 'Đồ nét mờ', icon: 'fa-pen-ruler' },
                { value: 'animate', label: 'Xem mẫu', icon: 'fa-play' },
              ]}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5 items-center">
            <div className="flex flex-col items-center space-y-3">
              {/* Character slot tabs: Do NOT show Hanzi characters on tabs during blind 'test' mode! */}
              {wordChars.length > 1 && (
                <div className="flex gap-1.5">
                  {wordChars.map((c, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setCharPos(idx)}
                      className={cx(
                        'px-3 h-9 rounded-xl text-xs font-bold transition',
                        idx === charPos
                          ? 'bg-indigo-600 text-white shadow'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      )}
                    >
                      {strokeMode === 'test' && strokeStat.score === null ? `Chữ ${idx + 1}/${wordChars.length}` : c}
                    </button>
                  ))}
                </div>
              )}

              {/* Mi-Zi-Ge Rice Grid */}
              <div
                className="relative rounded-2xl bg-white dark:bg-slate-950 border-2 border-rose-300 dark:border-rose-500/40 shadow-inner overflow-hidden"
                style={{ width: 236, height: 236 }}
              >
                <svg
                  viewBox="0 0 236 236"
                  className="absolute inset-0 w-full h-full pointer-events-none stroke-rose-200 dark:stroke-rose-500/20"
                >
                  <line x1="118" y1="0" x2="118" y2="236" strokeDasharray="5,5" />
                  <line x1="0" y1="118" x2="236" y2="118" strokeDasharray="5,5" />
                  <line x1="0" y1="0" x2="236" y2="236" strokeDasharray="5,5" />
                  <line x1="236" y1="0" x2="0" y2="236" strokeDasharray="5,5" />
                </svg>
                <div
                  ref={canvasRef}
                  className="writer-target relative z-10"
                  style={{ width: 236, height: 236, touchAction: 'none' }}
                />
              </div>

              {/* Manual On-Demand Hint Buttons (Only shown when clicked!) */}
              <div className="flex flex-wrap justify-center gap-2">
                {strokeMode === 'test' && strokeStat.score === null && (
                  <Btn
                    variant="outline"
                    icon="fa-lightbulb"
                    onClick={() => writerRef.current?.hintStroke?.()}
                  >
                    Gợi ý 1 nét
                  </Btn>
                )}
                <SpeakButton text={activeStrokeChar} label="Nghe âm" />
              </div>
            </div>

            <div className="space-y-3.5">
              <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 p-4 space-y-2 text-xs sm:text-sm">
                <div className="font-bold">
                  Đã viết đúng: {strokeStat.done}/{strokeStat.total || '?'} nét · Lệch nét:{' '}
                  <b className={strokeStat.mistakes ? 'text-rose-500' : 'text-emerald-600'}>
                    {strokeStat.mistakes}
                  </b>
                </div>
                {strokeMode === 'test' && strokeStat.score === null && (
                  <p className="text-xs text-slate-500">
                    Chế độ <b>Tự nhớ nghiêm ngặt</b>: Không hiện khung mờ, không tự nhắc bài. Quên nét nào hãy tự bấm <b>Gợi ý 1 nét</b> hoặc chuyển sang <b>Đồ nét mờ</b>.
                  </p>
                )}
                {strokeStat.score !== null && (
                  <div className="flex items-center gap-3 pt-1">
                    <ScoreRing score={strokeStat.score} size={70} />
                    <div>
                      <div className="font-bold text-emerald-600 dark:text-emerald-400">
                        Hoàn thành chữ <span className="font-han text-xl">“{activeStrokeChar}”</span>!
                      </div>
                      {wordChars.length > 1 && charPos + 1 < wordChars.length && (
                        <button
                          type="button"
                          onClick={() => setCharPos((c) => c + 1)}
                          className="mt-1 text-xs font-bold text-indigo-600 underline"
                        >
                          Viết tiếp chữ thứ {charPos + 2} →
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Only reveal mnemonic AFTER finishing character or outside blind test so we don't leak radicals */}
              {(strokeMode !== 'test' || strokeStat.score !== null) && currentWord.mnemonic && (
                <div className="rounded-2xl bg-amber-50/80 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 p-3.5 text-xs sm:text-sm anim-fade-up">
                  <b>Mẹo ghi nhớ:</b> {currentWord.mnemonic}
                </div>
              )}

              <div className="flex gap-2">
                <Btn
                  variant="outline"
                  icon="fa-arrow-left"
                  className="flex-1 sm:flex-initial"
                  onClick={() => setWordIdx((safeWordIdx - 1 + vocab.length) % vocab.length)}
                >
                  Từ trước
                </Btn>
                <Btn
                  icon="fa-arrow-right"
                  className="flex-1 sm:flex-initial"
                  onClick={() => setWordIdx((safeWordIdx + 1) % vocab.length)}
                >
                  Từ tiếp theo
                </Btn>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= 5. PHONETIC-SEMANTIC FAMILIES (1 NHỚ 5) ================= */}
      {subTab === 'families' && families.length > 0 && (
        <div className={cx(CARD, 'p-4 sm:p-6 space-y-4')}>
          <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
            {families.map((f, idx) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFamIdx(idx)}
                className={cx(
                  'shrink-0 rounded-xl px-3 py-1.5 font-bold text-sm border transition flex items-center gap-1.5',
                  idx === famIdx
                    ? 'bg-indigo-600 border-indigo-600 text-white shadow'
                    : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700'
                )}
              >
                <span className="font-han text-lg">{f.root}</span>
                <span className="text-xs opacity-80">({f.rootPinyin})</span>
              </button>
            ))}
          </div>

          {(() => {
            const fam = families[famIdx] || families[0];
            return (
              <div className="space-y-4">
                <div className="rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3.5">
                    <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-white/15 flex items-center justify-center font-han text-3xl sm:text-4xl font-bold shrink-0">
                      {fam.root}
                    </div>
                    <div>
                      <div className="text-[11px] uppercase font-bold text-indigo-200">
                        Chữ gốc · {fam.rootHanViet.toUpperCase()} ({fam.rootPinyin})
                      </div>
                      <div className="text-base sm:text-lg font-extrabold mt-0.5">Nghĩa gốc: {fam.rootMeaning}</div>
                      <div className="text-xs text-indigo-100 mt-0.5">{fam.tip}</div>
                    </div>
                  </div>
                  <SpeakButton text={fam.root} label="Nghe gốc" />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3">
                  {fam.members.map((m) => (
                    <div
                      key={m.ch}
                      onClick={() => onInspectChar(m.ch)}
                      className="cursor-pointer rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3.5 hover:border-indigo-400 transition flex items-start gap-3"
                    >
                      <div className="font-han text-4xl font-bold text-indigo-600 dark:text-indigo-400 shrink-0">
                        {m.ch}
                      </div>
                      <div className="flex-1 min-w-0 space-y-0.5">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-sm">
                            {m.py} · <span className="uppercase text-violet-600 dark:text-violet-400">{m.hv}</span>
                          </span>
                          <SpeakButton text={m.ch} size="sm" />
                        </div>
                        <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                          + Bộ {m.rad}
                        </div>
                        <div className="text-sm font-semibold">{m.vi}</div>
                        <div className="text-xs text-slate-500 font-han">VD: {m.word}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* ================= 6. LEGO RADICAL PUZZLE GAME ================= */}
      {subTab === 'lego' && currentLego && (
        <div className={cx(CARD, 'p-4 sm:p-6 text-center space-y-4 max-w-2xl mx-auto')}>
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-bold text-indigo-600 dark:text-indigo-400">
              <i className="fa-solid fa-puzzle-piece mr-1" />
              Ghép mảnh Lego Bộ thủ
            </span>
            <span>
              {(legoPos % legoItems.length) + 1}/{legoItems.length}
            </span>
          </div>

          <div className="space-y-1">
            <div className="text-[11px] uppercase tracking-wider text-slate-400">
              Chạm theo thứ tự để ghép chữ mang nghĩa:
            </div>
            <div className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">
              “{currentLego.meaning}” ({currentLego.pinyin})
            </div>
          </div>

          <div className="flex items-center justify-center gap-2 sm:gap-3 py-1 flex-wrap">
            {currentLego.parts.map((pt, idx) => {
              const chosen = legoPicked[idx];
              return (
                <div
                  key={idx}
                  className={cx(
                    'w-16 h-16 sm:w-20 sm:h-20 rounded-2xl border-2 border-dashed flex items-center justify-center font-han text-3xl sm:text-4xl font-bold transition',
                    legoStatus === 'ok'
                      ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                      : legoStatus === 'wrong'
                      ? 'border-rose-500 bg-rose-50 text-rose-600 anim-shake'
                      : chosen
                      ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600'
                      : 'border-slate-300 dark:border-slate-700 text-slate-300'
                  )}
                >
                  {chosen || '?'}
                </div>
              );
            })}
            <span className="text-xl font-bold text-slate-400">=</span>
            <div
              className={cx(
                'w-20 h-20 sm:w-24 sm:h-24 rounded-2xl border-2 flex items-center justify-center font-han text-4xl sm:text-5xl font-bold transition',
                legoStatus === 'ok'
                  ? 'border-emerald-500 bg-emerald-600 text-white shadow-lg anim-pop'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800 text-slate-300'
              )}
            >
              {legoStatus === 'ok' ? currentLego.ch : '？'}
            </div>
          </div>

          <div className="flex flex-wrap justify-center gap-2">
            {legoPool.map((piece, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handleLegoTap(piece)}
                className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-indigo-500 hover:bg-indigo-50 dark:hover:bg-indigo-500/15 font-han text-2xl sm:text-3xl font-bold shadow-sm transition active:scale-95"
              >
                {piece}
              </button>
            ))}
          </div>

          <div className="flex justify-center gap-2 pt-1 flex-wrap">
            <Btn
              variant="ghost"
              icon="fa-rotate-left"
              onClick={() => {
                setLegoPicked([]);
                setLegoStatus('');
              }}
            >
              Chọn lại
            </Btn>
            <Btn
              variant="soft"
              icon="fa-eye"
              onClick={() => {
                setLegoPicked(currentLego.parts);
                setLegoStatus('ok');
              }}
            >
              Đáp án
            </Btn>
            <Btn
              icon="fa-arrow-right"
              onClick={() => {
                setLegoPos((p) => p + 1);
                setLegoPicked([]);
                setLegoStatus('');
              }}
            >
              Tiếp theo
            </Btn>
          </div>
        </div>
      )}

      {/* ================= 7. 2-SECOND CONFUSABLE FLASH REFLEX ================= */}
      {subTab === 'reflex' && currentConf && (
        <div className={cx(CARD, 'p-4 sm:p-6 text-center space-y-4 max-w-2xl mx-auto')}>
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-amber-600 dark:text-amber-400">
              <i className="fa-solid fa-bolt mr-1" />
              Phản xạ Chữ sinh đôi dễ nhầm (2s)
            </span>
            <span className="font-bold text-emerald-600">
              Đúng: {reflexScore.right}/{reflexScore.total}
            </span>
          </div>

          {(() => {
            const targetItem = currentConf.items[reflexTarget] || currentConf.items[0];
            return (
              <>
                <div className="py-2 space-y-1.5">
                  <div className="text-xs uppercase font-bold text-slate-400">
                    Chữ nào mang nghĩa:
                  </div>
                  <div className="text-xl sm:text-2xl font-extrabold text-indigo-600 dark:text-indigo-300">
                    “{targetItem.vi}” ({targetItem.py})
                  </div>
                  {reflexFlashHide && reflexPicked === null && (
                    <div className="text-[11px] text-amber-600">⚡ Hãy chọn chính xác mặt chữ!</div>
                  )}
                </div>

                <div className="flex flex-wrap justify-center gap-3 sm:gap-4">
                  {currentConf.items.map((it, idx) => {
                    const isPicked = reflexPicked === idx;
                    const isRight = idx === reflexTarget;
                    let cls =
                      'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-indigo-500';
                    if (reflexPicked !== null) {
                      if (isRight)
                        cls =
                          'border-emerald-500 bg-emerald-50 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 ring-2 ring-emerald-500';
                      else if (isPicked)
                        cls = 'border-rose-500 bg-rose-50 dark:bg-rose-500/20 text-rose-600 anim-shake';
                    }
                    return (
                      <button
                        key={it.ch}
                        type="button"
                        disabled={reflexPicked !== null}
                        onClick={() => {
                          setReflexPicked(idx);
                          const ok = idx === reflexTarget;
                          Sound.play(ok ? 'perfect' : 'wrong');
                          setReflexScore((s) => ({ right: s.right + (ok ? 1 : 0), total: s.total + 1 }));
                        }}
                        className={cx(
                          'w-28 h-28 sm:w-32 sm:h-32 rounded-3xl border-2 flex flex-col items-center justify-center transition active:scale-95',
                          cls
                        )}
                      >
                        <span className="font-han text-5xl sm:text-6xl font-bold">{it.ch}</span>
                        {reflexPicked !== null && (
                          <span className="text-[11px] font-bold mt-1.5 px-1 truncate max-w-full">
                            {it.py} ({it.vi})
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {reflexPicked !== null && (
                  <div className="rounded-2xl bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-200 dark:border-indigo-500/30 p-3.5 text-left text-xs sm:text-sm space-y-2 anim-fade-up">
                    <div className="font-extrabold text-indigo-700 dark:text-indigo-300">
                      🔑 Mẹo soi 1 nét quyết định:
                    </div>
                    <div>{currentConf.keyTip}</div>
                    <div className="pt-1 flex justify-end">
                      <Btn icon="fa-arrow-right" onClick={() => setReflexIdx((i) => i + 1)}>
                        Cặp chữ tiếp theo
                      </Btn>
                    </div>
                  </div>
                )}
              </>
            );
          })()}
        </div>
      )}
    </div>
  );
}
