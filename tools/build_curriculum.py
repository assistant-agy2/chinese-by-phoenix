# -*- coding: utf-8 -*-
"""Generate authentic HSK 1-9 curriculum, Hanzi families, confusable pairs, listening/dictation lessons, sentence prompts, and Vietnamese guides."""
import json
import pathlib

DATA_DIR = pathlib.Path(r"D:\AI\Chinese_Lexis_Mastery\public\data")
DATA_DIR.mkdir(parents=True, exist_ok=True)

# ---------------------------------------------------------------------------
# 1. HSK 1 - 9 Contextual Vocabulary Packs
# Schema: (hanzi, pinyin, hanViet, meaning, topic, collocations, example, examplePinyin, exampleVi, mnemonic)
# ---------------------------------------------------------------------------
HSK_RAW = {
    1: [
        ("你好", "nǐ hǎo", "nhĩ hảo", "xin chào", "Chào hỏi", ["你好吗 (bạn khỏe không)", "大家你好 (chào mọi người)"], "你好，很高兴认识你。", "Nǐ hǎo, hěn gāoxìng rènshi nǐ.", "Xin chào, rất vui được làm quen với bạn.", "Người (亻) bên bạn (尔) kèm nụ cười tốt đẹp của mẹ con (女+子 = 好)."),
        ("谢谢", "xièxie", "tạ tạ", "cảm ơn", "Chào hỏi", ["谢谢你 (cảm ơn bạn)", "非常感谢 (vô cùng cảm ơn)"], "谢谢你的帮助。", "Xièxie nǐ de bāngzhù.", "Cảm ơn sự giúp đỡ của bạn.", "Lời nói (讠) cúi mình (身) đúng chừng mực từng tấc (寸) để tạ ơn."),
        ("不客气", "bú kèqi", "bất khách khí", "đừng khách sáo", "Chào hỏi", ["别客气 (đừng khách sáo)"], "不用谢，不客气！", "Búyòng xiè, bú kèqi!", "Không cần cảm ơn, đừng khách sáo!", "Chữ 不 đứng trước thanh 4 (kè) biến điệu đọc thành bú."),
        ("学习", "xuéxí", "học tập", "học, học tập", "Trường học", ["学习汉语 (học tiếng Hán)", "努力学习 (chăm chỉ học)"], "我每天都在家学习汉语。", "Wǒ měitiān dōu zài jiā xuéxí Hànyǔ.", "Mỗi ngày tôi đều học tiếng Trung ở nhà.", "Đứa trẻ (子) dưới mái nhà (冖) tập vỗ cánh (习) mỗi ngày."),
        ("老师", "lǎoshī", "lão sư", "giáo viên, thầy cô", "Trường học", ["王老师 (thầy/cô Vương)", "汉语老师 (giáo viên tiếng Trung)"], "王老师教我们写汉字。", "Wáng lǎoshī jiāo wǒmen xiě Hànzì.", "Thầy Vương dạy chúng tôi viết chữ Hán.", "Người lớn tuổi dày kinh nghiệm (老) làm bậc thầy chỉ dạy (师)."),
        ("朋友", "péngyou", "bằng hữu", "bạn bè", "Con người", ["好朋友 (bạn thân)", "交朋友 (kết bạn)"], "他是我的中国朋友。", "Tā shì wǒ de Zhōngguó péngyou.", "Anh ấy là người bạn Trung Quốc của tôi.", "Hai vầng trăng (月+月 = 朋) song hành và hai bàn tay nắm lấy nhau (友)."),
        ("休息", "xiūxi", "hưu tức", "nghỉ ngơi", "Sinh hoạt", ["休息一下 (nghỉ một lát)", "早点休息 (nghỉ sớm một chút)"], "工作累了就休息一下吧。", "Gōngzuò lèi le jiù xiūxi yíxià ba.", "Làm việc mệt rồi thì nghỉ ngơi một lát đi.", "休 = Người (亻) dựa lưng vào gốc cây (木); 息 = Hơi thở tự mình (自) lắng về tim (心)."),
        ("看书", "kànshū", "khán thư", "đọc sách", "Trường học", ["喜欢看书 (thích đọc sách)", "在图书馆看书 (đọc sách ở thư viện)"], "周末我喜欢安静地看书。", "Zhōumò wǒ xǐhuan ānjìng de kànshū.", "Cuối tuần tôi thích yên tĩnh đọc sách.", "看 = Bàn tay (手) che lên trên mắt (目) để nhìn kỹ từng trang sách (书)."),
        ("喝茶", "hē chá", "hát trà", "uống trà", "Ẩm thực", ["喝一杯茶 (uống một tách trà)", "喝绿茶 (uống trà xanh)"], "爸爸早上喜欢喝热茶。", "Bàba zǎoshang xǐhuan hē rè chá.", "Buổi sáng bố thích uống trà nóng.", "喝 có bộ khẩu (口 - dùng miệng uống); 茶 có bộ thảo (艹 - cỏ cây) ở trên và mộc (木) ở dưới."),
        ("买东西", "mǎi dōngxi", "mãi đông tây", "mua đồ, mua sắm", "Mua sắm", ["去商店买东西 (đi cửa hàng mua đồ)"], "妈妈去超市买东西了。", "Māma qù chāoshì mǎi dōngxi le.", "Mẹ đi siêu thị mua đồ rồi.", "Phân biệt 买 (mua - đầu trơn chưa có hàng) và 卖 (bán - có thêm dấu thập 十 trên đầu)."),
        ("今天", "jīntiān", "kim thiên", "hôm nay", "Thời gian", ["今天早上 (sáng nay)", "今天天气 (thời tiết hôm nay)"], "今天天气非常好。", "Jīntiān tiānqì fēicháng hǎo.", "Hôm nay thời tiết vô cùng đẹp.", "今 (kim - hiện tại, không có dấu chấm dưới) + 天 (thiên - bầu trời trên đầu người 大)."),
        ("明天", "míngtiān", "minh thiên", "ngày mai", "Thời gian", ["明天见 (hẹn gặp ngày mai)", "明天上午 (sáng mai)"], "我们明天早上八点见。", "Wǒmen míngtiān zǎoshang bā diǎn jiàn.", "Sáng mai 8 giờ chúng ta gặp nhau nhé.", "明 = Mặt trời (日) + Mặt trăng (月) chiếu sáng mở ra ngày mai."),
        ("高兴", "gāoxìng", "cao hứng", "vui vẻ, phấn khởi", "Cảm xúc", ["很高兴 (rất vui)", "高兴地说 (vui vẻ nói)"], "听到这个消息她很高兴。", "Tīngdào zhège xiāoxi tā hěn gāoxìng.", "Nghe tin này cô ấy rất vui.", "Lầu cao (高) rộn ràng niềm hứng khởi (兴)."),
        ("喜欢", "xǐhuan", "hỷ hoan", "thích, yêu thích", "Cảm xúc", ["最喜欢 (thích nhất)", "喜欢听音乐 (thích nghe nhạc)"], "你喜欢吃中国菜吗？", "Nǐ xǐhuan chī Zhōngguó cài ma?", "Bạn có thích ăn món Trung Quốc không?", "Tiếng trống vui mừng (喜) kèm nụ cười hân hoan (欢)."),
        ("医院", "yīyuàn", "y viện", "bệnh viện", "Địa điểm", ["去医院 (đi bệnh viện)", "在医院工作 (làm ở bệnh viện)"], "姐姐在一家大医院工作。", "Jiějie zài yì jiā dà yīyuàn gōngzuò.", "Chị gái làm việc tại một bệnh viện lớn.", "Hộp đựng dụng cụ chữa bệnh (医) trong khuôn viên tường bao (院)."),
        ("现在", "xiànzài", "hiện tại", "bây giờ, hiện tại", "Thời gian", ["从现在开始 (bắt đầu từ bây giờ)"], "现在几点了？", "Xiànzài jǐ diǎn le?", "Bây giờ là mấy giờ rồi?", "Viên ngọc (王) hiện rõ trước mắt (见 = 现) ngay trên mặt đất (土 = 在)."),
        ("打电话", "dǎ diànhuà", "đả điện thoại", "gọi điện thoại", "Giao tiếp", ["给我打电话 (gọi điện cho tôi)"], "晚上回家后请给我打电话。", "Wǎnshang huí jiā hòu qǐng gěi wǒ dǎ diànhuà.", "Tối về nhà xong nhớ gọi điện cho tôi nhé.", "Dùng tay (扌) bấm (打) truyền lời nói (话) qua dòng điện (电)."),
        ("飞机", "fēijī", "phi cơ", "máy bay", "Đi lại", ["坐飞机 (đi máy bay)", "飞机票 (vé máy bay)"], "明天我坐飞机去北京。", "Míngtiān wǒ zuò fēijī qù Běijīng.", "Ngày mai tôi đi máy bay tới Bắc Kinh.", "Đôi cánh bay vút lên trời (飞) của cỗ máy (机)."),
        ("漂亮", "piàoliang", "phiêu lượng", "đẹp, xinh đẹp", "Miêu tả", ["很漂亮 (rất xinh)", "漂亮的衣服 (quần áo đẹp)"], "这件白色的衣服真漂亮。", "Zhè jiàn báisè de yīfu zhēn piàoliang.", "Bộ quần áo màu trắng này đẹp thật.", "Dòng nước (氵) bồng bềnh (漂) và ánh sáng rực rỡ trên lầu cao (亮)."),
        ("认识", "rènshi", "nhận thức", "quen biết, nhận ra", "Giao tiếp", ["认识新朋友 (quen bạn mới)", "不认识这个字 (không biết chữ này)"], "我认识他已经三年了。", "Wǒ rènshi tā yǐjīng sān nián le.", "Tôi quen biết anh ấy đã ba năm rồi.", "Cả hai chữ đều có bộ ngôn (讠): qua trò chuyện mới quen biết nhau."),
    ],
    2: [
        ("准备", "zhǔnbèi", "chuẩn bị", "chuẩn bị, định", "Hành động", ["准备好了 (chuẩn bị xong rồi)", "准备考试 (ôn chuẩn bị thi)"], "我已经准备好明天的会议了。", "Wǒ yǐjīng zhǔnbèi hǎo míngtiān de huìyì le.", "Tôi đã chuẩn bị xong cho cuộc họp ngày mai rồi.", "Ngắm chuẩn xác như chim ưng (隹) trên mặt băng (冫) và dự trữ đầy đủ ở ruộng (田 = 备)."),
        ("觉得", "juéde", "giác đắc", "cảm thấy, cho rằng", "Suy nghĩ", ["我觉得 (tôi thấy rằng)", "觉得很累 (thấy rất mệt)"], "你觉得这本书怎么样？", "Nǐ juéde zhè běn shū zěnmeyàng?", "Bạn thấy cuốn sách này thế nào?", "Mở mắt nhận ra (见 -> 觉) và bước đi thu nhận được (彳 -> 得)."),
        ("意思", "yìsi", "ý tứ", "ý nghĩa, thú vị", "Ngôn ngữ", ["什么意思 (nghĩa là gì)", "很有意思 (rất thú vị)"], "这句话是什么意思？", "Zhè jù huà shì shénme yìsi?", "Câu nói này có nghĩa là gì?", "Âm thanh (音) vang trong tim (心 = 意) và suy ngẫm trong đầu/tim (田+心 = 思)."),
        ("帮忙", "bāngmáng", "bang mang", "giúp đỡ", "Giao tiếp", ["帮个忙 (giúp một việc)", "互相帮忙 (giúp đỡ lẫn nhau)"], "谢谢你今天来帮忙。", "Xièxie nǐ jīntiān lái bāngmáng.", "Cảm ơn bạn hôm nay đã tới giúp.", "Từ 离合词 (ly hợp): khi thêm tân ngữ phải tách thành 帮我的忙."),
        ("便宜", "piányí", "tiện nghi", "rẻ (giá cả)", "Mua sắm", ["很便宜 (rất rẻ)", "便宜一点儿 (rẻ hơn một chút)"], "这家水果店的东西又新鲜又便宜。", "Zhè jiā shuǐguǒdiàn de dōngxi yòu xīnxiān yòu piányí.", "Đồ của tiệm trái cây này vừa tươi vừa rẻ.", "Lưu ý đa âm: đọc piányí là rẻ, còn đọc fāngbiàn (方便) là thuận tiện!"),
        ("晴天", "qíngtiān", "tình thiên", "trời nắng, quang đãng", "Thời tiết", ["大晴天 (ngày nắng đẹp)"], "下了三天雨，今天终于晴天了。", "Xià le sān tiān yǔ, jīntiān zhōngyú qíngtiān le.", "Mưa ba ngày liền, hôm nay cuối cùng cũng nắng rồi.", "Mặt trời (日) tỏa trên bầu trời xanh (青) -> 晴 (phân biệt với 睛 có bộ Mắt 目)."),
        ("眼睛", "yǎnjing", "nhãn tinh", "đôi mắt", "Cơ thể", ["大眼睛 (mắt to)", "闭上眼睛 (nhắm mắt lại)"], "看电脑太久要让眼睛休息一下。", "Kàn diànnǎo tài jiǔ yào ràng yǎnjing xiūxi yíxià.", "Nhìn máy tính lâu quá phải cho mắt nghỉ ngơi một chút.", "Cả hai chữ đều có bộ Mục (目 - con mắt) đứng bên trái!"),
        ("锻炼", "duànliàn", "đoàn luyện", "tập luyện, rèn luyện", "Sức khỏe", ["锻炼身体 (tập thể dục)", "每天锻炼 (tập luyện mỗi ngày)"], "爷爷每天早上都去公园锻炼身体。", "Yéye měitiān zǎoshang dōu qù gōngyuán duànliàn shēntǐ.", "Ông nội sáng nào cũng ra công viên tập thể dục.", "Rèn kim loại (钅= 锻) và nung lửa (火 = 炼) như rèn sức khỏe."),
        ("旅游", "lǚyóu", "lữ du", "du lịch", "Đi lại", ["去中国旅游 (đi du lịch Trung Quốc)", "喜欢旅游 (thích du lịch)"], "暑假我们打算去上海旅游。", "Shǔjià wǒmen dǎsuàn qù Shànghǎi lǚyóu.", "Kỳ nghỉ hè chúng tôi dự định đi Thượng Hải du lịch.", "Đoàn người dưới ngọn cờ (方 -> 旅) bơi lội khám phá khắp dòng sông (氵-> 游)."),
        ("问题", "wèntí", "vấn đề", "câu hỏi, vấn đề", "Công việc", ["没问题 (không thành vấn đề)", "回答问题 (trả lời câu hỏi)"], "如果你有问题，随时可以问我。", "Rúguǒ nǐ yǒu wèntí, suíshí kěyǐ wèn wǒ.", "Nếu bạn có câu hỏi, bất cứ lúc nào cũng có thể hỏi tôi.", "Mở miệng (口) ngay trước cửa (门 = 问) để nêu ra đầu đề chính (页 = 题)."),
        ("开始", "kāishǐ", "khai thủy", "bắt đầu", "Thời gian", ["开始上课 (bắt đầu vào học)", "从头开始 (bắt đầu lại từ đầu)"], "电影八点开始，我们快走吧。", "Diànyǐng bā diǎn kāishǐ, wǒmen kuài zǒu ba.", "Phim 8 giờ bắt đầu, chúng ta đi nhanh thôi.", "Hai tay mở chốt cửa (开) khởi đầu sự sống mới (女+台 = 始)."),
        ("告诉", "gàosu", "cáo tố", "nói cho biết, bảo", "Giao tiếp", ["告诉我 (nói cho tôi biết)", "别告诉别人 (đừng nói với ai)"], "请把你的决定告诉我。", "Qǐng bǎ nǐ de juédìng gàosu wǒ.", "Xin hãy cho tôi biết quyết định của bạn.", "Dùng lời nói (讠trong 诉) thông báo rõ ràng (告)."),
        ("希望", "xīwàng", "hy vọng", "hy vọng, mong muốn", "Cảm xúc", ["希望成功 (hy vọng thành công)", "充满希望 (tràn đầy hy vọng)"], "希望你周末玩得开心！", "Xīwàng nǐ zhōumò wán de kāixīn!", "Chúc/hy vọng cuối tuần bạn chơi thật vui!", "Ngước nhìn vầng trăng (月) từ xa để ước vọng (望)."),
        ("已经", "yǐjīng", "dĩ kinh", "đã, rồi", "Ngữ pháp", ["已经到了 (đã đến rồi)", "已经晚了 (đã muộn rồi)"], "他已经回家了，你明天再来吧。", "Tā yǐjīng huí jiā le, nǐ míngtiān zài lái ba.", "Anh ấy đã về nhà rồi, ngày mai bạn lại tới nhé.", "Lưu ý chữ 已 (dĩ - nét trái nhô lên một nửa), đừng nhầm với 己 (kỷ - hở hoàn toàn)."),
        ("口渴", "kǒukě", "khẩu khát", "khát nước", "Sinh hoạt", ["觉得口渴 (thấy khát nước)"], "走了这么多路，我有点儿口渴。", "Zǒu le zhème duō lù, wǒ yǒudiǎnr kǒukě.", "Đi bộ nhiều thế này, tôi hơi khát nước rồi.", "Mẹo vàng: Khát (渴) thì thiếu nước nên có bộ Thủy (氵); Uống (喝) dùng miệng nên có bộ Khẩu (口)!"),
    ],
    3: [
        ("环境", "huánjìng", "hoàn cảnh", "môi trường, hoàn cảnh", "Xã hội", ["保护环境 (bảo vệ môi trường)", "工作环境 (môi trường làm việc)"], "这里的学习环境非常安静。", "Zhèlǐ de xuéxí huánjìng fēicháng ānjìng.", "Môi trường học tập ở đây rất yên tĩnh.", "Vòng ngọc bao quanh (王 -> 环) vùng đất biên giới (土+竟 -> 境)."),
        ("习惯", "xíguàn", "tập quán", "thói quen; quen với", "Đời sống", ["好习惯 (thói quen tốt)", "习惯早起 (quen dậy sớm)"], "我已经习惯了北京的天气。", "Wǒ yǐjīng xíguàn le Běijīng de tiānqì.", "Tôi đã quen với thời tiết ở Bắc Kinh rồi.", "Tập đi tập lại (习) thành nếp quen trong lòng (忄+贯 = 惯)."),
        ("认真", "rènzhēn", "nhận chân", "nghiêm túc, chăm chỉ", "Thái độ", ["认真学习 (học nghiêm túc)", "工作认真 (làm việc cẩn thận)"], "她做每一件事都非常认真。", "Tā zuò měi yí jiàn shì dōu fēicháng rènzhēn.", "Cô ấy làm bất cứ việc gì cũng vô cùng nghiêm túc.", "Nhận thức bằng lời (认) và giữ trọn sự chân thật (真)."),
        ("决定", "juédìng", "quyết định", "quyết định", "Hành động", ["做决定 (đưa ra quyết định)", "决定去留学 (quyết định đi du học)"], "我决定明年去中国留学。", "Wǒ juédìng míngnián qù Zhōngguó liúxué.", "Tôi quyết định năm sau đi du học Trung Quốc.", "Dòng nước phá bờ dứt khoát (决) rồi an định dưới mái nhà (宀 -> 定)."),
        ("放心", "fàngxīn", "phóng tâm", "yên tâm", "Cảm xúc", ["请放心 (xin hãy yên tâm)", "对她很放心 (rất yên tâm về cô ấy)"], "你放心吧，这件事交给我。", "Nǐ fàngxīn ba, zhè jiàn shì jiāo gěi wǒ.", "Bạn cứ yên tâm đi, việc này giao cho tôi.", "Buông lỏng (放) nỗi lo trong trái tim (心) xuống."),
        ("着急", "zháojí", "trước cấp", "sốt ruột, lo lắng", "Cảm xúc", ["别着急 (đừng sốt ruột)", "急得哭了 (cuống đến phát khóc)"], "离火车开还有一小时，你别着急。", "Lí huǒchē kāi hái yǒu yì xiǎoshí, nǐ bié zháojí.", "Còn 1 tiếng nữa tàu mới chạy, bạn đừng sốt ruột.", "Lòng (心 dưới chữ 急) nóng như lửa đốt."),
        ("满意", "mǎnyì", "mãn ý", "hài lòng, vừa ý", "Cảm xúc", ["非常满意 (rất hài lòng)", "对结果满意 (hài lòng với kết quả)"], "经理对我们这次的方案很满意。", "Jīnglǐ duì wǒmen zhè cì de fāng'àn hěn mǎnyì.", "Giám đốc rất hài lòng với phương án lần này của chúng tôi.", "Nước đầy tràn (氵-> 满) đúng như ý nguyện trong tim (意)."),
        ("影响", "yǐngxiǎng", "ảnh hưởng", "ảnh hưởng, tác động", "Xã hội", ["受影响 (chịu ảnh hưởng)", "产生影响 (tạo ra ảnh hưởng)"], "睡眠不足会影响第二天的工作。", "Shuìmián bùzú huì yǐngxiǎng dì-èr tiān de gōngzuò.", "Thiếu ngủ sẽ ảnh hưởng đến công việc ngày hôm sau.", "Như bóng hình (彡 -> 影) và tiếng vang vọng lại (口+向 -> 响)."),
        ("参加", "cānjiā", "tham gia", "tham gia, tham dự", "Hoạt động", ["参加比赛 (tham gia cuộc thi)", "参加会议 (dự họp)"], "欢迎大家参加今天的讨论。", "Huānyíng dàjiā cānjiā jīntiān de tǎolùn.", "Hoan nghênh mọi người tham gia buổi thảo luận hôm nay.", "Cùng góp mặt (参) thêm sức lực và tiếng nói (力+口 = 加)."),
        ("安排", "ānpái", "an bài", "sắp xếp, bố trí", "Công việc", ["安排时间 (sắp xếp thời gian)", "听从安排 (theo sự sắp xếp)"], "下周的日程我已经安排好了。", "Xià zhōu de rìchéng wǒ yǐjīng ānpái hǎo le.", "Lịch trình tuần tới tôi đã sắp xếp ổn thỏa rồi.", "Giữ yên ổn (安) và dùng tay (扌) xếp đặt ngay hàng thẳng lối (排)."),
        ("经验", "jīngyàn", "kinh nghiệm", "kinh nghiệm", "Công việc", ["工作经验 (kinh nghiệm làm việc)", "积累经验 (tích lũy kinh nghiệm)"], "张老师有二十年的教学经验。", "Zhāng lǎoshī yǒu èrshí nián de jiàoxué jīngyàn.", "Thầy Trương có 20 năm kinh nghiệm giảng dạy.", "Sợi tơ dệt dọc (纟-> 经) và con ngựa đã qua thử thách kiểm chứng (马 -> 验)."),
        ("办法", "bànfǎ", "biện pháp", "cách giải quyết, biện pháp", "Tư duy", ["想办法 (nghĩ cách)", "好办法 (cách hay)"], "别担心，我们一定能找到办法。", "Bié dānxīn, wǒmen yídìng néng zhǎodào bànfǎ.", "Đừng lo lắng, chúng ta nhất định sẽ tìm ra cách.", "Dùng sức lực cùng hai giọt mồ hôi (力 + hai chấm = 办) tìm ra phương pháp (法)."),
    ],
    4: [
        ("坚持", "jiānchí", "kiên trì", "kiên trì, bền bỉ", "Phẩm chất", ["坚持到底 (kiên trì đến cùng)", "坚持锻炼 (kiên trì tập luyện)"], "学外语最重要的是每天坚持。", "Xué wàiyǔ zuì zhòngyào de shì měitiān jiānchí.", "Học ngoại ngữ quan trọng nhất là kiên trì mỗi ngày.", "Đất cứng vững chãi (土 dưới 坚) và bàn tay nắm giữ không buông (扌+寺 = 持)."),
        ("交流", "jiāoliú", "giao lưu", "giao tiếp, trao đổi", "Giao tiếp", ["文化交流 (giao lưu văn hóa)", "互相交流 (trao đổi với nhau)"], "多和母语者交流能提高口语。", "Duō hé mǔyǔzhě jiāoliú néng tígāo kǒuyǔ.", "Trò chuyện nhiều với người bản xứ giúp nâng cao khẩu ngữ.", "Đan xen qua lại (交) trôi chảy như dòng nước (氵-> 流)."),
        ("积累", "jīlěi", "tích lũy", "tích lũy, gom góp", "Học tập", ["积累词汇 (tích lũy từ vựng)", "长期积累 (tích lũy lâu dài)"], "阅读是积累词汇最好的方法。", "Yuèdú shì jīlěi cíhuì zuì hǎo de fāngfǎ.", "Đọc hiểu là phương pháp tích lũy từ vựng tốt nhất.", "Gom từng bó lúa (禾 -> 积) và cuộn từng sợi tơ (糸 -> 累)."),
        ("责任", "zérèn", "trách nhiệm", "trách nhiệm", "Công việc", ["负责任 (có trách nhiệm)", "承担责任 (gánh vác trách nhiệm)"], "做人要对自己的选择负责任。", "Zuòrén yào duì zìjǐ de xuǎnzé fù zérèn.", "Làm người phải chịu trách nhiệm với lựa chọn của mình.", "Món nợ quý giá (贝 dưới 责) mà con người (亻) gánh vác (任)."),
        ("顺便", "shùnbiàn", "thuận tiện", "nhân tiện, tiện thể", "Giao tiếp", ["顺便买杯咖啡 (tiện thể mua ly cà phê)"], "你去超市的话，顺便帮我买瓶牛奶。", "Nǐ qù chāoshì dehuà, shùnbiàn bāng wǒ mǎi píng niúnǎi.", "Nếu bạn đi siêu thị thì tiện thể mua giúp tôi chai sữa nhé.", "Thuận theo dòng chảy (川 -> 顺) một cách tiện lợi (便)."),
        ("误会", "wùhuì", "ngộ hội", "hiểu lầm", "Giao tiếp", ["消除误会 (xóa bỏ hiểu lầm)", "引起误会 (gây hiểu lầm)"], "对不起，刚才是我误会你的意思了。", "Duìbuqǐ, gāngcái shì wǒ wùhuì nǐ de yìsi le.", "Xin lỗi, vừa nãy là tôi hiểu lầm ý của bạn rồi.", "Lời nói (讠) sai lệch (吴 -> 误) trong lúc tiếp nhận ý hiểu (会)."),
        ("鼓励", "gǔlì", "cổ lệ", "khích lệ, động viên", "Cảm xúc", ["互相鼓励 (động viên nhau)", "鼓励孩子 (khích lệ con trẻ)"], "老师的鼓励让我重新找回了信心。", "Lǎoshī de gǔlì ràng wǒ chóngxīn zhǎohuí le xìnxīn.", "Sự khích lệ của thầy cô giúp tôi tìm lại sự tự tin.", "Đánh trống (鼓) cổ vũ và tiếp thêm sức mạnh (力 trong 励)."),
        ("耐心", "nàixīn", "nại tâm", "kiên nhẫn, nhẫn nại", "Phẩm chất", ["很有耐心 (rất kiên nhẫn)", "耐心地解释 (kiên nhẫn giải thích)"], "她总是很耐心地回答学生的问题。", "Tā zǒngshì hěn nàixīn de huídá xuésheng de wèntí.", "Cô ấy luôn kiên nhẫn trả lời câu hỏi của học sinh.", "Bền bỉ chịu đựng từng tấc (寸 -> 耐) từ trong tâm (心)."),
        ("质量", "zhìliàng", "chất lượng", "chất lượng", "Kinh tế", ["提高质量 (nâng cao chất lượng)", "生活质量 (chất lượng cuộc sống)"], "这家工厂非常重视产品的质量。", "Zhè jiā gōngchǎng fēicháng zhòngshì chǎnpǐn de zhìliàng.", "Nhà máy này rất coi trọng chất lượng sản phẩm.", "Giá trị cốt lõi (贝 trong 质) đem đặt lên bàn cân đo đếm (量)."),
        ("适应", "shìyìng", "thích ứng", "thích nghi, thích ứng", "Đời sống", ["适应新环境 (thích nghi môi trường mới)"], "刚来的时候不太习惯，现在完全适应了。", "Gāng lái de shíhou bú tài xíguàn, xiànzài wánquán shìyìng le.", "Lúc mới đến chưa quen lắm, giờ hoàn toàn thích nghi rồi.", "Bước đi (辶 -> 适) ứng biến phù hợp dưới mái nhà mới (广 -> 应)."),
    ],
    5: [
        ("效率", "xiàolǜ", "hiệu suất", "hiệu suất, năng suất", "Công việc", ["工作效率 (hiệu suất công việc)", "提高效率 (tăng hiệu suất)"], "合理规划时间能大大提高学习效率。", "Hélǐ guīhuà shíjiān néng dàdà tígāo xuéxí xiàolǜ.", "Quy hoạch thời gian hợp lý giúp tăng mạnh hiệu suất học tập.", "Sức tác động (攵 -> 效) đạt tỷ lệ cao nhất (率)."),
        ("把握", "bǎwò", "bả ác", "nắm bắt; sự chắc chắn", "Cơ hội", ["把握机会 (nắm bắt cơ hội)", "很有把握 (rất nắm chắc)"], "我们要学会把握每一次锻炼的机会。", "Wǒmen yào xuéhuì bǎwò měi yí cì duànliàn de jīhuì.", "Chúng ta cần học cách nắm bắt mỗi cơ hội rèn luyện.", "Cả hai chữ đều có bộ Thủ (扌): đưa tay nắm chặt lấy cơ hội."),
        ("细节", "xìjié", "tế tiết", "chi tiết nhỏ", "Tư duy", ["注意细节 (chú ý chi tiết)", "关键细节 (chi tiết then chốt)"], "成功往往取决于你是否注意细节。", "Chénggōng wǎngwǎng qǔjué yú nǐ shìfǒu zhùyì xìjié.", "Thành công thường phụ thuộc vào việc bạn có chú ý chi tiết hay không.", "Sợi tơ mảnh (纟-> 细) và từng đốt tre nhỏ (艹/⺮ -> 节)."),
        ("犹豫", "yóuyù", "do dự", "do dự, chần chừ", "Tâm lý", ["毫不犹豫 (không chút do dự)", "犹豫不决 (do dự không quyết)"], "机会来临时，千万不要犹豫。", "Jīhuì láilín shí, qiānwàn búyào yóuyù.", "Khi cơ hội tới, tuyệt đối đừng chần chừ do dự.", "Con khỉ (犭-> 犹) ngó trước ngó sau và con voi (象 -> 豫) bước đi ngập ngừng."),
        ("沟通", "gōutōng", "câu thông", "trao đổi, kết nối thông suốt", "Công sở", ["有效沟通 (giao tiếp hiệu quả)", "加强沟通 (tăng cường trao đổi)"], "团队合作离不开及时有效的沟通。", "Tuánduì hézuò líbukāi jíshí yǒuxiào de gōutōng.", "Làm việc nhóm không thể thiếu sự trao đổi kịp thời và hiệu quả.", "Khơi dòng mương nước (氵-> 沟) để đường đi thông suốt (辶 -> 通)."),
        ("独立", "dúlì", "độc lập", "độc lập, tự lập", "Phẩm chất", ["独立思考 (tư duy độc lập)", "经济独立 (độc lập tài chính)"], "大学生活让我学会了独立解决问题。", "Dàxué shēnghuó ràng wǒ xuéhuì le dúlì jiějué wèntí.", "Cuộc sống đại học giúp tôi học được cách độc lập giải quyết vấn đề.", "Một mình (独) đứng vững trên đôi chân (立)."),
        ("承担", "chéngdān", "thừa đam", "đảm nhận, gánh vác", "Công việc", ["承担费用 (chịu chi phí)", "勇于承担 (dũng cảm gánh vác)"], "作为负责人，他主动承担了这次失误。", "Zuòwéi fùzérén, tā zhǔdòng chéngdān le zhè cì shīwù.", "Là người phụ trách, anh ấy chủ động nhận trách nhiệm sai sót lần này.", "Hai tay nâng đỡ (承) và đôi vai gánh vác (扌+旦 = 担)."),
        ("趋势", "qūshì", "xu thế", "xu hướng, xu thế", "Kinh tế", ["发展趋势 (xu thế phát triển)", "未来趋势 (xu hướng tương lai)"], "数字化办公已经成为明显的趋势。", "Shùzìhuà bàngōng yǐjīng chéngwéi míngxiǎn de qūshì.", "Văn phòng số hóa đã trở thành xu thế rõ rệt.", "Bước chạy tiến tới (走 -> 趋) tạo thành thế lực mạnh mẽ (力 -> 势)."),
    ],
    6: [
        ("潜移默化", "qiányí-mòhuà", "tiềm di mặc hóa", "mưa dầm thấm lâu, thay đổi ngầm", "Thành ngữ", ["潜移默化的影响 (ảnh hưởng thấm dần)"], "家庭环境对孩子有着潜移默化的影响。", "Jiātíng huánjìng duì háizi yǒuzhe qiányí-mòhuà de yǐngxiǎng.", "Môi trường gia đình có sức ảnh hưởng mưa dầm thấm lâu đối với trẻ.", "Lặn ngầm dưới nước (潜) dịch chuyển (移) âm thầm (默) chuyển hóa (化)."),
        ("举一反三", "jǔyī-fǎnsān", "cử nhất phản tam", "học một hiểu mười, suy rộng ra", "Học tập", ["学会举一反三 (biết học một suy ba)"], "学偏旁部首能帮我们做到举一反三。", "Xué piānpáng bùshǒu néng bāng wǒmen zuòdào jǔyī-fǎnsān.", "Học bộ thủ giúp chúng ta đạt tới mức học một biết ba.", "Nêu ra 1 góc (举一) mà suy ngược ra được 3 góc còn lại (反三)."),
        ("权衡", "quánhéng", "quyền hành", "cân nhắc thiệt hơn", "Tư duy", ["权衡利弊 (cân nhắc lợi hại)", "再三权衡 (cân nhắc kỹ lưỡng)"], "做重大决定前必须仔细权衡利弊。", "Zuò zhòngdà juédìng qián bìxū zǐxì quánhéng lìbì.", "Trước khi đưa ra quyết định lớn phải cân nhắc kỹ lợi hại.", "Quả cân (权) và đòn cân (衡) đặt lên bàn cân so sánh."),
        ("协调", "xiétiáo", "hiệp điều", "điều phối, phối hợp hài hòa", "Quản lý", ["协调各方 (điều phối các bên)", "动作协调 (động tác nhịp nhàng)"], "项目经理需要协调不同部门的进度。", "Xiàngmù jīnglǐ xūyào xiétiáo bùtóng bùmén de jìndù.", "Quản lý dự án cần điều phối tiến độ của các phòng ban khác nhau.", "Chung sức đồng lòng (十+办 = 协) và dùng lời điều chỉnh hài hòa (讠+周 = 调)."),
        ("脚踏实地", "jiǎotà-shídì", "cước đạp thực địa", "vững vàng thực tế, làm từng bước chắc chắn", "Thành ngữ", ["脚踏实地地努力 (nỗ lực thực chất từng bước)"], "学习语言没有捷径，唯有脚踏实地。", "Xuéxí yǔyán méiyǒu jiéjìng, wéiyǒu jiǎotà-shídì.", "Học ngôn ngữ không có đường tắt, chỉ có bước đi vững chắc thực tế.", "Bàn chân (脚) giẫm vững (踏) trên mặt đất thật (实地)."),
        ("敏锐", "mǐnruì", "mẫn nhuệ", "nhạy bén, sắc sảo", "Năng lực", ["目光敏锐 (ánh mắt sắc bén)", "敏锐的洞察力 (sự thấu suốt nhạy bén)"], "优秀的记者通常具有敏锐的观察力。", "Yōuxiù de jìzhě tōngcháng jùyǒu mǐnruì de guānchálì.", "Nhà báo xuất sắc thường có khả năng quan sát nhạy bén.", "Nhanh nhẹn từng khắc (敏) và sắc bén như mũi kim loại (钅-> 锐)."),
    ],
    7: [
        ("循序渐进", "xúnxù-jiànjìn", "tuần tự tiệm tiến", "tiến từng bước theo trình tự", "Phương pháp", ["循序渐进地提高 (nâng cao tuần tự từng bước)"], "背单词应当遵循循序渐进的原则。", "Bèi dāncí yīngdāng zūnxún xúnxù-jiànjìn de yuánzé.", "Học từ vựng nên tuân theo nguyên tắc tiến từng bước tuần tự.", "Đi theo (循) thứ tự (序) thấm dần như dòng nước (氵-> 渐) tiến lên (进)."),
        ("融会贯通", "rónghuì-guàntōng", "dung hội quán thông", "dung hợp và thông suốt toàn diện", "Học thuật", ["把知识融会贯通 (thông suốt kiến thức)"], "把听说读写结合起来才能真正融会贯通。", "Bǎ tīng-shuō-dú-xiě jiéhé qǐlái cáinéng zhēnzhèng rónghuì-guàntōng.", "Kết hợp Nghe-Nói-Đọc-Viết mới có thể thực sự thông suốt nhuần nhuyễn.", "Nấu chảy hội tụ (融会) và xâu chuỗi thông suốt từ đầu đến cuối (贯通)."),
        ("前瞻性", "qiánzhānxìng", "tiền chiêm tính", "tính tầm nhìn xa, dự báo trước", "Chiến lược", ["具有前瞻性 (có tầm nhìn xa)"], "这项规划展现了极强的前瞻性。", "Zhè xiàng guīhuà zhǎnxiàn le jí qiáng de qiánzhānxìng.", "Bản quy hoạch này thể hiện tầm nhìn xa rất mạnh mẽ.", "Đưa mắt (目 -> 瞻) nhìn về phía trước (前)."),
        ("契机", "qìjī", "khế cơ", "cơ duyên, bước ngoặt thuận lợi", "Kinh tế", ["以此为契机 (lấy đây làm bước ngoặt)"], "这次合作为双方发展提供了重要契机。", "Zhè cì hézuò wèi shuāngfāng fāzhǎn tígōng le zhòngyào qìjī.", "Lần hợp tác này mang lại cơ hội bước ngoặt quan trọng cho hai bên.", "Khớp đúng giao ước (契) vào đúng thời cơ then chốt (机)."),
        ("严谨", "yánjǐn", "nghiêm cẩn", "chặt chẽ, nghiêm ngặt, cẩn trọng", "Học thuật", ["逻辑严谨 (logic chặt chẽ)", "治学严谨 (nghiên cứu nghiêm túc)"], "科学研究要求态度极其严谨。", "Kēxué yánjiū yāoqiú tàidù jíqí yánjǐn.", "Nghiên cứu khoa học đòi hỏi thái độ vô cùng chặt chẽ nghiêm cẩn.", "Nghiêm khắc (严) và từng lời nói đều thận trọng (讠-> 谨)."),
    ],
    8: [
        ("相辅相成", "xiāngfǔ-xiāngchéng", "tương phụ tương thành", "bổ trợ lẫn nhau để cùng hoàn thiện", "Học thuật", ["两者相辅相成 (hai mặt bổ trợ lẫn nhau)"], "输入与输出在语言习得中是相辅相成的。", "Shūrù yǔ shūchū zài yǔyán xídé zhōng shì xiāngfǔ-xiāngchéng de.", "Đầu vào (nghe/đọc) và đầu ra (nói/viết) trong tiếp thu ngôn ngữ bổ trợ lẫn nhau.", "Cùng nâng đỡ như má xe (车 -> 辅) để cùng tạo nên thành quả (成)."),
        ("洞察", "dòngchá", "động sát", "nhìn thấu, thấu suốt bản chất", "Tư duy", ["洞察本质 (nhìn thấu bản chất)", "洞察市场 (thấu hiểu thị trường)"], "他总能敏锐地洞察问题的核心。", "Tā zǒng néng mǐnruì de dòngchá wèntí de héxīn.", "Anh ấy luôn nhạy bén nhìn thấu cốt lõi của vấn đề.", "Trong suốt như dòng nước trong hang (氵+同 = 洞) và soi xét kỹ dưới mái nhà (察)."),
        ("赋能", "fùnéng", "phú năng", "trao quyền, tiếp sức nâng tầm năng lực", "Công nghệ", ["人工智能赋能教育 (AI tiếp sức cho giáo dục)"], "数字技术正在为传统行业持续赋能。", "Shùzì jìshù zhèngzài wèi chuántǒng hángyè chíxù fùnéng.", "Công nghệ số đang liên tục tiếp sức năng lực cho các ngành truyền thống.", "Trao tặng giá trị (贝 -> 赋) và khơi mở năng lực (能)."),
        ("症结", "zhēngjié", "chứng kết", "nút thắt cốt lõi, căn nguyên bế tắc", "Phân tích", ["找到问题的症结 (tìm ra nút thắt vấn đề)"], "只有找准症结，才能提出有效的解决方案。", "Zhǐyǒu zhǎozhǔn zhēngjié, cáinéng tíchū yǒuxiào de jiějué fāng'àn.", "Chỉ khi tìm trúng nút thắt căn nguyên mới đưa ra được giải pháp hiệu quả.", "Lưu ý âm đọc zhēng (thanh 1): chỗ u cục bệnh (疒 -> 症) thắt nút lại (纟-> 结)."),
        ("韧性", "rènshìng", "nhận tính", "sự dẻo dai, sức bật bền bỉ", "Kinh tế & Tâm lý", ["心理韧性 (sức bền tâm lý)", "经济韧性 (sức chống chịu kinh tế)"], "面对挑战时展现出强大的心理韧性。", "Miànduì tiǎozhàn shí zhǎnxiàn chū qiángdà de xīnlǐ rènxìng.", "Thể hiện sức bền tâm lý mạnh mẽ khi đối mặt với thử thách.", "Miếng da thuộc mềm dẻo (韦) quấn quanh lưỡi dao (刃) mà không đứt = 韧 (rèn)."),
    ],
    9: [
        ("抽丝剥茧", "chōusī-bōjiǎn", "trừu tơ bóc kén", "bóc tách tỉ mỉ từng lớp để tìm chân tướng", "Văn chương & Phân tích", ["抽丝剥茧地分析 (phân tích bóc tách từng lớp)"], "面对复杂的长难句，我们要学会抽丝剥茧地拆解结构。", "Miànduì fùzá de chángnánjù, wǒmen yào xuéhuì chōusī-bōjiǎn de chāijiě jiégòu.", "Trước câu dài phức tạp, ta cần biết bóc tách từng lớp để giải phẫu cấu trúc.", "Rút từng sợi tơ (抽丝) và bóc từng lớp kén tằm (剥茧)."),
        ("潜心", "qiánxīn", "tiềm tâm", "toàn tâm toàn ý, chuyên tâm sâu sắc", "Học thuật", ["潜心研究 (chuyên tâm nghiên cứu)"], "经过十年潜心钻研，团队终于取得了突破。", "Jīngguò shí nián qiánxīn zuānyán, tuánduì zhōngyú qǔdé le tūpò.", "Sau 10 năm chuyên tâm nghiên cứu sâu, nhóm cuối cùng đã đạt đột phá.", "Lắng sâu tâm trí như lặn dưới đáy nước (潜 + 心)."),
        ("鞭辟入里", "biānpì-rùlǐ", "tiên tịch nhập lý", "phân tích sắc sảo, thấu tận cốt tủy", "Bình luận", ["分析得鞭辟入里 (phân tích sắc sảo thấu đáo)"], "这篇文章对汉字演变的剖析可谓鞭辟入里。", "Zhè piān wénzhāng duì Hànzì yǎnbiàn de pōuxī kěwèi biānpì-rùlǐ.", "Bài viết này mổ xẻ sự biến đổi của chữ Hán quả thực sắc sảo thấu tận cốt lõi.", "Chạm khắc thúc đẩy (鞭辟) đi sâu vào tận lớp bên trong (入里)."),
        ("统筹兼顾", "tǒngchóu-jiāngù", "thống trù kiêm cố", "quy hoạch tổng thể và chiếu cố toàn diện các mặt", "Quản trị", ["统筹兼顾各项任务 (cân đối tổng thể mọi nhiệm vụ)"], "制定学习计划应当统筹兼顾输入与复习。", "Zhìdìng xuéxí jìhuà yīngdāng tǒngchóu-jiāngù shūrù yǔ fùxí.", "Lập kế hoạch học tập cần quy hoạch tổng thể cả nạp bài mới lẫn ôn bài cũ.", "Gom chung tính toán (统筹) đồng thời ngoái nhìn chăm sóc cả đôi bên (兼顾)."),
        ("返璞归真", "fǎnpú-guīzhēn", "phản phác quy chân", "trở về vẻ mộc mạc chân nguyên ban đầu", "Triết lý", ["语言表达返璞归真 (diễn đạt giản dị mà chân thực)"], "真正高级的表达往往不是堆砌辞藻，而是返璞归真。", "Zhēnzhèng gāojí de biǎodá wǎngwǎng bú shì duīqì cízǎo, ér shì fǎnpú-guīzhēn.", "Diễn đạt cao cấp thực sự thường không phải chất đống từ hoa mỹ, mà là trở về sự giản dị chân thực.", "Quay về viên ngọc thô chưa đẽo gọt (王 -> 璞) và trở lại bản chân (归真)."),
    ],
}

