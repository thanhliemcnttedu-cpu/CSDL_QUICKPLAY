// Đọc thẳng câu hỏi từ tệp HTML có cấu trúc (không qua bước đổi sang văn bản):
//  · "Phiếu bài tập tương tác": dữ liệu nằm trong dòng `const PHIEU = {…}`
//  · Trang bộ câu hỏi đã lưu của Wayground (Quizizz) bản mới: mỗi câu là một thẻ có data-testid
// Kèm bộ so câu trùng (cùng dạng, cùng đề, cùng đáp án, cùng hình) để nhập nhiều tệp không bị lặp câu.
import type { Question, QuestionType } from './types';
import { newQuestion, opt } from './factory';
import { uid } from './util';
import { decodeHtml, imageKey, registerImportedImage } from './importer';

export interface HtmlQuizResult {
  questions: Question[];
  warnings: string[];
  title?: string;
  subject?: string;
}

const esc = (s: unknown) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const img = (a: unknown) => registerImportedImage(Array.isArray(a) ? (a[0] as string) : (a as string));

function make(type: QuestionType, stemHtml: string, image?: unknown): Question {
  const q = newQuestion(type);
  q.stem = { text: stemHtml };
  const u = img(image);
  if (u) q.stem.image_url = u;
  q.options = [];
  delete q.blanks;
  return q;
}

/** Điểm vào: trả về null khi tệp không thuộc hai kiểu có cấu trúc (khi đó đọc như văn bản thường). */
export function htmlToQuestions(html: string): HtmlQuizResult | null {
  return phieuToQuestions(html) ?? waygroundCardsToQuestions(html);
}

// ---------- 1. Phiếu bài tập tương tác (const PHIEU = {...}) ----------
/* eslint-disable @typescript-eslint/no-explicit-any */
type Cau = Record<string, any>;

