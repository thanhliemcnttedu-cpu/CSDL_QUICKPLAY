// Trình cài đặt Apps Script ngay trong phần mềm: tạo mã đã điền sẵn thư mục và khóa, để thầy cô chỉ việc
// sao chép – dán – triển khai, không phải chạy hàm setup() hay tìm khóa trong nhật ký.

/** Phiên bản mã máy chủ đang đi kèm phần mềm (phải trùng APP_VERSION / ADMIN_VERSION trong hai tệp Code.gs). */
export const SCRIPT_VERSION = '1.6.7';
/** Phiên bản mã máy chủ tài khoản (ADMIN_VERSION trong apps-script-admin/Code.gs). */
export const ADMIN_SCRIPT_VERSION = '1.8.0';

export type InstallKind = 'teacher' | 'admin';

/** Lấy mã thư mục từ link Google Drive (…/folders/<id>, ?id=<id>) hoặc từ chính mã thư mục. */
export function folderIdOf(link: string): string | null {
  const s = link.trim();
  const m = s.match(/folders\/([\w-]{10,})/) || s.match(/[?&]id=([\w-]{10,})/) || s.match(/^([\w-]{20,})$/);
  return m ? m[1] : null;
}

export const isExecUrl = (url: string) =>
  /^https:\/\/script\.google(usercontent)?\.com\/macros\/s\/[\w-]+\/exec\/?$/.test(url.trim()) ||
  // chỉ khi lập trình trên máy: cho phép máy chủ thử (apps-script-admin/mock-server.cjs)
  (!!import.meta.env?.DEV && /^http:\/\/localhost:\d+\/?$/.test(url.trim()));

/** Khóa ngẫu nhiên, bỏ các ký tự dễ nhầm (0/O, 1/l/I). */
export function randomKey(len = 32): string {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  const r = crypto.getRandomValues(new Uint8Array(len));
  return Array.from(r, (b) => abc[b % abc.length]).join('');
}

/** So sánh phiên bản dạng 1.2.3: âm nếu a cũ hơn b. */
export function compareVersion(a: string, b: string): number {
  const pa = a.split('.').map((x) => parseInt(x, 10) || 0);
  const pb = b.split('.').map((x) => parseInt(x, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d) return d;
  }
  return 0;
}

const setVar = (code: string, name: string, value: string) => {
  const re = new RegExp(`var ${name} = '[^']*';`);
  if (!re.test(code)) throw new Error(`Mã máy chủ thiếu dòng "var ${name}". Hãy báo tác giả.`);
  if (!/^[\w-]*$/.test(value)) throw new Error('Giá trị điền vào mã có ký tự không hợp lệ.');
  return code.replace(re, `var ${name} = '${value}';`);
};

/** Mã Apps Script của giáo viên, đã điền sẵn khóa giáo viên và mã thư mục lưu trữ. */
export function fillTeacherCode(code: string, teacherKey: string, folderId: string): string {
  return setVar(setVar(code, 'PRESET_TEACHER_KEY', teacherKey), 'PRESET_FOLDER_ID', folderId);
}

/** Mã máy chủ tài khoản của quản trị, đã điền sẵn khóa quản trị. */
export function fillAdminCode(code: string, adminKey: string, folderId = ''): string {
  return setVar(setVar(code, 'PRESET_ADMIN_KEY', adminKey), 'PRESET_FOLDER_ID', folderId);
}

/** Tải mã máy chủ đi kèm phần mềm (chỉ tải khi thầy cô bấm Sao chép mã). */
export async function loadScriptCode(kind: InstallKind): Promise<string> {
  const m = kind === 'teacher' ? await import('../../apps-script/Code.gs?raw') : await import('../../apps-script-admin/Code.gs?raw');
  return m.default;
}

