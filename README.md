# Ôn Đề

Ôn Đề chuyển câu hỏi từ PDF thành đề tự luyện. Người tạo có thể lưu đề cá nhân hoặc đăng lên cộng đồng. Mỗi câu giữ bố cục PDF để đọc được công thức và hình vẽ.

## Tạo đề mới từ ảnh

Chọn **Tạo đề → Tạo đề từ ảnh**, chọn tệp hoặc dán tối đa 15 ảnh bài giảng hoặc vở ghi (JPG, PNG, WebP, tổng cộng 20 MB), rồi chọn số câu trắc nghiệm A/B/C/D. Dùng nút **Dán ảnh** hoặc bấm vào ô dán rồi nhấn Ctrl+V hay ⌘+V. Khi đã cấu hình, Mindclock gửi ảnh đến DeepSeek để soạn câu hỏi và lưu thành đề nháp. Ảnh gốc không được lưu trong đề. AI có thể tạo ít câu hơn nếu tài liệu thiếu nội dung. Kiểm tra từng câu và xác nhận đáp án trước khi tự luyện, thi thử hoặc đăng đề.

Bật chức năng bằng biến môi trường `DEEPSEEK_API_KEY` trên máy chạy Python rồi khởi động lại Mindclock. Khóa API chỉ dùng trên máy chủ; hạn mức và phí phụ thuộc tài khoản DeepSeek.

## Điểm đề Toán tốt nghiệp THPT

- **Phần I.** Mỗi câu A/B/C/D đúng được 0,25 điểm. Có 12 câu, tối đa 3 điểm.
- **Phần II.** Mỗi câu có bốn ý Đúng/Sai. Với 0, 1, 2, 3 hoặc 4 ý đúng, điểm tương ứng là 0 / 0,1 / 0,25 / 0,5 / 1. Có 4 câu, tối đa 4 điểm.
- **Phần III.** Mỗi câu trả lời ngắn đúng được 0,5 điểm. Có 6 câu, tối đa 3 điểm. Có thể dùng dấu phẩy hoặc dấu chấm thập phân. Giá trị phải đúng sau khi làm tròn theo yêu cầu của đề.

Đề chuẩn 12–4–6 có tối đa 10 điểm. Bạn có thể tải đề với số câu tùy ý và chỉ dùng một hoặc vài dạng câu hỏi. Với đề có Đúng/Sai hoặc trả lời ngắn, điểm tối đa bằng tổng điểm tối đa của các câu theo quy tắc trên. Với đề chỉ có A/B/C/D, điểm chia đều trên thang 10. Để lấy đủ cả ba phần từ PDF mẫu, chọn **Tạo đề → Dùng PDF mẫu** và mở mã đề 22 câu.

Sau khi nộp, chọn **Xem lại bài làm** để đối chiếu từng đáp án, kể cả từng ý Đúng/Sai. Có thể mở lại từng lượt nộp trong **Đề của tôi → Kết quả luyện tập**. Các lượt nộp được lưu trước khi có màn hình xem lại chỉ có điểm tổng.

Trên bản Firebase, tác giả sửa bảng đáp án sẽ tự động chấm lại các bài đã nộp, gồm luyện nhanh và điểm lần đầu công khai. Câu trả lời học sinh đã chọn, thời điểm nộp, số câu và trọng số điểm ban đầu được giữ nguyên. Màn hình xem lại/kết quả đang mở nhận cập nhật trực tiếp; có ghi chú điểm ban đầu khi bảng đáp án mới khác bảng dùng lúc nộp. Gia sư dùng đáp án mới và bằng chứng đánh giá năng lực được thay thế khi xử lý lại bài, không tính thành một lần làm thêm. Đề đã xóa giữ kết quả chấm gần nhất; câu đã bị xóa khỏi đề giữ đáp án của câu lúc nộp.

Bản nộp gốc ở `profiles/{uid}/attempts` được giữ nguyên để đối chiếu. Kết quả hiện hành ở `quizzes/{quizId}/grading-submissions/{attemptId}`, dùng chung cho lịch sử, xem lại, gia sư và điểm công khai. Tác giả chỉ truy cập bản chấm không chứa tên hay mã tài khoản; liên kết chủ bài được bảo vệ trong tài liệu con `private/owner`. Chấm lại dùng mã câu ổn định và phiên bản `answer_revision`, không gọi AI. Nếu mất kết nối khi đang chấm lại, `regrade_pending` cho phép tiếp tục khi tác giả mở lại tài khoản hoặc bấm **Chấm lại bài đã nộp** trong màn hình soạn đề.

