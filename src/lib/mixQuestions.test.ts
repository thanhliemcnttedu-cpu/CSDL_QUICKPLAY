import { describe, expect, it } from 'vitest';
import { mixByType, sameTypeNeighbors } from './mixQuestions';

const make = (spec: Record<string, number>) =>
  Object.entries(spec).flatMap(([type, n]) => Array.from({ length: n }, (_x, i) => ({ type, id: `${type}-${i}` })));

describe('xáo trộn câu hỏi xen kẽ theo dạng', () => {
  it('giữ đủ mọi câu, không thêm không bớt', () => {
    const src = make({ single_choice: 10, multiple_select: 2, reorder: 2, true_false: 2 });
    const out = mixByType(src, 7);
    expect(out).toHaveLength(16);
    expect(out.map((q) => q.id).sort()).toEqual(src.map((q) => q.id).sort());
  });

  it('các dạng nằm xen kẽ: không còn hai câu cùng dạng liền nhau khi số câu cho phép', () => {
    for (let seed = 1; seed <= 30; seed++) {
      expect(sameTypeNeighbors(mixByType(make({ single_choice: 5, true_false: 4, reorder: 3, matching: 3 }), seed))).toBe(0);
      expect(sameTypeNeighbors(mixByType(make({ single_choice: 8, true_false: 7 }), seed))).toBe(0);
    }
  });

  it('một dạng quá nhiều câu: rải các dạng khác ra đều nhất có thể', () => {
    // 10 câu một đáp án + 6 câu dạng khác: ít nhất 3 cặp một đáp án phải đứng liền nhau, không hơn
    for (let seed = 1; seed <= 30; seed++) {
      const out = mixByType(make({ single_choice: 10, multiple_select: 2, reorder: 2, true_false: 2 }), seed);
      expect(sameTypeNeighbors(out)).toBe(3);
      expect(out).toHaveLength(16);
      // không dồn một dãy dài: nhiều nhất 2 câu một đáp án đứng liền nhau
      const runs = out.map((q) => (q.type === 'single_choice' ? 'M' : '-')).join('').split('-').map((r) => r.length);
      expect(Math.max(...runs)).toBe(2);
    }
    // 12 câu một dạng + 2 câu dạng khác: ba cụm 4 câu
    const out = mixByType(make({ single_choice: 12, true_false: 2 }), 5);
    expect(out.map((q) => (q.type === 'single_choice' ? 'M' : 'Đ')).join('')).toBe('MMMMĐMMMMĐMMMM');
  });

  it('mỗi lần bấm ra một thứ tự khác, cùng hạt giống thì ra cùng thứ tự', () => {
    const src = make({ single_choice: 6, true_false: 6, reorder: 6 });
    const ids = (seed: number) => mixByType(src, seed).map((q) => q.id).join(',');
    expect(ids(1)).toBe(ids(1));
    expect(new Set([1, 2, 3, 4, 5].map(ids)).size).toBeGreaterThan(1);
  });

  it('bộ đề rỗng, một câu, hoặc chỉ một dạng', () => {
    expect(mixByType([])).toEqual([]);
    expect(mixByType(make({ oral: 1 }))).toHaveLength(1);
    expect(mixByType(make({ oral: 4 }), 3).map((q) => q.id).sort()).toEqual(['oral-0', 'oral-1', 'oral-2', 'oral-3']);
  });
});