# Fix typo in HSK 8韌性 pinyin (rènxìng)
for lvl, items in HSK_RAW.items():
    pack = []
    for idx, row in enumerate(items, 1):
        hanzi, py, hv, meaning, topic, colls, ex, ex_py, ex_vi, mnem = row
        if hanzi == "韧性":
            py = "rènxìng"
        pack.append({
            "id": f"hsk{lvl}-{idx:03d}",
            "hsk": lvl,
            "hanzi": hanzi,
            "pinyin": py,
            "hanViet": hv,
            "meaning": meaning,
            "topic": topic,
            "collocations": colls,
            "example": ex,
            "examplePinyin": ex_py,
            "exampleMeaning": ex_vi,
            "mnemonic": mnem,
        })
    (DATA_DIR / f"hsk{lvl}.json").write_text(json.dumps(pack, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Wrote hsk{lvl}.json ({len(pack)} words)")

# ---------------------------------------------------------------------------
# 2. Hanzi Phonetic-Semantic Families (Họ chữ Hình - Thanh: 1 gốc nhớ 5-7 chữ)
# ---------------------------------------------------------------------------
FAMILIES = [
    {
        "id": "fam-qing",
        "root": "青",
        "rootPinyin": "qīng",
        "rootHanViet": "thanh",
        "rootMeaning": "xanh lam/lục, trong trẻo, trẻ trung",
        "tip": "Nhớ gốc 青 (âm qing/jing) ở bên phải, chỉ cần nhìn bộ thủ bên trái là đoán ngay nghĩa!",
        "members": [
            {"ch": "请", "py": "qǐng", "hv": "thỉnh", "rad": "讠(ngôn - lời nói)", "vi": "xin mời, thỉnh cầu", "word": "请问 (xin hỏi)"},
            {"ch": "清", "py": "qīng", "hv": "thanh", "rad": "氵(thủy - nước)", "vi": "trong sạch, rõ ràng", "word": "清楚 (rõ ràng)"},
            {"ch": "情", "py": "qíng", "hv": "tình", "rad": "忄(tâm - trái tim)", "vi": "tình cảm, sự việc", "word": "事情 (sự việc), 爱情 (tình yêu)"},
            {"ch": "晴", "py": "qíng", "hv": "tình", "rad": "日 (nhật - mặt trời)", "vi": "trời nắng, quang đãng", "word": "晴天 (ngày nắng)"},
            {"ch": "睛", "py": "jīng", "hv": "tinh", "rad": "目 (mục - con mắt)", "vi": "con ngươi, mắt", "word": "眼睛 (đôi mắt)"},
            {"ch": "精", "py": "jīng", "hv": "tinh", "rad": "米 (mễ - hạt gạo)", "vi": "tinh hoa, tinh thần", "word": "精神 (tinh thần)"},
        ],
    },
    {
        "id": "fam-bao",
        "root": "包",
        "rootPinyin": "bāo",
        "rootHanViet": "bao",
        "rootMeaning": "gói, bọc, cái túi",
        "tip": "Gốc 包 cho vần -ao (bao/pao), bộ bên trái chỉ hành động hoặc chất liệu!",
        "members": [
            {"ch": "抱", "py": "bào", "hv": "bão", "rad": "扌(thủ - tay)", "vi": "ôm bằng tay", "word": "拥抱 (ôm)"},
            {"ch": "跑", "py": "pǎo", "hv": "bào", "rad": "足 (túc - chân)", "vi": "chạy bằng chân", "word": "跑步 (chạy bộ)"},
            {"ch": "饱", "py": "bǎo", "hv": "bão", "rad": "饣(thực - thức ăn)", "vi": "ăn no", "word": "吃饱 (ăn no)"},
            {"ch": "泡", "py": "pào", "hv": "phào", "rad": "氵(thủy - nước)", "vi": "ngâm nước, pha trà, bọt", "word": "泡茶 (pha trà)"},
            {"ch": "袍", "py": "páo", "hv": "bào", "rad": "衤(y - áo)", "vi": "áo choàng dài", "word": "旗袍 (sườn xám)"},
        ],
    },
    {
        "id": "fam-ba",
        "root": "巴",
        "rootPinyin": "bā",
        "rootHanViet": "ba",
        "rootMeaning": "mong ngóng, bám vào",
        "tip": "Gốc 巴 giữ nguyên âm ba/pa cực dễ đoán âm!",
        "members": [
            {"ch": "把", "py": "bǎ", "hv": "bả", "rad": "扌(thủ - tay)", "vi": "cầm nắm; giới từ xử trí", "word": "把握 (nắm bắt)"},
            {"ch": "吧", "py": "ba", "hv": "ba", "rad": "口 (khẩu - miệng)", "vi": "nhé, đi (trợ từ cuối câu)", "word": "走吧 (đi thôi)"},
            {"ch": "爸", "py": "bà", "hv": "bá", "rad": "父 (phụ - cha)", "vi": "bố, cha", "word": "爸爸 (bố)"},
            {"ch": "爬", "py": "pá", "hv": "bà", "rad": "爪 (trảo - móng vuốt)", "vi": "bò, leo trèo", "word": "爬山 (leo núi)"},
        ],
    },
    {
        "id": "fam-ma",
        "root": "马",
        "rootPinyin": "mǎ",
        "rootHanViet": "mã",
        "rootMeaning": "con ngựa",
        "tip": "Bộ sách kinh điển dạy thanh điệu tiếng Trung đều lấy từ họ chữ 马 (ma)!",
        "members": [
            {"ch": "妈", "py": "mā", "hv": "ma", "rad": "女 (nữ - phụ nữ)", "vi": "mẹ", "word": "妈妈 (mẹ)"},
            {"ch": "吗", "py": "ma", "hv": "ma", "rad": "口 (khẩu - miệng)", "vi": "không? (trợ từ hỏi)", "word": "好吗 (được không)"},
            {"ch": "骂", "py": "mà", "hv": "mạ", "rad": "口口 (hai cái miệng)", "vi": "mắng chửi", "word": "挨骂 (bị mắng)"},
            {"ch": "码", "py": "mǎ", "hv": "mã", "rad": "石 (thạch - đá)", "vi": "con số, mã số", "word": "号码 (số hiệu), 密码 (mật khẩu)"},
        ],
    },
    {
        "id": "fam-fang",
        "root": "方",
        "rootPinyin": "fāng",
        "rootHanViet": "phương",
        "rootMeaning": "vuông vắn, phương hướng",
        "tip": "Gốc 方 đọc là fang, thêm bộ thủ ra hàng loạt từ HSK 1–4 trọng tâm!",
        "members": [
            {"ch": "放", "py": "fàng", "hv": "phóng", "rad": "攵(phộc - tác động)", "vi": "đặt, để, thả ra", "word": "放心 (yên tâm), 放假 (nghỉ lễ)"},
            {"ch": "房", "py": "fáng", "hv": "phòng", "rad": "户 (hộ - cánh cửa)", "vi": "căn phòng, ngôi nhà", "word": "房间 (căn phòng)"},
            {"ch": "访", "py": "fǎng", "hv": "phỏng", "rad": "讠(ngôn - lời nói)", "vi": "thăm hỏi, phỏng vấn", "word": "采访 (phỏng vấn)"},
            {"ch": "防", "py": "fáng", "hv": "phòng", "rad": "阝(phụ - gò đất/tường)", "vi": "đề phòng, ngăn chặn", "word": "防止 (ngăn ngừa)"},
        ],
    },
    {
        "id": "fam-jiao",
        "root": "交",
        "rootPinyin": "jiāo",
        "rootHanViet": "giao",
        "rootMeaning": "giao nhau, trao đổi",
        "tip": "Gốc 交 giữ âm jiao/xiao, xuất hiện dày đặc trong trường học & so sánh!",
        "members": [
            {"ch": "校", "py": "xiào", "hv": "hiệu", "rad": "木 (mộc - gỗ)", "vi": "trường học", "word": "学校 (trường học)"},
            {"ch": "较", "py": "jiào", "hv": "giảo", "rad": "车 (xa - xe)", "vi": "so sánh, tương đối", "word": "比较 (so sánh, khá là)"},
            {"ch": "郊", "py": "jiāo", "hv": "giao", "rad": "阝(ấp - vùng đất)", "vi": "ngoại ô", "word": "郊区 (vùng ngoại ô)"},
            {"ch": "效", "py": "xiào", "hv": "hiệu", "rad": "攵(phộc - hành động)", "vi": "hiệu quả, công hiệu", "word": "效果 (hiệu quả), 效率 (hiệu suất)"},
            {"ch": "饺", "py": "jiǎo", "hv": "giao", "rad": "饣(thực - món ăn)", "vi": "bánh sủi cảo", "word": "饺子 (sủi cảo)"},
        ],
    },
    {
        "id": "fam-zhu",
        "root": "主",
        "rootPinyin": "zhǔ",
        "rootHanViet": "chủ",
        "rootMeaning": "ngọn đèn, chủ nhân, chính yếu",
        "tip": "Gốc 主 giữ âm zhu, cực kỳ quen thuộc trong đời sống hằng ngày!",
        "members": [
            {"ch": "住", "py": "zhù", "hv": "trú", "rad": "亻(nhân - người)", "vi": "cư trú, ở lại", "word": "住在 (sống ở), 记住 (nhớ kỹ)"},
            {"ch": "注", "py": "zhù", "hv": "chú", "rad": "氵(thủy - rót nước)", "vi": "chú ý, rót tập trung", "word": "注意 (chú ý)"},
            {"ch": "往", "py": "wǎng", "hv": "vãng", "rad": "彳(xích - bước chân)", "vi": "hướng về phía, đi tới", "word": "往往 (thường hay), 往前走 (đi về trước)"},
            {"ch": "驻", "py": "zhù", "hv": "trú", "rad": "马 (mã - ngựa dừng)", "vi": "đóng quân, thường trú", "word": "驻华 (thường trú tại Trung Quốc)"},
        ],
    },
    {
        "id": "fam-ke",
        "root": "可",
        "rootPinyin": "kě",
        "rootHanViet": "khả",
        "rootMeaning": "có thể, đáng",
        "tip": "Gốc 可 cho âm ke/he/ge: thêm nước thành sông, thêm cây thành cành!",
        "members": [
            {"ch": "河", "py": "hé", "hv": "hà", "rad": "氵(thủy - nước)", "vi": "con sông", "word": "黄河 (sông Hoàng Hà)"},
            {"ch": "哥", "py": "gē", "hv": "ca", "rad": "可+可 (chồng 2 chữ khả)", "vi": "anh trai", "word": "哥哥 (anh trai)"},
            {"ch": "歌", "py": "gē", "hv": "ca", "rad": "欠 (khiếm - há miệng hát)", "vi": "bài hát, ca hát", "word": "唱歌 (hát)"},
            {"ch": "棵", "py": "kē", "hv": "khỏa", "rad": "木+果 (liên hệ 课/颗)", "vi": "lượng từ cho cây cối", "word": "一棵树 (một cái cây)"},
        ],
    },
    {
        "id": "fam-guo",
        "root": "果",
        "rootPinyin": "guǒ",
        "rootHanViet": "quả",
        "rootMeaning": "trái cây trên cây (田 trên 木), kết quả",
        "tip": "Nhầm 课 - 棵 - 颗 là lỗi kinh điển của HSK 3–4! Nhìn bộ thủ là phân biệt tức khắc:",
        "members": [
            {"ch": "课", "py": "kè", "hv": "khóa", "rad": "讠(ngôn - lời giảng)", "vi": "bài học, tiết học", "word": "上课 (lên lớp), 课文 (bài khóa)"},
            {"ch": "棵", "py": "kē", "hv": "khỏa", "rad": "木 (mộc - gỗ cây)", "vi": "lượng từ cho cái cây", "word": "一棵大树 (một cây cổ thụ)"},
            {"ch": "颗", "py": "kē", "hv": "khỏa", "rad": "页 (hiệt - cái đầu tròn)", "vi": "lượng từ cho hạt nhỏ, ngôi sao", "word": "一颗星 (một ngôi sao)"},
        ],
    },
    {
        "id": "fam-si",
        "root": "寺",
        "rootPinyin": "sì",
        "rootHanViet": "tự",
        "rootMeaning": "ngôi chùa, nơi chốn có quy củ",
        "tip": "Gốc 寺 tạo ra 4 chữ cực hay gặp trong HSK 2–5:",
        "members": [
            {"ch": "时", "py": "shí", "hv": "thời", "rad": "日 (nhật - mặt trời)", "vi": "thời gian, giờ", "word": "时间 (thời gian)"},
            {"ch": "等", "py": "děng", "hv": "đẳng", "rad": "⺮(trúc - thẻ tre)", "vi": "đợi chờ, cấp bậc", "word": "等一下 (đợi một lát)"},
            {"ch": "持", "py": "chí", "hv": "trì", "rad": "扌(thủ - tay giữ)", "vi": "nắm giữ, duy trì", "word": "坚持 (kiên trì), 支持 (ủng hộ)"},
            {"ch": "特", "py": "tè", "hv": "đặc", "rad": "牜(ngưu - con trâu)", "vi": "đặc biệt", "word": "特别 (đặc biệt), 特点 (đặc điểm)"},
        ],
    },
]
(DATA_DIR / "hanzi_families.json").write_text(json.dumps(FAMILIES, ensure_ascii=False, indent=2), encoding="utf-8")
print(f"Wrote hanzi_families.json ({len(FAMILIES)} families)")

# ---------------------------------------------------------------------------
# 3. Confusable Character Pairs (Đấu trường Chữ sinh đôi dễ nhầm - Flash Drill)
# ---------------------------------------------------------------------------
CONFUSABLES = [
    {"id": "cf-01", "hsk": 1, "keyTip": "Chữ 卖 (bán) có thêm chữ thập (十) trên đầu: phải có hàng hóa chất lên mới đem BÁN được!", "items": [
        {"ch": "买", "py": "mǎi", "hv": "mãi", "vi": "mua"},
        {"ch": "卖", "py": "mài", "hv": "mại", "vi": "bán"},
    ]},
    {"id": "cf-02", "hsk": 1, "keyTip": "Chữ 牛 (con trâu) có nét sổ đâm XUYÊN lên trên đầu như sừng trâu nhô lên; chữ 午 (buổi trưa) đầu phẳng không nhô!", "items": [
        {"ch": "午", "py": "wǔ", "hv": "ngọ", "vi": "buổi trưa (中午)"},
        {"ch": "牛", "py": "niú", "hv": "ngưu", "vi": "con trâu/bò (牛奶)"},
    ]},
    {"id": "cf-03", "hsk": 2, "keyTip": "Khát (渴) cần NƯỚC nên bên trái là 3 chấm thủy (氵); Uống (喝) dùng MIỆNG nên bên trái là bộ khẩu (口)!", "items": [
        {"ch": "喝", "py": "hē", "hv": "hát", "vi": "uống (喝水)"},
        {"ch": "渴", "py": "kě", "hv": "khát", "vi": "khát nước (口渴)"},
    ]},
    {"id": "cf-04", "hsk": 2, "keyTip": "晴 (trời nắng) bên trái là Mặt trời (日); 睛 (đôi mắt) bên trái là Con mắt (目 - có 2 gạch bên trong)!", "items": [
        {"ch": "晴", "py": "qíng", "hv": "tình", "vi": "trời nắng (晴天)"},
        {"ch": "睛", "py": "jīng", "hv": "tinh", "vi": "con mắt (眼睛)"},
    ]},
    {"id": "cf-05", "hsk": 2, "keyTip": "己 (kỷ - bản thân) miệng HỞ hẳn; 已 (dĩ - đã rồi) nhô lên MỘT NỬA; 巳 (tỵ) ĐÓNG KÍN hoàn toàn!", "items": [
        {"ch": "己", "py": "jǐ", "hv": "kỷ", "vi": "tự mình (自己)"},
        {"ch": "已", "py": "yǐ", "hv": "dĩ", "vi": "đã rồi (已经)"},
        {"ch": "巳", "py": "sì", "hv": "tỵ", "vi": "chi Tỵ (rắn)"},
    ]},
    {"id": "cf-06", "hsk": 1, "keyTip": "大 (to lớn - người dang tay); 太 (quá - thêm chấm dưới chân); 犬 (chó - chấm nằm trên vai phải)!", "items": [
        {"ch": "大", "py": "dà", "hv": "đại", "vi": "to, lớn (大家)"},
        {"ch": "太", "py": "tài", "hv": "thái", "vi": "quá, lắm (太好了)"},
        {"ch": "犬", "py": "quǎn", "hv": "khuyển", "vi": "con chó"},
    ]},
    {"id": "cf-07", "hsk": 1, "keyTip": "人 (người - nét phẩy tựa lên nét mác); 入 (vào - nét mác đè lên trên hướng vào trong); 八 (số 8 - tách rời hai bên)!", "items": [
        {"ch": "人", "py": "rén", "hv": "nhân", "vi": "con người"},
        {"ch": "入", "py": "rù", "hv": "nhập", "vi": "đi vào (入口)"},
        {"ch": "八", "py": "bā", "hv": "bát", "vi": "số tám"},
    ]},
    {"id": "cf-08", "hsk": 2, "keyTip": "看 (xem) trên đầu là bàn tay (手) nét phẩy nghiêng; 着 (đang/trúng) trên đầu có 2 dấu chấm như sừng cừu (羊)!", "items": [
        {"ch": "看", "py": "kàn", "hv": "khán", "vi": "nhìn, đọc (看书)"},
        {"ch": "着", "py": "zhe / zháo", "hv": "trước", "vi": "đang / sốt ruột (着急)"},
    ]},
    {"id": "cf-09", "hsk": 1, "keyTip": "休 (nghỉ ngơi) là người tựa gốc cây (木 trơn); 体 (cơ thể) có thêm 1 gạch ngang ở gốc cây (本 - gốc rễ cơ thể)!", "items": [
        {"ch": "休", "py": "xiū", "hv": "hưu", "vi": "nghỉ ngơi (休息)"},
        {"ch": "体", "py": "tǐ", "hv": "thể", "vi": "cơ thể (身体)"},
    ]},
    {"id": "cf-10", "hsk": 1, "keyTip": "那 (kia, đó - không có miệng); 哪 (nào, ở đâu - có bộ Khẩu 口 ở bên trái để mở miệng HỎI)!", "items": [
        {"ch": "那", "py": "nà", "hv": "na", "vi": "kia, đó (那里)"},
        {"ch": "哪", "py": "nǎ", "hv": "ná", "vi": "nào, đâu? (哪里)"},
    ]},
    {"id": "cf-11", "hsk": 1, "keyTip": "找 (tìm kiếm) bên trái là bộ Thủ (扌- dùng tay đi tìm); 我 (tôi) có nét phẩy trên đầu bên trái!", "items": [
        {"ch": "我", "py": "wǒ", "hv": "ngã", "vi": "tôi (我们)"},
        {"ch": "找", "py": "zhǎo", "hv": "trảo", "vi": "tìm kiếm (找工作)"},
    ]},
    {"id": "cf-12", "hsk": 3, "keyTip": "未 (vị - chưa tới: cành trên NGẮN vì cây chưa lớn hết); 末 (mạt - cuối cùng: cành trên DÀI rộng hết cỡ)!", "items": [
        {"ch": "未", "py": "wèi", "hv": "vị", "vi": "chưa, tương lai (未来)"},
        {"ch": "末", "py": "mò", "hv": "mạt", "vi": "cuối cùng (周末 - cuối tuần)"},
    ]},
    {"id": "cf-13", "hsk": 2, "keyTip": "右 (bên phải) dưới là cái miệng (口); 石 (hòn đá) nét phẩy nối từ gạch ngang không thò lên trên!", "items": [
        {"ch": "右", "py": "yòu", "hv": "hữu", "vi": "bên phải (右边)"},
        {"ch": "石", "py": "shí", "hv": "thạch", "vi": "hòn đá (石头)"},
    ]},
    {"id": "cf-14", "hsk": 2, "keyTip": "鸟 (con chim) CÓ chấm mắt trắng bên trong; 乌 (quạ đen / tối đen) lông đen tuyền nên KHÔNG thấy chấm mắt!", "items": [
        {"ch": "鸟", "py": "niǎo", "hv": "điểu", "vi": "con chim (小鸟)"},
        {"ch": "乌", "py": "wū", "hv": "ô", "vi": "quạ, màu đen (乌云)"},
    ]},
    {"id": "cf-15", "hsk": 3, "keyTip": "准 (chuẩn bị) bên trái là 2 chấm băng (冫); 谁 (ai?) dùng lời hỏi nên bên trái là bộ Ngôn (讠)!", "items": [
        {"ch": "准", "py": "zhǔn", "hv": "chuẩn", "vi": "chuẩn bị, đúng giờ (准备)"},
        {"ch": "谁", "py": "shuí / shéi", "hv": "thùy", "vi": "ai? (是谁)"},
    ]},
    {"id": "cf-16", "hsk": 3, "keyTip": "Bộ ba cùng gốc 艮 (gèn): 很 (rất - bước chân 彳), 跟 (đi theo/cùng - bàn chân 足), 银 (bạc/ngân hàng - kim loại 钅)!", "items": [
        {"ch": "很", "py": "hěn", "hv": "ngận", "vi": "rất (很好)"},
        {"ch": "跟", "py": "gēn", "hv": "cân", "vi": "cùng với, đi theo (跟我来)"},
        {"ch": "银", "py": "yín", "hv": "ngân", "vi": "bạc, ngân hàng (银行)"},
    ]},
]
(DATA_DIR / "confusable_pairs.json").write_text(json.dumps(CONFUSABLES, ensure_ascii=False, indent=2), encoding="utf-8")
print(f"Wrote confusable_pairs.json ({len(CONFUSABLES)} groups)")

# ---------------------------------------------------------------------------
# 4. Listening Dictation & Shadowing Lessons (Daily Lexis 6 Categories)
# ---------------------------------------------------------------------------
LESSONS = [
    {
        "id": "ls-hsk1-coffee",
        "hsk": 1,
        "category": "Hội thoại giao tiếp",
        "title": "Gọi đồ uống ở quán cà phê",
        "summary": "Hội thoại ngắn giữa Tiểu Minh và nhân viên quán khi gọi trà nóng và cà phê.",
        "sentences": [
            {"id": "s1", "speaker": "F", "hanzi": "你好，请问你想喝什么？", "pinyin": "Nǐ hǎo, qǐngwèn nǐ xiǎng hē shénme?", "vi": "Xin chào, xin hỏi bạn muốn uống gì ạ?"},
            {"id": "s2", "speaker": "M", "hanzi": "我想要一杯热茶。", "pinyin": "Wǒ xiǎng yào yì bēi rè chá.", "vi": "Tôi muốn một tách trà nóng."},
            {"id": "s3", "speaker": "F", "hanzi": "好的，你的朋友喝咖啡吗？", "pinyin": "Hǎo de, nǐ de péngyou hē kāfēi ma?", "vi": "Vâng, bạn của bạn có uống cà phê không?"},
            {"id": "s4", "speaker": "M", "hanzi": "他不喝咖啡，他想喝水。", "pinyin": "Tā bù hē kāfēi, tā xiǎng hē shuǐ.", "vi": "Cậu ấy không uống cà phê, cậu ấy muốn uống nước lọc."},
            {"id": "s5", "speaker": "F", "hanzi": "一共二十块，请坐一下。", "pinyin": "Yígòng èrshí kuài, qǐng zuò yíxià.", "vi": "Tổng cộng 20 tệ, mời ngồi đợi một lát ạ."},
        ],
    },
    {
        "id": "ls-hsk1-study",
        "hsk": 1,
        "category": "Bài khóa HSK",
        "title": "Một ngày học tiếng Trung của tôi",
        "summary": "Đoạn văn ngắn luyện nghe giờ giấc và thói quen đọc sách, viết chữ Hán mỗi ngày.",
        "sentences": [
            {"id": "s1", "speaker": "F", "hanzi": "我每天早上七点起床。", "pinyin": "Wǒ měitiān zǎoshang qī diǎn qǐchuáng.", "vi": "Mỗi ngày tôi thức dậy lúc 7 giờ sáng."},
            {"id": "s2", "speaker": "F", "hanzi": "上午我去学校学习汉语。", "pinyin": "Shàngwǔ wǒ qù xuéxiào xuéxí Hànyǔ.", "vi": "Buổi sáng tôi đến trường học tiếng Trung."},
            {"id": "s3", "speaker": "F", "hanzi": "王老师教我们读课文和写汉字。", "pinyin": "Wáng lǎoshī jiāo wǒmen dú kèwén hé xiě Hànzì.", "vi": "Thầy Vương dạy chúng tôi đọc bài khóa và viết chữ Hán."},
            {"id": "s4", "speaker": "F", "hanzi": "晚上回家后我喜欢听中文歌。", "pinyin": "Wǎnshang huí jiā hòu wǒ xǐhuan tīng Zhōngwén gē.", "vi": "Buổi tối sau khi về nhà tôi thích nghe nhạc tiếng Trung."},
        ],
    },
    {
        "id": "ls-hsk2-weekend",
        "hsk": 2,
        "category": "Hội thoại giao tiếp",
        "title": "Kế hoạch leo núi cuối tuần",
        "summary": "Hai người bạn hẹn nhau đi công viên leo núi khi trời vừa hửng nắng sau mấy ngày mưa.",
        "sentences": [
            {"id": "s1", "speaker": "M", "hanzi": "下了三天雨，今天终于晴天了。", "pinyin": "Xià le sān tiān yǔ, jīntiān zhōngyú qíngtiān le.", "vi": "Mưa suốt ba ngày, hôm nay cuối cùng trời cũng nắng rồi."},
            {"id": "s2", "speaker": "F", "hanzi": "是啊，明天周末你有什么打算？", "pinyin": "Shì a, míngtiān zhōumò nǐ yǒu shénme dǎsuàn?", "vi": "Đúng vậy, ngày mai cuối tuần bạn có dự định gì không?"},
            {"id": "s3", "speaker": "M", "hanzi": "我想去北边的山上锻炼身体。", "pinyin": "Wǒ xiǎng qù běibian de shān shàng duànliàn shēntǐ.", "vi": "Tôi muốn lên ngọn núi phía bắc tập thể dục rèn luyện sức khỏe."},
            {"id": "s4", "speaker": "F", "hanzi": "太好了，我可以跟你一起去吗？", "pinyin": "Tài hǎo le, wǒ kěyǐ gēn nǐ yìqǐ qù ma?", "vi": "Tuyệt quá, tôi có thể đi cùng bạn được không?"},
            {"id": "s5", "speaker": "M", "hanzi": "没问题，明天早上八点在地铁站见。", "pinyin": "Méi wèntí, míngtiān zǎoshang bā diǎn zài dìtiězhàn jiàn.", "vi": "Không thành vấn đề, 8 giờ sáng mai gặp nhau ở ga tàu điện ngầm nhé."},
        ],
    },
    {
        "id": "ls-hsk2-exam",
        "hsk": 2,
        "category": "Đề nghe HSK",
        "title": "Đề luyện nghe HSK 2: Mua trái cây và hỏi đường",
        "summary": " Các câu đối đáp thực chiến thường xuất hiện trong phần thi Nghe hiểu HSK 2.",
        "sentences": [
            {"id": "s1", "speaker": "F", "hanzi": "这家店的水果又新鲜又便宜。", "pinyin": "Zhè jiā diàn de shuǐguǒ yòu xīnxiān yòu piányí.", "vi": "Trái cây của tiệm này vừa tươi vừa rẻ."},
            {"id": "s2", "speaker": "M", "hanzi": "那我们多买一点儿苹果回家吧。", "pinyin": "Nà wǒmen duō mǎi yìdiǎnr píngguǒ huí jiā ba.", "vi": "Vậy chúng ta mua thêm một ít táo mang về nhà đi."},
            {"id": "s3", "speaker": "F", "hanzi": "请问，离这儿最近的医院怎么走？", "pinyin": "Qǐngwèn, lí zhèr zuì jìn de yīyuàn zěnme zǒu?", "vi": "Xin hỏi, bệnh viện gần đây nhất đi đường nào ạ?"},
            {"id": "s4", "speaker": "M", "hanzi": "一直往前走五分钟，就在超市旁边。", "pinyin": "Yìzhí wǎng qián zǒu wǔ fēnzhōng, jiù zài chāoshì pángbiān.", "vi": "Cứ đi thẳng về phía trước 5 phút, nằm ngay bên cạnh siêu thị."},
        ],
    },
    {
        "id": "ls-hsk3-story",
        "hsk": 3,
        "category": "Truyện ngắn",
        "title": "Thói quen nhỏ mỗi buổi tối",
        "summary": "Câu chuyện ngắn về cách duy trì việc đọc 15 phút tiếng Trung trước khi đi ngủ.",
        "sentences": [
            {"id": "s1", "speaker": "F", "hanzi": "以前我总是觉得工作太忙，没有时间看书。", "pinyin": "Yǐqián wǒ zǒngshì juéde gōngzuò tài máng, méiyǒu shíjiān kànshū.", "vi": "Trước đây tôi luôn cảm thấy công việc quá bận, không có thời gian đọc sách."},
            {"id": "s2", "speaker": "F", "hanzi": "后来朋友告诉我一个简单但很有效的办法。", "pinyin": "Hòulái péngyou gàosu wǒ yí gè jiǎndān dàn hěn yǒuxiào de bànfǎ.", "vi": "Sau đó một người bạn chỉ cho tôi một cách đơn giản nhưng rất hiệu quả."},
            {"id": "s3", "speaker": "F", "hanzi": "每天睡觉前把手机放在客厅，只读两页故事。", "pinyin": "Měitiān shuìjiào qián bǎ shǒujī fàng zài kètīng, zhǐ dú liǎng yè gùshi.", "vi": "Mỗi tối trước khi ngủ hãy để điện thoại ngoài phòng khách, chỉ đọc hai trang truyện."},
            {"id": "s4", "speaker": "F", "hanzi": "三个月过去了，我已经养成了安静阅读的好习惯。", "pinyin": "Sān gè yuè guòqù le, wǒ yǐjīng yǎngchéng le ānjìng yuèdú de hǎo xíguàn.", "vi": "Ba tháng trôi qua, tôi đã hình thành được thói quen đọc sách yên tĩnh rất tốt."},
        ],
    },
    {
        "id": "ls-hsk4-fable",
        "hsk": 4,
        "category": "Truyện cổ tích / Ngụ ngôn",
        "title": "Ngụ ngôn Trung Hoa: Đợi thỏ gốc cây (守株待兔)",
        "summary": "Câu chuyện thành ngữ kinh điển khuyên người học không nên trông chờ may mắn ngẫu nhiên.",
        "sentences": [
            {"id": "s1", "speaker": "M", "hanzi": "从前有一个农夫，每天都在田里辛苦地干活。", "pinyin": "Cóngqián yǒu yí gè nóngfū, měitiān dōu zài tián lǐ xīnkǔ de gànhuó.", "vi": "Ngày xưa có một người nông dân, ngày nào cũng vất vả làm việc ngoài đồng."},
            {"id": "s2", "speaker": "M", "hanzi": "有一天，一只兔子跑得太快，不小心撞在树上死了。", "pinyin": "Yǒu yì tiān, yì zhī tùzi pǎo de tài kuài, bù xiǎoxīn zhuàng zài shù shàng sǐ le.", "vi": "Một hôm, có con thỏ chạy quá nhanh, vô tình đâm sầm vào gốc cây mà chết."},
            {"id": "s3", "speaker": "M", "hanzi": "农夫非常高兴，不费一点儿力气就得到了一顿美餐。", "pinyin": "Nóngfū fēicháng gāoxìng, bú fèi yìdiǎnr lìqi jiù dédào le yí dùn měicān.", "vi": "Người nông dân mừng rỡ, chẳng tốn chút sức lực nào mà có được bữa ăn ngon."},
            {"id": "s4", "speaker": "M", "hanzi": "从那以后，他放下工具，整天坐在树下等别的兔子。", "pinyin": "Cóng nà yǐhòu, tā fàngxià gōngjù, zhěngtiān zuò zài shù xià děng bié de tùzi.", "vi": "Từ đó về sau, ông bỏ hẳn nông cụ, suốt ngày ngồi dưới gốc cây đợi con thỏ khác."},
            {"id": "s5", "speaker": "M", "hanzi": "结果兔子再也没出现，他的庄稼却全都枯死了。", "pinyin": "Jiéguǒ tùzi zài yě méi chūxiàn, tā de zhuāngjia què quándōu kūsǐ le.", "vi": "Kết quả là thỏ chẳng bao giờ xuất hiện nữa, còn hoa màu của ông thì héo chết sạch."},
        ],
    },
    {
        "id": "ls-hsk5-work",
        "hsk": 5,
        "category": "Kinh doanh & Công sở",
        "title": "Giao tiếp hiệu quả trong dự án nhóm",
        "summary": "Hội thoại công sở về cách điều phối tiến độ và nắm bắt chi tiết quan trọng với khách hàng.",
        "sentences": [
            {"id": "s1", "speaker": "F", "hanzi": "李经理，客户对我们上周提交的设计方案有什么反馈？", "pinyin": "Lǐ jīnglǐ, kèhù duì wǒmen shàng zhōu tíjiāo de shèjì fāng'àn yǒu shénme fǎnkuì?", "vi": "Giám đốc Lý, khách hàng có phản hồi gì về phương án thiết kế chúng ta nộp tuần trước ạ?"},
            {"id": "s2", "speaker": "M", "hanzi": "整体方向他们很满意，不过有几个细节还需要调整。", "pinyin": "Zhěngtǐ fāngxiàng tāmen hěn mǎnyì, búguò yǒu jǐ gè xìjié hái xūyào tiáozhěng.", "vi": "Hướng tổng thể họ rất hài lòng, tuy nhiên còn vài chi tiết nhỏ cần điều chỉnh thêm."},
            {"id": "s3", "speaker": "F", "hanzi": "明白，我下午就和研发部门沟通，争取周五前完成修改。", "pinyin": "Míngbai, wǒ xiàwǔ jiù hé yánfā bùmén gōutōng, zhēngqǔ zhōuwǔ qián wánchéng xiūgǎi.", "vi": "Tôi hiểu rồi, chiều nay tôi sẽ trao đổi ngay với bộ phận R&D, phấn đấu hoàn tất chỉnh sửa trước thứ Sáu."},
            {"id": "s4", "speaker": "M", "hanzi": "很好，遇到问题及时协调，这样能大大提高我们的效率。", "pinyin": "Hěn hǎo, yùdào wèntí jíshí xiétiáo, zhèyàng néng dàdà tígāo wǒmen de xiàolǜ.", "vi": "Rất tốt, gặp vấn đề thì điều phối kịp thời, như vậy sẽ nâng cao đáng kể hiệu suất của chúng ta."},
        ],
    },
    {
        "id": "ls-hsk6-method",
        "hsk": 6,
        "category": "Bài khóa HSK",
        "title": "Nghệ thuật học ngoại ngữ mưa dầm thấm lâu",
        "summary": "Đoạn bình luận nâng cao về sự kết hợp giữa tích lũy từ vựng và thực hành chủ động.",
        "sentences": [
            {"id": "s1", "speaker": "F", "hanzi": "许多人渴望在短时间内掌握一门外语，却忽视了日常积累的重要性。", "pinyin": "Xǔduō rén kěwàng zài duǎn shíjiān nèi zhǎngwò yì mén wàiyǔ, què hūshì le rìcháng jīlěi de zhòngyàoxìng.", "vi": "Nhiều người khao khát làm chủ một ngoại ngữ trong thời gian ngắn nhưng lại xem nhẹ tầm quan trọng của việc tích lũy hằng ngày."},
            {"id": "s2", "speaker": "F", "hanzi": "事实上，语感的培养是一个潜移默化、循序渐进的过程。", "pinyin": "Shìshí shàng, yǔgǎn de péiyǎng shì yí gè qiányí-mòhuà, xúnxù-jiànjìn de guòchéng.", "vi": "Thực tế, việc bồi dưỡng cảm quan ngôn ngữ là một quá trình mưa dầm thấm lâu và tiến từng bước tuần tự."},
            {"id": "s3", "speaker": "F", "hanzi": "唯有脚踏实地地反复听写与造句，才能真正把知识融会贯通。", "pinyin": "Wéiyǒu jiǎotà-shídì de fǎnfù tīngxiě yǔ zàojù, cáinéng zhēnzhèng bǎ zhīshi rónghuì-guàntōng.", "vi": "Chỉ có thực chất kiên trì nghe chép và đặt câu lặp đi lặp lại mới có thể thực sự dung hợp thông suốt kiến thức."},
        ],
    },
    {
        "id": "ls-hsk8-tech",
        "hsk": 8,
        "category": "Kinh doanh & Công sở",
        "title": "Trí tuệ nhân tạo và năng lực tự học thời đại số (HSK 7–9)",
        "summary": "Bài nghe học thuật chuẩn HSK 3.0 bậc cao về sự bổ trợ giữa công nghệ AI và tư duy độc lập.",
        "sentences": [
            {"id": "s1", "speaker": "M", "hanzi": "人工智能正在为个性化教育持续赋能，大幅降低了获取知识的门槛。", "pinyin": "Réngōng zhìnéng zhèngzài wèi gèxìnghuà jiàoyù chíxù fùnéng, dàfú jiàngdī le huòqǔ zhīshi de ménkǎn.", "vi": "Trí tuệ nhân tạo đang liên tục tiếp sức cho giáo dục cá nhân hóa, hạ thấp đáng kể rào cản tiếp cận tri thức."},
            {"id": "s2", "speaker": "M", "hanzi": "然而，工具的便捷与学习者的独立思考应当是相辅相成的。", "pinyin": "Rán'ér, gōngjù de biànjié yǔ xuéxízhě de dúlì sīkǎo yīngdāng shì xiāngfǔ-xiāngchéng de.", "vi": "Tuy nhiên, sự tiện lợi của công cụ và tư duy độc lập của người học cần phải bổ trợ lẫn nhau."},
            {"id": "s3", "speaker": "M", "hanzi": "只有保持严谨的态度并洞察自身的薄弱环节，方能实现质的飞跃。", "pinyin": "Zhǐyǒu bǎochí yánjǐn de tàidù bìng dòngchá zìshēn de bóruò huánjié, fāng néng shíxiàn zhì de fēiyuè.", "vi": "Chỉ khi giữ thái độ nghiêm cẩn và nhìn thấu khâu yếu của bản thân mới có thể đạt bước nhảy vọt về chất."},
        ],
    },
]
(DATA_DIR / "listening_lessons.json").write_text(json.dumps(LESSONS, ensure_ascii=False, indent=2), encoding="utf-8")
print(f"Wrote listening_lessons.json ({len(LESSONS)} lessons)")

# ---------------------------------------------------------------------------
# 5. Sentence Building / Writing Prompts (HSK 1-9)
# ---------------------------------------------------------------------------
WRITING_PROMPTS = [
    {
        "id": "wp-101",
        "hsk": 1,
        "vi": "Mỗi ngày tôi đều học tiếng Trung ở nhà.",
        "grammar": "Trạng ngữ chỉ thời gian (每天) + Địa điểm (在家) + Động từ (学习) — trong tiếng Trung địa điểm đặt TRƯỚC hành động!",
        "hints": ["每天", "在家", "学习汉语"],
        "target": "我每天都在家学习汉语。",
        "pinyin": "Wǒ měitiān dōu zài jiā xuéxí Hànyǔ.",
        "alts": ["每天我都在家学习汉语。", "我每天在家学习汉语。", "我每天都在家里学中文。"],
    },
    {
        "id": "wp-102",
        "hsk": 1,
        "vi": "Sáng mai 8 giờ chúng ta gặp nhau ở trường nhé.",
        "grammar": "Thứ tự thời gian tiếng Trung đi từ LỚN đến NHỎ: Ngày mai (明天) -> Buổi sáng (早上) -> 8 giờ (八点).",
        "hints": ["明天早上", "八点", "在学校", "见"],
        "target": "我们明天早上八点在学校见。",
        "pinyin": "Wǒmen míngtiān zǎoshang bā diǎn zài xuéxiào jiàn.",
        "alts": ["明天早上八点我们在学校见。", "我们明天上午八点在学校见面吧。"],
    },
    {
        "id": "wp-201",
        "hsk": 2,
        "vi": "Trái cây của cửa hàng này vừa tươi vừa rẻ.",
        "grammar": "Cấu trúc 又 + Tính từ 1 + 又 + Tính từ 2 (vừa... vừa...).",
        "hints": ["这家店", "水果", "又...又...", "新鲜", "便宜"],
        "target": "这家店的水果又新鲜又便宜。",
        "pinyin": "Zhè jiā diàn de shuǐguǒ yòu xīnxiān yòu piányí.",
        "alts": ["这个商店的水果又新鲜又便宜。", "这家水果店的水果又便宜又新鲜。"],
    },
    {
        "id": "wp-202",
        "hsk": 2,
        "vi": "Xin hãy nói quyết định của bạn cho tôi biết.",
        "grammar": "Câu chữ 把: Chủ ngữ + 把 + Tân ngữ xác định + Động từ + Thành phần khác.",
        "hints": ["请", "把", "决定", "告诉我"],
        "target": "请把你的决定告诉我。",
        "pinyin": "Qǐng bǎ nǐ de juédìng gàosu wǒ.",
        "alts": ["请你把自己的决定告诉我。", "请告诉我你的决定。"],
    },
    {
        "id": "wp-301",
        "hsk": 3,
        "vi": "Tôi đã quen với thời tiết và nhịp sống ở đây rồi.",
        "grammar": "已经 + Động từ + 了 (đã ... rồi); 习惯 + Tân ngữ (quen với việc gì).",
        "hints": ["已经", "习惯", "天气", "生活节奏"],
        "target": "我已经习惯了这里的天气和生活节奏。",
        "pinyin": "Wǒ yǐjīng xíguàn le zhèlǐ de tiānqì hé shēnghuó jiézòu.",
        "alts": ["我已经习惯这儿的天气和生活节奏了。"],
    },
    {
        "id": "wp-302",
        "hsk": 3,
        "vi": "Cô ấy làm bất cứ việc gì cũng vô cùng nghiêm túc.",
        "grammar": "每 + Lượng từ + Danh từ + 都... (bất cứ/mỗi ... đều...).",
        "hints": ["做", "每一件事", "都", "非常认真"],
        "target": "她做每一件事都非常认真。",
        "pinyin": "Tā zuò měi yí jiàn shì dōu fēicháng rènzhēn.",
        "alts": ["她做什么事情都很认真。", "每件事她都做得非常认真。"],
    },
    {
        "id": "wp-401",
        "hsk": 4,
        "vi": "Nếu bạn đi siêu thị thì tiện thể mua giúp tôi một chai sữa nhé.",
        "grammar": "...的话 (nếu...) + 顺便 (nhân tiện) + 帮我 + Động từ.",
        "hints": ["去超市", "顺便", "帮我", "一瓶牛奶"],
        "target": "你去超市的话，顺便帮我买一瓶牛奶吧。",
        "pinyin": "Nǐ qù chāoshì dehuà, shùnbiàn bāng wǒ mǎi yì píng niúnǎi ba.",
        "alts": ["如果你去超市，顺便帮我买瓶牛奶。", "要是你去超市的话，请顺便给我买一瓶牛奶。"],
    },
    {
        "id": "wp-402",
        "hsk": 4,
        "vi": "Trò chuyện nhiều với người bản xứ có thể nâng cao khẩu ngữ rất nhanh.",
        "grammar": "多 + Hòa/Cùng (和...交流) + 能/可以 + Động từ.",
        "hints": ["多和", "母语者", "交流", "提高口语"],
        "target": "多和母语者交流能很快提高口语。",
        "pinyin": "Duō hé mǔyǔzhě jiāoliú néng hěn kuài tígāo kǒuyǔ.",
        "alts": ["多跟中国人交流可以快速提高口语水平。"],
    },
    {
        "id": "wp-501",
        "hsk": 5,
        "vi": "Quy hoạch thời gian hợp lý giúp nâng cao đáng kể hiệu suất học tập.",
        "grammar": "Phó từ bổ nghĩa + Động từ làm chủ ngữ + 能大大提高...",
        "hints": ["合理规划", "时间", "大大提高", "学习效率"],
        "target": "合理规划时间能大大提高学习效率。",
        "pinyin": "Hélǐ guīhuà shíjiān néng dàdà tígāo xuéxí xiàolǜ.",
        "alts": ["合理地安排时间可以显著提高学习效率。"],
    },
    {
        "id": "wp-601",
        "hsk": 6,
        "vi": "Trước khi đưa ra quyết định trọng đại, chúng ta bắt buộc phải cân nhắc kỹ lợi hại.",
        "grammar": "在...之前 / ...前 + 必须 + 仔细 + 权衡利弊.",
        "hints": ["重大决定", "之前", "必须", "权衡利弊"],
        "target": "在做重大决定之前，我们必须仔细权衡利弊。",
        "pinyin": "Zài zuò zhòngdà juédìng zhīqián, wǒmen bìxū zǐxì quánhéng lìbì.",
        "alts": ["做重大决定前，我们必须认真权衡利弊。"],
    },
    {
        "id": "wp-701",
        "hsk": 7,
        "vi": "Kết hợp Nghe, Nói, Đọc, Viết lại với nhau mới có thể thực sự dung hợp và thông suốt kiến thức.",
        "grammar": "把...结合起来 + 才能 + 真正 + Thành ngữ 融会贯通.",
        "hints": ["听说读写", "结合起来", "才能", "融会贯通"],
        "target": "把听说读写结合起来，才能真正把知识融会贯通。",
        "pinyin": "Bǎ tīng-shuō-dú-xiě jiéhé qǐlái, cáinéng zhēnzhèng bǎ zhīshi rónghuì-guàntōng.",
        "alts": ["只有将听说读写结合起来，才能真正做到融会贯通。"],
    },
    {
        "id": "wp-901",
        "hsk": 9,
        "vi": "Lập kế hoạch học tập cần quy hoạch tổng thể và cân đối cả việc nạp kiến thức mới lẫn ôn tập bài cũ.",
        "grammar": "制定...应当 + 统筹兼顾 + A 与 B (cấu trúc văn viết trang trọng HSK 7–9).",
        "hints": ["制定学习计划", "应当", "统筹兼顾", "输入与复习"],
        "target": "制定学习计划应当统筹兼顾新知识的输入与旧知识的复习。",
        "pinyin": "Zhìdìng xuéxí jìhuà yīngdāng tǒngchóu-jiāngù xīn zhīshi de shūrù yǔ jiù zhīshi de fùxí.",
        "alts": ["制定学习计划应当统筹兼顾输入与复习。"],
    },
]
(DATA_DIR / "writing_prompts.json").write_text(json.dumps(WRITING_PROMPTS, ensure_ascii=False, indent=2), encoding="utf-8")
print(f"Wrote writing_prompts.json ({len(WRITING_PROMPTS)} prompts)")

# ---------------------------------------------------------------------------
# 6. 100% Vietnamese Study Guides & Linguistic Knowledge
# ---------------------------------------------------------------------------
GUIDES = [
    {
        "id": "gd-roadmap",
        "type": "Cẩm nang học tập",
        "title": "Lộ trình chiến lược chinh phục HSK 1–9 (Chuẩn HSK 3.0)",
        "readMin": 5,
        "summary": "Bản đồ phân bổ từ vựng, kỹ năng trọng tâm và thời lượng tự học thực tế cho từng giai đoạn Sơ cấp – Trung cấp – Cao cấp.",
        "sections": [
            {
                "h": "1. Toàn cảnh khung HSK 3.0 (3 Bậc – 9 Cấp)",
                "p": "Chuẩn HSK 3.0 chia năng lực tiếng Trung thành 3 bậc rõ rệt: Sơ cấp (HSK 1–3: giao tiếp sinh hoạt hàng ngày, ~2.245 từ), Trung cấp (HSK 4–6: thảo luận công việc, đọc báo chí, thành ngữ cốt lõi, lũy kế ~5.456 từ) và Cao cấp (HSK 7–9: học thuật, kinh doanh chuyên sâu, dịch thuật, lũy kế ~11.092 từ)."
            },
            {
                "h": "2. Chiến lược vàng cho từng giai đoạn",
                "p": "• Giai đoạn HSK 1–2: Tuyệt đối không học vẹt Pinyin! Hãy khóa chặt nền tảng phát âm, biến điệu thanh 3 và 50 bộ thủ cốt lõi ngay từ 200 chữ đầu tiên.\n• Giai đoạn HSK 3–4: Chuyển trọng tâm sang Nghe chép chính tả từng câu và Dựng câu (chữ 把, bổ ngữ kết quả/xu hướng). Tắt Pinyin mặc định để mắt quen mặt chữ.\n• Giai đoạn HSK 5–9: Học từ theo Cụm cố định (Collocations), phân biệt từ cận nghĩa và luyện Shadowing tốc độ thực tế để hình thành phản xạ tự nhiên."
            },
        ],
    },
    {
        "id": "gd-method",
        "type": "Cẩm nang học tập",
        "title": "Vòng lặp Nghe – Đọc – Gõ – Viết nét: Phương pháp nhớ lâu gấp 3 lần",
        "readMin": 4,
        "summary": "Cách kết hợp thế mạnh nghe ngữ cảnh với chiết tự bộ thủ để không bao giờ học trước quên sau.",
        "sections": [
            {
                "h": "1. Vì sao biết từ vựng mà nghe vẫn không ra?",
                "p": "Não đọc bằng mắt và não nhận diện âm thanh là hai đường mòn thần kinh khác nhau. Khi làm bài Nghe chép chính tả (Dictation): bước 1 nghe toàn bài lấy bối cảnh, bước 2 nghe lẻ từng câu và tự gõ lại, bước 3 đối chiếu chỗ sai xem bạn sai do chưa biết từ, nhầm thanh điệu (thanh 1 vs 4, thanh 2 vs 3) hay gõ nhầm chữ đồng âm."
            },
            {
                "h": "2. Khép kín bằng Ghép bộ thủ & Viết nét",
                "p": "Ngay khi phát hiện 1 từ nghe sai hoặc quên mặt chữ, hãy chạm trực tiếp vào từ đó trên màn hình để xem Chiết tự bộ thủ, ghép mảnh Lego trong 3 giây và lưu vào Sổ tay từ yếu để hệ thống tự nhắc ôn vào ngày hôm sau."
            },
        ],
    },
    {
        "id": "gd-hanzi-hack",
        "type": "Kiến thức nền tảng",
        "title": "Tuyệt chiêu diệt gọn 'Mù mặt chữ Hán' nhờ Họ chữ Hình – Thanh & Âm Hán Việt",
        "readMin": 6,
        "summary": "Giải mã quy luật 80% chữ Hán: 1 phần chỉ nghĩa + 1 phần chỉ âm đọc, tận dụng lợi thế độc quyền của người Việt.",
        "sections": [
            {
                "h": "1. Đừng nhớ 12 nét lẻ — Hãy nhớ 2 mảnh Lego!",
                "p": "Hơn 80% chữ Hán thông dụng là chữ Hình – Thanh (形声字). Ví dụ gốc 青 (thanh) luôn cho âm đọc qing/jing: ghép bộ Ngôn (讠) thành 请 (thỉnh - xin mời), ghép bộ Thủy (氵) thành 清 (thanh - nước trong), ghép bộ Tâm (忄) thành 情 (tình - tình cảm), ghép bộ Nhật (日) thành 晴 (tình - trời nắng), ghép bộ Mục (目) thành 睛 (tinh - con mắt). Học 1 gốc, bạn nắm trọn 6 chữ!"
            },
            {
                "h": "2. Cầu nối Âm Hán Việt của người Việt",
                "p": "Hầu hết từ ghép HSK 4–9 đều tương ứng trực tiếp 1:1 với từ Hán Việt trong tiếng Việt: 环境 (hoàn cảnh = môi trường), 责任 (trách nhiệm), 效率 (hiệu suất), 循序渐进 (tuần tự tiệm tiến). Nối chữ Hán -> Âm Hán Việt -> Nghĩa hiện đại giúp rút ngắn một nửa thời gian thuộc từ."
            },
        ],
    },
    {
        "id": "gd-tones",
        "type": "Kiến thức nền tảng",
        "title": "Quy tắc Biến điệu Thanh 3, chữ 一 (yī) và chữ 不 (bù)",
        "readMin": 4,
        "summary": "Tổng hợp ngắn gọn toàn bộ quy tắc đổi thanh điệu khi nói thực tế để nghe chuẩn và nói mượt không bị cứng.",
        "sections": [
            {
                "h": "1. Biến điệu của hai Thanh 3 đi liền nhau",
                "p": "Khi hai âm tiết thanh 3 đứng cạnh nhau (3 + 3), âm đầu tiên đọc thành thanh 2 (2 + 3), nhưng khi viết Pinyin vẫn giữ nguyên dấu thanh 3! Ví dụ: 你好 viết là nǐ hǎo nhưng đọc thực tế như ní hǎo; 可以 (kěyǐ -> kéyǐ)."
            },
            {
                "h": "2. Biến điệu của 不 (bù) và 一 (yī)",
                "p": "• Chữ 不 (bù): Đứng trước thanh 4 sẽ đổi thành thanh 2 (bú). Ví dụ: 不是 (bú shì), 不客气 (bú kèqi). Đứng trước thanh 1, 2, 3 giữ nguyên là bù (不好 bù hǎo).\n• Chữ 一 (yī): Đếm số thứ tự đọc là yī (第一 dì-yī); đứng trước thanh 4 đọc thành thanh 2 (一个 yí gè, 一下 yíxià); đứng trước thanh 1, 2, 3 đọc thành thanh 4 (一杯茶 yì bēi chá, 一起 yìqǐ)."
            },
        ],
    },
    {
        "id": "gd-particles",
        "type": "Kiến thức nền tảng",
        "title": "Phân biệt 3 trợ từ 的 · 得 · 地 và bộ 3 động thái 了 · 过 · 着",
        "readMin": 5,
        "summary": "Mẹo phân biệt trong 10 giây không bao giờ dùng nhầm khi làm bài Luyện đặt câu.",
        "sections": [
            {
                "h": "1. Ba chữ 'de' đồng âm khác mặt chữ (的 · 得 · 地)",
                "p": "• 的 (đích): Đứng TRƯỚC Danh từ (Tính/Đại + 的 + Danh) — VD: 我的书 (sách của tôi), 漂亮的花 (bông hoa đẹp).\n• 地 (địa): Đứng TRƯỚC Động từ để miêu tả cách thức (Tính + 地 + Động) — VD: 认真地学习 (học một cách nghiêm túc).\n• 得 (đắc): Đứng SAU Động từ để đánh giá mức độ/kết quả (Động + 得 + Tính) — VD: 跑得很快 (chạy rất nhanh)."
            },
            {
                "h": "2. Ba trợ từ động thái (了 · 过 · 着)",
                "p": "• 了 (le): Đánh dấu hành động đã hoàn thành hoặc trạng thái thay đổi (我吃饭了 - tôi ăn cơm rồi).\n• 过 (guo): Nhấn mạnh trải nghiệm TỪNG xảy ra trong quá khứ (我去过北京 - tôi từng đi Bắc Kinh rồi).\n• 着 (zhe): Nhấn mạnh trạng thái ĐANG duy trì tiếp diễn (门开着呢 - cửa đang mở kìa)."
            },
        ],
    },
]
(DATA_DIR / "guides.json").write_text(json.dumps(GUIDES, ensure_ascii=False, indent=2), encoding="utf-8")
print(f"Wrote guides.json ({len(GUIDES)} guides)")