Gia sư nhận biết số câu gõ trong lời hỏi: ví dụ **“tôi chưa hiểu câu 21b”** tự chọn đúng câu 21 trong bài đang xem. Nếu các phần trùng số câu, học sinh cần chọn đúng câu trong ô **Câu muốn hỏi**. Với một ý Đúng/Sai cụ thể, hệ thống chỉ so sánh và kiểm chứng ý đó; khác biệt ở ba ý còn lại không chặn lời giải. Vẫn giữ dữ kiện chung, trích dẫn nguồn và kiểm tra độc lập; không mặc định đáp án đúng theo cách đặt câu hỏi của học sinh. Gợi ý đáp án cả đề vẫn yêu cầu đủ bốn ý như trước.

Các lượt hỏi tiếp hoặc đính chính thuật ngữ giữ phạm vi ý do học sinh xác định gần nhất. Lịch sử rút gọn giữ thêm lượt đặt phạm vi đó để cuộc trò chuyện dài không mất ngữ cảnh. Hỏi sang ý khác hoặc yêu cầu giải toàn bộ câu sẽ đổi/xóa phạm vi; lời gợi ý của AI về các ý khác không tự chuyển câu đang trao đổi.

Ở chế độ giải thích, gia sư trả **Kết quả → Giải thích → Điểm bạn đang thắc mắc** (phần cuối dành cho phản biện hoặc khái niệm cần phân biệt). Kết quả hiển thị được lấy từ đáp án AI đã đối chiếu; phần giải thích nêu kiến thức/cơ chế/phép tính thay vì dùng nhận định trong đề làm bằng chứng cho chính nó. Chế độ gợi ý giữ lời gợi mở và không hiển thị kết quả cuối.

Khi cần kiểm tra lại câu có ảnh, lượt kiểm chứng chép lại dữ kiện từ ảnh gốc vào `checked_data` và có thể trích nguồn `V{id}` từ bản đọc lại đó. Nếu lượt kiểm chứng vẫn bất đồng với hai lượt đầu nhưng có lời giải và nguồn hợp lệ, gia sư giải thêm tối đa một lượt độc lập từ dữ kiện đã đối chiếu, không xem đáp án đã lưu hay lời giải dự thảo. Chỉ trả kết quả khi lượt bổ sung và kiểm chứng đồng ý; nếu còn mâu thuẫn hoặc hết hạn mức thì nêu rõ chưa thể xác nhận. Cơ chế này chỉ chạy thêm cho gia sư khi có bất đồng, không tăng số lượt gọi cho các câu đã đạt kiểm tra và không thay quy trình gợi ý đáp án.

Những yêu cầu giải thích trực tiếp như **“giải thích câu 22d”** có thể dùng lại lời giải đã kiểm chứng trong 30 phút. Bộ nhớ tạm được tách theo tài khoản, nội dung/ảnh câu hỏi, bảng đáp án, câu trả lời đã nộp và ngữ cảnh năng lực. Đổi dữ kiện hoặc đáp án sẽ không dùng kết quả cũ. Không lưu kết quả chưa xác nhận hoặc câu hỏi phản biện phụ thuộc hội thoại; tính năng không cần thêm dịch vụ trả phí.

Bấm **Lưu đề** để mở lại trong **Đề của tôi → Đề đã lưu**. Bấm **Làm bài** rồi chọn **Tự luyện** hoặc **Thi thử**. Trong chế độ thi thử, bấm **Bắt đầu thi** để chạy đồng hồ. Người tạo có thể đặt thời lượng thi trong màn hình soạn đề, mặc định 45 phút. Đồng hồ tiếp tục khi tải lại trang. Hết giờ, Ôn Đề chấm các đáp án đã lưu.

