# Văn phòng Đăng ký đất đai 2.0

Ứng dụng chạy trên một máy cá nhân. Các tài khoản dùng chung một cơ sở dữ liệu SQLite tại máy đó. Chỉ dùng để thử nghiệm quy trình nội bộ trước khi thẩm định và đưa vào vận hành.

## Khởi động

1. Giải nén trọn bộ bản Windows x64 vào thư mục có quyền ghi, ví dụ Documents/VanPhong2. Tránh thư mục công khai, đồng bộ đám mây hoặc kho Git. Không chạy trực tiếp bên trong tệp ZIP.
2. Chạy KHOI-DONG.cmd. Giữ cửa sổ máy chủ mở. Nếu trình duyệt chưa mở, sao chép toàn bộ địa chỉ được in trong cửa sổ, gồm cả phần sau dấu # khi thiết lập lần đầu. Không chia sẻ địa chỉ khởi tạo.
3. Tạo tài khoản lãnh đạo đầu tiên. Tên đăng nhập từ 3 đến 40 ký tự, dùng chữ cái không dấu, số, dấu chấm, gạch dưới hoặc gạch ngang. Mật khẩu 12–128 ký tự. Không có tài khoản mặc định. Giữ mật khẩu ở nơi an toàn vì bản này không có chức năng khôi phục mật khẩu đã quên.
4. Trong Tài khoản, tạo một chuyên viên và một người ở bộ phận Một cửa. Mỗi người nên đổi mật khẩu sau khi nhận tài khoản. Chọn Danh mục kiểm tra để sửa tên bộ phận và hai mục xác nhận mỗi bước.
5. Đăng xuất, vào lại bằng vai trò Một cửa. Dùng Tiếp nhận hồ sơ hoặc OCR & PDF để tạo hồ sơ thử. Một cửa phải chọn chuyên viên, loại thủ tục và ngày hẹn theo hồ sơ thực tế.
6. Các lần tiếp theo, chạy lại KHOI-DONG.cmd. Khi máy chủ đang chạy, mở http://127.0.0.1:5712/ trong Chrome hoặc Edge mới. Đăng xuất rồi nhấn Ctrl+C trong cửa sổ máy chủ để dừng. Nếu cổng bận, kiểm tra cửa sổ đã mở từ trước.

Bản mã nguồn không kèm Node.js. Cài Node.js 24.24.0 hoặc bản vá tương thích thuộc nhánh 24 rồi chạy node server.cjs từ thư mục gốc. Không cần chạy npm install. Có thể kiểm tra máy chủ bằng node test.cjs trong thư mục gốc. Bài thử dùng thư mục tạm và cổng 15672.

## Quy trình và phân quyền

| Bước | Vai trò thao tác | Việc cần xác nhận trước khi chuyển |
| --- | --- | --- |
| Tiếp nhận | Một cửa | Thành phần hồ sơ, thông tin thửa đất, người phụ trách và ngày hẹn |
| Thẩm định | Chuyên viên được giao | Kết quả đối chiếu hồ sơ, xác minh và thông tin liên quan |
| Phê duyệt | Lãnh đạo | Ghi nhận kết quả xem xét của người có thẩm quyền |
| Cập nhật địa chính | Chuyên viên được giao | Xác nhận việc chỉnh lý và lưu trữ trên hệ thống nghiệp vụ thực tế |
| Trả kết quả | Một cửa | Đối chiếu người nhận và xác nhận bàn giao |

- Lãnh đạo và Một cửa xem toàn bộ hồ sơ tại máy. Chuyên viên chỉ thấy hồ sơ được giao. Phạm vi tìm kiếm, báo cáo và CSV theo cùng phạm vi dữ liệu.
- Trong chi tiết hồ sơ, tích đủ hai nội dung kiểm tra để chuyển bước. Yêu cầu bổ sung cần lý do. Một cửa tiếp nhận bổ sung và trả về bước đang chờ. Trả lại đưa hồ sơ lùi một bước. Nhật ký lưu người thao tác, thời điểm và nội dung.
- Lãnh đạo phân công lại trong chi tiết hồ sơ chưa hoàn thành. Trước khi khóa tài khoản chuyên viên nên phân công lại các hồ sơ đang xử lý.
- Dùng Làm mới khi có thao tác từ tài khoản khác. Nếu hồ sơ đã thay đổi, đóng hộp thoại và làm mới trước khi sửa tiếp. Làm mới bằng phím F5 sẽ đăng xuất. Thời gian chờ trên máy chủ là 30 phút kể từ yêu cầu xác thực gần nhất.
- Hồ sơ quá hạn nếu chưa hoàn thành và qua ngày hẹn theo giờ Việt Nam. Sắp đến hạn gồm hôm nay và hai ngày lịch tiếp theo. Chờ bổ sung không tự thay đổi ngày hẹn. Không có tính hạn pháp lý tự động, loại trừ ngày nghỉ hoặc tự xác định thẩm quyền.
- Đây là quy trình tham khảo dùng chung. Đơn vị cần rà soát riêng từng thủ tục, các nhánh xử lý, thời hạn và thẩm quyền. Chức năng phê duyệt chỉ ghi nhận việc đã thực hiện, không ký số, không cấp giấy chứng nhận hay chỉnh lý dữ liệu chính thức.

