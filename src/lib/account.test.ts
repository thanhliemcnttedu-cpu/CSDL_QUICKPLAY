// Chạy mã thật của máy chủ tài khoản (apps-script-admin/Code.gs) trong Node với dịch vụ Google giả lập.
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { decryptVault, deriveKey, encryptVault } from './account';

const require = createRequire(import.meta.url);
const { createAdmin } = require('../../apps-script-admin/gas-harness.cjs') as {
  createAdmin: (opts?: { folderId?: string; drive?: Map<string, Map<string, { content: string; at: number }>> }) => { adminKey: string; post: (b: Record<string, unknown>) => { ok: boolean; data?: any; error?: string }; store: Map<string, string>; mails: { to: string; subject: string; body: string }[]; drive: Map<string, Map<string, { content: string; at: number }>> };
};

describe('máy chủ tài khoản', () => {
  it('quản trị cấp tài khoản; giáo viên đăng nhập, lưu két, bị khóa thì mất phiên', () => {
    const a = createAdmin();
    const k = a.adminKey;
    expect(a.post({ action: 'adminList', admin_key: 'sai' }).ok).toBe(false);
    expect(a.post({ action: 'adminCreate', admin_key: k, username: 'Lan.Nguyen', name: 'Nguyễn Thị Lan', password: '12345' }).error).toMatch(/6 đến 72/);
    expect(a.post({ action: 'adminCreate', admin_key: k, username: 'Lan.Nguyen', name: 'Nguyễn Thị Lan', password: 'matkhau1' }).data.username).toBe('lan.nguyen');
    expect(a.post({ action: 'adminCreate', admin_key: k, username: 'lan.nguyen', name: 'X', password: 'matkhau1' }).error).toMatch(/đã tồn tại/);

    // sai mật khẩu và tài khoản không tồn tại cho cùng một thông báo
    const wrong = a.post({ action: 'login', username: 'lan.nguyen', password: 'sai-roi' });
    const none = a.post({ action: 'login', username: 'khong.co', password: 'sai-roi' });
    expect(wrong.ok).toBe(false);
    expect(wrong.error).toBe(none.error);

    const login = a.post({ action: 'login', username: 'LAN.nguyen', password: 'matkhau1' });
    expect(login.data).toMatchObject({ username: 'lan.nguyen', name: 'Nguyễn Thị Lan', vault: '' });
    const token = login.data.token as string;
    expect(a.post({ action: 'saveVault', username: 'lan.nguyen', token: 'gia', vault: 'x' }).ok).toBe(false);
    expect(a.post({ action: 'saveVault', username: 'lan.nguyen', token, vault: 'ket-da-ma-hoa' }).ok).toBe(true);
    expect(a.post({ action: 'login', username: 'lan.nguyen', password: 'matkhau1' }).data.vault).toBe('ket-da-ma-hoa');

    // mật khẩu không lưu dạng rõ; két quản trị thấy được chỉ là chuỗi đã mã hóa do trình duyệt gửi lên
    // từ bản 1.4.0 máy chủ giữ mật khẩu ở trường pw để quản trị xem lại được (theo yêu cầu của chủ hệ thống); vẫn có bản băm để kiểm tra đăng nhập
    expect(JSON.parse(a.store.get('U_lan.nguyen')!)).toMatchObject({ pw: 'matkhau1', pw_by: 'admin' });
    expect(JSON.parse(a.store.get('U_lan.nguyen')!).hash).toMatch(/^[0-9a-f]{64}$/);
    expect(a.post({ action: 'adminList', admin_key: k }).data[0]).toMatchObject({ username: 'lan.nguyen', configured: true, locked: false });

    // khóa tài khoản: phiên đang mở mất hiệu lực, không đăng nhập lại được
    const fresh = a.post({ action: 'login', username: 'lan.nguyen', password: 'matkhau1' }).data.token;
    expect(a.post({ action: 'check', username: 'lan.nguyen', token: fresh }).ok).toBe(true);
    a.post({ action: 'adminSetLocked', admin_key: k, username: 'lan.nguyen', locked: true });
    expect(a.post({ action: 'check', username: 'lan.nguyen', token: fresh }).ok).toBe(false);
    expect(a.post({ action: 'login', username: 'lan.nguyen', password: 'matkhau1' }).error).toMatch(/bị khóa/);
    a.post({ action: 'adminSetLocked', admin_key: k, username: 'lan.nguyen', locked: false });

    // đặt lại mật khẩu: mật khẩu cũ hết dùng, két cũ bị bỏ
    a.post({ action: 'adminResetPassword', admin_key: k, username: 'lan.nguyen', password: 'moi-hoan-toan' });
    expect(a.post({ action: 'login', username: 'lan.nguyen', password: 'matkhau1' }).ok).toBe(false);
    expect(a.post({ action: 'login', username: 'lan.nguyen', password: 'moi-hoan-toan' }).data.vault).toBe('');
  });

  it('sổ mã PIN: giáo viên ghi mã phòng, học sinh tra mã ra máy chủ của giáo viên', () => {
    const a = createAdmin();
    const mk = (u: string) => {
      a.post({ action: 'adminCreate', admin_key: a.adminKey, username: u, name: u, password: 'matkhau1' });
      return a.post({ action: 'login', username: u, password: 'matkhau1' }).data.token as string;
    };
    const lan = mk('lan');
    const binh = mk('binh');
    const refLan = 'AKfycb_LAN_0123456789abcdefghij';
    const refBinh = 'AKfycb_BINH_0123456789abcdefghi';
    const look = (pin: string) => a.post({ action: 'pinLookup', pin });

    expect(look('456288').data.refs).toEqual([]); // chưa ai mở phòng với mã này
    // phải đăng nhập mới ghi được; mã và địa chỉ phải đúng dạng
    expect(a.post({ action: 'pinRegister', username: 'lan', token: 'gia', pin: '456288', ref: refLan }).ok).toBe(false);
    expect(a.post({ action: 'pinRegister', username: 'lan', token: lan, pin: '45628', ref: refLan }).error).toMatch(/6 chữ số/);
    expect(a.post({ action: 'pinRegister', username: 'lan', token: lan, pin: '456288', ref: 'https://evil.example/x' }).ok).toBe(false);
    expect(a.post({ action: 'pinRegister', username: 'lan', token: lan, pin: '456288', ref: refLan }).data).toMatchObject({ pin: '456288', hours: 12 });
    expect(look('456288').data.refs).toEqual([refLan]); // học sinh không cần tài khoản
    expect(look('abc').ok).toBe(false);

    // ghi lại cùng mã: không sinh dòng trùng; giáo viên khác trùng mã: giữ cả hai, dòng mới nhất đứng trước
    a.post({ action: 'pinRegister', username: 'lan', token: lan, pin: '456288', ref: refLan });
    expect(look('456288').data.refs).toEqual([refLan]);
    a.post({ action: 'pinRegister', username: 'binh', token: binh, pin: '456288', ref: refBinh });
    expect(look('456288').data.refs).toEqual([refBinh, refLan]);

    // kết thúc phòng: chỉ bỏ dòng của chính mình
    expect(a.post({ action: 'pinRelease', username: 'binh', token: binh, pin: '456288' }).ok).toBe(true);
    expect(look('456288').data.refs).toEqual([refLan]);

    // mã hết hạn thì không tra ra nữa; bài có hạn nộp giữ được dài ngày nhưng không quá 45 ngày
    const row = JSON.parse(a.store.get('PIN_456288')!);
    row[0].exp = Date.now() - 1000;
    a.store.set('PIN_456288', JSON.stringify(row));
    expect(look('456288').data.refs).toEqual([]);
    expect(a.post({ action: 'pinRegister', username: 'lan', token: lan, pin: '111222', ref: refLan, hours: 99999 }).data.hours).toBe(45 * 24);

    // sổ không lẫn vào danh sách tài khoản và tệp sao lưu
    expect(a.post({ action: 'adminList', admin_key: a.adminKey }).data.map((x: { username: string }) => x.username)).toEqual(['binh', 'lan']);
    expect(JSON.stringify(a.post({ action: 'adminExport', admin_key: a.adminKey }).data)).not.toContain(refLan);
    // tài khoản bị khóa thì không ghi được mã mới
    a.post({ action: 'adminSetLocked', admin_key: a.adminKey, username: 'lan', locked: true });
    expect(a.post({ action: 'pinRegister', username: 'lan', token: lan, pin: '333444', ref: refLan }).ok).toBe(false);
  });

  it('nhập sai quá 8 lần thì tạm khóa đăng nhập, kể cả khi sau đó nhập đúng', () => {
    const a = createAdmin();
    a.post({ action: 'adminCreate', admin_key: a.adminKey, username: 'binh', name: 'Bình', password: 'dung-roi' });
    for (let i = 0; i < 8; i++) a.post({ action: 'login', username: 'binh', password: 'sai' + i });
    expect(a.post({ action: 'login', username: 'binh', password: 'dung-roi' }).error).toMatch(/quá nhiều lần/);
  });

  it('két cấu hình: chỉ mở được bằng đúng mật khẩu của giáo viên', async () => {
    const v = { scriptUrl: 'https://script.google.com/macros/s/abc/exec', teacherKey: 'KHOA', folderUrl: 'https://drive.google.com/drive/folders/xyz' };
    const key = await deriveKey('lan.nguyen', 'matkhau1');
    const sealed = await encryptVault(key, v);
    expect(sealed).not.toContain('KHOA');
    expect(await decryptVault(key, sealed)).toEqual(v);
    expect(await decryptVault(await deriveKey('lan.nguyen', 'mat-khau-khac'), sealed)).toBeNull();
    expect(await decryptVault(await deriveKey('nguoi.khac', 'matkhau1'), sealed)).toBeNull();
  });

  it('quản trị đăng nhập bằng tên tài khoản và mật khẩu tự đặt', () => {
    const a = createAdmin();
    expect(a.post({ action: 'adminStatus' }).data).toEqual({ has_admin: false, folder: false });
    // chưa thiết lập thì không đăng nhập được; thiết lập phải có ADMIN_KEY đúng và mật khẩu đủ dài
    expect(a.post({ action: 'adminLogin', username: 'adminquantri', password: 'bat-ky-123' }).error).toMatch(/Chưa thiết lập/);
    expect(a.post({ action: 'adminInit', admin_key: 'sai', username: 'adminquantri', password: 'mat-khau-dai' }).error).toMatch(/ADMIN_KEY/);
    expect(a.post({ action: 'adminInit', admin_key: a.adminKey, username: 'adminquantri', password: 'ngan' }).error).toMatch(/8 đến 72/);
    const first = a.post({ action: 'adminInit', admin_key: a.adminKey, username: 'AdminQuanTri', password: 'mat-khau-dai' });
    expect(first.data.username).toBe('adminquantri');
    expect(a.post({ action: 'adminStatus' }).data).toEqual({ has_admin: true, folder: false });
    // mật khẩu không được lưu dạng rõ
    expect([...a.store.values()].join('|')).not.toContain('mat-khau-dai');

    // đăng nhập: sai tên hoặc sai mật khẩu đều báo cùng một câu
    expect(a.post({ action: 'adminLogin', username: 'adminquantri', password: 'sai-mat-khau' }).error).toMatch(/không đúng/);
    expect(a.post({ action: 'adminLogin', username: 'nguoikhac', password: 'mat-khau-dai' }).error).toMatch(/không đúng/);
    const t = a.post({ action: 'adminLogin', username: 'adminquantri', password: 'mat-khau-dai' }).data.token;
    expect(a.post({ action: 'adminList', admin_token: t }).ok).toBe(true);
    expect(a.post({ action: 'adminList', admin_token: 'gia-mao' }).error).toMatch(/hết hạn/);
    expect(a.post({ action: 'adminList', admin_token: first.data.token }).ok).toBe(false); // đăng nhập mới thay phiên cũ

    // đổi mật khẩu, đăng xuất
    expect(a.post({ action: 'adminChangePassword', admin_token: t, password: 'sai', new_password: 'mat-khau-moi-1' }).error).toMatch(/hiện tại/);
    expect(a.post({ action: 'adminChangePassword', admin_token: t, password: 'mat-khau-dai', new_password: 'mat-khau-moi-1' }).data.changed).toBe(true);
    a.post({ action: 'adminLogout', admin_token: t });
    expect(a.post({ action: 'adminList', admin_token: t }).ok).toBe(false);
    expect(a.post({ action: 'adminLogin', username: 'adminquantri', password: 'mat-khau-dai' }).ok).toBe(false);
    expect(a.post({ action: 'adminLogin', username: 'adminquantri', password: 'mat-khau-moi-1' }).ok).toBe(true);

    // sai quá 8 lần thì tạm khóa, kể cả khi sau đó nhập đúng; ADMIN_KEY vẫn đặt lại được
    for (let i = 0; i < 8; i++) a.post({ action: 'adminLogin', username: 'adminquantri', password: 'sai-' + i });
    expect(a.post({ action: 'adminLogin', username: 'adminquantri', password: 'mat-khau-moi-1' }).error).toMatch(/quá nhiều lần/);
    expect(a.post({ action: 'adminInit', admin_key: a.adminKey, username: 'adminquantri', password: 'dat-lai-bang-khoa' }).ok).toBe(true);
    expect(a.post({ action: 'adminLogin', username: 'adminquantri', password: 'dat-lai-bang-khoa' }).ok).toBe(true);
  });

  it('giáo viên khai báo email khôi phục và tự đặt lại mật khẩu bằng mã gửi qua email', () => {
    const a = createAdmin();
    a.post({ action: 'adminCreate', admin_key: a.adminKey, username: 'lan.nguyen', name: 'Nguyễn Thị Lan', password: 'matkhau1' });
    const s1 = a.post({ action: 'login', username: 'lan.nguyen', password: 'matkhau1' }).data;
    a.post({ action: 'saveVault', username: 'lan.nguyen', token: s1.token, vault: 'KET-DA-MA-HOA' });

    // chưa khai báo email (hoặc tài khoản không tồn tại): cùng một câu trả lời, không gửi thư
    const none = a.post({ action: 'forgotStart', username: 'lan.nguyen' }).error;
    expect(none).toMatch(/chưa khai báo email/);
    expect(a.post({ action: 'forgotStart', username: 'khong.co' }).error).toBe(none);
    expect(a.mails).toHaveLength(0);

    // khai báo email: phải đúng mật khẩu hiện tại và đúng dạng email
    expect(a.post({ action: 'setRecoveryEmail', username: 'lan.nguyen', token: s1.token, email: 'lan@example.com', password: 'sai' }).error).toMatch(/hiện tại không đúng/);
    expect(a.post({ action: 'setRecoveryEmail', username: 'lan.nguyen', token: s1.token, email: 'khong-phai-email', password: 'matkhau1' }).error).toMatch(/email chưa đúng/);
    expect(a.post({ action: 'setRecoveryEmail', username: 'lan.nguyen', token: s1.token, email: ' Lan@Example.com ', password: 'matkhau1' }).data.recovery_email).toBe('lan@example.com');
    expect(a.post({ action: 'adminList', admin_key: a.adminKey }).data[0].has_email).toBe(true);

    // gửi mã: email trả về đã che bớt, thư tới đúng địa chỉ, mã 6 số không lưu dạng rõ, không gửi dồn dập
    const st = a.post({ action: 'forgotStart', username: 'lan.nguyen' });
    expect(st.data.email).toBe('l***@example.com'); // tên ngắn: chỉ để lại chữ đầu
    expect(a.mails).toHaveLength(1);
    expect(a.mails[0].to).toBe('lan@example.com');
    const code = a.mails[0].body.match(/là: (\d{6})/)![1];
    expect([...a.store.values()].join('|')).not.toContain(code);
    expect(a.post({ action: 'forgotStart', username: 'lan.nguyen' }).error).toMatch(/chờ 1 phút/);

    // sai mã thì bị đếm; đúng mã thì đổi được mật khẩu, mã chỉ dùng một lần
    const wrong = code === '000000' ? '111111' : '000000';
    expect(a.post({ action: 'forgotFinish', username: 'lan.nguyen', code: wrong, new_password: 'moi-123456' }).error).toMatch(/còn 4 lần/);
    expect(a.post({ action: 'forgotFinish', username: 'lan.nguyen', code, new_password: '123' }).error).toMatch(/6 đến 72/);
    expect(a.post({ action: 'forgotFinish', username: 'lan.nguyen', code, new_password: 'moi-123456' }).data.changed).toBe(true);
    expect(a.post({ action: 'forgotFinish', username: 'lan.nguyen', code, new_password: 'lan-nua-123' }).ok).toBe(false);

    // mật khẩu cũ và phiên cũ hết hiệu lực; két cũ bị bỏ; email khôi phục vẫn còn
    expect(a.post({ action: 'login', username: 'lan.nguyen', password: 'matkhau1' }).ok).toBe(false);
    expect(a.post({ action: 'check', username: 'lan.nguyen', token: s1.token }).ok).toBe(false);
    const s2 = a.post({ action: 'login', username: 'lan.nguyen', password: 'moi-123456' }).data;
    expect(s2.vault).toBe('');
    expect(s2.recovery_email).toBe('lan@example.com');

    // nhập sai mã 5 lần thì mã bị hủy
    const acc = JSON.parse(a.store.get('U_lan.nguyen')!);
    acc.reset = undefined;
    a.store.set('U_lan.nguyen', JSON.stringify(acc));
    a.post({ action: 'forgotStart', username: 'lan.nguyen' });
    // (thư thứ hai là thư báo mật khẩu mới của lần đặt lại trước; thư mã xác nhận lần này là thư cuối)
    const code2 = a.mails[a.mails.length - 1].body.match(/là: (\d{6})/)![1];
    const bad = code2 === '999999' ? '888888' : '999999';
    for (let i = 0; i < 5; i++) a.post({ action: 'forgotFinish', username: 'lan.nguyen', code: bad, new_password: 'moi-123456' });
    expect(a.post({ action: 'forgotFinish', username: 'lan.nguyen', code: code2, new_password: 'moi-654321' }).error).toMatch(/quá nhiều lần|gửi mã/);

    // tài khoản bị khóa thì không xin mã được; không gửi được thư thì báo lỗi rõ
    a.post({ action: 'adminSetLocked', admin_key: a.adminKey, username: 'lan.nguyen', locked: true });
    expect(a.post({ action: 'forgotStart', username: 'lan.nguyen' }).error).toMatch(/đang bị khóa/);
  });

  it('quản trị khai báo email khôi phục và tự đặt lại mật khẩu bằng mã', () => {
    const a = createAdmin();
    const t = a.post({ action: 'adminInit', admin_key: a.adminKey, username: 'adminquantri', password: 'mat-khau-dai' }).data.token;
    // chưa khai báo email, hoặc sai tên tài khoản: cùng một câu, không gửi thư
    const none = a.post({ action: 'adminForgotStart', username: 'adminquantri' }).error;
    expect(none).toMatch(/chưa khai báo email/);
    expect(a.post({ action: 'adminForgotStart', username: 'nguoikhac' }).error).toBe(none);
    expect(a.mails).toHaveLength(0);

    expect(a.post({ action: 'adminSetEmail', email: 'qt@example.com', password: 'mat-khau-dai' }).ok).toBe(false); // phải đang đăng nhập
    expect(a.post({ action: 'adminSetEmail', admin_token: t, email: 'qt@example.com', password: 'sai' }).error).toMatch(/hiện tại không đúng/);
    expect(a.post({ action: 'adminSetEmail', admin_token: t, email: 'quantri@example.com', password: 'mat-khau-dai' }).data.recovery_email).toBe('quantri@example.com');

    expect(a.post({ action: 'adminForgotStart', username: 'adminquantri' }).data.email).toBe('qu***i@example.com');
    const code = a.mails[0].body.match(/là: (\d{6})/)![1];
    expect(a.post({ action: 'adminForgotFinish', username: 'adminquantri', code, new_password: 'ngan' }).error).toMatch(/8 đến 72/);
    const done = a.post({ action: 'adminForgotFinish', username: 'adminquantri', code, new_password: 'mat-khau-moi-2' });
    expect(done.data.recovery_email).toBe('quantri@example.com');
    expect(a.post({ action: 'adminList', admin_token: done.data.token }).ok).toBe(true);
    expect(a.post({ action: 'adminList', admin_token: t }).ok).toBe(false); // phiên cũ hết hiệu lực
    expect(a.post({ action: 'adminLogin', username: 'adminquantri', password: 'mat-khau-dai' }).ok).toBe(false);
    expect(a.post({ action: 'adminForgotFinish', username: 'adminquantri', code, new_password: 'lan-nua-12345' }).ok).toBe(false); // mã dùng một lần

    // đặt lại bằng ADMIN_KEY vẫn giữ email khôi phục
    expect(a.post({ action: 'adminInit', admin_key: a.adminKey, username: 'adminquantri', password: 'dat-lai-khoa-1' }).data.recovery_email).toBe('quantri@example.com');
  });

  it('máy chủ tài khoản sao lưu vào thư mục Google Drive và tự khôi phục khi cài lại', () => {
    const FOLDER = '1AbCdEfGhIjKlMnOpQrStUvWxYz012345';
    const a = createAdmin({ folderId: FOLDER });
    expect(a.post({ action: 'ping' }).data.folder).toBe(true);
    const t = a.post({ action: 'adminInit', admin_key: a.adminKey, username: 'adminquantri', password: 'mat-khau-dai' }).data.token;
    a.post({ action: 'adminCreate', admin_token: t, username: 'lan.nguyen', name: 'Nguyễn Thị Lan', password: 'matkhau1' });
    a.post({ action: 'adminCreate', admin_token: t, username: 'binh.tran', name: 'Trần Văn Bình', password: 'matkhau2' });
    const s1 = a.post({ action: 'login', username: 'lan.nguyen', password: 'matkhau1' }).data;
    a.post({ action: 'saveVault', username: 'lan.nguyen', token: s1.token, vault: 'KET-DA-MA-HOA' });

    // tệp sao lưu có đủ tài khoản, không có mật khẩu dạng rõ, không có phiên đăng nhập
    const file = a.drive.get(FOLDER)!.get('quickplay-tai-khoan.json')!.content;
    const snap = JSON.parse(file);
    expect(snap.accounts.map((x: { username: string }) => x.username).sort()).toEqual(['binh.tran', 'lan.nguyen']);
    expect(snap.admin.username).toBe('adminquantri');
    expect(file).not.toContain('matkhau1');
    expect(file).not.toContain('mat-khau-dai');
    expect(file).not.toContain('token_hash');
    expect(file).toContain('KET-DA-MA-HOA');

    const st = a.post({ action: 'adminStorage', admin_token: t }).data;
    expect(st).toMatchObject({ folder_id: FOLDER, error: '' });
    expect(st.folder_url).toContain(FOLDER);
    expect(st.file_url).not.toBe('');
    expect(a.post({ action: 'adminStorage' }).ok).toBe(false); // chỉ quản trị xem được

    // xóa một tài khoản thì tệp sao lưu cập nhật theo
    a.post({ action: 'adminDelete', admin_token: t, username: 'binh.tran' });
    expect(JSON.parse(a.drive.get(FOLDER)!.get('quickplay-tai-khoan.json')!.content).accounts).toHaveLength(1);

    // cài lại máy chủ (dự án Apps Script mới, kho trống) vào CÙNG thư mục: tự nạp lại tài khoản
    const b = createAdmin({ folderId: FOLDER, drive: a.drive });
    expect(b.post({ action: 'adminStatus' }).data).toEqual({ has_admin: true, folder: true });
    expect(b.post({ action: 'adminLogin', username: 'adminquantri', password: 'mat-khau-dai' }).ok).toBe(true);
    const again = b.post({ action: 'login', username: 'lan.nguyen', password: 'matkhau1' });
    expect(again.data.vault).toBe('KET-DA-MA-HOA');
    expect(b.post({ action: 'login', username: 'binh.tran', password: 'matkhau2' }).ok).toBe(false);

    // không có thư mục: vẫn chạy bình thường, chỉ là không có tệp sao lưu
    const c = createAdmin();
    expect(c.post({ action: 'adminStatus' }).data).toEqual({ has_admin: false, folder: false });
    expect(c.post({ action: 'adminInit', admin_key: c.adminKey, username: 'adminquantri', password: 'mat-khau-dai' }).ok).toBe(true);
    expect(c.drive.size).toBe(0);

    // thư mục không mở được: thao tác chính vẫn thành công, lỗi được ghi lại để quản trị thấy
    const d = createAdmin({ folderId: 'KHONG_CO_THU_MUC' });
    const td = d.post({ action: 'adminInit', admin_key: d.adminKey, username: 'adminquantri', password: 'mat-khau-dai' });
    expect(td.ok).toBe(true);
    expect(d.post({ action: 'adminStorage', admin_token: td.data.token }).data.error).not.toBe('');
  });

  it('tên tài khoản toàn số, có ký tự đặc biệt; mật khẩu đơn giản hay phức tạp đều được', () => {
    const a = createAdmin();
    const k = a.adminKey;
    // toàn số (số căn cước), chữ + số, có ký tự đặc biệt
    expect(a.post({ action: 'adminCreate', admin_key: k, username: '035091005725', name: 'Giáo viên A', password: '123456' }).data.username).toBe('035091005725');
    expect(a.post({ action: 'adminCreate', admin_key: k, username: 'Lan@TH1', name: 'Cô Lan', password: 'Lan@2026!aB' }).data.username).toBe('lan@th1');
    expect(a.post({ action: 'adminCreate', admin_key: k, username: 'gv#01+a', name: 'Thầy B', password: 'abcdef' }).ok).toBe(true);
    // không nhận dấu cách, dấu nháy, dấu gạch chéo, quá ngắn
    for (const bad of ['a b c', "x'y'z", 'a/b/c', 'ab', '<abc>']) expect(a.post({ action: 'adminCreate', admin_key: k, username: bad, name: 'X', password: '123456' }).error).toMatch(/3–32 ký tự/);
    // đăng nhập được, không phân biệt hoa thường ở tên tài khoản
    expect(a.post({ action: 'login', username: '035091005725', password: '123456' }).ok).toBe(true);
    expect(a.post({ action: 'login', username: 'LAN@th1', password: 'Lan@2026!aB' }).ok).toBe(true);
    expect(a.post({ action: 'login', username: 'lan@th1', password: 'lan@2026!ab' }).ok).toBe(false); // mật khẩu thì phân biệt hoa thường
    expect(a.post({ action: 'adminCreate', admin_key: k, username: 'ngan', name: 'X', password: '12345' }).error).toMatch(/6 đến 72/);
  });

  it('giáo viên đổi mật khẩu phải có email; mật khẩu mới gửi về email và quản trị xem được', () => {
    const FOLDER = '1AbCdEfGhIjKlMnOpQrStUvWxYz012345';
    const a = createAdmin({ folderId: FOLDER });
    const k = a.adminKey;
    a.post({ action: 'adminCreate', admin_key: k, username: '035091005725', name: 'Nguyễn Văn A', password: '123456' });
    // quản trị xem được mật khẩu vừa cấp; người ngoài thì không
    expect(a.post({ action: 'adminViewPassword', admin_key: k, username: '035091005725' }).data).toMatchObject({ password: '123456', pw_by: 'admin' });
    expect(a.post({ action: 'adminViewPassword', username: '035091005725' }).ok).toBe(false);
    expect(a.post({ action: 'adminList', admin_key: k }).data[0]).toMatchObject({ has_pw: true, pw_by: 'admin', email: '' });

    const s1 = a.post({ action: 'login', username: '035091005725', password: '123456' }).data;
    // giữ nguyên mật khẩu được cấp: không cần làm gì. Đổi mật khẩu mà chưa có email thì bị từ chối
    expect(a.post({ action: 'changePassword', username: '035091005725', token: s1.token, password: '123456', new_password: 'MatKhau@Moi1', vault: '' }).error).toMatch(/điền địa chỉ email/);
    expect(a.post({ action: 'changePassword', username: '035091005725', token: s1.token, password: '123456', new_password: 'MatKhau@Moi1', vault: '', email: 'sai-email' }).error).toMatch(/email chưa đúng/);
    expect(a.post({ action: 'login', username: '035091005725', password: '123456' }).ok).toBe(true); // chưa đổi gì
    const s2 = a.post({ action: 'login', username: '035091005725', password: '123456' }).data;
    const done = a.post({ action: 'changePassword', username: '035091005725', token: s2.token, password: '123456', new_password: 'MatKhau@Moi1', vault: 'KET', email: 'gv.a@example.com' });
    expect(done.data).toMatchObject({ changed: true, recovery_email: 'gv.a@example.com', mailed: true });
    // thư báo mật khẩu mới tới đúng email
    expect(a.mails).toHaveLength(1);
    expect(a.mails[0].to).toBe('gv.a@example.com');
    expect(a.mails[0].body).toContain('MatKhau@Moi1');
    // quản trị thấy mật khẩu mới, biết là giáo viên tự đổi, thấy email
    expect(a.post({ action: 'adminViewPassword', admin_key: k, username: '035091005725' }).data).toMatchObject({ password: 'MatKhau@Moi1', pw_by: 'teacher' });
    expect(a.post({ action: 'adminList', admin_key: k }).data[0]).toMatchObject({ email: 'gv.a@example.com', pw_by: 'teacher' });
    expect(a.post({ action: 'login', username: '035091005725', password: 'MatKhau@Moi1' }).ok).toBe(true);
    // lần đổi sau không cần điền lại email
    const s3 = a.post({ action: 'login', username: '035091005725', password: 'MatKhau@Moi1' }).data;
    expect(a.post({ action: 'changePassword', username: '035091005725', token: s3.token, password: 'MatKhau@Moi1', new_password: '654321', vault: '' }).ok).toBe(true);
    expect(a.mails).toHaveLength(2);

    // tự đặt lại bằng mã (quên mật khẩu): mật khẩu mới cũng được lưu và gửi thư
    a.post({ action: 'forgotStart', username: '035091005725' });
    const code = a.mails[2].body.match(/là: (\d{6})/)![1];
    expect(a.post({ action: 'forgotFinish', username: '035091005725', code, new_password: 'quen-roi-dat-lai' }).data.mailed).toBe(true);
    expect(a.post({ action: 'adminViewPassword', admin_key: k, username: '035091005725' }).data.password).toBe('quen-roi-dat-lai');
    expect(a.mails[3].body).toContain('quen-roi-dat-lai');

    // quản trị đặt lại mật khẩu: xem được mật khẩu mới, ghi là do quản trị đặt
    a.post({ action: 'adminResetPassword', admin_key: k, username: '035091005725', password: '999999' });
    expect(a.post({ action: 'adminViewPassword', admin_key: k, username: '035091005725' }).data).toMatchObject({ password: '999999', pw_by: 'admin' });

    // tệp sao lưu trên Google Drive không chứa mật khẩu dạng xem được
    const file = a.drive.get(FOLDER)!.get('quickplay-tai-khoan.json')!.content;
    expect(file).not.toContain('999999');
    expect(file).not.toContain('"pw"');
    expect(file).toContain('gv.a@example.com');
  });
});

