import { Link } from 'react-router-dom';
import { ArrowLeft, BookOpenCheck, Download, FileText } from 'lucide-react';
import { Brand } from '../App';
import { AppFooter } from '../components/AppFooter';
import { currentAccount } from '../lib/account';
import '../help.css';

/** Một chủ đề hướng dẫn: vài bước chính ngay trên trang, phần đầy đủ có ảnh đánh số nằm trong tệp PDF (public/huong-dan). */
interface Topic { file: string; title: string; pages: number; who: string; summary: string; steps: string[] }

export const HELP_TOPICS: Topic[] = [
  {
    file: '01-bat-dau-dang-nhap.pdf', title: 'Bắt đầu và đăng nhập', pages: 6, who: 'Giáo viên, học sinh',
    summary: 'Phần mềm làm được gì, trang chủ, đăng nhập bằng tài khoản hoặc Gmail, gói dùng thử, quên mật khẩu.',
    steps: ['Mở trang chủ, bấm Dành cho giáo viên.', 'Chọn vai trò Giáo viên.', 'Nhập tên đăng nhập và mật khẩu, hoặc bấm nút đăng nhập bằng Google.', 'Bấm Đăng nhập để vào Thư viện.'],
  },
  {
    file: '02-thu-vien-bo-de.pdf', title: 'Thư viện bộ đề', pages: 6, who: 'Giáo viên',
    summary: 'Tìm, sắp xếp theo khối lớp và môn, nhân bản, chuyển, xóa bộ đề; thư viện công cộng; chơi thử.',
    steps: ['Vào Thư viện.', 'Chọn khối lớp và môn ở cột trái để lọc.', 'Trên thẻ bộ đề, bấm Sửa, Nhân bản, Chuyển hoặc Xóa.', 'Bấm Tổ chức để mở phòng cho học sinh.'],
  },
  {
    file: '03-soan-cau-hoi.pdf', title: 'Soạn câu hỏi (7 dạng)', pages: 11, who: 'Giáo viên',
    summary: 'Tạo bộ đề, soạn bảy dạng câu hỏi, thêm ảnh, âm thanh, video, lời giải, thời gian và điểm từng câu.',
    steps: ['Bấm Tạo bộ đề, gõ tên và chọn khối lớp, môn.', 'Bấm Thêm câu hỏi và chọn dạng câu.', 'Gõ nội dung, các phương án, đánh dấu đáp án đúng.', 'Chọn thời gian và điểm.', 'Bấm Lưu & soạn câu tiếp.'],
  },
  {
    file: '04-nhap-de-ai-chia-se.pdf', title: 'Nhập đề, AI sinh đề và chia sẻ', pages: 8, who: 'Giáo viên',
    summary: 'Lấy câu hỏi từ Word, PDF, Excel, trang Wayground, Google Form; nhờ AI soạn; ghép từ kho câu hỏi; chia sẻ cho đồng nghiệp.',
    steps: ['Trong Thư viện, bấm Nhập từ tệp.', 'Tải tài liệu lên hoặc dán nội dung đề.', 'Chọn cách xử lý rồi bấm Bóc tách đề.', 'Kiểm tra từng câu.', 'Bấm Lưu thành bộ đề mới.'],
  },
  {
    file: '05-to-chuc-buoi-hoc.pdf', title: 'Tổ chức buổi học', pages: 14, who: 'Giáo viên, học sinh',
    summary: 'Bốn hình thức tổ chức, phòng chờ có mã PIN và mã QR, điều khiển câu hỏi, thống kê, bảng xếp hạng, kết thúc.',
    steps: ['Bấm Tổ chức trên bộ đề.', 'Chọn hình thức và các tùy chọn, bấm Mở phòng chờ.', 'Chiếu mã PIN và mã QR cho học sinh vào.', 'Bấm Bắt đầu, sau mỗi câu bấm Câu tiếp theo.', 'Bấm Kết thúc để xem bục vinh danh và báo cáo.'],
  },
  {
    file: '06-the-giay-kiem-tra.pdf', title: 'Thẻ trả lời giấy và bài kiểm tra', pages: 11, who: 'Giáo viên, học sinh',
    summary: 'In thẻ A B C D, lập lớp, quét thẻ bằng điện thoại; bài kiểm tra có mã số học sinh và chống gian lận.',
    steps: ['Vào Trên lớp, tải PDF bộ thẻ và in.', 'Bấm Thêm lớp, dán danh sách học sinh.', 'Đặt mã số học sinh nếu sẽ làm bài kiểm tra.', 'Chọn bộ đề, bấm Tạo buổi học.', 'Quét mã QR bằng điện thoại để quét thẻ cả lớp.'],
  },
  {
    file: '07-bao-cao-cai-dat.pdf', title: 'Báo cáo, cài đặt và xử lý sự cố', pages: 7, who: 'Giáo viên',
    summary: 'Xem và xuất báo cáo, kết nối Google Drive, cập nhật máy chủ, sao lưu, khóa Gemini, mật khẩu, bản cài Windows, sự cố thường gặp.',
    steps: ['Vào Báo cáo, bấm Xem báo cáo của buổi cần xem.', 'Xuất Excel hoặc PDF nếu cần lưu hồ sơ.', 'Vào Cài đặt để kết nối Google Drive (5 bước).', 'Bấm Tải file sao lưu toàn bộ mỗi tháng một lần.'],
  },
  {
    file: '08-quan-tri.pdf', title: 'Dành cho quản trị', pages: 4, who: 'Quản trị',
    summary: 'Cấp, khóa, đặt lại mật khẩu tài khoản giáo viên; mở gói đầy đủ; sao lưu và khôi phục tài khoản.',
    steps: ['Đăng nhập với vai trò Quản trị.', 'Bấm Cấp tài khoản để tạo tài khoản giáo viên.', 'Bấm Mở đầy đủ cho tài khoản dùng thử.', 'Bấm Tải tệp quản trị (.json) để sao lưu.'],
  },
];