## OCR và PDF

Chọn ảnh JPG, PNG, WebP hoặc PDF không khóa, tối đa 40 MB cho OCR. Với PDF, chọn số trang rồi nhấn Nhận dạng. Hệ thống đọc từng trang bằng Tesseract.js với mô hình tiếng Việt có sẵn. Không tải tệp lên dịch vụ OCR. Không tự lưu ảnh, PDF hoặc toàn văn OCR trong SQLite.

- Đối chiếu bản gốc ở khung xem trước. Chuẩn hóa nhãn sửa một số lỗi ở tiêu đề và tên trường. Xem bản OCR gốc để đối chiếu kết quả trước khi sửa. Tải TXT nếu cần giữ văn bản.
- Một cửa có thể chọn Điền vào hồ sơ mới. Gợi ý dựa trên các nhãn họ tên, thửa đất số, tờ bản đồ số, xã hoặc phường. Tên, dấu tiếng Việt, số có hậu tố và tài liệu nhiều thửa rất dễ bị nhận sai. Luôn đối chiếu bản gốc, không suy diễn quyền sử dụng đất từ OCR.
- Ghép hoặc trích trang PDF bằng danh sách như 1-3,5. Xoay trang và sắp thứ tự trước khi tải. Chỉ xử lý bản sao chưa ký số.

## Sao lưu, khôi phục và bảo mật

Dữ liệu nằm trong data/vanphong.sqlite cạnh server.cjs. Thư mục data tự tạo trong lần chạy đầu. Không xóa, không chuyển riêng tệp SQLite đang mở. Dữ liệu trình duyệt của bản 1.0 không được tự nhập.

1. Lãnh đạo vào Tài khoản, chọn Sao lưu SQLite. Ghi lại tên tệp backup-….sqlite hiển thị. Sao chép bản này sang nơi lưu trữ riêng có mã hóa. CSV không thay thế bản sao lưu.
2. Để khôi phục, dừng hẳn máy chủ, đổi tên thư mục data hiện tại thành thư mục dự phòng, tạo thư mục data mới và sao chép bản sao lưu vào đó với tên vanphong.sqlite. Khởi động và kiểm tra tài khoản, hồ sơ, lịch sử. Giữ thư mục cũ đến khi xác minh xong.
3. Sao lưu gồm tài khoản và mật khẩu ở dạng băm có muối. Khi khôi phục, dùng mật khẩu tại thời điểm sao lưu. Tài khoản bị khóa sau thời điểm đó có thể hoạt động lại.
4. Máy chủ chỉ lắng nghe địa chỉ vòng lặp của máy. Không mở cổng ra mạng, không dùng đường hầm công khai. Tệp SQLite, bản sao lưu và CSV không được mã hóa ở cấp ứng dụng. Người có quyền đọc hoặc sửa tệp trên máy có thể vượt ngoài kiểm soát của giao diện. Bảo vệ tài khoản Windows, quyền thư mục và ổ đĩa. Nhật ký chưa chống chỉnh sửa trực tiếp. Chỉ dùng dữ liệu giả lập cho đến khi đơn vị đánh giá bảo mật và phê duyệt quy trình.

## GitHub Pages

Thư mục docs chứa bản tĩnh có công cụ OCR và PDF. Bản tĩnh không mở cơ sở dữ liệu hoặc đăng nhập vào máy cá nhân. Chỉ triển khai từ gói mã nguồn sạch, không đưa data, bản sao lưu, tệp hồ sơ, thông tin đăng nhập hay bản Windows lên GitHub.

1. Trong kho xulytiengviet/Vanphong, đặt thư mục docs ở gốc nhánh main. Không đặt thêm một thư mục bao ngoài.
2. Vào Settings → Pages → Build and deployment → Deploy from a branch. Chọn main và /docs, lưu cấu hình. Kiểm tra địa chỉ GitHub hiển thị khi triển khai xong.
3. Dùng trang tĩnh với tài liệu thử. Đối với tài liệu nội bộ, ưu tiên chạy bộ cục bộ và kiểm soát các tệp mã nguồn trên máy.

## Thành phần

- server.cjs dùng Node.js tích hợp HTTP, SQLite và crypto. Các bảng users, cases, history và config lưu tài khoản, hồ sơ, lịch sử và danh mục.
- docs/app.js chứa giao diện, nghiệp vụ hiển thị, báo cáo, OCR và PDF. docs/style.css và docs/fonts.css định dạng giao diện.
- Be Vietnam Pro, Lucide 0.468.0, pdf-lib 1.17.1, PDF.js 4.10.38, Tesseract.js 6.0.1 và tesseract.js-core. Mô hình vie.traineddata lấy từ https://github.com/tesseract-ocr/tessdata_best theo Apache 2.0. Các giấy phép kèm theo trong docs, docs/vendor và runtime.
