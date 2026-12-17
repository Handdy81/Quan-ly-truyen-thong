# AI Content Writer — Quản lý truyền thông / Affina

## Mã nguồn
Bản cập nhật dựa trên nhánh `main`, cây Git `f2af5d2c41ad340221f12573704c530603a157dc`, blob index.html `b530b892cd54850f51b818186910d30a909fd619`. Repo gốc chỉ gồm HTML, README và 4 ảnh WebP. Không xóa ảnh hoặc README cũ.

## 1. Cài đặt trên Windows
1. Cài Git và Node.js 22 trở lên (khuyến nghị bản LTS đang được hỗ trợ).
2. Clone repo vào máy nếu chưa có:
   ```powershell
   git clone https://github.com/Handdy81/Quan-ly-truyen-thong.git
   cd Quan-ly-truyen-thong
   git switch -c feature/ai-content-writer
   ```
3. Giải nén bản giao, chép toàn bộ nội dung thư mục `replacement` vào thư mục repo. Thay thế index.html, giữ nguyên thư mục img và README cũ. Nếu bạn có thay đổi riêng chưa commit, sao lưu và đối chiếu trước khi thay.
   Hoặc dùng patch thay vì chép file: `git apply --check <đường-dẫn>/ai-content-writer.patch`, sau đó `git apply <đường-dẫn>/ai-content-writer.patch`. Chỉ chọn một cách.
4. Tại https://platform.openai.com/api-keys tạo API key riêng cho dự án, cấu hình thanh toán và ngân sách sử dụng tài khoản API. ChatGPT Plus không bao gồm chi phí API. Không gửi key vào chat hoặc commit Git.
5. Tạo file cấu hình:
   ```powershell
   Copy-Item .env.example .env
   notepad .env
   ```
   Điền `OPENAI_API_KEY` vào file .env trên máy; giữ các biến khác mặc định khi thử cục bộ. Model mặc định là `gpt-6.2-sol`, có thể thay `OPENAI_MODEL` bằng model tương thích Responses API mà dự án API được phép dùng.
6. Chạy:
   ```powershell
   npm test
   npm start
   ```
   Truy cập **http://127.0.0.1:3000/** (đúng địa chỉ, không thay bằng localhost nếu chưa đổi APP_ORIGIN). Không cần npm install; server dùng thư viện tích hợp Node.js.

## 2. Cách sử dụng
- Tạo nội dung, nhập Chủ đề, Brief / thông điệp chính, trụ cột, mục tiêu, kênh chính và thông tin có liên quan.
- Chọn **Duyệt ý tưởng**. Cũng tự chạy khi chỉnh trạng thái ý tưởng thành Đã duyệt, duyệt hàng loạt, tạo nhanh có duyệt hoặc chuyển từ ngân hàng ý tưởng.
- Mở bài trong Nội dung hoặc Viết bài. Khối AI Content Writer hiển thị đang tạo / lỗi / đã có bản nháp.
- Sau khi có kết quả, trường **Bản nháp nội dung (AI / chỉnh sửa thủ công)** chứa tiêu đề, bài viết, CTA và hashtag nếu phù hợp. Bài chuyển sang **Đang viết**, không sang Đã duyệt.
- Sửa văn bản tại trường bản nháp; app tự lưu khi rời ô. Nộp duyệt rồi người phụ trách duyệt bài như cũ. Thiết kế, lịch đăng và báo cáo vẫn theo logic cũ.
- Nếu thiếu API key, model không được phép, quá hạn mức hoặc mất kết nối: phê duyệt ý tưởng vẫn giữ nguyên, mở bài để bấm Thử lại với AI. Bài đã duyệt từ trước không tự chạy hàng loạt; có thể tạo nháp thủ công khi còn trống.
- AI không ghi đè bản nháp hoặc link bản thảo đã có, bài đã nộp duyệt / duyệt cuối / yêu cầu sửa; nếu thay đổi brief hoặc trạng thái trong lúc AI chạy thì bỏ kết quả. Trong chế độ cục bộ nên dùng một tab làm việc. App không tự đăng bài.
- Queue chạy tuần tự trong tab đang mở; hãy giữ trang mở đến khi hoàn thành. Nếu tải lại hoặc đóng tab giữa chừng, dùng nút tạo/thử lại trong chi tiết bài. Không có worker bền vững phía server trong phiên bản này.
- Từ khóa, thông tin dự án, brief, ghi chú và kênh chính được gửi đến OpenAI để soạn bài. Chỉ nhập dữ liệu được phép gửi đến dịch vụ API; tránh tên khách hàng, thông tin cá nhân hoặc dữ liệu bảo hiểm nhạy cảm. Prompt mặc định theo văn phong Affina; không tự đưa quyền lợi/số liệu không có nguồn. Người kiểm duyệt cần đối chiếu mọi tuyên bố với tài liệu sản phẩm.

