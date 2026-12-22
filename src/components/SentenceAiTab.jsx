import React, { useEffect, useState } from 'react';
import { gradeSentenceHybrid } from '../lib/geminiClient';
import { fireConfetti, Sound } from '../lib/pinyinUtils';
import {
  Btn,
  CARD,
  cx,
  InteractiveHanziSentence,
  ScoreRing,
  SpeakButton,
} from './SharedUI';

export default function SentenceAiTab({
  prompts = [],
  geminiKey,
  geminiModel,
  writingDone = {},
  onSaveWritingScore,
  onInspectChar,
}) {
  const [hskFilter, setHskFilter] = useState(0);
  const [idx, setIdx] = useState(0);
  const [answer, setAnswer] = useState('');
  const [showHints, setShowHints] = useState(false);
  const [grading, setGrading] = useState(false);
  const [result, setResult] = useState(null);
  const [errMsg, setErrMsg] = useState('');

  const filtered = prompts.filter((p) => hskFilter === 0 || p.hsk === hskFilter);
  const safeIdx = idx < filtered.length ? idx : 0;
  const current = filtered[safeIdx] || prompts[0] || null;

  useEffect(() => {
    setAnswer('');
    setShowHints(false);
    setResult(null);
    setErrMsg('');
  }, [current?.id]);

  const handleGrade = async (e) => {
    e?.preventDefault?.();
    if (!current) return;
    setGrading(true);
    setErrMsg('');
    try {
      const res = await gradeSentenceHybrid({
        vi: current.vi,
        target: current.target,
        alts: current.alts || [],
        grammar: current.grammar,
        userAnswer: answer,
        apiKey: geminiKey,
        model: geminiModel,
      });
      setResult(res);
      if (res.score >= 90) {
        Sound.play('perfect');
        fireConfetti(40);
      } else if (res.score >= 70) {
        Sound.play('correct');
      } else {
        Sound.play('wrong');
      }
      onSaveWritingScore?.(current.id, res.score, answer);
    } catch (err) {
      setErrMsg(err.message || 'Không chấm được câu.');
    } finally {
      setGrading(false);
    }
  };

  if (!current) return null;

  const sourceBadge = {
    instant: ['Khớp đáp án chuẩn (0 giây · 0 lượt AI)', 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300'],
    'ai-cache': ['Đã lấy từ bộ nhớ đệm AI (0 lượt gọi mới)', 'bg-indigo-100 text-indigo-800 dark:bg-indigo-500/20 dark:text-indigo-300'],
    gemini: ['Gemini AI chấm linh hoạt', 'bg-violet-100 text-violet-800 dark:bg-violet-500/20 dark:text-violet-300'],
    'local-fallback': ['Đối chiếu mẫu cục bộ', 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'],
  };

  return (
    <div className="space-y-4 anim-fade-up">
      {/* Top Bar */}
      <div className={cx(CARD, 'p-4 flex flex-wrap items-center justify-between gap-3')}>
        <div>
          <h2 className="font-extrabold text-base sm:text-lg">
            Luyện viết Dựng câu theo trình độ (Hybrid + Gemini Free)
          </h2>
          <p className="text-xs text-slate-500">
            Viết trùng đáp án chuẩn chấm trong 0 giây; diễn đạt theo cách riêng sẽ được Gemini AI chấm tự nhiên & giải thích lỗi!
          </p>
        </div>
        <select
          value={hskFilter}
          onChange={(e) => {
            setHskFilter(Number(e.target.value));
            setIdx(0);
          }}
          className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-bold"
        >
          <option value={0}>Mọi cấp độ (HSK 1–9)</option>
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((l) => (
            <option key={l} value={l}>
              HSK {l}
            </option>
          ))}
        </select>
      </div>

      {/* Main Prompt Card */}
      <div className={cx(CARD, 'p-5 sm:p-6 space-y-5')}>
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-300">
            HSK {current.hsk} · Bài {safeIdx + 1}/{filtered.length}
          </span>
          {writingDone[current.id] && (
            <span className="font-bold text-emerald-600 dark:text-emerald-400">
              <i className="fa-solid fa-circle-check mr-1" />
              Điểm cao nhất: {writingDone[current.id].bestScore}
            </span>
          )}
        </div>

        {/* Vietnamese Prompt */}
        <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 p-4 sm:p-5 space-y-3">
          <div className="text-xs uppercase font-bold tracking-wider text-slate-400">
            Hãy chuyển câu tiếng Việt sau sang tiếng Trung:
          </div>
          <div className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">
            “{current.vi}”
          </div>

          <div className="flex items-center justify-between pt-1">
            <button
              type="button"
              onClick={() => setShowHints((v) => !v)}
              className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              {showHints ? 'Ẩn từ gợi ý (Tự nhớ 100%)' : 'Hiện từ & cấu trúc gợi ý'}
            </button>
          </div>

          {showHints && (
            <div className="space-y-2 pt-1">
              <div className="flex flex-wrap gap-1.5">
                {(current.hints || []).map((h, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setAnswer((prev) => prev + h.replace(/\.\.\./g, ''))}
                    title="Bấm để chèn nhanh vào ô viết"
                    className="rounded-xl border border-indigo-200 dark:border-indigo-500/30 bg-white dark:bg-slate-900 px-3 py-1 text-sm font-han font-semibold hover:border-indigo-500 transition"
                  >
                    + {h}
                  </button>
                ))}
              </div>
              <div className="text-xs text-slate-500">
                <i className="fa-solid fa-compass text-indigo-500 mr-1" />
                <b>Điểm ngữ pháp:</b> {current.grammar}
              </div>
            </div>
          )}
        </div>

        {/* Input Form */}
        <form onSubmit={handleGrade} className="space-y-3">
          <textarea
            rows={2}
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            placeholder="Gõ câu tiếng Trung của bạn vào đây..."
            className="w-full rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-4 py-3 text-xl font-han focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-2">
              <Btn type="submit" icon="fa-wand-magic-sparkles" disabled={grading}>
                {grading ? 'Đang chấm câu...' : 'Kiểm tra & Chấm điểm'}
              </Btn>
              <Btn
                variant="ghost"
                icon="fa-eraser"
                onClick={() => {
                  setAnswer('');
                  setResult(null);
                }}
              >
                Viết lại
              </Btn>
            </div>

            <div className="flex gap-2">
              <Btn
                variant="outline"
                icon="fa-arrow-left"
                onClick={() => setIdx((safeIdx - 1 + filtered.length) % filtered.length)}
              >
                Câu trước
              </Btn>
              <Btn
                variant="outline"
                icon="fa-arrow-right"
                onClick={() => setIdx((safeIdx + 1) % filtered.length)}
              >
                Câu tiếp
              </Btn>
            </div>
          </div>
        </form>

        {errMsg && <div className="text-xs font-semibold text-rose-500">{errMsg}</div>}

        {/* Grading Result */}
        {result && (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-5 space-y-4 anim-fade-up">
            <div className="flex flex-col sm:flex-row items-center gap-4">
              <ScoreRing score={result.score} size={86} />
              <div className="flex-1 space-y-1.5 text-center sm:text-left">
                {sourceBadge[result.source] && (
                  <span className={cx('inline-block text-[11px] font-bold px-2.5 py-0.5 rounded-md', sourceBadge[result.source][1])}>
                    {sourceBadge[result.source][0]}
                  </span>
                )}
                <div className="text-sm sm:text-base font-semibold text-slate-800 dark:text-slate-100">
                  {result.feedbackVi}
                </div>
                {result.grammarTip && (
                  <div className="text-xs text-slate-500">
                    <b>Lưu ý ngữ pháp:</b> {result.grammarTip}
                  </div>
                )}
              </div>
            </div>

            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="text-xs font-bold text-slate-400">
                  Đáp án chuẩn / Câu hoàn chỉnh (chạm chữ hiện Pinyin 2s, nhấp đúp mở bộ thủ):
                </div>
                <InteractiveHanziSentence
                  hanzi={result.corrected || current.target}
                  onInspectChar={onInspectChar}
                />
                <div className="text-xs text-indigo-600 dark:text-indigo-300">{current.pinyin}</div>
              </div>
              <SpeakButton text={result.corrected || current.target} label="Nghe câu chuẩn" />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
