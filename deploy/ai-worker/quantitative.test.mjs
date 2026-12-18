import test from 'node:test';
import assert from 'node:assert/strict';
import { verifyQuantitativeStatement } from './quantitative.mjs';

export const crystallizationText = `Độ tan được cho như sau:
Nhiệt độ (°C) | 20 | 40
Độ tan (g/100g nước) | 21,1 | 32,4
Lấy 1000 gam dung dịch glycine bão hòa ở 40°C, cô đặc để 10% khối lượng nước ban đầu bay hơi,
sau đó làm nguội toàn bộ hỗn hợp xuống 20°C.
Giả thiết nước chỉ bay hơi trong giai đoạn cô đặc; glycine không bay hơi, không bị phân hủy;
tinh thể tách ra không chứa nước và không có hao hụt trong quá trình thu hồi.
a) Nhận định khác.
d) Khối lượng glycine kết tinh thu được trong quá trình trên là 101,28 gam.
(Không làm tròn kết quả trung gian; chỉ làm tròn kết quả cuối cùng đến hàng phần trăm.)`;
const question = text => ({ focus: { statement: 'd', index: 3 }, sources: [{ id: 'I1', kind: 'document', text }] });

test('checks crystallization with exact fractions and rounds only the final result', () => {
  const result = verifyQuantitativeStatement(question(crystallizationText));
  assert.equal(result.status, 'verified');
  assert.equal(result.answer, 'D');
  assert.equal(result.value, '101,28');
  assert.equal(result.method, 'solubility_mass_balance');
});

test('uses the given numbers and claim instead of forcing a stored true answer', () => {
  const changedClaim = verifyQuantitativeStatement(question(crystallizationText.replace('101,28 gam', '110,85 gam')));
  assert.equal(changedClaim.answer, 'S');
  const changedData = verifyQuantitativeStatement(question(crystallizationText.replace('10%', '16%')));
  assert.equal(changedData.answer, 'S');
  assert.equal(changedData.value, '110,85');
});

test('holds conflicting readings of the same numerical data', () => {
  const q = question(crystallizationText);
  q.sources.push({ id: 'V1', kind: 'document', text: crystallizationText.replace('10%', '16%') });
  assert.equal(verifyQuantitativeStatement(q).status, 'conflicting_data');
  q.sources[1].text = crystallizationText.replaceAll(',', '.');
  assert.equal(verifyQuantitativeStatement(q).status, 'verified');
});

test('does not apply a mass-balance recipe to missing or different conditions', () => {
  assert.equal(verifyQuantitativeStatement(question(crystallizationText.replace('không chứa nước', 'có chứa nước'))), null);
  assert.equal(verifyQuantitativeStatement(question(crystallizationText.replace('nước ban đầu bay hơi', 'dung dịch ban đầu bay hơi'))), null);
  assert.equal(verifyQuantitativeStatement({ ...question(crystallizationText), focus: { statement: 'a', index: 0 } }), null);
});
