// Tài khoản giáo viên do quản trị cấp (máy chủ tài khoản: apps-script-admin/Code.gs).
// Máy chủ chỉ kiểm tra tên/mật khẩu và cất "két cấu hình" đã mã hóa; bộ câu hỏi vẫn nằm trong Drive riêng của giáo viên.
import { loadSettings, saveSettings } from './settings';

export interface Account { username: string; name: string; token: string; key: string; email?: string; google?: boolean; plan?: 'trial' | 'full'; limits?: { quizzes: number; questions: number } | null } // key: khóa AES (base64) suy ra từ mật khẩu; tài khoản Gmail không có mật khẩu nên key rỗng
export interface Vault { scriptUrl: string; teacherKey: string; folderUrl: string }
export interface AccountRow { username: string; name: string; locked: boolean; created_at: number; last_login: number; configured: boolean; has_email?: boolean; email?: string; has_pw?: boolean; pw_at?: number; pw_by?: string; google?: boolean; plan?: 'trial' | 'full' }

const ACC = 'quizzi.account';
const URL_KEY = 'quizzi.adminUrl';
const ADMIN_KEY = 'quizzi.adminKey'; // chỉ giữ trong phiên trình duyệt của quản trị

export class AccountError extends Error {}

/** Địa chỉ máy chủ tài khoản: đặt khi build (VITE_ADMIN_URL) hoặc nhập tay ở trang Quản trị. */
export function adminUrl(): string {
  try {
    return (localStorage.getItem(URL_KEY) || (import.meta.env?.VITE_ADMIN_URL as string | undefined) || '').trim();
  } catch {
    return '';
  }
}
export function setAdminUrl(url: string) {
  if (url.trim()) localStorage.setItem(URL_KEY, url.trim());
  else localStorage.removeItem(URL_KEY);
}
/** Có máy chủ tài khoản thì khu giáo viên bắt buộc đăng nhập. */
export const accountRequired = () => !!adminUrl();

export function currentAccount(): Account | null {
  try {
    const a = JSON.parse(localStorage.getItem(ACC) || 'null');
    return a && a.username && a.token ? a : null;
  } catch {
    return null;
  }
}

async function call<T>(action: string, params: Record<string, unknown> = {}, timeoutMs = 45_000): Promise<T> {
  const url = adminUrl();
  if (!url) throw new AccountError('Chưa cấu hình máy chủ tài khoản.');
  let text: string;
  // Có giới hạn chờ: Google đôi khi bỏ lửng yêu cầu, không để màn hình quay mãi
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action, ...params }), redirect: 'follow', signal: ctl.signal });
    text = await res.text();
  } catch (e) {
    if ((e as Error)?.name === 'AbortError') throw new AccountError(`Máy chủ tài khoản không trả lời sau ${Math.round(timeoutMs / 1000)} giây. Hãy thử lại.`);
    throw new AccountError('Không kết nối được máy chủ tài khoản. Hãy kiểm tra mạng Internet.');
  } finally {
    clearTimeout(timer);
  }
  let json: { ok: boolean; data?: T; error?: string };
  try {
    json = JSON.parse(text);
  } catch {
    throw new AccountError('Máy chủ tài khoản trả về dữ liệu không hợp lệ.');
  }
  if (!json.ok) throw new AccountError(json.error || 'Lỗi không xác định từ máy chủ tài khoản.');
  return json.data as T;
}

// ---------- mã hóa két cấu hình bằng mật khẩu của giáo viên (quản trị không đọc được) ----------
const b64 = (buf: ArrayBuffer | Uint8Array) => {
  const u = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]);
  return btoa(s);
};
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export async function deriveKey(username: string, password: string): Promise<string> {
  const enc = new TextEncoder();
  const base = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: enc.encode('quickplay:' + username), iterations: 120000, hash: 'SHA-256' }, base, 256);
  return b64(bits);
}
const aes = (key: string) => crypto.subtle.importKey('raw', unb64(key), 'AES-GCM', false, ['encrypt', 'decrypt']);

export async function encryptVault(key: string, v: Vault): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aes(key), new TextEncoder().encode(JSON.stringify(v)));
  return b64(iv) + '.' + b64(data);
}
export async function decryptVault(key: string, vault: string): Promise<Vault | null> {
  try {
    const [iv, data] = vault.split('.');
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(iv) }, await aes(key), unb64(data));
    return JSON.parse(new TextDecoder().decode(plain));
  } catch {
    return null; // két hỏng hoặc mật khẩu đã đổi
  }
}

