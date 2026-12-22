# -*- coding: utf-8 -*-
"""
Pre-generate Microsoft Edge Neural MP3 audio pack for Chinese by Phoenix:
  1. Standard clear speed (-6%) -> manifest[text]
  2. Native Slow speed (-32%) for sentences & words -> manifest["slow::" + text]
     Fixes iOS Safari syllable clipping/dropping when stretching playbackRate!
  3. Includes collocations & individual characters so NO phrase falls back to robotic OS TTS.
"""
import asyncio
import hashlib
import json
import pathlib
import re
import sys

import edge_tts

for _s in (sys.stdout, sys.stderr):
    try:
        _s.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass

ROOT = pathlib.Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "public" / "data"
AUDIO_DIR = ROOT / "public" / "audio"
AUDIO_DIR.mkdir(parents=True, exist_ok=True)

VOICE_F = "zh-CN-XiaoxiaoNeural"
VOICE_M = "zh-CN-YunxiNeural"
HAN_PREFIX_RE = re.compile(r"^([\u4e00-\u9fff，。！？、]+)")


def collect_jobs():
    """Return list of (manifest_key, tts_text, voice, rate_str)"""
    normal_map = {}  # text -> voice
    slow_map = {}    # text -> voice

    # 1. Listening & Shadowing sentences (both Normal AND Native Slow!)
    ls_file = DATA_DIR / "listening_lessons.json"
    if ls_file.exists():
        for ls in json.loads(ls_file.read_text(encoding="utf-8")):
            for s in ls.get("sentences", []):
                txt = (s.get("hanzi") or "").strip()
                if txt:
                    v = VOICE_M if s.get("speaker") == "M" else VOICE_F
                    normal_map[txt] = v
                    slow_map[txt] = v

    # 2. Writing target answers (Normal + Slow)
    wp_file = DATA_DIR / "writing_prompts.json"
    if wp_file.exists():
        for wp in json.loads(wp_file.read_text(encoding="utf-8")):
            txt = (wp.get("target") or "").strip()
            if txt:
                normal_map.setdefault(txt, VOICE_F)
                slow_map.setdefault(txt, VOICE_F)

    # 3. HSK 1-9 words, collocations & example sentences
    for lvl in range(1, 10):
        f = DATA_DIR / f"hsk{lvl}.json"
        if f.exists():
            for w in json.loads(f.read_text(encoding="utf-8")):
                hz = (w.get("hanzi") or "").strip()
                if hz:
                    normal_map.setdefault(hz, VOICE_F)
                    slow_map.setdefault(hz, VOICE_F)
                ex = (w.get("example") or "").strip()
                if ex:
                    normal_map.setdefault(ex, VOICE_F)
                    slow_map.setdefault(ex, VOICE_F)
                for col in w.get("collocations", []):
                    m = HAN_PREFIX_RE.match((col or "").strip())
                    if m:
                        normal_map.setdefault(m.group(1), VOICE_F)

    # 4. Hanzi Families roots & members
    fam_file = DATA_DIR / "hanzi_families.json"
    if fam_file.exists():
        for fam in json.loads(fam_file.read_text(encoding="utf-8")):
            r = (fam.get("root") or "").strip()
            if r:
                normal_map.setdefault(r, VOICE_F)
            for m in fam.get("members", []):
                ch = (m.get("ch") or "").strip()
                if ch:
                    normal_map.setdefault(ch, VOICE_F)

    # 5. 5-Topic Real-Life Conversational Speaking (both Normal AND Native Slow!)
    tp_file = DATA_DIR / "topic_speaking.json"
    if tp_file.exists():
        for tp in json.loads(tp_file.read_text(encoding="utf-8")):
            for sit in tp.get("situations", []):
                for s in sit.get("sentences", []):
                    txt = (s.get("hanzi") or "").strip()
                    if txt:
                        v = VOICE_M if s.get("speaker") == "M" else VOICE_F
                        normal_map[txt] = v
                        slow_map[txt] = v

    # 6. Pinyin & Difficult Sounds Drills
    pd_file = DATA_DIR / "pinyin_drills.json"
    if pd_file.exists():
        for grp in json.loads(pd_file.read_text(encoding="utf-8")).get("groups", []):
            for it in grp.get("items", []):
                txt = (it.get("hanzi") or "").strip()
                if txt:
                    normal_map.setdefault(txt, VOICE_F)
                    slow_map.setdefault(txt, VOICE_F)

    jobs = []
    # Add trailing Chinese full-stop padding for short phrases if needed so Microsoft Edge never clips final syllable
    for txt, v in normal_map.items():
        jobs.append((txt, txt, v, "-6%"))
    for txt, v in slow_map.items():
        jobs.append((f"slow::{txt}", txt, v, "-32%"))
    return jobs


async def main():
    jobs = collect_jobs()
    manifest_path = AUDIO_DIR / "manifest.json"
    manifest = {}
    if manifest_path.exists():
        try:
            manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        except Exception:
            manifest = {}

    sem = asyncio.Semaphore(10)
    stats = {"new": 0, "cached": 0, "failed": 0, "done": 0}
    total = len(jobs)
    print(f"Đang kiểm tra & tạo {total} file MP3 chuẩn + Đọc chậm gốc (-32%)...")

    async def synth_one(mkey: str, text: str, voice: str, rate: str):
        # Preserve backward-compatible hash for old "-5%" normal files if already on disk
        legacy_fname = hashlib.sha1(f"{voice}:{text}".encode("utf-8")).hexdigest()[:16] + ".mp3"
        if rate == "-6%" and (AUDIO_DIR / legacy_fname).exists() and (AUDIO_DIR / legacy_fname).stat().st_size > 200:
            manifest[mkey] = legacy_fname
            stats["cached"] += 1
            stats["done"] += 1
            return

        fname = hashlib.sha1(f"{voice}:{rate}:{text}".encode("utf-8")).hexdigest()[:16] + ".mp3"
        fpath = AUDIO_DIR / fname
        if fpath.exists() and fpath.stat().st_size > 200:
            manifest[mkey] = fname
            stats["cached"] += 1
            stats["done"] += 1
            return

        # Append subtle pause punctuation if sentence has no ending punctuation so final syllable isn't clipped
        synth_text = text if text[-1] in "。！？.!?…" else f"{text}。"

        async with sem:
            for attempt in range(3):
                try:
                    comm = edge_tts.Communicate(synth_text, voice, rate=rate)
                    buf = bytearray()
                    async for chunk in comm.stream():
                        if chunk["type"] == "audio":
                            buf += chunk["data"]
                    if buf:
                        fpath.write_bytes(bytes(buf))
                        manifest[mkey] = fname
                        stats["new"] += 1
                        break
                except Exception as e:
                    if attempt == 2:
                        stats["failed"] += 1
                        print(f"  [Lỗi] {mkey[:24]}: {e}")
                    else:
                        await asyncio.sleep(0.6 * (attempt + 1))
            stats["done"] += 1
            if stats["done"] % 50 == 0 or stats["done"] == total:
                print(
                    f"  Tiến độ: {stats['done']}/{total} (Mới: {stats['new']}, Đã có: {stats['cached']}, Lỗi: {stats['failed']})",
                    flush=True,
                )

    await asyncio.gather(*(synth_one(mk, t, v, r) for mk, t, v, r in jobs))
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    total_mb = sum(p.stat().st_size for p in AUDIO_DIR.glob("*.mp3")) / (1024 * 1024)
    print(f"Hoàn tất! Tổng bản ghi manifest: {len(manifest)} | Dung lượng: {total_mb:.2f} MB")


if __name__ == "__main__":
    asyncio.run(main())
