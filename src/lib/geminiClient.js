import { cleanSentence, getAutoPinyin } from './pinyinUtils';
import { idbGet, idbSet } from './storageAndSync';

const AI_CACHE_KEY = 'phoenix_ai_cache_v1';
const GEMINI_FALLBACKS = ['gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-2.0-flash'];
const GROQ_PREFERRED = [
  'openai/gpt-oss-120b',
  'openai/gpt-oss-20b',
  'llama-3.1-8b-instant',
];

let cachedGroqLiveModels = null;

export function detectAiProvider(apiKey = '') {
  const k = (apiKey || '').trim();
  if (!k) return 'none';
  if (k.startsWith('gsk_')) return 'groq';
  if (k.startsWith('sk-or-')) return 'openrouter';
  return 'gemini';
}

async function getCache(key) {
  const map = (await idbGet(AI_CACHE_KEY, {})) || {};
  return map[key] || null;
}

async function setCache(key, val) {
  const map = (await idbGet(AI_CACHE_KEY, {})) || {};
  const keys = Object.keys(map);
  if (keys.length > 500) {
    delete map[keys[0]];
  }
  map[key] = val;
  await idbSet(AI_CACHE_KEY, map);
}

function extractJsonObject(raw = '') {
  const trimmed = (raw || '').trim();
  // Strip <think>...</think> if reasoning model emits thoughts
  const cleaned = trimmed.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  const fence = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fence ? fence[1].trim() : cleaned;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start !== -1 && end !== -1 && end > start) {
    return JSON.parse(candidate.slice(start, end + 1));
  }
  return JSON.parse(candidate);
}

async function fetchActiveGroqModels(apiKey) {
  if (cachedGroqLiveModels?.length) return cachedGroqLiveModels;
  try {
    const res = await fetch('https://api.groq.com/openai/v1/models', {
      headers: { Authorization: `Bearer ${apiKey.trim()}` },
    });
    if (!res.ok) return GROQ_PREFERRED;
    const data = await res.json();
    const ids = (data?.data || [])
      .map((m) => m.id)
      .filter(
        (id) =>
          id &&
          !/whisper|tts|guard|vision|playai|embed|moderation/i.test(id)
      );
    // Prioritize Qwen (great at Chinese!), GPT-OSS, then Llama
    ids.sort((a, b) => {
      const rank = (s) =>
        /qwen/i.test(s) ? 0 : /gpt-oss-120b/i.test(s) ? 1 : /gpt-oss/i.test(s) ? 2 : /llama/i.test(s) ? 3 : 4;
      return rank(a) - rank(b);
    });
    if (ids.length) cachedGroqLiveModels = ids;
    return ids.length ? ids : GROQ_PREFERRED;
  } catch {
    return GROQ_PREFERRED;
  }
}

async function callGroqJSON(prompt, apiKey) {
  const models = await fetchActiveGroqModels(apiKey);
  let lastErr = null;
  for (const model of models.slice(0, 4)) {
    try {
      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey.trim()}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model,
          temperature: 0.25,
          response_format: { type: 'json_object' },
          messages: [
            {
              role: 'system',
              content:
                'Bạn là chuyên gia giảng dạy tiếng Trung cho người Việt. Luôn trả về duy nhất 1 đối tượng JSON hợp lệ đúng theo yêu cầu.',
            },
            { role: 'user', content: prompt },
          ],
        }),
      });
      if (res.status === 429 || res.status === 503 || res.status === 400 || res.status === 404) {
        // Retry without strict response_format if model doesn't support json_object mode, or move to next model
        if (res.status === 400) {
          const retry = await fetch('https://api.groq.com/openai/v1/chat/completions', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${apiKey.trim()}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              model,
              temperature: 0.25,
              messages: [
                {
                  role: 'system',
                  content: 'Chỉ trả về JSON hợp lệ, không kèm giải thích ngoài JSON.',
                },
                { role: 'user', content: prompt },
              ],
            }),
          });
          if (retry.ok) {
            const d = await retry.json();
            return extractJsonObject(d?.choices?.[0]?.message?.content || '{}');
          }
        }
        lastErr = new Error(`Groq model ${model} bận/đổi tên (${res.status}), đang chuyển model khác...`);
        continue;
      }
      if (!res.ok) {
        const txt = await res.text();
        throw new Error(`Groq API lỗi (${res.status}): ${txt.slice(0, 140)}`);
      }
      const data = await res.json();
      const rawText = data?.choices?.[0]?.message?.content || '{}';
      return extractJsonObject(rawText);
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error('Không gọi được Groq API. Hãy kiểm tra lại mã khóa gsk_...');
}