// ---------- giáo viên ----------
/** Đăng nhập; nếu tài khoản đã lưu cấu hình thì nạp lại link Apps Script + thư mục vào máy này. Trả về true nếu đã có cấu hình. */
export async function login(usernameRaw: string, password: string): Promise<{ account: Account; configured: boolean }> {
  const username = usernameRaw.trim().toLowerCase();
  const r = await call<{ username: string; name: string; token: string; vault: string; recovery_email?: string }>('login', { username, password });
  const key = await deriveKey(r.username, password);
  const account: Account = { username: r.username, name: r.name, token: r.token, key, email: r.recovery_email || '' };
  localStorage.setItem(ACC, JSON.stringify(account));
  const v = r.vault ? await decryptVault(key, r.vault) : null;
  const s = loadSettings();
  if (v?.scriptUrl) saveSettings({ ...s, backend: 'drive', scriptUrl: v.scriptUrl, teacherKey: v.teacherKey, folderUrl: v.folderUrl || '' });
  else saveSettings({ ...s, backend: 'local', scriptUrl: '', teacherKey: '', folderUrl: '' }); // không dùng nhầm cấu hình của người đăng nhập trước
  return { account, configured: !!v?.scriptUrl };
}

/** Đăng xuất: xóa tài khoản và cấu hình kết nối khỏi trình duyệt này (dữ liệu trên Drive không bị ảnh hưởng). */
export function logout() {
  localStorage.removeItem(ACC);
  saveSettings({ ...loadSettings(), backend: 'local', scriptUrl: '', teacherKey: '', folderUrl: '' });
}

/** Kiểm tra phiên còn hiệu lực (tài khoản bị khóa hoặc đã đăng nhập ở nơi khác thì trả về false). */
export async function checkSession(): Promise<boolean> {
  const a = currentAccount();
  if (!a) return false;
  try {
    const r = await call<{ plan?: 'trial' | 'full'; limits?: { quizzes: number; questions: number } | null }>('check', { username: a.username, token: a.token });
    // Gói có thể đổi khi quản trị mở khóa: cập nhật ngay trên máy này
    if (r && r.plan) localStorage.setItem(ACC, JSON.stringify({ ...a, plan: r.plan, limits: r.limits ?? null }));
    return true;
  } catch (e) {
    // Chỉ đăng xuất khi máy chủ nói rõ: phiên đã hết hạn hoặc tài khoản bị khóa.
    // Mọi lỗi khác (mất mạng, máy chủ bận, máy chủ bản cũ chưa có chức năng kiểm tra…) vẫn giữ đăng nhập, không bắt đăng nhập lại oan.
    if (e instanceof AccountError && /hết hạn|đang bị khóa/.test(e.message)) return false;
    return true;
  }
}

/** Lưu link thư mục + link Apps Script + khóa giáo viên vào tài khoản (đã mã hóa) để lần sau đăng nhập ở máy nào cũng nhớ. */
export async function saveVault(v: Vault): Promise<void> {
  const a = currentAccount();
  if (!a || !a.key) return; // tài khoản Gmail: cấu hình chỉ lưu trên máy này
  await call('saveVault', { username: a.username, token: a.token, vault: await encryptVault(a.key, v) });
}

/** Đổi mật khẩu. Bắt buộc có email (dùng khi quên mật khẩu, và để nhận thông báo mật khẩu mới). Trả về: thư báo có gửi được không. */
export async function changePassword(password: string, newPassword: string, email: string): Promise<{ mailed: boolean; email: string }> {
  const a = currentAccount();
  if (!a) throw new AccountError('Chưa đăng nhập.');
  const s = loadSettings();
  const key = await deriveKey(a.username, newPassword);
  const vault = s.scriptUrl ? await encryptVault(key, { scriptUrl: s.scriptUrl, teacherKey: s.teacherKey, folderUrl: s.folderUrl }) : '';
  const r = await call<{ changed: boolean; recovery_email?: string; mailed?: boolean }>('changePassword', { username: a.username, token: a.token, password, new_password: newPassword, vault, email: email.trim() });
  const saved = r.recovery_email ?? email.trim().toLowerCase();
  localStorage.setItem(ACC, JSON.stringify({ ...a, key, email: saved }));
  return { mailed: !!r.mailed, email: saved };
}