## 3. Dữ liệu đang dùng — đọc trước khi triển khai
Repo dùng `localStorage` (khóa `affina-truyenthong-v1`) hoặc `window.claude.use('db')` nếu chạy trong môi trường cung cấp DB đó. Repo không cung cấp cấu hình server, tài khoản, DB shared hoặc tài liệu giao dịch DB.
- Chế độ cục bộ đã được kiểm thử bằng mock. Khi chuyển sang URL mới, browser coi đó là origin khác và không tự chuyển dữ liệu localStorage. Sao lưu dữ liệu ở origin cũ; đừng thay app sản xuất hay xóa dữ liệu trước khi kiểm tra migration.
- Để sao lưu dữ liệu cục bộ, tại đúng trang cũ, mở DevTools > Console và kiểm tra/chạy đoạn sau; nó chỉ tải JSON về máy, không gửi đi:
  ```js
  const raw = localStorage.getItem('affina-truyenthong-v1');
  if (raw) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([raw], {type:'application/json'}));
    a.download = 'affina-backup.json';
    a.click();
  }
  ```
  Không áp dụng cách này cho shared DB. Nhờ quản trị viên export dữ liệu từ nền tảng gốc.
- Để chuyển bản sao cục bộ vào URL mới, trước tiên sao lưu dữ liệu ở URL mới nếu có; mở DevTools > Console tại URL mới, chạy đoạn sau rồi chọn file backup chính xác. Chỉ thực hiện trên trang thử nghiệm; nó thay thế dữ liệu cục bộ của URL mới.
  ```js
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'application/json';
  input.onchange = async () => {
    const data = JSON.parse(await input.files[0].text());
    if (!data.settings || !['projects','posts','designs','dists','tasks','ideas','meetings','routines'].every(k => Array.isArray(data[k]))) throw Error('Sai cấu trúc backup');
    if (!confirm('Thay thế dữ liệu cục bộ tại URL này bằng bản backup?')) return;
    localStorage.setItem('affina-truyenthong-v1', JSON.stringify(data));
    location.reload();
  };
  input.click();
  ```
- Khi có `window.claude.use('db')`, code giữ chế độ lưu cũ. AI chỉ gọi nếu adapter DB hỗ trợ `runTransaction` với doc.get/update theo giao diện Firestore; chưa xác minh adapter thực tế. Nếu không hỗ trợ, hiện lỗi rõ ràng và không gửi yêu cầu AI, không làm mất bài.
- AI endpoint phải được định tuyến **cùng origin** với giao diện web. Nếu app đang ở GitHub Pages hoặc Claude artifact, không thể chạy server Node trên đó. Cần một máy chủ có Node hoặc reverse proxy cùng origin. Việc kết nối dữ liệu team thực tế cần quyền truy cập và thông tin DB. Không thay thế shared DB bằng localStorage nếu team đang dùng chung dữ liệu.

## 4. Bảo mật khi triển khai
- Server mặc định chỉ nghe 127.0.0.1. Không công khai port trực tiếp.
- Nếu host cho đội ngũ, dùng HTTPS reverse proxy tới 127.0.0.1:3000; cấu hình proxy giữ Host theo domain public, APP_ORIGIN đúng domain HTTPS, APP_PASSWORD dài ngẫu nhiên (tối thiểu 16 ký tự). Tài khoản Basic Auth là team. Cần bổ sung SSO/phân quyền từng người, DB máy chủ, giới hạn ngân sách/hạn mức và worker bền vững trước khi dùng cho quy mô lớn. Basic Auth chỉ là lớp truy cập chung, không xác thực quyền duyệt từng record; trạng thái duyệt hiện do client gửi.
- API kiểm tra origin, loại JSON, bề dài đầu vào, giới hạn 2 request đồng thời và 15 lượt/phút, timeout 90 giây. Không phục vụ .env, chỉ phục vụ index.html và ảnh đã biết.
- API dùng Responses API, key nằm trong biến môi trường server. Payload không chứa key; `store:false` yêu cầu không lưu response trong API state, nhưng không thay thế việc xem xét điều khoản quản trị dữ liệu của OpenAI.
- Tài liệu API: https://developers.openai.com/api/docs/quickstart và https://developers.openai.com/api/docs/guides/text.
- Chỉ commit mã nguồn, .env.example; không commit .env. Trước push kiểm tra git status và git diff.

## 5. Kiểm thử và giới hạn
`npm test` — 9 test tự động với OpenAI mock, bao gồm auth, origin, bảo vệ file cấu hình, validation, lỗi API, luồng duyệt đơn/hàng loạt, tránh ghi đè, lưu nháp và thử lại.
JavaScript gốc đã được kiểm tra cú pháp. Chưa chạy browser E2E được vì runtime Chromium thiếu binary, chưa gọi OpenAI thật hoặc thử với shared DB. Sau cấu hình key, hãy tạo một bài thử có brief thực, duyệt ý tưởng, xem nháp, reload kiểm tra lưu, sửa nháp rồi nộp duyệt và duyệt cuối. Xác nhận bài cũ và lịch đăng còn nguyên.

## 6. Thay đổi file
- index.html: trường wDraft; hook put/putMany; hàng đợi, kiểm tra điều kiện lưu, UI trạng thái/thử lại. Các trường bổ sung tùy chọn: aiApprovalId, aiGeneratedAt. Không bắt buộc migration schema cho localStorage.
- server.mjs: server tĩnh và endpoint /api/ai-content.
- .env.example / .gitignore / package.json: cấu hình an toàn và lệnh chạy.
- test/: kiểm thử backend và luồng client.
- README-AI.md: hướng dẫn này.
