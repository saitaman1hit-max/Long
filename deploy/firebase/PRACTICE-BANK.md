# Kho câu hỏi luyện điểm yếu

Trạng thái: đã nhận VNHSGE, chuẩn bị 15.027 câu thuộc Toán, Vật lý, Hóa học, Sinh học, Tiếng Anh, Lịch sử, Địa lí. Dữ liệu chuẩn bị và dữ liệu đã kiểm chứng là hai giai đoạn riêng; chưa nhập toàn bộ lên production.


## Đáp án nguồn chưa kiểm chứng

Người dùng đã xác nhận có quyền chia sẻ nguồn VNHSGE. Ngày 17/12/2026 người dùng chọn chờ khoảng 3.000 câu phù hợp trước khi bật kho; chưa tự nhập trước mốc đó.

Có hai trạng thái đáp án: `verified` và `source_unverified`. Cả hai vẫn cần phân loại đầy đủ và hiển thị được; câu thiếu đáp án hoặc có mâu thuẫn không được nhập. Câu `source_unverified` giữ đáp án nguồn, không giả mạo `verified`, không dùng làm nguồn tạo câu bằng AI, không dùng làm bằng chứng đánh giá năng lực; giao diện ghi rõ kết quả chỉ tham khảo. Ưu tiên câu `verified` khi lựa chọn.

Chạy `node deploy/firebase/prepare-mixed-answer-bank.mjs` để tạo bản chụp `xuat-tam-dap-an-nguon.json`, không tự nhập lên website. Sau khi kiểm tra cùng đáp án gốc, trình nhập hỗ trợ nâng trạng thái `source_unverified` thành `verified` nếu nội dung và đáp án không thay đổi. Nếu đáp án thay đổi, trình nhập dừng để xử lý chấm lại riêng. Các bài làm cũ có thể tiếp tục mang nhãn chưa kiểm chứng như tại thời điểm làm bài.

## Luồng sử dụng

Vào **Đề của tôi → Kết quả luyện tập → Vườn ôn tập**, hoặc bấm **Luyện câu tương tự** ở câu sai trong phần xem lại. Hệ thống lấy phạm vi môn → lớp → chương → dạng bài → kỹ năng từ phân loại đã kiểm tra và hồ sơ có xét độ khó. Không dùng tỷ lệ sai đơn thuần để kết luận học sinh yếu. Câu bỏ trống và phân loại chưa xác nhận không dùng để chọn mục tiêu.

Ưu tiên câu chưa được cấp cho người học, cùng chương/mã dạng bài/kỹ năng/dạng trả lời và gần độ khó mục tiêu. Khi thiếu câu mới, AI tạo một biến thể từ câu thật có đáp án và lời giải đang khớp nhau. Câu mới được giải độc lập qua quy trình kiểm chứng hiện có; chỉ lưu khi có đồng thuận và trích dẫn khớp nguồn. Hai mô hình đồng ý vẫn có thể cùng sai; đây không phải đảm bảo toán học. Không có Confidence Scoring.

Câu AI tạo là đề riêng, không hiện trong danh sách Đề đã tạo/Cộng đồng/trang cá nhân. Lượt luyện, đáp án, lời giải và kết quả dùng chung giao diện làm bài và xem lại hiện có. Lựa chọn câu trong kho được giữ chỗ bằng giao dịch để tránh hai lần bấm đồng thời nhận cùng câu. Câu chưa làm nhưng đã cấp vẫn được tính là đã thấy. Chỉ sinh một câu mỗi yêu cầu để hạn chế chi phí.

## Kết nối dữ liệu sau này

Chủ website có thể cung cấp PDF, Excel hoặc JSON. Cần xem dữ liệu thực trước khi viết bước chuyển đổi; không yêu cầu người dùng tự đặt các mã chương/kỹ năng. Bản nhập chuẩn nội bộ là JSON `version: "mindclock-bank-v1"`, `items` gồm 1–10.000 câu. Mỗi câu có:

| Trường | Ý nghĩa |
|---|---|
| `id` | Mã duy nhất toàn kho, 1–40 chữ không dấu/số/`_`/`-`; không tái sử dụng cho nội dung mới |
| `chapter_id` | Mã có trong `curriculum.js`, bao gồm môn/lớp/chương |
| `exercise_type`, `exercise_status`, `taxonomy_version` | Mã từ `exercise-types.js`, trạng thái `verified`, phiên bản `exercise-types-v1` |
| `skill`, `skill_label` | Nhóm kỹ năng từ `learning-model.js` và tên dạng cụ thể |
| `difficulty` | `basic`, `intermediate`, `advanced`; cần được kiểm tra khi chuẩn hóa |
| `kind` | `mcq`, `true_false`, `short` |
| `prompt`, `items` | Đề và bốn lựa chọn/mệnh đề; trả lời ngắn có `items: []` |
| `answer` | A–D, bốn ký tự D/S, hoặc số cho trả lời ngắn |
| `explanation`, `verified` | Lời giải khớp đáp án, `verified: true` sau khi kiểm tra |
| `family`, `topic` | Tên nhóm dạng/chủ đề giúp xếp câu gần nội dung nguồn hơn |
| `source_title`, `reference` | Tên và ghi chú nguồn; chỉ dùng tài liệu được phép sử dụng |

Mã dạng bài là điều kiện bắt buộc; từ khóa chỉ đề xuất ứng viên, không được tự đánh dấu đã kiểm chứng. Hai lượt phân loại độc lập phải thống nhất chương/kỹ năng/độ khó và mã dạng bài hợp lệ. Khi khác mã dạng, vẫn có thể giữ phân loại chương nhưng chưa dùng câu để lấy bài tương tự. Câu AI tạo được phân loại lại độc lập, không thấy mã dạng yêu cầu hay đáp án dự thảo. Truy vấn hiện đọc tối đa 120 câu/mã dạng trong một chương; kho lớn cần phân trang hoặc chỉ mục riêng.

## Công cụ nhập dành cho quản trị

Kiểm tra tệp không ghi dữ liệu, không cần đăng nhập:

```powershell
node deploy/firebase/import-practice-bank.mjs --file E:/kho-da-chuan-hoa.json
```

Chỉ nhập sau khi đã kiểm tra nguồn, đáp án và phân loại. Dùng UID tài khoản quản lý kho có sẵn. Các câu thư viện được lưu dưới dạng đề một câu chỉ dùng trong kho, không hiện trên trang cá nhân hoặc Cộng đồng; học sinh đăng nhập mới có thể truy cập.

```powershell
node deploy/firebase/import-practice-bank.mjs --file E:/kho-da-chuan-hoa.json --apply --project onde-hoc-tap --owner <UID> --firebase-tools D:/npm-global/node_modules/firebase-tools/lib
```

Công cụ dùng phiên Firebase CLI của quản trị, không đưa khóa vào giao diện. Nhập bổ sung, không xóa câu vắng mặt. Mã đã tồn tại mà nội dung thay đổi sẽ bị từ chối; muốn sửa phải dùng mã mới. Không dùng công cụ này để thay đáp án câu cũ; việc đó cần luồng sửa/chấm lại riêng. Nếu nhập bị ngắt, chạy lại cùng tệp để tiếp tục. Mỗi câu, đáp án, lời giải và chỉ mục được tạo nguyên tử; kho chỉ bật sau khi lượt nhập hoàn tất.

## Dữ liệu và quyền

