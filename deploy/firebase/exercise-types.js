import { curriculumChapter, curriculumChapters } from './curriculum.js';

export const exerciseTaxonomyVersion = 'exercise-types-v1';
export const exerciseRetrievalVersion = 'exercise-retrieval-v2';
const entries = [];
function group(subject, chapters, rows) {
  const ids = typeof chapters === 'string' ? chapters.split(' ') : chapters;
  for (const [id, label, description, skills] of rows) entries.push(Object.freeze({
    id, subject, chapter_ids: Object.freeze(ids), label, description, skills: Object.freeze(skills.split(' ')),
  }));
}
const subjectChapters = subject => curriculumChapters.filter(chapter => chapter.subject === subject).map(chapter => chapter.id);

group('Toán', 'math-9-1 math-9-2 math-10-2', [
  ['math.equation.solve', 'Giải phương trình và hệ phương trình', 'Tìm nghiệm bằng biến đổi đại số, không có tham số cần biện luận.', 'calculation'],
  ['math.equation.parameter', 'Biện luận nghiệm theo tham số', 'Điều kiện có nghiệm, số nghiệm, nghiệm thỏa ràng buộc theo m.', 'reasoning'],
  ['math.inequality.solve', 'Giải bất phương trình và hệ bất phương trình', 'Tập nghiệm, biểu diễn miền nghiệm, dấu biểu thức.', 'calculation graph'],
]);
group('Toán', 'math-9-4 math-10-3', [
  ['math.quadratic.graph', 'Đọc đồ thị hàm bậc hai', 'Đỉnh, trục đối xứng, hệ số và dấu từ parabol.', 'graph'],
  ['math.quadratic.vieta', 'Hệ thức Viète', 'Tổng tích nghiệm và biểu thức đối xứng của nghiệm phương trình bậc hai.', 'calculation reasoning'],
]);
group('Toán', 'math-11-5 math-12-1', [
  ['math.derivative.calculate', 'Tính đạo hàm', 'Tính đạo hàm tại điểm hoặc biểu thức; quy tắc tích, thương, hàm hợp.', 'formula calculation'],
  ['math.function.monotonicity', 'Khoảng đồng biến, nghịch biến', 'Xét dấu đạo hàm để xác định khoảng đơn điệu; không chỉ hỏi đạo hàm.', 'graph reasoning'],
  ['math.function.extrema', 'Cực trị của hàm số', 'Điểm cực đại, cực tiểu và giá trị cực trị từ đạo hàm, bảng biến thiên hoặc đồ thị.', 'graph reasoning'],
  ['math.function.extrema_parameter', 'Cực trị có tham số', 'Điều kiện tham số để số lượng, vị trí hoặc giá trị cực trị thỏa yêu cầu.', 'reasoning'],
  ['math.function.range_extreme', 'Giá trị lớn nhất, nhỏ nhất', 'Tối ưu hàm trên đoạn hoặc miền xác định, phân biệt cực trị địa phương.', 'calculation reasoning'],
  ['math.function.asymptote', 'Tiệm cận đồ thị', 'Tiệm cận đứng, ngang, xiên bằng giới hạn hoặc đồ thị.', 'formula graph'],
  ['math.function.graph_match', 'Nhận dạng hàm số từ đồ thị', 'Chọn đồ thị, bảng biến thiên tương ứng hoặc xác định hệ số.', 'graph'],
  ['math.function.intersections', 'Số giao điểm và số nghiệm', 'Đếm nghiệm f(x)=g(x), biện luận giao điểm từ đồ thị.', 'graph reasoning'],
  ['math.function.tangent', 'Phương trình tiếp tuyến', 'Tiếp tuyến tại điểm, qua điểm hoặc hệ số góc cho trước.', 'formula reasoning'],
  ['math.optimization.model', 'Bài toán tối ưu thực tế', 'Lập hàm mục tiêu từ thể tích, khoảng cách, chi phí hoặc lợi nhuận rồi tối ưu.', 'reasoning'],
]);
group('Toán', 'math-11-4', [
  ['math.log.expression', 'Biến đổi biểu thức mũ và logarit', 'Tính giá trị biểu thức bằng tính chất lũy thừa, logarit.', 'calculation'],
  ['math.log.equation', 'Phương trình mũ và logarit', 'Tìm nghiệm của phương trình mũ hoặc logarit, kiểm tra điều kiện.', 'calculation'],
  ['math.log.inequality', 'Bất phương trình mũ và logarit', 'Giải tập nghiệm có xét tính đơn điệu của cơ số.', 'calculation reasoning'],
  ['math.log.growth', 'Tăng trưởng, lãi kép và phân rã', 'Mô hình hàm mũ theo thời gian, không phải biến đổi logarit thuần túy.', 'formula reasoning'],
]);
group('Toán', 'math-11-1 math-11-2 math-11-3', [
  ['math.trig.equation', 'Phương trình lượng giác', 'Nghiệm của sin, cos, tan; nghiệm trên khoảng.', 'calculation'],
  ['math.sequence.progression', 'Cấp số cộng, cấp số nhân', 'Số hạng, công sai, công bội và tổng dãy.', 'formula calculation'],
  ['math.limit.continuity', 'Giới hạn và tính liên tục', 'Giới hạn dãy, hàm số; điều kiện liên tục tại điểm.', 'calculation reasoning'],
]);
group('Toán', 'math-12-3', [
  ['math.integral.antiderivative', 'Tìm nguyên hàm', 'Họ nguyên hàm hoặc nguyên hàm thỏa điều kiện ban đầu.', 'formula calculation'],
  ['math.integral.definite', 'Tính tích phân xác định', 'Giá trị tích phân bằng đổi biến, từng phần hoặc tính chất.', 'calculation'],
  ['math.integral.area', 'Diện tích hình phẳng', 'Diện tích giữa các đồ thị và trục, cần xét dấu hoặc điểm giao.', 'formula reasoning'],
  ['math.integral.volume', 'Thể tích bằng tích phân', 'Thể tích vật thể hoặc khối tròn xoay từ thiết diện.', 'formula reasoning'],
  ['math.integral.motion', 'Chuyển động bằng tích phân', 'Liên hệ gia tốc, vận tốc, quãng đường và độ dịch chuyển.', 'formula reasoning'],
]);
group('Toán', 'math-10-5 math-10-6 math-12-2 math-12-4', [
  ['math.vector.coordinates', 'Phép toán vectơ và tọa độ', 'Tổng hiệu vectơ, tích vô hướng, độ dài và tọa độ điểm.', 'formula calculation'],
  ['math.geometry.line', 'Phương trình đường thẳng', 'Vectơ chỉ phương, tham số, chính tắc và quan hệ giữa đường thẳng.', 'formula reasoning'],
  ['math.geometry.plane', 'Phương trình mặt phẳng', 'Vectơ pháp tuyến và mặt phẳng thỏa điều kiện hình học.', 'formula reasoning'],
  ['math.geometry.sphere', 'Phương trình mặt cầu', 'Tâm, bán kính, tiếp xúc và giao với đường hoặc mặt phẳng.', 'formula reasoning'],
  ['math.geometry.distance', 'Khoảng cách trong tọa độ', 'Khoảng cách điểm đến đường, mặt phẳng và giữa các đối tượng.', 'formula calculation'],
  ['math.geometry.angle', 'Góc trong tọa độ', 'Góc hai đường, hai mặt phẳng, đường và mặt qua tích vô hướng.', 'formula calculation'],
]);
group('Toán', 'math-9-5 math-9-6 math-9-7 math-10-4 math-11-6 math-11-7', [
  ['math.geometry.volume_synthetic', 'Thể tích khối hình học', 'Thể tích chóp, lăng trụ, nón, trụ, cầu bằng hình học không gian.', 'formula reasoning'],
  ['math.geometry.round_volume', 'Thể tích hình trụ, hình nón, hình cầu', 'Chỉ tính thể tích khối tròn ở lớp 9; không gán hình lập phương vào nhóm này.', 'formula calculation'],
  ['math.geometry.metric_synthetic', 'Quan hệ vuông góc, góc và khoảng cách hình học', 'Lập luận hình học thuần túy; không giả định đã có tọa độ.', 'reasoning'],
]);
group('Toán', 'math-9-8 math-10-8 math-11-8 math-12-5', [
  ['math.statistics.central', 'Số trung bình, trung vị, tứ phân vị', 'Đặc trưng xu thế trung tâm của mẫu thường hoặc mẫu ghép nhóm.', 'formula calculation'],
  ['math.statistics.spread', 'Phương sai và độ lệch chuẩn', 'Độ phân tán, khoảng biến thiên, khoảng tứ phân vị.', 'formula calculation'],
]);
group('Toán', 'math-9-9 math-10-7 math-10-9 math-11-9 math-12-6', [
  ['math.counting.combination', 'Hoán vị, chỉnh hợp, tổ hợp', 'Đếm cách chọn hoặc sắp xếp, chưa có yêu cầu xác suất.', 'formula reasoning'],
  ['math.probability.classical', 'Xác suất cổ điển', 'Đếm biến cố và không gian mẫu đồng khả năng.', 'calculation reasoning'],
  ['math.probability.independent', 'Biến cố độc lập và xác suất hợp', 'Quy tắc cộng, nhân và biến cố đối, không có điều kiện đã biết.', 'formula reasoning'],
  ['math.probability.conditional', 'Xác suất có điều kiện', 'P(A|B), xác suất toàn phần; biết thêm thông tin biến cố.', 'formula reasoning'],
  ['math.probability.bayes', 'Công thức Bayes', 'Đảo chiều xác suất điều kiện để truy nguyên nhóm hoặc nguyên nhân.', 'formula reasoning'],
]);

