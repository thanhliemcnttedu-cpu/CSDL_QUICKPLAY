// Lớp truy cập dữ liệu: cùng một tập hành động (docs/API.md) cho 2 nơi lưu
//  - 'drive': Google Apps Script Web App -> tệp .json trên Google Drive của giáo viên
//  - 'local': IndexedDB/localStorage trong trình duyệt (chạy thử không cần cấu hình; phiên trực tiếp giữa các tab)
import type { AnswerRecord, ClassRoom, PaperView, PollResult, Quiz, QuizSummary, Session, SessionSettings } from './types';
import * as paper from './paper';
import { normalizeCatalog } from './catalog';
import type { Catalog } from './types';
import { loadSettings, scriptUrlFromLink } from './settings';
import * as logic from './sessionLogic';
import { randomPin, uid } from './util';
import { kvGet, kvSet, kvDel, kvKeys } from './idb';
import * as sync from './offlineSync';
import { currentAccount } from './account';
import { hedgedPost } from './hedge';
import { compareVersion } from './installer';

export class ApiError extends Error {
  /** Lỗi tạm thời (mất mạng, máy chủ bận): gửi lại sau vài giây là được */
  retryable = false;
}
const retryable = (msg: string) => Object.assign(new ApiError(msg), { retryable: true });

/** Giới hạn chờ một yêu cầu tới Apps Script. Google giết lệnh chạy quá 6 phút nên không yêu cầu nào cần chờ lâu hơn 2 phút. */
const DRIVE_TIMEOUT_MS = 120_000;
/** Lệnh đọc khi mở trang (thư viện, danh mục, lớp học): quá 45 giây thì dùng bản trên máy, không để trang quay mãi. */
const READ_TIMEOUT_MS = 45_000;

/**
 * Lệnh hỏi định kỳ (màn tổ chức, máy học sinh, màn theo dõi): lượt sau chỉ chạy khi lượt trước xong, nên một yêu cầu bị
 * Google bỏ lửng làm màn hình đứng im tới khi tải lại trang. Quá 15 giây thì bỏ lượt đó và hỏi lại ngay.
 */
const ACTION_TIMEOUT_MS: Record<string, number> = { poll: 20_000, hostState: 20_000, joinSession: 30_000, getSessionQuiz: 30_000, submitAnswer: 30_000, examRoster: 20_000 };

/**
 * Đo thực tế: mã Apps Script chạy xong trong khoảng 2 giây, nhưng chặng Google chuyển kết quả về trình duyệt
 * (script.googleusercontent.com) thỉnh thoảng treo hẳn, khoảng một phần tư số yêu cầu; gửi một yêu cầu MỚI thì được ngay.
 * Vì vậy với các lệnh gửi lặp không gây hại (lệnh đọc; nộp bài đã được máy chủ chống trùng), quá số mili giây dưới đây
 * mà chưa có trả lời thì gửi thêm một yêu cầu song song, lấy trả lời nào về trước. Tối đa 5 yêu cầu cho một lệnh.
 * Vào phòng: chỉ gửi lặp khi máy chủ từ 1.6.9 (chống trùng bằng join_id). Lệnh ghi khác (lưu bộ đề, điều khiển phòng…) không gửi lặp.
 */
const HEDGE_MS: Record<string, number> = {
  poll: 3500, hostState: 3500, ping: 4000, verifyTeacher: 4000, examStudent: 6000, getProgress: 6000, getSessionQuiz: 6000, submitAnswer: 6000, joinSession: 6000, saveProgress: 6000, finishPlayer: 6000,
  listQuizzes: 10_000, listPublicQuizzes: 10_000, getQuiz: 10_000, listSessions: 10_000, listClasses: 10_000, getCatalog: 10_000, driveQuota: 10_000, updateCheck: 10_000,
};
/** Máy chủ ở địa chỉ này đã chống trùng lệnh vào phòng chưa (từ 1.6.9). Chỉ nhớ câu trả lời "rồi"; "chưa" thì lần sau hỏi lại. */
const joinSafe = new Map<string, Promise<boolean>>();
function canRepeatJoin(url: string): Promise<boolean> {
  let p = joinSafe.get(url);
  if (!p) {
    p = hedgedPost(url, JSON.stringify({ action: 'ping' }), 20_000, 3000)
      .then((t) => compareVersion(String((JSON.parse(t) as { data?: { version?: string } }).data?.version ?? '0'), '1.6.9') >= 0)
      .catch(() => false);
    joinSafe.set(url, p);
    void p.then((ok) => { if (!ok) joinSafe.delete(url); });
  }
  return p;
}

