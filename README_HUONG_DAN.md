# Chinese by Phoenix · 凤凰汉语

Ứng dụng học tiếng Trung toàn diện (PWA) dành riêng cho nhóm tối đa 3 người (`User 1`, `User 2`, `User 3`), chạy trên cả **Máy tính, iPhone và Android** với chi phí vận hành **0đ/tháng**.

---

## 1. Cách chạy ngay trên máy tính (PC)
- Nhấp đúp vào file **`1_Chay_Thu_Tren_PC.bat`** trong thư mục `D:\AI\Chinese_Lexis_Mastery`.
- Trình duyệt sẽ tự động mở ứng dụng (đồng thời bật ngầm server giọng đọc cục bộ cổng `5005` để đọc cả những câu mới bạn tự thêm).

---

## 2. Đưa lên mạng miễn phí cho cả Điện thoại & Máy tính (GitHub Pages — chỉ làm 1 lần)
1. Mở trang https://github.com/new (đăng nhập tài khoản GitHub của bạn).
2. Đặt tên kho chứa (ví dụ: `chinese-by-phoenix`), để chế độ **Public** (để dùng GitHub Pages miễn phí) → bấm **Create repository**.
3. Trong trang Repo vừa tạo trên GitHub, vào mục **Settings** → **Pages** (menu bên trái) → tại phần **Build and deployment > Source**, đổi từ *Deploy from a branch* sang **`GitHub Actions`**.
4. Quay lại thư mục `D:\AI\Chinese_Lexis_Mastery` trên máy tính, nhấp đúp file **`3_Cap_Nhat_Len_GitHub.bat`** và dán đường link Repo vừa tạo vào.
5. Sau khoảng 45 giây, bạn sẽ có đường link cố định dạng `https://<ten-github-cua-ban>.github.io/chinese-by-phoenix/`.

### Thêm ra màn hình chính iPhone như App thật:
- Mở link trên bằng trình duyệt **Safari** (hoặc Chrome trên iOS mới) → Bấm nút **Chia sẻ (Share)** ở cạnh dưới → Chọn **Thêm vào Màn hình chính (Add to Home Screen)**.

---

## 3. Đồng bộ tự động & Tách riêng 3 người học (`User 1`, `User 2`, `User 3`)
1. Trên máy tính của bạn, vào tab **Kho & Cẩm nang** → chọn mục **Đồng bộ 3 Hồ sơ & Gemini Free**.
2. Dán khóa **Gemini API Key** miễn phí (lấy tại https://aistudio.google.com/apikey) → bấm **Lưu cấu hình Gemini**.
3. Dán mã **GitHub Token** (chỉ tích quyền `gist`) → để trống ô Gist ID và bấm **Tạo Secret Gist mới tự động**.
4. Ngay lập tức bên dưới sẽ hiện **3 Mã QR riêng** cho `User 1`, `User 2`, `User 3`.
   - Ai học trên điện thoại nào chỉ cần mở Camera quét đúng mã QR tên mình: máy đó sẽ tự động vào đúng hồ sơ riêng (`profile_1/2/3.json`) và nhận sẵn luôn khóa Gemini AI mà không bao giờ ghi đè tiến độ của người khác!

---

## 4. Khi bạn thêm nhiều bài mới vào kho JSON tĩnh
- Nhấp đúp **`2_Tao_Am_Thanh_MP3.bat`** để tạo sẵn file MP3 giọng chuẩn Bắc Kinh cho các câu mới.
- Nhấp đúp **`3_Cap_Nhat_Len_GitHub.bat`** để đẩy bản cập nhật lên cho tất cả thiết bị.
