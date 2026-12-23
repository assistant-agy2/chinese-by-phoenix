import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import HomeMixedReviewModal from './components/HomeMixedReviewModal';
import HomeTab from './components/HomeTab';
import LibraryGuidesTab from './components/LibraryGuidesTab';
import ListenSpeakTab from './components/ListenSpeakTab';
import PlacementTestModal from './components/PlacementTestModal';
import SentenceAiTab from './components/SentenceAiTab';
import { CharInspectorModal, cx, ProfilePickerModal } from './components/SharedUI';
import VocabHanziTab from './components/VocabHanziTab';
import {
  loadConfusablePairs,
  loadGuides,
  loadHanziDecomp,
  loadHanziFamilies,
  loadHskPack,
  loadListeningLessons,
  loadMultipleHskPacks,
  loadPinyinDrills,
  loadTopicSpeaking,
  loadVocabLookup,
  loadWritingPrompts,
  loadYangdexinPlaylist,
} from './lib/dataLoader';
import { fireConfetti, getAutoPinyin, Sound } from './lib/pinyinUtils';
import {
  addStudySecondsToLog,
  buildDueReviewQueue,
  computeUpdatedWordProgress,
  consumePairUrlFromHash,
  createPhoenixGist,
  decodeSecret,
  encodeSecret,
  idbGet,
  idbSet,
  makeEmptyProfileData,
  makeEmptySharedData,
  mergeById,
  syncWithGist,
  touchDailyStreak,
} from './lib/storageAndSync';

const ACTIVE_IDLE_THRESHOLD_MS = 90 * 1000;
const TIMER_TICK_SEC = 5;