async function callDrive<T>(action: string, params: Record<string, unknown> = {}, scriptUrlOverride?: string, timeoutMs = ACTION_TIMEOUT_MS[action] ?? DRIVE_TIMEOUT_MS): Promise<T> {
  const s = loadSettings();
  const url = scriptUrlOverride || s.scriptUrl || scriptUrlFromLink();
  if (!url) throw new ApiError('Chưa cấu hình địa chỉ Apps Script. Vào Cài đặt để dán URL Web App.');
  let text: string;
  try {
    text = await hedgedPost(url, JSON.stringify({ action, teacher_key: s.teacherKey, ...params }), timeoutMs, HEDGE_MS[action] ?? 0, action === 'joinSession' ? canRepeatJoin(url) : undefined);
  } catch (e) {
    if ((e as Error)?.name === 'AbortError') throw retryable(`Máy chủ Google không trả lời sau ${Math.round(timeoutMs / 1000)} giây. Thử lại sau ít phút.`);
    throw retryable('Không kết nối được máy chủ Google. Kiểm tra mạng Internet hoặc URL Apps Script.');
  }
  let json: { ok: boolean; data?: T; error?: string };
  try {
    json = JSON.parse(text);
  } catch {
    throw retryable('Apps Script trả về dữ liệu không hợp lệ. Hãy kiểm tra đã triển khai Web App với quyền "Bất kỳ ai".');
  }
  if (!json.ok && /^DRIVE_FULL:/.test(json.error ?? '')) {
    // Google Drive của giáo viên đã đầy: bật cảnh báo kèm nút tải tệp sao lưu toàn bộ
    import('./driveFull').then((m) => m.markDriveFull()).catch(() => {});
    throw new ApiError(json.error!.replace(/^DRIVE_FULL:\s*/, ''));
  }
  if (!json.ok) throw /Máy chủ đang bận/.test(json.error ?? '') ? retryable(json.error!) : new ApiError(json.error || 'Lỗi không xác định từ Apps Script.');
  return json.data as T;
}

// ---------------- Chế độ cục bộ ----------------
const SESS = (pin: string) => `quizzi.session.${pin}`;
const PROG = (pin: string, pid: string) => `quizzi.progress.${pin}.${pid}`;

function readSession(pin: string): Session {
  const raw = localStorage.getItem(SESS(pin));
  if (!raw) throw new ApiError('Không tìm thấy phòng với mã PIN này.');
  return JSON.parse(raw);
}
function writeSession(s: Session) {
  localStorage.setItem(SESS(s.pin), JSON.stringify(s));
}
function mutate<T>(pin: string, fn: (s: Session) => T): T {
  const s = readSession(pin);
  const r = fn(s);
  writeSession(s);
  return r;
}
const summary = (q: Quiz): QuizSummary => ({
  id: q.id, title: q.title, subject: q.subject, subject_id: q.subject_id, chapter_id: q.chapter_id, lesson_id: q.lesson_id, grade: q.grade, visibility: q.visibility,
  updated_at: q.updated_at, cover_url: q.cover_url, question_count: q.questions.length,
  ...(q.paper_period ? { paper_period: q.paper_period } : {}), ...(q.paper_code ? { paper_code: q.paper_code } : {}),
});