export function phieuToQuestions(html: string): HtmlQuizResult | null {
  const at = html.indexOf('const PHIEU = ');
  if (at < 0) return null;
  const end = html.indexOf('\n', at);
  let P: Cau;
  try {
    P = JSON.parse(html.slice(at + 14, end < 0 ? undefined : end).trim().replace(/;$/, ''));
  } catch {
    return null;
  }
  if (!Array.isArray(P.cau)) return null;
  const questions: Question[] = [];
  const warnings: string[] = [];
  let n = 0; // số thứ tự câu trong phiếu (không tính dòng tên phần)
  for (const c of P.cau as Cau[]) {
    if (!c || c.kieu === 'muc' || c.kieu === 'ghi' || c.kieu === 'hinh') continue;
    n++;
    const before = questions.length;
    const de = esc(c.de);
    // Quickplay giữ một hình cho đề bài: phiếu có từ hai hình thì báo để thầy cô ghép hình hoặc thêm lại
    if (Array.isArray(c.anh) && c.anh.filter((x: unknown) => typeof x === 'string' && x.startsWith('data:image/')).length > 1) {
      warnings.push(`Câu ${n}: đề bài có ${c.anh.length} hình, mới nhập hình đầu tiên. Thầy cô xem lại hình của câu này sau khi lưu.`);
    }
    switch (c.kieu) {
      case 'chon': {
        const dap = new Set<number>(c.dap ?? []);
        const q = make(c.nhieu || dap.size > 1 ? 'multiple_select' : 'single_choice', de, c.anh);
        q.options = (c.muc ?? []).map((t: string, i: number) => opt(esc(t), { is_correct: dap.has(i), image_url: img(c.muc_anh?.[i]) }));
        if (q.type === 'multiple_select') q.scoring = 'partial';
        if (!dap.size) q.needs_review = true;
        questions.push(q);
        break;
      }
      case 'bang': {
        // Bảng chọn theo từng hàng: Quickplay không có dạng bảng nên mỗi hàng thành một câu, giữ nguyên chữ của hàng và các cột
        const cot: string[] = c.cot ?? [];
        const tf = !c.nhieu && cot.length === 2 && /^đúng$/i.test(cot[0].trim()) && /^sai$/i.test(cot[1].trim());
        (c.hang ?? []).forEach((h: string, i: number) => {
          const dap = new Set<number>(c.dap?.[i] ?? []);
          const q = make(tf ? 'true_false' : c.nhieu || dap.size > 1 ? 'multiple_select' : 'single_choice', `${de}<br><b>${esc(h)}</b>`, c.hang_anh?.[i] ?? c.anh);
          q.options = cot.map((t, j) => opt(esc(t), { is_correct: dap.has(j) }));
          if (q.type === 'multiple_select') q.scoring = 'partial';
          if (!dap.size) q.needs_review = true;
          questions.push(q);
        });
        break;
      }
      case 'so': {
        const q = make('reorder', de, c.anh);
        q.options = (c.muc ?? [])
          .map((t: string, i: number) => ({ t, pos: Number(c.dap?.[i] ?? i + 1) }))
          .sort((a: { pos: number }, b: { pos: number }) => a.pos - b.pos)
          .map((x: { t: string }, k: number) => opt(esc(x.t), { order_index: k }));
        q.scoring = 'all_or_nothing';
        questions.push(q);
        break;
      }
      case 'noi': {
        questions.push(matching(de, c.anh, c.trai ?? [], c.trai_anh, c.phai ?? [], c.dap ?? []));
        break;
      }
      case 'xep': {
        const muc: string[] = c.muc ?? [];
        const hop: string[] = c.hop ?? [];
        const dap: number[] = c.dap ?? [];
        if (hop.length === muc.length && new Set(dap).size === muc.length) {
          questions.push(matching(de, c.anh, muc, c.muc_anh, hop, dap)); // mỗi thẻ một ô riêng: đúng là câu nối cột
        } else {
          // Nhiều thẻ vào cùng một nhóm: mỗi thẻ thành một câu "thuộc nhóm nào"
          muc.forEach((t, i) => {
            const q = make('single_choice', `${de}<br><b>${esc(t)}</b>`, c.muc_anh?.[i] ?? c.anh);
            q.options = hop.map((h, j) => opt(esc(h), { is_correct: dap[i] === j }));
            if (dap[i] == null) q.needs_review = true;
            questions.push(q);
          });
        }
        break;
      }
      case 'dien': {
        const dap: unknown[] = c.dap ?? [];
        if (c.chuoi) {
          // Sơ đồ chuỗi: xếp các ô theo đúng thứ tự
          const q = make('reorder', de, c.anh);
          q.options = dap.map((t, k) => opt(esc(t), { order_index: k }));
          q.scoring = c.tung_phan ? 'partial' : 'all_or_nothing';
          questions.push(q);
          break;
        }
        let k = 0;
        const body = ((c.muc ?? []) as string[]).map((s) => esc(s).replace(/_{2,}/g, () => `[blank_${++k}]`)).join('<br>');
        const q = make('fill_blank', de + (body ? '<br>' + body : ''), c.anh);
        const accepted = (v: unknown) => (v == null ? [] : (Array.isArray(v) ? v : [v]).map(String));
        q.blanks = Array.from({ length: k }, (_x, i) => ({ blank_id: `blank_${i + 1}`, accepted: accepted(dap[i]), match_rule: 'ignore_case' as const }));
        if (Array.isArray(c.tu)) {
          const right = new Set(q.blanks.flatMap((b) => b.accepted.map((a) => a.toLowerCase())));
          q.distractors = (c.tu as string[]).filter((t) => !right.has(String(t).toLowerCase()));
          q.fill_mode = 'bank';
        }
        q.scoring = 'partial';
        q.time_limit_seconds = 45;
        if (!k || k !== dap.length) q.needs_review = true;
        questions.push(q);
        break;
      }
      case 'scratch': {
        // Ghép chương trình: lấy chương trình đáp án, trải thành danh sách khối lệnh theo thứ tự (khối nằm trong vòng lặp có dấu gạch đầu dòng)
        const label = (id: string) => String(c.khoi?.[id]?.[2] ?? id);
        const out: string[] = [];
        const flat = (list: unknown[], depth: number) => {
          for (const it of list ?? []) {
            if (Array.isArray(it)) {
              out.push('– '.repeat(depth) + label(String(it[0])));
              flat((it[1] as unknown[]) ?? [], depth + 1);
              // khối "nếu … thì … nếu không thì …": nhánh "nếu không thì" là phần tử thứ ba
              if (Array.isArray(it[2])) {
                out.push('– '.repeat(depth) + 'nếu không thì');
                flat(it[2] as unknown[], depth + 1);
              }
            } else out.push('– '.repeat(depth) + label(String(it)));
          }
        };
        flat(Array.isArray(c.dap) ? c.dap : [], 0);
        const yc = Array.isArray(c.yeu_cau) && c.yeu_cau.length ? '<br>' + (c.yeu_cau as string[]).map(esc).join('<br>') : '';
        if (out.length >= 2) {
          const q = make('reorder', de + yc, c.anh);
          q.options = out.map((t, i) => opt(esc(t), { order_index: i }));
          q.scoring = 'all_or_nothing';
          q.time_limit_seconds = 90;
          questions.push(q);
          warnings.push(`Câu ${n} (ghép chương trình Scratch) được chuyển thành câu sắp xếp thứ tự các khối lệnh; các khối gây nhiễu không đưa vào.`);
        } else {
          const q = make('oral', de + yc, c.anh);
          questions.push(q);
        }
        break;
      }
      default: {
        // viet (viết câu trả lời), ve (vẽ), tdg (tự đánh giá)…: giáo viên chấm → câu trả lời miệng
        if (!c.de) { n--; break; }
        const q = make('oral', de, c.anh);
        const goiY = c.goi_y ?? (typeof c.dap === 'string' ? c.dap : '');
        if (goiY) q.explanation = String(goiY);
        questions.push(q);
      }
    }
    if (questions.length - before > 1) warnings.push(`Câu ${n} trong phiếu có ${questions.length - before} ý: tách thành ${questions.length - before} câu riêng (giữ nguyên nội dung từng ý).`);
  }
  const subject = typeof P.mon === 'string' && P.mon.trim() ? P.mon.trim() : undefined;
  if (subject) questions.forEach((q) => (q.subject = subject));
  const title = [P.tieu, P.phu].filter((x) => typeof x === 'string' && x.trim()).join(' – ') || (typeof P.ma === 'string' ? P.ma : undefined);
  return { questions, warnings, title, subject };
}

