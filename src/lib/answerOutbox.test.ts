import { beforeEach, describe, expect, it } from 'vitest';
import { addPending, mergePending, readPending, removePending, retryDelay, stillPending } from './answerOutbox';
import type { AnswerRecord } from './types';

const rec = (q_index: number, at: number, score = 10): AnswerRecord =>
  ({ player_id: 'p1', question_id: 'q' + q_index, q_index, answer: { kind: 'choice', option_ids: ['a'] }, correct: true, ratio: 1, score, time_ms: 0, at }) as AnswerRecord;

beforeEach(() => {
  const mem = new Map<string, string>();
  (globalThis as { sessionStorage?: unknown }).sessionStorage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => void mem.set(k, v),
    removeItem: (k: string) => void mem.delete(k),
  };
});

describe('hàng chờ đáp án của học sinh', () => {
  it('giữ đáp án tới khi máy chủ nhận, tách theo phòng và học sinh', () => {
    addPending('111111', 'p1', rec(5, 100));
    addPending('111111', 'p1', rec(6, 200));
    expect(readPending('111111', 'p1').map((r) => r.q_index)).toEqual([5, 6]);
    expect(readPending('111111', 'p2')).toEqual([]);
    expect(readPending('222222', 'p1')).toEqual([]);
    removePending('111111', 'p1', rec(5, 100));
    expect(readPending('111111', 'p1').map((r) => r.q_index)).toEqual([6]);
    removePending('111111', 'p1', rec(6, 200));
    expect(sessionStorage.getItem('quizzi.pending.111111.p1')).toBeNull();
  });

  it('chọn lại đáp án: bản mới thay bản cũ, lượt gửi của bản cũ dừng và không xóa nhầm bản mới', () => {
    const old = rec(3, 100, 0);
    const next = rec(3, 200, 10);
    addPending('111111', 'p1', old);
    addPending('111111', 'p1', next);
    expect(readPending('111111', 'p1')).toHaveLength(1);
    expect(stillPending('111111', 'p1', old)).toBe(false);
    expect(stillPending('111111', 'p1', next)).toBe(true);
    removePending('111111', 'p1', old); // lượt gửi cũ về muộn
    expect(stillPending('111111', 'p1', next)).toBe(true);
  });

  it('tải lại trang: gộp đáp án máy chủ đã có với đáp án còn chờ gửi', () => {
    const merged = mergePending([rec(0, 1), rec(1, 2), rec(2, 3, 0)], [rec(2, 9, 10), rec(5, 10)]);
    expect(merged.map((r) => r.q_index).sort()).toEqual([0, 1, 2, 5]);
    expect(merged.find((r) => r.q_index === 2)!.score).toBe(10); // bản chờ gửi là bản em chọn sau cùng
    expect(mergePending([rec(0, 1)], [])).toHaveLength(1);
  });

  it('dữ liệu hỏng trong bộ nhớ không làm hỏng màn làm bài', () => {
    sessionStorage.setItem('quizzi.pending.111111.p1', '{hỏng');
    expect(readPending('111111', 'p1')).toEqual([]);
    sessionStorage.setItem('quizzi.pending.111111.p1', '[null,{"q_index":"x"},{"q_index":2,"at":1}]');
    expect(readPending('111111', 'p1')).toHaveLength(1);
  });

  it('gửi lại 2, 4, 8 giây rồi 15 giây một lần, không bỏ cuộc', () => {
    expect([0, 1, 2, 3, 50].map(retryDelay)).toEqual([2000, 4000, 8000, 15000, 15000]);
  });
});