async function callLocal<T>(action: string, p: Record<string, any>): Promise<T> {
  const r = await (async (): Promise<unknown> => {
    switch (action) {
      case 'ping':
        return { name: 'Quickplay-local', version: '1.0.0' };
      case 'verifyTeacher':
        return { ok: true };
      case 'listQuizzes':
      case 'listPublicQuizzes': {
        const keys = (await kvKeys()).filter((k) => k.startsWith('quiz:'));
        const all = (await Promise.all(keys.map((k) => kvGet<Quiz>(k)))).filter(Boolean) as Quiz[];
        return all
          .filter((q) => action === 'listQuizzes' || q.visibility === 'public')
          .map(summary)
          .sort((a, b) => String(b.updated_at ?? '').localeCompare(String(a.updated_at ?? '')));
      }
      case 'getQuiz': {
        const q = await kvGet<Quiz>('quiz:' + p.id);
        if (!q) throw new ApiError('Không tìm thấy bộ câu hỏi.');
        return q;
      }
      case 'saveQuiz': {
        const q: Quiz = { ...p.quiz, updated_at: new Date().toISOString() };
        if (q.paper_period) q.visibility = 'private'; // đề thi luôn riêng tư (giống Apps Script)
        await kvSet('quiz:' + q.id, q);
        return q;
      }
      case 'deleteQuiz':
        await kvDel('quiz:' + p.id);
        return { id: p.id };
      case 'uploadMedia':
        // Chế độ cục bộ: giữ nguyên data URL trong tệp JSON
        return { url: p.base64.startsWith('data:') ? p.base64 : `data:${p.mime};base64,${p.base64}`, file_id: '' };
      case 'createSession': {
        const quiz = await kvGet<Quiz>('quiz:' + p.quiz_id);
        if (!quiz) throw new ApiError('Không tìm thấy bộ câu hỏi.');
        let pin = randomPin();
        while (localStorage.getItem(SESS(pin))) pin = randomPin();
        const st = p.settings as SessionSettings;
        const exam = st.mode === 'exam' ? logic.examRoster(await kvGet<ClassRoom>('class:' + st.exam_class_id)) : undefined;
        // Bài kiểm tra nhiều đề: các đề đã bốc (cùng số câu), học sinh được chia đều khi vào phòng
        const ids: string[] = Array.isArray(p.paper_ids) ? p.paper_ids : [];
        const paperQuizzes: Quiz[] = [];
        if (st.mode === 'exam' && ids.length > 1) {
          for (const id of ids) {
            const pq = await kvGet<Quiz>('quiz:' + id);
            if (!pq) throw new ApiError('Không tìm thấy một đề thi đã chọn.');
            if (pq.questions.length !== quiz.questions.length) throw new ApiError(`Các đề thi phải có cùng số câu: đề "${pq.title}" có ${pq.questions.length} câu, đề "${quiz.title}" có ${quiz.questions.length} câu.`);
            paperQuizzes.push(pq);
          }
        }
        const papers = paperQuizzes.map((x) => ({ quiz_id: x.id, code: x.paper_code || x.title, title: x.title }));
        // Nhiều đề: tên chung của kì thi (bỏ "– Mã ..." của đề thứ nhất), giống Apps Script
        const title = papers.length > 1 ? `${quiz.title.replace(/\s*[–-]\s*Mã\s+\S+\s*$/, '')} (${papers.length} đề)` : quiz.title;
        const s = logic.createSession(pin, quiz.id, title, quiz.questions.length, st, exam, papers);
        writeSession(s);
        await kvSet('sessionquiz:' + pin, quiz); // ảnh chụp bộ đề tại thời điểm tổ chức
        for (let k = 0; k < paperQuizzes.length; k++) await kvSet(`sessionquiz:${pin}:${k}`, paperQuizzes[k]);
        return { pin, session_id: s.session_id };
      }
      case 'hostState': {
        const s = readSession(p.pin);
        // Bài kiểm tra hết giờ: tự kết thúc cả khi không còn học sinh nào đang mở trang
        if (s.settings.mode === 'exam' && s.state !== 'COMPLETED' && s.state !== 'LOBBY_WAITING' && s.settings.deadline && Date.now() > Date.parse(s.settings.deadline)) {
          s.state = 'COMPLETED';
          s.ended_at = Date.now();
          writeSession(s);
        }
        return s;
      }
      case 'hostAction':
        return mutate(p.pin, (s) => logic.applyHostOp(s, p.op, p.player_id, { q_index: p.q_index, correct: p.correct, points: p.points, coins: p.coins }));
      case 'listSessions':
        return Object.keys(localStorage)
          .filter((k) => k.startsWith('quizzi.session.'))
          .map((k) => JSON.parse(localStorage.getItem(k)!) as Session)
          .map((s) => ({ pin: s.pin, session_id: s.session_id, quiz_title: s.quiz_title, state: s.state, mode: s.settings.mode, created_at: s.created_at, player_count: s.players.length }))
          .sort((a, b) => b.created_at - a.created_at);
      case 'deleteSessions': {
        const ids = new Set<string>(p.session_ids ?? []);
        let removed = 0;
        for (const k of Object.keys(localStorage).filter((x) => x.startsWith('quizzi.session.'))) {
          const s = JSON.parse(localStorage.getItem(k)!) as Session;
          if (!p.all && !ids.has(s.session_id)) continue;
          localStorage.removeItem(k);
          for (const pk of Object.keys(localStorage)) if (pk.startsWith(`quizzi.progress.${s.pin}.`)) localStorage.removeItem(pk);
          await kvDel('sessionquiz:' + s.pin);
          removed++;
        }
        return { removed, files: removed, audio: 0, left: Object.keys(localStorage).filter((x) => x.startsWith('quizzi.session.')).length };
      }
      case 'getSessionQuiz': {
        const s = readSession(p.pin);
        // Nhiều đề: em nhận đúng đề đã được chia cho mình
        const me = p.player_id ? s.players.find((x) => x.player_id === p.player_id) : undefined;
        const k = s.papers && me?.paper !== undefined ? me.paper : -1;
        const quiz = await kvGet<Quiz>(k >= 0 ? `sessionquiz:${p.pin}:${k}` : 'sessionquiz:' + p.pin);
        if (!quiz) throw new ApiError('Không tải được đề của phòng này.');
        return { quiz, settings: s.settings, state: s.state, ...(k >= 0 && s.papers ? { paper: s.papers[k] } : {}) };
      }
      case 'joinSession': {
        const r = mutate(p.pin, (s) => {
          const player = logic.joinPlayer(s, p.name, p.avatar, p.player_id, p.class_name, !!p.reuse_name, p.student_code);
          return { player_id: player.player_id, player };
        });
        if (!p.boot) return r;
        // như Apps Script 1.5.8: gửi kèm đề + cài đặt + tiến độ để màn làm bài hiện ngay
        try {
          const sq = await callLocal<Record<string, unknown>>('getSessionQuiz', { pin: p.pin, player_id: r.player_id });
          const progress = await callLocal<Record<string, unknown>>('getProgress', { pin: p.pin, player_id: r.player_id });
          return { ...r, boot: { ...sq, progress } };
        } catch {
          return r;
        }
      }
      case 'examStudent':
        return logic.examStudent(readSession(p.pin), p.student_code);
      case 'poll':
        return mutate(p.pin, (s) => logic.pollView(s, p.player_id));
      case 'submitAnswer':
        return mutate(p.pin, (s) => ({ player: logic.submitAnswer(s, p.record as AnswerRecord) }));
      case 'saveProgress':
        localStorage.setItem(PROG(p.pin, p.player_id), JSON.stringify({ current_index: p.current_index, draft: p.draft }));
        return { saved_at: Date.now() };
      case 'getProgress': {
        const s = readSession(p.pin);
        const raw = localStorage.getItem(PROG(p.pin, p.player_id));
        const prog = raw ? JSON.parse(raw) : { current_index: 0, draft: null };
        return { ...prog, answers: s.answers.filter((a) => a.player_id === p.player_id) };
      }
      case 'reportViolation':
        return mutate(p.pin, (s) => logic.reportViolation(s, p.player_id, p.kind, p.detail, p.q_index));
      case 'uploadAnswerAudio':
        // Chạy cục bộ: giữ thẳng bản ghi âm trong câu trả lời (dạng data URL)
        return { url: `data:${p.mime};base64,${p.base64}` };
      case 'finishPlayer':
        return mutate(p.pin, (s) => {
          const pl = s.players.find((x) => x.player_id === p.player_id);
          if (pl && !pl.finished) {
            pl.finished = true;
            pl.finished_at = Date.now();
          }
          return { player: pl };
        });
      case 'getCatalog':
        return normalizeCatalog(await kvGet('catalog'));
      case 'saveCatalog': {
        const c = { ...normalizeCatalog(p.catalog), updated_at: new Date().toISOString() };
        await kvSet('catalog', c);
        return c;
      }
      case 'listClasses': {
        const keys = (await kvKeys()).filter((k) => k.startsWith('class:'));
        const all = (await Promise.all(keys.map((k) => kvGet<ClassRoom>(k)))).filter(Boolean) as ClassRoom[];
        return all.sort((a, b) => a.name.localeCompare(b.name, 'vi'));
      }
      case 'saveClass': {
        const c: ClassRoom = { ...p.cls, id: p.cls.id || uid('c_'), updated_at: new Date().toISOString() };
        if (c.codes) c.codes = c.students.map((_, i) => logic.normCode(c.codes?.[i]));
        await kvSet('class:' + c.id, c);
        return c;
      }
      case 'deleteClass':
        await kvDel('class:' + p.id);
        return { id: p.id };
      case 'createPaperSession': {
        const full = await kvGet<Quiz>('quiz:' + p.quiz_id);
        if (!full) throw new ApiError('Không tìm thấy bộ câu hỏi.');
        const quiz = paper.paperQuiz(full, Array.isArray(p.question_ids) ? p.question_ids : undefined);
        if (!quiz.questions.length) throw new ApiError('Chưa có câu nào được chọn để dùng với thẻ giấy (cần câu một đáp án, 2–4 phương án).');
        if (!p.students?.length) throw new ApiError('Lớp chưa có học sinh nào.');
        let pin = randomPin();
        while (localStorage.getItem(SESS(pin))) pin = randomPin();
        const s = paper.createPaperSession(pin, quiz, p.class_name, p.students, uid('k') + uid(''));
        writeSession(s);
        await kvSet('sessionquiz:' + pin, quiz);
        return { pin, session_id: s.session_id };
      }
      case 'paperAction': {
        const quiz = await kvGet<Quiz>('sessionquiz:' + p.pin);
        try {
          return mutate(p.pin, (s) => paper.paperAction(s, quiz?.questions ?? [], p.key, p.op, p.q_index, p.hits));
        } catch (e) {
          throw e instanceof ApiError ? e : new ApiError((e as Error).message);
        }
      }
      case 'importGoogleForm':
        throw new ApiError('Cần kết nối Google Drive (Apps Script) để đọc Google Form: trình duyệt không được phép đọc trực tiếp trang của Google.');
      case 'setRootFolder':
        throw new ApiError('Chọn thư mục Google Drive chỉ dùng khi lưu trên Google Drive.');
      case 'aiGenerate':
        throw new ApiError('AI_LOCAL'); // xử lý trực tiếp ở ai.ts bằng khóa Gemini của giáo viên
    }
    throw new ApiError('Hành động không hỗ trợ: ' + action);
  })();
  return r as T;
}

