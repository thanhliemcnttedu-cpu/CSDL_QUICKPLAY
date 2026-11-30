// Xáo trộn câu hỏi trong bộ đề sao cho các DẠNG câu nằm xen kẽ nhau (không dồn 10 câu một đáp án rồi mới tới dạng khác).
// Xáo ngẫu nhiên đơn thuần vẫn hay để vài câu cùng dạng đứng liền nhau, nên ở đây rải đều theo dạng:
// mỗi lượt lấy một câu của dạng còn nhiều câu nhất, miễn là khác dạng với câu vừa xếp.
import { shuffle } from './util';

export function mixByType<T extends { type: string }>(items: T[], seed?: number): T[] {
  const s = seed ?? Math.floor(Math.random() * 2 ** 31);
  // từng dạng: xáo thứ tự các câu bên trong; thứ tự xét các dạng cũng xáo để hai dạng bằng số câu không luôn theo một trật tự
  const groups = new Map<string, T[]>();
  for (const it of items) groups.set(it.type, [...(groups.get(it.type) ?? []), it]);
  const types = shuffle([...groups.keys()], s);
  types.forEach((t, i) => groups.set(t, shuffle(groups.get(t)!, s + i + 1)));
  const out: T[] = [];
  // Một dạng nhiều hơn tất cả các dạng còn lại cộng lại: không thể xen kẽ hết, nên chia dạng đó thành các cụm đều nhau
  // chen giữa các câu dạng khác (không để dồn một dãy dài ở cuối đề).
  const big = types.find((t) => groups.get(t)!.length > items.length - groups.get(t)!.length + 1);
  if (big) {
    const many = groups.get(big)!;
    const rest = mixByType(items.filter((it) => it.type !== big), s + 97);
    const gaps = rest.length + 1;
    const base = Math.floor(many.length / gaps);
    // các cụm lẻ thêm một câu rơi vào những khe ngẫu nhiên
    const extra = new Set(shuffle(Array.from({ length: gaps }, (_x, i) => i), s + 53).slice(0, many.length % gaps));
    for (let g = 0; g < gaps; g++) {
      out.push(...many.splice(0, base + (extra.has(g) ? 1 : 0)));
      if (g < rest.length) out.push(rest[g]);
    }
    return out;
  }
  let last = '';
  while (out.length < items.length) {
    const left = types.filter((t) => groups.get(t)!.length);
    const pool = left.filter((t) => t !== last);
    // chỉ còn đúng một dạng: đành xếp liền nhau
    const pick = (pool.length ? pool : left).reduce((a, b) => (groups.get(b)!.length > groups.get(a)!.length ? b : a));
    out.push(groups.get(pick)!.pop()!);
    last = pick;
  }
  return out;
}

/** Số cặp câu cùng dạng đứng liền nhau (để báo cho giáo viên và để kiểm thử). */
export const sameTypeNeighbors = (items: { type: string }[]) => items.filter((it, i) => i > 0 && items[i - 1].type === it.type).length;