function matching(de: string, anh: unknown, trai: string[], traiAnh: unknown[] | undefined, phai: string[], dap: number[]): Question {
  const q = make('matching', de, anh);
  const used = new Set<number>();
  const left = trai.map((t, i) => {
    const p = uid('p');
    used.add(dap[i]);
    return { l: opt(esc(t), { side: 'left', match_pair_id: p, image_url: img(traiAnh?.[i]) }), r: opt(esc(phai[dap[i]] ?? ''), { side: 'right', match_pair_id: p }) };
  });
  q.options = [...left.map((x) => x.l), ...left.map((x) => x.r), ...phai.filter((_t, j) => !used.has(j)).map((t) => opt(esc(t), { side: 'right' }))];
  q.scoring = 'partial';
  q.time_limit_seconds = 60;
  if (left.some((x) => !x.r.text)) q.needs_review = true;
  return q;
}
/* eslint-enable @typescript-eslint/no-explicit-any */

// ---------- 2. Trang Wayground bản mới (thẻ câu hỏi có data-testid) ----------
/** Phần bên trong của thẻ <div …> chứa vị trí `attrAt` (đếm thẻ div mở/đóng để tìm đúng thẻ đóng). */
function divInner(html: string, attrAt: number): string {
  const open = html.indexOf('>', attrAt) + 1;
  const re = /<(\/?)div\b/gi;
  re.lastIndex = open;
  let depth = 1;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    depth += m[1] ? -1 : 1;
    if (!depth) return html.slice(open, m.index);
  }
  return html.slice(open);
}