// ---------------- Chế độ Drive có kho dự phòng trên máy (dùng được khi mất mạng) ----------------
/** Thao tác ghi của giáo viên: ghi vào kho trên máy trước, rồi đẩy lên Drive trong nền. */
const TEACHER_WRITES = new Set(['saveQuiz', 'deleteQuiz', 'saveCatalog', 'saveClass', 'deleteClass']);
/** Thao tác đọc: khi mất mạng thì dùng bản trên máy. */
const OFFLINE_READS = new Set(['listQuizzes', 'getQuiz', 'getCatalog', 'listClasses', 'uploadMedia']);

const syncTransport: sync.SyncTransport = {
  drive: <T,>(action: string, params: Record<string, unknown> = {}) => callDrive<T>(action, params),
  isRetryable: (e) => e instanceof ApiError && e.retryable,
};

async function teacherWrite<T>(action: string, params: Record<string, any>): Promise<T> {
  const { local, key } = await sync.locked(async () => {
    const local = await callLocal<any>(action, params);
    const key = action === 'saveCatalog' ? 'catalog'
      : action === 'saveQuiz' || action === 'deleteQuiz' ? 'quiz:' + local.id
      : 'class:' + local.id;
    const op = action.startsWith('delete') ? 'del' : 'put';
    await sync.queueWriteRaw(key, op);
    return { local, key };
  });
  // Có mạng: đẩy ngay để Drive có bộ đề trước khi trình soạn đọc lại (tránh "không tìm thấy bộ đề")
  const res = await sync.flushAll(syncTransport);
  if (!res.offline) {
    const err = await sync.locked(() => sync.entryErrorRaw(key));
    if (err) throw new ApiError(err); // máy chủ từ chối: báo ngay, bản trên máy vẫn giữ để thử lại
  }
  return local as T;
}