- `question-bank-config/current`: bật/tắt kho, số câu, bật/tắt tạo mới; chỉ quản trị ghi.
- `question-banks/{chapter}/items/{id}`: chỉ mục câu đã kiểm tra, tham chiếu đề; không chứa bảng đáp án/lời giải.
- `profiles/{uid}/practice-items/{id}`: dấu đã cấp câu, riêng từng người.
- `profiles/{uid}/quick-runs/{id}`: lượt luyện thông thường có `adaptive.catalog = true` và nguồn `bank` hoặc `generated`.
- Đề AI tạo có `practice_only = true`, quy tắc cấm đăng công khai.

Đáp án/chấm điểm kế thừa kiến trúc Firebase hiện có ở phía trình duyệt; không phải giải pháp chống gian lận hoặc máy chủ xác nhận nguồn kho. AI Worker xác thực tài khoản, giới hạn yêu cầu và kiểm tra cấu trúc/nguồn/đồng thuận, chưa truy vấn kho Firestore từ máy chủ.

## Chuẩn bị VNHSGE theo quy trình kết hợp

Nguồn: https://github.com/Xdao85/VNHSGE, commit `04c845dccd5bf7b619e1e6b3ddae4d53c1264620`. Giữ JSON, khóa nguồn, lời giải, hình và train/test/eval. README mời nghiên cứu kèm trích dẫn; snapshot không có LICENSE riêng. Chưa nhập câu nguồn chỉ từ gợi ý phân loại lên production.

### Các tiến độ độc lập

- `form_identified`: đã biết mã dạng bài từ quy tắc có câu mẫu đối chiếu, duyệt tay hoặc AI đồng thuận.
- `classification_complete`: đủ cả dạng, lớp/chương, kỹ năng và độ khó đã kiểm tra. Một nhãn dạng không tự suy ra lớp hoặc độ khó.
- `answer_verified`: đáp án và lời giải đã được kiểm tra; không kế thừa chỉ vì câu cùng dạng.
- `display_ready`: đủ nội dung và hiển thị hiện tại; hình, Atlat bên ngoài, LaTeX/gạch chân và đoạn đọc dài được theo dõi riêng.
- `ready`: đồng thời đủ phân loại, đáp án và hiển thị; chỉ những câu này đi vào tệp nhập kho.

Lỗi hiển thị không xóa phân loại hoặc đáp án đã kiểm tra. Sửa khóa nguồn chỉ làm hết hiệu lực kiểm tra đáp án; sửa nội dung câu làm hết hiệu lực cả nhãn và đáp án. Thay đổi phiên bản phân loại không tự biến đáp án thành sai. Dữ liệu cũ trong `reviews/` được giữ nguyên và di chuyển kết quả hợp lệ sang `states/` lần đầu.

### Phân loại trên máy

```powershell
python deploy/firebase/prepare-vnhsge.py --download
node deploy/firebase/prepare-vnhsge-bank.mjs
node deploy/firebase/prepare-vnhsge-local.mjs
```

Không gọi API ở ba lệnh này. Máy xử lý toàn kho bằng:

1. Quy tắc theo yêu cầu và điều kiện trong thân câu, không đọc đáp án hoặc phương án nhiễu để gán dạng. Chỉ quy tắc có câu mẫu đã đối chiếu, dấu vân tay nội dung và phiên bản khớp mới được xác nhận nhãn. `rule-audits.json` ghi người kiểm tra, lý do, mã mẫu và chữ ký quy tắc; không phải xác nhận đáp án.
2. Câu có nội dung và lựa chọn giống hệt có thể dùng lại nhãn đã kiểm tra; dấu, phủ định, chữ hoa/thường và allele AA/Aa/aa được giữ nguyên khi so sánh. Đáp án luôn có trạng thái riêng.
3. Chỉ mục TF-IDF từ/cụm từ với các câu mẫu đã gán nhãn giúp tìm câu gần nhau. Đây là tìm kiếm văn bản trên máy, không phải mô hình embeddings hoặc AI đã được huấn luyện lại. Các hàng xóm chỉ là gợi ý, không xác nhận nhãn từ độ gần.
4. Nhóm cấu trúc để sắp danh sách rà soát, giữ riêng dấu so sánh, phủ định và ngữ cảnh. Xử lý câu đại diện không tự duyệt cả nhóm.