// ---------- email khôi phục và quên mật khẩu ----------
/** Khai báo (hoặc xóa, khi để trống) email khôi phục của tài khoản đang đăng nhập. */
export async function setRecoveryEmail(email: string, password: string): Promise<string> {
  const a = currentAccount();
  if (!a) throw new AccountError('Chưa đăng nhập.');
  const r = await call<{ recovery_email: string }>('setRecoveryEmail', { username: a.username, token: a.token, email: email.trim(), password });
  localStorage.setItem(ACC, JSON.stringify({ ...a, email: r.recovery_email }));
  return r.recovery_email;
}
/** Quên mật khẩu, bước 1: máy chủ gửi mã 6 số tới email khôi phục. Trả về email đã che bớt. */
export const forgotStart = (username: string) => call<{ sent: boolean; email: string }>('forgotStart', { username: username.trim().toLowerCase() });
/** Quên mật khẩu, bước 2: nhập mã và mật khẩu mới. */
export const forgotFinish = (username: string, code: string, newPassword: string) =>
  call<{ changed: boolean }>('forgotFinish', { username: username.trim().toLowerCase(), code, new_password: newPassword });

// ---------- sổ mã PIN (để học sinh vào phòng chỉ bằng mã PIN 6 số, không cần link) ----------
/** Giáo viên vừa mở phòng: ghi mã PIN → máy chủ Apps Script của mình. Trả về false nếu chưa ghi được (máy chủ tài khoản bản cũ, mất mạng…). */
export async function registerPin(pin: string, ref: string, hours?: number): Promise<boolean> {
  const a = currentAccount();
  if (!a || !adminUrl()) return false;
  try {
    await call('pinRegister', { username: a.username, token: a.token, pin, ref, hours });
    return true;
  } catch {
    return false;
  }
}
export function releasePin(pin: string): void {
  const a = currentAccount();
  if (a && adminUrl()) call('pinRelease', { username: a.username, token: a.token, pin }).catch(() => {});
}
/** Học sinh nhập mã PIN: tra ra máy chủ của giáo viên (có thể nhiều hơn một nếu hai giáo viên trùng mã). Không tra được thì trả về mảng rỗng. */
export async function lookupPin(pin: string, fresh = false): Promise<string[]> {
  if (!adminUrl()) return [];
  // Máy này vừa tra mã này rồi (vào lại phòng, tải lại trang, mở màn theo dõi): dùng luôn, khỏi hỏi máy chủ tài khoản thêm một lượt
  const KEY = 'quickplay.pinref.' + pin;
  if (!fresh) {
    try {
      const c = JSON.parse(localStorage.getItem(KEY) || 'null') as { at: number; refs: string[] } | null;
      if (c && Date.now() - c.at < PIN_REF_TTL_MS && Array.isArray(c.refs) && c.refs.length) return c.refs;
    } catch { /* bỏ qua */ }
  }
  try {
    const r = await call<{ refs: string[] }>('pinLookup', { pin }, 12_000);
    const refs = Array.isArray(r.refs) ? r.refs.filter((x) => /^[\w-]{20,200}$/.test(x)) : [];
    try {
      if (refs.length) localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), refs }));
      else localStorage.removeItem(KEY);
    } catch { /* bỏ qua */ }
    return refs;
  } catch {
    return [];
  }
}
const PIN_REF_TTL_MS = 6 * 60 * 60 * 1000;
/** Mã PIN không còn dẫn tới phòng (phòng đã xóa, mã đổi chủ): quên kết quả đã nhớ để lần sau tra lại. */
export function forgetPin(pin: string) {
  try { localStorage.removeItem('quickplay.pinref.' + pin); } catch { /* bỏ qua */ }
}

