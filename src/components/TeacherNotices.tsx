// Thông báo đầu mọi trang giáo viên: đang đăng nhập bằng tài khoản nào, và nhắc khi chưa có thư mục lưu trữ cá nhân.
// (Nhắc cập nhật Apps Script lên bản mới: ScriptUpdateNotice trong ScriptUpdate.tsx.)
import { Link, useLocation } from 'react-router-dom';
import { FolderOpen, TriangleAlert, UserRound } from 'lucide-react';
import { currentAccount } from '../lib/account';
import { loadSettings } from '../lib/settings';

export function TeacherNotices() {
  const acc = currentAccount();
  const onSettings = useLocation().pathname.startsWith('/teacher/settings');
  if (!acc) return null;
  const s = loadSettings();
  const noFolder = !(s.backend === 'drive' && s.scriptUrl);
  // Tài khoản Gmail: hiện địa chỉ thư; tài khoản do quản trị cấp: hiện tên đăng nhập
  const id = acc.google && acc.email ? acc.email : acc.username;
  return (
    <>
      <div className="acc-notice" role="status">
        <UserRound size={18} />
        <span>Thầy cô đang đăng nhập bằng tài khoản: <b>{id}</b>{acc.name && acc.name !== id ? <> ({acc.name})</> : null}</span>
      </div>
      {/* Trang Cài đặt đã có sẵn khung báo và 5 bước ngay bên dưới, không nhắc hai lần */}
      {noFolder && !onSettings && (
        <div className="script-notice" role="alert">
          <TriangleAlert size={22} />
          <span>
            <b>Thầy cô chưa cập nhật thư mục lưu trữ.</b>
            <small>Thầy cô cần cập nhật thư mục lưu trữ dữ liệu câu hỏi cá nhân trên Google Drive. Khi chưa có thư mục, bộ câu hỏi chỉ nằm trong trình duyệt của máy này.</small>
          </span>
          <Link className="btn sm primary" to="/teacher/settings"><FolderOpen size={16} /> Cập nhật thư mục</Link>
        </div>
      )}
    </>
  );
}