export function waygroundCardsToQuestions(html: string): HtmlQuizResult | null {
  const HEAD = 'data-testid="qt-indicator-outer"';
  if (!html.includes('data-testid="qdc-inner-card-question"')) return null;
  const blocks = html.split(HEAD).slice(1);
  const questions: Question[] = [];
  const warnings: string[] = [];
  blocks.forEach((block, idx) => {
    const no = idx + 1;
    const kind = decodeHtml(block.match(/data-testid="qt-indicator-text"[^>]*>([^<]*)</)?.[1] ?? '');
    const sAt = block.indexOf('data-testid="qdc-inner-card-question"');
    if (sAt < 0) return;
    const aAt = block.indexOf('data-testid="qdc-inner-card-question-answer"', sAt);
    const head = decodeHtml(block.slice(0, sAt));
    const stemHtml = divInner(block, sAt);
    const stem = decodeHtml(stemHtml.replace(/<\/(p|div|li)>/gi, ' ')).replace(/^câu\s*\d+\s*[:.)]\s*/i, '');
    // Mỗi phương án: biểu tượng đúng/sai (correct-answer-icon-N / incorrect-answer-icon-N) rồi tới chữ của phương án
    const parts = aAt < 0 ? [] : block.slice(aAt).split(/data-testid="((?:in)?correct)-answer-icon-\d+"/);
    const opts: { text: string; ok: boolean; img: boolean }[] = [];
    for (let i = 1; i + 1 < parts.length; i += 2) {
      const body = parts[i + 1];
      const oAt = body.search(/data-testid="option-\d+"/);
      if (oAt < 0) continue;
      const inner = divInner(body, oAt); // chữ (và hình) của phương án nằm gọn trong thẻ option-N
      opts.push({ text: decodeHtml(inner.replace(/<\/(p|li|div)>/gi, ' ')), ok: parts[i] === 'correct', img: /<img\b/i.test(inner) });
    }
    // Bỏ chữ cái đầu phương án (A. / B) / "C " …) khi phần lớn phương án có đúng chữ cái theo thứ tự
    const lettered = opts.filter((o, i) => new RegExp(`^${'ABCDEFGH'[i]}\\s*[.):]?\\s`, 'i').test(o.text)).length;
    if (opts.length && lettered * 2 >= opts.length) opts.forEach((o, i) => (o.text = o.text.replace(new RegExp(`^${'ABCDEFGH'[i]}\\s*[.):]?\\s+`, 'i'), '')));
    // Phương án chỉ có hình (hình nằm trong thư mục _files, không đọc được từ tệp .html): giữ chỗ bằng "Hình A", "Hình B"… để thầy cô thêm lại hình
    opts.forEach((o, i) => { if (!o.text && o.img) o.text = `Hình ${'ABCDEFGH'[i] ?? i + 1}`; });
    const right = opts.filter((o) => o.ok).length;
    let q: Question;
    if (opts.length >= 2) {
      const tf = opts.length === 2 && /^(đúng|true)$/i.test(opts[0].text) && /^(sai|false)$/i.test(opts[1].text);
      q = make(tf ? 'true_false' : right > 1 ? 'multiple_select' : 'single_choice', esc(stem));
      q.options = opts.map((o) => opt(esc(o.text), { is_correct: o.ok }));
      if (q.type === 'multiple_select') q.scoring = 'partial';
      if (!right) {
        q.needs_review = true;
        warnings.push(`Câu ${no}: chưa xác định được đáp án đúng.`);
      }
    } else {
      // Dạng chưa đọc được phương án (câu mở, điền chỗ trống… của Wayground): giữ đề, để giáo viên chấm
      q = make('oral', esc(stem));
      warnings.push(`Câu ${no}${kind ? ` (${kind})` : ''}: không đọc được phương án, tạm nhập thành câu trả lời miệng.`);
    }
    const sec = head.match(/(\d+)\s*giây/i);
    const min = head.match(/(\d+)\s*phút/i);
    const t = (min ? Number(min[1]) * 60 : 0) + (sec ? Number(sec[1]) : 0);
    if (t >= 5) q.time_limit_seconds = t;
    if (/<img\b/i.test(block.slice(sAt))) warnings.push(`Câu ${no}: có hình ảnh trên Wayground chưa nhập được, thầy cô thêm lại hình sau khi lưu.`);
    if (stem || opts.length) questions.push(q);
  });
  const title = decodeHtml(html.match(/<title[^>]*>([^<]*)</i)?.[1] ?? '').replace(/\s*[|–-]\s*(Wayground|Quizizz).*$/i, '').trim() || undefined;
  return questions.length ? { questions, warnings, title } : null;
}

