import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Avatar } from '../components/Avatar';
import { AppFooter } from '../components/AppFooter';
import { Link, useParams } from 'react-router-dom';
import QRCode from 'qrcode';
import { Play as PlayIcon, Pause, Square, SkipForward, Lock, Copy, ArrowLeft, Download, Users, Trophy, Maximize, ShieldAlert, LayoutDashboard, ChartColumn, Clock, Eye } from 'lucide-react';
import { CheatMonitor, TopFilter } from '../components/CheatMonitor';
import { VIOLATION_LABELS } from '../lib/anticheat';
import { sfx } from '../lib/sound';
import type { Quiz, Session } from '../lib/types';
import { api } from '../lib/api';
import { startPolling } from '../lib/pollTimer';
import type { HostOp } from '../lib/sessionLogic';
import { answerKey } from '../lib/sessionLogic';
import { loadSettings, scriptRef } from '../lib/settings';
import { registerPin, releasePin } from '../lib/account';
import { OPTION_LABELS, htmlToText, sanitizeHtml } from '../lib/util';
import { Check, X, MessageSquareText, Mail } from 'lucide-react';
import { downloadQrCard, homeworkMailto } from '../lib/qrCard';
import { MusicButton } from '../components/MusicButton';
import { ZoomHover } from '../components/ZoomHover';
import { download, questionStats, rankedPlayers, sessionCsv, totalOf } from '../lib/report';
import { isInfoKind, visiblePlayers } from '../lib/sessionLogic';
import { Spinner, useToast, askConfirm } from '../components/ui';
import { StemMedia } from '../components/MediaView';
import { Leaderboard, Stats } from './Play';
import { LiveReport } from '../components/LiveReport';
import { ExamScoreTable } from '../components/ExamScoreTable';
import { checkScriptVersion, type UpdateStatus } from '../lib/scriptUpdate';
import { SCRIPT_VERSION } from '../lib/installer';

export function joinUrl(pin: string): string {
  const s = loadSettings();
  const base = location.protocol.startsWith('http')
    ? location.origin
    : ((import.meta.env.VITE_PUBLIC_URL as string | undefined) ?? '');
  if (!base) return '';
  const script = s.backend === 'drive' && s.scriptUrl ? `&s=${scriptRef(s.scriptUrl)}` : '';
  return `${base.replace(/\/+$/, '')}/join?pin=${pin}${script}`;
}

