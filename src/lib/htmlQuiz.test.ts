import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dropDuplicates, htmlToQuestions, isDuplicate, phieuToQuestions, questionKey, waygroundCardsToQuestions } from './htmlQuiz';
import { validateQuestion } from './grading';

const PX = 'data:image/png;base64,AAAA';
const PY = 'data:image/png;base64,BBBB';
const phieu = (cau: unknown[], extra: object = {}) =>
  `<html><body><script>\nconst PHIEU = ${JSON.stringify({ ma: 'T1', mon: 'Tin học', tieu: 'ĐỀ 1', phu: 'Ôn tập', cau, ...extra })}\nconst $ = 1;\n</script></body></html>`;

describe('phiếu bài tập tương tác (const PHIEU)', () => {
  it('đọc đủ các dạng câu, giữ đáp án', () => {
    const r = phieuToQuestions(phieu([
      { kieu: 'muc', de: 'Phần 1' },
      { kieu: 'chon', de: 'Nếu a < b thì?', muc: ['A', 'B', 'C'], dap: [1], nhieu: false, anh: [PX] },
      { kieu: 'chon', de: 'Chọn nhiều', muc: ['A', 'B', 'C'], muc_anh: [PX, PY, null], dap: [0, 2], nhieu: true },
      { kieu: 'bang', de: 'Đúng hay sai?', cot: ['Đúng', 'Sai'], hang: ['Ý một', 'Ý hai'], dap: [[1], [0]], nhieu: false },
      { kieu: 'so', de: 'Xếp thứ tự', muc: ['ba', 'một', 'hai'], dap: [3, 1, 2] },
      { kieu: 'noi', de: 'Nối', trai: ['x', 'y'], phai: ['của y', 'của x', 'thừa'], dap: [1, 0] },
      { kieu: 'xep', de: 'Xếp nhóm', muc: ['mèo', 'chó', 'cá'], hop: ['Trên cạn', 'Dưới nước'], dap: [0, 0, 1] },
      { kieu: 'dien', de: 'Điền', muc: ['Ngón ___ và ngón ___.'], tu: ['út', 'trỏ', 'giữa'], dap: ['trỏ', 'giữa'] },
      { kieu: 'dien', chuoi: true, de: 'Sơ đồ', muc: [], tu: ['b', 'a'], dap: ['a', 'b'] },
      { kieu: 'viet', de: 'Em viết gì?', dap: null, goi_y: 'Gợi ý' },
      { kieu: 'scratch', de: 'Ghép', yeu_cau: ['Lặp 4 lần'], khoi: { co: ['sk', 'mu', 'Khi bấm cờ'], 'lap:4': ['dk', 'c', 'lặp lại (4)'], di: ['cd', 'lenh', 'di chuyển'] }, dap: ['co', ['lap:4', ['di']]] },
    ]))!;
    const types = r.questions.map((q) => q.type);
    expect(types).toEqual(['single_choice', 'multiple_select', 'true_false', 'true_false', 'reorder', 'matching', 'single_choice', 'single_choice', 'single_choice', 'fill_blank', 'reorder', 'oral', 'reorder']);
    const [one, multi, tf1, tf2, order, match, , , fish, fill, , oral, scratch] = r.questions;
    expect(one.stem.text).toBe('Nếu a &lt; b thì?'); // chữ thường trong phiếu không thành thẻ HTML
    expect(one.stem.image_url).toMatch(/^import-img:/);
    expect(one.options.map((o) => !!o.is_correct)).toEqual([false, true, false]);
    expect(multi.options.filter((o) => o.is_correct)).toHaveLength(2);
    expect(multi.options[0].image_url).toMatch(/^import-img:/);
    expect(tf1.options.find((o) => o.is_correct)?.text).toBe('Sai');
    expect(tf2.options.find((o) => o.is_correct)?.text).toBe('Đúng');
    expect(tf1.stem.text).toContain('Ý một');
    expect(order.options.map((o) => o.text)).toEqual(['một', 'hai', 'ba']);
    const left = match.options.filter((o) => o.side === 'left');
    const right = match.options.filter((o) => o.side === 'right');
    expect(right.find((x) => x.match_pair_id === left[0].match_pair_id)?.text).toBe('của x');
    expect(right.filter((x) => !x.match_pair_id).map((x) => x.text)).toEqual(['thừa']); // cột phải thừa thành phương án nhiễu
    expect(fish.options.find((o) => o.is_correct)?.text).toBe('Dưới nước');
    expect(fill.stem.text).toBe('Điền<br>Ngón [blank_1] và ngón [blank_2].');
    expect(fill.blanks?.map((b) => b.accepted[0])).toEqual(['trỏ', 'giữa']);
    expect(fill.distractors).toEqual(['út']);
    expect(oral.explanation).toBe('Gợi ý');
    expect(scratch.options.map((o) => o.text)).toEqual(['Khi bấm cờ', 'lặp lại (4)', '– di chuyển']);
    expect(r.title).toBe('ĐỀ 1 – Ôn tập');
    expect(r.questions.every((q) => q.subject === 'Tin học')).toBe(true);
    expect(r.questions.filter((q) => q.needs_review)).toHaveLength(0);
    for (const q of r.questions) expect(validateQuestion(q), q.type + ': ' + q.stem.text).toEqual([]);
  });

  it('tệp không có PHIEU hoặc PHIEU hỏng thì trả null', () => {
    expect(phieuToQuestions('<html><body>Câu 1</body></html>')).toBeNull();
    expect(phieuToQuestions('<script>\nconst PHIEU = {"cau": [\n</script>')).toBeNull();
    expect(htmlToQuestions('<html><body><p>Văn bản thường</p></body></html>')).toBeNull();
  });
});

