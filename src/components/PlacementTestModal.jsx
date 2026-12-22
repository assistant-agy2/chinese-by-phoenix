import React, { useEffect, useMemo, useState } from 'react';
import { speakChinese, stopCurrentAudio } from '../lib/audioEngine';
import { loadMultipleHskPacks } from '../lib/dataLoader';
import { fireConfetti, Sound } from '../lib/pinyinUtils';
import { HSK_LEVEL_META } from '../lib/storageAndSync';
import { Btn, CARD, cx, ScoreRing } from './SharedUI';

const TOTAL_QUESTIONS = 12;
// Balanced 12-question blueprint: 4 Listening + 5 Hanzi Recognition + 3 Sentence/Grammar
const QUESTION_TYPES = [
  'listen',
  'hanzi',
  'hanzi',
  'grammar',
  'listen',
  'hanzi',
  'grammar',
  'listen',
  'hanzi',
  'hanzi',
  'listen',
  'grammar',
];

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * 100% Optional, Skippable 12-Question Adaptive Placement Test (HSK 1 -> 9)
 * Never changes the user's HSK level silently — always asks for explicit user confirmation at the end!
 */
export default function PlacementTestModal({
  currentHsk = 1,
  writingPrompts = [],
  onClose,
  onSaveTestResult,
  onConfirmChangeHsk,
}) {
  const [stage, setStage] = useState('intro'); // 'intro' | 'loading' | 'quiz' | 'result'
  const [allVocabByLvl, setAllVocabByLvl] = useState({});
  const [step, setStep] = useState(0);
  const [probeHsk, setProbeHsk] = useState(() => Math.max(2, Math.min(6, currentHsk || 2)));
  const [usedIds, setUsedIds] = useState(() => new Set());
  const [pickedIdx, setPickedIdx] = useState(null);
  const [records, setRecords] = useState([]); // [{ type, hsk, ok }]
  const [finalSummary, setFinalSummary] = useState(null);

  useEffect(() => {
    return () => stopCurrentAudio();
  }, []);

  const startAdaptiveTest = async () => {
    setStage('loading');
    const levels = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    const flat = await loadMultipleHskPacks(levels);
    const grouped = {};
    levels.forEach((l) => {
      grouped[l] = flat.filter((w) => w.hsk === l);
    });
    setAllVocabByLvl(grouped);
    setStep(0);
    setProbeHsk(2);
    setUsedIds(new Set());
    setRecords([]);
    setPickedIdx(null);
    setStage('quiz');
  };

  // Build current adaptive question from loaded HSK 1-9 packs + writingPrompts
  const currentQ = useMemo(() => {
    if (stage !== 'quiz' || step >= TOTAL_QUESTIONS) return null;
    const qType = QUESTION_TYPES[step] || 'hanzi';
    const lvl = Math.max(1, Math.min(9, Math.round(probeHsk)));

    const poolAtLevel = (allVocabByLvl[lvl] || []).filter((w) => !usedIds.has(w.id));
    const fallbackPool = Object.values(allVocabByLvl)
      .flat()
      .filter((w) => !usedIds.has(w.id));
    const pool = poolAtLevel.length ? poolAtLevel : fallbackPool;
    if (!pool.length) return null;

    if (qType === 'grammar') {
      const pCandidates = writingPrompts.filter(
        (p) => Math.abs(p.hsk - lvl) <= 1 && !usedIds.has(p.id)
      );
      const pFallback = writingPrompts.filter((p) => !usedIds.has(p.id));
      const prompt = (pCandidates.length ? pCandidates : pFallback)[0];
      if (prompt) {
        const wrongPrompts = shuffle(
          writingPrompts.filter((p) => p.id !== prompt.id)
        ).slice(0, 3);
        const opts = shuffle([
          { text: prompt.target, sub: '', isRight: true },
          ...wrongPrompts.map((wp) => ({ text: wp.target, sub: '', isRight: false })),
        ]);
        return {
          id: prompt.id,
          type: 'grammar',
          hsk: prompt.hsk,
          badge: 'Tư duy Đặt câu & Ngữ pháp',
          promptLabel: 'Câu tiếng Trung nào diễn đạt tự nhiên và đúng ngữ pháp cho ý sau:',
          stimulus: `“${prompt.vi}”`,
          audioText: '',
          options: opts,
          explain: `${prompt.target} (${prompt.pinyin})`,
        };
      }
    }

    const target = pool[Math.floor(Math.random() * pool.length)];
    const distractorSource = [
      ...(allVocabByLvl[lvl] || []),
      ...(allVocabByLvl[Math.max(1, lvl - 1)] || []),
      ...(allVocabByLvl[Math.min(9, lvl + 1)] || []),
    ].filter((w) => w.id !== target.id && w.meaning !== target.meaning);
    const distractors = shuffle(distractorSource).slice(0, 3);

    if (qType === 'listen') {
      const opts = shuffle([
        { text: target.meaning, sub: `Hán Việt: ${target.hanViet || '—'}`, isRight: true },
        ...distractors.map((d) => ({
          text: d.meaning,
          sub: `Hán Việt: ${d.hanViet || '—'}`,
          isRight: false,
        })),
      ]);
      return {
        id: target.id,
        type: 'listen',
        hsk: target.hsk,
        badge: 'Phản xạ Tai nghe',
        promptLabel: 'Bấm nghe âm thanh (không nhìn chữ) và chọn đúng nghĩa tiếng Việt:',
        stimulus: '',
        audioText: target.hanzi,
        options: opts,
        explain: `${target.hanzi} (${target.pinyin}) — ${target.meaning}`,
      };
    }

    // Default: Hanzi visual recognition (shows Vietnamese meaning -> pick exact Hanzi without Pinyin!)
    const opts = shuffle([
      { text: target.hanzi, isHanzi: true, isRight: true },
      ...distractors.map((d) => ({ text: d.hanzi, isHanzi: true, isRight: false })),
    ]);
    return {
      id: target.id,
      type: 'hanzi',
      hsk: target.hsk,
      badge: 'Nhận diện Mặt chữ Hán',
      promptLabel: 'Mặt chữ Hán nào dưới đây mang nghĩa:',
      stimulus: `“${target.meaning}”`,
      audioText: '',
      options: opts,
      explain: `${target.hanzi} (${target.pinyin} · ${(target.hanViet || '').toUpperCase()})`,
    };
  }, [stage, step, probeHsk, allVocabByLvl, writingPrompts]);

  // Auto-play audio on listening items
  useEffect(() => {
    if (stage === 'quiz' && currentQ?.audioText) {
      speakChinese(currentQ.audioText, { rate: 0.95 });
    }
  }, [stage, currentQ?.id]);

  const handleSelectOption = (idx) => {
    if (pickedIdx !== null || !currentQ) return;
    setPickedIdx(idx);
    const ok = Boolean(currentQ.options[idx]?.isRight);
    Sound.play(ok ? 'correct' : 'wrong');

    const nextRecords = [...records, { type: currentQ.type, hsk: currentQ.hsk, ok }];
    setRecords(nextRecords);
    setUsedIds((prev) => new Set([...prev, currentQ.id]));

    // Adaptive staircase adjustment: step up faster early, fine-tune later
    const stepSize = step < 4 ? 1.35 : 0.85;
    const nextProbe = ok
      ? Math.min(9, probeHsk + stepSize)
      : Math.max(1, probeHsk - stepSize);

    setTimeout(() => {
      if (step + 1 >= TOTAL_QUESTIONS) {
        finishQuiz(nextRecords, nextProbe);
      } else {
        setProbeHsk(nextProbe);
        setPickedIdx(null);
        setStep((s) => s + 1);
      }
    }, 680);
  };

  const handleDontKnowQuestion = () => {
    if (pickedIdx !== null || !currentQ) return;
    Sound.play('tick');
    const nextRecords = [...records, { type: currentQ.type, hsk: currentQ.hsk, ok: false, skipped: true }];
    setRecords(nextRecords);
    setUsedIds((prev) => new Set([...prev, currentQ.id]));

    // Gentle early-exit for complete beginners: if 3 questions are marked "Chưa biết" with 0 right answers, stop right away & recommend HSK 1!
    const skippedCount = nextRecords.filter((r) => r.skipped).length;
    const rightCount = nextRecords.filter((r) => r.ok).length;
    if (skippedCount >= 3 && rightCount === 0) {
      finishQuiz(nextRecords, 1);
      return;
    }

    const nextProbe = Math.max(1, probeHsk - 1.1);
    if (step + 1 >= TOTAL_QUESTIONS) {
      finishQuiz(nextRecords, nextProbe);
    } else {
      setProbeHsk(nextProbe);
      setPickedIdx(null);
      setStep((s) => s + 1);
    }
  };

  const finishQuiz = (allRecs, finalProbe) => {
    const rightRecs = allRecs.filter((r) => r.ok);
    const highestPassed = rightRecs.length ? Math.max(...rightRecs.map((r) => r.hsk)) : 1;
    const rawEst = rightRecs.length === 0 ? 1 : Math.round((finalProbe * 0.65 + highestPassed * 0.35));
    const recommendedHsk = Math.max(1, Math.min(9, rawEst));
    const scorePct = Math.round((rightRecs.length / TOTAL_QUESTIONS) * 100);

    const calcSkill = (tp) => {
      const sub = allRecs.filter((r) => r.type === tp);
      if (!sub.length) return 0;
      return Math.round((sub.filter((r) => r.ok).length / sub.length) * 100);
    };

    const breakdown = {
      listen: calcSkill('listen'),
      vocab: calcSkill('hanzi'),
      grammar: calcSkill('grammar'),
    };

    let advice = 'Ba kỹ năng Nghe – Mặt chữ – Ngữ pháp của bạn khá cân bằng!';
    if (breakdown.listen - breakdown.vocab >= 25) {
      advice =
        'Tai nghe của bạn tốt hơn tốc độ nhớ mặt chữ! Gợi ý: Ưu tiên mục “Họ chữ (1 nhớ 5)” và “Ghép bộ thủ Lego” để kéo mặt chữ lên kịp tai nghe.';
    } else if (breakdown.vocab - breakdown.listen >= 25) {
      advice =
        'Bạn nhớ mặt chữ khá tốt nhưng phản xạ nghe còn chậm! Gợi ý: Dành 5–10 phút mỗi ngày ở mục “Nghe chép chính tả”.';
    } else if (breakdown.grammar < 50) {
      advice =
        'Từ đơn bạn nắm ổn nhưng ghép câu còn lúng túng. Hãy luyện thêm mục “Đặt câu AI” để quen trật tự câu tiếng Trung.';
    }

    const summary = {
      id: `pt-${Date.now()}`,
      takenAt: Date.now(),
      recommendedHsk,
      scorePct,
      breakdown,
      advice,
    };

    setFinalSummary(summary);
    setStage('result');
    if (scorePct >= 60) fireConfetti(45);
    onSaveTestResult?.(summary);
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={cx(CARD, 'w-full max-w-lg p-5 sm:p-6 space-y-4 anim-pop max-h-[92vh] overflow-y-auto')}
      >
        {/* Top bar with immediate Skip / Close */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center text-sm">
              <i className="fa-solid fa-compass-drafting" />
            </span>
            <div>
              <h3 className="font-extrabold text-sm sm:text-base leading-tight">
                Test nhanh trình độ HSK 1–9
              </h3>
              <p className="text-[11px] text-slate-400">Tùy chọn 100% · Bỏ qua bất cứ lúc nào</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            title="Bỏ qua / Đóng"
            className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1 text-xs font-semibold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <span>Bỏ qua</span>
            <i className="fa-solid fa-xmark text-sm" />
          </button>
        </div>

        {stage === 'intro' && (
          <div className="space-y-4 py-2">
            <div className="rounded-2xl bg-indigo-50/80 dark:bg-indigo-500/10 border border-indigo-200/70 dark:border-indigo-500/25 p-4 space-y-2 text-xs sm:text-sm">
              <div className="font-bold text-indigo-700 dark:text-indigo-300">
                ⚡ Chẩn đoán thích ứng chỉ trong 12 câu (~2 phút):
              </div>
              <ul className="list-disc pl-4 space-y-1 text-slate-600 dark:text-slate-300">
                <li>
                  <b>Tự chỉnh độ khó thông minh:</b> Trả lời đúng câu sau tự tăng cấp, sai tự giảm nhẹ để tìm đúng ngưỡng vừa sức.
                </li>
                <li>
                  <b>Đo đủ 3 chiều:</b> 4 câu Nghe âm thanh · 5 câu Nhận diện Mặt chữ · 3 câu Đặt câu.
                </li>
                <li>
                  <b>Quyền quyết định là của bạn:</b> Cuối bài hệ thống chỉ <i>đề xuất</i> cấp độ, bạn bấm <b>Đồng ý</b> mới đổi cấp HSK.
                </li>
              </ul>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <Btn className="flex-1 py-2.5" icon="fa-play" onClick={startAdaptiveTest}>
                Bắt đầu Test nhanh (12 câu)
              </Btn>
              <Btn
                variant="outline"
                className="py-2.5"
                onClick={() => {
                  onConfirmChangeHsk?.(1);
                  onClose();
                }}
              >
                Mới học từ đầu (HSK 1)
              </Btn>
            </div>
          </div>
        )}

        {stage === 'loading' && (
          <div className="py-12 text-center text-sm text-slate-500">
            <i className="fa-solid fa-circle-notch fa-spin text-2xl text-indigo-600 mb-2 block" />
            Đang chuẩn bị bộ câu hỏi thích ứng HSK 1–9...
          </div>
        )}

        {stage === 'quiz' && currentQ && (
          <div className="space-y-4">
            {/* Progress Bar */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-indigo-600 dark:text-indigo-400">
                  Câu {step + 1}/{TOTAL_QUESTIONS} · {currentQ.badge}
                </span>
                <span className="text-slate-400">Đang dò mức HSK {currentQ.hsk}</span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-indigo-600 rounded-full transition-all duration-300"
                  style={{ width: `${((step + 1) / TOTAL_QUESTIONS) * 100}%` }}
                />
              </div>
            </div>

            {/* Stimulus Box */}
            <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 p-4 text-center space-y-2.5">
              <div className="text-xs text-slate-500">{currentQ.promptLabel}</div>
              {currentQ.audioText ? (
                <div className="py-2">
                  <button
                    type="button"
                    onClick={() => speakChinese(currentQ.audioText, { rate: 0.92 })}
                    className="w-16 h-16 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-2xl shadow-lg shadow-indigo-600/25 inline-flex items-center justify-center active:scale-95 transition"
                  >
                    <i className="fa-solid fa-volume-high" />
                  </button>
                  <div className="text-[11px] text-indigo-600 dark:text-indigo-300 font-semibold mt-1.5">
                    Bấm để nghe lại
                  </div>
                </div>
              ) : (
                <div className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">
                  {currentQ.stimulus}
                </div>
              )}
            </div>

            {/* 4 Options */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {currentQ.options.map((opt, idx) => {
                let stateCls =
                  'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-indigo-500';
                if (pickedIdx !== null) {
                  if (opt.isRight) {
                    stateCls =
                      'border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200 ring-2 ring-emerald-500/50';
                  } else if (pickedIdx === idx) {
                    stateCls =
                      'border-rose-500 bg-rose-50 text-rose-700 dark:bg-rose-500/20 dark:text-rose-200 anim-shake';
                  } else {
                    stateCls = 'border-slate-200 dark:border-slate-800 opacity-55';
                  }
                }
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={pickedIdx !== null}
                    onClick={() => handleSelectOption(idx)}
                    className={cx(
                      'rounded-2xl border p-3.5 text-left transition active:scale-[0.98] flex flex-col justify-center min-h-[64px]',
                      stateCls
                    )}
                  >
                    <div
                      className={cx(
                        opt.isHanzi ? 'font-han text-2xl font-bold text-center w-full' : 'text-sm font-bold font-han'
                      )}
                    >
                      {opt.text}
                    </div>
                    {opt.sub && <div className="text-[11px] text-slate-400 mt-0.5">{opt.sub}</div>}
                  </button>
                );
              })}
            </div>

            {pickedIdx !== null ? (
              <div className="text-xs text-center text-indigo-600 dark:text-indigo-300 font-semibold">
                Đáp án: <span className="font-han">{currentQ.explain}</span>
              </div>
            ) : (
              <div className="text-center pt-1">
                <button
                  type="button"
                  onClick={handleDontKnowQuestion}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-1.5 text-xs font-semibold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                >
                  <i className="fa-solid fa-forward-step" />
                  <span>Em chưa biết chữ/câu này (không cần đoán mò)</span>
                </button>
              </div>
            )}
          </div>
        )}

        {stage === 'result' && finalSummary && (
          <div className="space-y-4 py-1">
            <div className="rounded-2xl bg-gradient-to-br from-indigo-600 to-slate-900 text-white p-5 flex items-center justify-between gap-4">
              <div>
                <div className="text-xs uppercase tracking-wider font-bold text-indigo-200">
                  Cấp độ đề xuất cho bạn
                </div>
                <div className="text-3xl font-extrabold mt-0.5">
                  Level HSK {finalSummary.recommendedHsk}
                </div>
                <div className="text-xs text-indigo-200 mt-0.5 italic">
                  {HSK_LEVEL_META[finalSummary.recommendedHsk]?.hint}
                </div>
              </div>
              <ScoreRing score={finalSummary.scorePct} size={82} />
            </div>

            {/* 3-Skill Breakdown */}
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 p-2.5">
                <div className="text-[11px] text-slate-500">Tai nghe</div>
                <div className="text-base font-extrabold text-indigo-600 dark:text-indigo-300">
                  {finalSummary.breakdown.listen}%
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 p-2.5">
                <div className="text-[11px] text-slate-500">Mặt chữ</div>
                <div className="text-base font-extrabold text-emerald-600 dark:text-emerald-400">
                  {finalSummary.breakdown.vocab}%
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 p-2.5">
                <div className="text-[11px] text-slate-500">Đặt câu</div>
                <div className="text-base font-extrabold text-violet-600 dark:text-violet-400">
                  {finalSummary.breakdown.grammar}%
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-amber-50/90 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 p-3 text-xs text-amber-950 dark:text-amber-200">
              <b>💡 Nhận xét cá nhân:</b> {finalSummary.advice}
            </div>

            {/* Explicit User Confirmation before changing Level HSK! */}
            <div className="rounded-2xl border border-indigo-200 dark:border-indigo-500/30 bg-indigo-50/60 dark:bg-indigo-500/10 p-3.5 space-y-2.5">
              <div className="text-xs sm:text-sm font-bold text-center">
                {finalSummary.recommendedHsk === currentHsk
                  ? `Bạn đang ở đúng Level HSK ${currentHsk} phù hợp nhất!`
                  : `Bạn có đồng ý chuyển từ Level HSK ${currentHsk} sang Level HSK ${finalSummary.recommendedHsk} không?`}
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                {finalSummary.recommendedHsk !== currentHsk && (
                  <Btn
                    className="flex-1"
                    icon="fa-check"
                    onClick={() => {
                      onConfirmChangeHsk?.(finalSummary.recommendedHsk);
                      onClose();
                    }}
                  >
                    Đồng ý chọn HSK {finalSummary.recommendedHsk}
                  </Btn>
                )}
                <Btn variant="outline" className="flex-1" onClick={onClose}>
                  {finalSummary.recommendedHsk === currentHsk
                    ? 'Quay lại học ngay'
                    : `Giữ nguyên HSK ${currentHsk}`}
                </Btn>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
