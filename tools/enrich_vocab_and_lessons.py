# -*- coding: utf-8 -*-
"""
Merge 122 words + mnemonics + Han-Viet from Chinese-Vocabulary into HSK 1-2 packs,
assign Boya/Hanyu Jiaocheng Lesson tags (Bài 1 -> Bài 30), and generate:
  - public/data/yangdexin_playlist.json (Curated Yangdexin 77-video roadmap & Bài 1-30 video links)
  - public/data/pinyin_drills.json      (Interactive Pinyin & Difficult Sounds z/c/s, zh/ch/sh/r, j/q/x, Tone 4, Neutral Tone, Sandhi)
  - public/data/vocab_lookup.json       (Fast dictionary of HanViet & Mnemonics for smart VocabForm auto-suggestions)
"""
import json
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "public" / "data"
SEED_122 = pathlib.Path(__file__).resolve().parent / "cvm_122_seed.json"

HAN_CLEAN = re.compile(r"[\s，。！？、,.!?;；:：\"'“”]")


def clean_h(s: str) -> str:
    return HAN_CLEAN.sub("", (s or "").strip())


# Map Hanyu Jiaocheng Lesson 1 -> 30 core words so learners watching Yangdexin Bài 1..30 can filter exact lesson words!
LESSON_VOCAB_MAP = {
    1: ["你", "好", "你好", "一", "五", "八", "大", "不", "口", "白", "女", "马"],
    2: ["忙", "吗", "很", "汉语", "汉", "语", "难", "太", "爸爸", "妈妈", "他", "她", "男", "哥哥", "弟弟", "妹妹"],
    3: ["学", "学习", "英语", "对", "明天", "见", "去", "邮局", "寄", "信", "银行", "取", "钱", "六", "七", "九"],
    4: ["今天", "昨天", "星期", "几", "二", "三", "四", "哪儿", "哪", "那", "我", "回", "学校", "校", "再", "再见"],
    5: ["这", "是", "老师", "您", "请", "进", "坐", "喝", "茶", "喝茶", "谢谢", "不客气", "客气", "工作", "身体", "十", "日"],
    6: ["请问", "问", "贵姓", "姓", "叫", "名字", "哪国", "中国", "美国", "越南", "认识", "高兴"],
    7: ["中午", "吃", "什么", "米饭", "包子", "面条", "鸡蛋", "汤", "啤酒", "这些", "那些", "一些"],
    8: ["买", "买东西", "水果", "苹果", "斤", "贵", "便宜", "吧", "多少", "块", "毛", "还", "别的"],
    9: ["下午", "换", "小姐", "营业员", "人民币", "百", "千", "万", "给", "数", "找"],
    10: ["办公室", "找人", "在", "家", "呢", "住", "楼", "门", "房间", "号", "知道", "电话", "打电话", "手机"],
    11: ["秘书", "先", "介绍", "一下", "位", "教授", "校长", "欢迎", "留学生", "学生", "也", "都", "俩"],
    12: ["语言", "大学", "怎么样", "觉得", "语法", "听", "说", "读", "写", "比较", "容易", "但是", "新", "同学", "同屋"],
    13: ["箱子", "重", "轻", "黑", "红", "药", "中药", "西药", "茶叶", "里", "日用品", "件", "衣服", "雨伞", "瓶", "香水", "本", "词典"],
    14: ["经理", "好久", "马马虎虎", "最近", "刚", "开学", "有点儿", "还是", "咖啡", "杯", "车", "自行车", "汽车", "摩托车", "出租车", "颜色", "蓝", "辆"],
    15: ["全", "照片", "看", "看书", "姐姐", "只", "做", "大夫", "医院", "公司", "商店", "律师", "外贸", "小", "大概", "多"],
    16: ["现在", "跟", "一起", "咱们", "走", "常", "有时候", "上网", "查", "资料", "总是", "安静", "晚上", "复习", "课文", "预习", "生词", "或者", "练习", "聊天儿", "收发"],
    17: ["在", "出来", "正在", "音乐", "没有", "正", "录音", "事", "书店", "想", "汉英", "坐车", "挤", "骑", "行", "门", "课", "综合", "口语", "听力", "阅读", "文化", "体育", "教"],
    18: ["向", "东", "西", "南", "北", "顺便", "替", "邮票", "份", "青年", "报", "报纸", "拿", "不用", "用", "旅行", "代表", "团", "参观", "当", "翻译", "飞机", "火车", "回来", "办", "帮", "浇", "花", "没问题", "问题"],
    19: ["光临", "羽绒服", "又", "试", "可以", "当然", "肥", "胖", "瘦", "合适", "好看", "种", "打折", "漂亮"],
    20: ["年", "岁", "属", "生日", "正好", "打算", "过", "准备", "举行", "晚会", "参加", "时间", "点", "就", "一定", "祝", "快乐"],
    21: ["每天", "早上", "起床", "床", "早饭", "午饭", "晚饭", "以后", "差", "分", "刻", "教室", "上课", "节", "下课", "回", "睡觉", "爬山", "休息"],
    22: ["叫", "让", "大家", "谈", "自己", "爱好", "京剧", "喜欢", "非常", "唱", "玩", "电脑", "下班", "感到", "心情", "愉快", "业余", "以前", "对", "感兴趣", "书法", "太极拳"],
    23: ["边", "东边", "西边", "前边", "后边", "左边", "右边", "里边", "外边", "上边", "下边", "离", "远", "近", "地方", "足球场", "劳驾", "打听", "博物馆", "和平", "广场", "中间", "从", "到", "米", "一直", "红绿灯", "往", "拐", "马路", "白色"],
    24: ["会", "打听说", "下周", "表演", "节目", "愿意", "为什么", "得", "不错", "进步", "水平", "提高", "快", "哪里", "准", "流利", "努力", "认真", "这么", "那么", "早", "运动", "跑步", "篮球", "刚才", "坚持", "因为", "晚"],
    25: ["电视台", "晴天", "节目", "感谢", "帮忙", "开始", "眼睛", "告诉", "已经", "口渴", "锻炼", "旅游", "希望", "意思"],
}