async function driveRead<T>(action: string, params: Record<string, unknown>): Promise<T> {
  const offline = () => callLocal<T>(action, params as Record<string, any>);
  if (typeof navigator !== 'undefined' && navigator.onLine === false && OFFLINE_READS.has(action)) return offline();
  // Mục vừa lưu trên máy mà chưa đẩy được lên Drive: đọc bản trên máy, không hỏi Drive
  if (action === 'getQuiz' || action === 'getCatalog') {
    const key = action === 'getCatalog' ? 'catalog' : 'quiz:' + (params.id as string);
    // Chỉ ĐỌC hàng đợi nên không xếp hàng sau khóa đồng bộ: lượt kéo về nền giữ khóa suốt lúc tải từng bộ đề,
    // xếp hàng sau nó thì thư viện phải chờ cả lượt kéo về (có khi vài phút) mới hiện.
    if (await sync.hasPendingRaw(key)) return offline();
  }
  try {
    const r = await callDrive<T>(action, params, undefined, action === 'uploadMedia' ? DRIVE_TIMEOUT_MS : READ_TIMEOUT_MS);
    if (action === 'getQuiz' || action === 'getCatalog') {
      // Bản trên Drive chỉ ghi vào kho khi máy không còn thay đổi nào chờ đẩy (tránh ghi đè bản đang sửa)
      const key = action === 'getCatalog' ? 'catalog' : 'quiz:' + (params.id as string);
      if (await sync.hasPendingRaw(key)) return offline();
      // Ghi vào kho trên máy trong nền (vẫn qua khóa để không chen vào lượt đồng bộ), không bắt trang chờ
      void sync.locked(async () => {
        if (!(await sync.hasPendingRaw(key))) await kvSet(key, r);
      }).catch(() => {});
    }
    if (action === 'listQuizzes' || action === 'listClasses') {
      // Mục vừa xóa trên máy mà Drive chưa kịp xóa (máy chủ bận, mất mạng): không hiện lại trong danh sách
      const gone = await sync.pendingDeletesRaw(action === 'listQuizzes' ? 'quiz:' : 'class:');
      if (gone.size) return (r as unknown as { id: string }[]).filter((x) => !gone.has(x.id)) as unknown as T;
    }
    return r;
  } catch (e) {
    if (OFFLINE_READS.has(action) && e instanceof ApiError && e.retryable) return offline();
    throw e;
  }
}