const card = (no: number, stem: string, opts: [string, boolean][], time = '30 giây') =>
  `<div data-testid="qt-indicator-outer"><p>${no}. </p><p data-testid="qt-indicator-text">NHIỀU LỰA CHỌN</p></div><p> &nbsp;<span>•&nbsp; ${time} &nbsp;</span>•&nbsp; 1 điểm</p><p data-testid="button-text">Xem trước</p><p data-testid="button-text">Chỉnh sửa</p>` +
  `<div class="x" data-testid="qdc-inner-card-question"><div><p><p><strong><span>Câu ${no}:</span></strong><span>&nbsp;${stem}</span></p></p></div></div>` +
  `<div data-testid="qdc-inner-card-question-answer"><div>` +
  opts.map(([t, ok], i) => `<div><div data-testid="${ok ? '' : 'in'}correct-answer-icon-${i}"><i></i></div><div><div class="" data-testid="option-${i}"><p><ul><li><p><span>${t}</span></p></li></ul></p></div></div></div>`).join('') +
  `</div></div>`;

describe('trang Wayground bản mới (data-testid)', () => {
  const html = '<html><head><title>Bài 6: Phần mềm | Wayground</title><style>.a{font:1em/1 "Font Awesome 7 Free"}</style></head><body>' +
    card(1, 'Đâu&nbsp;không phải&nbsp;là lí do?', [['A. Được hỗ trợ', false], ['B. Bảo vệ', false], ['C Giữ an toàn', false], ['D. Xem quảng cáo', true]]) +
    card(2, 'Chọn hai ý đúng', [['Một', true], ['Hai', false], ['Ba', true]], '1 phút') +
    card(3, 'Phần mềm nào miễn phí?', [['', true], ['', false], ['D. Tất cả', false]]).replace(/<p><ul><li><p><span><\/span><\/p><\/li><\/ul><\/p>/g, '<div><div><img src="./x_files/a-v2" alt="Image"></div><div></div></div><p><p></p></p>') +
    '<footer>Chân trang không phải câu hỏi</footer></body></html>';

  it('đọc đề, phương án, đáp án đúng, thời gian; không lẫn chữ của nút và chân trang', () => {
    const r = waygroundCardsToQuestions(html)!;
    expect(r.questions).toHaveLength(3);
    const [a, b, c] = r.questions;
    expect(c.options.map((o) => o.text)).toEqual(['Hình A', 'Hình B', 'D. Tất cả']); // phương án chỉ có hình: giữ chỗ, báo thêm lại hình
    expect(r.warnings.some((w) => /Câu 3: có hình ảnh/.test(w))).toBe(true);
    expect(a.type).toBe('single_choice');
    expect(a.stem.text).toBe('Đâu không phải là lí do?');
    expect(a.options.map((o) => o.text)).toEqual(['Được hỗ trợ', 'Bảo vệ', 'Giữ an toàn', 'Xem quảng cáo']);
    expect(a.options.map((o) => !!o.is_correct)).toEqual([false, false, false, true]);
    expect(a.time_limit_seconds).toBe(30);
    expect(b.type).toBe('multiple_select');
    expect(b.options.map((o) => o.text)).toEqual(['Một', 'Hai', 'Ba']);
    expect(b.time_limit_seconds).toBe(60);
    expect(r.title).toBe('Bài 6: Phần mềm');
    expect(r.questions.some((q) => q.type === 'oral')).toBe(false);
  });
});