group('Vật lý', 'physics-12-2', [
  ['physics.gas.isothermal', 'Biến đổi đẳng nhiệt', 'Nhiệt độ không đổi, định luật Boyle pV không đổi.', 'formula calculation'],
  ['physics.gas.isobaric', 'Biến đổi đẳng áp', 'Áp suất không đổi, V/T không đổi, nhiệt độ theo kelvin.', 'formula calculation'],
  ['physics.gas.isochoric', 'Biến đổi đẳng tích', 'Thể tích không đổi, p/T không đổi.', 'formula calculation'],
  ['physics.gas.state', 'Phương trình trạng thái khí lí tưởng', 'pV/T hoặc pV=nRT khi nhiều đại lượng cùng biến đổi.', 'formula calculation'],
  ['physics.gas.diagram', 'Đồ thị quá trình biến đổi khí', 'Đọc hoặc đổi đồ thị p-V, p-T, V-T, chu trình.', 'graph'],
  ['physics.gas.kinetic', 'Mô hình động học phân tử', 'Động năng trung bình, vận tốc phân tử, áp suất vi mô.', 'concepts formula'],
]);
group('Vật lý', 'physics-12-1', [
  ['physics.heat.calorimetry', 'Cân bằng nhiệt', 'Q=mcΔT, nhiệt nóng chảy hoặc hóa hơi trong trao đổi nhiệt.', 'formula calculation'],
  ['physics.heat.first_law', 'Nguyên lí I nhiệt động lực học', 'Độ biến thiên nội năng từ nhiệt lượng và công, xét quy ước dấu.', 'formula reasoning'],
  ['physics.heat.phase', 'Sự chuyển thể và đồ thị nhiệt', 'Nóng chảy, đông đặc, sôi và đường biểu diễn nhiệt độ.', 'concepts graph'],
]);
group('Vật lý', 'physics-11-1', [
  ['physics.oscillation.equation', 'Phương trình dao động điều hòa', 'Pha, li độ, vận tốc, gia tốc tại thời điểm.', 'formula calculation'],
  ['physics.oscillation.time', 'Thời gian và quãng đường dao động', 'Khoảng thời gian, số lần qua vị trí, quãng đường trong chu kì.', 'reasoning'],
  ['physics.oscillation.energy', 'Năng lượng dao động', 'Cơ năng, động năng và thế năng của con lắc.', 'formula calculation'],
  ['physics.oscillation.graph', 'Đồ thị dao động', 'Đọc x-t, v-t, a-t và quan hệ pha từ hình.', 'graph'],
  ['physics.oscillation.resonance', 'Tắt dần, cưỡng bức và cộng hưởng', 'Điều kiện cộng hưởng, lực cản, duy trì dao động.', 'concepts'],
]);
group('Vật lý', 'physics-11-2', [
  ['physics.wave.travel', 'Sóng truyền và độ lệch pha', 'Bước sóng, vận tốc truyền, phương trình và chênh lệch pha.', 'formula calculation'],
  ['physics.wave.interference', 'Giao thoa sóng', 'Cực đại, cực tiểu và số điểm giao thoa từ hai nguồn.', 'formula reasoning'],
  ['physics.wave.standing', 'Sóng dừng', 'Nút, bụng, số bó sóng và điều kiện hai đầu dây.', 'formula reasoning'],
  ['physics.wave.sound', 'Cường độ và mức cường độ âm', 'Quan hệ năng lượng âm, khoảng cách và mức decibel.', 'formula calculation'],
  ['physics.wave.optical_interference', 'Giao thoa ánh sáng', 'Khoảng vân, vị trí vân sáng tối, thí nghiệm Young.', 'formula reasoning'],
  ['physics.wave.spectrum', 'Phổ và sóng điện từ', 'Đặc điểm quang phổ, thang sóng điện từ và ứng dụng.', 'concepts'],
]);
group('Vật lý', 'physics-9-3 physics-11-4', [
  ['physics.circuit.ohm', 'Mạch điện một chiều và định luật Ohm', 'Điện trở tương đương, dòng điện và điện áp mạch nối tiếp song song.', 'formula calculation'],
  ['physics.circuit.source', 'Nguồn điện và toàn mạch', 'Suất điện động, điện trở trong, định luật Ohm cho toàn mạch.', 'formula reasoning'],
  ['physics.circuit.power', 'Công suất và điện năng', 'Công, hiệu suất nguồn, nhiệt Joule và điện năng tiêu thụ.', 'formula calculation'],
]);
group('Vật lý', 'physics-11-3', [
  ['physics.field.coulomb', 'Lực Coulomb và điện trường', 'Lực tương tác điện tích và tổng hợp cường độ điện trường.', 'formula reasoning'],
  ['physics.field.potential', 'Điện thế, hiệu điện thế và công', 'Công lực điện và chuyển động điện tích trong điện trường.', 'formula calculation'],
  ['physics.field.capacitor', 'Tụ điện', 'Điện dung, điện tích, điện áp và năng lượng tụ.', 'formula calculation'],
]);
group('Vật lý', 'physics-9-4 physics-12-3', [
  ['physics.magnet.force', 'Lực từ lên dây dẫn và hạt mang điện', 'Chiều và độ lớn lực từ, lực Lorentz và chuyển động hạt.', 'formula reasoning'],
  ['physics.magnet.flux', 'Từ thông và cảm ứng điện từ', 'Faraday, Lenz, chiều dòng cảm ứng, suất điện động cảm ứng.', 'formula reasoning'],
  ['physics.ac.instantaneous', 'Đại lượng của dòng điện xoay chiều', 'Giá trị tức thời, hiệu dụng, tần số, máy phát; không bao gồm mạch RLC cũ.', 'formula calculation'],
  ['physics.transformer', 'Máy biến áp', 'Tỉ số vòng dây, điện áp, dòng điện và ứng dụng biến áp.', 'formula calculation'],
]);
group('Vật lý', 'physics-12-4', [
  ['physics.nucleus.structure', 'Cấu tạo và năng lượng liên kết hạt nhân', 'Số proton neutron, độ hụt khối và năng lượng liên kết riêng.', 'formula calculation'],
  ['physics.nucleus.reaction', 'Bảo toàn trong phản ứng hạt nhân', 'Bảo toàn số khối, điện tích, năng lượng và động lượng.', 'formula reasoning'],
  ['physics.nucleus.decay', 'Định luật phóng xạ', 'Chu kì bán rã, số hạt, khối lượng còn lại và độ phóng xạ.', 'formula calculation'],
]);