describe('chuyển máy chủ tài khoản sang Google Drive mới bằng tệp sao lưu', () => {
  it('tải tệp ở máy chủ cũ, nạp vào máy chủ mới: giáo viên đăng nhập được bằng mật khẩu cũ', () => {
    const cu = createAdmin();
    const k = cu.adminKey;
    cu.post({ action: 'adminCreate', admin_key: k, username: '035091005725', name: 'Cô Lan', password: '123456' });
    cu.post({ action: 'adminCreate', admin_key: k, username: 'gv02', name: 'Thầy Minh', password: 'abcdef' });
    const s1 = cu.post({ action: 'login', username: '035091005725', password: '123456' }).data;
    expect(cu.post({ action: 'changePassword', username: '035091005725', token: s1.token, password: '123456', new_password: 'ABCD123456', vault: '', email: 'lan@truong.vn' }).ok).toBe(true);
    expect(cu.post({ action: 'adminExport', admin_key: 'sai' }).ok).toBe(false);
    const file = cu.post({ action: 'adminExport', admin_key: k }).data;
    expect(file.kind).toBe('accounts-backup');
    expect(file.accounts.map((a: { username: string }) => a.username)).toEqual(['035091005725', 'gv02']);
    expect(file.accounts[0].pw).toBe('ABCD123456');
    expect(JSON.stringify(file)).not.toMatch(/token_hash/);

    const moi = createAdmin();
    const k2 = moi.adminKey;
    moi.post({ action: 'adminCreate', admin_key: k2, username: 'gv02', name: 'Thầy Minh (mới)', password: 'khac123' });
    expect(moi.post({ action: 'adminImport', admin_key: k2, data: { app: 'khac', accounts: [] } }).ok).toBe(false);
    const r = moi.post({ action: 'adminImport', admin_key: k2, data: JSON.parse(JSON.stringify(file)) }).data;
    expect(r).toEqual({ added: 1, updated: 0, kept: 1, invalid: 0 });
    expect(moi.post({ action: 'login', username: '035091005725', password: 'ABCD123456' }).ok).toBe(true);
    expect(moi.post({ action: 'login', username: 'gv02', password: 'khac123' }).ok).toBe(true); // không ghi đè thì giữ nguyên
    const r2 = moi.post({ action: 'adminImport', admin_key: k2, data: file, overwrite: true }).data;
    expect(r2.updated).toBe(2);
    expect(moi.post({ action: 'login', username: 'gv02', password: 'abcdef' }).ok).toBe(true);
    const list = moi.post({ action: 'adminList', admin_key: k2 }).data;
    expect(list.find((a: { username: string }) => a.username === '035091005725').email).toBe('lan@truong.vn');
  });

  it('nơi lưu trữ: trả về hòm thư của tài khoản Google đã cài máy chủ, chỉ cho quản trị', () => {
    const a = createAdmin();
    expect(a.post({ action: 'adminStorage', admin_key: 'sai' }).ok).toBe(false);
    expect(a.post({ action: 'adminStorage', admin_key: a.adminKey }).data.owner_email).toBe('quantri.thu@gmail.com');
  });
});