Gia sư có bộ kiểm tra số học cho bài độ tan–kết tinh khi xác định đủ số liệu và điều kiện: dung dịch bão hòa, chỉ nước bay hơi theo phần trăm lượng nước ban đầu, chất tan không bay hơi/phân hủy, tinh thể khan và không hao hụt. Phép tính dùng phân số chính xác và chỉ làm tròn kết quả cuối; nhãn hiển thị là **Đã kiểm tra bằng phép tính**. Bộ kiểm tra xét dữ kiện thực tế và nhận định trong đề, không lấy sự đồng thuận của AI làm kết quả số học. Khi phép tính và đáp án tác giả khớp, hệ thống có thể trả lời trực tiếp sau bước đọc ảnh; nếu bảng đáp án khác, vẫn đối chiếu thêm và nêu rõ khác biệt. Dữ kiện đọc lại mâu thuẫn sẽ được giữ lại để kiểm tra.

Nếu các dịch vụ kiểm tra ảnh tạm hết hạn mức, gia sư có thể kiểm chứng từ văn bản đã được đọc rõ từ ảnh bằng chuỗi dự phòng đã cấu hình, gồm DeepSeek khi được phép. Ảnh chỉ đọc được một phần không dùng cách dự phòng này. Lời giải AI khác bảng đáp án sẽ không được lưu tạm để dùng lại khi chưa có kiểm tra số học phù hợp.

## Luyện nhanh và báo thức trên điện thoại

Vào **Đề của tôi → Đề đã lưu → Luyện nhanh 5–10 câu**. Chọn một đề đã lưu có ít nhất 5 câu A/B/C/D có đáp án, rồi chọn số câu. Ôn Đề lấy ngẫu nhiên các câu khác nhau, chấm bài trên thang 10 và lưu kết quả trong **Kết quả luyện tập**.

Ứng dụng Android và iPhone nằm trong thư mục `mobile`. Mặc định ứng dụng mở `https://mindclock-study.web.app` và dùng cùng tài khoản, đề đã lưu và kết quả với website. Nếu cần kết nối một máy chủ khác, đặt biến `EXPO_PUBLIC_ONDE_URL` thành địa chỉ HTTPS truy cập được từ điện thoại.

Trong ứng dụng, chọn đề, số câu và giờ rồi bấm **Đặt báo thức**. Điện thoại lưu lịch nhắc hằng ngày theo giờ của thiết bị. Bấm thông báo để mở màn hình luyện nhanh với đề và số câu đã chọn, sau đó bấm **Làm ngay** để rút câu. Báo thức cần quyền thông báo. Âm thanh và thời điểm thông báo phụ thuộc cài đặt của hệ điều hành.

Để chạy bản phát triển, cài thư viện trong `mobile` bằng `npm ci` và chạy `npm start`. Tạo bản Android bằng `npm run android` khi đã có Android SDK. Tạo bản iOS bằng `npm run ios` trên macOS có Xcode. Có thể dùng EAS với hồ sơ `preview` cho cả hai nền tảng. Bản iOS cài trên thiết bị thật cần ký bằng tài khoản Apple của dự án.

## Tài khoản và trang cá nhân

Trên bản Firebase, biểu tượng chuông trên thanh đầu trang mở **Thông báo** riêng của tác giả. Khi người khác nộp bài (kể cả luyện nhanh), lưu đề, bình luận/trả lời hoặc thả cảm xúc cho đề, tác giả nhận thông báo trực tiếp. Áp dụng cho đề đăng ở Cộng đồng hoặc trang cá nhân; bình luận và cảm xúc vẫn theo phạm vi Cộng đồng hiện có. Chỉ ghi nhận tương tác mới sau khi cập nhật, không gửi thông báo cho thao tác của chính tác giả. Mỗi người chỉ tạo một thông báo lưu và một thông báo cảm xúc trên mỗi đề để tránh làm phiền khi bỏ lưu hoặc đổi cảm xúc nhiều lần.

Chuông hiển thị số chưa đọc, danh sách hiển thị 80 thông báo gần nhất. Bấm một thông báo để đánh dấu đã đọc và mở đề (hoặc phần bình luận); có nút đánh dấu tất cả đã đọc. Thông báo nộp bài luôn ẩn danh tính và điểm để giữ lựa chọn riêng tư của học sinh. Dữ liệu nằm ở `profiles/{authorUid}/notifications`, chỉ tác giả được đọc. Các thao tác và thông báo được ghi cùng giao dịch; `profiles/{actorUid}/notification-events` ngăn gửi trùng và các quy tắc Firestore kiểm tra tương tác nguồn. Tính năng không gọi AI hay yêu cầu Cloud Functions.