group('Hóa học', 'chemistry-9-3 chemistry-12-1', [
  ['chem.ester.identify', 'Nhận dạng và danh pháp ester', 'Cấu tạo, công thức, đồng phân và tên ester.', 'concepts calculation'],
  ['chem.ester.hydrolysis', 'Thủy phân, xà phòng hóa ester đơn chất', 'Một ester, lượng kiềm, alcohol, muối; không trộn nhiều ester.', 'formula calculation'],
  ['chem.ester.mixture', 'Hỗn hợp ester và chất béo', 'Hỗn hợp nhiều ester hoặc lipid với hệ phương trình, bảo toàn khối lượng.', 'reasoning'],
  ['chem.lipid.properties', 'Tính chất lipid và chất giặt rửa', 'Chất béo, hydrogen hóa, xà phòng, chất giặt rửa tổng hợp.', 'concepts'],
]);
group('Hóa học', 'chemistry-9-3 chemistry-12-2', [
  ['chem.carb.identify', 'Nhận biết và tính chất carbohydrate', 'Glucose, fructose, saccharose, maltose, tinh bột và cellulose.', 'concepts'],
  ['chem.carb.silver', 'Carbohydrate và phản ứng tráng bạc', 'Tính lượng Ag từ đường đơn hoặc sau thủy phân.', 'formula calculation'],
  ['chem.carb.fermentation', 'Lên men và thủy phân carbohydrate', 'Hiệu suất chuyển hóa tinh bột, glucose thành ethanol, CO2.', 'formula reasoning'],
]);
group('Hóa học', 'chemistry-12-3', [
  ['chem.amine.structure', 'Cấu tạo và tính base của amine', 'Đồng phân, danh pháp, tính base và phản ứng của amine.', 'concepts calculation'],
  ['chem.amino.acidbase', 'Amino acid phản ứng acid–base', 'Muối với HCl, NaOH, số nhóm chức, bảo toàn khối lượng.', 'formula reasoning'],
  ['chem.peptide.hydrolysis', 'Thủy phân peptide', 'Số liên kết peptide, amino acid, phản ứng với acid hoặc kiềm.', 'formula reasoning'],
  ['chem.protein.properties', 'Tính chất peptide và protein', 'Phản ứng màu biuret, đông tụ, cấu trúc và vai trò.', 'concepts'],
]);
group('Hóa học', 'chemistry-9-4 chemistry-12-4', [
  ['chem.polymer.classify', 'Nhận diện polymer và vật liệu', 'Monomer, mắt xích, loại tơ, chất dẻo và cao su.', 'concepts'],
  ['chem.polymer.reaction', 'Trùng hợp, trùng ngưng và hệ số polymer hóa', 'Phương trình tổng hợp, khối lượng mắt xích và hệ số polymer hóa.', 'formula calculation'],
]);
group('Hóa học', 'chemistry-12-5', [
  ['chem.cell.potential', 'Pin điện và thế điện cực', 'Anode, cathode, chiều electron và suất điện động pin.', 'concepts formula'],
  ['chem.electrolysis.single', 'Điện phân một chất', 'Sản phẩm ở điện cực và định luật Faraday cho một chất điện phân.', 'formula calculation'],
  ['chem.electrolysis.mixture', 'Điện phân hỗn hợp, nhiều giai đoạn', 'Thứ tự phóng điện, biến đổi dung dịch và mốc thời gian điện phân.', 'reasoning'],
]);
group('Hóa học', 'chemistry-9-1 chemistry-12-6 chemistry-12-7 chemistry-12-8', [
  ['chem.metal.properties', 'Nhận biết kim loại và tính chất vật lí', 'Thể rắn lỏng, thủy ngân Hg, dẫn điện dẫn nhiệt, tính dẻo và ánh kim; không phải ăn mòn.', 'concepts'],
  ['chem.metal.group_identify', 'Nhận biết kim loại kiềm, kiềm thổ và nhóm nguyên tố', 'Na K Li thuộc kim loại kiềm; Ca Mg Ba thuộc kiềm thổ; nhận diện nhóm từ tên hoặc kí hiệu.', 'concepts'],
  ['chem.metal.displacement', 'Kim loại tác dụng dung dịch muối', 'Dãy hoạt động, tăng giảm khối lượng và kim loại đẩy nhau khỏi muối.', 'formula reasoning'],
  ['chem.metal.acid_nonoxidizing', 'Kim loại với acid không oxi hóa', 'HCl hoặc H2SO4 loãng, khí H2, muối và bảo toàn electron.', 'formula calculation'],
  ['chem.metal.acid_oxidizing', 'Kim loại với acid oxi hóa', 'HNO3 hoặc H2SO4 đặc, nhiều sản phẩm khử; bảo toàn electron.', 'reasoning'],
  ['chem.metal.corrosion', 'Ăn mòn và điều chế kim loại', 'Ăn mòn hóa học, điện hóa, nhiệt luyện, thủy luyện và bảo vệ kim loại.', 'concepts'],
  ['chem.ion.precipitation', 'Kết tủa và chất lưỡng tính', 'Al(OH)3, Zn(OH)2, lượng kết tủa theo acid hoặc kiềm, hòa tan kết tủa.', 'reasoning graph'],
  ['chem.water.hardness', 'Nước cứng và xử lí nước', 'Phân loại nước cứng, ion Ca Mg và phương pháp làm mềm.', 'concepts calculation'],
  ['chem.complex.ligand', 'Phức chất và ion kim loại chuyển tiếp', 'Phối tử, màu ion, phản ứng tạo phức và nhận biết.', 'concepts'],
]);
group('Hóa học', 'chemistry-10-1 chemistry-10-2 chemistry-10-3', [
  ['chem.atom.configuration', 'Cấu tạo nguyên tử và cấu hình electron', 'Đồng vị, số hạt, cấu hình electron, vị trí nguyên tố và xu hướng tuần hoàn.', 'concepts calculation'],
  ['chem.bond.structure', 'Liên kết hóa học và cấu trúc', 'Liên kết ion, cộng hóa trị, độ phân cực và tương tác liên phân tử.', 'concepts'],
]);
group('Hóa học', 'chemistry-10-4 chemistry-10-5 chemistry-10-6 chemistry-11-1', [
  ['chem.redox.balance', 'Cân bằng phản ứng oxi hóa–khử', 'Số oxi hóa, chất oxi hóa, chất khử và cân bằng electron.', 'procedure calculation'],
  ['chem.thermo.enthalpy', 'Nhiệt phản ứng và biến thiên enthalpy', 'Nhiệt tạo thành, năng lượng liên kết, phản ứng tỏa hoặc thu nhiệt.', 'formula calculation'],
  ['chem.kinetics.rate', 'Tốc độ phản ứng', 'Ảnh hưởng nồng độ, nhiệt độ, diện tích, chất xúc tác; biểu thức tốc độ.', 'concepts formula'],
  ['chem.equilibrium.shift', 'Chuyển dịch cân bằng', 'Le Chatelier, hằng số cân bằng, ảnh hưởng áp suất và nhiệt độ.', 'concepts calculation'],
  ['chem.acidbase.ph', 'pH và cân bằng acid–base', 'H+, OH-, Ka Kb, pha trộn acid base, chuẩn độ.', 'formula reasoning'],
]);
group('Hóa học', 'chemistry-9-2 chemistry-11-3 chemistry-11-4 chemistry-11-5 chemistry-11-6', [
  ['chem.organic.formula', 'Xác định công thức hợp chất hữu cơ', 'Đốt cháy, phân tích nguyên tố, phổ khối và công thức phân tử.', 'calculation reasoning'],
  ['chem.hydrocarbon.reaction', 'Phản ứng của hydrocarbon', 'Alkane alkene alkyne arene, cộng thế, đốt cháy và bromine.', 'concepts calculation'],
  ['chem.alcohol.phenol', 'Alcohol và phenol', 'Đặc điểm nhóm OH, phản ứng với Na, NaOH, tách nước và oxi hóa.', 'concepts calculation'],
  ['chem.carbonyl.acid', 'Hợp chất carbonyl và carboxylic acid', 'Aldehyde ketone acid: tính chất, tráng bạc, trung hòa và điều chế.', 'concepts calculation'],
]);
group('Hóa học', subjectChapters('Hóa học'), [
  ['chem.experiment.identification', 'Nhận biết bằng thí nghiệm', 'Phân biệt chất bằng thuốc thử, hiện tượng, trình tự thao tác; không chỉ tính toán.', 'experiment procedure'],
  ['chem.solubility.crystallization', 'Độ tan và kết tinh', 'Dung dịch bão hòa, làm lạnh hoặc bay hơi, tinh thể ngậm nước, cân bằng chất tan và nước.', 'formula reasoning'],
]);