# Supplementary core words for Bài 1-20 not yet in HSK1/2 or 122 seed
EXTRA_LESSON_WORDS = [
    ("邮局", "yóujú", "bưu cục", "bưu điện", 1, 3, "去邮局寄信。", "Qù yóujú jì xìn.", "Đi bưu điện gửi thư.", "Nơi trung chuyển thư từ (邮) thành từng cục/trạm (局)."),
    ("寄", "jì", "ký", "gửi (thư, bưu kiện)", 1, 3, "我寄包裹给朋友。", "Wǒ jì bāoguǒ gěi péngyou.", "Tôi gửi bưu kiện cho bạn.", "Gửi gắm (奇+可) dưới mái nhà bưu cục (宀)."),
    ("英语", "Yīngyǔ", "Anh ngữ", "tiếng Anh", 1, 3, "你会说英语吗？", "Nǐ huì shuō Yīngyǔ ma?", "Bạn biết nói tiếng Anh không?", "Ngôn ngữ (语) của nước Anh (英)."),
    ("贵姓", "guìxìng", "quý tính", "họ (cách hỏi lịch sự)", 1, 6, "请问您贵姓？", "Qǐngwèn nín guìxìng?", "Xin hỏi quý danh (họ) của ngài là gì?", "Hỏi họ (女+生 = 姓) một cách trân trọng quý mến (贵)."),
    ("越南", "Yuènán", "Việt Nam", "Việt Nam", 1, 6, "我是越南留学生。", "Wǒ shì Yuènán liúxuéshēng.", "Tôi là lưu học sinh Việt Nam.", "Đất nước phương Nam (南) vượt qua muôn dặm (越)."),
    ("米饭", "mǐfàn", "mễ phạn", "cơm trắng", 1, 7, "中午我想吃米饭。", "Zhōngwǔ wǒ xiǎng chī mǐfàn.", "Buổi trưa tôi muốn ăn cơm.", "Hạt gạo (米) nấu chín thành cơm ăn (饣-> 饭)."),
    ("包子", "bāozi", "bao tử", "bánh bao", 1, 7, "早上我吃两个包子。", "Zǎoshang wǒ chī liǎng ge bāozi.", "Buổi sáng tôi ăn hai chiếc bánh bao.", "Lớp bột bọc kín nhân bên trong (包)."),
    ("面条", "miàntiáo", "diện điều", "mì sợi", 1, 7, "这碗牛肉面条真好吃。", "Zhè wǎn niúròu miàntiáo zhēn hǎochī.", "Bát mì bò này ngon thật.", "Bột mì (面) kéo thành từng sợi dài (条)."),
    ("苹果", "píngguǒ", "bình quả", "quả táo", 1, 8, "苹果多少钱一斤？", "Píngguǒ duōshao qián yì jīn?", "Táo bao nhiêu tiền một cân (500g)?", "Loài cỏ cây (艹 -> 苹) kết trái ngọt trên cành gỗ (木+田 = 果)."),
    ("人民币", "Rénmínbì", "Nhân dân tệ", "Nhân dân tệ (tiền TQ)", 1, 9, "我想换五百块人民币。", "Wǒ xiǎng huàn wǔbǎi kuài Rénmínbì.", "Tôi muốn đổi 500 Nhân dân tệ.", "Đồng tiền tệ (币) của nhân dân (人民)."),
    ("办公室", "bàngōngshì", "biện công thất", "văn phòng", 1, 10, "老师在办公室吗？", "Lǎoshī zài bàngōngshì ma?", "Thầy cô có ở văn phòng không?", "Căn phòng (室) giải quyết công việc chung (办公)."),
    ("留学生", "liúxuéshēng", "lưu học sinh", "du học sinh", 1, 11, "他是北京大学的留学生。", "Tā shì Běijīng Dàxué de liúxuéshēng.", "Cậu ấy là du học sinh Đại học Bắc Kinh.", "Học sinh (学生) ở lại nước ngoài học tập (留)."),
    ("语法", "yǔfǎ", "ngữ pháp", "ngữ pháp", 2, 12, "汉语语法不太难。", "Hànyǔ yǔfǎ bú tài nán.", "Ngữ pháp tiếng Trung không khó lắm.", "Phép tắc quy luật (法) của ngôn ngữ (语)."),
    ("词典", "cídiǎn", "từ điển", "từ điển", 2, 13, "这是一本汉越词典。", "Zhè shì yì běn Hàn-Yuè cídiǎn.", "Đây là một cuốn từ điển Hán - Việt.", "Sách kinh điển chuẩn mực (典) tra cứu từ ngữ (词)."),
    ("预习", "yùxí", "dự tập", "chuẩn bị bài trước", 2, 16, "上课前要先预习生词。", "Shàngkè qián yào xiān yùxí shēngcí.", "Trước khi lên lớp cần xem trước từ mới.", "Tập dượt (习) sẵn từ trước (预)."),
    ("复习", "fùxí", "phục tập", "ôn tập", 2, 16, "晚上我常在家复习课文。", "Wǎnshang wǒ cháng zài jiā fùxí kèwén.", "Buổi tối tôi thường ôn lại bài khóa ở nhà.", "Quay lại (复) luyện tập nhiều lần (习) cho nhớ kỹ."),
]


