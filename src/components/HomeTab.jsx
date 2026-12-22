import React, { useState } from 'react';
import { computeStudyStats, formatDurationVi } from '../lib/storageAndSync';
import {
  Btn,
  CARD,
  cx,
  HskStepperPicker,
  LevelChangeConfirmBanner,
  SpeakButton,
} from './SharedUI';

/**
 * Mobile-First Clean Home Screen:
 *  - Compact Profile + Tight HSK Picker + Test 2p
 *  - 1-Line Collapsible Study Time Strip
 *  - Prominent 2-Card Action Row: [Ôn tập tổng hợp 12 câu] & [Giao tiếp 5 chủ đề]
 *  - Clean 2x2 Core Modules Grid (Nghe & Nói, Từ & Mặt chữ, Đặt câu AI, Kho & Cẩm nang)
 */
export default function HomeTab({
  activeProfileMeta,
  isGuest = false,
  profileData,
  levelMasteryPct = 0,
  suggestedAutoHsk = 0,
  dueReviewCount = 0,
  onChangeTargetHsk,
  onChangeDailyGoal,
  onDismissSuggestedHsk,
  onOpenPlacementTest,
  onOpenMixedReview12,
  onOpenTopicSpeaking,
  onStartDailyReview,
  onNavigate,
  onOpenProfileModal,
  onInspectChar,
  onRemoveWeakWord,
}) {
  const [statsExpanded, setStatsExpanded] = useState(false);

  const targetHsk = profileData?.targetHsk || 1;
  const vocabProg = profileData?.vocabProgress || {};
  const masteredCount = Object.values(vocabProg).filter((p) => (p?.level || 0) >= 3 || p?.graduated).length;
  const learningCount = Object.keys(vocabProg).length;
  const dictCount = Object.keys(profileData?.dictationDone || {}).length;
  const writeCount = Object.keys(profileData?.writingDone || {}).length;
  const topicCount = Object.keys(profileData?.topicDone || {}).length;
  const totalHistoryCount = learningCount + dictCount + writeCount + topicCount;
  const weakWords = profileData?.weakWords || [];
  const streak = profileData?.streak?.count || 0;
  const lastTest = (profileData?.placementHistory || [])
    .slice()
    .sort((a, b) => (b.takenAt || 0) - (a.takenAt || 0))[0];

  const stats = computeStudyStats(profileData?.studyLog || {}, profileData?.dailyGoalMinutes || 20);
  const maxBarMin = Math.max(stats.dailyGoalMinutes, ...stats.last7Days.map((d) => d.minutes), 10);

  const skillTotal =
    (stats.skillSec.listen || 0) + (stats.skillSec.vocab || 0) + (stats.skillSec.sentence || 0);
  const pct = (v) => (skillTotal > 0 ? Math.round((v / skillTotal) * 100) : 0);

  const MODULES = [
    {
      onClick: () => onNavigate('listen'),
      icon: 'fa-headphones-simple',
      color: 'bg-indigo-600 text-white',
      shortTitle: 'Nghe & Nói',
      shortSub: 'Nghe chép · Luyện nói',
      badge: 'Nghe & Phát âm',
      title: 'Nghe chép chính tả & Luyện nói',
      desc: 'Nghe toàn bài & từng câu, gõ Chữ Hán hoặc Pinyin số, thu âm phát nối tiếp đối chiếu giọng.',
    },
    {
      onClick: () => onNavigate('vocab'),
      icon: 'fa-cubes',
      color: 'bg-emerald-600 text-white',
      shortTitle: 'Từ & Mặt chữ',
      shortSub: dueReviewCount > 0 ? `🔔 ${dueReviewCount} từ đến hạn` : 'Ôn 3 kiểu · Kho từ · Viết nét',
      highlightBadge: dueReviewCount > 0 ? `${dueReviewCount} từ` : '',
      badge: 'Nhớ sâu mặt chữ',
      title: 'Từ vựng HSK 1–9 & Đặc trị Mặt chữ',
      desc: 'Ôn tập chủ động 3 kiểu không lộ gợi ý, Kho từ ẩn/hiện cột, Họ chữ (1 nhớ 5), Ghép Lego & Viết nét.',
    },
    {
      onClick: () => onNavigate('sentence'),
      icon: 'fa-wand-magic-sparkles',
      color: 'bg-violet-600 text-white',
      shortTitle: 'Đặt câu AI',
      shortSub: 'Chấm 0s + AI sửa câu',
      badge: 'Luyện ngữ pháp',
      title: 'Luyện viết Dựng câu thông minh',
      desc: 'Dựng câu từ tiếng Việt theo ngữ pháp HSK; chấm 0 giây đáp án chuẩn & gọi AI sửa câu tự nhiên.',
    },
    {
      onClick: () => onNavigate('library'),
      icon: 'fa-book-open-reader',
      color: 'bg-amber-500 text-white',
      shortTitle: 'Kho & Cẩm nang',
      shortSub: 'Tạo bài 5s · Đồng bộ QR',
      badge: 'Tự học & Đồng bộ',
      title: 'Tạo bài học 5s, Cẩm nang & Đồng bộ',
      desc: 'Dán văn bản tiếng Trung tạo bài mới tức thì, đọc Cẩm nang HSK 3.0 & quét QR đồng bộ 3 người.',
    },
  ];

  return (
    <div className="space-y-3 anim-fade-up">
      {suggestedAutoHsk > 0 && (
        <LevelChangeConfirmBanner
          currentHsk={targetHsk}
          suggestedHsk={suggestedAutoHsk}
          reason={`Chúc mừng! Bạn đã nắm vững ${levelMasteryPct}% trọng tâm HSK ${targetHsk}.`}
          onAccept={() => onChangeTargetHsk(suggestedAutoHsk)}
          onDecline={() => onDismissSuggestedHsk?.(suggestedAutoHsk)}
        />
      )}

      {/* 1. Compact Indigo-Slate Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl sm:rounded-3xl bg-gradient-to-br from-indigo-600 via-indigo-700 to-slate-900 text-white p-3.5 sm:p-4 shadow-lg shadow-indigo-600/15">
        <div className="absolute -right-5 -bottom-8 font-han text-[104px] font-bold text-white/5 select-none pointer-events-none">
          凤
        </div>

        <div className="flex items-center justify-between gap-2 relative z-10 flex-wrap">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onOpenProfileModal}
              title="Đổi người học / Guest / Xóa & Khôi phục dữ liệu"
              className={cx(
                'w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-gradient-to-br flex items-center justify-center text-xl shadow-md ring-2 ring-white/25 shrink-0 hover:scale-105 transition',
                isGuest ? 'from-slate-500 to-slate-700' : activeProfileMeta?.color || 'from-indigo-500 to-violet-600'
              )}
            >
              {isGuest ? '👤' : activeProfileMeta?.avatar || '🔥'}
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h1 className="text-base sm:text-lg font-extrabold truncate">
                  {isGuest ? 'Guest (Học thử)' : `Chào ${activeProfileMeta?.name || 'User 1'}!`}
                </h1>
                <button
                  type="button"
                  onClick={onOpenProfileModal}
                  className="text-[10px] bg-white/15 hover:bg-white/25 px-2 py-0.5 rounded-full font-semibold transition shrink-0"
                >
                  Đổi <i className="fa-solid fa-repeat ml-0.5 text-[9px]" />
                </button>
              </div>
              {isGuest && (
                <div className="text-[10px] text-amber-200">Không lưu dữ liệu</div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <HskStepperPicker value={targetHsk} onChange={onChangeTargetHsk} variant="hero" />

            <button
              type="button"
              onClick={onOpenPlacementTest}
              className="inline-flex items-center gap-1 rounded-lg bg-white/15 hover:bg-white/25 border border-white/20 px-2 py-1 text-[11px] font-bold text-white transition"
            >
              <i className="fa-solid fa-compass-drafting text-amber-300 text-[10px]" />
              <span>{lastTest ? `Test (HSK ${lastTest.recommendedHsk})` : 'Test 2p'}</span>
            </button>

            <div className="inline-flex items-center gap-1 bg-white/10 rounded-lg px-2 py-1 border border-white/15 text-xs font-extrabold">
              <i className="fa-solid fa-fire text-amber-400" />
              <span>{streak}d</span>
            </div>
          </div>
        </div>

        <div className="mt-2.5 pt-2 border-t border-white/15 flex items-center justify-between gap-2 flex-wrap text-[11px] sm:text-xs relative z-10">
          <div className="flex items-center gap-2.5 sm:gap-3.5 flex-wrap">
            <span>
              Độ chín HSK {targetHsk}: <b className="text-emerald-300">{levelMasteryPct}%</b>
            </span>
            <span className="text-white/30">·</span>
            <span>
              Đã thuộc: <b>{masteredCount}</b>/{learningCount}
            </span>
            <span className="text-white/30">·</span>
            <span>
              Nghe & Nói: <b>{dictCount + topicCount}</b> · Câu: <b>{writeCount}</b>
            </span>
          </div>
        </div>
      </div>

      {/* 2. Slim 1-Row Study Time Strip */}
      <div className={cx(CARD, 'px-3.5 py-2.5')}>
        <div
          onClick={() => setStatsExpanded((v) => !v)}
          className="flex items-center justify-between gap-2 cursor-pointer select-none flex-wrap"
        >
          <div className="flex items-center gap-2 min-w-0 flex-wrap text-xs">
            <span className="w-6 h-6 rounded-lg bg-indigo-500/15 text-indigo-400 inline-flex items-center justify-center shrink-0">
              <i className="fa-solid fa-clock text-[11px]" />
            </span>
            <span className="font-bold">Giờ học:</span>
            <span>
              Nay <b className="text-indigo-400">{formatDurationVi(stats.todaySec)}</b>
              <span className="text-slate-400 text-[11px]">/{stats.dailyGoalMinutes}p</span>
            </span>
            <span className="text-slate-600">·</span>
            <span>
              Lũy kế <b>{formatDurationVi(stats.cumulativeSec)}</b>
            </span>
            <span className="text-slate-600 hidden sm:inline">·</span>
            <span className="hidden sm:inline">
              TB <b className="text-emerald-400">{stats.avgActiveDayMin}p/ngày</b>
            </span>
          </div>

          <span className="text-[11px] font-semibold text-indigo-400 inline-flex items-center gap-1 shrink-0">
            <span>{statsExpanded ? 'Thu gọn' : 'Chi tiết'}</span>
            <i className={cx('fa-solid text-[10px]', statsExpanded ? 'fa-chevron-up' : 'fa-chevron-down')} />
          </span>
        </div>

        {statsExpanded && (
          <div className="mt-2.5 pt-2.5 border-t border-slate-200 dark:border-slate-800 space-y-2.5 anim-fade-up">
            <div className="flex items-center justify-between text-xs flex-wrap gap-2">
              <span className="text-slate-400">
                TB ngày có học: <b className="text-emerald-400">{stats.avgActiveDayMin}p</b> · TB 7 ngày:{' '}
                <b>{stats.avgLast7Min}p</b>
              </span>
              <div className="inline-flex items-center gap-1.5">
                <span className="text-slate-400">Mục tiêu/ngày:</span>
                <select
                  value={stats.dailyGoalMinutes}
                  onChange={(e) => onChangeDailyGoal?.(Number(e.target.value))}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-0.5 text-xs font-bold text-indigo-400"
                >
                  {[10, 15, 20, 30, 45, 60].map((m) => (
                    <option key={m} value={m}>
                      {m} phút
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 items-center">
              <div className="sm:col-span-3 grid grid-cols-7 gap-1 items-end h-14 px-2 py-1 rounded-xl bg-slate-50 dark:bg-slate-800/40">
                {stats.last7Days.map((d) => {
                  const hPct =
                    d.minutes > 0 ? Math.max(14, Math.min(100, Math.round((d.minutes / maxBarMin) * 100))) : 5;
                  return (
                    <div key={d.dateKey} className="flex flex-col items-center justify-end h-full gap-0.5">
                      <div className="w-full flex-1 flex items-end justify-center">
                        <div
                          style={{ height: `${hPct}%` }}
                          className={cx(
                            'w-full max-w-[16px] rounded-t',
                            d.minutes >= stats.dailyGoalMinutes
                              ? 'bg-emerald-500'
                              : d.isToday
                              ? 'bg-indigo-500'
                              : d.sec > 0
                              ? 'bg-indigo-400/70'
                              : 'bg-slate-300 dark:bg-slate-700'
                          )}
                        />
                      </div>
                      <span className="text-[9px] font-semibold text-slate-400">{d.label}</span>
                    </div>
                  );
                })}
              </div>

              <div className="sm:col-span-2 flex sm:flex-col justify-between gap-1.5 text-[11px]">
                <span>
                  🎧 Nghe & Nói: <b>{pct(stats.skillSec.listen)}%</b>
                </span>
                <span>
                  🧩 Từ & Chữ: <b>{pct(stats.skillSec.vocab)}%</b>
                </span>
                <span>
                  ✨ Đặt câu: <b>{pct(stats.skillSec.sentence)}%</b>
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 3. Quick Focus Bar on Home: [Ôn tập tổng hợp 12 câu] + [Giao tiếp 5 chủ đề] */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5">
        <button
          type="button"
          onClick={onOpenMixedReview12}
          className="rounded-2xl p-3.5 sm:p-4 text-left bg-gradient-to-br from-emerald-600 to-teal-700 text-white shadow-md shadow-emerald-900/20 hover:brightness-105 active:scale-[0.99] transition flex items-start gap-3"
        >
          <span className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center text-lg shrink-0">
            <i className="fa-solid fa-bolt" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-1">
              <span className="font-extrabold text-xs sm:text-base truncate">Ôn tập 12 câu</span>
              {totalHistoryCount > 0 && (
                <span className="text-[10px] font-bold bg-white/20 px-1.5 py-0.5 rounded-full shrink-0 hidden sm:inline">
                  Tổng hợp
                </span>
              )}
            </div>
            <p className="text-[11px] sm:text-xs text-emerald-100 mt-0.5 line-clamp-2 leading-snug">
              Ra đề ngẫu nhiên 12 câu từ Từ vựng, Nghe & Nói, Viết câu vừa học.
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={onOpenTopicSpeaking}
          className="rounded-2xl p-3.5 sm:p-4 text-left bg-gradient-to-br from-sky-600 to-indigo-700 text-white shadow-md shadow-indigo-900/20 hover:brightness-105 active:scale-[0.99] transition flex items-start gap-3"
        >
          <span className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center text-lg shrink-0">
            <i className="fa-solid fa-comments" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-1">
              <span className="font-extrabold text-xs sm:text-base truncate">Giao tiếp chủ đề</span>
              <span className="text-[10px] font-bold bg-white/20 px-1.5 py-0.5 rounded-full shrink-0 hidden sm:inline">
                5 chủ đề
              </span>
            </div>
            <p className="text-[11px] sm:text-xs text-sky-100 mt-0.5 line-clamp-2 leading-snug">
              Du lịch · Ăn uống · Nhà ở · Sức khỏe & Tài chính · Xã hội.
            </p>
          </div>
        </button>
      </div>

      {/* 4. Core 4 Modules Grid (2x2 clean layout on both Mobile & Desktop) */}
      <div className="grid grid-cols-2 md:grid-cols-2 gap-2.5 sm:gap-3.5">
        {MODULES.map((m, idx) => (
          <div
            key={idx}
            onClick={m.onClick}
            className={cx(
              CARD,
              'p-3.5 sm:p-4 cursor-pointer group hover:border-indigo-400 dark:hover:border-indigo-500/60 hover:shadow-md transition flex flex-col sm:flex-row items-start gap-2.5 sm:gap-3.5 relative'
            )}
          >
            {m.highlightBadge && (
              <span className="absolute top-2.5 right-2.5 rounded-full bg-amber-500 text-white text-[10px] font-extrabold px-2 py-0.5 shadow-sm">
                {m.highlightBadge}
              </span>
            )}
            <div
              className={cx(
                'w-10 h-10 sm:w-11 sm:h-11 rounded-2xl flex items-center justify-center text-base sm:text-lg shrink-0 shadow-sm',
                m.color
              )}
            >
              <i className={cx('fa-solid', m.icon)} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="hidden sm:flex items-center gap-2">
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                  {m.badge}
                </span>
              </div>
              <h3 className="font-extrabold text-sm sm:hidden group-hover:text-indigo-500 transition truncate">
                {m.shortTitle}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 sm:hidden truncate mt-0.5">
                {m.shortSub}
              </p>

              <h3 className="hidden sm:block font-extrabold text-sm sm:text-base mt-1 group-hover:text-indigo-400 transition">
                {m.title}
              </h3>
              <p className="hidden sm:block text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                {m.desc}
              </p>
            </div>
            <i className="hidden sm:block fa-solid fa-chevron-right text-slate-400 group-hover:text-indigo-400 transition mt-2 text-xs" />
          </div>
        ))}
      </div>

      {/* 5. Compact Weak Words Notebook */}
      {weakWords.length > 0 && (
        <div className={cx(CARD, 'p-3.5')}>
          <div className="flex items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-bold">
              <i className="fa-solid fa-bookmark text-amber-500" />
              <span>Sổ tay chữ khó ({weakWords.length})</span>
            </div>
            <Btn variant="soft" icon="fa-cubes" className="text-xs py-1 px-2.5" onClick={onStartDailyReview}>
              Ôn ngay
            </Btn>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {weakWords.map((item) => (
              <div
                key={item.id}
                onClick={() => onInspectChar(item.hanzi)}
                className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl border border-amber-200 dark:border-amber-500/30 bg-amber-50/60 dark:bg-amber-500/10 px-2.5 py-1 hover:border-amber-400 transition"
              >
                <span className="font-han text-base font-bold">{item.hanzi}</span>
                <span className="text-xs text-indigo-400 font-semibold">{item.pinyin}</span>
                <SpeakButton text={item.hanzi} size="sm" />
                <button
                  type="button"
                  title="Đã thuộc — xóa khỏi sổ tay"
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemoveWeakWord(item.id);
                  }}
                  className="text-slate-400 hover:text-rose-500 text-xs"
                >
                  <i className="fa-solid fa-check" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