group('Sinh học', 'biology-9-1 biology-12-1', [
  ['bio.dna.structure_count', 'Cấu trúc DNA và số nucleotide', 'Chiều dài, số liên kết hydrogen, số nucleotide theo nguyên tắc bổ sung.', 'formula calculation'],
  ['bio.dna.replication', 'Nhân đôi DNA', 'Số lần nhân đôi, mạch mới, nucleotide môi trường và nguyên tắc bán bảo tồn.', 'formula calculation'],
  ['bio.gene.transcription', 'Phiên mã', 'mRNA, chiều đọc mạch khuôn, nucleotide và số lần phiên mã.', 'formula calculation'],
  ['bio.gene.translation', 'Dịch mã', 'Codon, amino acid, bộ ba mở đầu kết thúc, chuỗi polypeptide.', 'formula calculation'],
  ['bio.gene.regulation', 'Điều hòa biểu hiện gene', 'Operon lac, promoter operator, protein ức chế và ảnh hưởng lactose.', 'concepts reasoning'],
  ['bio.gene.mutation', 'Đột biến gene', 'Thay, thêm, mất cặp nucleotide; tác động lên bộ ba và protein.', 'reasoning calculation'],
]);
group('Sinh học', 'biology-9-1 biology-10-5 biology-12-2', [
  ['bio.division.mitosis', 'Nguyên phân', 'Số tế bào, nhiễm sắc thể đơn kép, tâm động theo kì nguyên phân.', 'formula calculation'],
  ['bio.division.meiosis', 'Giảm phân và hình thành giao tử', 'Số loại giao tử, phân li nhiễm sắc thể và trao đổi chéo trong giảm phân.', 'reasoning calculation'],
  ['bio.chromosome.aberration', 'Đột biến cấu trúc nhiễm sắc thể', 'Mất, lặp, đảo đoạn, chuyển đoạn và hậu quả.', 'concepts reasoning'],
  ['bio.chromosome.ploidy', 'Đột biến số lượng nhiễm sắc thể', 'Lệch bội, đa bội, giao tử không phân li và số NST.', 'formula reasoning'],
]);
group('Sinh học', 'biology-9-1 biology-12-3', [
  ['bio.inheritance.monohybrid', 'Lai một cặp tính trạng', 'Một locus, trội lặn, lai phân tích, kiểu gene và tỉ lệ kiểu hình.', 'formula reasoning'],
  ['bio.inheritance.independent', 'Di truyền phân li độc lập', 'Nhiều locus nằm trên các cặp NST khác nhau, nhân xác suất các tính trạng.', 'formula reasoning'],
  ['bio.inheritance.linkage', 'Liên kết gene hoàn toàn', 'Các gene cùng NST không có hoán vị, xác định pha liên kết.', 'reasoning calculation'],
  ['bio.inheritance.recombination', 'Hoán vị gene và bản đồ di truyền', 'Tần số hoán vị, giao tử liên kết hoán vị và khoảng cách gene.', 'reasoning calculation'],
  ['bio.inheritance.sex_linked', 'Di truyền liên kết giới tính', 'Gene trên X hoặc Y, lai thuận nghịch, khác biệt theo giới.', 'reasoning calculation'],
  ['bio.inheritance.interaction', 'Tương tác gene và tính trạng đa gene', 'Nhiều locus cùng quy định một tính trạng, bổ sung, át chế và cộng gộp.', 'reasoning calculation'],
  ['bio.inheritance.cytoplasmic', 'Di truyền ngoài nhân', 'Gene ti thể, lục lạp, ảnh hưởng dòng mẹ và lai thuận nghịch.', 'concepts reasoning'],
]);
group('Sinh học', 'biology-12-4', [
  ['bio.population.hardy_weinberg', 'Quần thể ngẫu phối và Hardy–Weinberg', 'Tần số allele, tần số kiểu gene, cân bằng p²+2pq+q².', 'formula calculation'],
  ['bio.population.selfing', 'Quần thể tự thụ phấn hoặc giao phối gần', 'Biến đổi dị hợp và đồng hợp qua các thế hệ tự phối.', 'formula calculation'],
]);
group('Sinh học', 'biology-9-2 biology-12-5', [
  ['bio.human.pedigree', 'Phả hệ và xác suất di truyền người', 'Suy ra quy luật di truyền từ phả hệ và xác suất con mắc bệnh.', 'reasoning'],
  ['bio.biotech.application', 'Công nghệ gene, tế bào và chọn giống', 'DNA tái tổ hợp, chuyển gene, nuôi cấy mô, lai tế bào và nhân bản.', 'procedure concepts'],
]);
group('Sinh học', 'biology-9-3 biology-12-6', [
  ['bio.evolution.evidence', 'Bằng chứng tiến hóa', 'Cơ quan tương đồng tương tự, phôi sinh học, hóa thạch và phân tử.', 'concepts evidence'],
  ['bio.evolution.factors', 'Nhân tố tiến hóa và biến đổi tần số allele', 'Chọn lọc tự nhiên, phiêu bạt, đột biến, di nhập gene, giao phối.', 'reasoning calculation'],
  ['bio.evolution.speciation', 'Hình thành loài và cách li', 'Cách li sinh sản, địa lí, sinh thái, đa bội và hình thành loài.', 'concepts reasoning'],
]);
group('Sinh học', 'biology-9-4 biology-12-7', [
  ['bio.ecology.population', 'Quần thể và tăng trưởng', 'Mật độ, kích thước, nhóm tuổi, kiểu phân bố và tăng trưởng quần thể.', 'graph calculation'],
  ['bio.ecology.interaction', 'Quan hệ sinh thái trong quần xã', 'Cộng sinh, hợp tác, kí sinh, cạnh tranh, vật ăn thịt con mồi.', 'concepts'],
  ['bio.ecology.food_web', 'Chuỗi, lưới thức ăn và bậc dinh dưỡng', 'Đếm chuỗi thức ăn, xác định bậc dinh dưỡng và quan hệ trong lưới.', 'graph reasoning'],
  ['bio.ecology.energy', 'Dòng năng lượng và hiệu suất sinh thái', 'Truyền năng lượng, sinh khối và hiệu suất giữa bậc dinh dưỡng.', 'formula calculation'],
  ['bio.ecology.succession', 'Diễn thế, chu trình và bảo vệ môi trường', 'Diễn thế sinh thái, chu trình vật chất, bảo tồn và phát triển bền vững.', 'concepts reasoning'],
]);
group('Sinh học', 'biology-10-2 biology-10-3 biology-10-4', [
  ['bio.cell.molecules', 'Phân tử sinh học', 'Carbohydrate lipid protein nucleic acid, cấu trúc và chức năng.', 'concepts'],
  ['bio.cell.organelles', 'Bào quan và cấu trúc tế bào', 'Tế bào nhân sơ nhân thực, màng, nhân, ribosome và chức năng bào quan.', 'concepts'],
  ['bio.cell.transport', 'Vận chuyển qua màng', 'Thẩm thấu, khuếch tán, vận chuyển chủ động, nhập bào xuất bào.', 'concepts experiment'],
  ['bio.cell.metabolism', 'Enzyme, quang hợp và hô hấp tế bào', 'Điều kiện enzyme, ATP, chuyển hóa năng lượng ở cấp tế bào.', 'concepts calculation'],
]);
group('Sinh học', 'biology-10-6 biology-10-7', [
  ['bio.microbe.growth', 'Sinh trưởng vi sinh vật', 'Thời gian thế hệ, số lượng tế bào và các pha sinh trưởng.', 'formula calculation'],
  ['bio.virus.replication', 'Virus và chu trình nhân lên', 'Cấu trúc virus, xâm nhập nhân lên, bệnh truyền nhiễm và phòng bệnh.', 'concepts procedure'],
]);
group('Sinh học', 'biology-11-1 biology-11-2 biology-11-3 biology-11-4 biology-11-5', [
  ['bio.plant.nutrition', 'Trao đổi chất và năng lượng ở thực vật', 'Nước khoáng, quang hợp, hô hấp thực vật và vận chuyển chất.', 'concepts experiment'],
  ['bio.animal.nutrition', 'Trao đổi chất và cân bằng nội môi ở động vật', 'Tiêu hóa, hô hấp, tuần hoàn, bài tiết và cân bằng nội môi.', 'concepts reasoning'],
  ['bio.organism.response', 'Cảm ứng ở sinh vật', 'Hướng động, ứng động, phản xạ, thần kinh và tập tính.', 'concepts'],
  ['bio.organism.development', 'Sinh trưởng và phát triển', 'Hormone, điều kiện môi trường, biến thái và phát triển cơ thể.', 'concepts experiment'],
  ['bio.organism.reproduction', 'Sinh sản ở sinh vật', 'Vô tính hữu tính, thụ phấn thụ tinh và điều hòa sinh sản.', 'concepts procedure'],
]);

