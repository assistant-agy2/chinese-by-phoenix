# -*- coding: utf-8 -*-
"""Extract Hanzi decomposition & radical data from Ap PRC/index.html (read-only)."""
import json
import pathlib
import re

src = pathlib.Path(r"D:\..Temp\Ap PRC\index.html").read_text(encoding="utf-8")
dest = pathlib.Path(r"D:\AI\Chinese_Lexis_Mastery\public\data")
dest.mkdir(parents=True, exist_ok=True)

out = {}
for k in ["CVM_HZ", "CVM_NAMES", "CVM_LAYOUT"]:
    m = re.search(r"window\." + k + r"\s*=\s*(\{.*?\});", src, flags=re.S)
    if m:
        raw = m.group(1)
        # Convert JS unquoted keys if any
        try:
            out[k] = json.loads(raw)
        except Exception:
            # Handle JS single quotes or unquoted keys
            raw_fixed = re.sub(r"([{,])\s*([A-Za-z0-9_\u2e80-\u9fff\u2ff0-\u2fff]+)\s*:", r'\1"\2":', raw)
            out[k] = json.loads(raw_fixed)
        print(f"{k}: {len(out[k])} entries")

m_py = re.search(r'window\.CVM_PY\s*=\s*\{\s*syl:\s*"([^"]+)",\s*neut:\s*"([^"]+)"\s*\};', src)
if m_py:
    out["CVM_PY"] = {"syl": m_py.group(1), "neut": m_py.group(2)}
    print("CVM_PY loaded")

out_file = dest / "hanzi_decomp.json"
out_file.write_text(json.dumps(out, ensure_ascii=False), encoding="utf-8")
print("Saved:", out_file, out_file.stat().st_size, "bytes")