// ---------- quản trị ----------
export const getAdminKey = () => sessionStorage.getItem(ADMIN_KEY) || '';
export const setAdminKey = (k: string) => (k ? sessionStorage.setItem(ADMIN_KEY, k) : sessionStorage.removeItem(ADMIN_KEY));
// Phiên đăng nhập của quản trị: giữ lại trên máy (kể cả khi đóng trình duyệt, ra trang chủ rồi vào lại) tới khi bấm Đăng xuất
const ADMIN_TOKEN = 'quickplay.adminToken';
const ADMIN_USER = 'quickplay.adminUser';
export const DEFAULT_ADMIN_USER = 'adminquantri';
export const adminSignedIn = () => !!localStorage.getItem(ADMIN_TOKEN) || !!getAdminKey();
export const adminUser = () => localStorage.getItem(ADMIN_USER) || '';
const ADMIN_EMAIL = 'quickplay.adminEmail';
// Bản trước giữ phiên quản trị trong sessionStorage: chuyển sang localStorage để không phải đăng nhập lại
try {
  for (const k of [ADMIN_TOKEN, ADMIN_USER, ADMIN_EMAIL, 'quickplay.adminDefaultPw']) {
    const v = sessionStorage.getItem(k);
    if (v !== null && localStorage.getItem(k) === null) localStorage.setItem(k, v);
    sessionStorage.removeItem(k);
  }
} catch { /* trình duyệt chặn bộ nhớ: bỏ qua */ }
export const adminEmail = () => localStorage.getItem(ADMIN_EMAIL) || '';
function keepAdmin(r: { username: string; token: string; recovery_email?: string }) {
  localStorage.setItem(ADMIN_TOKEN, r.token);
  localStorage.setItem(ADMIN_USER, r.username);
  localStorage.setItem(ADMIN_EMAIL, r.recovery_email || '');
  sessionStorage.removeItem(ADMIN_KEY); // đã có phiên đăng nhập thì không giữ khóa ADMIN_KEY trong trình duyệt nữa
}
const adminCall = <T>(action: string, params: Record<string, unknown> = {}) =>
  call<T>(action, { admin_token: localStorage.getItem(ADMIN_TOKEN) || undefined, admin_key: getAdminKey() || undefined, ...params });
// ---------- đăng nhập quản trị ở lần thiết lập đầu tiên ----------
// Khi trang web chưa biết máy chủ tài khoản thì chưa có nơi nào kiểm tra mật khẩu, nên trang kiểm tra tại chỗ bằng BẢN BĂM
// của mật khẩu mặc định (PBKDF2, không lưu mật khẩu dạng rõ trong mã). Cổng này chỉ để người lạ không mở được Trình cài đặt;
// nó không bảo vệ dữ liệu. Sau khi máy chủ tài khoản chạy, mọi lần đăng nhập đều do máy chủ kiểm tra, và quản trị
// phải đổi mật khẩu mặc định ngay (bản băm nằm trong mã công khai nên mật khẩu mặc định không an toàn để dùng lâu dài).
const ADMIN_BOOT = { user: DEFAULT_ADMIN_USER, salt: 'yBjTJknd+7hoaG2JJl3gAg==', iter: 310000, hash: 'N8qVv/hWYfWICKscdE0gRU6LYZc8TcHZBKyGOv2i4XI=' };
const BOOT_FLAG = 'quickplay.adminBoot';
const DEFAULT_PW_FLAG = 'quickplay.adminDefaultPw';
let bootPassword = ''; // chỉ giữ trong bộ nhớ của thẻ đang mở, để tự đặt làm mật khẩu quản trị khi máy chủ vừa cài xong

/** Tên đăng nhập và mật khẩu có đúng là tài khoản quản trị mặc định không. */
export async function isDefaultAdminPassword(username: string, password: string): Promise<boolean> {
  if (username.trim().toLowerCase() !== ADMIN_BOOT.user || !password) return false;
  try {
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: unb64(ADMIN_BOOT.salt), iterations: ADMIN_BOOT.iter }, key, 256);
    const got = b64(bits);
    let diff = got.length ^ ADMIN_BOOT.hash.length;
    for (let i = 0; i < got.length && i < ADMIN_BOOT.hash.length; i++) diff |= got.charCodeAt(i) ^ ADMIN_BOOT.hash.charCodeAt(i);
    return diff === 0;
  } catch {
    return false;
  }
}
/** Đăng nhập lần đầu bằng tài khoản quản trị mặc định để mở Trình cài đặt. */
export async function adminBootLogin(username: string, password: string): Promise<boolean> {
  if (!(await isDefaultAdminPassword(username, password))) return false;
  bootPassword = password;
  sessionStorage.setItem(BOOT_FLAG, '1');
  return true;
}
export const adminBootOk = () => sessionStorage.getItem(BOOT_FLAG) === '1';
/** Mật khẩu vừa nhập ở lần đăng nhập đầu (rỗng nếu đã tải lại trang). */
export const bootAdminPassword = () => bootPassword;
/** Đánh dấu quản trị đang dùng mật khẩu mặc định (để nhắc đổi ngay). */
export const markDefaultAdminPassword = (on: boolean) => (on ? localStorage.setItem(DEFAULT_PW_FLAG, '1') : localStorage.removeItem(DEFAULT_PW_FLAG));
export const usingDefaultAdminPassword = () => localStorage.getItem(DEFAULT_PW_FLAG) === '1';

