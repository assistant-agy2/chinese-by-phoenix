/**
 * 3-Tier Audio Engine + iOS-Safe Native Slow-Speed MP3 Support
 * Fixes iOS Safari clipping/dropping syllables when stretching audio.playbackRate < 0.85!
 *
 * Tier 1: Static pre-generated Edge Neural MP3 in ./audio/<key>.mp3
 *         - Uses native `slow::<text>` MP3 (generated at Edge -30% neural rate) when rate <= 0.85 so playbackRate stays 1.0!
 * Tier 2: LAN / Local PC edge_tts_server.py (http://<current-host>:5005) — works on both PC AND Wi-Fi Phone for newly added custom words!
 * Tier 3: Browser Web Speech Synthesis (zh-CN) fallback
 */

let manifestMap = null;
let manifestLoading = null;
let currentAudio = null;
let edgeServerDownUntil = 0;

export async function loadAudioManifest() {
  if (manifestMap) return manifestMap;
  if (manifestLoading) return manifestLoading;
  manifestLoading = fetch('./audio/manifest.json')
    .then((r) => (r.ok ? r.json() : {}))
    .catch(() => ({}))
    .then((data) => {
      manifestMap = data || {};
      return manifestMap;
    });
  return manifestLoading;
}

export function stopCurrentAudio() {
  if (currentAudio) {
    try {
      currentAudio.pause();
      currentAudio.currentTime = 0;
    } catch {}
    currentAudio = null;
  }
  try {
    if (window.speechSynthesis) window.speechSynthesis.cancel();
  } catch {}
}

/** Pre-load metadata before playing so iOS Safari never clips the first syllable! */
function playUrl(url, playbackRate = 1.0) {
  return new Promise((resolve, reject) => {
    stopCurrentAudio();
    const audio = new Audio();
    audio.preload = 'auto';
    audio.src = url;
    // Keep playbackRate = 1.0 whenever possible on iOS to prevent time-stretch syllable dropping
    if (Math.abs(playbackRate - 1.0) > 0.04) {
      audio.playbackRate = playbackRate;
    }
    currentAudio = audio;
    audio.onended = () => {
      if (currentAudio === audio) currentAudio = null;
      resolve(true);
    };
    audio.onerror = (err) => {
      if (currentAudio === audio) currentAudio = null;
      reject(err);
    };
    const startPlay = () => {
      audio.play().catch(reject);
    };
    if (audio.readyState >= 2) startPlay();
    else {
      audio.addEventListener('canplaythrough', startPlay, { once: true });
      audio.load();
    }
  });
}

function getDefaultEdgeServerUrl() {
  const host = window.location?.hostname || '127.0.0.1';
  if (host.endsWith('github.io')) return ''; // No local server when hosted on public internet
  // Route through same-origin Vite proxy `/edge-tts` so BOTH HTTP & HTTPS on Mobile work without mixed-content or port-5005 firewall blocks!
  return `${window.location.origin}/edge-tts`;
}

