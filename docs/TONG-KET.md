# Tổng kết dự án dựng lại website DeeDee (bản demo)

Ngày hoàn thành: 10/12/2026. Kho: https://github.com/Avalook/website-deedee-ban-demo. Bản demo: https://avalook.github.io/website-deedee-ban-demo/

## 1. Đã làm gì

Website DeeDee Animation Studio được dựng lại bằng Astro 7 (xuất ra HTML tĩnh), nội dung nằm trong tệp Markdown và YAML, chỉnh được bằng Pages CMS qua tệp `.pages.yml`. Website cũ (kho `Avalook/deedee-studio-static`) chỉ được đọc, không bị sửa.

| Hạng mục | Kết quả |
| --- | --- |
| Bài viết | 237 bài đã xuất bản: 121 tiếng Việt, 116 tiếng Anh. 153 bài đã gắn cặp bản dịch. Thêm 1 bài nháp mẫu |
| Dự án | 162 dự án đã xuất bản: 78 tiếng Việt, 84 tiếng Anh. Thêm 1 dự án mẫu ở trạng thái chờ duyệt |
| Trang cố định (mỗi trang 2 ngôn ngữ) | Trang chủ, Dự án (4 tab), Tin tức (tab và xem thêm), Testimonials (9 nhận xét), Liên hệ, 2 biểu mẫu, Tuyển dụng, Dịch vụ, Về chúng tôi (cả `/studio/` và `/aboutus/`), Chính sách quyền riêng tư, 404 |
| Số trang dựng ra | 454 trang |
| SEO | Tiêu đề và mô tả có dự phòng, canonical, hreflang vi/en theo cặp, Open Graph, Twitter, `sitemap.xml`, `robots.txt`, RSS hai ngôn ngữ, ảnh bắt buộc có mô tả |
| JSON-LD | Organization ở trang chủ, BlogPosting ở bài viết, CreativeWork kèm VideoObject ở dự án, BreadcrumbList ở bài và dự án |
| Xem trước | `/preview/posts/<slug>/` và `/preview/projects/<slug>/`: noindex, không vào sitemap, danh sách, RSS, bị chặn trong `robots.txt` |
| Biểu mẫu và bình luận | Hiện đầy đủ. Ngoài deedeestudio.net chỉ báo "đang tắt trên bản demo" và không gửi gì |
| Phân tích | GA4 `G-BXFDM88C16` chỉ chạy trên deedeestudio.net và www.deedeestudio.net. Clarity chỉ chạy khi ô `clarityId` có giá trị (hiện để trống). Không có Tawk.to |

## 2. Kích thước

| Mục | Dung lượng |
| --- | --- |
| Website dựng ra (`dist`) | 186 MB (giới hạn 700 MB) |
| Ảnh bài viết | 111 MB (đã chuyển sang WebP, ảnh động thu về 720 px) |
| Ảnh dự án | 35 MB |
| Ảnh trang và biểu tượng | 1,7 MB |
| Video đầu trang | 7,0 MB (bản gốc 42,4 MB, nén về 1280 px, bỏ âm thanh) |
| Kho Git | 158 MB thư mục `.git` sau khi nén (giới hạn 1 GB) |

## 3. Kiểm tra

- `npm test`: 36 kiểm tra, đạt cả 36. Gồm: lược đồ nội dung (và các lỗi biên tập hay gặp), liên kết theo đường dẫn gốc, JSON-LD, sitemap và hreflang theo cặp, lọc theo trạng thái (bản nháp không lọt vào danh sách, sitemap, RSS), biểu mẫu tắt ngoài tên miền thật, phân tích chỉ chạy trên tên miền thật, và kiểm tra bằng trình duyệt thật.
- Lỗi đường dẫn gốc (`/media/...` hỏng khi site nằm trong `/website-deedee-ban-demo/`) được chặn bằng `tests/smoke.test.mjs` và `tests/base-path.test.mjs`: dựng site ba lần (đường dẫn demo, gốc tên miền, đường dẫn sâu `/some/deep-path`) và kiểm từng liên kết, ảnh, `url()` trong CSS. Có thêm một ca cố tình phá một đường dẫn để chứng minh bộ kiểm báo lỗi.
- `npm run gate`: 30 trang (các trang chính, 2 bài và 2 dự án, mỗi thứ cả hai ngôn ngữ) x 41 chiều rộng (320 đến 1920, bước 40 px) = 1230 lượt. Kiểm: không tràn ngang, không chữ bị cắt hoặc chồng, tiêu đề không ngắt giữa từ, không ảnh lỗi, không lỗi console, không yêu cầu mạng thất bại. Kết quả: **đạt**. Báo cáo: `reports/gate.md`.
- So sánh ảnh với website thật ở 1440 px và 419 px: `reports/visual.md` cùng ảnh trong `reports/visual/`.

