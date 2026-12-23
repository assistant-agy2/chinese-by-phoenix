import React, { useEffect, useState } from 'react';
import { speakChinese, stopCurrentAudio } from '../lib/audioEngine';
import { loadMultipleHskPacks } from '../lib/dataLoader';
import { isWordUnlearnedActive } from '../lib/storageAndSync';
import {
  cleanSentence,
  compareMeaningAnswer,
  comparePinyinAnswer,
  diffDictation,
  fireConfetti,
  hanOnly,
  liveNumToTone,
  Sound,
} from '../lib/pinyinUtils';
import { Btn, CARD, cx, ScoreRing } from './SharedUI';

const MAX_QUESTIONS = 12;

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Comprehensive 12-Question Mixed Review Modal on Home Screen!
 * Pulls directly from the user's MOST RECENT learning history across:
 *   1. Từ vựng (vocabProgress + weakWords)
 *   2. Nghe & Nói (dictationDone + topicDone sentences)
 *   3. Viết câu (writingDone prompts)
 * Stops cleanly at 12 questions (or fewer if user hasn't studied 12 items yet, with option to pad from current HSK).
 */
export default function HomeMixedReviewModal({
  profileData,
  lessons = [],
  topicCatalog = [],
  writingPrompts = [],
  customVocab = [],
  onUpdateWordProgress,
  onClose,
}) {
  const [stage, setStage] = useState('loading'); // 'loading' | 'empty' | 'quiz' | 'summary'
  const [questions, setQuestions] = useState([]);
  const [idx, setIdx] = useState(0);

  // Inputs per question type
  const [pyInput, setPyInput] = useState('');
  const [viInput, setViInput] = useState('');
  const [textInput, setTextInput] = useState('');
  const [checked, setChecked] = useState(null); // null | { ok, feedback, answer, sub }
  const [scoreLog, setScoreLog] = useState([]); // [{ type, ok }]

  useEffect(() => {
    return () => stopCurrentAudio();
  }, []);

  useEffect(() => {
    (async () => {
      const targetHsk = profileData?.targetHsk || 1;
      const vocabProg = profileData?.vocabProgress || {};
      const unlearnedIds = profileData?.unlearnedIds || {};
      const dictDone = profileData?.dictationDone || {};
      const topicDone = profileData?.topicDone || {};
      const writeDone = profileData?.writingDone || {};
      const weakWords = profileData?.weakWords || [];

      // Determine which HSK packs were touched in vocabProgress
      const touchedLevels = new Set([targetHsk]);
      Object.keys(vocabProg).forEach((wid) => {
        const m = wid.match(/^hsk(\d)-/);
        if (m) touchedLevels.add(Number(m[1]));
      });
      const loadedVocab = await loadMultipleHskPacks(Array.from(touchedLevels));
      const allKnownVocab = [...(customVocab || []).filter((w) => !w.deleted), ...loadedVocab];
      const vocabById = new Map(allKnownVocab.map((w) => [w.id, w]));

      const poolVocab = [];
      const poolListen = [];
      const poolWrite = [];

      // 1. Recent studied Vocabulary (sorted by updatedAt DESC, strictly excluding active "Chưa học" & "Đã biết sẵn"!)
      const nowTs = Date.now();
      const recentWordEntries = Object.entries(vocabProg)
        .filter(([wid, p]) => vocabById.has(wid) && !isWordUnlearnedActive(unlearnedIds, wid, nowTs) && !p?.graduated)
        .sort((a, b) => (b[1]?.updatedAt || 0) - (a[1]?.updatedAt || 0))
        .slice(0, 18);

      recentWordEntries.forEach(([wid], i) => {
        const w = vocabById.get(wid);
        if (!w) return;
        const askHanzi = i % 2 === 1;
        poolVocab.push({
          id: `rv-voc-${w.id}`,
          wordId: w.id,
          categoryLabel: 'Từ vựng đã học',
          kind: askHanzi ? 'vi_to_hanzi' : 'hanzi_to_py_vi',
          word: w,
        });
      });

      // Also include Weak Words if not already added and not marked "Chưa học"
      weakWords.slice(0, 5).forEach((ww) => {
        const found = allKnownVocab.find((x) => x.hanzi === ww.hanzi);
        if (found && !isWordUnlearnedActive(unlearnedIds, found.id, nowTs) && !poolVocab.some((p) => p.wordId === found.id)) {
          poolVocab.push({
            id: `rv-ww-${found.id}`,
            wordId: found.id,
            categoryLabel: 'Sổ tay từ khó',
            kind: 'hanzi_to_py_vi',
            word: found,
          });
        }
      });

      // 2. Recent Nghe & Nói lessons / Topic situations
      const recentDictIds = Object.entries(dictDone)
        .sort((a, b) => (b[1]?.completedAt || 0) - (a[1]?.completedAt || 0))
        .map(([lid]) => lid);

      recentDictIds.forEach((lid) => {
        const ls = lessons.find((l) => l.id === lid);
        if (ls?.sentences?.length) {
          const pickedSent = ls.sentences[Math.floor(Math.random() * ls.sentences.length)];
          poolListen.push({
            id: `rv-ls-${ls.id}-${pickedSent.id}`,
            categoryLabel: 'Nghe & Nói đã học',
            kind: 'listen_dictation',
            sent: pickedSent,
            lessonTitle: ls.title,
          });
        }
      });

      Object.keys(topicDone).forEach((sitId) => {
        for (const tp of topicCatalog) {
          const sit = (tp.situations || []).find((s) => s.id === sitId);
          if (sit?.sentences?.length) {
            const pickedSent = sit.sentences[Math.floor(Math.random() * sit.sentences.length)];
            poolListen.push({
              id: `rv-tp-${sit.id}-${pickedSent.id}`,
              categoryLabel: `Giao tiếp: ${tp.title}`,
              kind: 'listen_dictation',
              sent: pickedSent,
              lessonTitle: sit.title,
            });
          }
        }
      });

      // 3. Recent Viết câu prompts
      const recentWriteIds = Object.entries(writeDone)
        .sort((a, b) => (b[1]?.updatedAt || 0) - (a[1]?.updatedAt || 0))
        .map(([pid]) => pid);

      recentWriteIds.forEach((pid) => {
        const wp = writingPrompts.find((p) => p.id === pid);
        if (wp) {
          poolWrite.push({
            id: `rv-wp-${wp.id}`,
            categoryLabel: 'Viết câu đã học',
            kind: 'write_sentence',
            prompt: wp,
          });
        }
      });

      // Combine balanced mix up to 12 questions from actual history!
      const totalHistoryItems = poolVocab.length + poolListen.length + poolWrite.length;
      if (totalHistoryItems === 0) {
        setStage('empty');
        return;
      }

      const mixed = shuffle([
        ...shuffle(poolVocab).slice(0, 6),
        ...shuffle(poolListen).slice(0, 4),
        ...shuffle(poolWrite).slice(0, 4),
      ]);

      // Top up from remaining history pools if < 12 and more history exists
      const usedSet = new Set(mixed.map((q) => q.id));
      const leftovers = shuffle([...poolVocab, ...poolListen, ...poolWrite].filter((q) => !usedSet.has(q.id)));
      const final12 = shuffle([...mixed, ...leftovers].slice(0, MAX_QUESTIONS));

      setQuestions(final12);
      setIdx(0);
      setStage('quiz');
    })();
  }, []);

  const currentQ = questions[idx] || null;

  useEffect(() => {
    setPyInput('');
    setViInput('');
    setTextInput('');
    setChecked(null);
    if (stage === 'quiz' && currentQ?.kind === 'listen_dictation' && currentQ.sent?.hanzi) {
      speakChinese(currentQ.sent.hanzi, { rate: 0.95 });
    }
  }, [idx, stage]);

  const submitAnswer = (e, gaveUp = false) => {
    e?.preventDefault?.();
    if (!currentQ || checked) return;

    let ok = false;
    let feedback = '';
    let answer = '';
    let sub = '';

    if (currentQ.kind === 'hanzi_to_py_vi') {
      const w = currentQ.word;
      const pSt = gaveUp ? 'empty' : comparePinyinAnswer(pyInput, w.pinyin);
      const mSt = gaveUp ? 'empty' : compareMeaningAnswer(viInput, w.meaning);
      ok = !gaveUp && pSt === 'correct' && (mSt === 'correct' || mSt === 'nearly');
      feedback = ok
        ? 'Chính xác cả Pinyin và Nghĩa!'
        : pSt === 'tone'
        ? 'Đúng âm nhưng nhầm thanh điệu!'
        : 'Chưa khớp hoàn toàn.';
      answer = `${w.hanzi} (${w.pinyin})`;
      sub = w.meaning;
      onUpdateWordProgress?.(w.id, ok ? 1 : -1);
      speakChinese(w.hanzi, { rate: 0.95 });
    } else if (currentQ.kind === 'vi_to_hanzi') {
      const w = currentQ.word;
      const gotH = hanOnly(textInput);
      const expH = hanOnly(w.hanzi);
      const pSt = gaveUp ? 'empty' : comparePinyinAnswer(pyInput, w.pinyin);
      ok = !gaveUp && gotH === expH && pSt === 'correct';
      feedback = ok ? 'Nhớ mặt chữ & Pinyin rất chuẩn!' : 'Cần ôn lại mặt chữ / thanh điệu này.';
      answer = `${w.hanzi} (${w.pinyin})`;
      sub = w.meaning;
      onUpdateWordProgress?.(w.id, ok ? 1 : -1);
      speakChinese(w.hanzi, { rate: 0.95 });
    } else if (currentQ.kind === 'listen_dictation') {
      const s = currentQ.sent;
      const diff = gaveUp ? { score: 0 } : diffDictation(s.hanzi, textInput, /[\u4e00-\u9fff]/.test(textInput) ? 'hanzi' : 'pinyin');
      ok = !gaveUp && diff.score >= 80;
      feedback = ok ? `Nghe chuẩn (${diff.score}%)!` : `Độ khớp: ${diff.score}% — Hãy nghe kỹ lại câu mẫu.`;
      answer = s.hanzi;
      sub = `${s.pinyin} · ${s.vi}`;
      speakChinese(s.hanzi, { rate: 0.92 });
    } else if (currentQ.kind === 'write_sentence') {
      const wp = currentQ.prompt;
      const gotClean = cleanSentence(textInput);
      const targets = [wp.target, ...(wp.alts || [])].map(cleanSentence);
      const diff = gaveUp ? { score: 0 } : diffDictation(wp.target, textInput, 'hanzi');
      ok = !gaveUp && (targets.includes(gotClean) || diff.score >= 82);
      feedback = ok ? 'Dựng câu chính xác!' : 'Xem lại cấu trúc câu chuẩn bên dưới nhé.';
      answer = wp.target;
      sub = `${wp.pinyin} · ${wp.vi}`;
      speakChinese(wp.target, { rate: 0.95 });
    }

    Sound.play(ok ? 'correct' : 'wrong');
    setChecked({ ok, feedback, answer, sub });
    setScoreLog((prev) => [...prev, { kind: currentQ.kind, ok }]);
  };

  const handleNext = () => {
    if (idx + 1 >= questions.length) {
      const right = scoreLog.filter((s) => s.ok).length;
      if (right >= Math.ceil(questions.length * 0.7)) fireConfetti(50);
      setStage('summary');
    } else {
      setIdx((i) => i + 1);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={cx(CARD, 'w-full max-w-lg p-4 sm:p-6 space-y-4 anim-pop max-h-[92vh] overflow-y-auto')}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center text-sm">
              <i className="fa-solid fa-bolt" />
            </span>
            <div>
              <h3 className="font-extrabold text-sm sm:text-base">Ôn tập tổng hợp (Tối đa 12 câu)</h3>
              <p className="text-[11px] text-slate-400">Rút ngẫu nhiên từ lịch sử đã học gần nhất</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400"
          >
            <i className="fa-solid fa-xmark" />
          </button>
        </div>

        {stage === 'loading' && (
          <div className="py-10 text-center text-xs text-slate-400">
            <i className="fa-solid fa-circle-notch fa-spin text-2xl text-indigo-500 mb-2 block" />
            Đang tổng hợp lịch sử học gần nhất của bạn...
          </div>
        )}

        {stage === 'empty' && (
          <div className="py-6 text-center space-y-3">
            <div className="text-3xl">🌱</div>
            <div className="font-extrabold text-base">Bạn chưa có lịch sử bài đã học!</div>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              Hãy học thử vài từ vựng, nghe 1 câu hoặc đặt 1 câu trước — lần sau bấm vào đây hệ thống sẽ tự tạo đề 12 câu tổng hợp từ đúng những gì bạn đã học!
            </p>
            <Btn onClick={onClose}>Bắt đầu học bài đầu tiên</Btn>
          </div>
        )}

        {stage === 'quiz' && currentQ && (
          <div className="space-y-3.5">
            {/* Progress Bar */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-emerald-500">
                  Câu {idx + 1}/{questions.length} · {currentQ.categoryLabel}
                </span>
                <span className="text-slate-400">Đủ {questions.length} câu tự dừng</span>
              </div>
              <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-emerald-500 transition-all duration-300"
                  style={{ width: `${((idx + 1) / questions.length) * 100}%` }}
                />
              </div>
            </div>

            {/* Stimulus Box (Zero spoilers!) */}
            <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 p-4 text-center space-y-2">
              {currentQ.kind === 'hanzi_to_py_vi' && (
                <>
                  <div className="text-[11px] uppercase tracking-wider text-slate-400 font-bold">
                    Nhập Pinyin và Nghĩa của từ sau:
                  </div>
                  <div className="font-han text-5xl font-bold py-1">{currentQ.word.hanzi}</div>
                </>
              )}

              {currentQ.kind === 'vi_to_hanzi' && (
                <>
                  <div className="text-[11px] uppercase tracking-wider text-slate-400 font-bold">
                    Nhập Chữ Hán và Pinyin cho nghĩa:
                  </div>
                  <div className="text-2xl font-extrabold py-1">“{currentQ.word.meaning}”</div>
                </>
              )}

              {currentQ.kind === 'listen_dictation' && (
                <>
                  <div className="text-[11px] uppercase tracking-wider text-slate-400 font-bold">
                    Nghe câu đã học và gõ lại (Chữ Hán hoặc Pinyin số):
                  </div>
                  <div className="py-1 flex justify-center gap-2">
                    <Btn
                      icon="fa-volume-high"
                      onClick={() => speakChinese(currentQ.sent.hanzi, { rate: 0.95 })}
                    >
                      Nghe câu
                    </Btn>
                    <Btn
                      variant="outline"
                      icon="fa-turtle"
                      onClick={() => speakChinese(currentQ.sent.hanzi, { rate: 0.72 })}
                    >
                      Đọc chậm
                    </Btn>
                  </div>
                </>
              )}

              {currentQ.kind === 'write_sentence' && (
                <>
                  <div className="text-[11px] uppercase tracking-wider text-slate-400 font-bold">
                    Dựng lại câu tiếng Trung đã học:
                  </div>
                  <div className="text-lg sm:text-xl font-extrabold">“{currentQ.prompt.vi}”</div>
                </>
              )}
            </div>

            {/* Answer Form */}
            <form onSubmit={(e) => submitAnswer(e, false)} className="space-y-3">
              {currentQ.kind === 'hanzi_to_py_vi' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    disabled={!!checked}
                    value={pyInput}
                    onChange={(e) => setPyInput(liveNumToTone(e.target.value))}
                    placeholder="Pinyin (VD: ni3 hao3)"
                    className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm font-semibold"
                  />
                  <input
                    type="text"
                    disabled={!!checked}
                    value={viInput}
                    onChange={(e) => setViInput(e.target.value)}
                    placeholder="Nghĩa tiếng Việt..."
                    className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm"
                  />
                </div>
              )}

              {currentQ.kind === 'vi_to_hanzi' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    disabled={!!checked}
                    value={textInput}
                    onChange={(e) => setTextInput(e.target.value)}
                    placeholder="Gõ Chữ Hán..."
                    lang="zh-CN"
                    className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-base font-han"
                  />
                  <input
                    type="text"
                    disabled={!!checked}
                    value={pyInput}
                    onChange={(e) => setPyInput(liveNumToTone(e.target.value))}
                    placeholder="Pinyin (VD: ni3 hao3)"
                    className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm font-semibold"
                  />
                </div>
              )}

              {(currentQ.kind === 'listen_dictation' || currentQ.kind === 'write_sentence') && (
                <input
                  type="text"
                  disabled={!!checked}
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  placeholder="Gõ đáp án tiếng Trung của bạn..."
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-base font-han"
                />
              )}

              {!checked ? (
                <div className="flex gap-2">
                  <Btn type="submit" icon="fa-check" className="flex-1">
                    Kiểm tra
                  </Btn>
                  <Btn variant="rose" icon="fa-eye" onClick={(e) => submitAnswer(e, true)}>
                    Không nhớ
                  </Btn>
                </div>
              ) : (
                <div className="space-y-3 anim-fade-up">
                  <div
                    className={cx(
                      'rounded-2xl border p-3.5 text-xs sm:text-sm space-y-1',
                      checked.ok
                        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                        : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
                    )}
                  >
                    <div className="font-extrabold">
                      {checked.ok ? '✓ ' : '✗ '}
                      {checked.feedback}
                    </div>
                    <div className="font-han text-lg font-bold text-white pt-0.5">{checked.answer}</div>
                    <div className="text-xs text-slate-300">{checked.sub}</div>
                  </div>

                  <Btn
                    variant={checked.ok ? 'success' : 'primary'}
                    icon="fa-arrow-right"
                    className="w-full"
                    onClick={handleNext}
                  >
                    {idx + 1 >= questions.length ? 'Xem tổng kết lượt ôn' : 'Câu tiếp theo'}
                  </Btn>
                </div>
              )}
            </form>
          </div>
        )}

        {stage === 'summary' && (
          <div className="py-3 text-center space-y-4">
            <ScoreRing
              score={Math.round((scoreLog.filter((s) => s.ok).length / Math.max(1, scoreLog.length)) * 100)}
              size={92}
            />
            <div>
              <div className="text-lg font-extrabold">
                Hoàn thành {scoreLog.length} câu ôn tập tổng hợp!
              </div>
              <p className="text-xs text-slate-400 mt-1">
                Đúng <b>{scoreLog.filter((s) => s.ok).length}</b> / {scoreLog.length} câu từ lịch sử học gần nhất của bạn.
              </p>
            </div>
            <Btn className="w-full" icon="fa-check" onClick={onClose}>
              Hoàn tất & Quay về Trang chủ
            </Btn>
          </div>
        )}
      </div>
    </div>
  );
}