/** Tài khoản Gmail đang dùng thử: tối đa 2 bộ đề, mỗi bộ tối đa 20 câu (giới hạn do máy chủ quản trị đặt). */
async function checkTrial(params: Record<string, unknown>): Promise<void> {
  const a = currentAccount();
  if (!a || a.plan !== 'trial' || !a.limits) return;
  const q = params.quiz as Quiz;
  const n = q?.questions?.length ?? 0;
  if (n > a.limits.questions) {
    throw new ApiError(`Tài khoản dùng thử: mỗi bộ đề tối đa ${a.limits.questions} câu (bộ này có ${n} câu). Muốn dùng đầy đủ, hãy liên hệ tác giả để mở khóa.`);
  }
  const list = await call<QuizSummary[]>('listQuizzes');
  const isNew = !list.some((s) => s.id === q.id);
  if (isNew && list.length >= a.limits.quizzes) {
    throw new ApiError(`Tài khoản dùng thử chỉ tạo tối đa ${a.limits.quizzes} bộ đề. Muốn tạo thêm, hãy liên hệ tác giả để mở khóa đầy đủ.`);
  }
}

export function call<T>(action: string, params: Record<string, unknown> = {}): Promise<T> {
  if (action === 'saveQuiz' && currentAccount()?.plan === 'trial') {
    return checkTrial(params).then(() => callInner<T>(action, params));
  }
  return callInner<T>(action, params);
}