Nhiều quy tắc cùng khớp nhưng khác dạng sẽ chờ đối chiếu. Nhãn duyệt tay có ưu tiên; kết quả tự động trái nhãn này được ghi lại để sửa quy tắc. Không ép nhãn cho câu chưa thuộc danh mục hoặc ngoài chương trình.

Để lấy ví dụ kiểm tra quy tắc:

```powershell
node deploy/firebase/prepare-vnhsge-local.mjs --rule-examples
```

Lệnh chỉ ghi `rule-examples.json`; không tự duyệt các quy tắc chưa có mẫu đối chiếu. Sau khi sửa biểu thức hoặc điều kiện, chữ ký thay đổi và mẫu duyệt cũ không còn hiệu lực.

### AI miễn phí chỉ xử lý phần còn thiếu

```powershell
# Gán dạng chưa rõ; không gửi lại câu đã nhận dạng cục bộ
node deploy/firebase/process-vnhsge-bank.mjs --run --stage forms --limit 8 --batch-size 4
# Bổ sung lớp/chương/độ khó cho câu đã biết dạng
node deploy/firebase/process-vnhsge-bank.mjs --run --stage scope --limit 8 --batch-size 4
# Kiểm tra đáp án độc lập, không chờ hiển thị hoặc phân loại xong
node deploy/firebase/process-vnhsge-bank.mjs --run --stage answers --limit 8 --batch-size 4
```

Câu cùng môn được gom tối đa 8 câu/yêu cầu, mặc định 4; `--limit` tối đa 100 câu/đợt. Lưu trạng thái sau mỗi nhóm trước khi chuyển tiếp. Con trỏ môn giúp các môn được xử lý luân phiên giữa các đợt. `--retry-held` cho phép thử lại yêu cầu từng xử lý; mặc định không gọi lặp các yêu cầu của cùng nội dung/phiên bản.

Yêu cầu Node.js từ 22.19 trở lên. Phiên Cloudflare CLI hiện có được dùng trong tiến trình trên máy để gọi REST Workers AI; công cụ dùng Wrangler để gia hạn phiên sắp hết hạn. Có thể chỉ rõ đường dẫn CLI bằng --wrangler hoặc WRANGLER_CLI_PATH. Khi có biến môi trường MINDCLOCK_BANK_GROQ_API_KEY (hoặc GROQ_API_KEY/GROQ_API_key), luồng có thể dùng thêm Groq miễn phí; không in hoặc lưu giá trị khóa trong báo cáo. Môi trường xử lý luôn loại khóa DeepSeek/Gemini/OpenAI/Anthropic, đặt `DEEPSEEK_FALLBACK=false` kể cả khi được truyền cấu hình production. Không thay cấu hình AI học sinh đang dùng, không log hoặc lưu token vào dữ liệu. Hết quota hoặc lỗi dịch vụ thì lưu và dừng, không chuyển sang API trả phí. Mở báo cáo không chạy AI. Chưa có tác vụ chạy nền tự động hằng ngày.

Luồng AI giữ prompt riêng, RAG, grounding, tự đối chiếu hai lượt. Riêng việc chuẩn bị kho có thể giữ mã dạng đã đồng thuận từ câu nguồn ngay cả khi hai lượt chưa thống nhất lớp/kỹ năng/độ khó; chỉ lưu nhãn dạng, không tự điền phạm vi hay duyệt đáp án. Luồng gợi ý/gia sư và yêu cầu phân loại đầy đủ mặc định vẫn giữ điều kiện trước đây. Phân loại và lời giải phải có căn cứ phù hợp. Giải đáp án không thấy khóa/lời giải nguồn, sau đó đối chiếu khóa. Không sửa khóa chỉ vì AI đưa đáp án khác; chuyển sang trạng thái mâu thuẫn để rà soát. Không có Confidence Scoring.

