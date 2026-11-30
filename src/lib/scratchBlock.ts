// Khối lệnh Scratch cho câu "Sắp xếp" (ghép chương trình): đọc nhãn chữ của một bước thành nhóm lệnh, hình dạng và các ô bên trong,
// để màn làm bài vẽ thành khối màu giống Scratch thay cho dòng chữ.
// Ký hiệu trong nhãn (theo các tệp phiếu bài tập HTML mà bộ nhập đọc được):
//   (10) ô nhập · (#e53935) ô màu · [x] ô chọn tròn · {x} ô chọn vuông · (pt:…) khối báo cáo tròn của nhóm "pt"
//   ‹pt:…› điều kiện lục giác · ⚑ lá cờ xanh · "– " đầu dòng: khối nằm trong "lặp lại" / "nếu … thì".
export type Cat = 'cd' | 'ht' | 'at' | 'sk' | 'dk' | 'cb' | 'pt' | 'bien' | 'but' | 'toi';
export type Shape = 'mu' | 'lenh' | 'c' | 'else';

/** Tên nhóm và màu theo Scratch 3: nền, viền, nền ô chọn. */
export const CATS: Record<Cat, { name: string; m: string; v: string; d: string }> = {
  cd: { name: 'Chuyển động', m: '#4c97ff', v: '#3373cc', d: '#4280d7' },
  ht: { name: 'Hiển thị', m: '#9966ff', v: '#774dcb', d: '#855cd6' },
  at: { name: 'Âm thanh', m: '#cf63cf', v: '#bd42bd', d: '#c94fc9' },
  sk: { name: 'Sự kiện', m: '#ffbf00', v: '#cc9900', d: '#e6ac00' },
  dk: { name: 'Điều khiển', m: '#ffab19', v: '#cf8b17', d: '#ec9c13' },
  cb: { name: 'Cảm biến', m: '#5cb1d6', v: '#2e8eb8', d: '#47a8d1' },
  pt: { name: 'Các phép toán', m: '#59c059', v: '#389438', d: '#46b946' },
  bien: { name: 'Các biến số', m: '#ff8c1a', v: '#db6e00', d: '#ff8000' },
  but: { name: 'Bút vẽ', m: '#0fbd8c', v: '#0b8e69', d: '#0da57a' },
  toi: { name: 'Khối của tôi', m: '#ff6680', v: '#ff3355', d: '#ff4d6a' },
};

export type Part =
  | { t: 'chu'; v: string }
  | { t: 'co' }
  | { t: 'o'; v: string }
  | { t: 'mau'; v: string }
  | { t: 'chon'; v: string; square: boolean }
  | { t: 'bao'; cat: Cat | null; parts: Part[] }
  | { t: 'giac'; cat: Cat | null; parts: Part[] };

const OPEN = '([{‹';
const CLOSE = ')]}›';
const CAT_PREFIX = /^(cd|ht|at|sk|dk|cb|pt|bien|but|toi):/;

/** Tách nhãn thành chữ và các ô. Ngoặc không khép thì coi là chữ thường. */
export function splitParts(s: string): Part[] {
  const out: Part[] = [];
  let text = '';
  const flush = () => { if (text.trim()) out.push({ t: 'chu', v: text.trim() }); text = ''; };
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === '⚑') { flush(); out.push({ t: 'co' }); continue; }
    if (!OPEN.includes(ch)) { text += ch; continue; }
    let deep = 0;
    let j = i;
    for (; j < s.length; j++) {
      if (OPEN.includes(s[j])) deep++;
      else if (CLOSE.includes(s[j]) && !--deep) break;
    }
    if (j >= s.length) { text += ch; continue; }
    flush();
    const inner = s.slice(i + 1, j);
    const m = inner.match(CAT_PREFIX);
    if (ch === '(' && m) out.push({ t: 'bao', cat: m[1] as Cat, parts: splitParts(inner.slice(m[0].length)) });
    else if (ch === '‹') out.push({ t: 'giac', cat: m ? (m[1] as Cat) : null, parts: splitParts(m ? inner.slice(m[0].length) : inner) });
    else if (ch === '(') out.push(/^#[0-9a-f]{3,8}$/i.test(inner.trim()) ? { t: 'mau', v: inner.trim() } : { t: 'o', v: inner });
    else out.push({ t: 'chon', v: inner, square: ch === '{' });
    i = j;
  }
  flush();
  return out;
}