describe('so câu trùng', () => {
  const mk = (cau: unknown[]) => phieuToQuestions(phieu(cau))!.questions;
  const base = { kieu: 'chon', de: 'Thủ đô của Việt Nam?', muc: ['Huế', 'Hà Nội'], dap: [1], nhieu: false };

  it('trùng khi cùng dạng, cùng đề, cùng đáp án (không kể hoa thường, khoảng trắng, thứ tự phương án)', () => {
    const [a] = mk([base]);
    const [b] = mk([{ ...base, de: '  thủ đô   của Việt Nam? ', muc: ['Hà Nội', 'Huế'], dap: [0] }]);
    expect(isDuplicate(a, b)).toBe(true);
  });

  it('không trùng khi khác đáp án đúng, khác phương án, khác dạng hoặc khác hình', () => {
    const [a] = mk([base]);
    expect(isDuplicate(a, mk([{ ...base, dap: [0] }])[0])).toBe(false);
    expect(isDuplicate(a, mk([{ ...base, muc: ['Huế', 'Hà Nội', 'Đà Nẵng'] }])[0])).toBe(false);
    expect(isDuplicate(a, mk([{ ...base, nhieu: true }])[0])).toBe(false);
    const [p, q, p2] = mk([{ ...base, anh: [PX] }, { ...base, anh: [PY] }, { ...base, anh: [PX] }]);
    expect(questionKey(p)).toBe(questionKey(q));
    expect(isDuplicate(p, q)).toBe(false); // "Khối lệnh trong hình…" với hai hình khác nhau là hai câu khác nhau
    expect(isDuplicate(p, p2)).toBe(true);
    expect(isDuplicate(a, p)).toBe(false); // một câu có hình, một câu không
  });

  it('hình đã tải lên từ máy khác (không biết nội dung) thì so theo chữ', () => {
    const [p] = mk([{ ...base, anh: [PX] }]);
    const saved = { ...p, stem: { ...p.stem, image_url: 'https://drive.example/anh.png' } };
    expect(isDuplicate(p, saved)).toBe(true);
  });

  it('dropDuplicates: bỏ câu đã có trong đề và câu lặp giữa các tệp', () => {
    const existing = mk([base]);
    const file1 = mk([base, { ...base, de: 'Câu mới 1' }]);
    const file2 = mk([{ ...base, de: 'Câu mới 1' }, { ...base, de: 'Câu mới 2' }]);
    const r = dropDuplicates([...file1, ...file2], existing);
    expect(r.kept.map((q) => q.stem.text)).toEqual(['Câu mới 1', 'Câu mới 2']);
    expect(r.dropped).toHaveLength(2);
  });
});

// Tệp mẫu thật của thầy cô (thư mục DEMO_NHAP_GTML, không nằm trong kho mã): có thì kiểm tra đủ 100% câu
const DEMO = 'DEMO_NHAP_GTML';
describe.runIf(existsSync(DEMO))('tệp mẫu thật trong DEMO_NHAP_GTML', () => {
  const files = existsSync(DEMO) ? readdirSync(DEMO).filter((f) => /\.html?$/i.test(f)) : [];

  it.each(files.filter((f) => f.startsWith('Tin')))('phiếu %s: nhận đủ mọi câu, câu nào cũng hợp lệ', (f) => {
    const html = readFileSync(`${DEMO}/${f}`, 'utf8');
    const P = JSON.parse(html.match(/const PHIEU = (\{.*\});?\s*$/m)![1]);
    const expected = (P.cau as { kieu: string; hang?: unknown[]; muc?: unknown[]; hop?: unknown[]; dap?: unknown[] }[]).reduce((n, c) => {
      if (c.kieu === 'muc' || c.kieu === 'ghi' || c.kieu === 'hinh') return n;
      if (c.kieu === 'bang') return n + c.hang!.length;
      if (c.kieu === 'xep' && !(c.hop!.length === c.muc!.length && new Set(c.dap).size === c.muc!.length)) return n + c.muc!.length;
      return n + 1;
    }, 0);
    const r = htmlToQuestions(html)!;
    expect(r.questions).toHaveLength(expected);
    expect(r.questions.filter((q) => q.needs_review)).toEqual([]);
    for (const q of r.questions) expect(validateQuestion(q), q.type + ': ' + q.stem.text).toEqual([]);
    expect(dropDuplicates(r.questions, r.questions).kept).toHaveLength(0); // nhập lại đúng tệp đó: không câu nào được thêm
  });

  it('trang Wayground "Bài 6_": đủ 19 câu một đáp án, không có câu trả lời miệng', () => {
    const f = files.find((x) => x.startsWith('Bài 6_'));
    if (!f) return;
    const r = htmlToQuestions(readFileSync(`${DEMO}/${f}`, 'utf8'))!;
    expect(r.questions).toHaveLength(19);
    expect(r.questions.every((q) => q.type === 'single_choice' && q.options.length >= 2 && q.options.filter((o) => o.is_correct).length === 1)).toBe(true);
    expect(r.questions.every((q) => q.time_limit_seconds === 30)).toBe(true);
    for (const q of r.questions) expect(validateQuestion(q), q.stem.text).toEqual([]);
    expect(r.questions[0].stem.text).toBe('Đâu không phải là lí do mà chúng ta nên sử dụng phần mềm có bản quyền?');
    expect(r.questions[0].options.map((o) => o.text)).toEqual(['Được hỗ trợ nếu phần mềm bị trục trặc.', 'Bảo vệ người sản xuất phần mềm.', 'Giữ an toàn thông tin trong máy tính', 'Được xem nhiều đoạn video quảng cáo']);
    expect(r.questions.some((q) => /Xem trước|Chỉnh sửa|giây|[<>]|&lt;/.test(q.stem.text + q.options.map((o) => o.text).join(' ')))).toBe(false);
  });
});