## 4. Khác biệt về hình ảnh so với website thật

Tỷ lệ điểm ảnh khác nhau (vùng nhìn thấy khi tải trang) nằm trong `reports/visual.md`, từ khoảng 42% đến 96%. Số này cao vì đây là bản dựng lại bằng mã mới chứ không phải bản sao điểm ảnh của Wix: khoảng cách, cỡ chữ, vị trí khối khác nhau nên so từng điểm ảnh luôn lệch. Đã làm giống: bảng màu (kem, tím nhạt, tím, hồng), phông Graphit, header trong suốt trên video đầu trang, nút vuông có viền tím dưới, băng chuyền logo đối tác, thẻ có viền tím dưới, footer đen. Đã biết còn khác:

- Trang chủ: khối nhận xét, dịch vụ và giải thưởng sắp xếp theo lưới đơn giản hơn bản gốc.
- Các khối "blob" tím nhạt bo tròn được làm bằng bo góc thường, không dùng hình vẽ riêng.
- Tiêu đề dùng Graphit Black; phông Neulis của bản gốc chưa dùng.
- Không có hiệu ứng cuộn hay chuyển động riêng của Wix.

Nếu chủ website muốn gần hơn nữa, cần một đợt tinh chỉnh giao diện riêng (nên đối chiếu từng trang với thiết kế).

## 5. Quyết định đã tự đưa ra (chủ website nên xem lại)

1. **Một bộ sưu tập bài viết và một bộ sưu tập dự án, có ô Ngôn ngữ đổi được**, thay vì thư mục riêng cho từng ngôn ngữ. Bản dịch nối qua ô "Bài dịch liên kết". Nếu hai bài cùng trỏ vào một bản dịch thì bài đứng trước (theo tên tệp) được ghép, bài còn lại không có hreflang.
2. **Đường dẫn xem trước là `/preview/<loại>/<slug>/`**, giống nhau cho hai ngôn ngữ, nên hai bản nháp cùng loại không được trùng slug (bản dựng báo lỗi nếu trùng). Trạng thái "Đã ẩn" cũng có trang xem trước, không hiện ở nơi nào khác.
3. **Slug dự án được làm sạch** (bỏ `'`, `:`, `&`, `!`...); đường dẫn cũ từ Wix giữ trong ô "Đường dẫn cũ" và có trang chuyển hướng. `/carrers/` (sai chính tả cũ) chuyển sang `/careers/`.
4. **`/aboutus/` hiện cùng trang với `/studio/`**, canonical trỏ về `/studio/`.
5. **Trang Tuyển dụng** của website thật chủ yếu là danh sách bài; bản này hiện phần giới thiệu, nút gửi hồ sơ và 6 bài mới nhất của danh mục Hoạt động. Nội dung giới thiệu viết mới, cần người của DeeDee duyệt.
6. **Danh sách lựa chọn trong biểu mẫu** (loại dự án, thời gian bắt đầu, trạng thái dự án) do tôi tự đặt vì bản tĩnh không có. Tên các ô và cách gửi dữ liệu giữ đúng như website thật (bảng `form_submissions`, bảng `comments`). Sửa được trong CMS ở "Biểu mẫu liên hệ".
7. **Khoá Supabase "publishable"** (khoá công khai, vốn đã nằm trong mã nguồn website thật, chỉ cho phép thêm dòng) được đưa vào `src/lib/integrations.mjs`. Mã chặn mọi lệnh gửi nếu tên miền không phải deedeestudio.net hay www.deedeestudio.net, và có kiểm tra tự động. Chủ website nên xác nhận bảng và chính sách bảo mật hàng (RLS) phía Supabase vẫn đúng trước khi chuyển tên miền.
8. **Thông tin văn phòng ở footer** viết từ bản gốc (trụ sở Hà Nội, chi nhánh TP.HCM); dòng bản quyền để "© 2025". Cần xác nhận lại địa chỉ chi nhánh.
9. **Bài nháp mẫu và dự án mẫu** (`vi--ban-nhap-demo.md`, `en--demo-project-in-review.md`) được giữ trong kho để chứng minh xem trước và lọc trạng thái. Có thể xoá; khi xoá, kiểm tra `tests/sitemap.test.mjs` sẽ báo cần ít nhất hai mục chưa xuất bản, cần sửa hoặc bỏ ca đó.
10. Khi dự án không có video trong bản gốc, trang hiện ảnh bìa và dòng "Video của dự án này sẽ được cập nhật".

