import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  createVoiceRecorder,
  playCompareSequence,
  speakChinese,
  speakSyllableBySyllable,
  stopCurrentAudio,
  stopSlowSpell,
} from '../lib/audioEngine';
import { detectAiProvider, explainSentenceAI, transcribeChineseAudio } from '../lib/geminiClient';
import {
  diffDictation,
  fireConfetti,
  getSyllablesArray,
  numberedToToneMarks,
  Sound,
} from '../lib/pinyinUtils';
import { isWordUnlearnedActive } from '../lib/storageAndSync';
import {
  Btn,
  CARD,
  cx,
  InteractiveHanziSentence,
  ScoreRing,
  Segmented,
} from './SharedUI';

/**
 * Nghe & Nói Tab — Redesigned cleanly for Mobile:
 *  - Mode Switcher: [Nghe chép] | [Luyện nói (Shadowing)] | [Giao tiếp chủ đề]
 *  - Clean Filter Row: [Mọi cấp HSK (1–9) ▾] + [Tất cả chủ đề ▾]
 *  - Clear "Chọn bài" Dropdown Modal/Select so ZERO lesson titles get clipped horizontally!
 */
export default function ListenSpeakTab({
  lessons = [],
  topicCatalog = [],
  pinyinDrills = { groups: [] },
  vocab = [],
  unlearnedMap = {},
  initialSubMode = '',
  jumpSpeakWordSignal = null,
  targetHsk = 1,
  profileData,
  geminiKey,
  geminiModel,
  onSaveDictationScore,
  onSaveTopicDone,
  onInspectChar,
}) {
  const [subMode, setSubMode] = useState(initialSubMode || 'dictation'); // 'dictation' | 'shadowing' | 'words' | 'topics' | 'pinyin'
  const [hskFilter, setHskFilter] = useState(0); // 0 = Mọi cấp HSK (1-9)
  const [catFilter, setCatFilter] = useState('all'); // 'all' = Tất cả chủ đề
  const [selectedLessonId, setSelectedLessonId] = useState('');
  const [lessonModalOpen, setLessonModalOpen] = useState(false);
  const [sentIdx, setSentIdx] = useState(0);

  // Single-Word Speaking Practice ("Luyện nói từ lẻ" from learned Vocab!)
  const [wordLessonFilter, setWordLessonFilter] = useState(0);
  const [wordSpeakIdx, setWordSpeakIdx] = useState(0);

  // Audio Button Active Visual Feedback ('normal' | 'slow' | 'spell' | '')
  const [activeAudioBtn, setActiveAudioBtn] = useState('');

  // Pinyin & Difficult Sounds drill state (Yangdexin method)
  const [pinyinGroupIdx, setPinyinGroupIdx] = useState(0);
  const [pinyinRecTarget, setPinyinRecTarget] = useState('');
  const [pinyinComparing, setPinyinComparing] = useState('');

  // Yangdexin 3-step blind speaking reflection (hide Hanzi, speak from Vietnamese meaning first)
  const [blindSpeak, setBlindSpeak] = useState(false);
  const [blindReveal, setBlindReveal] = useState(false);

  // Topic-based speaking state (5 core real-life topics!)
  const [activeTopicId, setActiveTopicId] = useState('');
  const [activeSitId, setActiveSitId] = useState('');

  // Dictation state
  const [inputMode, setInputMode] = useState('hanzi');
  const [userInput, setUserInput] = useState('');
  const [checkRes, setCheckRes] = useState(null);
  const [showAllPinyin, setShowAllPinyin] = useState(false);
  const [playingAll, setPlayingAll] = useState(false);
  const [playRate, setPlayRate] = useState(1.0);

  // AI Explanation state
  const [aiExp, setAiExp] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiErr, setAiErr] = useState('');

  // Voice recorder state (iOS-safe, non-freezing!)
  const [recording, setRecording] = useState(false);
  const [stoppingRec, setStoppingRec] = useState(false);
  const [scoringSpeech, setScoringSpeech] = useState(false);
  const [recordedUrl, setRecordedUrl] = useState('');
  const [comparing, setComparing] = useState(false);
  const [speechCheck, setSpeechCheck] = useState(null);
  const [recErr, setRecErr] = useState('');
  const recorderRef = useRef(null);
  const srRef = useRef(null);
  const srTranscriptRef = useRef('');
  const stopAllFlagRef = useRef(false);

  const availableWordLessons = useMemo(() => {
    const s = new Set();
    vocab.forEach((w) => {
      if (w.lesson > 0) s.add(w.lesson);
    });
    return Array.from(s).sort((a, b) => a - b);
  }, [vocab]);

  const speakableWords = useMemo(() => {
    const now = Date.now();
    return vocab.filter((w) => {
      if (isWordUnlearnedActive(unlearnedMap, w.id, now)) return false;
      if (wordLessonFilter > 0 && Number(w.lesson) !== Number(wordLessonFilter)) return false;
      return true;
    });
  }, [vocab, unlearnedMap, wordLessonFilter]);

  const safeWordIdx = wordSpeakIdx < speakableWords.length ? wordSpeakIdx : 0;
  const currentSpeakWord = speakableWords[safeWordIdx] || null;

  useEffect(() => {
    if (initialSubMode) {
      setSubMode(initialSubMode);
    }
  }, [initialSubMode]);

  useEffect(() => {
    if (jumpSpeakWordSignal?.wordId) {
      setSubMode('words');
      setWordLessonFilter(0);
      const now = Date.now();
      const openList = vocab.filter((w) => !isWordUnlearnedActive(unlearnedMap, w.id, now));
      const foundIdx = openList.findIndex((w) => w.id === jumpSpeakWordSignal.wordId);
      if (foundIdx >= 0) setWordSpeakIdx(foundIdx);
    }
  }, [jumpSpeakWordSignal]);

  const categories = ['all', ...Array.from(new Set(lessons.map((l) => l.category)))];
  const filteredLessons = lessons.filter(
    (l) => (hskFilter === 0 || l.hsk === hskFilter) && (catFilter === 'all' || l.category === catFilter)
  );

  // Active lesson for Dictation / Shadowing, OR active situation for 5-Topic Speaking!
  const activeTopic = topicCatalog.find((t) => t.id === activeTopicId) || null;
  const activeSituation =
    activeTopic?.situations?.find((s) => s.id === activeSitId) || activeTopic?.situations?.[0] || null;

  const activeLesson =
    subMode === 'topics'
      ? activeSituation
      : filteredLessons.find((l) => l.id === selectedLessonId) || filteredLessons[0] || lessons[0] || null;

  const sentences = activeLesson?.sentences || [];
  const safeIdx = sentIdx < sentences.length ? sentIdx : 0;
  const currentSent = sentences[safeIdx] || null;

  useEffect(() => {
    setSentIdx(0);
    resetSentenceState();
  }, [activeLesson?.id, subMode]);

  useEffect(() => {
    resetSentenceState();
  }, [safeIdx, safeWordIdx]);

  useEffect(() => {
    return () => {
      stopAllFlagRef.current = true;
      stopSlowSpell();
      stopCurrentAudio();
      try {
        recorderRef.current?.abort?.();
        srRef.current?.stop?.();
      } catch {}
    };
  }, []);

  function resetSentenceState() {
    setUserInput('');
    setCheckRes(null);
    setAiExp(null);
    setAiErr('');
    setSpeechCheck(null);
    setScoringSpeech(false);
    setRecErr('');
    setBlindReveal(false);
    setActiveAudioBtn('');
    stopSlowSpell();
    if (recordedUrl) {
      URL.revokeObjectURL(recordedUrl);
      setRecordedUrl('');
    }
  }

  const voiceForSpeaker = (spk) =>
    spk === 'M' ? 'zh-CN-YunxiNeural' : 'zh-CN-XiaoxiaoNeural';

  const triggerAudioWithFeedback = async (btnKey, fn) => {
    if (activeAudioBtn === btnKey) {
      stopSlowSpell();
      stopCurrentAudio();
      setActiveAudioBtn('');
      return;
    }
    stopSlowSpell();
    stopCurrentAudio();
    setActiveAudioBtn(btnKey);
    try {
      await fn();
    } finally {
      setActiveAudioBtn((cur) => (cur === btnKey ? '' : cur));
    }
  };

  const replayCurrentSentence = () => {
    if (!currentSent) return;
    triggerAudioWithFeedback('normal', () =>
      speakChinese(currentSent.hanzi, {
        rate: playRate,
        voice: voiceForSpeaker(currentSent.speaker),
      })
    );
  };

  const handlePlayWholeLesson = async () => {
    if (!sentences.length) return;
    if (playingAll) {
      stopAllFlagRef.current = true;
      stopCurrentAudio();
      setPlayingAll(false);
      return;
    }
    stopAllFlagRef.current = false;
    setPlayingAll(true);
    for (let i = 0; i < sentences.length; i++) {
      if (stopAllFlagRef.current) break;
      setSentIdx(i);
      await speakChinese(sentences[i].hanzi, {
        rate: playRate,
        voice: voiceForSpeaker(sentences[i].speaker),
      });
      await new Promise((r) => setTimeout(r, 320));
    }
    setPlayingAll(false);
  };

  const handleCheckDictation = (e) => {
    e?.preventDefault?.();
    if (!currentSent) return;
    const res = diffDictation(currentSent.hanzi, userInput, inputMode);
    setCheckRes(res);
    if (res.score >= 95) {
      Sound.play('perfect');
      fireConfetti(35);
    } else if (res.score >= 65) {
      Sound.play('correct');
    } else {
      Sound.play('wrong');
    }
    onSaveDictationScore?.(activeLesson.id, safeIdx, res.score, sentences.length);
  };

  const handleExplainAI = async () => {
    if (!currentSent) return;
    setAiLoading(true);
    setAiErr('');
    try {
      const data = await explainSentenceAI({
        hanzi: currentSent.hanzi,
        vi: currentSent.vi,
        apiKey: geminiKey,
        model: geminiModel,
      });
      setAiExp(data);
    } catch (err) {
      setAiErr(err.message || 'Không gọi được AI.');
    } finally {
      setAiLoading(false);
    }
  };

  const toggleRecordForTarget = async (targetHanzi, speaker = 'F') => {
    setRecErr('');
    if (stoppingRec) return;

    if (recording) {
      setStoppingRec(true);
      setRecording(false);
      try {
        if (srRef.current) {
          try {
            srRef.current.stop();
          } catch {}
          srRef.current = null;
        }
        let blob = null;
        let url = '';
        if (recorderRef.current) {
          const recObj = recorderRef.current;
          recorderRef.current = null;
          const out = await recObj.stop();
          blob = out?.blob || null;
          url = out?.url || '';
        }
        if (url) {
          setRecordedUrl(url);
          if (subMode === 'topics' && activeSituation) {
            onSaveTopicDone?.(activeSituation.id);
          }

          // 1. Score pronunciation immediately (Groq Whisper Free works on iPhone + Android + PC; fallback to browser SR!)
          let scored = false;
          if (blob && detectAiProvider(geminiKey) === 'groq') {
            setScoringSpeech(true);
            try {
              const tr = await transcribeChineseAudio(blob, geminiKey, targetHanzi);
              if (tr?.transcript) {
                const diff = diffDictation(targetHanzi, tr.transcript, 'hanzi');
                setSpeechCheck({
                  transcript: tr.transcript,
                  score: diff.score,
                  tokens: diff.tokens,
                  provider: tr.provider,
                });
                Sound.play(diff.score >= 85 ? 'perfect' : diff.score >= 60 ? 'correct' : 'wrong');
                if (diff.score >= 90) fireConfetti(30);
                scored = true;
              }
            } catch {
              // Fall through to browser SR result if available
            } finally {
              setScoringSpeech(false);
            }
          }

          if (!scored && srTranscriptRef.current) {
            const diff = diffDictation(targetHanzi, srTranscriptRef.current, 'hanzi');
            setSpeechCheck({
              transcript: srTranscriptRef.current,
              score: diff.score,
              tokens: diff.tokens,
              provider: 'Trình duyệt',
            });
            Sound.play(diff.score >= 85 ? 'perfect' : diff.score >= 60 ? 'correct' : 'wrong');
          }

          // 2. Auto-play compare loop [Mẫu chuẩn] -> [Giọng bạn]
          setComparing(true);
          try {
            await playCompareSequence(targetHanzi, url, {
              rate: subMode === 'words' ? 0.95 : playRate,
              voice: voiceForSpeaker(speaker),
            });
          } finally {
            setComparing(false);
          }
        }
      } finally {
        setStoppingRec(false);
      }
      return;
    }

    // Start recording safely (NO concurrent webkitSpeechRecognition on iOS Safari -> ZERO freeze!)
    srTranscriptRef.current = '';
    setSpeechCheck(null);
    stopCurrentAudio();
    try {
      const rec = await createVoiceRecorder();
      recorderRef.current = rec;
      rec.start();
      setRecording(true);

      const isIOS =
        /iPad|iPhone|iPod/.test(navigator.userAgent) ||
        (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      // Only attach browser SR on Desktop/Android when Groq Whisper key is absent (never dual-open mic on iOS!)
      if (SR && !isIOS && detectAiProvider(geminiKey) !== 'groq' && targetHanzi) {
        try {
          const sr = new SR();
          sr.lang = 'zh-CN';
          sr.interimResults = false;
          sr.onresult = (ev) => {
            const said = ev.results?.[0]?.[0]?.transcript || '';
            if (said) {
              srTranscriptRef.current = said;
              const diff = diffDictation(targetHanzi, said, 'hanzi');
              setSpeechCheck({ transcript: said, score: diff.score, tokens: diff.tokens, provider: 'Trình duyệt' });
            }
          };
          sr.onerror = () => {};
          sr.start();
          srRef.current = sr;
        } catch {}
      }
    } catch {
      const httpsUrl = `https://${window.location.hostname}:5174/`;
      setRecErr(
        window.isSecureContext
          ? 'Không truy cập được Micro. Hãy cấp quyền Micro cho trình duyệt nhé.'
          : `Để bật Micro thu âm trên điện thoại, hãy mở cổng bảo mật ${httpsUrl} (lần đầu bấm Chi tiết -> Tiếp tục truy cập).`
      );
    }
  };

  const toggleRecordShadowing = () => {
    if (!currentSent) return;
    toggleRecordForTarget(currentSent.hanzi, currentSent.speaker);
  };

  const toggleRecordPinyinItem = async (hanzi) => {
    setRecErr('');
    if (pinyinRecTarget === hanzi) {
      setPinyinRecTarget('');
      if (recorderRef.current) {
        const { url } = await recorderRef.current.stop();
        recorderRef.current = null;
        if (url) {
          setPinyinComparing(hanzi);
          try {
            await playCompareSequence(hanzi, url, { rate: 0.9, voice: 'zh-CN-XiaoxiaoNeural' });
          } finally {
            URL.revokeObjectURL(url);
            setPinyinComparing('');
          }
        }
      }
      return;
    }
    try {
      if (recorderRef.current) {
        await recorderRef.current.stop();
        recorderRef.current = null;
      }
      const rec = await createVoiceRecorder();
      recorderRef.current = rec;
      rec.start();
      setPinyinRecTarget(hanzi);
    } catch {
      const httpsUrl = `https://${window.location.hostname}:5174/`;
      setRecErr(
        window.isSecureContext
          ? 'Không truy cập được Micro. Hãy cấp quyền Micro cho trình duyệt nhé.'
          : `Để bật Micro thu âm trên điện thoại, hãy mở cổng bảo mật ${httpsUrl}.`
      );
    }
  };

  const pinyinGroups = pinyinDrills?.groups || [];
  const activePinyinGroup = pinyinGroups[pinyinGroupIdx] || pinyinGroups[0] || null;

  return (
    <div className="space-y-3.5 anim-fade-up">
      {/* Top Mode Bar + Clean Lesson Selector (NO horizontal cutoff!) */}
      <div className={cx(CARD, 'p-3 sm:p-4 space-y-2.5')}>
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <Segmented
            value={subMode}
            onChange={(m) => {
              setSubMode(m);
              if (m === 'topics') setActiveSitId('');
            }}
            options={[
              { value: 'dictation', label: 'Nghe chép', icon: 'fa-keyboard' },
              { value: 'words', label: 'Nói từ lẻ', icon: 'fa-comment-dots' },
              { value: 'shadowing', label: 'Luyện nói câu', icon: 'fa-microphone-lines' },
              { value: 'topics', label: 'Giao tiếp', icon: 'fa-comments' },
              { value: 'pinyin', label: 'Pinyin & Âm khó', icon: 'fa-ear-listen' },
            ]}
          />
        </div>

        {/* Standard Filter + Clean "Chọn bài" Button for Dictation & Luyện nói câu */}
        {(subMode === 'dictation' || subMode === 'shadowing') && (
          <div className="grid grid-cols-2 sm:grid-cols-12 gap-2 pt-1">
            <select
              value={hskFilter}
              onChange={(e) => setHskFilter(Number(e.target.value))}
              className="sm:col-span-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-semibold"
            >
              <option value={0}>Mọi cấp HSK (1–9)</option>
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((l) => (
                <option key={l} value={l}>
                  HSK {l}
                </option>
              ))}
            </select>

            <select
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              className="sm:col-span-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-semibold"
            >
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c === 'all' ? 'Tất cả chủ đề' : c}
                </option>
              ))}
            </select>

            {/* Clean "Chọn bài" button -> opens readable full-width list modal! */}
            <button
              type="button"
              onClick={() => setLessonModalOpen(true)}
              className="col-span-2 sm:col-span-5 rounded-xl border border-indigo-300 dark:border-indigo-500/40 bg-indigo-50/70 dark:bg-indigo-500/10 hover:border-indigo-500 px-3 py-2 text-left flex items-center justify-between gap-2 transition"
            >
              <div className="min-w-0 flex items-center gap-1.5">
                <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-indigo-600 text-white shrink-0">
                  Chọn bài
                </span>
                <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                  {activeLesson ? activeLesson.title : 'Chưa có bài'}
                </span>
              </div>
              <i className="fa-solid fa-chevron-down text-xs text-indigo-500 shrink-0" />
            </button>
          </div>
        )}
      </div>

      {/* ================= 5-TOPIC CONVERSATIONAL SPEAKING CATALOG ================= */}
      {subMode === 'topics' && !activeSitId && (
        <div className="space-y-3">
          {!activeTopic ? (
            /* Step 1: Pick 1 of the 5 Core Conversational Topics */
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {topicCatalog.map((tp) => {
                const doneCount = (tp.situations || []).filter((s) => profileData?.topicDone?.[s.id]).length;
                return (
                  <div
                    key={tp.id}
                    onClick={() => setActiveTopicId(tp.id)}
                    className={cx(
                      CARD,
                      'p-4 cursor-pointer group hover:border-indigo-400 dark:hover:border-indigo-500/60 transition flex items-center gap-3.5'
                    )}
                  >
                    <div
                      className={cx(
                        'w-12 h-12 rounded-2xl bg-gradient-to-br text-white flex items-center justify-center text-xl shrink-0 shadow-sm',
                        tp.color
                      )}
                    >
                      <i className={cx('fa-solid', tp.icon)} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 text-[11px] font-bold text-indigo-500">
                        <span>{tp.hskRange}</span>
                        <span>·</span>
                        <span>
                          {doneCount}/{tp.situations?.length || 0} tình huống
                        </span>
                      </div>
                      <h3 className="font-extrabold text-sm sm:text-base mt-0.5 group-hover:text-indigo-500 transition">
                        {tp.title}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5">
                        {tp.summary}
                      </p>
                    </div>
                    <i className="fa-solid fa-chevron-right text-slate-400 text-xs shrink-0" />
                  </div>
                );
              })}
            </div>
          ) : (
            /* Step 2: Pick a Situation inside the selected Topic */
            <div className={cx(CARD, 'p-4 space-y-3')}>
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setActiveTopicId('')}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-500 hover:underline"
                >
                  <i className="fa-solid fa-arrow-left" />
                  <span>5 Chủ đề giao tiếp</span>
                </button>
                <span className="text-xs font-bold text-slate-400">{activeTopic.hskRange}</span>
              </div>

              <div>
                <h3 className="font-extrabold text-base sm:text-lg">{activeTopic.title}</h3>
                <p className="text-xs text-slate-500 mt-0.5">{activeTopic.summary}</p>
              </div>

              <div className="space-y-2">
                {(activeTopic.situations || []).map((sit, idx) => {
                  const isDone = Boolean(profileData?.topicDone?.[sit.id]);
                  return (
                    <button
                      key={sit.id}
                      type="button"
                      onClick={() => {
                        setActiveSitId(sit.id);
                        setSentIdx(0);
                      }}
                      className="w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 hover:border-indigo-500 p-3.5 text-left flex items-center justify-between gap-3 transition"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-8 h-8 rounded-xl bg-indigo-600/15 text-indigo-500 font-extrabold text-xs flex items-center justify-center shrink-0">
                          0{idx + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="font-bold text-sm truncate">{sit.title}</div>
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            HSK {sit.hsk} · {sit.sentences?.length || 0} câu hội thoại
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {isDone && <i className="fa-solid fa-circle-check text-emerald-500 text-sm" />}
                        <i className="fa-solid fa-chevron-right text-xs text-slate-400" />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================= SINGLE-WORD SPEAKING PRACTICE (FROM LEARNED VOCAB!) ================= */}
      {subMode === 'words' && (
        <div className={cx(CARD, 'p-4 sm:p-5 space-y-4')}>
          <div className="flex items-center justify-between flex-wrap gap-2 pb-2.5 border-b border-slate-200 dark:border-slate-800">
            <div>
              <div className="text-xs font-bold text-indigo-500">
                HSK {targetHsk} · Luyện phát âm từng từ lẻ ({speakableWords.length} từ đang mở)
              </div>
              <div className="text-[11px] text-slate-400">
                Lấy từ Kho từ đã mở (tự bỏ qua từ đang đánh dấu “Chưa học”)
              </div>
            </div>
            <select
              value={wordLessonFilter}
              onChange={(e) => {
                setWordLessonFilter(Number(e.target.value));
                setWordSpeakIdx(0);
              }}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs font-bold text-indigo-400"
            >
              <option value={0}>Mọi bài đã mở ({speakableWords.length})</option>
              {availableWordLessons.map((n) => (
                <option key={n} value={n}>
                  Từ Bài {n}
                </option>
              ))}
            </select>
          </div>

          {!currentSpeakWord ? (
            <div className="py-8 text-center text-xs text-slate-400">
              Không có từ nào đang mở ở bộ lọc này. Hãy sang Kho từ bỏ tích “Chưa học” nhé!
            </div>
          ) : (
            <div className="space-y-4">
              {/* Word Display Card */}
              <div className="rounded-3xl bg-gradient-to-br from-indigo-50/80 to-slate-50 dark:from-indigo-500/10 dark:to-slate-900 border border-slate-200/70 dark:border-slate-800 p-5 text-center space-y-2.5">
                <div className="text-[11px] font-bold text-slate-400">
                  Từ {safeWordIdx + 1} / {speakableWords.length}
                  {currentSpeakWord.lesson > 0 ? ` · Bài ${currentSpeakWord.lesson}` : ''}
                </div>
                <div
                  onClick={() => onInspectChar?.(currentSpeakWord.hanzi)}
                  title="Chạm để soi bộ thủ"
                  className="font-han text-5xl sm:text-6xl font-bold text-slate-900 dark:text-white cursor-pointer hover:text-indigo-500 transition"
                >
                  {currentSpeakWord.hanzi}
                </div>
                <div className="text-lg sm:text-xl font-extrabold text-indigo-500 dark:text-indigo-300">
                  {currentSpeakWord.pinyin}
                  {currentSpeakWord.hanViet && (
                    <span className="text-xs uppercase text-emerald-500 ml-2">[{currentSpeakWord.hanViet}]</span>
                  )}
                </div>
                <div className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                  {currentSpeakWord.meaning}
                </div>

                {/* Audio Buttons with Clear Active Feedback */}
                <div className="pt-2 flex flex-wrap justify-center gap-2">
                  <Btn
                    variant={activeAudioBtn === 'w-normal' ? 'success' : 'primary'}
                    icon={activeAudioBtn === 'w-normal' ? 'fa-wave-square' : 'fa-volume-high'}
                    className={cx('text-xs py-1.5 px-3', activeAudioBtn === 'w-normal' && 'animate-pulse')}
                    onClick={() =>
                      triggerAudioWithFeedback('w-normal', () =>
                        speakChinese(currentSpeakWord.hanzi, { rate: 1.0 })
                      )
                    }
                  >
                    {activeAudioBtn === 'w-normal' ? 'Đang đọc...' : 'Nghe mẫu'}
                  </Btn>
                  <Btn
                    variant={activeAudioBtn === 'w-slow' ? 'amber' : 'outline'}
                    icon={activeAudioBtn === 'w-slow' ? 'fa-wave-square' : 'fa-gauge-simple'}
                    className={cx('text-xs py-1.5 px-3', activeAudioBtn === 'w-slow' && 'animate-pulse')}
                    onClick={() =>
                      triggerAudioWithFeedback('w-slow', () =>
                        speakChinese(currentSpeakWord.hanzi, { rate: 0.72 })
                      )
                    }
                  >
                    {activeAudioBtn === 'w-slow' ? 'Đang đọc chậm...' : 'Đọc chậm'}
                  </Btn>
                </div>
              </div>

              {/* Record & Score Area */}
              <div className="flex flex-col items-center text-center space-y-2.5">
                <div className="relative">
                  {recording && <span className="pulse-ring bg-rose-500" />}
                  <button
                    type="button"
                    disabled={stoppingRec}
                    onClick={() => toggleRecordForTarget(currentSpeakWord.hanzi, 'F')}
                    className={cx(
                      'relative z-10 w-20 h-20 rounded-full text-white flex flex-col items-center justify-center shadow-xl transition active:scale-95',
                      recording ? 'bg-rose-600' : 'bg-indigo-600 hover:bg-indigo-700'
                    )}
                  >
                    <i className={cx('fa-solid text-2xl', recording ? 'fa-stop' : 'fa-microphone')} />
                    <span className="text-[11px] font-bold mt-1">
                      {stoppingRec ? 'Đang lưu...' : recording ? 'Dừng' : 'Thu âm'}
                    </span>
                  </button>
                </div>

                {scoringSpeech && (
                  <div className="text-xs font-bold text-indigo-400">
                    <i className="fa-solid fa-circle-notch fa-spin mr-1.5" />
                    Đang chấm điểm phát âm...
                  </div>
                )}

                {recErr && <div className="text-xs font-semibold text-rose-500 px-2">{recErr}</div>}

                {speechCheck && (
                  <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/50 p-3.5 flex items-center gap-3.5 text-left anim-fade-up">
                    <ScoreRing score={speechCheck.score} size={64} />
                    <div className="flex-1 min-w-0 space-y-1 text-xs">
                      <div className="font-extrabold text-slate-800 dark:text-slate-100">
                        {speechCheck.score >= 85
                          ? '🎉 Phát âm rất chuẩn!'
                          : speechCheck.score >= 60
                          ? '👍 Khá tốt, chú ý lại thanh điệu nhé!'
                          : '🔄 Hãy nghe chậm và đọc lại thử nhé!'}
                      </div>
                      <div className="text-slate-500 dark:text-slate-300">
                        Bạn đọc: <b className="font-han text-sm text-indigo-400">{speechCheck.transcript}</b>
                      </div>
                      {speechCheck.provider && (
                        <div className="text-[10px] text-slate-400">Chấm qua {speechCheck.provider}</div>
                      )}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <Btn
                    variant="outline"
                    icon="fa-arrow-left"
                    className="text-xs py-1.5 px-3"
                    onClick={() => setWordSpeakIdx((safeWordIdx - 1 + speakableWords.length) % speakableWords.length)}
                  >
                    Từ trước
                  </Btn>
                  {recordedUrl && (
                    <Btn
                      variant="success"
                      icon="fa-ear-listen"
                      className="text-xs py-1.5 px-3"
                      disabled={comparing}
                      onClick={async () => {
                        setComparing(true);
                        try {
                          await playCompareSequence(currentSpeakWord.hanzi, recordedUrl, { rate: 0.95 });
                        } finally {
                          setComparing(false);
                        }
                      }}
                    >
                      {comparing ? 'Đang phát...' : 'Nghe lại (Mẫu → Bạn)'}
                    </Btn>
                  )}
                  <Btn
                    icon="fa-arrow-right"
                    className="text-xs py-1.5 px-3"
                    onClick={() => setWordSpeakIdx((safeWordIdx + 1) % speakableWords.length)}
                  >
                    Từ tiếp
                  </Btn>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================= PINYIN & DIFFICULT SOUNDS DRILL (YANGDEXIN) ================= */}
      {subMode === 'pinyin' && activePinyinGroup && (
        <div className={cx(CARD, 'p-4 sm:p-5 space-y-4')}>
          {/* Group Selector Pills */}
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {pinyinGroups.map((grp, idx) => (
              <button
                key={grp.id}
                type="button"
                onClick={() => setPinyinGroupIdx(idx)}
                className={cx(
                  'shrink-0 rounded-xl px-3 py-1.5 text-xs font-bold border transition',
                  idx === pinyinGroupIdx
                    ? 'bg-indigo-600 border-indigo-600 text-white shadow'
                    : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                )}
              >
                {grp.id === 'zcs'
                  ? 'z · c · s'
                  : grp.id === 'zhchshr'
                  ? 'zh · ch · sh · r'
                  : grp.id === 'jqx'
                  ? 'j · q · x (+ ü)'
                  : 'Thanh 4 & Biến điệu'}
              </button>
            ))}
          </div>

          {/* Group Tip + Video Link */}
          <div className="rounded-2xl bg-indigo-50/70 dark:bg-indigo-500/10 border border-indigo-200 dark:border-indigo-500/30 p-3.5 space-y-2">
            <div className="flex items-start justify-between gap-2 flex-wrap">
              <h3 className="font-extrabold text-sm sm:text-base text-indigo-800 dark:text-indigo-200">
                {activePinyinGroup.title}
              </h3>
              {activePinyinGroup.videoUrl && (
                <a
                  href={activePinyinGroup.videoUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold px-2.5 py-1 transition shrink-0"
                >
                  <i className="fa-brands fa-youtube" />
                  <span>Video hướng dẫn khẩu hình ↗</span>
                </a>
              )}
            </div>
            <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">{activePinyinGroup.tip}</p>
          </div>

          {recErr && <div className="text-xs font-semibold text-rose-500">{recErr}</div>}

          {/* Sound Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {(activePinyinGroup.items || []).map((item, idx) => {
              const isRec = pinyinRecTarget === item.hanzi;
              const isCmp = pinyinComparing === item.hanzi;
              return (
                <div
                  key={`${item.hanzi}-${idx}`}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => onInspectChar?.(item.hanzi)}
                      title="Chạm để soi bộ thủ"
                      className="w-12 h-12 rounded-2xl bg-indigo-600/15 text-indigo-600 dark:text-indigo-300 font-han text-2xl font-bold flex items-center justify-center shrink-0 hover:bg-indigo-600 hover:text-white transition"
                    >
                      {item.hanzi}
                    </button>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-base font-extrabold text-indigo-600 dark:text-indigo-300">
                          {item.py}
                        </span>
                        <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 truncate">
                          {item.vi}
                        </span>
                      </div>
                      <div className="text-[11px] text-amber-700 dark:text-amber-300 mt-0.5">{item.note}</div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      title="Nghe tốc độ chuẩn (1.0x)"
                      onClick={() => speakChinese(item.hanzi, { rate: 1.0 })}
                      className="w-8 h-8 rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 flex items-center justify-center text-xs transition"
                    >
                      <i className="fa-solid fa-volume-high" />
                    </button>
                    <button
                      type="button"
                      title="Nghe chậm (0.72x)"
                      onClick={() => speakChinese(item.hanzi, { rate: 0.72 })}
                      className="w-8 h-8 rounded-xl border border-slate-300 dark:border-slate-700 hover:border-indigo-400 flex items-center justify-center text-xs transition"
                    >
                      <i className="fa-solid fa-turtle" />
                    </button>
                    <button
                      type="button"
                      title="Thu âm so sánh Mẫu → Bạn"
                      disabled={isCmp}
                      onClick={() => toggleRecordPinyinItem(item.hanzi)}
                      className={cx(
                        'w-8 h-8 rounded-xl flex items-center justify-center text-xs transition',
                        isRec
                          ? 'bg-rose-600 text-white animate-pulse'
                          : isCmp
                          ? 'bg-emerald-600 text-white'
                          : 'border border-slate-300 dark:border-slate-700 hover:border-rose-400 text-slate-600 dark:text-slate-300'
                      )}
                    >
                      <i className={cx('fa-solid', isRec ? 'fa-stop' : isCmp ? 'fa-ear-listen' : 'fa-microphone')} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ================= MAIN PRACTICE PLAYER ================= */}
      {(subMode === 'dictation' || subMode === 'shadowing' || (subMode === 'topics' && activeSitId)) &&
        currentSent &&
        activeLesson && (
        <div className={cx(CARD, 'p-4 sm:p-5 space-y-4')}>
          {/* Back button when inside a Topic Situation */}
          {subMode === 'topics' && activeTopic && (
            <div className="flex items-center justify-between text-xs pb-2 border-b border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setActiveSitId('')}
                className="inline-flex items-center gap-1.5 font-bold text-indigo-500 hover:underline"
              >
                <i className="fa-solid fa-arrow-left" />
                <span>{activeTopic.title}</span>
              </button>
              <span className="text-slate-400">Luyện nói tình huống</span>
            </div>
          )}

          {/* Compact Lesson Header + Whole-Lesson Audio */}
          <div className="flex items-start sm:items-center justify-between gap-2.5 flex-wrap pb-3 border-b border-slate-200 dark:border-slate-800">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-500">
                <span>HSK {activeLesson.hsk}</span>
                {activeLesson.category && (
                  <>
                    <span>·</span>
                    <span className="truncate">{activeLesson.category}</span>
                  </>
                )}
                <span>·</span>
                <span>
                  Câu {safeIdx + 1}/{sentences.length}
                </span>
              </div>
              <h2 className="text-sm sm:text-lg font-extrabold mt-0.5 leading-snug">{activeLesson.title}</h2>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <Btn
                variant={playingAll ? 'rose' : 'soft'}
                icon={playingAll ? 'fa-stop' : 'fa-circle-play'}
                className="text-xs py-1.5 px-2.5"
                onClick={handlePlayWholeLesson}
              >
                {playingAll ? 'Dừng' : 'Nghe cả bài'}
              </Btn>
              <select
                value={playRate}
                onChange={(e) => setPlayRate(Number(e.target.value))}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1.5 text-xs font-bold"
              >
                <option value={0.75}>0.75x</option>
                <option value={0.9}>0.9x</option>
                <option value={1.0}>1.0x</option>
              </select>
            </div>
          </div>

          {/* Sentence Stepper Numbers */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {sentences.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSentIdx(idx)}
                className={cx(
                  'w-7 h-7 sm:w-8 sm:h-8 shrink-0 rounded-lg text-xs font-bold transition',
                  idx === safeIdx
                    ? 'bg-indigo-600 text-white shadow'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                )}
              >
                {idx + 1}
              </button>
            ))}
          </div>

          {/* Audio Trigger Bar with Clear Visual Active Feedback */}
          <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 p-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 flex-wrap">
              <Btn
                variant={activeAudioBtn === 'normal' ? 'success' : 'primary'}
                icon={activeAudioBtn === 'normal' ? 'fa-wave-square' : 'fa-volume-high'}
                className={cx('text-xs py-1.5 px-3', activeAudioBtn === 'normal' && 'animate-pulse')}
                onClick={replayCurrentSentence}
              >
                {activeAudioBtn === 'normal' ? 'Đang phát...' : `Nghe câu #${safeIdx + 1}`}
              </Btn>
              <Btn
                variant={activeAudioBtn === 'slow' ? 'amber' : 'outline'}
                icon={activeAudioBtn === 'slow' ? 'fa-wave-square' : 'fa-gauge-simple'}
                className={cx('text-xs py-1.5 px-2.5', activeAudioBtn === 'slow' && 'animate-pulse')}
                onClick={() =>
                  triggerAudioWithFeedback('slow', () =>
                    speakChinese(currentSent.hanzi, {
                      rate: 0.72,
                      voice: voiceForSpeaker(currentSent.speaker),
                    })
                  )
                }
              >
                {activeAudioBtn === 'slow' ? 'Đang đọc chậm...' : 'Đọc chậm'}
              </Btn>
              <Btn
                variant={activeAudioBtn === 'spell' ? 'soft' : 'ghost'}
                icon={activeAudioBtn === 'spell' ? 'fa-stop' : 'fa-ellipsis'}
                className={cx('text-xs py-1.5 px-2.5', activeAudioBtn === 'spell' && 'animate-pulse ring-1 ring-indigo-500')}
                onClick={() =>
                  triggerAudioWithFeedback('spell', () =>
                    speakSyllableBySyllable(currentSent.hanzi, voiceForSpeaker(currentSent.speaker))
                  )
                }
              >
                {activeAudioBtn === 'spell' ? 'Đang đọc từng chữ...' : 'Từng chữ'}
              </Btn>
            </div>
            <span className="text-[11px] text-slate-400 hidden sm:inline">
              Giọng {currentSent.speaker === 'M' ? 'Nam' : 'Nữ'}
            </span>
          </div>

          {subMode === 'dictation' ? (
            /* ================= DICTATION MODE ================= */
            <div className="space-y-3.5">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="text-xs font-semibold text-slate-500">Chế độ gõ:</span>
                <Segmented
                  value={inputMode}
                  onChange={(m) => {
                    setInputMode(m);
                    setCheckRes(null);
                  }}
                  options={[
                    { value: 'hanzi', label: 'Chữ Hán (你好)', icon: 'fa-language' },
                    { value: 'pinyin', label: 'Pinyin số (ni3 hao3)', icon: 'fa-spell-check' },
                  ]}
                />
              </div>

              <form onSubmit={handleCheckDictation} className="space-y-3">
                <input
                  type="text"
                  value={userInput}
                  onChange={(e) => setUserInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Tab') {
                      e.preventDefault();
                      replayCurrentSentence();
                    }
                  }}
                  placeholder={
                    inputMode === 'hanzi'
                      ? 'Gõ lại câu chữ Hán bạn nghe được...'
                      : 'Gõ Pinyin kèm số thanh điệu 1-4 (VD: ni3 hao3)...'
                  }
                  className="w-full rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-4 py-3 text-base sm:text-lg font-han focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                {inputMode === 'pinyin' && userInput.trim() && (
                  <div className="text-xs text-indigo-600 dark:text-indigo-300 px-1">
                    Dấu thanh điệu: <b>{numberedToToneMarks(userInput)}</b>
                  </div>
                )}
                <div className="flex flex-wrap gap-2">
                  <Btn type="submit" icon="fa-check-double">
                    Đối chiếu
                  </Btn>
                  <Btn
                    variant="ghost"
                    icon="fa-eye"
                    onClick={() => setCheckRes(diffDictation(currentSent.hanzi, '', inputMode))}
                  >
                    Đáp án
                  </Btn>
                  {safeIdx < sentences.length - 1 && (
                    <Btn variant="outline" icon="fa-arrow-right" onClick={() => setSentIdx(safeIdx + 1)}>
                      Câu tiếp
                    </Btn>
                  )}
                </div>
              </form>

              {checkRes && (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-4 space-y-3.5 anim-fade-up">
                  <div className="flex flex-col sm:flex-row items-center gap-4">
                    <ScoreRing score={checkRes.score} size={76} />
                    <div className="flex-1 space-y-1.5 text-center sm:text-left">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        Chạm vào chữ để soi bộ thủ & lưu Sổ tay
                      </div>
                      <div className="flex flex-wrap gap-1.5 justify-center sm:justify-start">
                        {checkRes.tokens.map((tk, i) => {
                          const cls =
                            tk.status === 'ok'
                              ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-200'
                              : tk.status === 'tone' || tk.status === 'homophone'
                              ? 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-200'
                              : 'border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-200';
                          return (
                            <button
                              key={i}
                              type="button"
                              onClick={() => onInspectChar(tk.ch)}
                              className={cx(
                                'rounded-xl border px-2 py-1 text-center hover:scale-105 transition',
                                cls
                              )}
                            >
                              <div className="font-han text-lg font-bold leading-none">{tk.ch}</div>
                              <div className="text-[10px] font-semibold mt-0.5">{tk.sym}</div>
                              {tk.got && tk.status !== 'ok' && (
                                <div className="text-[10px] opacity-75 line-through">{tk.got}</div>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-500">Câu gốc:</span>
                      <button
                        type="button"
                        onClick={() => setShowAllPinyin((v) => !v)}
                        className="text-xs font-semibold text-indigo-500 hover:underline"
                      >
                        {showAllPinyin ? 'Ẩn Pinyin' : 'Hiện Pinyin'}
                      </button>
                    </div>
                    <InteractiveHanziSentence
                      hanzi={currentSent.hanzi}
                      showAllPinyin={showAllPinyin}
                      onInspectChar={onInspectChar}
                    />
                    <div className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 italic">
                      Nghĩa: {currentSent.vi}
                    </div>
                  </div>

                  <div className="pt-1">
                    <Btn
                      variant="soft"
                      icon="fa-wand-magic-sparkles"
                      disabled={aiLoading}
                      onClick={handleExplainAI}
                    >
                      {aiLoading ? 'Đang phân tích...' : 'AI giải thích ngữ pháp'}
                    </Btn>
                  </div>
                  {aiErr && <div className="text-xs text-rose-500">{aiErr}</div>}
                  {aiExp && (
                    <div className="rounded-xl bg-indigo-50/70 dark:bg-indigo-500/10 border border-indigo-200 dark:border-indigo-500/30 p-3 text-xs space-y-1.5">
                      <div>
                        <b className="text-indigo-700 dark:text-indigo-300">Cấu trúc: </b>
                        {aiExp.structureVi}
                      </div>
                      {aiExp.listeningTip && (
                        <div>
                          <b className="text-amber-600 dark:text-amber-400">Lưu ý phát âm: </b>
                          {aiExp.listeningTip}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            /* ================= SPEAKING & TOPIC CONVERSATION MODE ================= */
            <div className="space-y-4">
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5 sm:p-4 space-y-2.5">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Nghe mẫu & Luyện nói phản xạ
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setBlindSpeak((v) => !v);
                        setBlindReveal(false);
                      }}
                      className={cx(
                        'text-[11px] font-bold px-2.5 py-1 rounded-lg border transition',
                        blindSpeak
                          ? 'border-amber-500 bg-amber-500/15 text-amber-600 dark:text-amber-300'
                          : 'border-slate-200 dark:border-slate-700 text-slate-500'
                      )}
                    >
                      <i className={cx('fa-solid mr-1', blindSpeak ? 'fa-eye-slash' : 'fa-bolt')} />
                      Phản xạ nói (Ẩn chữ Hán)
                    </button>
                    {(!blindSpeak || blindReveal) && (
                      <button
                        type="button"
                        onClick={() => setShowAllPinyin((v) => !v)}
                        className="text-xs font-semibold text-indigo-500"
                      >
                        {showAllPinyin ? 'Ẩn Pinyin' : 'Hiện Pinyin'}
                      </button>
                    )}
                  </div>
                </div>

                {blindSpeak && !blindReveal ? (
                  <div className="rounded-xl bg-amber-50/70 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 p-4 text-center space-y-2.5">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                      Nhìn nghĩa tiếng Việt → Tự nói câu tiếng Trung ra miệng trước!
                    </div>
                    <div className="text-base sm:text-xl font-extrabold text-slate-900 dark:text-white">
                      “{currentSent.vi}”
                    </div>
                    <button
                      type="button"
                      onClick={() => setBlindReveal(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold px-3.5 py-1.5 transition"
                    >
                      <i className="fa-solid fa-eye" />
                      <span>Hiện chữ Hán để đối chiếu</span>
                    </button>
                  </div>
                ) : (
                  <>
                    <InteractiveHanziSentence
                      hanzi={currentSent.hanzi}
                      showAllPinyin={showAllPinyin}
                      onInspectChar={onInspectChar}
                      sizeClass="text-2xl sm:text-3xl"
                    />
                    <div className="text-xs sm:text-sm text-slate-500">{currentSent.vi}</div>

                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {getSyllablesArray(currentSent.hanzi).map((s, i) => (
                        <span
                          key={i}
                          onClick={() => onInspectChar(s.ch)}
                          className="cursor-pointer rounded-lg bg-slate-100 dark:bg-slate-800 px-2 py-1 text-center"
                        >
                          <span className="font-han text-base font-bold block leading-none">{s.ch}</span>
                          <span className="text-[10px] text-indigo-500">{s.sym}</span>
                        </span>
                      ))}
                    </div>
                  </>
                )}
              </div>

              <div className="flex flex-col items-center text-center py-1 space-y-2.5">
                <div className="relative">
                  {recording && <span className="pulse-ring bg-rose-500" />}
                  <button
                    type="button"
                    disabled={stoppingRec}
                    onClick={toggleRecordShadowing}
                    className={cx(
                      'relative z-10 w-20 h-20 sm:w-22 sm:h-22 rounded-full text-white flex flex-col items-center justify-center shadow-xl transition active:scale-95',
                      recording ? 'bg-rose-600' : 'bg-indigo-600 hover:bg-indigo-700'
                    )}
                  >
                    <i className={cx('fa-solid text-2xl', recording ? 'fa-stop' : 'fa-microphone')} />
                    <span className="text-[11px] font-bold mt-1">
                      {stoppingRec ? 'Đang lưu...' : recording ? 'Dừng' : 'Thu âm'}
                    </span>
                  </button>
                </div>
                <p className="text-xs text-slate-500 max-w-md">
                  Dừng thu sẽ tự <b>chấm điểm phát âm</b> và phát nối tiếp <b>[Mẫu chuẩn] → [Giọng bạn]</b>!
                </p>

                {scoringSpeech && (
                  <div className="text-xs font-bold text-indigo-400">
                    <i className="fa-solid fa-circle-notch fa-spin mr-1.5" />
                    Đang nhận diện giọng đọc & chấm điểm...
                  </div>
                )}

                {recErr && <div className="text-xs font-semibold text-rose-500 px-2">{recErr}</div>}

                {speechCheck && (
                  <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/50 p-3.5 flex items-center gap-3.5 text-left anim-fade-up">
                    <ScoreRing score={speechCheck.score} size={68} />
                    <div className="flex-1 min-w-0 space-y-1 text-xs">
                      <div className="font-extrabold text-slate-800 dark:text-slate-100">
                        Điểm phát âm: <span className="text-emerald-500">{speechCheck.score}/100</span>
                      </div>
                      <div className="text-slate-500 dark:text-slate-300">
                        Nhận diện: <b className="font-han text-sm text-indigo-400">{speechCheck.transcript}</b>
                      </div>
                      {speechCheck.tokens?.length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-0.5">
                          {speechCheck.tokens.map((tk, idx) => (
                            <span
                              key={idx}
                              className={cx(
                                'font-han px-1.5 py-0.5 rounded text-xs font-bold',
                                tk.status === 'ok'
                                  ? 'bg-emerald-500/20 text-emerald-400'
                                  : 'bg-rose-500/20 text-rose-400'
                              )}
                            >
                              {tk.ch}
                            </span>
                          ))}
                        </div>
                      )}
                      {speechCheck.provider && (
                        <div className="text-[10px] text-slate-400">Chấm qua {speechCheck.provider}</div>
                      )}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  {recordedUrl && (
                    <Btn
                      variant="success"
                      icon="fa-ear-listen"
                      disabled={comparing}
                      onClick={async () => {
                        setComparing(true);
                        try {
                          await playCompareSequence(currentSent.hanzi, recordedUrl, {
                            rate: playRate,
                            voice: voiceForSpeaker(currentSent.speaker),
                          });
                        } finally {
                          setComparing(false);
                        }
                      }}
                    >
                      {comparing ? 'Đang phát...' : 'Nghe lại (Mẫu → Bạn)'}
                    </Btn>
                  )}
                  {safeIdx < sentences.length - 1 && (
                    <Btn variant="outline" icon="fa-arrow-right" onClick={() => setSentIdx(safeIdx + 1)}>
                      Câu tiếp theo
                    </Btn>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Clean Full-Width "Chọn bài" Modal — Portaled to body so always viewport-centered! */}
      {lessonModalOpen &&
        createPortal(
          <div
            onClick={() => setLessonModalOpen(false)}
            className="fixed inset-0 z-[70] bg-slate-950/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          >
          <div
            onClick={(e) => e.stopPropagation()}
            className={cx(
              CARD,
              'w-full max-w-lg rounded-t-3xl sm:rounded-3xl p-4 sm:p-5 space-y-3 anim-fade-up max-h-[82vh] flex flex-col'
            )}
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h3 className="font-extrabold text-base">Chọn bài học ({filteredLessons.length})</h3>
                <p className="text-xs text-slate-400">
                  {hskFilter === 0 ? 'Mọi cấp HSK' : `HSK ${hskFilter}`} ·{' '}
                  {catFilter === 'all' ? 'Tất cả chủ đề' : catFilter}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLessonModalOpen(false)}
                className="w-8 h-8 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400"
              >
                <i className="fa-solid fa-xmark" />
              </button>
            </div>

            <div className="overflow-y-auto space-y-2 pr-1 flex-1">
              {filteredLessons.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  Không có bài nào khớp bộ lọc hiện tại.
                </div>
              ) : (
                filteredLessons.map((ls, i) => {
                  const active = activeLesson?.id === ls.id;
                  const doneInfo = profileData?.dictationDone?.[ls.id];
                  return (
                    <button
                      key={ls.id}
                      type="button"
                      onClick={() => {
                        setSelectedLessonId(ls.id);
                        setLessonModalOpen(false);
                      }}
                      className={cx(
                        'w-full rounded-2xl border p-3 text-left flex items-center justify-between gap-3 transition',
                        active
                          ? 'border-indigo-500 bg-indigo-600 text-white shadow-sm'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 hover:border-indigo-400'
                      )}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 text-[11px] font-bold">
                          <span className={active ? 'text-indigo-200' : 'text-indigo-500'}>
                            #{i + 1} · HSK {ls.hsk}
                          </span>
                          <span>·</span>
                          <span className={active ? 'text-indigo-100' : 'text-slate-400'}>
                            {ls.category} ({ls.sentences?.length || 0} câu)
                          </span>
                        </div>
                        <div className="font-extrabold text-sm mt-0.5 leading-snug">{ls.title}</div>
                      </div>
                      {doneInfo && (
                        <span className="shrink-0 text-xs font-extrabold text-emerald-400">
                          <i className="fa-solid fa-circle-check mr-1" />
                          {doneInfo.bestScore}%
                        </span>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
