import { describe, expect, it } from 'vitest';
import { isScratchSteps, parseStep, splitParts } from './scratchBlock';
import { gradeRatio, reorderRight } from './grading';
import { newQuestion, opt } from './factory';
import { phieuToQuestions } from './htmlQuiz';

// Nhãn khối lệnh lấy từ các tệp "Chuyên đề Scratch 3" (nhóm | hình dạng | nhãn) – nhóm là đáp án đúng do tệp gốc khai báo
const SOURCE = `
at|lenh|bắt đầu âm thanh [Meo]
at|lenh|ngừng mọi âm thanh
at|lenh|phát âm thanh [Pop] đến hết
bien|lenh|thay đổi {điểm} một lượng (1)
bien|lenh|đặt {a} thành (cb:trả lời)
bien|lenh|đặt {tổng} thành (pt:(bien:a) + (bien:b))
but|lenh|Xóa tất cả
but|lenh|nhấc bút
but|lenh|đặt bút
but|lenh|chọn bút màu (#e53935)
but|lenh|thay đổi {màu} bút một lượng (10)
but|lenh|đặt kích thước bút vẽ bằng (3)
cb|lenh|hỏi (7 + 8 bằng bao nhiêu?) và đợi
cb|lenh|hỏi (Tên bạn là gì?) và đợi
cd|lenh|bật lại nếu chạm cạnh
cd|lenh|di chuyển (100) bước
cd|lenh|xoay ↻ (90) độ
cd|lenh|hướng về phía đối tượng [Mouse1]
cd|lenh|lướt trong (1) giây tới [vị trí ngẫu nhiên]
cd|lenh|thay đổi y một lượng (-10)
cd|lenh|đi tới [con trỏ chuột]
cd|lenh|đi tới điểm x: (-120) y: (80)
cd|lenh|đặt hướng bằng (90)
cd|lenh|đặt kiểu xoay {trái - phải}
cd|lenh|đặt x bằng (-120)
dk|c|liên tục
dk|c|lặp lại (4)
dk|c|nếu ‹pt:(cb:trả lời) = (15)› thì
dk|c|lặp lại cho đến khi ‹cb:đang chạm [cạnh] ?›
dk|c|nếu ‹cb:phím [mũi tên lên] được bấm?› thì
dk|lenh|dừng lại {tất cả}
dk|lenh|đợi (1) giây
ht|lenh|hiện
ht|lenh|ẩn
ht|lenh|nghĩ (Hmm...) trong (2) giây
ht|lenh|nói (Đúng rồi!) trong (2) giây
ht|lenh|nói (pt:kết hợp (Chào ) (cb:trả lời)) trong (2) giây
ht|lenh|thay đổi hiệu ứng {màu} một lượng (25)
ht|lenh|trang phục kế tiếp
ht|lenh|đặt kích thước thành (100) %
ht|lenh|đổi kích thước một lượng (10)
sk|mu|Khi bấm vào nhân vật này
sk|mu|Khi bấm vào ⚑
sk|mu|khi bấm phím {phím trắng}
toi|mu|định nghĩa {HÌNH VUÔNG}
`.trim().split('\n').map((l) => l.split('|'));