async function callOpenRouterJSON(prompt, apiKey) {
  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey.trim()}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'openrouter/free',
      temperature: 0.25,
      messages: [
        { role: 'system', content: 'Chỉ trả về duy nhất JSON hợp lệ.' },
        { role: 'user', content: prompt },
      ],
    }),
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`OpenRouter lỗi (${res.status}): ${txt.slice(0, 140)}`);
  }
  const data = await res.json();
  return extractJsonObject(data?.choices?.[0]?.message?.content || '{}');
}

async function callGeminiNativeJSON(prompt, apiKey, preferredModel = 'gemini-2.5-flash') {
  const models = [preferredModel, ...GEMINI_FALLBACKS.filter((m) => m !== preferredModel)];
  let lastErr = null;

  for (const model of models) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey.trim())}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.25,
              responseMimeType: 'application/json',
            },
          }),
        }
      );
      if (res.status === 429 || res.status === 503) {
        lastErr = new Error(`Model ${model} đang bận (${res.status}), thử model dự phòng...`);
        continue;
      }
      if (!res.ok) {
        const txt = await res.text();
        if (res.status === 403 && /free tier is not available|billing/i.test(txt)) {
          throw new Error(
            'Khóa Gemini này thuộc Project bị Google tắt gói Free. Hãy tạo khóa miễn phí gsk_... tại console.groq.com/keys (15 giây, 0đ) hoặc dùng Gmail khác tạo khóa AIzaSy... gói Free!'
          );
        }
        throw new Error(`Gemini API lỗi (${res.status}): ${txt.slice(0, 140)}`);
      }
      const data = await res.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
      return extractJsonObject(rawText);
    } catch (err) {
      lastErr = err;
      if (/tắt gói Free/i.test(err.message)) throw err;
    }
  }
  throw lastErr || new Error('Không gọi được Gemini API.');
}

/** Unified Router: Auto-detects Groq (`gsk_...`), OpenRouter (`sk-or-...`), or Google Gemini (`AIzaSy...` / `AQ....`) */
export async function callUnifiedAiJSON(prompt, apiKey, preferredModel = 'gemini-2.5-flash') {
  const provider = detectAiProvider(apiKey);
  if (provider === 'none') {
    throw new Error(
      'Chưa nhập khóa AI miễn phí (Groq gsk_... hoặc Gemini AIzaSy...). Hãy vào tab Kho & Cẩm nang -> Đồng bộ 3 Hồ sơ & AI Miễn phí.'
    );
  }
  if (provider === 'groq') return callGroqJSON(prompt, apiKey);
  if (provider === 'openrouter') return callOpenRouterJSON(prompt, apiKey);
  return callGeminiNativeJSON(prompt, apiKey, preferredModel);
}

/** Quick 1-click connection test for Settings UI */
export async function testAiKeyConnection(apiKey, preferredModel) {
  const t0 = performance.now();
  const provider = detectAiProvider(apiKey);
  if (provider === 'none') throw new Error('Bạn hãy dán mã khóa vào ô trước khi kiểm tra nhé.');
  const res = await callUnifiedAiJSON(
    'Trả về đúng JSON: {"ok": true, "greeting": "Xin chào! Khóa AI hoạt động hoàn hảo."}',
    apiKey,
    preferredModel
  );
  const ms = Math.round(performance.now() - t0);
  const label = provider === 'groq' ? 'Groq Cloud AI' : provider === 'openrouter' ? 'OpenRouter AI' : 'Google Gemini AI';
  return { ok: !!res, provider: label, ms, msg: res?.greeting || 'Kết nối thành công!' };
}

/**
 * Hybrid Sentence Grading (0ms exact/alt check first -> Cached AI -> Live Groq/Gemini Free)
 */