## 6. Chưa làm hoặc còn thiếu

- **Dự án không có video** (bản gốc chỉ có thẻ video rỗng): vi: adm-iq-gold, dai-nghia-hiep-the-hero-new-version, freefire-x-naruto, intergalactic-goodspeed, vietnam-airlines-công-chiếu-hoạt-hình. en: cùng 5 dự án, thêm an-unexpected-guest, free-fire-max, hot-wheels-skate. Cần bổ sung liên kết YouTube hoặc Vimeo.
- **Chưa thử Pages CMS thật** (cần đăng nhập vào tài khoản GitHub của chủ kho; tôi không thao tác phần cài đặt Pages CMS). Cấu hình `.pages.yml` đã được kiểm bằng bộ kiểm tra và đối chiếu tài liệu, nhưng chưa bấm thử trên giao diện CMS.
- **`robots.txt` và `sitemap.xml` của bản demo** nằm trong `/website-deedee-ban-demo/`, nên công cụ tìm kiếm không đọc (chúng chỉ đọc ở gốc tên miền). Chúng sẽ có tác dụng khi chuyển sang tên miền thật. Trang xem trước vẫn có thẻ noindex.
- **Bình luận cũ** trên website thật (nếu có trong Supabase) không được chép sang; trang mới đọc lại từ Supabase khi chạy trên deedeestudio.net.
- Các trang phụ của menu ẩn trên bản gốc (activities, explore) không được dựng lại.
- So sánh hình ảnh chưa đạt mức "giống từng điểm ảnh" (xem mục 4).

## 7. Chuyển sang tên miền thật sau này (làm khi chủ website quyết định)

Chưa làm gì về tên miền, không có tệp `CNAME`. Các bước, theo thứ tự:

1. Trong kho muốn chạy tên miền thật, đặt biến dựng `SITE_BASE` thành rỗng (`SITE_BASE= npm run build`). Khi đó đường dẫn không còn tiền tố `/website-deedee-ban-demo`, canonical và sitemap dùng `https://deedeestudio.net`.
2. Thêm tệp `public/CNAME` chứa `deedeestudio.net` và cấu hình tên miền ở GitHub Pages của kho đó, rồi trỏ DNS theo hướng dẫn của GitHub (việc của người quản lý tên miền).
3. Sau khi chạy: kiểm GA4 có nhận lượt truy cập, thử một biểu mẫu thật, thử một bình luận (chờ duyệt), nhập mã Clarity nếu dùng.
4. Chuyển hướng cũ: mọi địa chỉ cũ của Wix còn sống (`/all-project/...`, `/carrers/`) đã có trang chuyển hướng.

Bộ kiểm `tests/base-path.test.mjs` đã dựng thử với `SITE_BASE` rỗng để chắc việc chuyển không làm hỏng đường dẫn.

## 8. Cách chạy

```
npm ci
npm run build      # dựng ra thư mục dist
npm test           # 36 kiểm tra (cần dựng trước)
npm run gate       # dựng, mở 30 trang x 41 chiều rộng, ghi reports/gate.md, so ảnh với website thật
```

Biến môi trường: `SITE_BASE` (mặc định `/website-deedee-ban-demo`, rỗng cho tên miền thật), `GATE_VISUAL=0` bỏ bước so ảnh, `GATE_WIDTHS=320,720` giới hạn chiều rộng, `GATE_SKIP_BUILD=1`.

Quy tắc giao diện web (Vercel Web Interface Guidelines) và Front-End Checklist nằm trong `docs/rules/`.
