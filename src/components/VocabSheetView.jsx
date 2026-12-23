import React, { useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { getCharBreakdownInfo } from '../lib/dataLoader';
import {
  auditWordPinyin,
  getAutoPinyin,
  hanOnly,
  liveNumToTone,
  Sound,
  stripPinyinTones,
} from '../lib/pinyinUtils';
import { getUnlearnedDaysLeft, isWordUnlearnedActive } from '../lib/storageAndSync';
import { Btn, CARD, cx, SpeakButton } from './SharedUI';

function LevelDots({ level = 0, graduated = false }) {
  if (graduated) {
    return (
      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
        🎓 Tốt nghiệp
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1" title={`Bậc thuộc: ${level}/5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span
          key={i}
          className={cx(
            'w-1.5 h-1.5 rounded-full',
            i <= level
              ? level >= 3
                ? 'bg-emerald-500'
                : 'bg-indigo-500'
              : 'bg-slate-300 dark:bg-slate-700'
          )}
        />
      ))}
    </span>
  );
}

function HighlightWord({ text = '', word = '' }) {
  if (!word || !text.includes(word)) return <>{text}</>;
  const parts = text.split(word);
  return (
    <>
      {parts.map((p, i) => (
        <React.Fragment key={i}>
          {p}
          {i < parts.length - 1 && (
            <span className="text-indigo-500 dark:text-indigo-300 font-extrabold underline decoration-indigo-500/40 underline-offset-4">
              {word}
            </span>
          )}
        </React.Fragment>
      ))}
    </>
  );
}

/**
 * Full-Library Pinyin Audit Modal ("Kiểm tra pinyin toàn bộ kho từ")
 */