### Kiểm tra đáp án độc lập bằng Deploy 4

`DEPLOY4_API_KEY` dùng cho kiểm tra đáp án VNHSGE và phân loại khi được chỉ định; cả hai tác vụ dùng chung ngân sách tối đa 1 USD trong `deploy4-answers-budget.json`, không chạy đồng thời. Luồng kiểm tra gửi câu hỏi và lựa chọn, không gửi đáp án hay lời giải nguồn. DeepSeek giải hai lượt độc lập; chỉ ghi trạng thái đồng thuận khi hai kết quả hợp lệ trùng nhau, có giải thích và trích dẫn khớp câu hỏi. Máy sau đó đối chiếu với đáp án nguồn: trùng thì ghi đã kiểm tra bằng AI; khác thì ghi mâu thuẫn, không sửa khóa nguồn. Câu thiếu dữ kiện, bất đồng giữa hai lượt hoặc trích dẫn không khớp được giữ chưa xác định. Hai lượt cùng model có thể cùng sai, vì vậy đây không thay thế duyệt chuyên môn.

Kết quả được ghi độc lập trong `answers4/`, không chạm `states/` khi tiến trình phân loại Deploy 1–3 đang chạy. `DEPLOY4-TIEN-DO.html` là báo cáo riêng, cập nhật sau từng nhóm. `merge-vnhsge-answers4.mjs` chờ cả đợt kiểm tra và chuỗi phân loại kết thúc, sau đó lấy khóa ghi chung và kiểm tra lại dấu vân tay nguồn, chất lượng, đáp án trước khi ghép. Kết quả cũ, dữ liệu đã đổi và quyết định đã kiểm tra được giữ an toàn. Chưa nhập production tự động; câu vẫn phải qua kiểm tra hiển thị và phân loại.

### Phân loại bằng DeepSeek với trần 1 USD

TokenRouter có thể chạy phân loại miễn phí riêng bằng `TOKENROUTER_API_KEY` trên Worker, cố định model `deepseek/deepseek-v4.1-flash-1214-free`, không tự chuyển sang model trả phí. Chỉ phân loại dạng và phạm vi; giữ hai lượt đối chiếu, trích dẫn nguồn, kiểm tra danh mục và lưu sau từng nhóm. Dừng khi hết hạn mức hoặc dịch vụ lỗi. Khóa có thời hạn cần được cập nhật khi hết hạn. Dùng chung khóa tiến trình với đợt Deploy để không ghi đè tiến độ khi chạy đồng thời.

```powershell
node deploy/firebase/process-vnhsge-tokenrouter.mjs --rounds 5000 --limit 14 --batch-size 2
```

Trước khi chạy cần xác nhận giá hiện tại và quota của model trên TokenRouter. Chạy trên máy quản trị, không có lịch tự khởi động sau khi tắt máy.

Luồng trả phí riêng dùng Secret `DEEPSEEKV4.1_API_KEY` trên Worker, chỉ phân loại dạng bài và phạm vi lớp/chương/kỹ năng/độ khó. Không dùng khóa DeepSeek cũ thay thế, không giải đáp án bằng ngân sách này. Hai lượt phân loại độc lập phải qua các điều kiện kiểm tra hiện có; không có Confidence Scoring.

Khóa hiện do Deploy cấp: đặt `BANK_CLASSIFIER_PROVIDER=deploy`, endpoint cố định `https://api-cdn.deploy.com/api/v1`, model `deepseek-ai/deepseek-v4.1-flash-1214`. Tên Secret được giữ để không yêu cầu nhập lại khóa. Dùng **Secret Key**, không dùng Access Key ID. Tài liệu: https://docs.deploy.com/quickstart và https://docs.deploy.com/models-and-pricing. Giá công bố USD/triệu token: đầu vào 0,10; đầu ra 0,35; cache đọc 0,003. Luồng DeepSeek chính thức vẫn được hỗ trợ bằng cấu hình `deepseek`, có endpoint và cách đọc số dư riêng.