const englishChapters = index => ['9', '10', '11', '12'].map(grade => `english-${grade}-${index}`);
group('Tiếng Anh', englishChapters(1), [
  ['eng.phonetics.pronunciation', 'Phát âm phần gạch chân', 'Pronunciation, underlined part differs from the other three; different sound, ed s es endings. Chọn từ có âm khác, giữ phần gạch chân.', 'vocabulary'],
  ['eng.phonetics.stress', 'Trọng âm từ', 'Primary stress, position of stress; khác vị trí trọng âm chính, không phải phát âm phần gạch chân.', 'vocabulary'],
]);
group('Tiếng Anh', englishChapters(2), [
  ['eng.vocabulary.synonym', 'Từ đồng nghĩa trong ngữ cảnh', 'CLOSEST in meaning, nghĩa gần nhất của từ được chỉ định.', 'vocabulary'],
  ['eng.vocabulary.antonym', 'Từ trái nghĩa trong ngữ cảnh', 'OPPOSITE in meaning, không nhầm với đồng nghĩa.', 'vocabulary'],
  ['eng.vocabulary.collocation', 'Cụm từ và kết hợp từ', 'Collocation, phrasal verb, idiom và chọn từ theo ngữ cảnh.', 'vocabulary'],
  ['eng.vocabulary.word_form', 'Từ loại và cấu tạo từ', 'Dạng danh từ động từ tính từ trạng từ, tiền tố hậu tố.', 'vocabulary grammar'],
]);
group('Tiếng Anh', englishChapters(3), [
  ['eng.grammar.tense', 'Thì và sự phối hợp thì', 'Thời gian, thời thể, hoàn thành và trình tự hành động.', 'grammar'],
  ['eng.grammar.voice', 'Câu bị động', 'Chuyển hoặc nhận diện passive voice.', 'grammar'],
  ['eng.grammar.conditional', 'Câu điều kiện và điều ước', 'If, unless, wish, hỗn hợp và đảo ngữ điều kiện.', 'grammar'],
  ['eng.grammar.relative', 'Mệnh đề quan hệ', 'Đại từ quan hệ và rút gọn mệnh đề quan hệ.', 'grammar'],
  ['eng.grammar.nonfinite', 'Danh động từ và động từ nguyên mẫu', 'Gerund, infinitive, phân từ và bổ ngữ của động từ.', 'grammar'],
  ['eng.grammar.comparison', 'So sánh', 'So sánh hơn, nhất, bằng và so sánh kép.', 'grammar'],
  ['eng.grammar.agreement', 'Hòa hợp chủ ngữ–động từ', 'Số ít số nhiều và cấu trúc chủ ngữ đặc biệt.', 'grammar'],
  ['eng.grammar.article_preposition', 'Mạo từ và giới từ', 'a an the, giới từ thời gian nơi chốn và cấu trúc đi kèm.', 'grammar'],
  ['eng.grammar.conjunction', 'Liên từ và quan hệ giữa mệnh đề', 'Nguyên nhân kết quả, nhượng bộ, mục đích và tương phản.', 'grammar reasoning'],
  ['eng.grammar.modal', 'Động từ khuyết thiếu', 'Khả năng, nghĩa vụ, suy đoán và modal perfect.', 'grammar'],
  ['eng.grammar.reported', 'Câu tường thuật', 'Lùi thì, đổi ngôi, câu hỏi và mệnh lệnh gián tiếp.', 'grammar'],
  ['eng.grammar.tag_inversion', 'Câu hỏi đuôi và đảo ngữ', 'Tag question, đảo ngữ phủ định và nhấn mạnh.', 'grammar'],
]);
group('Tiếng Anh', englishChapters(4), [
  ['eng.reading.main_idea', 'Đọc hiểu ý chính và tiêu đề', 'Main idea, best title, purpose of passage.', 'reading'],
  ['eng.reading.detail', 'Đọc hiểu thông tin cụ thể', 'Chi tiết được nêu trực tiếp, TRUE NOT TRUE EXCEPT.', 'reading'],
  ['eng.reading.inference', 'Đọc hiểu suy luận', 'Infer, imply, thái độ tác giả và ý ngầm.', 'reading reasoning'],
  ['eng.reading.reference', 'Đại từ quy chiếu', 'Từ it they this that thay thế đối tượng nào trong đoạn.', 'reading'],
  ['eng.reading.word_meaning', 'Nghĩa từ trong bài đọc', 'Đoán nghĩa dựa ngữ cảnh một đoạn văn, không chỉ từ vựng rời.', 'reading vocabulary'],
  ['eng.reading.cloze', 'Điền khuyết đoạn văn', 'Chọn từ trong passage có chỗ trống, cần giữ toàn bộ ngữ cảnh.', 'reading grammar vocabulary'],
]);
group('Tiếng Anh', englishChapters(5), [
  ['eng.writing.paraphrase', 'Chọn câu đồng nghĩa', 'Sentence closest in meaning, viết lại một câu.', 'grammar communication'],
  ['eng.writing.combine', 'Kết hợp hai câu', 'Best combines each pair of sentences.', 'grammar communication'],
  ['eng.writing.error', 'Tìm lỗi sai', 'Identify underlined part that needs correction; giữ đúng phần gạch chân.', 'grammar'],
]);
group('Tiếng Anh', englishChapters(7), [
  ['eng.communication.response', 'Đáp lời trong hội thoại', 'Chọn phản hồi phù hợp lời mời, cảm ơn, xin lỗi hoặc đề nghị.', 'communication'],
]);