/** Hỏi máy chủ Apps Script tên và phiên bản (không cần khóa). */
export async function pingScript(url: string, timeoutMs = 20000): Promise<{ name: string; version: string; self_update?: boolean }> {
  // Có giới hạn chờ: Google đôi khi không trả lời (nhất là ngay sau khi triển khai bản mới), không để màn kiểm tra quay mãi.
  // Hết giờ thì tự thử lại một lần rồi mới báo lỗi.
  const once = async () => {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), timeoutMs);
    try {
      const r = await fetch(url.trim(), { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'ping' }), redirect: 'follow', signal: ctl.signal });
      return await r.text();
    } finally {
      clearTimeout(timer);
    }
  };
  let text = '';
  for (let i = 0; ; i++) {
    try {
      text = await once();
      break;
    } catch (e) {
      const timedOut = (e as Error)?.name === 'AbortError';
      if (timedOut && i === 0) continue;
      if (timedOut) throw new Error(`Máy chủ Apps Script không trả lời sau ${Math.round((timeoutMs * 2) / 1000)} giây. Thầy cô chờ khoảng một phút rồi bấm Kiểm tra lại; nếu vẫn vậy, mở link /exec trong một thẻ mới để xem Google báo gì.`);
      throw new Error('Không mở được link này. Kiểm tra mạng Internet, và bản triển khai đã đặt "Người có quyền truy cập: Bất kỳ ai" chưa.');
    }
  }
  try {
    const j = JSON.parse(text) as { ok: boolean; data?: { name: string; version: string; self_update?: boolean }; error?: string };
    if (j.ok && j.data) return j.data;
    throw new Error(j.error || 'Máy chủ trả lời không đúng.');
  } catch (e) {
    if (e instanceof SyntaxError) throw new Error('Link này không trả về dữ liệu của Quickplay. Thường là do chưa chọn "Bất kỳ ai" khi triển khai, hoặc dán nhầm link.');
    throw e;
  }
}

// ---------- Tệp kết nối (.json): mang sang máy khác để không phải làm lại các bước dán link ----------
export interface LinkInfo {
  role: InstallKind;
  script_url: string;
  folder_url: string;
  folder_id: string;
  folder_name: string;
  /** Khóa giáo viên (chỉ có ở tệp của giáo viên). Tệp của quản trị không chứa khóa: quản trị đăng nhập bằng tài khoản và mật khẩu. */
  key: string;
  server_version: string;
  /** Thời điểm liên kết thành công (ISO) */
  linked_at: string;
}
export interface LinkFile extends LinkInfo { app: 'Quickplay'; kind: 'connection'; version: 1 }

const LINK_KEY = (role: InstallKind) => `quickplay.link.${role}`;
/** Thông tin lần liên kết thành công gần nhất trên máy này (để hiện tích xanh và cho tải tệp kết nối). */
export function loadLink(role: InstallKind): LinkInfo | null {
  try {
    const d = JSON.parse(localStorage.getItem(LINK_KEY(role)) || 'null') as LinkInfo | null;
    return d && d.role === role && d.script_url ? d : null;
  } catch {
    return null;
  }
}
export function saveLink(info: LinkInfo | null, role: InstallKind) {
  try {
    if (info) localStorage.setItem(LINK_KEY(role), JSON.stringify(info));
    else localStorage.removeItem(LINK_KEY(role));
  } catch { /* bộ nhớ trình duyệt bị chặn */ }
}

export const linkFileName = (role: InstallKind) => `quickplay-ket-noi-${role === 'admin' ? 'quan-tri' : 'giao-vien'}.json`;
export function buildLinkFile(info: LinkInfo): string {
  const f: LinkFile = { app: 'Quickplay', kind: 'connection', version: 1, ...info, key: info.role === 'admin' ? '' : info.key };
  return JSON.stringify(f, null, 1);
}
/** Đọc tệp kết nối và kiểm tra đúng vai trò. */
export function parseLinkFile(text: string, role: InstallKind): LinkInfo {
  let d: Partial<LinkFile>;
  try {
    d = JSON.parse(text);
  } catch {
    throw new Error('Tệp này không phải tệp .json hợp lệ.');
  }
  // Tệp sao lưu quản trị gộp sẵn phần kết nối (trường "connection"): đọc phần kết nối
  const nested = (d as { connection?: Partial<LinkFile> } | null)?.connection;
  if (nested && d?.kind !== 'connection') d = nested;
  if (!d || d.kind !== 'connection' || d.app !== 'Quickplay') throw new Error('Tệp này không phải tệp kết nối của Quickplay.');
  if (d.role !== role) throw new Error(role === 'admin' ? 'Đây là tệp kết nối của giáo viên, không dùng được cho quản trị.' : 'Đây là tệp kết nối của quản trị, không dùng được cho giáo viên.');
  const url = String(d.script_url ?? '').trim();
  if (!isExecUrl(url)) throw new Error('Link Apps Script trong tệp không đúng dạng …/exec.');
  const folderUrl = String(d.folder_url ?? '').trim();
  const key = String(d.key ?? '');
  if (!/^[\w-]*$/.test(key)) throw new Error('Khóa trong tệp có ký tự không hợp lệ.');
  return {
    role, script_url: url, folder_url: folderUrl, folder_id: folderIdOf(folderUrl) ?? '', folder_name: String(d.folder_name ?? '').slice(0, 120),
    key: role === 'admin' ? '' : key, server_version: String(d.server_version ?? ''), linked_at: String(d.linked_at ?? ''),
  };
}