export async function gradeSentenceHybrid({ vi, target, alts = [], grammar = '', userAnswer, apiKey, model }) {
  const normUser = cleanSentence(userAnswer);
  if (!normUser) {
    return {
      source: 'local',
      score: 0,
      isCorrect: false,
      corrected: target,
      pinyin: getAutoPinyin(target),
      feedbackVi: 'Bạn hãy gõ câu tiếng Trung trước khi kiểm tra nhé.',
      grammarTip: grammar,
    };
  }

  // Step 1: Instant 0ms local match against target + accepted alternatives
  const candidates = [target, ...alts].map(cleanSentence);
  if (candidates.includes(normUser)) {
    return {
      source: 'instant',
      score: 100,
      isCorrect: true,
      corrected: userAnswer.trim(),
      pinyin: getAutoPinyin(userAnswer.trim()),
      feedbackVi: 'Chính xác tuyệt đối! Câu của bạn hoàn toàn tự nhiên và đúng cấu trúc (Chấm tức thì 0 lượt AI).',
      grammarTip: grammar,
    };
  }

  // Step 2: If no API key, give helpful deterministic comparison
  if (!apiKey) {
    const targetChars = new Set(Array.from(cleanSentence(target)));
    const hit = Array.from(normUser).filter((c) => targetChars.has(c)).length;
    const ratio = Math.round((hit / Math.max(1, targetChars.size)) * 85);
    return {
      source: 'local-fallback',
      score: ratio,
      isCorrect: false,
      corrected: target,
      pinyin: getAutoPinyin(target),
      feedbackVi:
        'Câu của bạn khác với đáp án mẫu cố định. (Mẹo: Nhập khóa Groq gsk_... hoặc Gemini AIzaSy... miễn phí trong Cài đặt để AI chấm linh hoạt nhiều cách diễn đạt đúng!).',
      grammarTip: grammar,
    };
  }

  // Step 3: Check persistent AI cache first
  const cacheKey = `grade:${cleanSentence(target)}:${normUser}`;
  const cached = await getCache(cacheKey);
  if (cached) return { ...cached, source: 'ai-cache' };

  // Step 4: Call Unified AI (Groq or Gemini)
  const prompt = `Bạn là giáo viên bản ngữ tiếng Trung dạy cho người Việt.
Câu tiếng Việt cần dịch: "${vi}"
Đáp án mẫu tham khảo: "${target}"
Điểm ngữ pháp mục tiêu: "${grammar}"
Câu học viên vừa viết: "${userAnswer}"

Hãy chấm câu của học viên (chấp nhận mọi cách diễn đạt tiếng Trung tự nhiên, đúng nghĩa và đúng ngữ pháp dù khác đáp án mẫu!).
Trả về đúng JSON theo cấu trúc:
{
  "score": 95,
  "isCorrect": true,
  "corrected": "<câu tiếng Trung sửa lại tự nhiên nhất hoặc giữ nguyên câu học viên nếu đã chuẩn>",
  "feedbackVi": "<nhận xét ngắn gọn 1-3 câu bằng tiếng Việt, chỉ rõ chỗ đúng hoặc lỗi sai trật tự từ/dùng từ>",
  "grammarTip": "<mẹo nhớ ngắn gọn 1 câu>"
}`;

  const aiRes = await callUnifiedAiJSON(prompt, apiKey, model);
  const finalRes = {
    source: 'gemini',
    score: Math.max(0, Math.min(100, Number(aiRes.score) || 0)),
    isCorrect: !!aiRes.isCorrect,
    corrected: aiRes.corrected || target,
    pinyin: getAutoPinyin(aiRes.corrected || target),
    feedbackVi: aiRes.feedbackVi || 'Đã chấm bằng AI.',
    grammarTip: aiRes.grammarTip || grammar,
  };
  await setCache(cacheKey, finalRes);
  return finalRes;
}

export async function explainSentenceAI({ hanzi, vi, apiKey, model }) {
  const cacheKey = `exp:${cleanSentence(hanzi)}`;
  const cached = await getCache(cacheKey);
  if (cached) return { ...cached, cached: true };

  const prompt = `Giải thích ngắn gọn câu tiếng Trung sau cho người Việt học tiếng Trung:
Câu: "${hanzi}" (Nghĩa: "${vi || ''}")
Trả về đúng JSON:
{
  "structureVi": "<phân tích cấu trúc ngữ pháp của câu trong 1-2 dòng>",
  "keyWords": [{"word": "<từ>", "hanViet": "<âm Hán Việt>", "meaning": "<nghĩa>"}],
  "listeningTip": "<lưu ý âm dễ nghe nhầm hoặc biến điệu thanh 3/一/不 nếu có>"
}`;

  const data = await callUnifiedAiJSON(prompt, apiKey, model);
  await setCache(cacheKey, data);
  return data;
}

