# Hướng dẫn dùng Pages CMS cho website DeeDee

Tài liệu cho người biên tập nội dung (không cần biết lập trình). Website tự dựng lại sau mỗi lần bấm Lưu, khoảng 2 đến 3 phút.

## 1. Đăng nhập

1. Mở https://app.pagescms.org và đăng nhập bằng tài khoản GitHub được mời vào kho `Avalook/website-deedee-ban-demo`.
2. Chọn kho và nhánh `main`. Bên trái là các mục: Bài viết, Dự án, Nội dung các trang, Thiết lập chung.

Không dùng nút "Auto-generate" của Pages CMS và không đổi phần Settings của kho: cấu hình đã nằm sẵn trong tệp `.pages.yml`.

## 2. Viết một bài mới (Bài viết)

1. Chọn **Bài viết**, bấm **Add an entry**.
2. Điền **Tiêu đề**, **Ngôn ngữ** (Tiếng Việt hoặc English), **Đường dẫn ngắn** (chữ thường, không dấu cách, dùng dấu gạch nối), **Ngày xuất bản**.
3. **Ảnh bìa**: chọn ảnh từ thư viện Media hoặc tải lên, và bắt buộc điền **Mô tả ảnh** (alt). Thiếu mô tả ảnh thì website không dựng được, và lỗi báo đúng tên tệp.
4. **Danh mục**: Hoạt động, Góc chuyên gia, Kiến thức (bản tiếng Việt) hoặc Activities, Expert Talk, Academy (bản tiếng Anh). Danh mục quyết định bài nằm ở tab nào của trang Tin tức.
5. **Bài dịch liên kết**: chọn bài cùng nội dung ở ngôn ngữ kia. Nhờ vậy nút VI/EN chuyển đúng sang bài dịch và Google hiểu hai bài là một cặp. Chỉ cần đặt ở một bản.
6. Viết nội dung ở ô **Nội dung**. Khi chèn ảnh trong bài, điền mô tả ảnh.
7. Chọn **Trạng thái** rồi Lưu.

### Bốn trạng thái

| Trạng thái | Hiện trên website, danh sách, sitemap, RSS | Có đường dẫn xem trước |
| --- | --- | --- |
| Bản nháp | Không | Có |
| Chờ duyệt | Không | Có |
| Đã xuất bản | Có | Không cần |
| Đã ẩn | Không | Có |

### Xem trước bản nháp

Sau khi lưu và bản dựng chạy xong, mở:

`https://avalook.github.io/website-deedee-ban-demo/preview/posts/<đường-dẫn-ngắn>/`

Với dự án: `.../preview/projects/<đường-dẫn-ngắn>/`. Đường dẫn xem trước giống nhau cho cả hai ngôn ngữ, nên hai bản nháp cùng loại không được trùng đường dẫn ngắn (bản dựng sẽ báo lỗi nếu trùng). Ai có liên kết đều mở được, nhưng trang có thẻ noindex, không vào sitemap và bị chặn trong `robots.txt`. Mô tả này cũng nằm ngay dưới ô Trạng thái trong CMS.

## 3. Dự án

Mục **Dự án** có cùng cách làm. Thêm các ô riêng:

- **Nhóm dự án**: Originals, Long-form, Short-form hoặc Games. Đây chính là các tab của trang Dự án. Có thể chọn nhiều nhóm.
- **Khách hàng**, **Năm**, **Mô tả ngắn**.
- **Liên kết video**: dán địa chỉ YouTube hoặc Vimeo. Hoặc chọn **Tệp video MP4** trong thư viện Media (video luôn là tệp riêng, không nhúng vào trang). Có cả hai thì dùng liên kết.
- **Ảnh bìa** và **Thư viện ảnh** (mỗi ảnh có mô tả bắt buộc).
- **Thực hiện (credit)**: vai trò và tên.
- **Hiện ở trang chủ**: bật để dự án xuất hiện ở khối "Dự án tiêu biểu" (tối đa 6, theo thứ tự).
- **Thứ tự hiển thị**: số nhỏ hiện trước.
- **Đường dẫn cũ**: địa chỉ cũ từ Wix; website tự tạo trang chuyển hướng sang địa chỉ mới.

## 4. Nội dung các trang cố định

Mục **Nội dung các trang** gồm: Trang chủ, Dự án (our-work), Tin tức, Về chúng tôi (studio và aboutus dùng chung), Dịch vụ, Testimonials, Tuyển dụng, Liên hệ, Chính sách quyền riêng tư (hai ngôn ngữ). Mỗi trang có ô Tiếng Việt và English riêng.

## 5. Thiết lập chung

- **Header, footer, mạng xã hội, Clarity**: logo, điện thoại, email, văn phòng, bảy mạng xã hội, menu và menu con, ngôn ngữ chuyển đổi.
- **Mã Microsoft Clarity**: để trống thì không nạp Clarity. Có mã thì Clarity chỉ chạy trên deedeestudio.net.
- **Logo đối tác** (băng chuyền ở trang chủ) và **Danh sách giải thưởng** (laurel ở trang chủ và trang Về chúng tôi).
- **Biểu mẫu liên hệ**: các ô nhập và lựa chọn của biểu mẫu phim ngắn và phim dài.

## 6. Ảnh và video

- Ảnh: tải lên thư viện Media (thư mục `public/media`). Nên dùng WebP, chiều rộng tối đa khoảng 2000 px.
- Video MP4: nên nén xuống dưới 10 MB mỗi tệp, không có âm thanh nếu là video nền. Không dán video dạng Base64.
- Mọi ảnh bắt buộc có mô tả (alt). Đây là yêu cầu SEO và trợ năng.

## 7. Điều cần nhớ

- **Biểu mẫu và bình luận chỉ gửi dữ liệu thật khi website chạy trên deedeestudio.net.** Trên bản demo, biểu mẫu hiện thông báo "đang tắt trên bản demo" và không gửi gì cả.
- **Google Analytics và Clarity chỉ chạy trên deedeestudio.net** (và www.deedeestudio.net).
- Nếu bản dựng lỗi, vào GitHub, mục Actions của kho, mở lần chạy màu đỏ: thông báo nói rõ tệp nào và ô nào sai (ví dụ thiếu mô tả ảnh, trạng thái không hợp lệ).
- Bài nháp mẫu `vi--ban-nhap-demo.md` và dự án mẫu `en--demo-project-in-review.md` chỉ để thử đường dẫn xem trước. Có thể xoá.