def build_word_to_lesson():
    m = {}
    for lesson_no, words in LESSON_VOCAB_MAP.items():
        for w in words:
            m.setdefault(clean_h(w), lesson_no)
    return m


def main():
    seed_122 = json.loads(SEED_122.read_text(encoding="utf-8"))
    word2lesson = build_word_to_lesson()

    # Load existing HSK 1-9 JSON packs
    hsk_packs = {}
    existing_by_han = {}
    for lvl in range(1, 10):
        p = DATA_DIR / f"hsk{lvl}.json"
        arr = json.loads(p.read_text(encoding="utf-8")) if p.exists() else []
        hsk_packs[lvl] = arr
        for item in arr:
            ch = clean_h(item.get("hanzi", ""))
            if ch in word2lesson:
                item["lesson"] = word2lesson[ch]
            existing_by_han[ch] = item

    # Merge 122 words from Chinese-Vocabulary into HSK 1 (or enrich existing entries with mnemonics/hanViet)
    added_from_122 = 0
    enriched = 0
    for idx, s in enumerate(seed_122, 1):
        hz = (s.get("hanzi") or "").strip()
        ch = clean_h(hz)
        if not ch:
            continue
        hv = (s.get("hanviet") or "").strip().lower()
        mn = (s.get("mnemonic") or "").strip()
        ex = (s.get("example") or "").strip()
        ex_py = (s.get("examplePinyin") or "").strip()
        ex_vi = (s.get("exampleMeaning") or "").strip()

        if ch in existing_by_han:
            target = existing_by_han[ch]
            if hv and not target.get("hanViet"):
                target["hanViet"] = hv
            if mn and not target.get("mnemonic"):
                target["mnemonic"] = mn
            if ex and not target.get("example"):
                target["example"] = ex
                target["examplePinyin"] = ex_py
                target["exampleMeaning"] = ex_vi
            if ch in word2lesson:
                target["lesson"] = word2lesson[ch]
            enriched += 1
        else:
            lesson_no = word2lesson.get(ch, 0)
            new_item = {
                "id": f"hsk1-cvm-{idx:03d}",
                "hsk": 1,
                "lesson": lesson_no if lesson_no else (1 if idx <= 30 else 2 if idx <= 60 else 4),
                "hanzi": hz,
                "pinyin": (s.get("pinyin") or "").strip(),
                "hanViet": hv,
                "meaning": (s.get("meaning") or "").strip(),
                "topic": f"Bài {word2lesson[ch]}" if ch in word2lesson else "Hán Ngữ 1",
                "collocations": [],
                "example": ex,
                "examplePinyin": ex_py,
                "exampleMeaning": ex_vi,
                "mnemonic": mn,
            }
            hsk_packs[1].append(new_item)
            existing_by_han[ch] = new_item
            added_from_122 += 1

    # Merge EXTRA_LESSON_WORDS
    for idx, (hz, py, hv, vi, hsk_lvl, ls_no, ex, ex_py, ex_vi, mn) in enumerate(EXTRA_LESSON_WORDS, 1):
        ch = clean_h(hz)
        if ch in existing_by_han:
            existing_by_han[ch]["lesson"] = ls_no
            continue
        obj = {
            "id": f"hsk{hsk_lvl}-ls-{ls_no:02d}-{idx:02d}",
            "hsk": hsk_lvl,
            "lesson": ls_no,
            "hanzi": hz,
            "pinyin": py,
            "hanViet": hv.lower(),
            "meaning": vi,
            "topic": f"Bài {ls_no}",
            "collocations": [],
            "example": ex,
            "examplePinyin": ex_py,
            "exampleMeaning": ex_vi,
            "mnemonic": mn,
        }
        hsk_packs[hsk_lvl].append(obj)
        existing_by_han[ch] = obj

    # Sort HSK 1 & 2 cleanly by lesson number first (so Bài 1 -> Bài 2 -> Bài 3 appear in textbook order!)
    for lvl in range(1, 10):
        hsk_packs[lvl].sort(key=lambda w: (w.get("lesson") or 999, w.get("id", "")))
        (DATA_DIR / f"hsk{lvl}.json").write_text(
            json.dumps(hsk_packs[lvl], ensure_ascii=False, indent=2),
            encoding="utf-8",
        )

    # Build fast lookup dictionary (Hanzi -> { hanViet, mnemonic }) for Smart VocabForm 1-tap suggestions!
    lookup = {}
    for ch, item in existing_by_han.items():
        if item.get("hanViet") or item.get("mnemonic"):
            lookup[ch] = {
                "hv": item.get("hanViet", ""),
                "mn": item.get("mnemonic", ""),
            }
    (DATA_DIR / "vocab_lookup.json").write_text(json.dumps(lookup, ensure_ascii=False, indent=2), encoding="utf-8")

    # Build Interactive Pinyin & Difficult Sounds Drill Data (Inspired by Yangdexin Pronunciation Videos!)
    pinyin_drills = {
        "groups": [
            {
                "id": "zcs",
                "title": "Nhóm âm đầu lưỡi thẳng: z · c · s",
                "tip": "Đặt đầu lưỡi chạm nhẹ mặt sau răng cửa trên. 'z' không bật hơi, 'c' BẬT HƠI mạnh, 's' xì hơi nhẹ. Khi đi với 'i' (zi, ci, si) đọc là ư, tuyệt đối không đọc thành i!",
                "videoUrl": "https://www.youtube.com/watch?v=v5sAClf7gTk&list=PLbGRE6dBnYmIqmsQO3u-7DJzwt7IC6X6W",
                "items": [
                    {"py": "zǎo", "hanzi": "早", "vi": "chào buổi sáng / sớm", "note": "Không bật hơi"},
                    {"py": "cǎo", "hanzi": "草", "vi": "cỏ cây", "note": "Bật hơi mạnh!"},
                    {"py": "sǎo", "hanzi": "扫", "vi": "quét (mã QR / nhà)", "note": "Xì hơi tự nhiên"},
                    {"py": "zì", "hanzi": "字", "vi": "chữ viết", "note": "i đọc âm ư (tự)"},
                    {"py": "cì", "hanzi": "次", "vi": "lần, lượt", "note": "Bật hơi + âm ư"},
                    {"py": "sì", "hanzi": "四", "vi": "số 4", "note": "Thanh 4 dứt khoát"}
                ]
            },
            {
                "id": "zhchshr",
                "title": "Nhóm âm cong lưỡi: zh · ch · sh · r",
                "tip": "Uốn cong đầu lưỡi chạm vòm ngạc cứng phía trên. 'zh' không bật hơi, 'ch' BẬT HƠI mạnh, 'sh' xát cong lưỡi, 'r' rung nhẹ không chạm chặt.",
                "videoUrl": "https://www.youtube.com/watch?v=L4BaioI3lAc&list=PLbGRE6dBnYmIqmsQO3u-7DJzwt7IC6X6W",
                "items": [
                    {"py": "zhī", "hanzi": "知", "vi": "biết (知道)", "note": "Cong lưỡi không bật hơi"},
                    {"py": "chī", "hanzi": "吃", "vi": "ăn", "note": "Cong lưỡi + BẬT HƠI"},
                    {"py": "shī", "hanzi": "师", "vi": "thầy cô (老师)", "note": "Cong lưỡi xì hơi"},
                    {"py": "rè", "hanzi": "热", "vi": "nóng", "note": "Cong lưỡi mở hàm"},
                    {"py": "zhǎo", "hanzi": "找", "vi": "tìm kiếm / thối tiền", "note": "Phân biệt với zǎo (早)"},
                    {"py": "shí", "hanzi": "十", "vi": "số 10", "note": "Phân biệt với sì (四 - số 4)!"}
                ]
            },
            {
                "id": "jqx",
                "title": "Nhóm âm mặt lưỡi: j · q · x (+ quy tắc ü)",
                "tip": "Đầu lưỡi hạ xuống chạm sau răng cửa dưới, nâng MẶT LƯỠI lên. 'q' BẬT HƠI mạnh! Lưu ý vàng: j, q, x đi với u thực chất là âm tròn môi ü (ju, qu, xu)!",
                "videoUrl": "https://www.youtube.com/watch?v=GA8KsAX476M&list=PLbGRE6dBnYmIqmsQO3u-7DJzwt7IC6X6W",
                "items": [
                    {"py": "jī", "hanzi": "机", "vi": "máy móc / sân bay", "note": "Mặt lưỡi êm, không bật hơi"},
                    {"py": "qī", "hanzi": "七", "vi": "số 7", "note": "Mặt lưỡi BẬT HƠI mạnh!"},
                    {"py": "xī", "hanzi": "西", "vi": "phía Tây / đồ vật", "note": "Xát mặt lưỡi êm"},
                    {"py": "qù", "hanzi": "去", "vi": "đi", "note": "u sau q đọc tròn môi là ü!"},
                    {"py": "xué", "hanzi": "学", "vi": "học tập", "note": "xue = x + üe (tròn môi)"},
                    {"py": "jiàn", "hanzi": "见", "vi": "gặp mặt", "note": "Thanh 4 dứt khoát"}
                ]
            },
            {
                "id": "tones_sandhi",
                "title": "Thanh 4, Thanh nhẹ & Biến điệu (3+3, 不, 一)",
                "tip": "Thanh 4 phải đọc dứt khoát từ cao xuống thấp. Thanh nhẹ đọc ngắn = 1/2 âm thường. Hai thanh 3 đi liền (3+3) đọc thành (2+3). Chữ 不 trước thanh 4 đổi thành bú!",
                "videoUrl": "https://www.youtube.com/watch?v=4DQY3Ozrtgw&list=PLbGRE6dBnYmIqmsQO3u-7DJzwt7IC6X6W",
                "items": [
                    {"py": "nǐ hǎo", "hanzi": "你好", "vi": "xin chào", "note": "3 + 3 → đọc thành ní hǎo"},
                    {"py": "bú kèqi", "hanzi": "不客气", "vi": "đừng khách sáo", "note": "不 trước kè (thanh 4) → bú + qi thanh nhẹ"},
                    {"py": "yíxià", "hanzi": "一下", "vi": "một lát", "note": "一 trước thanh 4 → đọc yí"},
                    {"py": "yìbēi", "hanzi": "一杯", "vi": "một cốc", "note": "一 trước thanh 1/2/3 → đọc yì"},
                    {"py": "māma", "hanzi": "妈妈", "vi": "mẹ", "note": "Âm thứ 2 đọc thanh nhẹ ngắn gọn"},
                    {"py": "xiànzài", "hanzi": "现在", "vi": "bây giờ", "note": "2 thanh 4 liên tiếp rơi mạnh dứt khoát"}
                ]
            }
        ]
    }
    (DATA_DIR / "pinyin_drills.json").write_text(json.dumps(pinyin_drills, ensure_ascii=False, indent=2), encoding="utf-8")

    # Build Curated Yangdexin 77-Video Study Roadmap JSON (Grouped cleanly for Mobile!)
    playlist_base = "https://www.youtube.com/watch?list=PLbGRE6dBnYmIqmsQO3u-7DJzwt7IC6X6W&v="
    yangdexin_roadmap = [
        {
            "section": "Nền tảng Phát âm & Phương pháp (Xem đầu tiên)",
            "items": [
                {"no": "Pre 0", "title": "Muốn giỏi tiếng Trung phải học chắc Phát âm", "dur": "2:16:58", "vid": "dIUjMv0ktSY"},
                {"no": "Pre 01", "title": "Nhập môn từ con số 0 — Nền tảng Pinyin (Phần 1)", "dur": "1:50:18", "vid": "JLwy7yGjbj4"},
                {"no": "Pre 02", "title": "Nhập môn từ con số 0 — Nền tảng Pinyin (Phần 2)", "dur": "1:25:11", "vid": "FG2Aebh_Ne0"},
                {"no": "Pre 03", "title": "Nhập môn từ con số 0 — Luyện ghép âm (Phần 3)", "dur": "1:33:32", "vid": "phnL7fSFOm4"},
                {"no": "Âm khó", "title": "Bí quyết phát âm Z - C - S chuẩn Bắc Kinh", "dur": "05:06", "vid": "v5sAClf7gTk"},
                {"no": "Âm khó", "title": "Bí quyết phát âm Zh - Ch - Sh - R cong lưỡi", "dur": "04:43", "vid": "L4BaioI3lAc"},
                {"no": "Âm khó", "title": "Bí quyết phát âm J - Q - X mặt lưỡi", "dur": "04:11", "vid": "GA8KsAX476M"},
                {"no": "Thanh điệu", "title": "Cách đọc chuẩn Thanh 4 & không bỏ qua Thanh nhẹ", "dur": "11:32", "vid": "4DQY3Ozrtgw"},
                {"no": "Mẹo nhớ", "title": "Kinh nghiệm nhớ Chữ Hán 9 năm & Vai trò Âm Hán Việt", "dur": "16:00", "vid": "9gAX8iqEq18"},
                {"no": "Bài khóa", "title": "Phương pháp luyện Nghe - Phát âm - Phản xạ với Bài khóa", "dur": "12:55", "vid": "ds0YqxtG4W8"},
            ]
        },
        {
            "section": "Quyển 1 Giáo trình Hán Ngữ (Bài 1 → Bài 15 · HSK 1)",
            "items": [
                {"no": "Bài 1", "lesson": 1, "title": "Bài 1: Nhập môn — Xin chào (你好)", "dur": "1:21:33", "vid": "c7a2gpVtRIA"},
                {"no": "Bài 2", "lesson": 2, "title": "Bài 2: Tiếng Hán không khó lắm (汉语不太难)", "dur": "1:53:58", "vid": "9A1BJ6WE6t8"},
                {"no": "Bài 3", "lesson": 3, "title": "Bài 3: Ngày mai gặp lại (明天见)", "dur": "1:54:33", "vid": "looteQKbrRE"},
                {"no": "Bài 4", "lesson": 4, "title": "Bài 4: Bạn đi đâu đấy (你去哪儿)", "dur": "1:48:49", "vid": "NFZvpFWui0I"},
                {"no": "Bài 5", "lesson": 5, "title": "Bài 5: Đây là thầy giáo Vương (这是王老师)", "dur": "1:56:33", "vid": "hTrs6z-uqTE"},
                {"no": "Bài 6", "lesson": 6, "title": "Bài 6: Tôi học tiếng Hán (我学习汉语)", "dur": "1:40:33", "vid": "VlLCaowh_ZY"},
                {"no": "Bài 7", "lesson": 7, "title": "Bài 7: Bạn ăn gì (你吃什么)", "dur": "1:51:44", "vid": "MStuxAb-4YM"},
                {"no": "Bài 8", "lesson": 8, "title": "Bài 8: Táo một cân bao nhiêu tiền (苹果一斤多少钱)", "dur": "1:27:20", "vid": "pqjwjRVehA8"},
                {"no": "Bài 9", "lesson": 9, "title": "Bài 9: Tôi đổi tiền Nhân dân tệ (我换人民币)", "dur": "1:54:55", "vid": "LNCWIogBUag"},
                {"no": "Bài 10", "lesson": 10, "title": "Bài 10: Ông ấy sống ở đâu (他住哪儿)", "dur": "1:42:50", "vid": "gfmE_UVq9LY"},
                {"no": "Bài 11", "lesson": 11, "title": "Bài 11: Chúng tôi đều là lưu học sinh", "dur": "1:48:27", "vid": "tEblLFrStoY"},
                {"no": "Bài 12", "lesson": 12, "title": "Bài 12: Bạn học ở đâu (你在哪儿学习)", "dur": "2:03:36", "vid": "arHeNqEs9Ns"},
                {"no": "Bài 13", "lesson": 13, "title": "Bài 13: Đây có phải thuốc Đông y không", "dur": "2:12:57", "vid": "_UElO59VYL0"},
                {"no": "Bài 14", "lesson": 14, "title": "Bài 14: Xe của bạn mới hay cũ", "dur": "2:21:38", "vid": "HgwUnPpabc8"},
                {"no": "Bài 15", "lesson": 15, "title": "Bài 15: Công ty bạn có bao nhiêu nhân viên", "dur": "2:02:33", "vid": "Lh_HIdo4yDg"},
                {"no": "Tổng ôn Q1", "lesson": 0, "title": "Game ôn tập Bộ thủ, Chữ Hán & Lượng từ Quyển 1", "dur": "36:56", "vid": "_Ronch-okh4"},
            ]
        },
        {
            "section": "Quyển 2 Giáo trình Hán Ngữ (Bài 16 → Bài 30 · HSK 2)",
            "items": [
                {"no": "Bài 16", "lesson": 16, "title": "Bài 16: Bạn có thường đến thư viện không", "dur": "1:48:38", "vid": "PcofZx_KOV0"},
                {"no": "Bài 17", "lesson": 17, "title": "Bài 17: Anh ấy đang làm gì đấy", "dur": "1:46:37", "vid": "4wfMFi2kKz0"},
                {"no": "Bài 18", "lesson": 18, "title": "Bài 18: Tôi đi bưu điện gửi bưu kiện", "dur": "1:42:52", "vid": "WilS3cXBR1I"},
                {"no": "Bài 19", "lesson": 19, "title": "Bài 19: Có thể thử được không (可以试试吗)", "dur": "1:40:29", "vid": "luOZyp-kTao"},
                {"no": "Bài 20", "lesson": 20, "title": "Bài 20: Chúc bạn sinh nhật vui vẻ", "dur": "1:28:21", "vid": "kE5mYRNVloI"},
                {"no": "Bài 21", "lesson": 21, "title": "Bài 21: Ngày mai 7h15 chúng ta xuất phát", "dur": "1:46:21", "vid": "TZE3ISI7Wfw"},
                {"no": "Bài 22", "lesson": 22, "title": "Bài 22: Tôi định mời giáo viên dạy Kinh kịch", "dur": "1:24:11", "vid": "U5q-ReH0Q8E"},
                {"no": "Bài 23", "lesson": 23, "title": "Bài 23: Bên trong trường có bưu điện không", "dur": "1:37:20", "vid": "eFaAhasCfoE"},
                {"no": "Bài 24", "lesson": 24, "title": "Bài 24: Tôi muốn học Thái Cực Quyền", "dur": "1:26:53", "vid": "MFAjevUsLjg"},
                {"no": "Bài 25", "lesson": 25, "title": "Bài 25: Cô ấy học rất giỏi (她学得很好)", "dur": "1:52:40", "vid": "RqviLA6ZVfI"},
                {"no": "Bài 26", "lesson": 26, "title": "Bài 26: Điền Phương đi đâu rồi", "dur": "1:58:53", "vid": "X0aeMyS2ebg"},
                {"no": "Bài 27", "lesson": 27, "title": "Bài 27:玛丽 khóc rồi (玛丽哭了)", "dur": "1:57:42", "vid": "MQvsAo--itI"},
                {"no": "Bài 28", "lesson": 28, "title": "Bài 28: Tôi ăn sáng xong là tới ngay", "dur": "2:11:44", "vid": "FVoOoI9ty2g"},
                {"no": "Bài 29", "lesson": 29, "title": "Bài 29: Tôi đều làm đúng hết rồi", "dur": "3:50:00", "vid": "9kcKTSRLouY"},
                {"no": "Bài 30", "lesson": 30, "title": "Bài 30: Tôi đến được hơn hai tháng rồi", "dur": "1:54:49", "vid": "mpcRWUp8C98"},
            ]
        }
    ]
    for sec in yangdexin_roadmap:
        for it in sec["items"]:
            it["url"] = playlist_base + it["vid"]
    (DATA_DIR / "yangdexin_playlist.json").write_text(
        json.dumps(yangdexin_roadmap, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    print(
        f"Done! HSK1 now has {len(hsk_packs[1])} words, HSK2 has {len(hsk_packs[2])} words "
        f"(+{added_from_122} from CVM 122, enriched {enriched}). Lookup entries: {len(lookup)}."
    )


if __name__ == "__main__":
    main()