Danh mục mô hình Deploy công khai, nên đọc danh mục thành công không chứng minh khóa hợp lệ hoặc còn tiền. Deploy chưa tài liệu hóa API đọc số dư công khai; báo cáo chi phí dùng token API trả về và giá công bố, chưa phải đối soát hóa đơn. Lượt phân loại đầu xác thực khóa thực tế. Lỗi 405 của Deploy được xử lý như tài khoản tạm dừng/hết số dư, không chuyển sang khóa cũ.

Máy quản trị gọi Worker bằng `BANK_PROCESSOR_TOKEN`; bản cục bộ được mã hóa bằng Windows DPAPI cho người dùng hiện tại. Không đưa khóa hoặc token vào báo cáo, giao diện hoặc tham số dòng lệnh. Cần xác thực khóa và kiểm tra mô hình/số dư thành công trước khi chạy.

```powershell
# Chạy thử một nhóm nhỏ, rồi xem chi phí thực tế trong báo cáo
node deploy/firebase/process-vnhsge-deepseek.mjs --rounds 1 --limit 4 --batch-size 4
# Tiếp tục luân phiên dạng bài và phạm vi, giữ nguyên trần tổng cộng 1 USD
node deploy/firebase/process-vnhsge-deepseek.mjs --rounds 100 --limit 8 --batch-size 4
```

`deepseek-budget.json` lưu chi phí cộng dồn giữa các lần chạy; không xóa hoặc đặt lại tệp để chạy tiếp. Công cụ giữ ngân sách trước khi gửi, lưu trạng thái sau từng nhóm và dừng khi hết ngân sách, số dư hoặc gặp lỗi dịch vụ. Nếu không nhận được biên nhận chi phí, lượt tiếp theo bị chặn để đối chiếu. Một khóa chạy cục bộ ngăn hai tiến trình phân loại đồng thời. Không chạy công cụ từ nhiều máy cùng lúc vì sổ ngân sách nằm trên máy quản trị. Dùng `--stage forms` hoặc `--stage scope` khi cần xử lý riêng một giai đoạn. Kết quả phân loại không tự duyệt đáp án hay nhập kho production.

### Duyệt tay và báo cáo

`TIEN-DO.html` là báo cáo cục bộ, chưa đăng lên web; có bộ lọc môn/trạng thái/từ khóa và tải danh sách rà soát. `classification-queue.json` phân biệt nhãn dạng còn thiếu với phạm vi lớp/chương/độ khó còn thiếu. `review-groups.json` ghi nhóm và câu đại diện, không tự duyệt thành viên.

Tệp quyết định có `version: mindclock-bank-decisions-v1`, `items` gồm `id`, `source_fingerprint` lấy từ hàng chờ, `reviewer`, `note`. Để duyệt dạng thêm `exercise_type`; để duyệt đầy đủ cần cả `chapter_id`, `skill`, `difficulty`. Duyệt dạng không duyệt đáp án. Duyệt đáp án cần `confirm_answer: true`, `answer` khớp khóa nguồn và `explanation` đã kiểm tra. Sửa khóa nguồn là thao tác riêng, không ghi đè âm thầm qua tệp duyệt.

```powershell
node deploy/firebase/prepare-vnhsge-local.mjs --decisions E:/ket-qua-duyet.json
```

Toàn bộ quyết định được kiểm tra trước khi ghi. Dấu vân tay cũ hoặc mã chương/dạng không hợp lệ bị từ chối. `checked/<Subject>.json` chỉ xuất câu đồng thời đủ ba bước và qua `validateBankDataset`; tệp rỗng không nhập được. `progress.json` v2 là nguồn thống kê mới, không dùng số “ready” để thay thế tiến độ phân loại.