Đăng ký bằng tên tài khoản và mật khẩu. Đăng ký trên trình duyệt đang có đề và lịch sử để giữ chúng trong tài khoản mới. Sau này, đăng nhập cùng tên tài khoản ở trình duyệt khác để mở lại dữ liệu.

Mở đề trong **Đề của tôi**, hoàn tất đáp án rồi chọn **Đăng lên trang cá nhân**. Người khác tìm bạn trong **Tìm hồ sơ** bằng tên hiển thị hoặc `@tên_tài_khoản`, rồi có thể làm các đề đã đăng. Việc hiện đề trên trang cá nhân và đăng lên Cộng đồng là hai lựa chọn riêng. Chi tiết bài làm và các lần nộp sau chỉ hiện với người đã làm.

Bạn cần đăng nhập để đăng đề lên **Cộng đồng**. Ảnh đại diện và tên tác giả trên thẻ đề dẫn đến trang cá nhân của người đăng. Nếu chưa có ảnh, thẻ hiện chữ cái đầu tên hiển thị.

Nút **điểm** trên thẻ đề Cộng đồng mở danh sách điểm lần nộp đầy đủ đầu tiên của mỗi tài khoản. Sau khi nộp lần đầu, người làm chọn **Ẩn danh** hoặc **Hiện tên hiển thị** rồi lưu lựa chọn để công khai điểm. Trong **Xem lại bài làm → Hiển thị điểm lần đầu**, người làm có thể đổi lựa chọn hoặc chia sẻ điểm lần đầu đã lưu trước đây. Khách chưa đăng nhập cũng xem được danh sách.

Khi soạn đề, dùng **Phân loại đề** để chọn **Môn học**, chọn **Lớp** từ 9 đến 12 hoặc tự nhập **Chủ đề**. Các mục đã lưu hiện cùng tên đề trong danh sách và màn hình làm bài.

Trong **Cộng đồng**, bạn có thể chọn môn học, lớp và gõ một phần tên chủ đề. Ô chủ đề hỗ trợ từ khóa có dấu hoặc không dấu.

Đăng nhập và chọn **Theo dõi** trên trang cá nhân của một người. Khi họ theo dõi lại, hai người thành bạn bè. Trong **Trang cá nhân** của mình, bạn có thể xem **Đề đã đăng**, **Bạn bè**, **Đang theo dõi** và **Người theo dõi**. Các cặp bạn bè đã có được chuyển thành theo dõi hai chiều. Lời mời đang chờ được giữ dưới dạng theo dõi một chiều từ người gửi.

Trong **Chia sẻ đề → Gửi liên kết đề**, bấm **Sao chép link** để gửi qua Facebook, Zalo hoặc ứng dụng khác. Link mở trực tiếp đề đã đăng để người nhận làm bài. Khi chạy web tại máy cá nhân, đặt `--public-url https://dia-chi-cong-khai` hoặc biến môi trường `ONDE_PUBLIC_URL` để nút chia sẻ dùng tên miền công khai của Mindclock.

## Chạy trên máy

Cài Python 3.10 trở lên, mở thư mục dự án rồi chạy:

```powershell
python -m pip install -r requirements.txt
python server.py
```

