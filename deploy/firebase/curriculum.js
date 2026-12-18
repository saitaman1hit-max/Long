// Content strands from the 2018 national curriculum, grouped for learning profiles.
// Chapter titles in individual textbooks can differ from these content groups.
export const curriculumVersion = 'gdpt-2018-v1';
export const curriculumReference = 'Thông tư 32/2018/TT-BGDĐT và các sửa đổi về chương trình GDPT';

const courses = [
  ['math', 'Toán', {
    '9': ['Phương trình và hệ phương trình', 'Bất đẳng thức và bất phương trình', 'Căn thức', 'Hàm số và phương trình bậc hai', 'Hệ thức lượng trong tam giác vuông', 'Đường tròn', 'Hình trụ, hình nón và hình cầu', 'Thống kê', 'Xác suất'],
    '10': ['Mệnh đề và tập hợp', 'Bất phương trình và hệ bất phương trình bậc nhất hai ẩn', 'Hàm số và đồ thị', 'Hệ thức lượng trong tam giác', 'Vectơ', 'Phương pháp tọa độ trong mặt phẳng', 'Đại số tổ hợp', 'Thống kê', 'Xác suất'],
    '11': ['Hàm số lượng giác và phương trình lượng giác', 'Dãy số, cấp số cộng và cấp số nhân', 'Giới hạn và hàm số liên tục', 'Hàm số mũ và hàm số lôgarit', 'Đạo hàm', 'Quan hệ song song trong không gian', 'Quan hệ vuông góc trong không gian', 'Thống kê', 'Xác suất'],
    '12': ['Ứng dụng đạo hàm để khảo sát và vẽ đồ thị hàm số', 'Vectơ và hệ tọa độ trong không gian', 'Nguyên hàm và tích phân', 'Phương pháp tọa độ trong không gian', 'Thống kê', 'Xác suất có điều kiện'],
  }],
  ['physics', 'Vật lý', {
    // Grade 9 is the physics component of the integrated Natural Sciences course.
    '9': ['Năng lượng cơ học', 'Ánh sáng', 'Điện', 'Điện từ', 'Năng lượng với cuộc sống'],
    '10': ['Mở đầu và phương pháp nghiên cứu vật lí', 'Động học', 'Động lực học', 'Công, năng lượng và công suất', 'Động lượng', 'Chuyển động tròn', 'Biến dạng của vật rắn'],
    '11': ['Dao động', 'Sóng', 'Điện trường', 'Dòng điện và mạch điện'],
    '12': ['Vật lí nhiệt', 'Khí lí tưởng', 'Từ trường', 'Vật lí hạt nhân'],
  }],
  ['chemistry', 'Hóa học', {
    // Grade 9 is the chemistry component of the integrated Natural Sciences course.
    '9': ['Kim loại và sự khác nhau giữa kim loại và phi kim', 'Hợp chất hữu cơ và nguồn nhiên liệu', 'Dẫn xuất của hydrocarbon, lipid và carbohydrate', 'Protein và polymer', 'Khai thác tài nguyên từ vỏ Trái Đất'],
    '10': ['Cấu tạo nguyên tử', 'Bảng tuần hoàn các nguyên tố hóa học', 'Liên kết hóa học', 'Phản ứng oxi hóa – khử', 'Năng lượng hóa học', 'Tốc độ phản ứng hóa học', 'Nguyên tố nhóm VIIA'],
    '11': ['Cân bằng hóa học', 'Nitrogen và sulfur', 'Đại cương hóa học hữu cơ', 'Hydrocarbon', 'Dẫn xuất halogen, alcohol và phenol', 'Hợp chất carbonyl và carboxylic acid'],
    '12': ['Ester và lipid', 'Carbohydrate', 'Hợp chất chứa nitrogen', 'Polymer', 'Pin điện và điện phân', 'Đại cương về kim loại', 'Nguyên tố nhóm IA và nhóm IIA', 'Kim loại chuyển tiếp và phức chất'],
  }],
  ['biology', 'Sinh học', {
    // Grade 9 is the biology component of integrated Natural Sciences.
    '9': ['Di truyền và biến dị', 'Di truyền học người và ứng dụng công nghệ di truyền', 'Tiến hóa', 'Sinh vật và môi trường'],
    '10': ['Giới thiệu chung về thế giới sống', 'Thành phần hóa học của tế bào', 'Cấu trúc tế bào', 'Trao đổi chất và chuyển hóa năng lượng ở tế bào', 'Chu kì tế bào và phân bào', 'Vi sinh vật', 'Virus'],
    '11': ['Trao đổi chất và chuyển hóa năng lượng ở sinh vật', 'Cảm ứng ở sinh vật', 'Sinh trưởng và phát triển ở sinh vật', 'Sinh sản ở sinh vật', 'Cơ thể sinh vật là một thể thống nhất'],
    '12': ['Di truyền phân tử', 'Di truyền nhiễm sắc thể', 'Quy luật di truyền', 'Di truyền quần thể', 'Di truyền học người và ứng dụng', 'Tiến hóa', 'Sinh thái học và môi trường'],
  }],
  ['english', 'Tiếng Anh', {
    // Textbooks use different unit themes. Group the common curriculum skills instead.
    '9': ['Ngữ âm', 'Từ vựng theo chủ đề', 'Ngữ pháp', 'Đọc hiểu', 'Viết', 'Nghe hiểu', 'Nói và giao tiếp'],
    '10': ['Ngữ âm', 'Từ vựng theo chủ đề', 'Ngữ pháp', 'Đọc hiểu', 'Viết', 'Nghe hiểu', 'Nói và giao tiếp'],
    '11': ['Ngữ âm', 'Từ vựng theo chủ đề', 'Ngữ pháp', 'Đọc hiểu', 'Viết', 'Nghe hiểu', 'Nói và giao tiếp'],
    '12': ['Ngữ âm', 'Từ vựng theo chủ đề', 'Ngữ pháp', 'Đọc hiểu', 'Viết', 'Nghe hiểu', 'Nói và giao tiếp'],
  }],
  ['history', 'Lịch sử', {
    '9': ['Thế giới từ năm 1918 đến năm 1945', 'Việt Nam từ năm 1918 đến năm 1945', 'Thế giới từ năm 1945 đến năm 1991', 'Việt Nam từ năm 1945 đến năm 1991', 'Thế giới từ năm 1991 đến nay', 'Việt Nam từ năm 1991 đến nay', 'Cách mạng khoa học – kĩ thuật và toàn cầu hóa'],
    '10': ['Lịch sử và sử học', 'Vai trò của sử học', 'Một số nền văn minh thế giới thời cổ – trung đại', 'Các cuộc cách mạng công nghiệp', 'Văn minh Đông Nam Á', 'Một số nền văn minh trên đất nước Việt Nam', 'Cộng đồng các dân tộc Việt Nam'],
    '11': ['Cách mạng tư sản và sự phát triển của chủ nghĩa tư bản', 'Chủ nghĩa xã hội từ năm 1917 đến nay', 'Quá trình giành độc lập của các quốc gia Đông Nam Á', 'Chiến tranh bảo vệ Tổ quốc và chiến tranh giải phóng dân tộc trong lịch sử Việt Nam', 'Một số cuộc cải cách lớn trong lịch sử Việt Nam', 'Lịch sử bảo vệ chủ quyền, các quyền và lợi ích hợp pháp của Việt Nam ở Biển Đông'],
    '12': ['Thế giới trong và sau Chiến tranh lạnh', 'ASEAN: những chặng đường lịch sử', 'Cách mạng tháng Tám, chiến tranh giải phóng dân tộc và chiến tranh bảo vệ Tổ quốc', 'Công cuộc Đổi mới ở Việt Nam', 'Lịch sử quan hệ đối ngoại của Việt Nam', 'Hồ Chí Minh trong lịch sử Việt Nam'],
  }],
  ['geography', 'Địa lí', {
    '9': ['Địa lí dân cư Việt Nam', 'Địa lí các ngành kinh tế Việt Nam', 'Địa lí các vùng kinh tế Việt Nam', 'Phát triển tổng hợp kinh tế và bảo vệ tài nguyên, môi trường biển đảo'],
    '10': ['Sử dụng bản đồ', 'Trái Đất', 'Thạch quyển', 'Khí quyển', 'Thủy quyển', 'Sinh quyển', 'Một số quy luật của vỏ địa lí', 'Địa lí dân cư', 'Các nguồn lực và cơ cấu nền kinh tế', 'Địa lí các ngành kinh tế', 'Phát triển bền vững và tăng trưởng xanh'],
    '11': ['Sự khác biệt về trình độ phát triển kinh tế – xã hội của các nhóm nước', 'Toàn cầu hóa và khu vực hóa kinh tế', 'Một số vấn đề kinh tế – xã hội toàn cầu', 'Kinh tế – xã hội các khu vực và quốc gia'],
    '12': ['Địa lí tự nhiên Việt Nam', 'Địa lí dân cư Việt Nam', 'Địa lí các ngành kinh tế Việt Nam', 'Địa lí các vùng kinh tế Việt Nam', 'Phát triển kinh tế và bảo vệ chủ quyền biển đảo Việt Nam'],
  }],
  ['technology', 'Công nghệ', {
    // Include both agriculture and industry options where the curriculum offers tracks.
    '9': ['Định hướng nghề nghiệp', 'Mô đun trải nghiệm nghề nghiệp'],
    '10': ['Công nghệ và đời sống', 'Đổi mới công nghệ', 'Vẽ kĩ thuật', 'Thiết kế kĩ thuật', 'Giới thiệu chung về trồng trọt', 'Đất trồng', 'Phân bón', 'Công nghệ giống cây trồng', 'Phòng trừ sâu bệnh hại cây trồng', 'Kĩ thuật trồng trọt', 'Bảo vệ môi trường trong trồng trọt'],
    '11': ['Giới thiệu chung về cơ khí chế tạo', 'Vật liệu cơ khí', 'Các phương pháp gia công cơ khí', 'Sản xuất cơ khí', 'Giới thiệu về cơ khí động lực', 'Động cơ đốt trong', 'Ô tô', 'Giới thiệu chung về chăn nuôi', 'Công nghệ giống vật nuôi', 'Công nghệ thức ăn chăn nuôi', 'Phòng trị bệnh cho vật nuôi', 'Công nghệ chăn nuôi', 'Bảo vệ môi trường trong chăn nuôi'],
    '12': ['Giới thiệu chung về kĩ thuật điện', 'Hệ thống điện quốc gia', 'Hệ thống điện trong gia đình', 'An toàn và tiết kiệm điện', 'Giới thiệu chung về kĩ thuật điện tử', 'Linh kiện và mạch điện tử', 'Điện tử số', 'Giới thiệu chung về lâm nghiệp', 'Trồng và chăm sóc rừng', 'Bảo vệ và khai thác tài nguyên rừng', 'Giới thiệu chung về thủy sản', 'Môi trường nuôi thủy sản', 'Công nghệ giống thủy sản', 'Công nghệ thức ăn thủy sản', 'Phòng trị bệnh thủy sản', 'Công nghệ nuôi thủy sản', 'Bảo vệ và khai thác nguồn lợi thủy sản'],
  }],
  ['civics', 'Kinh tế và pháp luật', {
    // Grade 9 covers the corresponding content in Civic Education.
    '9': ['Sống có lí tưởng', 'Khoan dung', 'Tích cực tham gia hoạt động cộng đồng', 'Khách quan và công bằng', 'Bảo vệ hòa bình', 'Quản lí thời gian hiệu quả', 'Thích ứng với thay đổi', 'Tiêu dùng thông minh', 'Vi phạm pháp luật và trách nhiệm pháp lí', 'Quyền tự do kinh doanh và nghĩa vụ nộp thuế'],
    '10': ['Nền kinh tế và các chủ thể của nền kinh tế', 'Thị trường và cơ chế thị trường', 'Ngân sách nhà nước và thuế', 'Sản xuất kinh doanh và các mô hình sản xuất kinh doanh', 'Tín dụng và dịch vụ tín dụng', 'Lập kế hoạch tài chính cá nhân', 'Hệ thống chính trị Việt Nam', 'Pháp luật nước Cộng hòa xã hội chủ nghĩa Việt Nam', 'Hiến pháp nước Cộng hòa xã hội chủ nghĩa Việt Nam'],
    '11': ['Cạnh tranh, cung cầu trong nền kinh tế thị trường', 'Lạm phát và thất nghiệp', 'Thị trường lao động, việc làm', 'Ý tưởng, cơ hội kinh doanh và năng lực của người kinh doanh', 'Đạo đức kinh doanh', 'Văn hóa tiêu dùng', 'Quyền bình đẳng của công dân', 'Một số quyền dân chủ cơ bản của công dân', 'Một số quyền tự do cơ bản của công dân'],
    '12': ['Tăng trưởng và phát triển kinh tế', 'Hội nhập kinh tế quốc tế', 'Bảo hiểm và an sinh xã hội', 'Lập kế hoạch kinh doanh', 'Trách nhiệm xã hội của doanh nghiệp', 'Quản lí thu chi trong gia đình', 'Một số quyền và nghĩa vụ của công dân về kinh tế', 'Quyền và nghĩa vụ của công dân về văn hóa, xã hội', 'Một số vấn đề cơ bản của pháp luật quốc tế'],
  }],
  ['computing', 'Tin học', {
    '9': ['Máy tính và cộng đồng', 'Tổ chức lưu trữ, tìm kiếm và trao đổi thông tin', 'Đạo đức, pháp luật và văn hóa trong môi trường số', 'Ứng dụng tin học', 'Giải quyết vấn đề với sự trợ giúp của máy tính', 'Hướng nghiệp với tin học'],
    '10': ['Máy tính và xã hội tri thức', 'Mạng máy tính và Internet', 'Đạo đức, pháp luật và văn hóa trong môi trường số', 'Ứng dụng tin học', 'Giải quyết vấn đề với sự trợ giúp của máy tính', 'Hướng nghiệp với tin học'],
    '11': ['Máy tính và xã hội tri thức', 'Tổ chức lưu trữ, tìm kiếm và trao đổi thông tin', 'Đạo đức, pháp luật và văn hóa trong môi trường số', 'Ứng dụng tin học', 'Cơ sở dữ liệu', 'Kĩ thuật lập trình', 'Hướng nghiệp với tin học'],
    '12': ['Máy tính và xã hội tri thức', 'Mạng máy tính và Internet', 'Đạo đức, pháp luật và văn hóa trong môi trường số', 'Ứng dụng tin học', 'Tạo trang web', 'Học máy và khoa học dữ liệu', 'Hướng nghiệp với tin học'],
  }],
];

export const curriculumChapters = Object.freeze(courses.flatMap(([key, subject, grades]) =>
  Object.entries(grades).flatMap(([grade_level, chapters]) => chapters.map((chapter, index) => Object.freeze({
    id: `${key}-${grade_level}-${index + 1}`, subject, grade_level, chapter,
  })))));

const chaptersById = new Map(curriculumChapters.map(chapter => [chapter.id, chapter]));
export const curriculumChapter = id => chaptersById.get(id) || null;

export function curriculumCandidates(subject = '', grade = '') {
  const knownSubject = curriculumChapters.some(chapter => chapter.subject === subject);
  const knownGrade = ['9', '10', '11', '12'].includes(grade);
  return curriculumChapters.filter(chapter => (!knownSubject || chapter.subject === subject) && (!knownGrade || chapter.grade_level === grade));
}