group('Lịch sử', subjectChapters('Lịch sử'), [
  ['history.event.identify', 'Nhận diện sự kiện, nhân vật và văn kiện', 'Xác định đúng sự kiện, người, mốc thời gian hoặc văn kiện.', 'concepts'],
  ['history.chronology.order', 'Sắp xếp tiến trình lịch sử', 'Thứ tự trước sau và các giai đoạn; không chỉ nhớ một mốc.', 'evidence reasoning'],
  ['history.context.cause', 'Bối cảnh và nguyên nhân', 'Nguyên nhân sâu xa, trực tiếp, chủ quan, khách quan của sự kiện.', 'evidence reasoning'],
  ['history.event.result', 'Kết quả của sự kiện', 'Thành quả và kết cục trực tiếp, phân biệt ý nghĩa dài hạn.', 'concepts evidence'],
  ['history.event.significance', 'Ý nghĩa và tác động lịch sử', 'Vai trò, ảnh hưởng, bước ngoặt và hệ quả lâu dài.', 'evidence reasoning'],
  ['history.strategy.policy', 'Đường lối, mục tiêu và nhiệm vụ', 'Chủ trương chiến lược, sách lược, lực lượng và phương thức đấu tranh.', 'evidence reasoning'],
  ['history.comparison', 'So sánh các sự kiện và giai đoạn', 'Điểm giống khác, yếu tố mới giữa ít nhất hai đối tượng.', 'reasoning'],
  ['history.source.interpret', 'Phân tích tư liệu lịch sử', 'Rút kết luận từ trích đoạn, hình, bản đồ, số liệu hoặc văn kiện đi kèm.', 'evidence'],
  ['history.lesson.application', 'Bài học và vận dụng lịch sử', 'Liên hệ, bài học kinh nghiệm và vận dụng vào tình huống mới.', 'reasoning'],
]);
group('Địa lí', subjectChapters('Địa lí'), [
  ['geo.data.structure', 'Tính tỉ trọng và cơ cấu', 'Giá trị bộ phận chia tổng, chuyển đơn vị phần trăm.', 'formula calculation'],
  ['geo.data.growth', 'Tính tốc độ tăng trưởng', 'Lấy năm gốc 100%, phân biệt tốc độ với mức tăng tuyệt đối.', 'formula calculation'],
  ['geo.data.density', 'Tính mật độ dân số', 'Dân số chia diện tích, đổi đơn vị phù hợp.', 'formula calculation'],
  ['geo.data.productivity', 'Tính năng suất và bình quân', 'Sản lượng chia diện tích hoặc dân số; đổi đơn vị.', 'formula calculation'],
  ['geo.chart.select', 'Chọn loại biểu đồ thích hợp', 'Tròn, miền, cột, đường, kết hợp theo cơ cấu, xu thế và số năm.', 'graph'],
  ['geo.chart.interpret', 'Nhận xét bảng số liệu và biểu đồ', 'Đọc xu hướng, so sánh, cực trị; không thay bằng bài chọn biểu đồ.', 'graph reasoning'],
  ['geo.map.locate', 'Đọc bản đồ và Atlat', 'Xác định vị trí, phân bố, đối tượng từ bản đồ/Atlat được cung cấp.', 'graph'],
  ['geo.nature.process', 'Giải thích đặc điểm tự nhiên', 'Quan hệ địa hình khí hậu đất nước sinh vật, nguyên nhân phân hóa.', 'concepts reasoning'],
  ['geo.population.process', 'Dân cư, lao động và đô thị hóa', 'Phân bố, cơ cấu, chuyển dịch dân cư lao động và ảnh hưởng.', 'concepts reasoning'],
  ['geo.economy.distribution', 'Phân bố và phát triển ngành kinh tế', 'Điều kiện, phân bố, chuyển dịch cơ cấu ngành và sản phẩm.', 'concepts reasoning'],
  ['geo.region.advantage', 'Thế mạnh và hạn chế của vùng', 'Lợi thế, khó khăn, giải pháp khai thác lãnh thổ của vùng cụ thể.', 'concepts reasoning'],
  ['geo.environment.solution', 'Tài nguyên, môi trường và phát triển bền vững', 'Vấn đề môi trường, bảo vệ tài nguyên và lựa chọn giải pháp.', 'concepts reasoning'],
]);