export default function App() {
  // Default to Dark Mode!
  const [dark, setDark] = useState(() => {
    const saved = localStorage.getItem('phoenix-theme');
    return !saved || saved === 'dark';
  });
  const [kaitiFont, setKaitiFont] = useState(() => localStorage.getItem('phoenix-han-font') === 'kaiti');
  const [activeTab, setActiveTab] = useState('home'); // 'home' | 'listen' | 'vocab' | 'sentence' | 'library'
  const [listenInitSubMode, setListenInitSubMode] = useState('');

  // Profiles & Guest Mode
  const [activeProfileId, setActiveProfileId] = useState(() => Number(localStorage.getItem('phoenix-profile-id')) || 0);
  const [isGuest, setIsGuest] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [backupMap, setBackupMap] = useState({}); // { 1: snap, 2: snap, 3: snap }
  const [placementModalOpen, setPlacementModalOpen] = useState(false);
  const [mixedReviewModalOpen, setMixedReviewModalOpen] = useState(false);
  const [forceReviewSignal, setForceReviewSignal] = useState(0);
  const [externalLessonSignal, setExternalLessonSignal] = useState(null);
  const [jumpSpeakWordSignal, setJumpSpeakWordSignal] = useState(null);

  const [sharedData, setSharedData] = useState(makeEmptySharedData);
  const [profileData, setProfileData] = useState(() => makeEmptyProfileData(1));
  const [syncCfg, setSyncCfg] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('phoenix-sync-cfg') || '{}');
    } catch {
      return {};
    }
  });
  const [syncStatus, setSyncStatus] = useState('idle');
  const [syncMsg, setSyncMsg] = useState('');
  const [dirtySync, setDirtySync] = useState(false);

  // Static Curriculum State
  const [hskVocab, setHskVocab] = useState([]);
  const [allBaseVocab, setAllBaseVocab] = useState([]);
  const [vocabLookup, setVocabLookup] = useState({});
  const [pinyinDrills, setPinyinDrills] = useState({ groups: [] });
  const [yangdexinPlaylist, setYangdexinPlaylist] = useState([]);
  const [decomp, setDecomp] = useState(null);
  const [families, setFamilies] = useState([]);
  const [confusables, setConfusables] = useState([]);
  const [baseLessons, setBaseLessons] = useState([]);
  const [topicCatalog, setTopicCatalog] = useState([]);
  const [writingPrompts, setWritingPrompts] = useState([]);
  const [guides, setGuides] = useState([]);

  // Character Breakdown Modal
  const [inspectTarget, setInspectTarget] = useState('');

  const syncTimerRef = useRef(null);
  const lastActivityRef = useRef(Date.now());
  const activeTabRef = useRef(activeTab);
  const activeProfileIdRef = useRef(activeProfileId);
  const isGuestRef = useRef(isGuest);

  useEffect(() => {
    activeTabRef.current = activeTab;
  }, [activeTab]);

  useEffect(() => {
    activeProfileIdRef.current = activeProfileId;
  }, [activeProfileId]);

  useEffect(() => {
    isGuestRef.current = isGuest;
  }, [isGuest]);

  // Dark Mode Default Toggle
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem('phoenix-theme', dark ? 'dark' : 'light');
  }, [dark]);

  // Kaiti Font Toggle
  useEffect(() => {
    document.documentElement.classList.toggle('han-kaiti', kaitiFont);
    localStorage.setItem('phoenix-han-font', kaitiFont ? 'kaiti' : 'sans');
  }, [kaitiFont]);

  const refreshBackupMap = useCallback(async () => {
    const [b1, b2, b3] = await Promise.all([
      idbGet('backup_profile_1', null),
      idbGet('backup_profile_2', null),
      idbGet('backup_profile_3', null),
    ]);
    setBackupMap({ 1: b1, 2: b2, 3: b3 });
  }, []);

  useEffect(() => {
    if (profileModalOpen) refreshBackupMap();
  }, [profileModalOpen, refreshBackupMap]);

  // Smart Active Study Timer
  useEffect(() => {
    const markActive = () => {
      lastActivityRef.current = Date.now();
    };
    const events = ['pointerdown', 'keydown', 'touchstart', 'scroll'];
    events.forEach((ev) => window.addEventListener(ev, markActive, { passive: true }));

    const interval = setInterval(() => {
      const pid = activeProfileIdRef.current;
      const guest = isGuestRef.current;
      if ((!pid && !guest) || document.hidden) return;
      if (Date.now() - lastActivityRef.current > ACTIVE_IDLE_THRESHOLD_MS) return;

      setProfileData((prev) => {
        const nextLog = addStudySecondsToLog(prev.studyLog || {}, TIMER_TICK_SEC, activeTabRef.current);
        const stamped = {
          ...prev,
          studyLog: nextLog,
          streak: touchDailyStreak(prev.streak),
          updatedAt: Date.now(),
        };
        if (!guest && pid) {
          idbSet(`profile_${pid}`, stamped);
        }
        return stamped;
      });
      if (!guest && pid) {
        setDirtySync(true);
      }
    }, TIMER_TICK_SEC * 1000);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, markActive));
      clearInterval(interval);
    };
  }, []);

  // Initial Load
  useEffect(() => {
    (async () => {
      const pair = consumePairUrlFromHash();
      const savedShared = await idbGet('shared_custom', makeEmptySharedData());
      setSharedData(savedShared);
      await refreshBackupMap();

      let pid = activeProfileId;
      if (pair) {
        const nextCfg = { token: pair.token, gistId: pair.gistId };
        setSyncCfg(nextCfg);
        localStorage.setItem('phoenix-sync-cfg', JSON.stringify(nextCfg));
        pid = pair.profileId;
        setActiveProfileId(pid);
        setIsGuest(false);
        localStorage.setItem('phoenix-profile-id', String(pid));
      } else if (!pid) {
        setProfileModalOpen(true);
        pid = 1;
      } else {
        const meta = (savedShared?.profilesMeta || []).find((m) => m.id === pid);
        if (meta?.pin) {
          setProfileModalOpen(true);
        }
      }

      const savedProf = await idbGet(`profile_${pid}`, makeEmptyProfileData(pid));
      setProfileData(savedProf);

      const [dc, fams, confs, lss, tps, wps, gds, vLookup, pDrills, yPlaylist, allHsk] = await Promise.all([
        loadHanziDecomp(),
        loadHanziFamilies(),
        loadConfusablePairs(),
        loadListeningLessons(),
        loadTopicSpeaking(),
        loadWritingPrompts(),
        loadGuides(),
        loadVocabLookup(),
        loadPinyinDrills(),
        loadYangdexinPlaylist(),
        loadMultipleHskPacks([1, 2, 3, 4, 5, 6, 7, 8, 9]),
      ]);
      setDecomp(dc);
      setFamilies(fams);
      setConfusables(confs);
      setBaseLessons(lss);
      setTopicCatalog(tps);
      setWritingPrompts(wps);
      setGuides(gds);
      setVocabLookup(vLookup || {});
      setPinyinDrills(pDrills || { groups: [] });
      setYangdexinPlaylist(yPlaylist || []);
      setAllBaseVocab(allHsk || []);

      const cfgToUse = pair ? { token: pair.token, gistId: pair.gistId } : syncCfg;
      if (cfgToUse?.token && cfgToUse?.gistId) {
        try {
          setSyncStatus('syncing');
          const { mergedShared, mergedProfile } = await syncWithGist({
            token: cfgToUse.token,
            gistId: cfgToUse.gistId,
            activeProfileId: pid,
            localShared: savedShared,
            localProfile: savedProf,
            pushChanges: false,
          });
          setSharedData(mergedShared);
          setProfileData(mergedProfile);
          await idbSet('shared_custom', mergedShared);
          await idbSet(`profile_${pid}`, mergedProfile);
          setSyncStatus('idle');
          setSyncMsg('Đã đồng bộ dữ liệu mới nhất từ đám mây.');
        } catch (err) {
          setSyncStatus('error');
          setSyncMsg(err.message);
        }
      }
    })();
  }, []);

  const targetHsk = profileData?.targetHsk || 1;
  useEffect(() => {
    loadHskPack(targetHsk).then(setHskVocab);
  }, [targetHsk]);

  const saveProfileAndQueueSync = useCallback(
    async (updater) => {
      lastActivityRef.current = Date.now();
      const guest = isGuestRef.current;
      const pid = activeProfileId || 1;
      setProfileData((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        const stamped = {
          ...next,
          streak: touchDailyStreak(next.streak),
          updatedAt: Date.now(),
        };
        if (!guest) {
          idbSet(`profile_${pid}`, stamped);
        }
        return stamped;
      });
      if (!guest) {
        setDirtySync(true);
      }
    },
    [activeProfileId]
  );

  const saveSharedAndQueueSync = useCallback(async (updater) => {
    const guest = isGuestRef.current;
    setSharedData((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      const stamped = { ...next, updatedAt: Date.now() };
      if (!guest) {
        idbSet('shared_custom', stamped);
      }
      return stamped;
    });
    if (!guest) {
      setDirtySync(true);
    }
  }, []);

  const runCloudSync = useCallback(async () => {
    if (isGuestRef.current || !syncCfg?.token || !syncCfg?.gistId || !navigator.onLine) return;
    const pid = activeProfileId || 1;
    try {
      setSyncStatus('syncing');
      const curShared = await idbGet('shared_custom', sharedData);
      const curProf = await idbGet(`profile_${pid}`, profileData);
      const { mergedShared, mergedProfile } = await syncWithGist({
        token: syncCfg.token,
        gistId: syncCfg.gistId,
        activeProfileId: pid,
        localShared: curShared,
        localProfile: curProf,
        pushChanges: true,
      });
      setSharedData(mergedShared);
      setProfileData(mergedProfile);
      await idbSet('shared_custom', mergedShared);
      await idbSet(`profile_${pid}`, mergedProfile);
      setDirtySync(false);
      setSyncStatus('idle');
      setSyncMsg(`Đã đồng bộ lúc ${new Date().toLocaleTimeString('vi-VN')}`);
    } catch (err) {
      setSyncStatus('error');
      setSyncMsg(err.message);
    }
  }, [syncCfg, activeProfileId, sharedData, profileData]);

  useEffect(() => {
    if (isGuest || !dirtySync || !syncCfg?.token || !syncCfg?.gistId) return;
    clearTimeout(syncTimerRef.current);
    syncTimerRef.current = setTimeout(() => {
      runCloudSync();
    }, 8000);
    return () => clearTimeout(syncTimerRef.current);
  }, [isGuest, dirtySync, runCloudSync, syncCfg]);

  useEffect(() => {
    const onOnline = () => {
      if (!isGuestRef.current && dirtySync) runCloudSync();
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [dirtySync, runCloudSync]);

  const handleSelectProfile = async (pid) => {
    setIsGuest(false);
    setActiveProfileId(pid);
    localStorage.setItem('phoenix-profile-id', String(pid));
    setProfileModalOpen(false);
    const loaded = await idbGet(`profile_${pid}`, makeEmptyProfileData(pid));
    setProfileData(loaded);
    if (syncCfg?.token && syncCfg?.gistId && navigator.onLine) {
      try {
        setSyncStatus('syncing');
        const { mergedShared, mergedProfile } = await syncWithGist({
          token: syncCfg.token,
          gistId: syncCfg.gistId,
          activeProfileId: pid,
          localShared: sharedData,
          localProfile: loaded,
          pushChanges: false,
        });
        setSharedData(mergedShared);
        setProfileData(mergedProfile);
        await idbSet(`profile_${pid}`, mergedProfile);
        setSyncStatus('idle');
      } catch {
        setSyncStatus('idle');
      }
    }
  };

  const handleSelectGuestMode = () => {
    setIsGuest(true);
    setProfileData(makeEmptyProfileData(0));
    setProfileModalOpen(false);
    Sound.play('correct');
  };

  // Admin Delete User Data (Works on ANY selected User 1 / 2 / 3 inside "Chọn người học"!)
  const handleAdminResetTargetUser = async (targetPid) => {
    const curData =
      !isGuest && targetPid === activeProfileId
        ? profileData
        : await idbGet(`profile_${targetPid}`, makeEmptyProfileData(targetPid));

    const snap = { savedAt: Date.now(), data: curData };
    await idbSet(`backup_profile_${targetPid}`, snap);
    const fresh = makeEmptyProfileData(targetPid);
    await idbSet(`profile_${targetPid}`, fresh);

    if (!isGuest && targetPid === activeProfileId) {
      setProfileData(fresh);
    }
    await refreshBackupMap();

    if (syncCfg?.token && syncCfg?.gistId && navigator.onLine) {
      try {
        await fetch(`https://api.github.com/gists/${syncCfg.gistId.trim()}`, {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${syncCfg.token.trim()}`,
            Accept: 'application/vnd.github+json',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            files: {
              [`profile_${targetPid}.json`]: { content: JSON.stringify(fresh, null, 2) },
            },
          }),
        });
      } catch {}
    }
  };

  // Admin Restore User Data from Latest Pre-Deletion Snapshot
  const handleAdminRestoreTargetUser = async (targetPid) => {
    const snap = await idbGet(`backup_profile_${targetPid}`, null);
    if (!snap?.data) return;
    const restored = { ...snap.data, updatedAt: Date.now() };
    await idbSet(`profile_${targetPid}`, restored);
    if (!isGuest && targetPid === activeProfileId) {
      setProfileData(restored);
      setDirtySync(true);
    }
    await refreshBackupMap();
  };

  const handleUpdateProfileMeta = (pid, patch) => {
    saveSharedAndQueueSync((prev) => ({
      ...prev,
      profilesMeta: (prev.profilesMeta || []).map((p) => (p.id === pid ? { ...p, ...patch } : p)),
    }));
  };

  const handleAddWeakWord = (wordOrStr) => {
    const item =
      typeof wordOrStr === 'string'
        ? {
            id: `ww-${wordOrStr}`,
            hanzi: wordOrStr,
            pinyin: getAutoPinyin(wordOrStr),
            meaning: '',
            updatedAt: Date.now(),
          }
        : {
            id: `ww-${wordOrStr.hanzi}`,
            hanzi: wordOrStr.hanzi,
            pinyin: wordOrStr.pinyin || getAutoPinyin(wordOrStr.hanzi),
            meaning: wordOrStr.meaning || '',
            updatedAt: Date.now(),
          };
    saveProfileAndQueueSync((prev) => ({
      ...prev,
      weakWords: mergeById([item], prev.weakWords || []),
    }));
  };

  const handleRemoveWeakWord = (id) => {
    saveProfileAndQueueSync((prev) => ({
      ...prev,
      weakWords: (prev.weakWords || []).filter((w) => w.id !== id),
    }));
  };

  const combinedVocab = useMemo(() => {
    const overrides = new Map(
      (sharedData?.customVocab || [])
        .filter((w) => w.hsk === targetHsk && !w.deleted)
        .map((w) => [w.id, w])
    );
    const mergedBase = hskVocab.map((w) => (overrides.has(w.id) ? { ...w, ...overrides.get(w.id) } : w));
    const baseIds = new Set(hskVocab.map((w) => w.id));
    const brandNewCustom = Array.from(overrides.values()).filter((w) => !baseIds.has(w.id));
    return [...brandNewCustom, ...mergedBase];
  }, [sharedData?.customVocab, hskVocab, targetHsk]);

  const allKnownVocab = useMemo(() => {
    const customActive = (sharedData?.customVocab || []).filter((w) => !w.deleted);
    const customById = new Map(customActive.map((w) => [w.id, w]));
    const merged = allBaseVocab.map((w) => (customById.has(w.id) ? { ...w, ...customById.get(w.id) } : w));
    const baseIds = new Set(allBaseVocab.map((w) => w.id));
    const extra = customActive.filter((w) => !baseIds.has(w.id));
    return [...extra, ...merged];
  }, [sharedData?.customVocab, allBaseVocab]);

  const combinedLessons = useMemo(() => {
    return [...(sharedData?.customLessons || []), ...baseLessons];
  }, [sharedData?.customLessons, baseLessons]);

  const levelMasteryPct = useMemo(() => {
    if (!combinedVocab.length) return 0;
    const prog = profileData?.vocabProgress || {};
    const solidWords = combinedVocab.filter((w) => (prog[w.id]?.level || 0) >= 3 || prog[w.id]?.graduated).length;
    const vocabScore = solidWords / combinedVocab.length;

    const lvlLessons = combinedLessons.filter((l) => l.hsk === targetHsk);
    const doneLs = lvlLessons.filter((l) => (profileData?.dictationDone?.[l.id]?.bestScore || 0) >= 70).length;
    const lsScore = lvlLessons.length ? doneLs / lvlLessons.length : vocabScore;

    return Math.min(100, Math.round((vocabScore * 0.75 + lsScore * 0.25) * 100));
  }, [combinedVocab, combinedLessons, profileData?.vocabProgress, profileData?.dictationDone, targetHsk]);

  const suggestedAutoHsk =
    levelMasteryPct >= 85 && targetHsk < 9 && profileData?.dismissedSuggestedHsk !== targetHsk + 1
      ? targetHsk + 1
      : 0;

  const dueReviewCount = useMemo(() => {
    return buildDueReviewQueue({
      vocabList: combinedVocab,
      vocabProgress: profileData?.vocabProgress || {},
      unlearnedMap: profileData?.unlearnedIds || {},
      weakWords: profileData?.weakWords || [],
      targetHsk,
      cap: 10,
    }).queue.length;
  }, [combinedVocab, profileData?.vocabProgress, profileData?.unlearnedIds, profileData?.weakWords, targetHsk]);

  const activeProfileMeta = isGuest
    ? { id: 0, name: 'Guest', avatar: '👤', color: 'from-slate-500 to-slate-700' }
    : (sharedData?.profilesMeta || []).find((p) => p.id === (activeProfileId || 1)) ||
      sharedData?.profilesMeta?.[0];

  const geminiKey = decodeSecret(sharedData?.geminiKeyEnc || '');

  // Replaced "Nghe & Nhại" -> "Nghe & Nói" everywhere!
  const TABS = [
    { id: 'home', label: 'Trang chủ', icon: 'fa-house' },
    { id: 'listen', label: 'Nghe & Nói', icon: 'fa-headphones-simple' },
    { id: 'vocab', label: 'Từ & Chữ', icon: 'fa-cubes', badge: dueReviewCount },
    { id: 'sentence', label: 'Đặt câu AI', icon: 'fa-wand-magic-sparkles' },
    { id: 'library', label: 'Kho & QR', icon: 'fa-book-open-reader' },
  ];

  const handleWordProgressDelta = (wordId, delta, writeScores = null) => {
    saveProfileAndQueueSync((prev) => {
      const cur = prev.vocabProgress?.[wordId] || {};
      const updatedWord = computeUpdatedWordProgress(cur, delta, writeScores);
      return {
        ...prev,
        vocabProgress: {
          ...(prev.vocabProgress || {}),
          [wordId]: updatedWord,
        },
      };
    });
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-800 dark:bg-slate-950 dark:text-slate-100">
      {/* Sticky Indigo-Slate Top Header (with iOS Dynamic Island / Notch safe-top padding!) */}
      <header className="sticky top-0 z-30 safe-top backdrop-blur-md bg-white/85 dark:bg-slate-900/85 border-b border-slate-200/80 dark:border-slate-800">
        <div className="max-w-5xl mx-auto px-3 sm:px-5 h-13 sm:h-14 py-2 flex items-center justify-between gap-2">
          <div
            onClick={() => setActiveTab('home')}
            className="flex items-center gap-2 cursor-pointer select-none min-w-0"
          >
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white flex items-center justify-center font-han text-lg sm:text-xl font-bold shadow-sm shrink-0">
              汉
            </div>
            <div className="min-w-0">
              <div className="font-extrabold text-sm sm:text-base leading-none tracking-tight truncate">
                Chinese by Phoenix
              </div>
              <div className="text-[10px] text-slate-400 hidden sm:block mt-0.5">
                HSK 1–9 · Nghe & Nói · Nhớ mặt chữ · AI
              </div>
            </div>
          </div>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-1">
            {TABS.map((t) => {
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    if (t.id === 'listen') setListenInitSubMode('');
                    setActiveTab(t.id);
                  }}
                  className={cx(
                    'inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition relative',
                    active
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  )}
                >
                  <i className={cx('fa-solid', t.icon)} />
                  <span>{t.label}</span>
                  {t.badge > 0 && (
                    <span
                      className={cx(
                        'rounded-full px-1.5 text-[10px] font-extrabold',
                        active ? 'bg-white text-indigo-700' : 'bg-amber-500 text-white'
                      )}
                    >
                      {t.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right Controls */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setKaitiFont((v) => !v)}
              title="Đổi phông chữ Hán: Khải thư rõ nét bút (楷体) ⇄ Phông in hiện đại"
              className={cx(
                'h-8 px-2 rounded-xl border text-xs font-bold flex items-center gap-1 transition',
                kaitiFont
                  ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-200'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              )}
            >
              <span className="font-han text-sm leading-none">楷</span>
              <span className="hidden sm:inline text-[11px]">{kaitiFont ? 'Khải thư' : 'Phông in'}</span>
            </button>

            {!isGuest && syncCfg?.gistId && (
              <button
                type="button"
                onClick={runCloudSync}
                title={syncMsg || 'Đồng bộ đám mây'}
                className="w-8 h-8 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-xs flex items-center justify-center"
              >
                <i
                  className={cx(
                    'fa-solid fa-cloud',
                    syncStatus === 'syncing'
                      ? 'text-indigo-500 animate-pulse'
                      : syncStatus === 'error'
                      ? 'text-rose-500'
                      : dirtySync
                      ? 'text-amber-500'
                      : 'text-emerald-500'
                  )}
                />
              </button>
            )}

            <button
              type="button"
              onClick={() => setProfileModalOpen(true)}
              className={cx(
                'inline-flex items-center gap-1 rounded-xl border px-2 py-1 text-xs font-bold transition',
                isGuest
                  ? 'border-amber-400/50 bg-amber-500/15 text-amber-200'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-indigo-400'
              )}
            >
              <span>{activeProfileMeta?.avatar || '🔥'}</span>
              <span className="max-w-[64px] truncate">{activeProfileMeta?.name || 'User 1'}</span>
            </button>

            <button
              type="button"
              onClick={() => setDark((d) => !d)}
              title="Đổi chế độ Tối / Sáng"
              className="w-8 h-8 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-amber-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <i className={cx('fa-solid text-xs', dark ? 'fa-sun' : 'fa-moon')} />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-3 sm:px-5 py-3 sm:py-5 pb-24 md:pb-10">
        {activeTab === 'home' && (
          <HomeTab
            activeProfileMeta={activeProfileMeta}
            isGuest={isGuest}
            profileData={profileData}
            levelMasteryPct={levelMasteryPct}
            suggestedAutoHsk={suggestedAutoHsk}
            dueReviewCount={dueReviewCount}
            onChangeTargetHsk={(lvl) => {
              Sound.play('correct');
              if (lvl > targetHsk) fireConfetti(35);
              saveProfileAndQueueSync((p) => ({ ...p, targetHsk: lvl, dismissedSuggestedHsk: 0 }));
            }}
            onChangeDailyGoal={(mins) =>
              saveProfileAndQueueSync((p) => ({ ...p, dailyGoalMinutes: mins }))
            }
            onDismissSuggestedHsk={(lvl) =>
              saveProfileAndQueueSync((p) => ({ ...p, dismissedSuggestedHsk: lvl }))
            }
            onOpenPlacementTest={() => setPlacementModalOpen(true)}
            onOpenMixedReview12={() => setMixedReviewModalOpen(true)}
            onOpenTopicSpeaking={() => {
              setListenInitSubMode('topics');
              setActiveTab('listen');
            }}
            onStartDailyReview={() => {
              setActiveTab('vocab');
              setForceReviewSignal((s) => s + 1);
            }}
            onNavigate={(tab) => {
              if (tab === 'listen') setListenInitSubMode('dictation');
              setActiveTab(tab);
            }}
            onOpenProfileModal={() => setProfileModalOpen(true)}
            onInspectChar={setInspectTarget}
            onRemoveWeakWord={handleRemoveWeakWord}
          />
        )}

        {activeTab === 'listen' && (
          <ListenSpeakTab
            lessons={combinedLessons}
            topicCatalog={topicCatalog}
            pinyinDrills={pinyinDrills}
            vocab={combinedVocab}
            unlearnedMap={profileData?.unlearnedIds || {}}
            initialSubMode={listenInitSubMode}
            jumpSpeakWordSignal={jumpSpeakWordSignal}
            targetHsk={targetHsk}
            profileData={profileData}
            geminiKey={geminiKey}
            geminiModel={sharedData?.geminiModel}
            onInspectChar={setInspectTarget}
            onSaveTopicDone={(sitId) => {
              saveProfileAndQueueSync((prev) => ({
                ...prev,
                topicDone: {
                  ...(prev.topicDone || {}),
                  [sitId]: { completedAt: Date.now() },
                },
              }));
            }}
            onSaveDictationScore={(lessonId, sentIdx, score) => {
              saveProfileAndQueueSync((prev) => {
                const old = prev.dictationDone?.[lessonId] || { bestScore: 0 };
                return {
                  ...prev,
                  dictationDone: {
                    ...(prev.dictationDone || {}),
                    [lessonId]: {
                      bestScore: Math.max(old.bestScore || 0, score),
                      lastSentIdx: sentIdx,
                      completedAt: Date.now(),
                    },
                  },
                };
              });
            }}
          />
        )}

        {activeTab === 'vocab' && (
          <VocabHanziTab
            vocab={combinedVocab}
            allKnownVocab={allKnownVocab}
            vocabLookup={vocabLookup}
            families={families}
            confusables={confusables}
            decomp={decomp}
            dark={dark}
            targetHsk={targetHsk}
            onChangeTargetHsk={(lvl) => saveProfileAndQueueSync((p) => ({ ...p, targetHsk: lvl }))}
            vocabProgress={profileData?.vocabProgress || {}}
            unlearnedMap={profileData?.unlearnedIds || {}}
            radicalsProgress={profileData?.radicalsProgress || {}}
            weakWords={profileData?.weakWords || []}
            forceOpenReviewSignal={forceReviewSignal}
            externalLessonSignal={externalLessonSignal}
            onSetWordsUnlearned={(ids, markUnlearned) => {
              const idList = Array.isArray(ids) ? ids : [ids];
              saveProfileAndQueueSync((prev) => {
                const nextMap = { ...(prev.unlearnedIds || {}) };
                idList.forEach((wid) => {
                  if (markUnlearned) nextMap[wid] = true;
                  else delete nextMap[wid];
                });
                return { ...prev, unlearnedIds: nextMap };
              });
            }}
            onMarkKnownPermanent={(wordId) => {
              saveProfileAndQueueSync((prev) => {
                const nextUn = { ...(prev.unlearnedIds || {}) };
                delete nextUn[wordId];
                const cur = prev.vocabProgress?.[wordId] || {};
                return {
                  ...prev,
                  unlearnedIds: nextUn,
                  vocabProgress: {
                    ...(prev.vocabProgress || {}),
                    [wordId]: {
                      ...cur,
                      level: 5,
                      graduated: true,
                      nextReviewAt: null,
                      updatedAt: Date.now(),
                    },
                  },
                };
              });
            }}
            onSnoozeUnlearned5Days={(wordId, untilTs) => {
              saveProfileAndQueueSync((prev) => ({
                ...prev,
                unlearnedIds: {
                  ...(prev.unlearnedIds || {}),
                  [wordId]: untilTs,
                },
              }));
            }}
            onSpeakSingleWord={(wordId) => {
              setListenInitSubMode('words');
              setJumpSpeakWordSignal({ wordId, ts: Date.now() });
              setActiveTab('listen');
            }}
            onUpdateRadicalProgress={(radChar, patch) => {
              saveProfileAndQueueSync((prev) => ({
                ...prev,
                radicalsProgress: {
                  ...(prev.radicalsProgress || {}),
                  [radChar]: {
                    ...(prev.radicalsProgress?.[radChar] || {}),
                    ...patch,
                    updatedAt: Date.now(),
                  },
                },
              }));
            }}
            onAddWeakWord={handleAddWeakWord}
            onInspectChar={setInspectTarget}
            onToggleMastered={(wordId, markMastered) => {
              saveProfileAndQueueSync((prev) => {
                const cur = prev.vocabProgress?.[wordId] || {};
                return {
                  ...prev,
                  vocabProgress: {
                    ...(prev.vocabProgress || {}),
                    [wordId]: {
                      ...cur,
                      level: markMastered ? 4 : 1,
                      graduated: false,
                      nextReviewAt: markMastered ? Date.now() + 21 * 86400 * 1000 : Date.now(),
                      updatedAt: Date.now(),
                    },
                  },
                };
              });
            }}
            onUpsertCustomWord={(wordObj) => {
              saveSharedAndQueueSync((prev) => ({
                ...prev,
                customVocab: mergeById([wordObj], prev.customVocab || []),
              }));
            }}
            onBulkAddCustomWords={(wordList) => {
              saveSharedAndQueueSync((prev) => ({
                ...prev,
                customVocab: mergeById(wordList, prev.customVocab || []),
              }));
            }}
            onDeleteCustomWord={(wordId) => {
              saveSharedAndQueueSync((prev) => ({
                ...prev,
                customVocab: (prev.customVocab || []).map((w) =>
                  w.id === wordId ? { ...w, deleted: true, updatedAt: Date.now() } : w
                ),
              }));
            }}
            onUpdateWordProgress={handleWordProgressDelta}
          />
        )}

        {activeTab === 'sentence' && (
          <SentenceAiTab
            prompts={writingPrompts}
            geminiKey={geminiKey}
            geminiModel={sharedData?.geminiModel}
            writingDone={profileData?.writingDone || {}}
            onInspectChar={setInspectTarget}
            onSaveWritingScore={(promptId, score, ans) => {
              saveProfileAndQueueSync((prev) => {
                const old = prev.writingDone?.[promptId] || { bestScore: 0 };
                return {
                  ...prev,
                  writingDone: {
                    ...(prev.writingDone || {}),
                    [promptId]: {
                      bestScore: Math.max(old.bestScore || 0, score),
                      lastAnswer: ans,
                      updatedAt: Date.now(),
                    },
                  },
                };
              });
            }}
          />
        )}

        {activeTab === 'library' && (
          <LibraryGuidesTab
            guides={guides}
            yangdexinPlaylist={yangdexinPlaylist}
            onJumpToLessonVocab={(hskLvl, lessonNo) => {
              saveProfileAndQueueSync((p) => ({ ...p, targetHsk: hskLvl }));
              setExternalLessonSignal({ lesson: lessonNo, ts: Date.now() });
              setActiveTab('vocab');
            }}
            sharedData={sharedData}
            profilesMeta={sharedData?.profilesMeta || []}
            syncCfg={syncCfg}
            syncStatus={syncStatus}
            syncMsg={syncMsg}
            onSaveCustomLessonAndVocab={(newLesson, newWords) => {
              saveSharedAndQueueSync((prev) => ({
                ...prev,
                customLessons: mergeById([newLesson], prev.customLessons || []),
                customVocab: mergeById(newWords, prev.customVocab || []),
              }));
            }}
            onSaveGeminiSettings={(rawKey, model) => {
              saveSharedAndQueueSync((prev) => ({
                ...prev,
                geminiKeyEnc: encodeSecret(rawKey),
                geminiModel: model,
              }));
              setSyncMsg('Đã lưu khóa AI (tự động đồng bộ kín qua Secret Gist).');
            }}
            onConnectGist={async ({ token, gistId, createNew }) => {
              try {
                setSyncStatus('syncing');
                let finalGistId = gistId;
                if (createNew) {
                  const p1 = await idbGet('profile_1', makeEmptyProfileData(1));
                  const p2 = await idbGet('profile_2', makeEmptyProfileData(2));
                  const p3 = await idbGet('profile_3', makeEmptyProfileData(3));
                  finalGistId = await createPhoenixGist(token, sharedData, p1, p2, p3);
                }
                const nextCfg = { token, gistId: finalGistId };
                setSyncCfg(nextCfg);
                localStorage.setItem('phoenix-sync-cfg', JSON.stringify(nextCfg));
                const { mergedShared, mergedProfile } = await syncWithGist({
                  token,
                  gistId: finalGistId,
                  activeProfileId: activeProfileId || 1,
                  localShared: sharedData,
                  localProfile: profileData,
                  pushChanges: true,
                });
                setSharedData(mergedShared);
                setProfileData(mergedProfile);
                setSyncStatus('idle');
                setSyncMsg('Kết nối Secret Gist thành công! Có thể quét QR dưới đây trên điện thoại.');
                return finalGistId;
              } catch (err) {
                setSyncStatus('error');
                setSyncMsg(err.message);
                return '';
              }
            }}
            onSyncNow={runCloudSync}
            onExportBackup={() => {
              const blob = new Blob(
                [JSON.stringify({ sharedData, profileData, exportedAt: new Date().toISOString() }, null, 2)],
                { type: 'application/json' }
              );
              const a = document.createElement('a');
              a.href = URL.createObjectURL(blob);
              a.download = `chinese-by-phoenix-user${activeProfileId || 1}.json`;
              a.click();
            }}
            onImportBackup={async (file) => {
              try {
                const txt = await file.text();
                const parsed = JSON.parse(txt);
                if (parsed.sharedData) saveSharedAndQueueSync(parsed.sharedData);
                if (parsed.profileData) saveProfileAndQueueSync(parsed.profileData);
                setSyncMsg('Đã khôi phục dữ liệu từ file sao lưu!');
              } catch {
                setSyncMsg('File JSON không hợp lệ.');
              }
            }}
          />
        )}
      </main>

      {/* Mobile Bottom 5-Tab Navigation Bar */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 safe-bottom">
        <div className="grid grid-cols-5 px-1 pt-1.5">
          {TABS.map((t) => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  if (t.id === 'listen') setListenInitSubMode('');
                  setActiveTab(t.id);
                }}
                className={cx(
                  'relative flex flex-col items-center justify-center py-1 rounded-xl transition',
                  active ? 'text-indigo-500 font-bold' : 'text-slate-400'
                )}
              >
                <div className="relative">
                  <i className={cx('fa-solid text-base', t.icon)} />
                  {t.badge > 0 && (
                    <span className="absolute -top-1.5 -right-3 rounded-full bg-amber-500 text-white text-[9px] font-extrabold px-1 leading-tight">
                      {t.badge}
                    </span>
                  )}
                </div>
                <span className="text-[10px] mt-0.5 truncate max-w-[64px]">{t.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Character Breakdown & Stroke Modal */}
      {inspectTarget && (
        <CharInspectorModal
          charOrWord={inspectTarget}
          decomp={decomp}
          dark={dark}
          onClose={() => setInspectTarget('')}
          onAddWeakWord={handleAddWeakWord}
        />
      )}

      {/* Optional 12-Question Adaptive Placement Test Modal */}
      {placementModalOpen && (
        <PlacementTestModal
          currentHsk={targetHsk}
          writingPrompts={writingPrompts}
          onClose={() => setPlacementModalOpen(false)}
          onSaveTestResult={(summary) => {
            saveProfileAndQueueSync((prev) => ({
              ...prev,
              placementHistory: mergeById([summary], prev.placementHistory || []),
            }));
          }}
          onConfirmChangeHsk={(newLvl) => {
            Sound.play('perfect');
            saveProfileAndQueueSync((prev) => ({
              ...prev,
              targetHsk: newLvl,
              dismissedSuggestedHsk: 0,
            }));
          }}
        />
      )}

      {/* Home 12-Question Comprehensive Mixed Review Modal (From Recent Learning History!) */}
      {mixedReviewModalOpen && (
        <HomeMixedReviewModal
          profileData={profileData}
          lessons={combinedLessons}
          topicCatalog={topicCatalog}
          writingPrompts={writingPrompts}
          customVocab={sharedData?.customVocab || []}
          onUpdateWordProgress={handleWordProgressDelta}
          onClose={() => setMixedReviewModalOpen(false)}
        />
      )}

      {/* Profile + Guest + Side-by-Side Delete/Restore Modal */}
      {profileModalOpen && (
        <ProfilePickerModal
          profiles={sharedData?.profilesMeta || []}
          activeId={activeProfileId || 1}
          isGuest={isGuest}
          backupMap={backupMap}
          onSelect={handleSelectProfile}
          onSelectGuest={handleSelectGuestMode}
          onUpdateProfileMeta={handleUpdateProfileMeta}
          onAdminResetUser={handleAdminResetTargetUser}
          onAdminRestoreUser={handleAdminRestoreTargetUser}
          allowClose={Boolean(activeProfileId || isGuest)}
          onClose={() => setProfileModalOpen(false)}
        />
      )}
    </div>
  );
}