export async function speakChinese(text, opts = {}) {
  const clean = (text || '').trim();
  if (!clean) return;
  const requestedRate = opts.rate || 1.0;
  const isSlowRequest = requestedRate <= 0.85;
  const voice = opts.voice || 'zh-CN-XiaoxiaoNeural';

  // Tier 1: Static pre-generated Neural MP3 (Native normal + Native slow -30% pack!)
  const manifest = await loadAudioManifest();
  if (isSlowRequest && manifest[`slow::${clean}`]) {
    try {
      // Play native slow neural MP3 at 1.0x hardware speed -> ZERO clipped/dropped words!
      await playUrl(`./audio/${manifest[`slow::${clean}`]}`, 1.0);
      return { tier: 'static-neural-slow' };
    } catch {}
  }
  if (manifest[clean]) {
    try {
      await playUrl(`./audio/${manifest[clean]}`, requestedRate);
      return { tier: 'static-neural' };
    } catch {}
  }

  // Tier 2: LAN / Local PC Edge TTS Server (works for custom words on both PC & Wi-Fi Phone!)
  const ttsServerUrl = opts.ttsUrl ?? getDefaultEdgeServerUrl();
  if (ttsServerUrl && Date.now() >= edgeServerDownUntil) {
    try {
      const ratePct = isSlowRequest ? -30 : Math.round((requestedRate - 1) * 100);
      const rateStr = `${ratePct >= 0 ? '+' : ''}${ratePct}%`;
      const url = `${ttsServerUrl.replace(/\/$/, '')}/tts?text=${encodeURIComponent(clean)}&voice=${encodeURIComponent(voice)}&rate=${encodeURIComponent(rateStr)}`;
      await playUrl(url, 1.0);
      return { tier: 'edge-server' };
    } catch {
      edgeServerDownUntil = Date.now() + 20000;
    }
  }

  // Tier 3: Browser SpeechSynthesis fallback
  return new Promise((resolve) => {
    try {
      stopCurrentAudio();
      if (!window.speechSynthesis) return resolve({ tier: 'none' });
      const u = new SpeechSynthesisUtterance(clean);
      u.lang = 'zh-CN';
      u.rate = isSlowRequest ? 0.72 : Math.max(0.6, Math.min(1.3, requestedRate * 0.92));
      const voices = window.speechSynthesis.getVoices() || [];
      const zhVoice =
        voices.find((v) => v.lang === 'zh-CN' && /ting|xiaoxiao|li-mu|sin-ji|google|microsoft/i.test(v.name)) ||
        voices.find((v) => /^zh[-_](CN|TW)/i.test(v.lang));
      if (zhVoice) u.voice = zhVoice;
      u.onend = () => resolve({ tier: 'browser-tts' });
      u.onerror = () => resolve({ tier: 'browser-tts' });
      window.speechSynthesis.speak(u);
    } catch {
      resolve({ tier: 'none' });
    }
  });
}

/** Speak sentence character-by-character clearly for learners struggling with connected speech (liándú) */
let slowSpellAbort = false;
export function stopSlowSpell() {
  slowSpellAbort = true;
  stopCurrentAudio();
}

export async function speakSyllableBySyllable(sentence = '', voice = 'zh-CN-XiaoxiaoNeural') {
  const chars = Array.from((sentence || '').match(/[\u4e00-\u9fff]/g) || []);
  if (!chars.length) return;
  slowSpellAbort = false;
  for (const ch of chars) {
    if (slowSpellAbort) break;
    await speakChinese(ch, { rate: 0.75, voice });
    await new Promise((r) => setTimeout(r, 220));
  }
}

/**
 * iOS-safe Voice Recorder for Shadowing & Pronunciation Scoring
 * - Uses timeslice (250ms) so iOS WebKit flushes audio chunks incrementally.
 * - Includes hard 1.4s safety timeout on stop() so the button NEVER freezes on iPhone Safari!
 */
export async function createVoiceRecorder() {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const mimeCandidates = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/aac'];
  const mimeType = mimeCandidates.find((m) => window.MediaRecorder?.isTypeSupported?.(m)) || '';
  const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
  const chunks = [];

  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  const cleanupTracks = () => {
    try {
      stream.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {}
      });
    } catch {}
  };

  return {
    start() {
      chunks.length = 0;
      try {
        recorder.start(250);
      } catch {
        recorder.start();
      }
    },
    abort() {
      try {
        if (recorder.state !== 'inactive') recorder.stop();
      } catch {}
      cleanupTracks();
    },
    stop() {
      return new Promise((resolve) => {
        let settled = false;
        const finish = () => {
          if (settled) return;
          settled = true;
          clearTimeout(hardTimer);
          cleanupTracks();
          if (!chunks.length) {
            resolve({ blob: null, url: '' });
            return;
          }
          const finalMime = recorder.mimeType || mimeType || 'audio/mp4';
          const blob = new Blob(chunks, { type: finalMime });
          const url = URL.createObjectURL(blob);
          resolve({ blob, url });
        };

        const hardTimer = setTimeout(finish, 1400);
        recorder.onstop = finish;
        recorder.onerror = finish;

        try {
          if (recorder.state !== 'inactive') {
            try {
              recorder.requestData?.();
            } catch {}
            recorder.stop();
          } else {
            finish();
          }
        } catch {
          finish();
        }
      });
    },
  };
}

export async function playCompareSequence(modelText, recordedBlobUrl, opts = {}) {
  await speakChinese(modelText, opts);
  await new Promise((r) => setTimeout(r, 380));
  if (recordedBlobUrl) {
    await playUrl(recordedBlobUrl, 1.0);
  }
}