function callInner<T>(action: string, params: Record<string, unknown> = {}): Promise<T> {
  const s = loadSettings();
  const linked = scriptUrlFromLink();
  if (linked) return callDrive<T>(action, params, linked); // học sinh mở link tham gia có kèm URL Apps Script
  if (s.backend !== 'drive') return callLocal<T>(action, params as Record<string, any>);
  if (TEACHER_WRITES.has(action)) return teacherWrite<T>(action, params as Record<string, any>);
  if (OFFLINE_READS.has(action)) return driveRead<T>(action, params);
  return callDrive<T>(action, params);
}

let syncStarted = false;
/** Bật đồng bộ nền (một lần khi mở phần mềm): đẩy hàng đợi khi có mạng, kéo về khi mở và khi có mạng lại. */
export function startSync() {
  if (syncStarted || typeof window === 'undefined') return;
  syncStarted = true;
  const active = () => loadSettings().backend === 'drive' && !scriptUrlFromLink() && navigator.onLine !== false;
  const pullNow = () => { if (active()) void sync.runSync(syncTransport, { pull: true }); };
  window.addEventListener('online', pullNow);
  // Mỗi phút đẩy hàng đợi. Lượt trước chưa kết nối được Drive (Google chậm, vừa cập nhật Apps Script…) thì kéo về lại luôn,
  // để huy hiệu "Chưa kết nối Drive" và thư viện tự hồi phục mà không phải tải lại trang.
  window.setInterval(() => {
    if (!active()) return;
    void sync.status().then((st) => sync.runSync(syncTransport, { pull: st.offline }));
  }, 60_000);
  pullNow();
}

export const testConnection = (url: string) => callDrive<{ name: string; version: string }>('verifyTeacher', {}, url);