// Shared groups above express a subject area. These narrower associations keep
// individual forms out of adjacent, unrelated chapters.
const chapterOverrides = {
  'math.equation.solve': 'math-9-1', 'math.equation.parameter': 'math-9-1 math-9-4 math-10-3',
  'math.inequality.solve': 'math-9-2 math-10-2', 'math.trig.equation': 'math-11-1',
  'math.sequence.progression': 'math-11-2', 'math.limit.continuity': 'math-11-3',
  'math.function.monotonicity': 'math-12-1', 'math.function.extrema': 'math-12-1',
  'math.function.extrema_parameter': 'math-12-1', 'math.function.range_extreme': 'math-12-1',
  'math.function.asymptote': 'math-12-1', 'math.function.graph_match': 'math-12-1',
  'math.function.intersections': 'math-12-1', 'math.optimization.model': 'math-12-1',
  'math.geometry.plane': 'math-12-4', 'math.geometry.sphere': 'math-12-4',
  'math.geometry.volume_synthetic': 'math-11-7', 'math.geometry.round_volume': 'math-9-7',
  'math.geometry.line': 'math-10-6 math-12-4',
  'math.counting.combination': 'math-10-7', 'math.probability.conditional': 'math-12-6', 'math.probability.bayes': 'math-12-6',
  'chem.ester.identify': 'chemistry-12-1', 'chem.ester.hydrolysis': 'chemistry-12-1', 'chem.ester.mixture': 'chemistry-12-1',
  'chem.redox.balance': 'chemistry-10-4', 'chem.thermo.enthalpy': 'chemistry-10-5', 'chem.kinetics.rate': 'chemistry-10-6',
  'chem.equilibrium.shift': 'chemistry-11-1', 'chem.acidbase.ph': 'chemistry-11-1',
  'chem.atom.configuration': 'chemistry-10-1 chemistry-10-2', 'chem.bond.structure': 'chemistry-10-3',
  'chem.metal.corrosion': 'chemistry-9-1 chemistry-12-6', 'chem.water.hardness': 'chemistry-12-7', 'chem.complex.ligand': 'chemistry-12-8',
  'chem.metal.properties': 'chemistry-9-1 chemistry-12-6', 'chem.metal.group_identify': 'chemistry-10-2 chemistry-12-7',
  'chem.organic.formula': 'chemistry-11-3', 'chem.hydrocarbon.reaction': 'chemistry-9-2 chemistry-11-4',
  'chem.alcohol.phenol': 'chemistry-9-3 chemistry-11-5', 'chem.carbonyl.acid': 'chemistry-9-3 chemistry-11-6',
  'bio.gene.regulation': 'biology-12-1', 'bio.division.mitosis': 'biology-9-1 biology-10-5',
  'bio.division.meiosis': 'biology-9-1 biology-10-5', 'bio.chromosome.aberration': 'biology-9-1 biology-12-2',
  'bio.chromosome.ploidy': 'biology-9-1 biology-12-2',
  'bio.inheritance.linkage': 'biology-12-3', 'bio.inheritance.recombination': 'biology-12-3',
  'bio.inheritance.interaction': 'biology-12-3', 'bio.inheritance.cytoplasmic': 'biology-12-3',
  'bio.cell.molecules': 'biology-10-2', 'bio.cell.organelles': 'biology-10-3',
  'bio.cell.transport': 'biology-10-3', 'bio.cell.metabolism': 'biology-10-4',
  'bio.microbe.growth': 'biology-10-6', 'bio.virus.replication': 'biology-10-7',
  'bio.plant.nutrition': 'biology-11-1', 'bio.animal.nutrition': 'biology-11-1', 'bio.organism.response': 'biology-11-2',
  'bio.organism.development': 'biology-11-3', 'bio.organism.reproduction': 'biology-11-4',
};
export const exerciseTypes = Object.freeze(entries.map(entry => chapterOverrides[entry.id]
  ? Object.freeze({ ...entry, chapter_ids: Object.freeze(chapterOverrides[entry.id].split(' ')) }) : entry));