// Nhận nhóm lệnh qua câu chữ tiếng Việt của Scratch (xét theo thứ tự: quy tắc hẹp đứng trước quy tắc rộng)
const END = '(?=\\s|$|[(\\[{‹])';
const rule = (words: string, cat: Cat, shape: Shape = 'lenh'): [RegExp, Cat, Shape] => [new RegExp(`^(?:${words})${END}`), cat, shape];
const RULES: [RegExp, Cat, Shape][] = [
  rule('khi', 'sk', 'mu'),
  rule('định nghĩa', 'toi', 'mu'),
  rule('nếu chạm cạnh|bật lại', 'cd'),
  [/^nếu không thì$/, 'dk', 'else'],
  rule('lặp lại|liên tục|nếu', 'dk', 'c'),
  rule('ngừng mọi âm thanh|dừng mọi âm thanh|phát âm thanh|bắt đầu âm thanh|thay đổi âm lượng|đặt âm lượng', 'at'),
  rule('đợi|chờ|dừng|tạo bản sao|xóa bản sao này', 'dk'),
  [/^hỏi .*và đợi$/, 'cb', 'lenh'],
  rule('đặt lại đồng hồ', 'cb'),
  rule('phát tin', 'sk'),
  [/^thay đổi [[{][^\]}]*[\]}] bút/, 'but', 'lenh'],
  rule('xóa tất cả|đặt bút|hạ bút|nhấc bút|chọn bút màu|đặt màu bút|thay đổi màu bút|đặt kích thước bút|thay đổi kích thước bút|in hình', 'but'),
  rule('hiện biến|ẩn biến', 'bien'),
  rule('nói|nghĩ|hiện|ẩn|chuyển sang trang phục|đổi trang phục|trang phục kế tiếp|chuyển sang phông nền|đổi phông nền|phông nền kế tiếp|thay đổi kích thước|đổi kích thước|đặt kích thước|thay đổi hiệu ứng|đặt hiệu ứng|xóa hiệu ứng đồ họa|bỏ các hiệu ứng đồ họa|đi tới lớp|đi lên|đi xuống', 'ht'),
  rule('di chuyển|xoay|đi tới|lướt|đặt hướng|hướng về|thay đổi x|đặt x|thay đổi y|đặt y|đặt kiểu xoay', 'cd'),
  [/^(?:đặt|thay đổi) [[{]/, 'bien', 'lenh'],
];

export interface ScratchStep { depth: number; label: string; cat: Cat | null; shape: Shape; parts: Part[] }

/** Đọc một bước: số bậc thụt vào (dấu "– " đầu dòng), nhóm lệnh (null nếu không nhận ra) và các ô. */
export function parseStep(text: string): ScratchStep {
  let label = text.replace(/ /g, ' ').trim();
  let depth = 0;
  while (/^[–-]\s+/.test(label)) { label = label.replace(/^[–-]\s+/, ''); depth++; }
  const low = label.toLowerCase();
  const hit = RULES.find(([re]) => re.test(low));
  return { depth, label, cat: hit ? hit[1] : null, shape: hit ? hit[2] : 'lenh', parts: splitParts(label) };
}

/** Câu sắp xếp này có phải ghép chương trình Scratch không: có khối mũ ("Khi bấm vào ⚑"…) và phần lớn các bước là lệnh Scratch. */
export function isScratchSteps(texts: string[]): boolean {
  const steps = texts.filter((t) => t.trim()).map(parseStep);
  if (steps.length < 2 || !steps.some((s) => s.shape === 'mu')) return false;
  return steps.filter((s) => s.cat).length >= steps.length * 0.6;
}