describe('khối lệnh Scratch', () => {
  it('nhận đúng nhóm lệnh và hình dạng qua câu chữ, khớp với khai báo của tệp gốc', () => {
    for (const [cat, shape, label] of SOURCE) {
      const s = parseStep(label);
      expect([label, s.cat, s.shape]).toEqual([label, cat, shape]);
    }
  });

  it('khối tự định nghĩa và câu chữ thường: không đoán bừa nhóm', () => {
    expect(parseStep('HÌNH VUÔNG').cat).toBeNull();
    expect(parseStep('Rửa tay bằng xà phòng').cat).toBeNull();
  });

  it('đếm bậc thụt vào của khối nằm trong "lặp lại" / "nếu … thì"', () => {
    expect(parseStep('– nói (Đúng rồi!) trong (2) giây')).toMatchObject({ depth: 1, cat: 'ht', label: 'nói (Đúng rồi!) trong (2) giây' });
    expect(parseStep('– – di chuyển (10) bước').depth).toBe(2);
    expect(parseStep('nếu không thì')).toMatchObject({ depth: 0, cat: 'dk', shape: 'else' });
  });

  it('tách nhãn thành ô nhập, ô chọn, ô màu, khối báo cáo và điều kiện lồng nhau', () => {
    expect(splitParts('Khi bấm vào ⚑')).toEqual([{ t: 'chu', v: 'Khi bấm vào' }, { t: 'co' }]);
    expect(splitParts('chọn bút màu (#e53935)')[1]).toEqual({ t: 'mau', v: '#e53935' });
    expect(splitParts('phát âm thanh [Meo] đến hết')[1]).toEqual({ t: 'chon', v: 'Meo', square: false });
    expect(splitParts('đặt {a} thành (0)').slice(1)).toEqual([{ t: 'chon', v: 'a', square: true }, { t: 'chu', v: 'thành' }, { t: 'o', v: '0' }]);
    expect(splitParts('nếu ‹pt:(cb:trả lời) = (15)› thì')).toEqual([
      { t: 'chu', v: 'nếu' },
      { t: 'giac', cat: 'pt', parts: [{ t: 'bao', cat: 'cb', parts: [{ t: 'chu', v: 'trả lời' }] }, { t: 'chu', v: '=' }, { t: 'o', v: '15' }] },
      { t: 'chu', v: 'thì' },
    ]);
    expect(splitParts('nói (pt:kết hợp (Chào ) (cb:trả lời)) trong (2) giây')[1]).toEqual({
      t: 'bao', cat: 'pt', parts: [{ t: 'chu', v: 'kết hợp' }, { t: 'o', v: 'Chào ' }, { t: 'bao', cat: 'cb', parts: [{ t: 'chu', v: 'trả lời' }] }],
    });
  });

  it('ngoặc không khép: giữ nguyên là chữ, không làm hỏng màn làm bài', () => {
    expect(splitParts('di chuyển (10 bước')).toEqual([{ t: 'chu', v: 'di chuyển (10 bước' }]);
  });

  it('chỉ vẽ khối cho câu ghép chương trình Scratch, không đụng tới câu sắp xếp thường', () => {
    expect(isScratchSteps(['Khi bấm vào ⚑', 'hỏi (Tên bạn là gì?) và đợi', 'nói (pt:kết hợp (Chào ) (cb:trả lời)) trong (2) giây', 'phát âm thanh [Meo] đến hết'])).toBe(true);
    expect(isScratchSteps(['Khi bấm vào ⚑', 'đặt bút', '– HÌNH VUÔNG', 'nhấc bút'])).toBe(true);
    expect(isScratchSteps(['Rửa rau', 'Thái rau', 'Xào rau', 'Bày ra đĩa'])).toBe(false);
    expect(isScratchSteps(['Hiện tượng bay hơi', 'Ngưng tụ', 'Mưa'])).toBe(false); // không có khối mũ
    expect(isScratchSteps(['Khi trời mưa', 'Mang áo mưa', 'Đi học', 'Về nhà'])).toBe(false); // "Khi…" nhưng không phải lệnh Scratch
  });

  it('hai khối giống hệt nhau đổi chỗ cho nhau vẫn được chấm đúng', () => {
    const q = newQuestion('reorder');
    q.options = ['Khi bấm vào ⚑', 'di chuyển (30) bước', 'xoay ↻ (90) độ', 'di chuyển (30) bước'].map((t, i) => opt(t, { order_index: i }));
    const [a, b, c, d] = q.options.map((o) => o.option_id);
    expect(gradeRatio(q, { kind: 'order', option_ids: [a, b, c, d] })).toBe(1);
    expect(gradeRatio(q, { kind: 'order', option_ids: [a, d, c, b] })).toBe(1); // đổi chỗ hai khối "di chuyển (30) bước"
    expect(gradeRatio(q, { kind: 'order', option_ids: [a, c, b, d] })).toBe(0);
    expect(reorderRight(q, [a, c, b, d])).toEqual([true, false, false, true]);
    expect(gradeRatio(q, { kind: 'order', option_ids: [a, b, c, 'la'] })).toBe(0);
  });

  it('nhập từ phiếu HTML: giữ cả nhánh "nếu không thì" của khối nếu … thì', () => {
    const cau = {
      kieu: 'scratch', de: 'Đố phép cộng',
      khoi: { co: ['sk', 'mu', 'Khi bấm vào ⚑'], hoi: ['cb', 'lenh', 'hỏi (7 + 8 bằng bao nhiêu?) và đợi'], neu: ['dk', 'ce', 'nếu ‹pt:(cb:trả lời) = (15)› thì'], dung: ['ht', 'lenh', 'nói (Đúng rồi!) trong (2) giây'], sai: ['ht', 'lenh', 'nói (Chưa đúng, thử lại!) trong (2) giây'] },
      dap: ['co', 'hoi', ['neu', ['dung'], ['sai']]],
    };
    const r = phieuToQuestions(`<script>
const PHIEU = ${JSON.stringify({ cau: [cau] })};
</script>`)!;
    const steps = r.questions[0].options.map((o) => o.text.replace(/&gt;/g, '>'));
    expect(steps).toEqual(['Khi bấm vào ⚑', 'hỏi (7 + 8 bằng bao nhiêu?) và đợi', 'nếu ‹pt:(cb:trả lời) = (15)› thì', '– nói (Đúng rồi!) trong (2) giây', 'nếu không thì', '– nói (Chưa đúng, thử lại!) trong (2) giây']);
    expect(isScratchSteps(steps)).toBe(true);
  });
});