const byId = new Map(exerciseTypes.map(entry => [entry.id, entry]));
export const exerciseType = id => byId.get(id) || null;
export function validExerciseAssignment(item) {
  const type = exerciseType(item?.exercise_type);
  const chapter = curriculumChapter(item?.chapter_id);
  return Boolean(type && chapter && type.subject === chapter.subject && type.chapter_ids.includes(chapter.id) &&
    type.skills.includes(item.skill) && item.exercise_status === 'verified' && item.taxonomy_version === exerciseTaxonomyVersion);
}

const words = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replaceAll('đ', 'd')
  .split(/[^a-z0-9]+/).filter(word => word.length > 1);
const stopwords = new Set(words('và là có các của một những cho từ trong khi thì theo với đến được tại này đó bằng để câu hỏi sau đây nào tính xác định biết tìm bao nhiêu hay hoặc the a an is are of to in and for which following question'));
const documents = exerciseTypes.map(entry => new Set(words(entry.label + ' ' + entry.description).filter(word => !stopwords.has(word))));
const frequencies = new Map();
for (const doc of documents) for (const word of doc) frequencies.set(word, (frequencies.get(word) || 0) + 1);
export function exerciseCandidates({ subject = '', chapter_id = '', text = '', limit = 8 } = {}) {
  const tokens = new Set(words(text));
  // Formula-only questions often have no Vietnamese vocabulary in common with
  // the catalog. These aliases improve candidate recall, never certify a label.
  const mathFamilies = [];
  if (!subject || subject === 'Toán') {
    if (/\\int(?=[^a-z]|$)|∫/iu.test(text)) mathFamilies.push('math.integral.');
    if (/(?:\\(?:log|ln)|\b(?:log|ln))(?=[^a-z]|$)/i.test(text)) mathFamilies.push('math.log.');
    if (/thể tích/i.test(text) && /lập phương|hộp chữ nhật|lăng trụ|hình chóp/i.test(text)) mathFamilies.push('math.geometry.volume_synthetic');
  }
  return exerciseTypes.map((entry, index) => ({ entry, index }))
    .filter(({ entry }) => (!subject || entry.subject === subject) && (!chapter_id || entry.chapter_ids.includes(chapter_id)))
    .map(({ entry, index }) => ({ entry, score: (mathFamilies.some(prefix => entry.id.startsWith(prefix)) ? 30 : 0) +
      [...documents[index]].reduce((score, word) => score +
      (tokens.has(word) ? Math.log(1 + exerciseTypes.length / frequencies.get(word)) : 0), 0) }))
    .filter(item => item.score > 0).sort((a, b) => b.score - a.score || a.entry.id.localeCompare(b.entry.id))
    .slice(0, limit).map(({ entry }) => entry);
}