function PinyinAuditModal({ vocab = [], onApplyFix, onEditWord, onClose }) {
  const issues = useMemo(() => {
    const out = [];
    vocab.forEach((w) => {
      const a = auditWordPinyin(w.hanzi, w.pinyin);
      const b = w.example ? auditWordPinyin(w.example, w.examplePinyin) : { status: 'ok' };
      const isHard = a.status === 'error' || a.status === 'tone' || b.status === 'error' || b.status === 'tone';
      if (isHard) out.push({ w, a, b });
    });
    return out;
  }, [vocab]);

  const handleFixAll = () => {
    issues.forEach(({ w, a, b }) => {
      const patch = {};
      if ((a.status === 'error' || a.status === 'tone') && a.fixed) patch.pinyin = a.fixed;
      if ((b.status === 'error' || b.status === 'tone') && b.fixed) patch.examplePinyin = b.fixed;
      if (Object.keys(patch).length) onApplyFix?.({ ...w, ...patch, isCustom: true, updatedAt: Date.now() });
    });
    Sound.play('perfect');
    onClose();
  };

  return createPortal(
    <div
      onClick={onClose}
      className="fixed inset-0 z-[70] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={cx(CARD, 'w-full max-w-xl p-4 sm:p-6 space-y-4 anim-pop max-h-[88vh] flex flex-col')}
      >
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-extrabold text-base sm:text-lg">Kiểm tra Pinyin toàn kho ({vocab.length} từ)</h3>
            <p className="text-xs text-slate-400">Tự động phát hiện từ hoặc câu ví dụ bị lệch Pinyin / dấu thanh</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400"
          >
            <i className="fa-solid fa-xmark" />
          </button>
        </div>

        {issues.length === 0 ? (
          <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/30 p-4 text-sm text-emerald-300 font-semibold flex items-center gap-2">
            <i className="fa-solid fa-circle-check text-emerald-400 text-lg" />
            <span>Tuyệt vời! Toàn bộ {vocab.length} từ và câu ví dụ trong gói này đều khớp Pinyin chuẩn.</span>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between flex-wrap gap-2">
              <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-rose-500/15 text-rose-300">
                Phát hiện {issues.length} mục cần rà lại
              </span>
              <Btn icon="fa-wand-magic-sparkles" className="text-xs py-1.5" onClick={handleFixAll}>
                Sửa tất cả theo gợi ý ({issues.length})
              </Btn>
            </div>

            <div className="overflow-y-auto divide-y divide-slate-200 dark:divide-slate-800 pr-1 flex-1">
              {issues.map(({ w, a, b }) => (
                <div key={w.id} className="py-3 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="font-han text-2xl font-bold">{w.hanzi}</span>
                      <div>
                        <div className="font-bold text-indigo-400">{w.pinyin}</div>
                        <div className="text-slate-400">{w.meaning}</div>
                      </div>
                    </div>
                    <Btn
                      variant="outline"
                      className="text-xs py-1 px-2.5"
                      icon="fa-pen"
                      onClick={() => {
                        onClose();
                        onEditWord?.(w);
                      }}
                    >
                      Sửa
                    </Btn>
                  </div>
                  {(a.status === 'error' || a.status === 'tone') && (
                    <div className="text-amber-400 flex items-center justify-between gap-2 bg-amber-500/10 rounded-lg px-2.5 py-1.5">
                      <span>⚠️ {a.message}</span>
                      <button
                        type="button"
                        onClick={() =>
                          onApplyFix?.({ ...w, pinyin: a.fixed, isCustom: true, updatedAt: Date.now() })
                        }
                        className="font-extrabold text-indigo-300 underline shrink-0"
                      >
                        Đổi thành “{a.fixed}”
                      </button>
                    </div>
                  )}
                  {(b.status === 'error' || b.status === 'tone') && (
                    <div className="text-amber-400 flex items-center justify-between gap-2 bg-amber-500/10 rounded-lg px-2.5 py-1.5">
                      <span>⚠️ Ví dụ: {b.message}</span>
                      <button
                        type="button"
                        onClick={() =>
                          onApplyFix?.({ ...w, examplePinyin: b.fixed, isCustom: true, updatedAt: Date.now() })
                        }
                        className="font-extrabold text-indigo-300 underline shrink-0"
                      >
                        Sửa Pinyin câu
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>,
    document.body
  );
}

/**
 * Smart VocabForm Modal (Upgraded with all 5 superpowers from Chinese-Vocabulary!):
 *  1. Instant duplicate detection as you type Hanzi + "Sửa từ này" jump button
 *  2. Live Radical / Sub-component Breakdown right under Hanzi input
 *  3. 1-Tap built-in Han-Viet & Mnemonic suggestions from vocab_lookup.json
 *  4. Live Pinyin error feedback + 1-click fix for both Word & Example
 *  5. Checkbox "Đánh dấu là Chưa học" + Bulk Paste mode
 */
function VocabEditorModal({
  initial,
  allVocab = [],
  decomp,
  vocabLookup = {},
  initialUnlearned = false,
  targetHsk = 1,
  onSave,
  onSaveBulk,
  onSwitchEditExisting,
  onClose,
}) {
  const isNew = initial === 'new';
  const [bulkMode, setBulkMode] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [markUnlearned, setMarkUnlearned] = useState(initialUnlearned);

  const [form, setForm] = useState(() =>
    isNew || !initial
      ? {
          hanzi: '',
          pinyin: '',
          hanViet: '',
          meaning: '',
          hsk: targetHsk,
          lesson: 0,
          topic: 'Tự thêm',
          mnemonic: '',
          example: '',
          examplePinyin: '',
          exampleMeaning: '',
        }
      : {
          hanzi: initial.hanzi || '',
          pinyin: initial.pinyin || '',
          hanViet: initial.hanViet || '',
          meaning: initial.meaning || '',
          hsk: initial.hsk || targetHsk,
          lesson: initial.lesson || 0,
          topic: initial.topic || 'Tự thêm',
          mnemonic: initial.mnemonic || '',
          example: initial.example || '',
          examplePinyin: initial.examplePinyin || '',
          exampleMeaning: initial.exampleMeaning || '',
        }
  );
  const [err, setErr] = useState('');

  const cleanInputHan = hanOnly(form.hanzi);

  // 1. Instant Duplicate Detection!
  const dupWord = useMemo(() => {
    if (!cleanInputHan) return null;
    return (
      allVocab.find(
        (w) => hanOnly(w.hanzi) === cleanInputHan && (isNew || w.id !== initial?.id)
      ) || null
    );
  }, [cleanInputHan, allVocab, isNew, initial?.id]);

  // 2. Live Radical Breakdown for typed characters
  const charParts = useMemo(() => {
    const uniq = Array.from(new Set(Array.from(cleanInputHan)));
    return uniq.map((ch) => ({ ch, info: getCharBreakdownInfo(ch, decomp) })).filter((x) => x.info);
  }, [cleanInputHan, decomp]);

  // 3. Built-in Lookup for 1-Tap HanViet & Mnemonic suggestion
  const lookupEntry = vocabLookup[cleanInputHan] || null;

  // 4. Live Pinyin Checks
  const pyCheck = useMemo(() => auditWordPinyin(form.hanzi, form.pinyin), [form.hanzi, form.pinyin]);
  const exPyCheck = useMemo(
    () => (form.example.trim() ? auditWordPinyin(form.example, form.examplePinyin) : { status: 'empty' }),
    [form.example, form.examplePinyin]
  );

  const handleHanziChange = (val) => {
    setErr('');
    const clean = hanOnly(val);
    const autoPy = clean ? getAutoPinyin(clean) : '';
    const lk = vocabLookup[clean];
    setForm((f) => ({
      ...f,
      hanzi: val,
      pinyin: !f.pinyin || f.pinyin === getAutoPinyin(hanOnly(f.hanzi)) ? autoPy : f.pinyin,
      hanViet: !f.hanViet && lk?.hv ? lk.hv : f.hanViet,
    }));
  };

  const handleExampleChange = (val) => {
    const clean = val.trim();
    const autoPy = clean ? getAutoPinyin(clean) : '';
    setForm((f) => ({
      ...f,
      example: val,
      examplePinyin:
        !f.examplePinyin || f.examplePinyin === getAutoPinyin(f.example) ? autoPy : f.examplePinyin,
    }));
  };

  const submitSingle = (e) => {
    e.preventDefault();
    if (dupWord) {
      setErr(`Từ “${dupWord.hanzi}” đã có sẵn trong kho!`);
      return;
    }
    if (!cleanInputHan) {
      setErr('Vui lòng nhập ít nhất 1 chữ Hán.');
      return;
    }
    if (!form.meaning.trim()) {
      setErr('Vui lòng nhập nghĩa tiếng Việt.');
      return;
    }
    const finalPy = form.pinyin.trim() ? liveNumToTone(form.pinyin.trim()) : getAutoPinyin(cleanInputHan);
    const savedObj = {
      ...(isNew ? { id: `cw-${Date.now()}-${Math.random().toString(36).slice(2, 6)}` } : { id: initial.id }),
      hanzi: form.hanzi.trim(),
      pinyin: finalPy,
      hanViet: form.hanViet.trim(),
      meaning: form.meaning.trim(),
      hsk: Number(form.hsk) || targetHsk,
      lesson: Number(form.lesson) || 0,
      topic: Number(form.lesson) > 0 ? `Bài ${form.lesson}` : form.topic.trim() || 'Tự thêm',
      mnemonic: form.mnemonic.trim(),
      example: form.example.trim(),
      examplePinyin:
        liveNumToTone(form.examplePinyin.trim()) || (form.example.trim() ? getAutoPinyin(form.example.trim()) : ''),
      exampleMeaning: form.exampleMeaning.trim(),
      isCustom: true,
      updatedAt: Date.now(),
    };
    onSave(savedObj, markUnlearned);
  };

  const submitBulk = (e) => {
    e.preventDefault();
    const existingSet = new Set(allVocab.map((w) => hanOnly(w.hanzi)));
    const lines = bulkText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const created = [];
    lines.forEach((line, idx) => {
      const parts = line
        .split(/\t|\s*[|:\-–—]\s*/)
        .map((s) => s.trim())
        .filter(Boolean);
      if (parts.length >= 2 && hanOnly(parts[0])) {
        const hz = parts[0];
        const ch = hanOnly(hz);
        if (existingSet.has(ch)) return;
        existingSet.add(ch);
        let py = getAutoPinyin(ch);
        let meaning = parts[1];
        let hv = parts[2] || vocabLookup[ch]?.hv || '';
        if (parts.length >= 3 && /^[a-zA-ZüÜāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ1-5\s]+$/.test(parts[1])) {
          py = liveNumToTone(parts[1]);
          meaning = parts[2];
          hv = parts[3] || vocabLookup[ch]?.hv || '';
        }
        created.push({
          id: `cw-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
          hanzi: hz,
          pinyin: py,
          hanViet: hv,
          meaning,
          hsk: Number(form.hsk) || targetHsk,
          lesson: Number(form.lesson) || 0,
          topic: Number(form.lesson) > 0 ? `Bài ${form.lesson}` : 'Tự thêm',
          mnemonic: vocabLookup[ch]?.mn || '',
          example: '',
          examplePinyin: '',
          exampleMeaning: '',
          isCustom: true,
          updatedAt: Date.now(),
        });
      }
    });
    if (!created.length) {
      setErr('Không có từ mới hợp lệ (hoặc các từ đều đã có sẵn trong kho).');
      return;
    }
    onSaveBulk(created, markUnlearned);
  };

  return createPortal(
    <div
      onClick={onClose}
      className="fixed inset-0 z-[70] bg-slate-950/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={cx(
          CARD,
          'w-full max-w-lg rounded-t-3xl sm:rounded-3xl p-4 sm:p-5 space-y-3.5 anim-fade-up max-h-[92vh] overflow-y-auto'
        )}
      >
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-extrabold text-base sm:text-lg">
              {isNew ? 'Thêm từ vựng mới thông minh' : `Sửa từ “${initial?.hanzi}”`}
            </h3>
            <p className="text-[11px] text-slate-400">
              Tự động báo trùng, phân tích bộ thủ con, điền Pinyin & gợi ý mẹo nhớ
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400"
          >
            <i className="fa-solid fa-xmark" />
          </button>
        </div>

        {isNew && (
          <div className="flex gap-1 rounded-xl bg-slate-100 dark:bg-slate-800 p-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => {
                setBulkMode(false);
                setErr('');
              }}
              className={cx(
                'flex-1 py-1.5 rounded-lg transition',
                !bulkMode ? 'bg-white dark:bg-slate-900 text-indigo-500 shadow-sm' : 'text-slate-400'
              )}
            >
              Nhập chi tiết 1 từ
            </button>
            <button
              type="button"
              onClick={() => {
                setBulkMode(true);
                setErr('');
              }}
              className={cx(
                'flex-1 py-1.5 rounded-lg transition',
                bulkMode ? 'bg-white dark:bg-slate-900 text-indigo-500 shadow-sm' : 'text-slate-400'
              )}
            >
              Dán nhanh nhiều từ
            </button>
          </div>
        )}

        {bulkMode ? (
          <form onSubmit={submitBulk} className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="font-bold text-slate-400 block mb-1">Cấp HSK</label>
                <select
                  value={form.hsk}
                  onChange={(e) => setForm({ ...form, hsk: Number(e.target.value) })}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 font-bold"
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((l) => (
                    <option key={l} value={l}>
                      HSK {l}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-400 block mb-1">Bài Hán Ngữ (tùy chọn)</label>
                <select
                  value={form.lesson}
                  onChange={(e) => setForm({ ...form, lesson: Number(e.target.value) })}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 font-bold"
                >
                  <option value={0}>Không gắn bài</option>
                  {Array.from({ length: 30 }, (_, i) => i + 1).map((n) => (
                    <option key={n} value={n}>
                      Bài {n}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <textarea
              rows={5}
              value={bulkText}
              onChange={(e) => setBulkText(e.target.value)}
              placeholder={'Mỗi dòng 1 từ (tự bỏ qua từ trùng):\n坚持 - kiên trì\n邮局 - bưu điện\n来不及 - không kịp nữa'}
              className="w-full rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 text-sm font-han focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />

            <label className="flex items-center gap-2 cursor-pointer select-none pt-0.5">
              <input
                type="checkbox"
                checked={markUnlearned}
                onChange={(e) => setMarkUnlearned(e.target.checked)}
                className="w-4 h-4 accent-amber-500"
              />
              <span className="text-slate-400">
                Đánh dấu là <b>Chưa học</b> (lưu kho trước, chưa đưa vào Ôn tập)
              </span>
            </label>

            {err && <div className="text-xs font-semibold text-rose-500">{err}</div>}
            <div className="flex justify-end gap-2">
              <Btn variant="ghost" onClick={onClose}>
                Hủy
              </Btn>
              <Btn type="submit" icon="fa-bolt">
                Thêm toàn bộ
              </Btn>
            </div>
          </form>
        ) : (
          <form onSubmit={submitSingle} className="space-y-3 text-xs sm:text-sm">
            {/* Hanzi Input with Instant Duplicate Alert */}
            <div>
              <label className={cx('font-bold block mb-1 text-xs', dupWord ? 'text-rose-400' : 'text-slate-400')}>
                Chữ Hán * (nhập trước — hệ thống tự kiểm tra trùng)
              </label>
              <div className="relative">
                <input
                  type="text"
                  autoFocus
                  value={form.hanzi}
                  onChange={(e) => handleHanziChange(e.target.value)}
                  placeholder="VD: 学习"
                  lang="zh-CN"
                  className={cx(
                    'w-full rounded-xl border px-3 py-2 font-han text-xl font-bold pr-9',
                    dupWord
                      ? 'border-rose-500 bg-rose-500/10 text-rose-300'
                      : 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950'
                  )}
                />
                {cleanInputHan && (
                  <i
                    className={cx(
                      'fa-solid absolute right-3 top-1/2 -translate-y-1/2',
                      dupWord ? 'fa-circle-xmark text-rose-500' : 'fa-circle-check text-emerald-500'
                    )}
                  />
                )}
              </div>

              {dupWord && (
                <div className="mt-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-2.5 flex items-center justify-between gap-2 anim-shake">
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-rose-400">
                      ⚠️ Từ “{dupWord.hanzi}” đã có trong kho (HSK {dupWord.hsk})!
                    </div>
                    <div className="text-xs text-slate-300 truncate">
                      {dupWord.pinyin} — {dupWord.meaning}
                    </div>
                  </div>
                  <Btn
                    variant="outline"
                    className="text-xs py-1 px-2.5 shrink-0"
                    icon="fa-pen"
                    onClick={() => onSwitchEditExisting?.(dupWord)}
                  >
                    Sửa từ này
                  </Btn>
                </div>
              )}

              {/* Live Sub-Radical Breakdown */}
              {!dupWord && charParts.length > 0 && (
                <div className="mt-2 rounded-xl bg-slate-100/70 dark:bg-slate-800/60 p-2.5 space-y-1">
                  <div className="text-[11px] font-bold text-indigo-400">
                    🧩 Cấu tạo bộ thủ con (gợi ý đặt mẹo nhớ):
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {charParts.map(({ ch, info }) => (
                      <div key={ch} className="text-[11px] bg-white dark:bg-slate-900 rounded-lg px-2 py-1 border border-slate-200 dark:border-slate-700">
                        <b className="font-han text-sm mr-1">{ch}</b>=
                        {info.parts.map((pt, i) => (
                          <span key={i} className="ml-1">
                            <b className="font-han">{pt.ch}</b>
                            {pt.vi ? ` (${pt.vi})` : pt.hv ? ` (${pt.hv})` : ''}
                            {i < info.parts.length - 1 ? ' +' : ''}
                          </span>
                        ))}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <fieldset disabled={!!dupWord} className={cx('space-y-3', dupWord && 'opacity-40')}>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-bold text-slate-400 text-xs">Pinyin *</label>
                    <button
                      type="button"
                      onClick={() => setForm((f) => ({ ...f, pinyin: getAutoPinyin(cleanInputHan) }))}
                      className="text-[11px] text-indigo-400 font-semibold hover:underline"
                    >
                      (tự điền)
                    </button>
                  </div>
                  <input
                    type="text"
                    value={form.pinyin}
                    onChange={(e) => setForm({ ...form, pinyin: liveNumToTone(e.target.value) })}
                    placeholder="xué xí"
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 font-semibold text-indigo-400"
                  />
                  {(pyCheck.status === 'error' || pyCheck.status === 'tone') && (
                    <div className="mt-1 text-[11px] text-amber-400 flex items-center justify-between gap-1">
                      <span>{pyCheck.message}</span>
                      <button
                        type="button"
                        onClick={() => setForm((f) => ({ ...f, pinyin: pyCheck.fixed }))}
                        className="underline font-bold shrink-0"
                      >
                        Sửa
                      </button>
                    </div>
                  )}
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-bold text-slate-400 text-xs">Âm Hán Việt</label>
                    {lookupEntry?.hv && lookupEntry.hv !== form.hanViet && (
                      <button
                        type="button"
                        onClick={() => setForm((f) => ({ ...f, hanViet: lookupEntry.hv }))}
                        className="text-[11px] text-emerald-400 font-semibold hover:underline truncate max-w-[110px]"
                      >
                        (+ {lookupEntry.hv})
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    value={form.hanViet}
                    onChange={(e) => setForm({ ...form, hanViet: e.target.value })}
                    placeholder="học tập"
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-400 text-xs block mb-1">
                  Nghĩa tiếng Việt * <span className="font-normal">(nhiều nghĩa cách bằng dấu phẩy)</span>
                </label>
                <input
                  type="text"
                  value={form.meaning}
                  onChange={(e) => setForm({ ...form, meaning: e.target.value })}
                  placeholder="VD: học, học tập"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 font-semibold"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="font-bold text-slate-400 text-xs block mb-1">Cấp HSK</label>
                  <select
                    value={form.hsk}
                    onChange={(e) => setForm({ ...form, hsk: Number(e.target.value) })}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 font-bold"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((l) => (
                      <option key={l} value={l}>
                        HSK {l}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-bold text-slate-400 text-xs block mb-1">Bài Hán Ngữ (1–30)</label>
                  <select
                    value={form.lesson}
                    onChange={(e) => setForm({ ...form, lesson: Number(e.target.value) })}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 font-bold"
                  >
                    <option value={0}>Tự do / Chung</option>
                    {Array.from({ length: 30 }, (_, i) => i + 1).map((n) => (
                      <option key={n} value={n}>
                        Bài {n}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-bold text-slate-400 text-xs">Mẹo nhớ mặt chữ</label>
                  {lookupEntry?.mn && lookupEntry.mn !== form.mnemonic && (
                    <button
                      type="button"
                      onClick={() => setForm((f) => ({ ...f, mnemonic: lookupEntry.mn }))}
                      className="text-[11px] text-amber-400 font-semibold hover:underline"
                    >
                      (dùng mẹo có sẵn)
                    </button>
                  )}
                </div>
                <textarea
                  rows={2}
                  value={form.mnemonic}
                  onChange={(e) => setForm({ ...form, mnemonic: e.target.value })}
                  placeholder="Liên tưởng hình ảnh bộ thủ giúp nhớ lâu..."
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="font-bold text-slate-400 text-xs block mb-1">Câu ví dụ</label>
                  <input
                    type="text"
                    value={form.example}
                    onChange={(e) => handleExampleChange(e.target.value)}
                    placeholder="我喜欢学习汉语。"
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 font-han"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-400 text-xs block mb-1">Nghĩa câu ví dụ</label>
                  <input
                    type="text"
                    value={form.exampleMeaning}
                    onChange={(e) => setForm({ ...form, exampleMeaning: e.target.value })}
                    placeholder="Tôi thích học tiếng Trung."
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2"
                  />
                </div>
              </div>

              {form.example.trim() && (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-bold text-slate-400 text-xs">Pinyin câu ví dụ</label>
                    {exPyCheck.fixed && (exPyCheck.status === 'error' || exPyCheck.status === 'tone') && (
                      <button
                        type="button"
                        onClick={() => setForm((f) => ({ ...f, examplePinyin: exPyCheck.fixed }))}
                        className="text-[11px] text-amber-400 underline font-bold"
                      >
                        Sửa theo chữ Hán
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    value={form.examplePinyin}
                    onChange={(e) => setForm({ ...form, examplePinyin: liveNumToTone(e.target.value) })}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs text-indigo-400"
                  />
                </div>
              )}

              <label className="flex items-center gap-2 cursor-pointer select-none pt-0.5 text-xs">
                <input
                  type="checkbox"
                  checked={markUnlearned}
                  onChange={(e) => setMarkUnlearned(e.target.checked)}
                  className="w-4 h-4 accent-amber-500"
                />
                <span className="text-slate-400">
                  Đánh dấu là <b>Chưa học</b> (chưa đưa vào phần Ôn tập)
                </span>
              </label>
            </fieldset>

            {err && <div className="text-xs font-semibold text-rose-500">{err}</div>}

            <div className="flex justify-end gap-2 pt-1">
              <Btn variant="ghost" onClick={onClose}>
                Hủy
              </Btn>
              <Btn type="submit" disabled={!!dupWord} icon="fa-check">
                Lưu từ vựng
              </Btn>
            </div>
          </form>
        )}
      </div>
    </div>,
    document.body
  );
}

/**
 * Vocabulary Sheet View — Exact match with `Chinese-Vocabulary` workflow + Textbook Lesson 1-30 Filter!
 *  - Rightmost checkbox column = `CHƯA HỌC` (with header select-all checkbox + Shift-click range!)
 *  - Words checked as `Chưa học` are dimmed and strictly excluded from Review!
 *  - Separate ✓ icon button per row to mark `Đã thuộc`
 *  - Tapping a row expands inline WordDetail (Example with highlighted word + Mnemonic + Radical parts + Jump buttons)
 */
export default function VocabSheetView({
  vocab = [],
  allKnownVocab = [],
  decomp,
  vocabLookup = {},
  vocabProgress = {},
  unlearnedMap = {},
  lessonFilter = 0,
  onChangeLessonFilter,
  targetHsk = 1,
  onInspectChar,
  onJumpPracticeWord, // (wordId, targetSubTab) -> 'review' | 'stroke'
  onSpeakSingleWord, // (wordId) -> jumps to ListenSpeakTab Word Speaking mode!
  onSetWordsUnlearned, // (wordIdsArray, isUnlearnedBool)
  onToggleMastered,
  onUpsertCustomWord,
  onBulkAddCustomWords,
  onDeleteCustomWord,
}) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'learning' | 'mastered' | 'unlearned' | 'issues'
  const [cols, setCols] = useState({
    hanzi: true,
    pinyin: true,
    hanViet: true,
    meaning: true,
  });
  const [expandedId, setExpandedId] = useState(null);
  const [editingWord, setEditingWord] = useState(null); // null | 'new' | wordObj
  const [auditModalOpen, setAuditModalOpen] = useState(false);
  const lastTickIdRef = useRef(null);

  // Available Lesson numbers in current HSK pack (e.g. Bài 1 .. Bài 15)
  const availableLessons = useMemo(() => {
    const s = new Set();
    vocab.forEach((w) => {
      if (w.lesson > 0) s.add(w.lesson);
    });
    return Array.from(s).sort((a, b) => a - b);
  }, [vocab]);

  // Pre-compute Pinyin issues map
  const issuesSet = useMemo(() => {
    const bad = new Set();
    vocab.forEach((w) => {
      const a = auditWordPinyin(w.hanzi, w.pinyin);
      if (a.status === 'error' || a.status === 'tone') bad.add(w.id);
    });
    return bad;
  }, [vocab]);

  const lessonScopedVocab = useMemo(() => {
    if (!lessonFilter) return vocab;
    return vocab.filter((w) => Number(w.lesson) === Number(lessonFilter));
  }, [vocab, lessonFilter]);

  const counts = useMemo(() => {
    const now = Date.now();
    let learning = 0;
    let mastered = 0;
    let unlearned = 0;
    lessonScopedVocab.forEach((w) => {
      const isUn = isWordUnlearnedActive(unlearnedMap, w.id, now);
      const p = vocabProgress[w.id];
      const lv = p?.level || 0;
      if (isUn) unlearned++;
      else if (p?.graduated || lv >= 3) mastered++;
      else learning++;
    });
    return {
      all: lessonScopedVocab.length,
      learning,
      mastered,
      unlearned,
      issues: lessonScopedVocab.filter((w) => issuesSet.has(w.id)).length,
    };
  }, [lessonScopedVocab, vocabProgress, unlearnedMap, issuesSet]);

  const filtered = useMemo(() => {
    const now = Date.now();
    const q = query.trim().toLowerCase();
    const qStripped = stripPinyinTones(q);
    return lessonScopedVocab.filter((w) => {
      const isUn = isWordUnlearnedActive(unlearnedMap, w.id, now);
      const p = vocabProgress[w.id];
      const lv = p?.level || 0;
      const isMastered = !isUn && Boolean(p?.graduated || lv >= 3);
      const isLearning = !isUn && !isMastered;

      if (statusFilter === 'learning' && !isLearning) return false;
      if (statusFilter === 'mastered' && !isMastered) return false;
      if (statusFilter === 'unlearned' && !isUn) return false;
      if (statusFilter === 'issues' && !issuesSet.has(w.id)) return false;

      if (!q) return true;
      return (
        (w.hanzi || '').includes(q) ||
        (w.pinyin || '').toLowerCase().includes(q) ||
        stripPinyinTones((w.pinyin || '').toLowerCase()).includes(qStripped) ||
        (w.hanViet || '').toLowerCase().includes(q) ||
        (w.meaning || '').toLowerCase().includes(q)
      );
    });
  }, [lessonScopedVocab, vocabProgress, unlearnedMap, issuesSet, statusFilter, query]);

  const allDisplayedUnlearned =
    filtered.length > 0 && filtered.every((w) => isWordUnlearnedActive(unlearnedMap, w.id));
  const someDisplayedUnlearned = filtered.some((w) => isWordUnlearnedActive(unlearnedMap, w.id));

  const toggleCol = (key) => {
    setCols((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      if (!next.hanzi && !next.pinyin && !next.meaning) return prev;
      return next;
    });
  };

  const handleRowCheckbox = (e, word) => {
    e.stopPropagation();
    const checked = e.target.checked;
    let targetIds = [word.id];
    if (e.nativeEvent?.shiftKey && lastTickIdRef.current) {
      const a = filtered.findIndex((x) => x.id === lastTickIdRef.current);
      const b = filtered.findIndex((x) => x.id === word.id);
      if (a >= 0 && b >= 0) {
        targetIds = filtered.slice(Math.min(a, b), Math.max(a, b) + 1).map((x) => x.id);
      }
    }
    lastTickIdRef.current = word.id;
    Sound.play('tick');
    onSetWordsUnlearned?.(targetIds, checked);
  };

  const handleBulkHeaderCheckbox = () => {
    if (!filtered.length) return;
    const nextVal = !allDisplayedUnlearned;
    Sound.play('tick');
    onSetWordsUnlearned?.(
      filtered.map((w) => w.id),
      nextVal
    );
  };

  return (
    <div className={cx(CARD, 'p-3.5 sm:p-5 space-y-3.5')}>
      {/* Top Row: Title + Pinyin Check + Add New Word */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h3 className="font-extrabold text-sm sm:text-lg">
            Kho từ vựng HSK {targetHsk}{' '}
            <span className="text-slate-400 font-semibold text-xs sm:text-sm">
              ({counts.all - counts.unlearned} đang mở ôn / {counts.all} từ)
            </span>
          </h3>
          <p className="text-[11px] text-slate-400">
            Tích cột <b>Chưa học</b> để tạm khóa những từ chưa học tới (sẽ không bị hỏi trong Ôn tập).
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <Btn
            variant="soft"
            icon="fa-spell-check"
            className="text-xs py-1.5 px-2.5"
            onClick={() => setAuditModalOpen(true)}
          >
            Kiểm tra Pinyin
            {counts.issues > 0 && (
              <span className="ml-1 rounded-full bg-rose-500 text-white text-[10px] px-1.5">
                {counts.issues}
              </span>
            )}
          </Btn>
          <Btn icon="fa-plus" className="text-xs py-1.5 px-3" onClick={() => setEditingWord('new')}>
            Thêm từ mới
          </Btn>
        </div>
      </div>

      {/* Search + Textbook Lesson Picker (Bài 1 -> Bài 30 Yangdexin!) */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
        <div className="relative sm:col-span-8">
          <i className="fa-solid fa-magnifying-glass absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm chữ Hán, pinyin, Hán Việt, nghĩa..."
            className="w-full rounded-xl bg-slate-100 dark:bg-slate-800 pl-9 pr-3 py-2 text-xs sm:text-sm outline-none focus:ring-2 focus:ring-indigo-500/40"
          />
        </div>

        <select
          value={lessonFilter}
          onChange={(e) => onChangeLessonFilter?.(Number(e.target.value))}
          className="sm:col-span-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-bold text-indigo-400"
        >
          <option value={0}>Mọi bài học ({vocab.length} từ)</option>
          {availableLessons.map((n) => (
            <option key={n} value={n}>
              Giáo trình Hán Ngữ — Bài {n}
            </option>
          ))}
        </select>
      </div>

      {/* Status Filter Pills */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {[
          { id: 'all', label: `Tất cả (${counts.all})` },
          { id: 'learning', label: `Đang học (${counts.learning})` },
          { id: 'mastered', label: `Đã thuộc (${counts.mastered})` },
          { id: 'unlearned', label: `Chưa học (${counts.unlearned})` },
          { id: 'issues', label: counts.issues ? `Pinyin lỗi (${counts.issues})` : 'Pinyin lỗi' },
        ].map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setStatusFilter(f.id)}
            className={cx(
              'shrink-0 rounded-xl px-2.5 py-1.5 text-xs font-bold transition',
              statusFilter === f.id
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-300'
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Show/Hide Column Pills */}
      <div className="flex items-center gap-1.5 flex-wrap">
        <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 mr-0.5">
          <i className="fa-solid fa-table-columns mr-1" />
          Hiện cột:
        </span>
        {[
          { key: 'hanzi', label: 'Chữ Hán' },
          { key: 'pinyin', label: 'Pinyin' },
          { key: 'hanViet', label: 'Hán Việt' },
          { key: 'meaning', label: 'Nghĩa' },
        ].map((c) => {
          const on = cols[c.key];
          return (
            <button
              key={c.key}
              type="button"
              onClick={() => toggleCol(c.key)}
              className={cx(
                'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold border transition',
                on
                  ? 'border-indigo-500/60 bg-indigo-500/15 text-indigo-300'
                  : 'border-slate-300 dark:border-slate-700 text-slate-500'
              )}
            >
              <i className={cx('fa-solid text-[10px]', on ? 'fa-circle-check text-indigo-400' : 'fa-circle')} />
              <span>{c.label}</span>
            </button>
          );
        })}
      </div>

      {/* Table Header with Bulk "CHƯA HỌC" Master Checkbox */}
      <div className="grid grid-cols-12 gap-2 px-1.5 py-2 border-y border-slate-200 dark:border-slate-800 text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wider text-slate-400 items-end">
        <div className="col-span-3">Chữ Hán</div>
        <div className="col-span-3">Pinyin</div>
        <div className="col-span-4">Nghĩa</div>
        <label
          title="Tích/Bỏ tích “Chưa học” cho tất cả các từ đang hiển thị"
          className="col-span-2 flex flex-col items-center justify-end gap-0.5 text-center cursor-pointer select-none leading-tight text-amber-400"
        >
          <input
            type="checkbox"
            checked={allDisplayedUnlearned}
            disabled={!filtered.length}
            ref={(el) => {
              if (el) el.indeterminate = someDisplayedUnlearned && !allDisplayedUnlearned;
            }}
            onChange={handleBulkHeaderCheckbox}
            className="w-4 h-4 accent-amber-500 cursor-pointer"
          />
          <span className="text-[9px] sm:text-[10px]">Chưa học</span>
        </label>
      </div>

      {/* Vocabulary Rows */}
      <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
        {filtered.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400">
            Không có từ nào phù hợp bộ lọc hiện tại.
          </div>
        ) : (
          filtered.map((w) => {
            const isUnlearned = isWordUnlearnedActive(unlearnedMap, w.id);
            const snoozeDaysLeft = getUnlearnedDaysLeft(unlearnedMap, w.id);
            const p = vocabProgress[w.id] || {};
            const lv = p.level || 0;
            const isMastered = !isUnlearned && Boolean(p.graduated || lv >= 3);
            const isExpanded = expandedId === w.id;
            const writeVals = p.writeScores ? Object.values(p.writeScores) : [];
            const writeAvg = writeVals.length
              ? Math.round(writeVals.reduce((a, b) => a + b, 0) / writeVals.length)
              : null;

            return (
              <div key={w.id} className="py-2.5 px-1">
                <div
                  onClick={() => setExpandedId(isExpanded ? null : w.id)}
                  className={cx(
                    'grid grid-cols-12 gap-2 items-center cursor-pointer transition',
                    isUnlearned && 'opacity-55'
                  )}
                >
                  {/* Col 1: Hanzi */}
                  <div className="col-span-3 min-w-0">
                    {cols.hanzi ? (
                      <span className="font-han text-2xl sm:text-3xl font-bold leading-none block truncate">
                        {w.hanzi}
                      </span>
                    ) : (
                      <span className="inline-block rounded bg-slate-200 dark:bg-slate-800 px-2 py-0.5 text-[11px] text-slate-400">
                        •••
                      </span>
                    )}
                    {w.lesson > 0 && (
                      <span className="inline-block text-[9px] font-bold text-slate-400 mt-0.5">
                        Bài {w.lesson}
                      </span>
                    )}
                  </div>

                  {/* Col 2: Pinyin + Stacked HanViet on Mobile */}
                  <div className="col-span-3 min-w-0">
                    {cols.pinyin ? (
                      <div className="font-bold text-xs sm:text-sm text-indigo-400 break-words leading-snug">
                        {w.pinyin}
                      </div>
                    ) : (
                      <span className="inline-block rounded bg-slate-200 dark:bg-slate-800 px-2 py-0.5 text-[11px] text-slate-400">
                        ẩn
                      </span>
                    )}
                    {cols.hanViet && w.hanViet && (
                      <div className="text-[11px] font-semibold text-emerald-400 capitalize truncate">
                        {w.hanViet}
                      </div>
                    )}
                  </div>

                  {/* Col 3: Meaning + Badges */}
                  <div className="col-span-4 min-w-0">
                    {cols.meaning ? (
                      <div className="text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 line-clamp-2 leading-snug">
                        {w.meaning}
                      </div>
                    ) : (
                      <span className="inline-block rounded bg-slate-200 dark:bg-slate-800 px-2 py-0.5 text-[11px] text-slate-400">
                        ẩn
                      </span>
                    )}
                    <div className="flex items-center gap-1.5 flex-wrap mt-1">
                      {isUnlearned ? (
                        <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-400">
                          {snoozeDaysLeft > 0 ? `CHƯA HỌC · ${snoozeDaysLeft}N` : 'CHƯA HỌC'}
                        </span>
                      ) : (
                        <>
                          {isMastered && (
                            <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
                              ĐÃ THUỘC
                            </span>
                          )}
                          <LevelDots level={lv} graduated={p.graduated} />
                        </>
                      )}
                      {w.mnemonic && <i className="fa-solid fa-lightbulb text-[10px] text-amber-400" />}
                      {writeAvg !== null && (
                        <span className="text-[10px] text-slate-400">
                          <i className="fa-solid fa-pen-nib mr-0.5" />
                          {writeAvg}%
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Col 4: "CHƯA HỌC" Checkbox */}
                  <div
                    className="col-span-2 flex justify-center"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <input
                      type="checkbox"
                      checked={isUnlearned}
                      onChange={(e) => handleRowCheckbox(e, w)}
                      title={
                        isUnlearned
                          ? 'Bỏ tích để đưa từ này vào phần Ôn tập'
                          : 'Tích “Chưa học” để tạm khóa chưa hỏi ở phần Ôn tập'
                      }
                      className="w-5 h-5 rounded accent-amber-500 cursor-pointer"
                    />
                  </div>
                </div>

                {/* Quick Action Strip per row (matches Screenshot #5!) */}
                <div className="flex items-center justify-between gap-1 mt-1.5 pl-0.5">
                  <div className="flex items-center gap-1">
                    <SpeakButton text={w.hanzi} size="sm" />
                    {onSpeakSingleWord && (
                      <button
                        type="button"
                        title="Luyện nói & chấm điểm phát âm từ này"
                        onClick={() => onSpeakSingleWord(w.id)}
                        className="w-7 h-7 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-rose-400 text-xs"
                      >
                        <i className="fa-solid fa-microphone" />
                      </button>
                    )}
                    <button
                      type="button"
                      title="Ôn ngay từ này"
                      onClick={() => onJumpPracticeWord?.(w.id, 'review')}
                      className="w-7 h-7 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-indigo-400 text-xs"
                    >
                      <i className="fa-solid fa-brain" />
                    </button>
                    <button
                      type="button"
                      title="Tập viết nét chữ này"
                      onClick={() => onJumpPracticeWord?.(w.id, 'stroke')}
                      className="w-7 h-7 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-indigo-400 text-xs"
                    >
                      <i className="fa-solid fa-pen-nib" />
                    </button>
                    <button
                      type="button"
                      title={isMastered ? 'Bỏ đánh dấu đã thuộc' : 'Đánh dấu Đã thuộc'}
                      onClick={() => {
                        Sound.play('tick');
                        if (isUnlearned) onSetWordsUnlearned?.([w.id], false);
                        onToggleMastered?.(w.id, !isMastered);
                      }}
                      className={cx(
                        'w-7 h-7 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-xs',
                        isMastered ? 'text-emerald-400' : 'text-slate-400'
                      )}
                    >
                      <i className="fa-solid fa-circle-check" />
                    </button>
                    <button
                      type="button"
                      title="Sửa từ / thêm mẹo nhớ"
                      onClick={() => setEditingWord(w)}
                      className="w-7 h-7 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 text-xs"
                    >
                      <i className="fa-solid fa-pen" />
                    </button>
                    {w.isCustom && (
                      <button
                        type="button"
                        title="Xóa từ tự thêm"
                        onClick={() => onDeleteCustomWord?.(w.id)}
                        className="w-7 h-7 rounded-lg hover:bg-rose-500/15 text-rose-400 text-xs"
                      >
                        <i className="fa-solid fa-trash" />
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : w.id)}
                    className="w-7 h-7 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 text-xs"
                  >
                    <i className={cx('fa-solid', isExpanded ? 'fa-chevron-up' : 'fa-chevron-down')} />
                  </button>
                </div>

                {/* Inline Expanded WordDetail (Example + Mnemonic + Character Breakdown) */}
                {isExpanded && (
                  <div className="mt-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 p-3.5 space-y-2.5 text-xs anim-fade-up">
                    {w.mnemonic && (
                      <div className="rounded-xl bg-amber-500/10 border border-amber-500/25 p-2.5 text-amber-200">
                        <b>💡 Mẹo nhớ mặt chữ:</b> {w.mnemonic}
                      </div>
                    )}

                    {w.example && (
                      <div className="flex items-start justify-between gap-2">
                        <div className="space-y-0.5">
                          <div className="font-han text-base sm:text-lg font-medium">
                            <HighlightWord text={w.example} word={w.hanzi} />
                          </div>
                          <div className="text-indigo-400">{w.examplePinyin}</div>
                          <div className="text-slate-400 italic">{w.exampleMeaning}</div>
                        </div>
                        <SpeakButton text={w.example} size="sm" label="Nghe câu" />
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-1 border-t border-slate-200 dark:border-slate-700/60">
                      <button
                        type="button"
                        onClick={() => onInspectChar?.(w.hanzi)}
                        className="font-bold text-indigo-400 hover:underline"
                      >
                        🔍 Mở giải phẫu Bộ thủ & Thứ tự nét chi tiết
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingWord(w)}
                        className="text-slate-400 hover:text-white"
                      >
                        <i className="fa-solid fa-pen mr-1" />
                        Chỉnh sửa
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {editingWord && (
        <VocabEditorModal
          initial={editingWord}
          allVocab={allKnownVocab.length ? allKnownVocab : vocab}
          decomp={decomp}
          vocabLookup={vocabLookup}
          initialUnlearned={editingWord !== 'new' ? Boolean(unlearnedMap?.[editingWord.id]) : false}
          targetHsk={targetHsk}
          onClose={() => setEditingWord(null)}
          onSwitchEditExisting={(existing) => setEditingWord(existing)}
          onSave={(wordObj, markUn) => {
            Sound.play('perfect');
            onUpsertCustomWord?.(wordObj);
            onSetWordsUnlearned?.([wordObj.id], markUn);
            setEditingWord(null);
          }}
          onSaveBulk={(list, markUn) => {
            Sound.play('perfect');
            onBulkAddCustomWords?.(list);
            if (markUn) {
              onSetWordsUnlearned?.(
                list.map((x) => x.id),
                true
              );
            }
            setEditingWord(null);
          }}
        />
      )}

      {auditModalOpen && (
        <PinyinAuditModal
          vocab={vocab}
          onApplyFix={(patched) => onUpsertCustomWord?.(patched)}
          onEditWord={(w) => setEditingWord(w)}
          onClose={() => setAuditModalOpen(false)}
        />
      )}
    </div>
  );
}