export async function createLessonFromTextAI({ rawText, title, hsk = 3, apiKey, model }) {
  const trimmed = (rawText || '').trim();
  if (!trimmed) throw new Error('Hãy dán đoạn văn tiếng Trung vào trước.');

  if (!apiKey) {
    const parts = trimmed
      .split(/(?<=[。！？!?])\s*|\n+/)
      .map((s) => s.trim())
      .filter((s) => cleanSentence(s).length > 0);
    return {
      title: title || `Bài tự thêm (${parts.length} câu)`,
      hsk,
      category: 'Bài tự thêm',
      summary: 'Tách câu tự động cục bộ (nhập khóa AI miễn phí trong Cài đặt để dịch nghĩa tiếng Việt & rút từ vựng tự động).',
      sentences: parts.slice(0, 25).map((s, idx) => ({
        id: `cs-${Date.now()}-${idx}`,
        speaker: 'F',
        hanzi: s,
        pinyin: getAutoPinyin(s),
        vi: '(Chưa dịch tự động — thêm khóa AI để dịch)',
      })),
      extractedVocab: [],
    };
  }

  const prompt = `Chuyển đoạn văn tiếng Trung dưới đây thành bài học Nghe chép chính tả & Từ vựng cho người Việt (cấp HSK ${hsk}).
Đoạn văn:
"""
${trimmed.slice(0, 1800)}
"""
Trả về đúng JSON:
{
  "title": "${title || ''}",
  "summary": "<tóm tắt 1 câu tiếng Việt>",
  "sentences": [
    {"speaker": "F", "hanzi": "<câu chữ Hán giữ nguyên dấu câu>", "vi": "<dịch tiếng Việt tự nhiên>"}
  ],
  "extractedVocab": [
    {
      "hanzi": "<từ mới quan trọng>",
      "hanViet": "<âm Hán Việt>",
      "meaning": "<nghĩa tiếng Việt>",
      "collocations": ["<cụm từ đi kèm>"],
      "example": "<câu ví dụ ngắn>",
      "exampleMeaning": "<nghĩa câu ví dụ>",
      "mnemonic": "<mẹo nhớ mặt chữ Hán dựa theo bộ thủ & âm Hán Việt>"
    }
  ]
}`;

  const res = await callUnifiedAiJSON(prompt, apiKey, model);
  return {
    title: title || res.title || 'Bài học AI tự tạo',
    hsk,
    category: 'Bài tự thêm (AI)',
    summary: res.summary || 'Bài học được tách câu và dịch nghĩa tự động bởi AI.',
    sentences: (res.sentences || []).map((s, idx) => ({
      id: `cs-${Date.now()}-${idx}`,
      speaker: s.speaker === 'M' ? 'M' : 'F',
      hanzi: s.hanzi,
      pinyin: getAutoPinyin(s.hanzi),
      vi: s.vi || '',
    })),
    extractedVocab: (res.extractedVocab || []).map((w, idx) => ({
      id: `cv-${Date.now()}-${idx}`,
      hsk,
      topic: 'Tự thêm',
      hanzi: w.hanzi,
      pinyin: getAutoPinyin(w.hanzi),
      hanViet: w.hanViet || '',
      meaning: w.meaning || '',
      collocations: w.collocations || [],
      example: w.example || '',
      examplePinyin: getAutoPinyin(w.example || ''),
      exampleMeaning: w.exampleMeaning || '',
      mnemonic: w.mnemonic || '',
      updatedAt: Date.now(),
    })),
  };
}

/**
 * Transcribe recorded Mandarin Chinese audio using Groq Whisper Free API (works on iPhone Safari, Android & PC!)
 * Returns { transcript, provider } or null if no Groq key is configured.
 */
export async function transcribeChineseAudio(blob, apiKey = '', promptHint = '') {
  if (!blob || blob.size < 400) return null;
  if (detectAiProvider(apiKey) !== 'groq') return null;

  const mime = (blob.type || 'audio/mp4').toLowerCase();
  const ext = mime.includes('webm') ? 'webm' : mime.includes('ogg') ? 'ogg' : mime.includes('wav') ? 'wav' : 'm4a';
  const fd = new FormData();
  fd.append('file', blob, `speech.${ext}`);
  fd.append('model', 'whisper-large-v3-turbo');
  fd.append('language', 'zh');
  fd.append('response_format', 'json');
  if (promptHint) {
    fd.append('prompt', promptHint.slice(0, 120));
  }

  const res = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey.trim()}`,
    },
    body: fd,
  });
  if (!res.ok) {
    throw new Error(`Whisper lỗi (${res.status})`);
  }
  const data = await res.json();
  return {
    transcript: (data?.text || '').trim(),
    provider: 'Groq Whisper',
  };
}
