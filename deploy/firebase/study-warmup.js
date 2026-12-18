// Short, checked theory questions for a warm-up even when the main bank is closed.
// Each row is [prompt, choices, zero-based correct choice, explanation].
const questions = {
  'Toán': [
    ['Đồ thị của hàm số bậc nhất y = ax + b (a ≠ 0) có dạng gì?', ['Đường tròn', 'Đường thẳng', 'Parabol', 'Hypebol'], 1, 'Đồ thị của hàm bậc nhất là một đường thẳng có hệ số góc a.'],
    ['Tam giác vuông có hai cạnh góc vuông a, b và cạnh huyền c. Hệ thức nào đúng?', ['a² + b² = c²', 'a + b = c', 'a² + c² = b²', 'ab = c²'], 0, 'Định lý Pythagore cho biết bình phương cạnh huyền bằng tổng bình phương hai cạnh góc vuông.'],
    ['Xác suất của một biến cố chắc chắn bằng bao nhiêu?', ['0', '0,5', '2', '1'], 3, 'Biến cố chắc chắn xảy ra trong mọi kết quả có thể nên xác suất bằng 1.'],
    ['Trung vị của một mẫu số liệu có số phần tử lẻ được xác định thế nào?', ['Lấy số lớn nhất', 'Lấy tổng chia cho số phần tử', 'Sắp xếp số liệu rồi lấy giá trị ở giữa', 'Lấy số xuất hiện nhiều nhất'], 2, 'Sau khi sắp xếp mẫu có số phần tử lẻ, trung vị là giá trị đứng chính giữa.'],
    ['Trong mặt phẳng tọa độ Oxy, mọi điểm trên trục hoành Ox có đặc điểm nào?', ['Hoành độ bằng 0', 'Tung độ bằng 0', 'Hoành độ bằng tung độ', 'Cả hai tọa độ luôn bằng 1'], 1, 'Trục hoành là tập hợp các điểm có dạng (x; 0).'],
    ['Hai vectơ bằng nhau khi chúng có đặc điểm nào?', ['Cùng hướng và cùng độ dài', 'Cùng độ dài nhưng ngược hướng', 'Cùng phương nhưng bất kỳ độ dài', 'Chung điểm đầu là đủ'], 0, 'Hai vectơ bằng nhau nếu chúng cùng hướng và có độ dài bằng nhau.'],
  ],
  'Vật lý': [
    ['Đơn vị của lực trong hệ SI là gì?', ['Joule (J)', 'Watt (W)', 'Newton (N)', 'Pascal (Pa)'], 2, 'Lực được đo bằng newton, ký hiệu N.'],
    ['Đại lượng nào mô tả mức độ nhanh hay chậm của chuyển động?', ['Tốc độ', 'Khối lượng', 'Nhiệt độ', 'Thể tích'], 0, 'Tốc độ cho biết quãng đường vật đi được trong một đơn vị thời gian.'],
    ['Đơn vị của cường độ dòng điện là gì?', ['Volt (V)', 'Ohm (Ω)', 'Coulomb (C)', 'Ampere (A)'], 3, 'Cường độ dòng điện được đo bằng ampere, ký hiệu A.'],
    ['Hai cực cùng tên của hai nam châm tác dụng thế nào lên nhau?', ['Luôn hút nhau', 'Đẩy nhau', 'Không tương tác', 'Lúc nào cũng đổi cực'], 1, 'Hai cực cùng tên đẩy nhau. Hai cực khác tên hút nhau.'],
    ['Trong phản xạ ánh sáng, góc phản xạ bằng góc nào?', ['Góc tới', 'Góc giữa tia tới và mặt gương', 'Góc vuông', 'Góc bẹt'], 0, 'Góc tới và góc phản xạ đều được đo từ pháp tuyến và bằng nhau.'],
    ['Trong hệ SI, đơn vị watt (W) dùng để đo đại lượng nào?', ['Áp suất', 'Năng lượng', 'Công suất', 'Lực'], 2, 'Một watt bằng một joule năng lượng truyền hoặc chuyển hóa trong một giây.'],
  ],
  'Hóa học': [
    ['Số hiệu nguyên tử của một nguyên tố bằng số hạt nào trong hạt nhân?', ['Proton', 'Neutron', 'Electron', 'Proton cộng neutron'], 0, 'Số proton trong hạt nhân xác định nguyên tố và bằng số hiệu nguyên tử.'],
    ['Trong một nguyên tử trung hòa, số electron bằng số hạt nào?', ['Neutron', 'Proton', 'Proton cộng neutron', 'Phân tử'], 1, 'Điện tích âm của electron cân bằng điện tích dương của proton.'],
    ['Chất nào sau đây là đơn chất?', ['Nước', 'Muối ăn', 'Khí carbon dioxide', 'Khí oxygen'], 3, 'Khí oxygen O₂ được tạo từ một nguyên tố hóa học là oxygen.'],
    ['Ở 25 °C, dung dịch có pH bằng 3 mang tính gì?', ['Trung tính', 'Base', 'Acid', 'Không thể phân loại bằng pH'], 2, 'Ở 25 °C, dung dịch có pH nhỏ hơn 7 mang tính acid.'],
    ['Khi cân bằng phương trình hóa học, đại lượng nào của mỗi nguyên tố phải bằng nhau ở hai vế?', ['Số phân tử', 'Số nguyên tử', 'Thể tích', 'Số chất'], 1, 'Nguyên tử được sắp xếp lại trong phản ứng. Số nguyên tử của từng nguyên tố được bảo toàn.'],
    ['Ký hiệu hóa học của natri là gì?', ['N', 'Ni', 'Ne', 'Na'], 3, 'Natri có ký hiệu Na. N, Ni và Ne lần lượt là nitơ, nickel và neon.'],
  ],
  'Sinh học': [
    ['Đơn vị cấu trúc và chức năng cơ bản của cơ thể sống là gì?', ['Mô', 'Cơ quan', 'Tế bào', 'Hệ cơ quan'], 2, 'Tế bào là đơn vị cấu trúc và chức năng cơ bản của sinh vật.'],
    ['Bào quan nào thực hiện quang hợp ở tế bào lá cây xanh?', ['Ty thể', 'Lục lạp', 'Ribosome', 'Nhân'], 1, 'Lục lạp chứa diệp lục và là nơi diễn ra quá trình quang hợp.'],
    ['Phân tử nào lưu trữ phần lớn thông tin di truyền trong tế bào người?', ['Tinh bột', 'Nước', 'Lipid', 'DNA'], 3, 'DNA mang thông tin di truyền dưới dạng trình tự nucleotide.'],
    ['Trong chuỗi thức ăn, cây xanh thường đóng vai trò gì?', ['Sinh vật sản xuất', 'Sinh vật tiêu thụ bậc 1', 'Sinh vật phân giải', 'Sinh vật ký sinh'], 0, 'Cây xanh dùng quang hợp để tổng hợp chất hữu cơ nên thường là sinh vật sản xuất.'],
    ['Bộ phận nào chủ yếu giúp phổi người trao đổi khí với máu?', ['Khí quản', 'Thanh quản', 'Phế nang', 'Khoang mũi'], 2, 'Khí oxygen và carbon dioxide khuếch tán qua thành phế nang và mao mạch.'],
    ['Ở người, tế bào máu nào chủ yếu vận chuyển oxygen?', ['Tiểu cầu', 'Hồng cầu', 'Bạch cầu', 'Tế bào thần kinh'], 1, 'Hồng cầu chứa hemoglobin có khả năng gắn và vận chuyển oxygen.'],
  ],
  'Tiếng Anh': [
    ['Chọn mạo từ đúng trước cụm “old book”.', ['a', 'an', 'many', 'some'], 1, 'Dùng “an” trước từ bắt đầu bằng âm nguyên âm. “Old” bắt đầu bằng âm nguyên âm.'],
    ['Dạng quá khứ đơn của động từ “go” là gì?', ['goed', 'gone', 'went', 'going'], 2, '“Go” là động từ bất quy tắc. Dạng quá khứ đơn là “went”.'],
    ['Chọn động từ phù hợp trong câu “She ___ English every day.”', ['study', 'studying', 'studied', 'studies'], 3, 'Câu diễn tả thói quen ở hiện tại. Với chủ ngữ “she”, dạng đúng là “studies”.'],
    ['Giới từ nào thường đứng trước một ngày trong tuần, như “Monday”?', ['on', 'in', 'at', 'to'], 0, 'Ta dùng “on” với ngày cụ thể, chẳng hạn “on Monday”.'],
    ['Dạng so sánh hơn của tính từ “good” là gì?', ['gooder', 'best', 'better', 'more good'], 2, '“Good” so sánh bất quy tắc: good → better → best.'],
    ['Từ nào dùng để hỏi số lượng với danh từ đếm được số nhiều?', ['How much', 'How many', 'How far', 'How often'], 1, '“How many” đi với danh từ đếm được số nhiều, chẳng hạn “How many books?”.'],
  ],
  'Lịch sử': [
    ['Quốc khánh Việt Nam diễn ra vào ngày nào?', ['30 tháng 4', '19 tháng 8', '22 tháng 12', '2 tháng 9'], 3, 'Ngày 2 tháng 9 năm 1945, Chủ tịch Hồ Chí Minh đọc Tuyên ngôn Độc lập tại Quảng trường Ba Đình.'],
    ['Chiến thắng Điện Biên Phủ diễn ra năm nào?', ['1945', '1954', '1968', '1975'], 1, 'Chiến dịch Điện Biên Phủ kết thúc thắng lợi ngày 7 tháng 5 năm 1954.'],
    ['Liên hợp quốc được thành lập năm nào?', ['1919', '1939', '1945', '1955'], 2, 'Hiến chương Liên hợp quốc có hiệu lực ngày 24 tháng 10 năm 1945.'],
    ['Cách mạng tháng Tám ở Việt Nam thắng lợi vào năm nào?', ['1945', '1930', '1954', '1975'], 0, 'Thắng lợi của Cách mạng tháng Tám năm 1945 dẫn đến sự ra đời của nước Việt Nam Dân chủ Cộng hòa.'],
    ['Việt Nam trở thành thành viên ASEAN vào năm nào?', ['1967', '1975', '1986', '1995'], 3, 'Việt Nam gia nhập ASEAN ngày 28 tháng 7 năm 1995.'],
    ['Công cuộc Đổi mới được đề ra tại Đại hội VI của Đảng vào năm nào?', ['1975', '1986', '1995', '2000'], 1, 'Đại hội VI tháng 12 năm 1986 đề ra đường lối Đổi mới.'],
  ],
  'Địa lí': [
    ['Đường Xích đạo chia Trái Đất thành hai phần nào?', ['Bán cầu Bắc và bán cầu Nam', 'Bán cầu Đông và bán cầu Tây', 'Lục địa và đại dương', 'Vùng nhiệt đới và ôn đới'], 0, 'Xích đạo có vĩ độ 0° và chia Trái Đất thành bán cầu Bắc và bán cầu Nam.'],
    ['Việt Nam nằm trong khu vực nào của châu Á?', ['Đông Á', 'Nam Á', 'Đông Nam Á', 'Trung Á'], 2, 'Việt Nam thuộc Đông Nam Á lục địa.'],
    ['Tỉ lệ bản đồ thể hiện mối quan hệ nào?', ['Chiều cao với nhiệt độ', 'Dân số với diện tích', 'Vĩ độ với kinh độ', 'Khoảng cách trên bản đồ với khoảng cách thực tế'], 3, 'Tỉ lệ cho biết mức độ thu nhỏ khoảng cách thực tế khi thể hiện trên bản đồ.'],
    ['Mật độ dân số thường được tính bằng đơn vị nào?', ['Phần trăm', 'Người/km²', 'Km/người', 'Người/năm'], 1, 'Mật độ dân số bằng số dân chia cho diện tích lãnh thổ.'],
    ['Đại dương có diện tích lớn nhất trên Trái Đất là đại dương nào?', ['Thái Bình Dương', 'Đại Tây Dương', 'Ấn Độ Dương', 'Bắc Băng Dương'], 0, 'Thái Bình Dương là đại dương có diện tích lớn nhất.'],
    ['Dụng cụ nào dùng để đo nhiệt độ không khí?', ['Khí áp kế', 'Vũ kế', 'Nhiệt kế', 'Ẩm kế'], 2, 'Nhiệt kế đo nhiệt độ. Vũ kế đo lượng mưa, còn khí áp kế đo áp suất khí quyển.'],
  ],
  'Công nghệ': [
    ['Thiết bị nào giúp tự ngắt mạch khi dòng điện vượt mức cho phép?', ['Ổ cắm', 'Bóng đèn', 'Cầu dao tự động', 'Dây dẫn điện'], 2, 'Cầu dao tự động có thể ngắt mạch để bảo vệ khi quá tải hoặc ngắn mạch.'],
    ['Trong mạch điện đơn giản, công tắc dùng để làm gì?', ['Đóng hoặc ngắt mạch', 'Tích trữ điện năng', 'Đo điện áp', 'Tăng khối lượng dây dẫn'], 0, 'Công tắc đóng mạch cho dòng chạy qua hoặc ngắt mạch để dừng dòng điện.'],
    ['Tỉ lệ 1:1 trên bản vẽ kỹ thuật có nghĩa là gì?', ['Vật được vẽ lớn gấp đôi', 'Vật được vẽ nhỏ bằng một nửa', 'Chỉ thể hiện chiều dài', 'Hình vẽ có kích thước bằng kích thước thực'], 3, 'Tỉ lệ 1:1 là tỉ lệ nguyên hình.'],
    ['Vật liệu nào thường được dùng làm lõi dẫn điện của dây điện?', ['Cao su', 'Đồng', 'Sứ', 'Gỗ khô'], 1, 'Đồng dẫn điện tốt. Cao su và sứ thường được dùng để cách điện.'],
    ['Hình chiếu đứng trên bản vẽ kỹ thuật biểu diễn vật thể nhìn từ hướng nào?', ['Từ trên xuống', 'Từ dưới lên', 'Từ phía trước', 'Từ phía bên trái'], 2, 'Hình chiếu đứng thể hiện vật thể khi nhìn từ phía trước.'],
    ['Trước khi sửa một thiết bị đang nối với nguồn điện, thao tác an toàn đầu tiên là gì?', ['Ngắt nguồn điện', 'Chạm tay vào lõi dây', 'Dùng nước làm nguội thiết bị', 'Bật công tắc lên để kiểm tra'], 0, 'Cần cách ly nguồn điện trước khi kiểm tra hoặc sửa thiết bị.'],
  ],
  'Kinh tế và pháp luật': [
    ['Tiền có chức năng nào khi được dùng để mua hàng?', ['Là tài nguyên thiên nhiên', 'Là phương tiện trao đổi', 'Là công cụ sản xuất', 'Là dịch vụ vận chuyển'], 1, 'Tiền là phương tiện trao đổi khi người mua thanh toán hàng hóa hoặc dịch vụ.'],
    ['Chi phí cơ hội của một lựa chọn là gì?', ['Mọi khoản tiền đã chi', 'Giá trị của tất cả phương án', 'Giá trị của phương án tốt nhất bị bỏ qua', 'Khoản thu chắc chắn nhận được'], 2, 'Khi lựa chọn, chi phí cơ hội là giá trị của phương án thay thế tốt nhất phải từ bỏ.'],
    ['Khi các yếu tố khác giữ nguyên, lượng cầu thường thay đổi thế nào nếu giá một hàng hóa tăng?', ['Giảm', 'Tăng', 'Luôn bằng 0', 'Không bao giờ đổi'], 0, 'Theo quy luật cầu, giá tăng thường làm lượng cầu giảm nếu các yếu tố khác ổn định.'],
    ['Văn bản nào có hiệu lực pháp lý cao nhất ở Việt Nam?', ['Thông tư', 'Nghị định', 'Luật chuyên ngành', 'Hiến pháp'], 3, 'Hiến pháp là luật cơ bản của Nhà nước và có hiệu lực pháp lý cao nhất.'],
    ['Biện pháp nào giúp kiểm soát chi tiêu cá nhân?', ['Chi trước rồi bỏ qua khoản đã chi', 'Lập ngân sách và theo dõi thu chi', 'Dùng hết thu nhập ngay khi nhận', 'Vay tiền cho mọi khoản mua nhỏ'], 1, 'Ngân sách giúp dự kiến khoản thu, chi và phát hiện sớm nguy cơ chi vượt khả năng.'],
    ['Khi mua hàng, tài liệu nào thường hữu ích để chứng minh giao dịch?', ['Bảng quảng cáo', 'Ảnh trang trí cửa hàng', 'Hóa đơn hoặc biên nhận', 'Danh sách hàng của cửa hàng'], 2, 'Hóa đơn hoặc biên nhận thể hiện việc giao dịch và hỗ trợ đối chiếu khi cần.'],
  ],
  'Tin học': [
    ['Bit có thể nhận một trong hai giá trị nào?', ['0 và 1', '1 và 2', 'A và B', '−1 và 1'], 0, 'Bit là chữ số nhị phân, có giá trị 0 hoặc 1.'],
    ['Trong hệ đo thông dụng, một byte gồm bao nhiêu bit?', ['2', '4', '16', '8'], 3, 'Một byte gồm 8 bit.'],
    ['RAM có chức năng chính là gì?', ['In tài liệu', 'Lưu tạm dữ liệu và chương trình đang dùng', 'Truyền âm thanh', 'Lưu dữ liệu lâu dài khi đã tắt nguồn'], 1, 'RAM lưu dữ liệu làm việc tạm thời để bộ xử lý có thể truy cập nhanh.'],
    ['Thuật toán là gì?', ['Tên của một ngôn ngữ lập trình', 'Một kiểu cáp truyền dữ liệu', 'Dãy hữu hạn các bước để giải quyết một bài toán', 'Một loại hệ điều hành'], 2, 'Thuật toán là một dãy hữu hạn các bước được xác định rõ để giải quyết bài toán.'],
    ['Trong bảng tính, công thức thường bắt đầu bằng ký hiệu nào?', ['=', '#', '@', '?'], 0, 'Công thức trong các phần mềm bảng tính thông dụng bắt đầu bằng dấu bằng.'],
    ['Bàn phím máy tính chủ yếu thuộc nhóm thiết bị nào?', ['Thiết bị lưu trữ', 'Thiết bị nhập', 'Thiết bị xuất', 'Thiết bị mạng'], 1, 'Bàn phím gửi thao tác và dữ liệu từ người dùng vào máy tính.'],
  ],
};

export const warmupSubjects = Object.freeze(Object.keys(questions));

export function studyWarmup(subject, sessionId) {
  if (!Object.hasOwn(questions, subject)) return [];
  const pool = questions[subject];
  let seed = 2166136261;
  for (const letter of sessionId) seed = Math.imul(seed ^ letter.charCodeAt(0), 16777619) >>> 0;
  // Keep a saved session's questions stable across reloads and devices.
  const ranked = pool.map((row, index) => ({ row, order: Math.imul(seed ^ (index + 1), 2246822519) >>> 0 }));
  return ranked.sort((a, b) => a.order - b.order).slice(0, 3).map(({ row: [prompt, items, correct, explanation] }, index) => ({
    id: index + 1, number: index + 1, kind: 'mcq', content: { prompt, items }, answer: 'ABCD'[correct], explanation,
  }));
}