export default function HostLive() {
  const { pin = '' } = useParams();
  const toast = useToast();
  const [s, setS] = useState<Session | null>(null);
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [err, setErr] = useState('');
  const [qr, setQr] = useState('');
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<'dash' | 'stats' | 'cheat' | 'lb'>('dash');
  const [top, setTop] = useState<number | null>(null);
  const [seenV, setSeenV] = useState<number | null>(null); // số vi phạm giáo viên đã xem
  const [openedAt, setOpenedAt] = useState(Date.now());
  const lastAlerted = useRef<number | null>(null);
  const [tick, setTick] = useState(Date.now()); // nhịp đồng hồ đếm ngược của câu (giáo viên điều khiển)
  const autoLocked = useRef(-1);
  const earlyLocked = useRef(-1); // câu đã tự chốt sớm vì cả lớp trả lời xong trước khi hết giờ
  useEffect(() => {
    const id = window.setInterval(() => setTick(Date.now()), 500);
    return () => clearInterval(id);
  }, []);
  const link = useMemo(() => joinUrl(pin), [pin]);

  // Ghi mã PIN vào sổ của máy chủ tài khoản để học sinh nhập mã ở trang chủ cũng vào được (không cần bấm link).
  // Phòng có hạn nộp (bài về nhà, bài kiểm tra): giữ mã tới sau hạn một ngày. Kết thúc phòng thì bỏ mã khỏi sổ.
  const pinBook = useRef<'' | 'on' | 'off'>('');
  const loaded = !!s;
  const ended = s?.state === 'COMPLETED';
  const due = s?.settings.deadline;
  const mode = s?.settings.mode;
  useEffect(() => {
    if (!loaded) return;
    const st = loadSettings();
    if (st.backend !== 'drive' || !st.scriptUrl) return;
    if (ended) {
      if (pinBook.current === 'on') { releasePin(pin); pinBook.current = 'off'; }
      return;
    }
    if (pinBook.current) return;
    pinBook.current = 'on';
    const hours = due ? Math.max(12, (Date.parse(due) - Date.now()) / 3600000 + 24) : mode === 'homework' ? 30 * 24 : undefined;
    void registerPin(pin, scriptRef(st.scriptUrl), hours);
  }, [loaded, ended, pin, due, mode]);

  // Cảnh báo vi phạm mới: thông báo + âm thanh, đếm trên tab Giám sát
  const vlist = s?.violations ?? [];
  const counted = vlist.filter((v) => !isInfoKind(v.kind));
  useEffect(() => {
    if (!s) return;
    if (top === null) setTop(s.settings.leaderboard_top ?? 10);
    if (lastAlerted.current === null) {
      lastAlerted.current = vlist.length;
      setSeenV(counted.length);
      return;
    }
    const fresh = vlist.slice(lastAlerted.current).filter((v) => !isInfoKind(v.kind));
    lastAlerted.current = vlist.length;
    if (fresh.length) {
      const v = fresh[fresh.length - 1];
      toast(`⚠ ${v.name}: ${VIOLATION_LABELS[v.kind]}${fresh.length > 1 ? ` (+${fresh.length - 1} vi phạm khác)` : ''}`, 'error');
      sfx.wrong();
    }
  }, [s]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (tab === 'cheat') {
      setSeenV(counted.length);
      setOpenedAt(Date.now() - 15000);
    }
  }, [tab, counted.length]);
  const unseen = Math.max(0, counted.length - (seenV ?? 0));

  const hostMode = useRef<string>('');
  const refresh = useCallback(async () => {
    try {
      const next = await api.hostState(pin);
      hostMode.current = next.state === 'COMPLETED' ? 'done' : next.settings.mode;
      setS(next);
      setErr('');
      return true;
    } catch (e) {
      setErr((e as Error).message);
      return false;
    }
  }, [pin]);

  useEffect(() => {
    // Giáo viên điều khiển: 2 giây; trực tiếp tự do: 3 giây; bài về nhà: 10 giây; phiên đã kết thúc: 20 giây
    return startPolling(refresh, () => (hostMode.current === 'done' ? 20000 : hostMode.current === 'homework' ? 10000 : hostMode.current === 'instructor_paced' ? 2000 : 3000));
  }, [refresh]);

  useEffect(() => {
    if (!s || quiz) return;
    if (s.papers && s.papers.length > 1) {
      // Thi nhiều đề: gộp câu hỏi các đề để thống kê từng câu (ghi rõ câu của mã đề nào)
      const papers = s.papers;
      Promise.all(papers.map((p) => api.getQuiz(p.quiz_id)))
        .then((list) => setQuiz({
          ...list[0],
          questions: list.flatMap((q, k) => q.questions.map((x) => ({ ...x, stem: { ...x.stem, text: `[Mã ${papers[k].code}] ${x.stem.text}` } }))),
        }))
        .catch(() => {});
      return;
    }
    api.getQuiz(s.quiz_id).then(setQuiz).catch(() => {});
  }, [s, quiz]);

  useEffect(() => {
    if (link) QRCode.toDataURL(link, { margin: 1, width: 220 }).then(setQr).catch(() => {});
  }, [link]);


  // Có học sinh vừa trả lời: tiếng "pốp" nhẹ trên màn giáo viên (chiếu lên bảng cả lớp nghe thấy). Nhiều em cùng lúc chỉ kêu một lần.
  const answerCount = s ? s.answers.filter((a) => (a.answer as { kind?: string } | null)?.kind !== 'none').length : 0;
  const lastCount = useRef<number | null>(null);
  useEffect(() => {
    if (lastCount.current !== null && answerCount > lastCount.current && s?.state === 'IN_PROGRESS') sfx.answerIn();
    lastCount.current = answerCount;
  }, [answerCount]); // eslint-disable-line react-hooks/exhaustive-deps

  const act = async (op: HostOp, player_id?: string, extra?: { q_index?: number; correct?: boolean; points?: number; coins?: number }) => {
    setBusy(true);
    try {
      // Cả lớp đang nộp đáp án cùng lúc: máy chủ có thể báo bận hoặc rớt kết nối → tự thử lại, thầy cô không phải bấm lại
      for (let t = 0; ; t++) {
        try {
          setS(await api.hostAction(pin, op, player_id, extra));
          if (t) toast('Đã thực hiện xong.', 'ok');
          break;
        } catch (e) {
          const wait = [1500, 3000, 5000, 8000][t];
          if (!(e as { retryable?: boolean }).retryable || !wait) throw e;
          if (!t) toast('Máy chủ đang bận vì nhiều em nộp cùng lúc. Phần mềm đang tự thử lại, thầy cô chờ một chút…', 'info');
          await new Promise((ok) => setTimeout(ok, wait));
        }
      }
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  if (err && !s)
    return (
      <div className="page">
        <div className="alert error">{err}</div>
        <Link to="/teacher" className="btn" style={{ marginTop: 12 }}><ArrowLeft size={18} /> Về thư viện</Link>
      </div>
    );
  if (!s) return <div className="play-bg"><div style={{ paddingTop: 80 }}><Spinner label="Đang mở phòng…" /></div></div>;

  const paced = s.settings.mode === 'instructor_paced';
  // Câu đang mở (chưa khóa): bảng điều khiển và xếp hạng chưa tính câu hiện tại, để khi chiếu lên bảng không lộ ai đúng ai sai
  const shownSession = { ...s, players: visiblePlayers(s) };
  const players = shownSession.players.filter((p) => !p.kicked && !p.superseded);
  const ranked = rankedPlayers(shownSession);
  const curQ = quiz?.questions[s.current_index];
  // Câu có các phương án để chiếu (một / nhiều đáp án, Đúng / Sai)
  const optionQ = !!curQ && ['single_choice', 'multiple_select', 'true_false'].includes(curQ.type) && curQ.options.length > 0;
  // Xáo trộn đáp án: mỗi máy học sinh một thứ tự A, B, C, D khác nhau → màn chiếu không ghi chữ cái, dùng một màu chung
  const mixed = !!s.settings.shuffle_options && curQ?.type !== 'true_false';
  // Hết giờ mà không chọn gì (kind 'none') là CHƯA trả lời, không tính vào số đã trả lời
  const answeredCur = new Set(
    s.answers.filter((a) => a.q_index === s.current_index && (a.answer as { kind?: string } | null)?.kind !== 'none').map((a) => a.player_id),
  ).size;
  // Đồng hồ của câu hiện tại (giáo viên điều khiển); tạm dừng thì đứng yên
  const limitMs = (curQ?.time_limit_seconds ?? 30) * 1000;
  const nowMs = s.state === 'PAUSED' && s.paused_at ? s.paused_at : tick;
  const remainMs = paced && s.question_opened_at ? Math.max(0, limitMs - (nowMs - s.question_opened_at)) : 0;

  // Học sinh còn trả lời được: không bị mời ra, không bị khóa vì vi phạm, và máy em còn mở phòng
  // (máy em báo "còn ở đây" khoảng 15 giây một lần; quá 60 giây không thấy là em đã đóng tab / rời phòng — không chờ em đó)
  const answeredNow = (pid: string) => s.answers.some((a) => a.player_id === pid && a.q_index === s.current_index && (a.answer as { kind?: string } | null)?.kind !== 'none');
  // So với mốc mới nhất do CHÍNH MÁY CHỦ ghi (lần thấy em gần nhất, lúc mở câu), không dùng đồng hồ máy giáo viên (có thể lệch giờ)
  const serverNow = Math.max(s.question_opened_at ?? 0, ...players.map((p) => p.last_seen ?? 0));
  const canAnswer = players.filter((p) => !p.locked && (answeredNow(p.player_id) || !p.last_seen || serverNow - p.last_seen < 60_000));
  const allAnswered = canAnswer.length > 0 && canAnswer.every((p) => answeredNow(p.player_id));
  // Máy giáo viên tự khóa câu (một lần cho mỗi câu) khi HẾT GIỜ, hoặc sớm hơn khi CẢ LỚP ĐÃ TRẢ LỜI XONG
  // (không phải chờ đếm hết thời gian suy nghĩ): đáp án, số em đúng / sai, điểm và top hiện ra ngay.
  if (paced && s.state === 'IN_PROGRESS' && !s.question_locked && s.question_opened_at && (remainMs <= 0 || allAnswered) && autoLocked.current !== s.current_index && !busy) {
    autoLocked.current = s.current_index;
    if (remainMs > 0) earlyLocked.current = s.current_index;
    window.setTimeout(() => act('lock'), 0);
  }

  // Mã tham gia phóng to (rê chuột vào mã PIN / mã QR) và dải mã khi đang chơi (học sinh vào muộn vẫn vào được)
  const joinHost = link ? `${new URL(link).host}/join` : 'trang Quickplay';
  const pinBig = <><div className="zoom-cap">Vào <b>{joinHost}</b> và nhập mã</div><div className="zoom-pin">{pin.slice(0, 3)} {pin.slice(3)}</div></>;
  const qrBig = qr ? <><div className="zoom-cap">Quét mã để vào phòng · Mã {pin}</div><img src={qr} alt="" /></> : null;
  const fmtVN = (t: number | string) => new Date(t).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' });
  const hwCard = link ? { link, pin, title: s.quiz_title, kind: 'Bài tập về nhà', note: s.settings.deadline ? `Hạn nộp: ${fmtVN(s.settings.deadline)}` : undefined } : null;
  const copyLink = () => link && navigator.clipboard.writeText(link).then(() => toast('Đã chép đường dẫn tham gia.', 'ok'));
  // Link màn theo dõi chỉ xem (mở trên máy chiếu / máy khác, không cần đăng nhập)
  const watchLink = link.replace('/join?', '/watch?');
  const copyWatch = () => watchLink && navigator.clipboard.writeText(watchLink).then(() => toast('Đã chép link theo dõi (chỉ xem). Mở link này trên máy chiếu hoặc máy khác.', 'ok'));
  const joinStrip = (s.settings.mode === 'classic_live' || paced) && (s.state === 'IN_PROGRESS' || s.state === 'PAUSED') && (
    <div className="join-strip" aria-label="Mã tham gia cho học sinh vào muộn">
      <span className="grow small">Học sinh vào muộn: vào <b>{joinHost}</b> và nhập mã</span>
      <ZoomHover label={`Mã PIN ${pin.split('').join(' ')}`} big={pinBig}><span className="js-pin">{pin.slice(0, 3)} {pin.slice(3)}</span></ZoomHover>
      {qr && <ZoomHover label="Mã QR để vào phòng" big={qrBig}><img src={qr} alt="Mã QR để vào phòng" /></ZoomHover>}
      {link && <button className="btn sm" onClick={copyLink}><Copy size={16} /> Chép link</button>}
    </div>
  );

  const header = (
    <div className="row between" style={{ padding: '12px 0' }}>
      <div className="row">
        <Link to="/teacher" className="btn ghost"><ArrowLeft size={18} /> Thư viện</Link>
        <h2 style={{ margin: 0 }}>{s.quiz_title}</h2>
        <span className="badge blue">
          {s.settings.mode === 'classic_live' ? 'Trực tiếp tự do' : paced ? 'Giáo viên điều khiển' : s.settings.mode === 'exam' ? 'Bài kiểm tra' : 'Giao bài về nhà'}
        </span>
      </div>
      <div className="row">
        {/* Nhạc nền: bắt đầu theo ô "Nhạc nền" của phòng, bấm để bật/tắt; buổi học kết thúc thì tạm dừng */}
        <MusicButton scope="teacher" initial={s.settings.music} paused={s.state === 'COMPLETED'} className="btn" />
        <button className="btn icon" onClick={() => document.documentElement.requestFullscreen?.()} aria-label="Toàn màn hình" title="Toàn màn hình (chiếu lên bảng)"><Maximize size={18} /></button>
        {s.state === 'IN_PROGRESS' && s.settings.mode !== 'homework' && <button className="btn" disabled={busy} onClick={() => act('pause')}><Pause size={18} /> Tạm dừng</button>}
        {s.state === 'PAUSED' && <button className="btn accent" disabled={busy} onClick={() => act('resume')}><PlayIcon size={18} /> Tiếp tục</button>}
        {watchLink && s.settings.mode !== 'exam' && <button className="btn ghost" onClick={copyWatch} title="Chép link màn theo dõi chỉ xem để mở trên máy chiếu hoặc máy khác (không cần đăng nhập)"><Eye size={18} /> Link theo dõi</button>}
        {s.state !== 'COMPLETED' && (
          <button className="btn danger" disabled={busy} onClick={async () => (await askConfirm('Kết thúc phiên ngay bây giờ?')) && act('end')}><Square size={18} /> Kết thúc</button>
        )}
      </div>
    </div>
  );

  return (
    <div className="play-bg">
      <div className="page" style={{ maxWidth: 1280 }}>
        {header}
        {err && <div className="alert warn" style={{ marginBottom: 12 }}>Mất kết nối tạm thời: {err}</div>}
        {s.settings.mode === 'exam' && s.exam && <ExamPanel s={s} now={nowMs} link={link} qr={qr} />}

        {s.state === 'LOBBY_WAITING' && (
          <div className="stack" style={{ gap: 20 }}>
            <div className="lobby-head">
              <div className="stack">
                <span style={{ fontSize: '1.2rem' }}>Vào <b>{link ? `${new URL(link).host}/join` : 'trang Quickplay'}</b> và nhập mã{s.settings.mode === 'exam' ? ' PIN, sau đó nhập mã số học sinh' : ''}:</span>
                <ZoomHover label={`Mã PIN ${pin.split('').join(' ')}`} big={pinBig}>
                  <div className="pin-display" aria-hidden>{pin.slice(0, 3)} {pin.slice(3)}</div>
                </ZoomHover>
                {link && (
                  <div className="row">
                    <button className="btn sm" onClick={() => navigator.clipboard.writeText(link).then(() => toast('Đã chép đường dẫn tham gia.', 'ok'))}><Copy size={16} /> Chép link tham gia</button>
                    {loadSettings().backend === 'local' && <span className="alert warn small" style={{ flex: '1 1 260px' }}>Chế độ "Chỉ máy này": chỉ vào được bằng một thẻ (tab) khác của chính trình duyệt này. Máy khác, điện thoại hay trình duyệt khác sẽ báo không tìm thấy phòng, kể cả khi quét mã QR. Muốn cả lớp vào từ máy của các em, hãy kết nối Google Drive ở trang Cài đặt.</span>}
                  </div>
                )}
              </div>
              {qr && <ZoomHover label="Mã QR để vào phòng" big={qrBig}><img className="qr" src={qr} alt="Mã QR để vào phòng" width={200} height={200} /></ZoomHover>}
            </div>
            <div className="row between">
              <h2 style={{ margin: 0 }}><Users size={24} /> {players.length} học sinh</h2>
              <button className="btn accent lg" disabled={busy || !players.length} onClick={() => act('start')}><PlayIcon size={22} /> Bắt đầu</button>
            </div>
            <div className="players" aria-live="polite">
              {players.length === 0 && <p className="muted">Đang chờ học sinh vào phòng…</p>}
              {players.map((p) => (
                <span key={p.player_id} className="player-chip">
                  <span className="av"><Avatar value={p.avatar} size={34} /></span>{p.name}{p.class_name && <small className="muted"> · {p.class_name}</small>}
                  <button className="kick-x" onClick={async () => (await askConfirm(`Mời "${p.name}" ra khỏi phòng?`)) && act('kick', p.player_id)} aria-label={`Mời ${p.name} ra khỏi phòng`} title="Mời ra khỏi phòng"><X size={14} strokeWidth={3.5} /></button>
                </span>
              ))}
            </div>
          </div>
        )}

        {(s.state === 'IN_PROGRESS' || s.state === 'PAUSED') && (
          <div className="stack" style={{ gap: 18 }}>
            {joinStrip}
            {s.settings.mode === 'homework' && (
              <div className="lobby-head">
                <div>
                  <h2 style={{ margin: 0 }}>Bài tập về nhà – mã {pin}</h2>
                  <p style={{ margin: 0 }}>
                    Mở: {s.settings.start_time ? new Date(s.settings.start_time).toLocaleString('vi-VN') : 'ngay'} · Hạn nộp:{' '}
                    {s.settings.deadline ? new Date(s.settings.deadline).toLocaleString('vi-VN') : '—'}
                  </p>
                  {link && (
                    <div className="row" style={{ marginTop: 10, gap: 8 }}>
                      <button className="btn sm" onClick={() => navigator.clipboard.writeText(link).then(() => toast('Đã chép link giao bài. Dán vào email, Zalo… để gửi học sinh.', 'ok'))}><Copy size={16} /> Chép link giao bài</button>
                      <button className="btn sm" onClick={() => downloadQrCard(hwCard!).then(() => toast('Đã tải ảnh mã QR kèm mã tham gia.', 'ok')).catch((e) => toast((e as Error).message, 'error'))}><Download size={16} /> Tải mã QR</button>
                      <a className="btn sm" href={homeworkMailto(hwCard!)}><Mail size={16} /> Gửi qua email</a>
                    </div>
                  )}
                </div>
                {qr && (
                  <ZoomHover label="Mã QR làm bài" big={<><div className="zoom-cap">Quét mã để làm bài · Mã {pin}</div><img src={qr} alt="" /></>}>
                    <img className="qr" src={qr} alt="Mã QR làm bài" width={160} height={160} />
                  </ZoomHover>
                )}
              </div>
            )}
            {paced && curQ && (
              <div className="card stack" style={{ color: 'var(--fg)' }}>
                <div className="row between">
                  <h2 style={{ margin: 0 }}>Câu {s.current_index + 1}/{s.question_count}</h2>
                  <div className="row">
                    {!s.question_locked && <span className={`badge ${remainMs <= 5000 ? 'red' : 'amber'}`} role="timer" style={{ fontSize: '1rem' }}><Clock size={14} /> {Math.ceil(remainMs / 1000)} giây</span>}
                    {s.question_locked && <span className="badge">Đã khóa câu</span>}
                    <span className="badge blue">{answeredCur}/{players.length} đã trả lời</span>
                    {!s.question_locked && (
                      <button className="btn accent" disabled={busy} onClick={() => { earlyLocked.current = -1; autoLocked.current = s.current_index; act('lock'); }}
                        title="Chốt câu này ngay, không chờ hết giờ: học sinh không trả lời thêm được, đáp án, số em đúng / sai, điểm và top hiện ra">
                        <Lock size={18} /> Chốt đáp án ngay
                      </button>
                    )}
                    <button className="btn primary" disabled={busy || s.state === 'PAUSED'} onClick={() => act('next')}>
                      <SkipForward size={18} /> {s.current_index + 1 >= s.question_count ? 'Kết thúc' : 'Câu tiếp theo'}
                    </button>
                  </div>
                </div>
                <div style={{ fontSize: '1.4rem', fontWeight: 700 }} dangerouslySetInnerHTML={{ __html: sanitizeHtml(curQ.stem.text) }} />
                <StemMedia stem={curQ.stem} />
                {/* Màn chiếu: các phương án như trên máy học sinh; chốt câu thì đáp án đúng nổi màu xanh, kèm số em chọn */}
                {optionQ && (
                  <div className={`host-opts ${s.question_locked ? 'revealed' : ''}`} aria-label="Các phương án">
                    {curQ.options.map((o, i) => {
                      const n = s.answers.filter((a) => a.q_index === s.current_index && ((a.answer as { option_ids?: string[] } | null)?.option_ids ?? []).includes(o.option_id)).length;
                      const right = s.question_locked && o.is_correct;
                      return (
                        <div key={o.option_id} className={`host-opt ${mixed ? 'cn' : `c${i % 6}`} ${right ? 'right' : ''}`} aria-label={`${mixed ? '' : OPTION_LABELS[i] + ': '}${htmlToText(o.text)}${right ? ' – đáp án đúng' : ''}`}>
                          {curQ.type !== 'true_false' && !mixed && <span className="lt">{OPTION_LABELS[i]}</span>}
                          <span className="tx" dangerouslySetInnerHTML={{ __html: sanitizeHtml(o.text) }} />
                          {o.image_url && <img src={o.image_url} alt="" />}
                          {s.question_locked && <span className="ct">{n} em</span>}
                          {right && <span className="ok"><Check size={22} strokeWidth={3} /></span>}
                        </div>
                      );
                    })}
                  </div>
                )}
                {s.question_locked && (() => {
                  const cur = new Map(s.answers.filter((a) => a.q_index === s.current_index).map((a) => [a.player_id, a]));
                  const kind = (pid: string) => {
                    const a = cur.get(pid);
                    if (!a || (a.answer as { kind?: string } | null)?.kind === 'none') return 'none';
                    return a.pending ? 'wait' : a.correct ? 'ok' : 'bad';
                  };
                  const group = (k: string) => players.filter((p) => kind(p.player_id) === k);
                  const rows: [string, string, string][] = [['ok', 'Trả lời đúng', 'green'], ['bad', 'Trả lời sai', 'red'], ['none', 'Chưa trả lời', 'amber'], ['wait', 'Trả lời miệng chờ chấm', 'blue']];
                  // Điểm từng em ở câu này (điểm câu + điểm thưởng), em được nhiều điểm đứng trước
                  const gained = (pid: string) => { const a = cur.get(pid); return a ? (a.score ?? 0) + (a.coins ?? 0) : 0; };
                  const right = curQ.options.filter((o) => o.is_correct);
                  const top5 = ranked.slice(0, 5);
                  return (
                    <div className="stack" style={{ gap: 10 }}>
                      {earlyLocked.current === s.current_index && (
                        <div className="alert ok" role="status"><div><b>Cả lớp đã trả lời xong</b> nên phần mềm chốt câu sớm, không chờ hết giờ.</div></div>
                      )}
                      {right.length > 0 && (
                        <div className="host-answer" role="status">
                          <b>Đáp án đúng:</b>{' '}
                          {right.map((o) => {
                            const i = curQ.options.indexOf(o);
                            return <span key={o.option_id} className="host-answer-chip">{curQ.type === 'true_false' ? '' : `${OPTION_LABELS[i]}. `}<span dangerouslySetInnerHTML={{ __html: sanitizeHtml(o.text) }} /></span>;
                          })}
                        </div>
                      )}
                      <div className="stack" style={{ gap: 6 }} aria-label="Trạng thái trả lời của từng học sinh">
                        {rows.map(([k, label, tone]) => {
                          const list = group(k).sort((a, b) => gained(b.player_id) - gained(a.player_id));
                          if (!list.length && k === 'wait') return null;
                          return (
                            <div key={k} className="row" style={{ gap: 6, alignItems: 'flex-start' }}>
                              <span className={`badge ${tone}`} style={{ flex: 'none' }}>{label}: {list.length}</span>
                              <span className="small host-names">
                                {list.length ? list.map((p) => (
                                  <span key={p.player_id}>{p.name}{k === 'ok' || gained(p.player_id) > 0 ? <b> +{gained(p.player_id).toLocaleString('vi-VN')}</b> : null}</span>
                                )) : '—'}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                      {top5.length > 0 && (
                        <div className="host-top">
                          <b><Trophy size={18} /> Top {top5.length} sau câu {s.current_index + 1}</b>
                          <ol>
                            {top5.map((p, i) => (
                              <li key={p.player_id} className={i === 0 ? 'gold' : i === 1 ? 'silver' : i === 2 ? 'bronze' : ''}>
                                <span className="rk">{i + 1}</span>
                                <Avatar value={p.avatar} size={28} />
                                <span className="nm">{p.name}</span>
                                <b>{totalOf(p).toLocaleString('vi-VN')}</b>
                              </li>
                            ))}
                          </ol>
                        </div>
                      )}
                    </div>
                  );
                })()}
                {s.question_locked && !optionQ && (
                  <Stats q={curQ} stats={Object.fromEntries(
                    Object.entries(
                      s.answers.filter((a) => a.q_index === s.current_index).reduce<Record<string, number>>((m, a) => {
                        const k = answerKey(a.answer);
                        m[k] = (m[k] ?? 0) + 1;
                        return m;
                      }, {}),
                    ),
                  )} />
                )}
              </div>
            )}
            <OralGrading s={s} quiz={quiz} busy={busy} onGrade={(pid, qi, correct, points, coins) => act('grade', pid, { q_index: qi, correct, points, coins })} />
            <div className="tabs" role="tablist" aria-label="Khu vực điều khiển">
              <button role="tab" aria-selected={tab === 'dash'} className={`tab ${tab === 'dash' ? 'on' : ''}`} onClick={() => setTab('dash')}>
                <LayoutDashboard size={16} /> {s.settings.mode === 'exam' ? 'Bảng điểm' : 'Bảng điều khiển'}
              </button>
              <button role="tab" aria-selected={tab === 'stats'} className={`tab ${tab === 'stats' ? 'on' : ''}`} onClick={() => setTab('stats')}>
                <ChartColumn size={16} /> Thống kê
              </button>
              <button role="tab" aria-selected={tab === 'cheat'} className={`tab ${tab === 'cheat' ? 'on' : ''}`} onClick={() => setTab('cheat')}>
                <ShieldAlert size={16} /> Giám sát gian lận
                {counted.length > 0 && <span className={`tab-badge ${unseen ? 'pulse' : ''}`}>{unseen || counted.length}</span>}
              </button>
              {s.settings.mode !== 'exam' && <button role="tab" aria-selected={tab === 'lb'} className={`tab ${tab === 'lb' ? 'on' : ''}`} onClick={() => setTab('lb')}>
                <Trophy size={16} /> Bảng xếp hạng
              </button>}
            </div>

            {tab === 'dash' && s.settings.mode === 'exam' && (
              <ExamScoreTable s={s} quiz={quiz} onKick={async (pid, name) => (await askConfirm(`Mời "${name}" ra?`)) && act('kick', pid)} />
            )}
            {tab === 'dash' && s.settings.mode !== 'exam' && (
              <div className="card" style={{ color: 'var(--fg)' }}>
                <div className="table-wrap">
                  <table className="table">
                    <thead><tr><th>#</th><th>Học sinh</th><th>Lớp</th><th>Tiến độ</th><th>Đúng</th><th>Điểm</th><th>Điểm thưởng</th><th>Tổng</th>{s.settings.anti_cheat?.enabled && <th>Vi phạm</th>}<th /></tr></thead>
                    <tbody>
                      {ranked.map((p, i) => (
                        <tr key={p.player_id} style={p.locked ? { background: '#fef2f2' } : undefined}>
                          <td>{i + 1}</td>
                          <td><span className="row" style={{ gap: 6, flexWrap: "nowrap" }}><Avatar value={p.avatar} size={30} /> <b>{p.name}</b></span> {p.finished && <span className="badge green">Xong</span>} {p.locked && <span className="badge red">Bị khóa</span>}</td>
                          <td>{p.class_name || '—'}</td>
                          <td style={{ minWidth: 120 }}>
                            <div className="progress"><i style={{ width: `${(p.answered / Math.max(1, s.question_count)) * 100}%` }} /></div>
                            <small className="muted">{p.answered}/{s.question_count}</small>
                          </td>
                          <td>{p.correct}</td>
                          <td><b>{p.score.toLocaleString('vi-VN')}</b></td>
                          <td><span className="badge amber">+{(p.coins ?? 0).toLocaleString('vi-VN')}</span></td>
                          <td><b>{totalOf(p).toLocaleString('vi-VN')}</b></td>
                          {s.settings.anti_cheat?.enabled && (
                            <td>
                              {p.violations ? (
                                <button className="badge red" style={{ border: 0, cursor: 'pointer' }} onClick={() => setTab('cheat')}><ShieldAlert size={12} /> {p.violations}</button>
                              ) : <span className="badge green">0</span>}
                            </td>
                          )}
                          <td><button className="kick-x inline" onClick={async () => (await askConfirm(`Mời "${p.name}" ra?`)) && act('kick', p.player_id)} aria-label={`Mời ${p.name} ra`} title="Mời ra khỏi phòng"><X size={14} strokeWidth={3.5} /></button></td>
                        </tr>
                      ))}
                      {!ranked.length && <tr><td colSpan={10} className="muted">Chưa có học sinh nào.</td></tr>}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
            {tab === 'stats' && <LiveReport s={s} quiz={quiz} />}
            {tab === 'cheat' && (
              <CheatMonitor
                s={s}
                busy={busy}
                newSince={openedAt}
                onUnlock={(pid) => act('unlock', pid)}
                onKick={async (pid, name) => (await askConfirm(`Mời "${name}" ra khỏi phòng?`)) && act('kick', pid)}
              />
            )}
            {tab === 'lb' && (
              <div className="stack" style={{ maxWidth: 760 }}>
                <div className="row between">
                  <h3 style={{ margin: 0 }}><Trophy size={20} /> {top ? `Top ${top} bạn dẫn đầu` : 'Cả lớp'} ({ranked.length} học sinh)</h3>
                  <TopFilter value={top ?? 10} onChange={setTop} />
                </div>
                <Leaderboard rows={top ? ranked.slice(0, top) : ranked} />
              </div>
            )}
          </div>
        )}

        {s.state === 'COMPLETED' && <Completed s={s} quiz={quiz} />}
      </div>
      {s.state === 'PAUSED' && <div className="badge amber" style={{ position: 'fixed', bottom: 16, left: 16, fontSize: '1.1rem' }}><Pause size={16} /> Đang tạm dừng – đồng hồ của học sinh đã dừng</div>}
      <AppFooter compact />
    </div>
  );
}

/** Danh sách câu trả lời miệng đang chờ giáo viên chấm Đúng / Sai. */
function OralGrading({ s, quiz, busy, onGrade }: {
  s: Session;
  quiz: Quiz | null;
  busy: boolean;
  onGrade: (playerId: string, qIndex: number, correct: boolean, points: number, coins: number) => void | Promise<unknown>;
}) {
  const [open, setOpen] = useState(true);
  const live = s.players.filter((p) => !p.kicked && !p.superseded);
  // Chỉ chấm câu em đã thật sự trả lời miệng (hết giờ không nói gì thì không nằm ở đây)
  const pending = s.answers.filter((a) => a.pending && (a.answer as { kind?: string } | null)?.kind !== 'none' && live.some((p) => p.player_id === a.player_id));
  if (!pending.length) return null;
  // Gom theo câu hỏi: đề và gợi ý đáp án chỉ hiện một lần, bên dưới là danh sách học sinh
  const groups = [...new Set(pending.map((a) => a.q_index))].sort((x, y) => x - y).map((qi) => {
    const rows = pending.filter((a) => a.q_index === qi)
      .map((a) => ({ a, p: live.find((x) => x.player_id === a.player_id)! }))
      .sort((x, y) => (x.p.class_name ?? '').localeCompare(y.p.class_name ?? '', 'vi') || x.p.name.localeCompare(y.p.name, 'vi'));
    return { qi, q: quiz?.questions.find((x) => x.id === rows[0].a.question_id), rows };
  });
  const gradeAll = async (g: (typeof groups)[number], correct: boolean) => {
    if (!(await askConfirm(`Chấm ${correct ? 'ĐÚNG' : 'SAI'} cho cả ${g.rows.length} em còn chờ ở câu ${g.qi + 1}?`))) return;
    for (const r of g.rows) await onGrade(r.a.player_id, r.a.q_index, correct, correct ? g.q?.points ?? 10 : 0, 0);
  };
  return (
    <div className="card stack oral-card">
      <button type="button" className="oral-head" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <MessageSquareText size={22} color="var(--violet)" /> <b>Chấm trả lời miệng</b> <span className="badge amber">{pending.length} lượt chờ chấm</span>
        <span className="grow" /> <span className="small muted">{open ? 'Thu gọn' : 'Mở ra để chấm'}</span>
      </button>
      {open && groups.map((g) => (
        <div key={g.qi} className="stack" style={{ gap: 8, borderTop: '1px solid var(--border)', paddingTop: 10 }}>
          <div><b>Câu {g.qi + 1}.</b> {g.q ? htmlToText(g.q.stem.text) : ''}</div>
          {g.q?.explanation && <div className="small muted">Gợi ý đáp án: {g.q.explanation}</div>}
          <div className="row" style={{ gap: 6 }}>
            <button className="btn sm success" disabled={busy} onClick={() => gradeAll(g, true)}><Check size={16} /> Tất cả đúng ({g.rows.length})</button>
            <button className="btn sm ghost" disabled={busy} onClick={() => gradeAll(g, false)}><X size={16} /> Tất cả sai</button>
            <span className="small muted">hoặc chấm từng em bên dưới</span>
          </div>
          <div className="oral-grid">
            {g.rows.map(({ a, p }) => {
              const ans = a.answer as { text?: string; audio_url?: string } | null;
              const has = !!(ans?.text || ans?.audio_url);
              return (
              <div key={a.player_id} className={`oral-row${has ? ' has' : ''}`}>
                <Avatar value={p.avatar} size={32} />
                <span className="oral-name"><b>{p.name}</b>{p.class_name ? <small> · {p.class_name}</small> : null}</span>
                <button className="btn icon sm success" disabled={busy} aria-label={`Chấm đúng cho ${p.name}`} title="Đúng" onClick={() => onGrade(a.player_id, a.q_index, true, g.q?.points ?? 10, 0)}><Check size={18} /></button>
                <button className="btn icon sm danger" disabled={busy} aria-label={`Chấm sai cho ${p.name}`} title="Sai" onClick={() => onGrade(a.player_id, a.q_index, false, 0, 0)}><X size={18} /></button>
                {/* Em gõ chữ / ghi âm: thầy cô đọc, nghe ngay tại đây trước khi chấm */}
                {has && (
                  <div className="oral-said">
                    {ans?.audio_url && <audio src={ans.audio_url} controls preload="none" aria-label={`Bản ghi âm của ${p.name}`} />}
                    {ans?.text && <p>{ans.text}</p>}
                  </div>
                )}
              </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

function Completed({ s, quiz }: { s: Session; quiz: Quiz | null }) {
  const ranked = rankedPlayers(s);
  const [p1, p2, p3] = ranked;
  const stats = quiz ? questionStats(quiz, s) : [];
  const [top, setTop] = useState(s.settings.leaderboard_top ?? 0);
  const anti = !!s.settings.anti_cheat?.enabled;
  if (s.settings.mode === 'exam')
    return (
      <div className="stack" style={{ gap: 20 }}>
        <h1 className="center" style={{ margin: 0 }}>Đã thu bài kiểm tra</h1>
        <ExamScoreTable s={s} quiz={quiz} />
        <h2 style={{ margin: 0 }}>Báo cáo chi tiết</h2>
        <LiveReport s={s} quiz={quiz} />
        {anti && (
          <div className="stack">
            <h2 className="row" style={{ gap: 8, margin: 0 }}><ShieldAlert size={24} /> Nhật ký gian lận</h2>
            <CheatMonitor s={s} busy newSince={Date.now()} onUnlock={() => {}} onKick={() => {}} />
          </div>
        )}
      </div>
    );
  return (
    <div className="stack" style={{ gap: 20 }}>
      <h1 className="center" style={{ margin: 0 }}>Bục vinh danh</h1>
      <div className="podium" aria-label="Top 3">
        {[p2, p1, p3].map((p, k) => (
          <div key={k} className={`step ${['p2', 'p1', 'p3'][k]}`}>
            {p ? (
              <>
                <div className="av" style={{ display: "grid", placeItems: "center" }}><Avatar value={p.avatar} size={72} /></div>
                <div>{['🥈', '🥇', '🥉'][k]} {p.name}</div>
                <div>{totalOf(p).toLocaleString('vi-VN')}</div>
              </>
            ) : <div className="muted">—</div>}
          </div>
        ))}
      </div>
      <div className="row end">
        <button className="btn accent" disabled={!quiz} onClick={() => quiz && download(`bao-cao-${s.pin}.csv`, sessionCsv(quiz, s))}>
          <Download size={18} /> Xuất báo cáo Excel (CSV)
        </button>
      </div>
      <h2 style={{ margin: 0 }}>Báo cáo chi tiết</h2>
      <LiveReport s={s} quiz={quiz} />
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', alignItems: 'start' }}>
        <div className="card" style={{ color: 'var(--fg)' }}>
          <h3>Phân tích từng câu</h3>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Câu</th><th>Nội dung</th><th>Tỉ lệ đúng</th><th>TG TB</th></tr></thead>
              <tbody>
                {stats.map((x) => (
                  <tr key={x.question_id}>
                    <td>{x.index}</td>
                    <td style={{ maxWidth: 280 }}><small className="muted">{x.type}</small><br />{x.text.slice(0, 120)}</td>
                    <td style={{ minWidth: 110 }}>
                      <div className="progress"><i style={{ width: `${x.pct}%`, background: x.pct >= 70 ? 'var(--success)' : x.pct >= 40 ? 'var(--accent)' : 'var(--danger)' }} /></div>
                      <b>{x.pct}%</b> <small className="muted">({x.correct}/{x.answered})</small>
                    </td>
                    <td>{x.avg_time_s}s</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="help">Câu có tỉ lệ đúng dưới 40% (đỏ) nên được giảng lại.</p>
        </div>
        <div className="card" style={{ color: 'var(--fg)' }}>
          <div className="row between" style={{ marginBottom: 8 }}>
            <h3 style={{ margin: 0 }}>{top ? `Top ${top} bạn được tặng cúp` : 'Kết quả học sinh'}</h3>
            <div style={{ background: 'var(--muted)', borderRadius: 12 }}><TopFilter value={top} onChange={setTop} /></div>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>#</th><th>Học sinh</th><th>Đúng</th><th>Điểm</th>{anti && <th>Vi phạm</th>}</tr></thead>
              <tbody>
                {(top ? ranked.slice(0, top) : ranked).map((p, i) => (
                  <tr key={p.player_id}>
                    <td>{i + 1}</td><td><span className="row" style={{ gap: 6, flexWrap: "nowrap" }}><Avatar value={p.avatar} size={28} /> {p.name}{top > 0 && i < top && <Trophy size={16} color={i === 0 ? '#d97706' : i === 1 ? '#64748b' : i === 2 ? '#b45309' : 'var(--primary)'} aria-label="Được tặng cúp" />}</span></td><td>{p.correct}/{s.question_count}</td><td><b>{totalOf(p).toLocaleString('vi-VN')}</b></td>
                    {anti && <td>{p.violations ? <span className="badge red">{p.violations}</span> : <span className="badge green">0</span>}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
      {anti && (
        <div className="stack">
          <h2 className="row" style={{ gap: 8, margin: 0 }}><ShieldAlert size={24} /> Nhật ký gian lận</h2>
          <CheatMonitor s={s} busy newSince={Date.now()} onUnlock={() => {}} onKick={() => {}} />
        </div>
      )}
    </div>
  );
}

/** Bài kiểm tra: lớp được giao, đồng hồ thu bài, ai đã vào, ai đã nộp, ai chưa vào. */
function ExamPanel({ s, now, link, qr }: { s: Session; now: number; link: string; qr: string }) {
  const toast = useToast();
  const roster = s.exam?.roster ?? [];
  // Chép vào bộ nhớ tạm để dán vào Zalo, tin nhắn… gửi cho phụ huynh, học sinh
  const copy = (text: string, done: string) =>
    navigator.clipboard.writeText(text).then(() => toast(done, 'ok')).catch(() => { window.prompt('Bôi đen rồi nhấn Ctrl + C để sao chép:', text); });
  const host = link ? new URL(link).host : '';
  const message = [
    `Bài kiểm tra "${s.quiz_title}" – lớp ${s.exam?.class_name ?? ''} (${s.settings.exam_minutes ?? 45} phút).`,
    link ? `Vào link: ${link}` : '',
    `${link ? 'Hoặc mở' : 'Mở'} ${host ? host + '/join' : 'trang Quickplay'}, bấm "Làm bài kiểm tra" và nhập mã PIN: ${s.pin}`,
    'Sau đó nhập tên, lớp và mã số học sinh của em.',
  ].filter(Boolean).join('\n');
  const byCode = new Map(s.players.filter((p) => !p.kicked && p.student_code).map((p) => [p.student_code!, p]));
  const absent = roster.filter((r) => !byCode.has(r.code));
  const handed = [...byCode.values()].filter((p) => p.finished).length;
  const locked = [...byCode.values()].filter((p) => p.locked).length;
  const due = s.settings.deadline ? Date.parse(s.settings.deadline) : 0;
  const left = due ? Math.max(0, due - now) : 0;
  const sec = Math.ceil(left / 1000);
  const running = s.state === 'IN_PROGRESS' || s.state === 'PAUSED';
  // Hỏi lại phiên bản Apps Script ngay khi mở phòng kiểm tra: bản cũ thì học sinh chưa tự điền được tên theo mã, chưa chọn lại đáp án được
  const [server, setServer] = useState<UpdateStatus | null>(null);
  useEffect(() => {
    checkScriptVersion(true).then(setServer).catch(() => {});
  }, []);
  return (
    <div className="card stack" style={{ color: 'var(--fg)', marginBottom: 16 }} role="status">
      {server?.state === 'old' && s.state !== 'COMPLETED' && (
        <div className="alert warn">
          <div>
            <b>Apps Script của thầy cô đang chạy bản {server.server}, cần bản {SCRIPT_VERSION}.</b> Khi chưa cập nhật, học sinh gõ mã số chưa tự điền được họ tên, lớp
            (các em vẫn vào được bằng mã số) và chưa chọn lại được đáp án; hai lựa chọn "cách làm bài" và "xem lại bài" cũng chưa có tác dụng.{' '}
            <Link to="/teacher/settings#cap-nhat"><b>Xem 5 bước cập nhật</b></Link> (khoảng 3 phút, link và dữ liệu giữ nguyên; nên cập nhật trước khi mở phòng).
          </div>
        </div>
      )}
      <div className="row between">
        <b style={{ fontSize: '1.15rem' }}>Bài kiểm tra lớp {s.exam?.class_name} · {s.settings.exam_minutes ?? 45} phút</b>
        {running && due > 0 && (
          <span className={`badge ${left < 60000 ? 'red' : 'amber'}`} style={{ fontSize: '1.1rem' }}>
            Còn {Math.floor(sec / 60)}:{String(sec % 60).padStart(2, '0')} · thu bài lúc {new Date(due).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
          </span>
        )}
        {s.state === 'LOBBY_WAITING' && <span className="badge blue">Đồng hồ chạy khi thầy cô bấm Bắt đầu</span>}
        {s.state === 'COMPLETED' && <span className="badge">Đã thu bài</span>}
      </div>
      {s.papers && s.papers.length > 1 && (
        <div className="row" style={{ gap: 6 }} role="status" aria-label="Số học sinh mỗi đề">
          <span className="small" style={{ fontWeight: 700 }}>Đề thi (chia ngẫu nhiên, đều nhau):</span>
          {s.papers.map((p, k) => (
            <span key={p.code + k} className="paper-code sm" title={p.title}>
              {p.code} · {s.players.filter((x) => !x.kicked && x.paper === k).length} em
            </span>
          ))}
        </div>
      )}
      {!roster.length && <div className="row" style={{ gap: 8 }}>
        <span className="badge green">Đã vào {byCode.size}/{roster.length}</span>
        <span className="badge blue">Đã nộp bài {handed}</span>
        {locked > 0 && <span className="badge red">Bị khóa do vi phạm {locked}</span>}
        <span className={`badge ${absent.length ? 'amber' : ''}`}>Chưa vào {absent.length}</span>
      </div>}
      {s.state !== 'COMPLETED' && (
        <div className="exam-share">
          {qr && <img className="qr" src={qr} alt="Mã QR để vào bài kiểm tra" width={132} height={132} />}
          <div className="stack grow" style={{ gap: 8, minWidth: 0 }}>
            <b>Gửi cho học sinh, phụ huynh để vào bài kiểm tra</b>
            <div className="exam-share-row">
              <span className="lbl">Mã PIN</span>
              <b className="pin" aria-label={`Mã PIN ${s.pin.split('').join(' ')}`}>{s.pin.slice(0, 3)} {s.pin.slice(3)}</b>
              <button className="btn sm" onClick={() => copy(s.pin, 'Đã chép mã PIN.')}><Copy size={16} /> Chép mã PIN</button>
            </div>
            {link && (
              <div className="exam-share-row">
                <span className="lbl">Đường link</span>
                <a className="url" href={link} target="_blank" rel="noopener noreferrer">{link.replace(/^https?:\/\//, '')}</a>
                <button className="btn sm" onClick={() => copy(link, 'Đã chép đường link vào bài kiểm tra.')}><Copy size={16} /> Chép link</button>
              </div>
            )}
            <div className="row" style={{ gap: 8 }}>
              <button className="btn sm primary" onClick={() => copy(message, 'Đã chép lời nhắn. Dán vào Zalo hoặc tin nhắn để gửi.')}><Copy size={16} /> Chép lời nhắn gửi đi</button>
              {qr && <a className="btn sm" href={qr} download={`QR-bai-kiem-tra-${s.pin}.png`}><Download size={16} /> Tải ảnh mã QR</a>}
            </div>
            <small className="muted">Quét mã QR hoặc mở đường link là tới thẳng trang nhập tên, lớp và mã số học sinh. Mã số học sinh thầy cô phát riêng cho từng em.</small>
          </div>
        </div>
      )}
      {roster.length > 0 && <ClassStatus s={s} roster={roster} byCode={byCode} copy={copy} />}
    </div>
  );
}

type RosterStatus = 'absent' | 'doing' | 'locked' | 'done' | 'collected';
const ROSTER_LABEL: Record<RosterStatus, string> = { absent: 'Chưa vào', doing: 'Đang làm', locked: 'Bị khóa', done: 'Đã nộp', collected: 'Hết giờ, đã thu' };

/** Tình trạng cả lớp: mỗi em một ô theo thứ tự danh sách lớp, tô màu theo trạng thái, lọc nhanh, chép tên em chưa vào. */
function ClassStatus({ s, roster, byCode, copy }: {
  s: Session;
  roster: { name: string; code: string }[];
  byCode: Map<string, Session['players'][number]>;
  copy: (text: string, done: string) => void;
}) {
  const [filter, setFilter] = useState<RosterStatus | 'all'>('all');
  const [open, setOpen] = useState(true);
  const rows = roster.map((r, i) => {
    const p = byCode.get(r.code);
    const st: RosterStatus = !p ? 'absent' : p.finished ? 'done' : p.locked ? 'locked' : 'doing';
    // sau khi thu bài, em đã vào mà chưa bấm nộp: bài đã được thu (giống cột Trạng thái của bảng điểm)
    return { ...r, no: i + 1, p, st: s.state === 'COMPLETED' && (st === 'doing' || st === 'locked') ? ('collected' as const) : st };
  });
  const count = (k: RosterStatus) => rows.filter((r) => r.st === k).length;
  const shown = filter === 'all' ? rows : rows.filter((r) => r.st === filter);
  const absent = rows.filter((r) => r.st === 'absent');
  const keys: RosterStatus[] = ['absent', 'doing', 'locked', 'done', 'collected'];
  return (
    <section className="cls-status" aria-label="Tình trạng cả lớp">
      <div className="row between" style={{ gap: 8 }}>
        <button type="button" className="cls-head" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
          <Users size={18} /> Tình trạng cả lớp <span className="muted">· {roster.length} em</span>
          <span className="small muted">{open ? 'Thu gọn' : 'Mở ra'}</span>
        </button>
        {absent.length > 0 && s.state !== 'COMPLETED' && (
          <button className="btn sm" onClick={() => copy(absent.map((r) => `${r.no}. ${r.name} (${r.code})`).join('\n'), `Đã chép tên ${absent.length} em chưa vào.`)}>
            <Copy size={16} /> Chép tên em chưa vào
          </button>
        )}
      </div>
      {open && (
        <>
          <div className="cls-filter" role="radiogroup" aria-label="Lọc theo tình trạng">
            <button type="button" role="radio" aria-checked={filter === 'all'} className={filter === 'all' ? 'on' : ''} onClick={() => setFilter('all')}>Tất cả <b>{rows.length}</b></button>
            {keys.map((k) => (count(k) > 0 || k === 'absent' || k === 'done' || (k === 'doing' && s.state !== 'COMPLETED')) && (
              <button key={k} type="button" role="radio" aria-checked={filter === k} className={`${k} ${filter === k ? 'on' : ''}`} onClick={() => setFilter(k)}>
                <i aria-hidden /> {ROSTER_LABEL[k]} <b>{count(k)}</b>
              </button>
            ))}
          </div>
          <div className="cls-bar" role="img" aria-label={keys.map((k) => `${ROSTER_LABEL[k]} ${count(k)} em`).join(', ')}>
            {keys.map((k) => count(k) > 0 && <i key={k} className={k} style={{ flexGrow: count(k) }} />)}
          </div>
          {shown.length ? (
            <ol className="cls-grid">
              {shown.map((r) => (
                <li key={r.code} className={`cls-item ${r.st}`}>
                  <span className="no">{r.no}</span>
                  <span className="nm">
                    <b>{r.name}</b>
                    <small><span className="st">{ROSTER_LABEL[r.st]}</span>{r.st === 'doing' && r.p ? ` ${r.p.answered}/${s.question_count} câu` : ''} · {r.code}{r.p && s.papers && r.p.paper !== undefined ? ` · đề ${s.papers[r.p.paper]?.code}` : ''}</small>
                  </span>
                </li>
              ))}
            </ol>
          ) : <p className="muted small" style={{ margin: 0 }}>Không có em nào ở mục này.</p>}
        </>
      )}
    </section>
  );
}