export const adminAuth = {
  /** Máy chủ đã có tài khoản quản trị chưa */
  status: () => call<{ has_admin: boolean }>('adminStatus'),
  /** Thiết lập lần đầu hoặc đặt lại mật khẩu quản trị (cần ADMIN_KEY) */
  init: async (adminKey: string, username: string, password: string) => keepAdmin(await call<{ username: string; token: string; recovery_email?: string }>('adminInit', { admin_key: adminKey.trim(), username, password })),
  login: async (username: string, password: string) => keepAdmin(await call<{ username: string; token: string; recovery_email?: string }>('adminLogin', { username, password })),
  /** Khai báo (hoặc xóa) email khôi phục của quản trị */
  setEmail: async (email: string, password: string) => {
    const r = await adminCall<{ recovery_email: string }>('adminSetEmail', { email: email.trim(), password });
    localStorage.setItem(ADMIN_EMAIL, r.recovery_email);
    return r.recovery_email;
  },
  forgotStart: (username: string) => call<{ sent: boolean; email: string }>('adminForgotStart', { username: username.trim().toLowerCase() }),
  forgotFinish: async (username: string, code: string, newPassword: string) =>
    keepAdmin(await call<{ username: string; token: string; recovery_email?: string }>('adminForgotFinish', { username: username.trim().toLowerCase(), code, new_password: newPassword })),
  changePassword: (password: string, new_password: string) => adminCall<{ changed: boolean }>('adminChangePassword', { password, new_password }),
  logout: async () => {
    try { await adminCall('adminLogout'); } catch { /* máy chủ không tới được: vẫn xóa phiên trên máy */ }
    for (const k of [ADMIN_TOKEN, ADMIN_USER, ADMIN_EMAIL, DEFAULT_PW_FLAG]) localStorage.removeItem(k);
    for (const k of [ADMIN_KEY, BOOT_FLAG, ADMIN_TOKEN, ADMIN_USER, ADMIN_EMAIL, DEFAULT_PW_FLAG]) sessionStorage.removeItem(k); // phiên kiểu cũ
    bootPassword = '';
  },
};
/** Đăng nhập bằng Gmail: đổi token của Google lấy phiên làm việc của Quickplay. */
export async function loginWithGoogle(idToken: string): Promise<Account> {
  const r = await call<{ username: string; name: string; token: string; email: string; plan: 'trial' | 'full'; limits: { quizzes: number; questions: number } | null }>('googleLogin', { id_token: idToken });
  const account: Account = { username: r.username, name: r.name, token: r.token, key: '', email: r.email, google: true, plan: r.plan, limits: r.limits };
  localStorage.setItem(ACC, JSON.stringify(account));
  return account;
}

export const adminApi = {
  setPlan: (username: string, plan: 'trial' | 'full') => adminCall<AccountRow>('adminSetPlan', { username, plan }),
  list: () => adminCall<AccountRow[]>('adminList'),
  /** Nơi lưu trữ của máy chủ tài khoản trên Google Drive */
  storage: () => adminCall<{ folder_id: string; folder_name: string; folder_url: string; file_url: string; saved_at: string; error: string; used?: number; limit?: number; full?: boolean; owner_email?: string }>('adminStorage'),
  /** Tệp sao lưu toàn bộ tài khoản (để chuyển máy chủ sang Google Drive mới) */
  exportAccounts: () => adminCall<{ app: string; kind: string; version: string; saved_at: string; admin: unknown; accounts: { username: string; name?: string }[] }>('adminExport'),
  importAccounts: (data: unknown, overwrite: boolean) => adminCall<{ added: number; updated: number; kept: number; invalid: number }>('adminImport', { data, overwrite }),
  /** Kiểm tra khóa quản trị và thư mục lưu trữ ngay sau khi cài (chưa đăng nhập) */
  storageByKey: (adminKey: string) => call<{ folder_id: string; folder_name: string; folder_url: string; file_url: string; saved_at: string; error: string }>('adminStorage', { admin_key: adminKey }),
  create: (username: string, name: string, password: string) => adminCall<AccountRow>('adminCreate', { username, name, password }),
  setLocked: (username: string, locked: boolean) => adminCall<AccountRow>('adminSetLocked', { username, locked }),
  resetPassword: (username: string, password: string) => adminCall<AccountRow>('adminResetPassword', { username, password }),
  remove: (username: string) => adminCall<{ username: string }>('adminDelete', { username }),
  /** Xem mật khẩu hiện tại của một giáo viên */
  viewPassword: (username: string) => adminCall<{ username: string; password: string; pw_at: number; pw_by: string }>('adminViewPassword', { username }),
};
