export const allowedBankBudgetUSD = 1;
const round = value => Math.ceil(Math.max(0, value) * 1e9) / 1e9;
export function remainingBudget(ledger) { return Math.max(0, ledger.limit_usd - ledger.accounted_usd - (ledger.pending?.reserved_usd || 0)); }
export function reserveRequest(ledger, id) {
  if (ledger.pending) throw Error('Đợt trước còn chi phí chưa đối chiếu; chưa gửi thêm yêu cầu trả phí.');
  const remaining = remainingBudget(ledger);
  if (remaining <= 0) throw Object.assign(Error('Đã đạt ngân sách phân loại 1 USD.'), { stopReason: 'budget_limit', status: 402 });
  ledger.pending = { id, reserved_usd: remaining, at: new Date().toISOString() };
  return remaining;
}
export function settleRequest(ledger, id, billing) {
  if (ledger.pending?.id !== id || !Number.isFinite(billing?.accounted_usd) || billing.accounted_usd < 0) throw Error('Không có biên nhận chi phí hợp lệ; giữ nguyên khoản dự phòng.');
  ledger.accounted_usd = round(ledger.accounted_usd + billing.accounted_usd);
  ledger.requests.push({ id, accounted_usd: billing.accounted_usd, usage: billing.usage, uncertain: billing.uncertain,
    at: new Date().toISOString() });
  ledger.balance = billing.balance_after;
  delete ledger.pending;
}