// Các hàm tiện dụng có kiểu
export const api = {
  listQuizzes: () => call<QuizSummary[]>('listQuizzes'),
  listPublicQuizzes: () => call<QuizSummary[]>('listPublicQuizzes'),
  getQuiz: (id: string) => call<Quiz>('getQuiz', { id }),
  saveQuiz: (quiz: Quiz) => call<Quiz>('saveQuiz', { quiz }),
  deleteQuiz: (id: string) => call<{ id: string }>('deleteQuiz', { id }),
  uploadMedia: (name: string, mime: string, base64: string, hash?: string) => call<{ url: string; file_id: string; reused?: boolean }>('uploadMedia', { name, mime, base64, hash }),
  /** paper_ids: bài kiểm tra nhiều đề (các đề đã bốc, cùng số câu); bỏ trống = một đề. */
  createSession: (quiz_id: string, settings: SessionSettings, paper_ids?: string[]) => call<{ pin: string; session_id: string }>('createSession', { quiz_id, settings, ...(paper_ids && paper_ids.length > 1 ? { paper_ids } : {}) }),
  hostState: (pin: string) => call<Session>('hostState', { pin }),
  hostAction: (pin: string, op: logic.HostOp, player_id?: string, extra: { q_index?: number; correct?: boolean; points?: number; coins?: number } = {}) =>
    call<Session>('hostAction', { pin, op, player_id, ...extra }),
  listSessions: () => call<{ pin: string; session_id: string; quiz_title: string; state: string; mode: string; created_at: number; player_count: number }[]>('listSessions'),
  /** Xóa báo cáo: các phiên được chọn, hoặc toàn bộ (all). Trên Drive, tệp vào Thùng rác. */
  deleteSessions: (session_ids: string[], all = false) => call<{ removed: number; files: number; audio: number; left: number }>('deleteSessions', { session_ids, all }),
  getSessionQuiz: (pin: string, player_id?: string) => call<{ quiz: Quiz; settings: SessionSettings; state: string; paper?: import('./types').SessionPaper }>('getSessionQuiz', { pin, ...(player_id ? { player_id } : {}) }),
  /** Bài kiểm tra: tra tên và lớp theo mã số học sinh (Apps Script 1.5.6). */
  examStudent: (pin: string, student_code: string) =>
    call<{ name: string; class_name: string; code: string; done: boolean }>('examStudent', { pin, student_code }),
  joinSession: (pin: string, name: string, avatar: string, player_id?: string, class_name?: string, reuse_name?: boolean, student_code?: string) =>
    // boot (Apps Script 1.5.8): máy chủ gửi kèm đề và tiến độ; máy chủ cũ bỏ qua, màn làm bài tự tải như trước
    call<{ player_id: string; player: import('./types').Player; boot?: import('./bootCache').Boot }>('joinSession', { pin, name, avatar, player_id, class_name, reuse_name, student_code, boot: true, join_id: uid() }),
  poll: (pin: string, player_id?: string) => call<PollResult>('poll', { pin, player_id }),
  submitAnswer: (pin: string, player_id: string, record: AnswerRecord) => call<{ player: import('./types').Player }>('submitAnswer', { pin, player_id, record }),
  saveProgress: (pin: string, player_id: string, current_index: number, draft: unknown) => call('saveProgress', { pin, player_id, current_index, draft }),
  getProgress: (pin: string, player_id: string) =>
    call<{ current_index: number; draft: unknown; answers: AnswerRecord[] }>('getProgress', { pin, player_id }),
  finishPlayer: (pin: string, player_id: string) => call('finishPlayer', { pin, player_id }),
  /** Học sinh gửi bản ghi âm câu trả lời miệng (lưu vào Drive của giáo viên, cần Apps Script 1.5.0 trở lên). */
  uploadAnswerAudio: (pin: string, player_id: string, q_index: number, mime: string, base64: string) =>
    call<{ url: string; file_id?: string }>('uploadAnswerAudio', { pin, player_id, q_index, mime, base64 }),
  reportViolation: (pin: string, player_id: string, kind: import('./types').ViolationKind, detail: string, q_index?: number) =>
    call<{ violations: number; locked: boolean }>('reportViolation', { pin, player_id, kind, detail, q_index }),
  getCatalog: () => call<Catalog>('getCatalog'),
  saveCatalog: (catalog: Catalog) => call<Catalog>('saveCatalog', { catalog }),
  listClasses: () => call<ClassRoom[]>('listClasses'),
  saveClass: (cls: Partial<ClassRoom> & { name: string; students: string[] }) => call<ClassRoom>('saveClass', { cls: cls.codes ? cls : { ...cls, codes: undefined } }),
  deleteClass: (id: string) => call<{ id: string }>('deleteClass', { id }),
  /** question_ids: các câu được chọn cho thẻ giấy (bỏ trống = mọi câu dùng được). */
  createPaperSession: (quiz_id: string, class_name: string, students: string[], question_ids?: string[]) =>
    call<{ pin: string; session_id: string }>('createPaperSession', { quiz_id, class_name, students, question_ids }),
  paperAction: (pin: string, key: string, op: paper.PaperOp, q_index?: number, hits?: paper.PaperHit[]) =>
    call<PaperView>('paperAction', { pin, key, op, q_index, hits }),
  importGoogleForm: (url: string) => call<import('./googleForm').FormData>('importGoogleForm', { url }),
  setRootFolder: (folder_url: string) => call<{ id: string; name: string }>('setRootFolder', { folder_url }),
  aiGenerate: (prompt: string, system?: string) => call<{ text: string }>('aiGenerate', { prompt, system }),
};