Mở [Ôn Đề](http://127.0.0.1:8765). Để thêm nút dùng PDF mẫu, khởi động bằng `python server.py --sample "E:\de-thi-thu-tot-nghiep-thpt-2027-mon-toan-truong-le-thanh-tong-tp-hcm.pdf"`.

Tài khoản, đề và điểm được lưu trong SQLite ở `.data/onde.sqlite3`. Nếu dùng ở chế độ khách, đề và điểm gắn với trình duyệt. Mở một cửa sổ riêng tư để thử từ phía người khác trên cùng máy chủ.

## Chạy trên alwaysdata Free

Tạo tài khoản hosting Free để lấy địa chỉ `https://tên-tài-khoản.alwaysdata.net`. Chuẩn bị mã nguồn và bản sao SQLite của demo từ thư mục dự án:

```powershell
python deploy/alwaysdata/prepare.py --database .data/public-demo/demo.sqlite3
```

Tải `.data/alwaysdata/onde-app.tar.gz` và `.data/alwaysdata/onde-import.sqlite3` vào thư mục chính của tài khoản bằng SSH hoặc SFTP. Tệp SQLite chứa dữ liệu người dùng và phải nằm trong thư mục riêng, bên ngoài mọi site phục vụ tệp tĩnh.

```sh
mkdir -p "$HOME/onde/app" "$HOME/onde/data"
chmod 700 "$HOME/onde/data"
chmod 600 "$HOME/onde-import.sqlite3"
tar -xzf "$HOME/onde-app.tar.gz" -C "$HOME/onde/app"
cd "$HOME/onde/app"
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
if [ ! -e "$HOME/onde/data/onde.sqlite3" ]; then
    install -m 600 "$HOME/onde-import.sqlite3" "$HOME/onde/data/onde.sqlite3"
fi
```

Trong **Web → Sites**, chọn địa chỉ mặc định và đặt kiểu **User program**. Dùng IP và cổng được ghi trong phần hướng dẫn của site. Chọn đúng địa chỉ HTTPS để liên kết chia sẻ đề trỏ về bản hosting.

```sh
/bin/sh /home/TEN_TAI_KHOAN/onde/app/start.sh IP_CONSOLE CONG_CONSOLE https://TEN_TAI_KHOAN.alwaysdata.net
```

Bản cập nhật sau chạy `python deploy/alwaysdata/prepare.py` để lấy riêng gói mã nguồn, rồi giải nén và khởi động lại site. Dữ liệu mới phát sinh trên hosting nằm ở `~/onde/data/onde.sqlite3`. Người dùng đăng nhập lại ở địa chỉ mới. Đề khách gắn với cookie của địa chỉ cũ.

Máy chủ Linux trên alwaysdata hỗ trợ tải PDF đáp án và nhập tay. Đọc ảnh đáp án hiện dùng OCR của Windows.

## Bản demo Firebase Spark

Website Mindclock chạy tại [mindclock-study.web.app](https://mindclock-study.web.app/) trên dự án Firebase `onde-hoc-tap`.

Bản demo dùng Firebase Auth để đăng nhập và Firestore để lưu đề, bảng đáp án và lịch sử làm bài. Trong **Tạo đề**, người dùng có thể nhập tay, trích câu từ PDF có chữ chọn được hoặc dùng Gemini để tạo câu từ ảnh. Đề từ ảnh lưu dưới dạng nháp để tác giả xác nhận đáp án. PDF được xử lý trong trình duyệt và hỗ trợ tối đa 15 MB, 60 trang và 60 câu mỗi lần nhập. Điểm tự luyện được tính trong trình duyệt.

Mở hồ sơ của người khác và chọn **Theo dõi**. Khi cả hai theo dõi nhau, mỗi người xuất hiện trong mục **Bạn bè** của người kia. Ba danh sách **Bạn bè**, **Đang theo dõi** và **Người theo dõi** nằm trong **Trang cá nhân**.

Từ thư mục dự án, lấy cấu hình SDK của ứng dụng web **On De Web** dưới dạng JSON vào `.data/firebase-setup/web-app.json`, rồi chạy:

```powershell
python deploy/firebase/build.py
cd deploy/firebase
firebase deploy --only "firestore:rules,hosting" --project onde-hoc-tap
```

Trình tạo bản triển khai dùng PDF.js 5.6.205. Có thể truyền `--pdfjs` trỏ tới thư mục của gói `pdfjs-dist` nếu máy thiếu thư viện có sẵn. Các thao tác AI của bản Firebase đi qua Cloudflare Worker, nơi giữ khóa và gọi trực tiếp từng API. Nếu website chưa kết nối Worker, trình duyệt có thể dùng Tesseract để nhận dạng chữ, còn gợi ý đáp án và Hỏi AI chờ cấu hình.

### Bật AI cho bản Firebase

Tạo khóa trên Google AI Studio, Groq và DeepSeek Platform. Worker dùng Workers AI qua binding `AI` trong `wrangler.toml`. Từ thư mục `deploy/ai-worker`, đăng nhập Cloudflare nếu cần, triển khai Worker rồi lưu khóa dưới dạng Secret:

```powershell
npx wrangler login
npx wrangler deploy
npx wrangler secret put GEMINI_API_KEY
npx wrangler secret put DEEPSEEK_API_KEY
npx wrangler secret put GROQ_API_KEY
```

Worker cũng nhận Secret Gemini tên `GEMINI_API` và Groq tên `GROQ_API_key` để tương thích cấu hình hiện có. Workers AI dùng quyền nội bộ của binding. `DEEPSEEK_FALLBACK=true` cho phép dùng số dư DeepSeek khi các dịch vụ miễn phí lỗi, hết hạn mức hoặc trả JSON không hợp lệ.

Trong `.data/firebase-setup/image-ai.json`, thêm thuộc tính `gateway` chứa URL HTTPS của Worker (ví dụ `https://mindclock-ai.<tài-khoản>.workers.dev/api/ai`). Firebase Hosting cần cấu hình tạo từ URL này để trình duyệt được phép kết nối đúng Worker. Chạy từ thư mục dự án.

```powershell
python deploy/firebase/build.py
cd deploy/firebase
firebase deploy --config firebase.ai.generated.json --only hosting --project onde-hoc-tap
```

Worker kiểm tra phiên Firebase trước khi gọi AI. Gemini đọc ảnh, tạo câu từ ảnh, chép bảng đáp án và kiểm tra câu cần đối chiếu. Gợi ý đáp án và gia sư ưu tiên Groq GPT-OSS 120B → Workers AI GPT-OSS 120B → DeepSeek. Phân loại chương/kỹ năng/độ khó ưu tiên Workers AI GPT-OSS 20B, lượt độc lập thứ hai ưu tiên Groq GPT-OSS 20B; khi lỗi mới chuyển dịch vụ. Ảnh được đọc thành nguồn văn bản trước khi gửi sang mô hình văn bản. Các tên mô hình có thể thay qua biến `GROQ_SOLVER_MODEL`, `GROQ_CLASSIFIER_MODEL`, `WORKERS_AI_SOLVER_MODEL`, `WORKERS_AI_CLASSIFIER_MODEL`.

Mọi luồng dùng prompt riêng theo nhiệm vụ, truy xuất đoạn nguồn liên quan bằng từ khóa (RAG), ràng buộc kết quả với nguồn/trích dẫn (Grounding) và so sánh hai kết quả xử lý độc lập (Self-Consistency). Gia sư còn nhận lời giải tác giả và câu liên quan; khi cần kiểm tra có thể truy xuất Wikipedia tiếng Việt theo danh mục chủ đề cố định. Câu khó, thiếu dữ kiện, hai kết quả khác nhau hoặc khác đáp án đã lưu được Gemini đối chiếu thêm. Kết quả không có trích dẫn khớp nguồn hoặc chưa đủ đồng thuận được giữ lại. Tạo câu từ ảnh có một lượt soạn kèm đáp án nội bộ và một lượt tự giải độc lập; đáp án nội bộ được loại khỏi bản nháp trả về. Đọc bảng đáp án từ ảnh dùng hai lượt chép độc lập và đối chiếu mã đề/số câu. Tác giả vẫn xác nhận bảng đáp án trước khi đăng đề.

Self-Consistency làm tăng lượt gọi API; phần đọc ảnh và phân loại được lưu đệm, gồm cả nhóm ảnh đã đọc xong nếu yêu cầu lớn bị ngắt. Hai kết quả đồng ý có thể cùng sai. Hết hạn mức Groq/Workers AI có thể phát sinh phí DeepSeek theo lựa chọn dự phòng đã bật.

Firestore của bản demo tách khỏi SQLite của bản Python. Chế độ thi thử nằm ở bản Python. Dùng `python deploy/firebase/build.py --emulator` với Firebase Emulator Suite và project `demo-onde` để kiểm tra bằng dữ liệu thử.

### Gia sư theo năng lực

Hồ sơ năng lực được xử lý nền theo môn → lớp 9–12 → chương → kỹ năng. Các bộ sưu tập riêng dưới `profiles/{uid}` gồm `learning`, `learning-evidence`, `question-analyses`, `learning-processing`, `learning-questions` và `learning-meta`, chỉ chủ tài khoản đọc được. AI phân loại kỹ năng chính, độ khó cơ bản/trung bình/nâng cao và căn cứ phân loại trong cùng lượt xác định chương. Workers AI và Groq phân loại độc lập từ đoạn nguồn truy xuất; khác chương, kỹ năng hoặc độ khó thì giữ ở mức chưa đủ căn cứ. Nguồn ảnh ưu tiên Gemini; khi Gemini từ chối vị trí máy chủ, dùng Workers AI Qwen 3.8 27B và Groq Qwen 3.8 27B dự phòng. Kết quả được lưu và dùng bộ nhớ đệm để giảm lượt AI trùng nhau.

`learning-model.js` ước lượng năng lực bằng phân bố Bayes, xét độ khó câu và khả năng đoán theo dạng câu. Độ khó (-1, 0.5, 2), sai sót (0.04), prior và các ngưỡng là tham số khởi đầu, chưa hiệu chuẩn thực nghiệm. Không dùng ngưỡng phần trăm đúng để xếp mức. Hồ sơ giữ tối đa 120 quan sát gần nhất cho mỗi phạm vi. Câu bỏ trống, phân loại không rõ và câu đã thấy đáp án không tăng bằng chứng; bốn ý Đúng/Sai liên quan đóng góp tối đa một quan sát. Dấu đã xử lý và kết quả đầu từng câu được ghi nguyên tử. Câu mới của cùng đề được bổ sung, gửi lại hoặc đồng thời không tính trùng. Hồ sơ cũ theo tỷ lệ đúng được giữ riêng; hệ thống xử lý lại từ bài làm gốc, bắt đầu bằng lượt đầu của đề.

Danh mục chuẩn hóa các nhóm nội dung của chương trình GDPT 2018, tên chương có thể khác giữa các bộ sách. Tiếng Anh dùng nhóm kỹ năng; Vật lý và Hóa học lớp 9 thuộc Khoa học tự nhiên, nội dung kinh tế và pháp luật lớp 9 thuộc Giáo dục công dân. Trạng thái nội bộ gồm chưa đủ dữ liệu, đang tìm hiểu, kết quả mâu thuẫn và ổn định. Ít hơn 8 câu khác nhau hoặc 2 đề thì chưa kết luận; đủ số mẫu nhưng khoảng ước lượng còn vượt ranh giới mức vẫn tiếp tục tìm hiểu. Đúng nhiều câu nâng cao nhưng sai nhiều câu cơ bản cùng kỹ năng được đánh dấu mâu thuẫn để kiểm tra kiến thức nền. Các ngưỡng là mặc định ban đầu, không phải kết quả kiểm định tâm trắc. Nếu dịch vụ tạm lỗi, bài làm vẫn lưu, lần tải lại sau sẽ thử bổ sung hồ sơ từ 20 bài gần nhất và lượt đầu tương ứng.

Trong bong bóng **Gia sư AI**, chọn **Gợi ý để tự giải** hoặc **Giải thích lời giải**. Mô hình xử lý và bước kiểm tra Gemini nhận năng lực và độ chắc chắn của đúng kỹ năng đang học. Gia sư hỏi một bước trung gian khi chưa đủ căn cứ, hướng dẫn chi tiết khi cần củng cố và gợi mở ngắn khi bằng chứng vững. Mức năng lực được dùng nội bộ. Nút **Luyện tiếp cùng kỹ năng** chọn một câu chưa làm từ đề đã lưu và Cộng đồng, cùng môn/lớp/chương/kỹ năng và độ khó gần mức đang ước lượng. Kết quả mâu thuẫn ưu tiên kiểm tra cơ bản. Sau khi nộp, lượt tiếp dùng bằng chứng vừa cập nhật. Hỗ trợ trắc nghiệm, Đúng/Sai, trả lời ngắn; thiếu câu phù hợp thì thông báo để học sinh lưu thêm đề. Các lượt này dùng `quick-runs` có ngữ cảnh `adaptive`; luyện nhanh thông thường vẫn giữ 5–10 câu.

## Nhập đáp án

### Luyện từ câu sai và điểm cần ôn

Bản Firebase có **Đề của tôi → Kết quả luyện tập → Luyện điểm yếu** và nút **Luyện câu tương tự** trong phần xem lại câu sai. Ưu tiên câu đã kiểm tra trong kho, tạo biến thể bằng AI khi thiếu câu mới phù hợp. Chỉ đưa câu AI tạo vào lượt luyện sau khi đáp án qua kiểm chứng. Đã chuẩn bị nguồn VNHSGE cho bảy môn, gồm Sinh học; câu phải qua phân loại mã dạng cụ thể và kiểm chứng trước khi mở kho. Lấy câu theo đúng chương/mã dạng/kỹ năng, không chỉ dựa vào từ khóa. Phần chuẩn bị tách phân loại, kiểm tra đáp án và hiển thị; máy gom câu bằng quy tắc đã đối chiếu mẫu và tìm kiếm TF-IDF. AI miễn phí xử lý theo nhóm cho phần chưa rõ, lưu tiến độ từng bước và không dùng DeepSeek trả phí cho việc này. Chưa nhập toàn bộ dữ liệu nguồn lên website. Định dạng nhập, quyền dữ liệu và cách mở kho được ghi trong [PRACTICE-BANK.md](deploy/firebase/PRACTICE-BANK.md).

Trong màn hình **Soạn đề**, mở **Nhập bảng đáp án** hoặc **Sửa bảng đáp án**. Điền đáp án theo từng phần rồi bấm **Lưu bảng đáp án** một lần. Bạn có thể lưu phần đã điền và bổ sung các câu còn thiếu sau. Tác giả có thể sửa đáp án cả khi đã đăng đề. Bài đã nộp giữ điểm và đáp án lúc chấm. Bài thi thử và lượt luyện nhanh đang làm dùng bảng đáp án lúc bắt đầu.

Khi đề nháp còn thiếu đáp án, chọn **Tải PDF đáp án** hoặc **Tải ảnh đáp án**. Bạn có thể dán một ảnh chụp màn hình vào ô dán rồi bấm **Đọc bảng đáp án**. Đối chiếu các dòng ghép được, bấm **Chọn tất cả** hoặc chọn từng dòng, rồi bấm **Lưu bảng đáp án**. Nhập từ ảnh cần máy chủ Windows có OCR và hỗ trợ ảnh JPG, PNG hoặc WebP tối đa 8 MB. Ảnh nên chụp thẳng, thấy rõ số câu, đáp án và mã đề nếu có. Với đề có nhiều dạng câu, giữ tiêu đề từng phần trong ảnh để Ôn Đề ghép đúng.

Trên bản Firebase, bấm **AI gợi ý đáp án** trong đề nháp để Groq đề xuất đáp án theo thứ tự dự phòng đã cấu hình, gồm câu có nội dung chữ và câu được trích dưới dạng ảnh từ PDF. Gemini kiểm tra thêm các câu cần đối chiếu. Mở bảng đáp án, chọn **Dùng gợi ý** ở câu đã tự kiểm tra, sửa nếu cần rồi bấm **Lưu bảng đáp án**. Chỉ đáp án đã lưu mới được dùng khi đăng đề và chấm bài.

## PDF được hỗ trợ

Sau khi trích câu hỏi, **Kết quả nhập PDF** hiển thị số câu đọc được theo từng dạng, cùng câu hoặc trang bị bỏ qua để bạn đối chiếu với tệp gốc trước khi kiểm tra đáp án.

- Tối đa 15 MB và 60 trang. Câu hỏi cần có văn bản chọn được và số câu. Ứng dụng nhận dạng các mục `PHẦN I.`, `PHẦN II.`, `PHẦN III.` và các tiêu đề đánh số như `1. Trắc nghiệm`, `2. Trắc nghiệm Đúng/Sai`, `3. Trả lời ngắn`. Các dạng được hỗ trợ là A/B/C/D, bốn ý a) đến d), và câu trả lời dạng số. Bản có đáp án tô vàng được bỏ qua để đáp án không hiện trong ảnh câu hỏi.
- Bảng đáp án dạng văn bản có thể dùng hàng `Câu 1 2 ...` và hàng `Đáp án ...` bên dưới, hoặc các hàng `a)` đến `d)` cho Phần II. Phần I cũng hỗ trợ một hàng `Đáp án: 1A 2B ...`. Với PDF đáp án riêng, có thể dùng mỗi đáp án một dòng như `1 | A` dưới tiêu đề phần tương ứng. Bảng đáp án ở trang 13 của PDF mẫu là ảnh riêng và được nhận diện theo chính ảnh đó. Với các bảng chỉ có ảnh khác, có thể nhập đáp án bằng tay.
