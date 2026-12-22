import React, { useEffect, useMemo, useRef, useState } from 'react';
import HanziWriter from 'hanzi-writer';
import { leavesOfIDS, parseIDS } from '../lib/dataLoader';
import { compareMeaningAnswer, hanOnly, Sound } from '../lib/pinyinUtils';
import { Btn, CARD, cx, Segmented, SpeakButton } from './SharedUI';

/**
 * Radicals Lookup, Name Quiz & Stroke Trainer ("Bộ thủ") — Inspired by Chinese-Vocabulary!
 * Uses the 291 Vietnamese-named radicals in `decomp.CVM_NAMES` + connects directly to words in the user's vocabulary!
 */
export default function RadicalsPanel({
  decomp,
  vocab = [],
  radicalsProgress = {},
  dark = true,
  onUpdateRadicalProgress,
  onInspectChar,
}) {
  const [mode, setMode] = useState('browse'); // 'browse' | 'quiz' | 'write'
  const [query, setQuery] = useState('');
  const [selectedRad, setSelectedRad] = useState(null);

  // Quiz state
  const [quizPos, setQuizPos] = useState(0);
  const [nameInput, setNameInput] = useState('');
  const [quizRes, setQuizRes] = useState(null);

  // Write state
  const [writePos, setWritePos] = useState(0);
  const [writeDoneScore, setWriteDoneScore] = useState(null);
  const boxRef = useRef(null);
  const writerRef = useRef(null);

  // Build clean list of core radicals that have Vietnamese names/meanings
  const radicalsList = useMemo(() => {
    const names = decomp?.CVM_NAMES || {};
    const hzMap = decomp?.CVM_HZ || {};

    // Count how many words in current vocab contain each radical
    const wordMap = new Map();
    vocab.forEach((w) => {
      const chars = Array.from(new Set(Array.from(hanOnly(w.hanzi))));
      chars.forEach((ch) => {
        const rec = hzMap[ch];
        if (!rec) return;
        const parts = new Set([rec[1], ...leavesOfIDS(parseIDS(rec[0]))].filter(Boolean));
        parts.forEach((pt) => {
          if (!wordMap.has(pt)) wordMap.set(pt, []);
          const arr = wordMap.get(pt);
          if (arr.length < 8 && !arr.some((x) => x.id === w.id)) arr.push(w);
        });
      });
    });

    const out = Object.entries(names).map(([ch, [py, hv, vi]]) => ({
      ch,
      py: py || '',
      hv: hv || '',
      vi: vi || '',
      examples: wordMap.get(ch) || [],
    }));

    // Sort radicals that appear in user's vocabulary first!
    out.sort((a, b) => b.examples.length - a.examples.length);
    return out;
  }, [decomp, vocab]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return radicalsList;
    return radicalsList.filter(
      (r) =>
        r.ch.includes(q) ||
        r.py.toLowerCase().includes(q) ||
        r.hv.toLowerCase().includes(q) ||
        r.vi.toLowerCase().includes(q)
    );
  }, [radicalsList, query]);

  const activeQuizRad = radicalsList[quizPos % Math.max(1, radicalsList.length)] || null;
  const writableRadicals = useMemo(
    () => radicalsList.filter((r) => !['氵', '讠', '扌', '亻', '忄', '艹', '辶', '钅', '饣', '纟', '阝'].includes(r.ch)),
    [radicalsList]
  );
  const activeWriteRad = writableRadicals[writePos % Math.max(1, writableRadicals.length)] || null;

  useEffect(() => {
    if (mode !== 'write' || !activeWriteRad || !boxRef.current) return;
    boxRef.current.innerHTML = '';
    setWriteDoneScore(null);
    let cancelled = false;
    let mistakes = 0;
    try {
      const writer = HanziWriter.create(boxRef.current, activeWriteRad.ch, {
        width: 216,
        height: 216,
        padding: 14,
        showOutline: false,
        showCharacter: false,
        strokeColor: dark ? '#e2e8f0' : '#0f172a',
        highlightColor: '#10b981',
        drawingColor: '#4f46e5',
        drawingWidth: 7,
      });
      writerRef.current = writer;
      writer.quiz({
        leniency: 1.2,
        showHintAfterMisses: 2,
        onMistake: (d) => {
          if (cancelled) return;
          mistakes = d.totalMistakes;
          Sound.play('wrong');
        },
        onCorrectStroke: () => {
          if (!cancelled) Sound.play('tick');
        },
        onComplete: () => {
          if (cancelled) return;
          const sc = Math.max(40, 100 - mistakes * 12);
          Sound.play('perfect');
          setWriteDoneScore(sc);
          onUpdateRadicalProgress?.(activeWriteRad.ch, 1, sc);
        },
      });
    } catch {}
    return () => {
      cancelled = true;
      if (boxRef.current) boxRef.current.innerHTML = '';
    };
  }, [mode, activeWriteRad?.ch, dark]);

  const checkRadicalName = (e) => {
    e.preventDefault();
    if (!activeQuizRad || quizRes) return;
    const combinedExpected = `${activeQuizRad.hv}, ${activeQuizRad.vi}`;
    const st = compareMeaningAnswer(nameInput, combinedExpected);
    const ok = st === 'correct' || st === 'nearly';
    Sound.play(ok ? 'correct' : 'wrong');
    setQuizRes({ ok });
    onUpdateRadicalProgress?.(activeQuizRad.ch, ok ? 1 : -1);
  };

  return (
    <div className="space-y-3.5">
      <div className={cx(CARD, 'p-3 sm:p-4 flex items-center justify-between flex-wrap gap-2')}>
        <Segmented
          value={mode}
          onChange={setMode}
          options={[
            { value: 'browse', label: 'Tra cứu Bộ thủ', icon: 'fa-shapes' },
            { value: 'quiz', label: 'Ôn nhớ tên Bộ thủ', icon: 'fa-brain' },
            { value: 'write', label: 'Tập viết Bộ thủ', icon: 'fa-pen-nib' },
          ]}
        />
        <span className="text-xs text-slate-400 font-semibold">
          Đã thuộc:{' '}
          <b className="text-emerald-400">
            {Object.values(radicalsProgress || {}).filter((p) => (p?.level || 0) >= 2).length}
          </b>
          /{radicalsList.length} bộ
        </span>
      </div>

      {mode === 'browse' && (
        <div className={cx(CARD, 'p-4 space-y-3.5')}>
          <div className="relative">
            <i className="fa-solid fa-magnifying-glass absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm bộ thủ theo chữ Hán, tên Hán Việt (thủy, ngôn, thủ...) hoặc nghĩa..."
              className="w-full rounded-xl bg-slate-100 dark:bg-slate-800 pl-9 pr-3 py-2 text-xs sm:text-sm outline-none"
            />
          </div>

          {selectedRad && (
            <div className="rounded-2xl border border-indigo-500/40 bg-indigo-500/10 p-3.5 space-y-2.5 anim-fade-up">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="font-han text-4xl font-bold text-indigo-400">{selectedRad.ch}</span>
                  <div>
                    <div className="font-extrabold text-sm sm:text-base uppercase text-white">
                      Bộ {selectedRad.hv} {selectedRad.py ? `(${selectedRad.py})` : ''}
                    </div>
                    <div className="text-xs text-slate-300">Nghĩa gốc: {selectedRad.vi}</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedRad(null)}
                  className="w-7 h-7 rounded-lg hover:bg-slate-800 text-slate-400"
                >
                  <i className="fa-solid fa-xmark" />
                </button>
              </div>

              {selectedRad.examples.length > 0 && (
                <div>
                  <div className="text-[11px] font-bold text-slate-400 mb-1">
                    Các từ trong kho có chứa bộ “{selectedRad.ch}”:
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedRad.examples.map((w) => (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => onInspectChar?.(w.hanzi)}
                        className="rounded-xl bg-slate-900 border border-slate-700 px-2.5 py-1 text-xs flex items-center gap-1.5 hover:border-indigo-400"
                      >
                        <b className="font-han text-sm">{w.hanzi}</b>
                        <span className="text-indigo-400">{w.pinyin}</span>
                        <span className="text-slate-400">· {w.meaning}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2 max-h-[58vh] overflow-y-auto pr-1">
            {filtered.map((r) => {
              const mastered = (radicalsProgress?.[r.ch]?.level || 0) >= 2;
              return (
                <button
                  key={r.ch}
                  type="button"
                  onClick={() => setSelectedRad(r)}
                  className={cx(
                    'rounded-2xl border p-2.5 text-left transition flex items-center gap-2.5',
                    selectedRad?.ch === r.ch
                      ? 'border-indigo-500 bg-indigo-500/15'
                      : mastered
                      ? 'border-emerald-500/30 bg-emerald-500/5 hover:border-emerald-400'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 hover:border-indigo-400'
                  )}
                >
                  <span className="font-han text-3xl font-bold text-indigo-400 shrink-0 w-9 text-center">
                    {r.ch}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="font-extrabold text-xs uppercase truncate">{r.hv}</div>
                    <div className="text-[11px] text-slate-400 truncate">{r.vi}</div>
                    {r.examples.length > 0 && (
                      <div className="text-[10px] text-emerald-400 mt-0.5">{r.examples.length} từ</div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {mode === 'quiz' && activeQuizRad && (
        <div className={cx(CARD, 'p-5 text-center space-y-4 max-w-lg mx-auto')}>
          <div className="text-xs uppercase font-bold text-slate-400">
            Nhìn mặt Bộ thủ → Gõ tên Hán Việt hoặc Nghĩa tiếng Việt:
          </div>
          <div className="font-han text-7xl font-bold text-indigo-400 py-2">{activeQuizRad.ch}</div>

          <form onSubmit={checkRadicalName} className="space-y-3">
            <input
              type="text"
              disabled={!!quizRes}
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="VD: thủy, nước, ngôn, lời nói..."
              className="w-full rounded-2xl border-2 border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-4 py-3 text-center text-base font-semibold focus:outline-none focus:border-indigo-500"
            />
            {!quizRes ? (
              <div className="flex justify-center gap-2">
                <Btn type="submit" icon="fa-check">
                  Kiểm tra
                </Btn>
                <Btn
                  variant="outline"
                  icon="fa-eye"
                  onClick={() => setQuizRes({ ok: false })}
                >
                  Xem đáp án
                </Btn>
              </div>
            ) : (
              <div className="space-y-3 anim-fade-up">
                <div
                  className={cx(
                    'rounded-2xl p-3.5 text-sm font-bold',
                    quizRes.ok ? 'bg-emerald-500/15 text-emerald-300' : 'bg-rose-500/15 text-rose-300'
                  )}
                >
                  Bộ <b>{activeQuizRad.hv.toUpperCase()}</b> ({activeQuizRad.py}) — Nghĩa: <b>{activeQuizRad.vi}</b>
                </div>
                <Btn
                  icon="fa-arrow-right"
                  onClick={() => {
                    setQuizRes(null);
                    setNameInput('');
                    setQuizPos((p) => p + 1);
                  }}
                >
                  Bộ thủ tiếp theo
                </Btn>
              </div>
            )}
          </form>
        </div>
      )}

      {mode === 'write' && activeWriteRad && (
        <div className={cx(CARD, 'p-5 text-center space-y-4 max-w-lg mx-auto')}>
          <div>
            <div className="text-xs uppercase font-bold text-slate-400">
              Tự nhớ & viết nét Bộ thủ mang nghĩa:
            </div>
            <div className="text-xl font-extrabold mt-0.5">
              Bộ {activeWriteRad.hv.toUpperCase()} — “{activeWriteRad.vi}”
            </div>
          </div>

          <div className="flex justify-center">
            <div
              className="relative rounded-2xl bg-white dark:bg-slate-950 border-2 border-rose-500/40 overflow-hidden"
              style={{ width: 216, height: 216 }}
            >
              <div ref={boxRef} className="writer-target" style={{ width: 216, height: 216, touchAction: 'none' }} />
            </div>
          </div>

          {writeDoneScore !== null && (
            <div className="text-sm font-extrabold text-emerald-400">
              ✓ Hoàn thành bộ “{activeWriteRad.ch}” ({writeDoneScore} điểm)!
            </div>
          )}

          <div className="flex justify-center gap-2">
            <Btn variant="outline" icon="fa-lightbulb" onClick={() => writerRef.current?.hintStroke?.()}>
              Gợi ý 1 nét
            </Btn>
            <SpeakButton text={activeWriteRad.ch} label="Nghe" />
            <Btn icon="fa-arrow-right" onClick={() => setWritePos((p) => p + 1)}>
              Bộ tiếp
            </Btn>
          </div>
        </div>
      )}
    </div>
  );
}