const FULL = { file: 'huong-dan-day-du.pdf', pages: 69 };
const pdfUrl = (file: string) => `${import.meta.env.BASE_URL}huong-dan/${file}`;

export default function Help() {
  // Bản cài Windows không mở tab mới: tải tệp về máy (hộp thoại Lưu của Windows) rồi mở bằng trình đọc PDF
  const desktop = !!(window as unknown as { quizziDesktop?: { isDesktop?: boolean } }).quizziDesktop?.isDesktop;
  const open = desktop ? { download: true } : { target: '_blank', rel: 'noopener' };
  const acc = currentAccount();
  return (
    <>
      <header className="topbar">
        <Brand />
        <nav className="topnav">
          <Link to={acc ? '/teacher' : '/'} className="btn ghost"><ArrowLeft size={18} /> {acc ? 'Về thư viện' : 'Trang chủ'}</Link>
        </nav>
      </header>
      <main className="page help">
        <h1 className="help-title"><BookOpenCheck size={30} aria-hidden /> Hướng dẫn sử dụng</h1>
        <p className="muted help-lead">
          Mỗi chủ đề có vài bước chính ngay bên dưới. Muốn xem kỹ, thầy cô mở tệp PDF của chủ đề đó: mỗi thao tác có ảnh chụp màn hình và các số 1, 2, 3… chỉ đúng chỗ cần bấm.
        </p>
        <a className="card help-full" href={pdfUrl(FULL.file)} {...open}>
          <span className="btn primary icon" aria-hidden><Download size={22} /></span>
          <span>
            <b>{desktop ? 'Tải' : 'Mở'} toàn bộ hướng dẫn trong một tệp PDF</b>
            <span className="muted">Đủ 8 phần, {FULL.pages} trang, có mục lục. Hợp để in hoặc gửi cho đồng nghiệp.</span>
          </span>
        </a>
        <div className="help-grid">
          {HELP_TOPICS.map((t, i) => (
            <section className="card help-card" key={t.file} aria-labelledby={`help-${i}`}>
              <div className="row between">
                <span className="badge blue">Phần {i + 1}</span>
                <span className="badge">{t.who}</span>
              </div>
              <h2 id={`help-${i}`}>{t.title}</h2>
              <p className="muted">{t.summary}</p>
              <ol className="help-steps">
                {t.steps.map((s) => <li key={s}>{s}</li>)}
              </ol>
              <a className="btn primary" href={pdfUrl(t.file)} {...open} aria-label={`${desktop ? 'Tải' : 'Mở'} PDF hướng dẫn ${t.title}, ${t.pages} trang`}>
                <FileText size={18} aria-hidden /> {desktop ? 'Tải' : 'Mở'} PDF có ảnh từng bước <span className="help-pages">{t.pages} trang</span>
              </a>
            </section>
          ))}
        </div>
      </main>
      <AppFooter />
    </>
  );
}