// ---------- 3. So câu trùng ----------
const norm = (s: string) => decodeHtml(s ?? '').normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim();

/** Khóa nội dung của một câu: dạng câu + đề + đáp án (không tính hình, thời gian, điểm). */
export function questionKey(q: Question): string {
  let ans: string[];
  switch (q.type) {
    case 'reorder':
      ans = [...q.options].sort((a, b) => (a.order_index ?? 0) - (b.order_index ?? 0)).map((o) => norm(o.text));
      break;
    case 'matching': {
      const rights = q.options.filter((o) => o.side === 'right');
      ans = [
        ...q.options.filter((o) => o.side === 'left').map((l) => norm(l.text) + '>' + norm(rights.find((r) => r.match_pair_id && r.match_pair_id === l.match_pair_id)?.text ?? '')).sort(),
        ...rights.filter((r) => !r.match_pair_id).map((r) => '~' + norm(r.text)).sort(),
      ];
      break;
    }
    case 'fill_blank':
    case 'drag_drop':
      ans = [
        ...(q.blanks ?? []).map((b) => b.accepted.map(norm).sort().join('/')),
        ...(q.distractors ?? []).map((d) => '~' + norm(d)).sort(),
        ...q.options.map((o) => norm(o.text) + '@' + (o.match_pair_id ?? '')).sort(),
      ];
      break;
    case 'oral':
      ans = [];
      break;
    default:
      ans = q.options.map((o) => norm(o.text) + (o.is_correct ? '*' : '')).sort();
  }
  return q.type + '§' + norm(q.stem.text) + '§' + ans.join('|');
}

const imageKeys = (q: Question) => [imageKey(q.stem.image_url), ...q.options.map((o) => imageKey(o.image_url)).sort()];
/** Hình của hai câu có khớp nhau không. Ảnh không biết nội dung ('?') được coi là khớp, vì khi đó chỉ còn chữ để so. */
function sameImages(a: Question, b: Question): boolean {
  const x = imageKeys(a);
  const y = imageKeys(b);
  return x.length === y.length && x.every((k, i) => k === y[i] || (k === '?' && y[i] !== '') || (y[i] === '?' && k !== ''));
}

/** Hai câu trùng nhau: cùng dạng, cùng đề, cùng đáp án và cùng hình. */
export const isDuplicate = (a: Question, b: Question) => questionKey(a) === questionKey(b) && sameImages(a, b);

/** Lọc câu trùng: so với các câu đã có (`existing`) và với chính các câu đứng trước trong `incoming`. */
export function dropDuplicates(incoming: Question[], existing: Question[]): { kept: Question[]; dropped: Question[] } {
  const seen = new Map<string, Question[]>();
  const add = (q: Question, k = questionKey(q)) => seen.set(k, [...(seen.get(k) ?? []), q]);
  existing.forEach((q) => add(q));
  const kept: Question[] = [];
  const dropped: Question[] = [];
  for (const q of incoming) {
    const k = questionKey(q);
    if ((seen.get(k) ?? []).some((o) => sameImages(q, o))) dropped.push(q);
    else {
      kept.push(q);
      add(q, k);
    }
  }
  return { kept, dropped };
}
