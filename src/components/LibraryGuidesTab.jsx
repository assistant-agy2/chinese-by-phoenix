import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { createLessonFromTextAI, detectAiProvider, testAiKeyConnection } from '../lib/geminiClient';
import { Sound } from '../lib/pinyinUtils';
import { buildPairUrl, createPhoenixGist, decodeSecret } from '../lib/storageAndSync';
import { Btn, CARD, cx, Segmented } from './SharedUI';

export default function LibraryGuidesTab({
  guides = [],
  yangdexinPlaylist = [],
  onJumpToLessonVocab,
  sharedData,
  profilesMeta = [],
  syncCfg,
  syncStatus,
  syncMsg,
  onSaveCustomLessonAndVocab,
  onSaveGeminiSettings,
  onConnectGist,
  onSyncNow,
  onExportBackup,
  onImportBackup,
}) {
  const [subTab, setSubTab] = useState('videos'); // 'videos' | 'create' | 'guides' | 'settings'
  const [videoSearch, setVideoSearch] = useState('');
  const [openSecMap, setOpenSecMap] = useState({ 0: true, 1: true, 2: false });

  // AI Lesson Builder state
  const [rawTitle, setRawTitle] = useState('');
  const [rawHsk, setRawHsk] = useState(3);
  const [rawText, setRawText] = useState('');
  const [building, setBuilding] = useState(false);
  const [buildMsg, setBuildMsg] = useState('');

  // Guides state
  const [guideIdx, setGuideIdx] = useState(0);

  // Sync & Gemini Settings state
  const [ghToken, setGhToken] = useState(syncCfg?.token || '');
  const [ghGistId, setGhGistId] = useState(syncCfg?.gistId || '');
  const [gemKey, setGemKey] = useState(() => decodeSecret(sharedData?.geminiKeyEnc || ''));
  const [gemModel, setGemModel] = useState(sharedData?.geminiModel || 'gemini-2.5-flash');
  const [qrProfileId, setQrProfileId] = useState(1);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [creatingGist, setCreatingGist] = useState(false);
  const [copiedPair, setCopiedPair] = useState(false);
  const [testingKey, setTestingKey] = useState(false);
  const [testKeyStatus, setTestKeyStatus] = useState(null);

  useEffect(() => {
    setGhToken(syncCfg?.token || '');
    setGhGistId(syncCfg?.gistId || '');
  }, [syncCfg?.token, syncCfg?.gistId]);

  useEffect(() => {
    setGemKey(decodeSecret(sharedData?.geminiKeyEnc || ''));
    setGemModel(sharedData?.geminiModel || 'gemini-2.5-flash');
  }, [sharedData?.geminiKeyEnc, sharedData?.geminiModel]);

  useEffect(() => {
    if (!ghToken.trim() || !ghGistId.trim()) {
      setQrDataUrl('');
      return;
    }
    const url = buildPairUrl({ token: ghToken, gistId: ghGistId, profileId: qrProfileId });
    QRCode.toDataURL(url, { width: 210, margin: 1 })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [ghToken, ghGistId, qrProfileId]);

  const handleCreateLesson = async (e) => {
    e.preventDefault();
    setBuilding(true);
    setBuildMsg('');
    try {
      const apiKey = decodeSecret(sharedData?.geminiKeyEnc || '');
      const pack = await createLessonFromTextAI({
        rawText,
        title: rawTitle,
        hsk: rawHsk,
        apiKey,
        model: sharedData?.geminiModel || 'gemini-2.5-flash',
      });
      const newLesson = {
        id: `custom-ls-${Date.now()}`,
        hsk: pack.hsk,
        category: pack.category,
        title: pack.title,
        summary: pack.summary,
        sentences: pack.sentences,
        updatedAt: Date.now(),
      };
      onSaveCustomLessonAndVocab(newLesson, pack.extractedVocab || []);
      Sound.play('perfect');
      setRawText('');
      setRawTitle('');
      setBuildMsg(
        `🎉 Đã tạo bài "${newLesson.title}" (${newLesson.sentences.length} câu, ${pack.extractedVocab.length} từ mới)! Cả 3 người học đều có thể mở ở tab Nghe chép ngay.`
      );
    } catch (err) {
      setBuildMsg(`⚠️ ${err.message}`);
    } finally {
      setBuilding(false);
    }
  };

  const handleAutoCreateGist = async () => {
    if (!ghToken.trim()) return;
    setCreatingGist(true);
    try {
      const newId = await onConnectGist({ token: ghToken.trim(), gistId: '', createNew: true });
      if (newId) setGhGistId(newId);
      Sound.play('perfect');
    } finally {
      setCreatingGist(false);
    }
  };

  return (
    <div className="space-y-4 anim-fade-up">
      <div className={cx(CARD, 'p-3 sm:p-4 flex flex-wrap items-center justify-between gap-2')}>
        <Segmented
          value={subTab}
          onChange={setSubTab}
          options={[
            { value: 'videos', label: 'Video Bài 1–30', icon: 'fa-circle-play' },
            { value: 'create', label: 'Tạo bài 5s', icon: 'fa-plus-circle' },
            { value: 'guides', label: 'Cẩm nang', icon: 'fa-book-open' },
            { value: 'settings', label: 'Đồng bộ & AI', icon: 'fa-sliders' },
          ]}
        />
      </div>

      {/* ================= 0. YANGDEXIN VIDEO ROADMAP (BÀI 1–30) ================= */}
      {subTab === 'videos' && (
        <div className="space-y-3">
          <div className={cx(CARD, 'p-4 space-y-2.5')}>
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div>
                <h2 className="text-base sm:text-lg font-extrabold flex items-center gap-2">
                  <i className="fa-brands fa-youtube text-rose-500" />
                  <span>Lộ trình Video Giáo trình Hán Ngữ (Bài 1–30)</span>
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Xem giảng bài trên YouTube (kênh Yangdexin) rồi bấm <b>Từ Bài X</b> để nhảy thẳng sang Kho từ & Ôn tập đúng bài đang học!
                </p>
              </div>
              <a
                href="https://www.youtube.com/playlist?list=PLbGRE6dBnYmIqmsQO3u-7DJzwt7IC6X6W"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold px-3 py-1.5 transition shrink-0"
              >
                <i className="fa-brands fa-youtube" />
                <span>Mở trọn Playlist ↗</span>
              </a>
            </div>

            <div className="relative">
              <i className="fa-solid fa-magnifying-glass absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400" />
              <input
                type="text"
                value={videoSearch}
                onChange={(e) => setVideoSearch(e.target.value)}
                placeholder="Tìm nhanh bài học (VD: Bài 4, Pinyin, thanh 4, ăn uống)..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-8 pr-3 py-2 text-xs sm:text-sm"
              />
            </div>
          </div>

          {yangdexinPlaylist.map((sec, sIdx) => {
            const q = videoSearch.trim().toLowerCase();
            const items = q
              ? (sec.items || []).filter(
                  (it) =>
                    it.title.toLowerCase().includes(q) ||
                    (it.no || '').toLowerCase().includes(q)
                )
              : sec.items || [];
            if (q && items.length === 0) return null;
            const isOpen = q ? true : Boolean(openSecMap[sIdx]);

            return (
              <div key={sIdx} className={cx(CARD, 'overflow-hidden')}>
                <button
                  type="button"
                  onClick={() => setOpenSecMap((m) => ({ ...m, [sIdx]: !m[sIdx] }))}
                  className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 transition"
                >
                  <div className="min-w-0">
                    <div className="font-extrabold text-sm text-indigo-600 dark:text-indigo-300 truncate">
                      {sec.section}
                    </div>
                    <div className="text-[11px] text-slate-400">{items.length} video</div>
                  </div>
                  <i
                    className={cx(
                      'fa-solid fa-chevron-down text-xs text-slate-400 transition-transform shrink-0',
                      isOpen && 'rotate-180'
                    )}
                  />
                </button>

                {isOpen && (
                  <div className="divide-y divide-slate-200/70 dark:divide-slate-800 border-t border-slate-200/70 dark:border-slate-800">
                    {items.map((it, iIdx) => (
                      <div
                        key={it.vid || iIdx}
                        className="px-4 py-2.5 flex items-center justify-between gap-2.5 flex-wrap sm:flex-nowrap"
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-lg bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 shrink-0">
                            {it.no}
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100 truncate">
                              {it.title}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              <i className="fa-regular fa-clock mr-1" />
                              {it.dur}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {it.lesson > 0 && onJumpToLessonVocab && (
                            <button
                              type="button"
                              onClick={() => onJumpToLessonVocab(it.lesson <= 15 ? 1 : 2, it.lesson)}
                              className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold px-2.5 py-1.5 transition"
                            >
                              <i className="fa-solid fa-table-list" />
                              <span>Từ Bài {it.lesson}</span>
                            </button>
                          )}
                          <a
                            href={it.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-300 dark:border-rose-500/40 bg-rose-50/70 dark:bg-rose-500/10 text-rose-600 dark:text-rose-300 hover:bg-rose-600 hover:text-white text-[11px] font-bold px-2.5 py-1.5 transition"
                          >
                            <i className="fa-brands fa-youtube" />
                            <span>Xem ↗</span>
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* ================= 1. PASTE TEXT TO CREATE LESSON ================= */}
      {subTab === 'create' && (
        <div className={cx(CARD, 'p-5 sm:p-6 space-y-4')}>
          <div>
            <h2 className="text-lg font-extrabold">
              Tự thêm bài Nghe chép & Từ vựng bất kỳ trong 5 giây
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              Dán đoạn hội thoại, bài báo, lời bài hát hay đề thi tiếng Trung bất kỳ vào dưới đây. Hệ thống sẽ tự tách từng câu, gắn Pinyin, dịch tiếng Việt và rút ra từ mới kèm mẹo nhớ mặt chữ lưu chung cho cả 3 người học!
            </p>
          </div>

          <form onSubmit={handleCreateLesson} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={rawTitle}
                onChange={(e) => setRawTitle(e.target.value)}
                placeholder="Tiêu đề bài học (để trống AI tự đặt)..."
                className="sm:col-span-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-sm"
              />
              <select
                value={rawHsk}
                onChange={(e) => setRawHsk(Number(e.target.value))}
                className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-sm font-bold"
              >
                {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((l) => (
                  <option key={l} value={l}>
                    Xếp vào cấp HSK {l}
                  </option>
                ))}
              </select>
            </div>

            <textarea
              rows={5}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder="Ví dụ: 今天天气很好，我和朋友一起去公园散步。公园里有很多人在锻炼身体..."
              className="w-full rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-4 font-han text-base focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />

            <Btn type="submit" icon="fa-wand-magic-sparkles" disabled={building}>
              {building ? 'Đang tách câu, dịch nghĩa & rút từ vựng...' : 'Tạo bài học mới ngay'}
            </Btn>
          </form>

          {buildMsg && (
            <div className="rounded-xl bg-indigo-50 dark:bg-indigo-500/15 border border-indigo-200 dark:border-indigo-500/30 p-3.5 text-sm font-semibold">
              {buildMsg}
            </div>
          )}

          {(sharedData?.customLessons?.length > 0 || sharedData?.customVocab?.length > 0) && (
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500">
              Kho tự thêm hiện có: <b>{sharedData.customLessons?.length || 0}</b> bài nghe tự tạo &{' '}
              <b>{sharedData.customVocab?.length || 0}</b> từ vựng mở rộng (đồng bộ an toàn theo ID không bao giờ mất).
            </div>
          )}
        </div>
      )}

      {/* ================= 2. 100% VIETNAMESE STUDY GUIDES ================= */}
      {subTab === 'guides' && guides.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="space-y-2">
            {guides.map((g, idx) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setGuideIdx(idx)}
                className={cx(
                  'w-full text-left rounded-2xl border p-4 transition',
                  idx === guideIdx
                    ? 'border-indigo-600 bg-indigo-600 text-white shadow-md'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-indigo-400'
                )}
              >
                <div className={cx('text-[10px] font-bold uppercase', idx === guideIdx ? 'text-indigo-200' : 'text-indigo-500')}>
                  {g.type} · {g.readMin} phút đọc
                </div>
                <div className="font-extrabold text-sm mt-1 leading-snug">{g.title}</div>
              </button>
            ))}
          </div>

          <div className={cx(CARD, 'lg:col-span-2 p-5 sm:p-7 space-y-5')}>
            {(() => {
              const g = guides[guideIdx] || guides[0];
              return (
                <>
                  <div className="pb-4 border-b border-slate-200 dark:border-slate-800">
                    <span className="text-xs font-bold uppercase text-indigo-600 dark:text-indigo-400">
                      {g.type}
                    </span>
                    <h2 className="text-xl sm:text-2xl font-extrabold mt-1">{g.title}</h2>
                    <p className="text-sm text-slate-500 mt-1">{g.summary}</p>
                  </div>
                  <div className="space-y-4">
                    {g.sections.map((sec, i) => (
                      <div key={i} className="space-y-1.5">
                        <h3 className="font-bold text-base text-indigo-700 dark:text-indigo-300">{sec.h}</h3>
                        <p className="text-sm leading-relaxed whitespace-pre-line text-slate-700 dark:text-slate-300">
                          {sec.p}
                        </p>
                      </div>
                    ))}
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}

      {/* ================= 3. CLOUD SYNC (3 PROFILES) & GEMINI SETTINGS ================= */}
      {subTab === 'settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Gemini Free API Card */}
          <div className={cx(CARD, 'p-5 space-y-4')}>
            <div className="flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-xl bg-violet-600 text-white flex items-center justify-center">
                <i className="fa-solid fa-wand-magic-sparkles" />
              </span>
              <div>
                <h3 className="font-extrabold text-base">Khóa AI Chấm Bài Miễn Phí (Groq hoặc Gemini — 0đ)</h3>
                <p className="text-xs text-slate-500">
                  Tự động nhận diện cả <b>Groq (`gsk_...`)</b> lẫn <b>Google Gemini (`AIzaSy...`)</b> trong cùng 1 ô · Lưu kín qua Secret Gist cho cả 3 người!
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <div className="flex flex-wrap justify-between gap-1 text-xs">
                  <span className="font-semibold text-slate-500">
                    Dán khóa Groq (`gsk_...`) hoặc Gemini (`AIzaSy...`)
                  </span>
                  <span className="flex gap-2">
                    <a
                      href="https://console.groq.com/keys"
                      target="_blank"
                      rel="noreferrer"
                      className="text-emerald-600 dark:text-emerald-400 font-bold hover:underline"
                    >
                      Lấy khóa Groq Free (15s) ↗
                    </a>
                    <span>·</span>
                    <a
                      href="https://aistudio.google.com/apikey"
                      target="_blank"
                      rel="noreferrer"
                      className="text-indigo-600 dark:text-indigo-400 font-semibold hover:underline"
                    >
                      AI Studio ↗
                    </a>
                  </span>
                </div>
                <input
                  type="password"
                  value={gemKey}
                  onChange={(e) => {
                    setGemKey(e.target.value);
                    setTestKeyStatus(null);
                  }}
                  placeholder="Dán mã gsk_... (Groq) hoặc AIzaSy... (Gemini) vào đây"
                  className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-sm font-mono"
                />
                {gemKey.trim() && (
                  <div className="mt-1 text-[11px] text-slate-500">
                    Đã nhận diện định dạng:{' '}
                    <b className="text-indigo-600 dark:text-indigo-300">
                      {detectAiProvider(gemKey) === 'groq'
                        ? 'Groq Cloud AI (Tự chọn Qwen / GPT-OSS / Llama mới nhất)'
                        : detectAiProvider(gemKey) === 'openrouter'
                        ? 'OpenRouter Free AI'
                        : 'Google Gemini API'}
                    </b>
                  </div>
                )}
              </div>

              {detectAiProvider(gemKey) === 'gemini' && (
                <div>
                  <label className="text-xs font-semibold text-slate-500">Model Gemini ưu tiên</label>
                  <select
                    value={gemModel}
                    onChange={(e) => setGemModel(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-sm font-semibold"
                  >
                    <option value="gemini-2.5-flash">gemini-2.5-flash (Khuyên dùng)</option>
                    <option value="gemini-2.5-flash-lite">gemini-2.5-flash-lite (Hạn mức cao nhất)</option>
                    <option value="gemini-2.0-flash">gemini-2.0-flash (Dự phòng)</option>
                  </select>
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <Btn
                  icon="fa-floppy-disk"
                  onClick={() => {
                    onSaveGeminiSettings(gemKey.trim(), gemModel);
                    Sound.play('correct');
                  }}
                >
                  Lưu khóa AI
                </Btn>
                <Btn
                  variant="soft"
                  icon="fa-plug-circle-check"
                  disabled={testingKey || !gemKey.trim()}
                  onClick={async () => {
                    setTestingKey(true);
                    setTestKeyStatus(null);
                    try {
                      const r = await testAiKeyConnection(gemKey.trim(), gemModel);
                      onSaveGeminiSettings(gemKey.trim(), gemModel);
                      Sound.play('perfect');
                      setTestKeyStatus({
                        ok: true,
                        text: `✅ ${r.provider} kết nối thành công trong ${r.ms}ms! Đã tự động lưu khóa.`,
                      });
                    } catch (err) {
                      Sound.play('wrong');
                      setTestKeyStatus({ ok: false, text: `❌ ${err.message}` });
                    } finally {
                      setTestingKey(false);
                    }
                  }}
                >
                  {testingKey ? 'Đang kiểm tra...' : 'Kiểm tra kết nối Khóa AI'}
                </Btn>
              </div>

              {testKeyStatus && (
                <div
                  className={cx(
                    'rounded-xl p-3 text-xs font-semibold',
                    testKeyStatus.ok
                      ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-500/30'
                      : 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-200 border border-rose-200 dark:border-rose-500/30'
                  )}
                >
                  {testKeyStatus.text}
                </div>
              )}
            </div>

            {/* Backup JSON */}
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
              <div className="text-xs font-bold text-slate-500">Sao lưu / Khôi phục tệp JSON thủ công</div>
              <div className="flex flex-wrap gap-2">
                <Btn variant="outline" icon="fa-download" onClick={onExportBackup}>
                  Xuất file sao lưu (.json)
                </Btn>
                <label className="cursor-pointer inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-sm font-semibold hover:bg-slate-100 dark:hover:bg-slate-800">
                  <i className="fa-solid fa-upload" />
                  <span>Nhập file (.json)</span>
                  <input
                    type="file"
                    accept=".json"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) onImportBackup(f);
                    }}
                  />
                </label>
              </div>
            </div>
          </div>

          {/* GitHub Secret Gist 3-Profile Sync Card */}
          <div className={cx(CARD, 'p-5 space-y-4')}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
                  <i className="fa-brands fa-github text-lg" />
                </span>
                <div>
                  <h3 className="font-extrabold text-base">Đồng bộ 1 Secret Gist (Tách 3 Hồ sơ)</h3>
                  <p className="text-xs text-slate-500">
                    Tự tách `profile_1/2/3.json` riêng biệt — 3 người học cùng lúc không bao giờ đè dữ liệu.
                  </p>
                </div>
              </div>
              <span
                className={cx(
                  'text-[11px] font-bold px-2.5 py-1 rounded-full',
                  syncCfg?.gistId
                    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                    : 'bg-slate-100 text-slate-500 dark:bg-slate-800'
                )}
              >
                {syncStatus === 'syncing' ? 'Đang đồng bộ...' : syncCfg?.gistId ? 'Đã kết nối' : 'Chưa kết nối'}
              </span>
            </div>

            <div className="space-y-3">
              <div>
                <div className="flex justify-between text-xs">
                  <span className="font-semibold text-slate-500">GitHub Personal Token (chỉ cần quyền `gist`)</span>
                  <a
                    href="https://github.com/settings/tokens/new?scopes=gist&description=ChineseByPhoenix"
                    target="_blank"
                    rel="noreferrer"
                    className="text-indigo-600 dark:text-indigo-400 font-semibold hover:underline"
                  >
                    Tạo Token nhanh ↗
                  </a>
                </div>
                <input
                  type="password"
                  value={ghToken}
                  onChange={(e) => setGhToken(e.target.value)}
                  placeholder="ghp_xxxxxxxxxxxxxxxxxxxx"
                  className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-sm font-mono"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-500">
                  Gist ID (Để trống và bấm "Tạo Gist Mới" nếu kết nối lần đầu)
                </label>
                <input
                  type="text"
                  value={ghGistId}
                  onChange={(e) => setGhGistId(e.target.value)}
                  placeholder="Tự động điền sau khi tạo Gist..."
                  className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-sm font-mono"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                {!ghGistId.trim() ? (
                  <Btn
                    icon="fa-cloud-arrow-up"
                    disabled={!ghToken.trim() || creatingGist}
                    onClick={handleAutoCreateGist}
                  >
                    {creatingGist ? 'Đang khởi tạo 4 file Gist...' : 'Tạo Secret Gist mới tự động'}
                  </Btn>
                ) : (
                  <>
                    <Btn
                      icon="fa-link"
                      onClick={() => onConnectGist({ token: ghToken.trim(), gistId: ghGistId.trim(), createNew: false })}
                    >
                      Lưu & Đồng bộ ngay
                    </Btn>
                    <Btn variant="soft" icon="fa-rotate" onClick={onSyncNow}>
                      Đồng bộ thủ công
                    </Btn>
                  </>
                )}
              </div>

              {syncMsg && <div className="text-xs font-semibold text-indigo-600 dark:text-indigo-300">{syncMsg}</div>}
            </div>

            {/* QR Code Pairing per User 1, 2, 3 */}
            {ghToken.trim() && ghGistId.trim() && (
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="text-xs font-extrabold uppercase text-indigo-600 dark:text-indigo-400">
                    Quét QR ghép đôi Điện thoại theo từng người:
                  </span>
                  <div className="flex gap-1">
                    {profilesMeta.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setQrProfileId(p.id)}
                        className={cx(
                          'px-2.5 py-1 rounded-lg text-xs font-bold transition',
                          qrProfileId === p.id
                            ? 'bg-indigo-600 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        )}
                      >
                        {p.avatar} {p.name}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row items-center gap-4 bg-slate-50 dark:bg-slate-800/60 rounded-2xl p-3.5">
                  {qrDataUrl && (
                    <img
                      src={qrDataUrl}
                      alt="Pair QR"
                      className="w-36 h-36 rounded-xl bg-white p-1.5 shadow-sm shrink-0"
                    />
                  )}
                  <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
                    <div>
                      Đưa camera iPhone/Android của <b>{profilesMeta.find((x) => x.id === qrProfileId)?.name}</b> quét mã này — máy sẽ tự mở thẳng hồ sơ riêng và nhận luôn cả khóa Gemini AI!
                    </div>
                    <Btn
                      variant="outline"
                      icon={copiedPair ? 'fa-check' : 'fa-copy'}
                      onClick={() => {
                        const url = buildPairUrl({ token: ghToken, gistId: ghGistId, profileId: qrProfileId });
                        navigator.clipboard.writeText(url);
                        setCopiedPair(true);
                        setTimeout(() => setCopiedPair(false), 2000);
                      }}
                    >
                      {copiedPair ? 'Đã chép Link ghép đôi!' : 'Copy Link ghép đôi gửi Zalo/Messenger'}
                    </Btn>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
