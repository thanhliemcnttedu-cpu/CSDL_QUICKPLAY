// Đáp án CHỜ GỬI của học sinh: giữ trong thẻ trình duyệt (sessionStorage, cùng chỗ với danh tính và ảnh chụp đề)
// cho tới khi máy chủ nhận. Mất mạng lâu, máy chủ bận hay em tải lại trang thì đáp án không mất:
// màn làm bài nạp lại các đáp án này và gửi tiếp.
import type { AnswerRecord } from './types';

const key = (pin: string, pid: string) => `quizzi.pending.${pin}.${pid}`;

export function readPending(pin: string, pid: string): AnswerRecord[] {
  try {
    const list = JSON.parse(sessionStorage.getItem(key(pin, pid)) || '[]');
    return Array.isArray(list) ? list.filter((r) => r && typeof r.q_index === 'number') : [];
  } catch {
    return [];
  }
}
function write(pin: string, pid: string, list: AnswerRecord[]) {
  try {
    if (list.length) sessionStorage.setItem(key(pin, pid), JSON.stringify(list));
    else sessionStorage.removeItem(key(pin, pid));
  } catch {
    /* thẻ trình duyệt hết chỗ hoặc chặn bộ nhớ: vẫn gửi ở nền như trước */
  }
}
/** Ghi một đáp án chờ gửi; đáp án mới của cùng một câu thay đáp án cũ. */
export function addPending(pin: string, pid: string, rec: AnswerRecord) {
  write(pin, pid, [...readPending(pin, pid).filter((r) => r.q_index !== rec.q_index), rec]);
}
/** Máy chủ đã nhận (hoặc từ chối hẳn): bỏ khỏi hàng chờ. Không đụng tới đáp án mới hơn của cùng câu. */
export function removePending(pin: string, pid: string, rec: AnswerRecord) {
  write(pin, pid, readPending(pin, pid).filter((r) => !(r.q_index === rec.q_index && r.at === rec.at)));
}
/** Đáp án này còn là bản đang chờ gửi không (em chưa chọn lại đáp án khác cho câu đó). */
export function stillPending(pin: string, pid: string, rec: AnswerRecord): boolean {
  return readPending(pin, pid).some((r) => r.q_index === rec.q_index && r.at === rec.at);
}
/** Tiến độ khi tải lại trang: đáp án máy chủ đã có + đáp án còn chờ gửi (bản chờ gửi là bản em chọn sau cùng). */
export function mergePending(server: AnswerRecord[], pending: AnswerRecord[]): AnswerRecord[] {
  const waiting = new Set(pending.map((r) => r.q_index));
  return [...server.filter((a) => !waiting.has(a.q_index)), ...pending];
}
/** Khoảng chờ trước lần gửi lại thứ `tries` + 1: 2, 4, 8 giây rồi 15 giây một lần cho tới khi gửi được. */
export const retryDelay = (tries: number) => [2000, 4000, 8000][tries] ?? 15000;
