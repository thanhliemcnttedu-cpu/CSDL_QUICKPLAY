// Màn THEO DÕI lớp (chỉ xem): mở trên một máy khác (máy chiếu, ti vi lớp học), gõ mã PIN của phòng, không cần đăng nhập.
// Chỉ dùng dữ liệu công khai của phòng (lệnh thăm dò mà máy học sinh vẫn gọi): ai đã vào, làm tới đâu, điểm, xếp hạng.
// Không có lệnh nào làm thay đổi phòng (bắt đầu, tạm dừng, mời ra, chấm điểm…): những việc đó chỉ làm được ở máy giáo viên đang tổ chức.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Download, Eye, Maximize, Users, CheckCircle2, PencilLine, WifiOff } from 'lucide-react';
import type { PollResult } from '../lib/types';
import { api } from '../lib/api';
import { forgetPin, lookupPin } from '../lib/account';
import { startPolling } from '../lib/pollTimer';
import { download, totalOf } from '../lib/report';
import { Avatar } from '../components/Avatar';
import { AppFooter } from '../components/AppFooter';
import { Wordmark } from '../components/Logo';
import '../watch.css';

const MODE_LABEL: Record<string, string> = { classic_live: 'Trực tiếp tự do', instructor_paced: 'Giáo viên điều khiển', homework: 'Bài tập về nhà', exam: 'Bài kiểm tra', paper: 'Thẻ trả lời giấy' };
const STATE_LABEL: Record<string, [string, string]> = { LOBBY_WAITING: ['Đang chờ bắt đầu', 'amber'], IN_PROGRESS: ['Đang làm bài', 'green'], PAUSED: ['Đang tạm dừng', 'amber'], COMPLETED: ['Đã kết thúc', 'blue'] };
const num = (v: number) => v.toLocaleString('vi-VN');

/** Bảng đang xem dạng CSV (mở được bằng Excel). */
export function watchCsv(rows: PollResult['players'], total: number): string {
  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const head = ['Hạng', 'Tên học sinh', 'Lớp', 'Số câu đã làm', 'Tổng số câu', 'Số câu đúng', 'Điểm', 'Điểm thưởng', 'Tổng', 'Trạng thái'];
  const body = rows.map((p, i) => [i + 1, p.name, p.class_name ?? '', p.answered, total || '', p.correct, p.score, p.coins ?? 0, totalOf(p), p.finished ? 'Đã xong' : 'Đang làm']);
  return '﻿' + [head, ...body].map((r) => r.map(esc).join(',')).join('\r\n');
}

export default function Watch() {
  const [params, setParams] = useSearchParams();
  const pin = /^\d{6}$/.test(params.get('pin') ?? '') ? params.get('pin')! : '';
  const s = params.get('s');
  const [typed, setTyped] = useState(params.get('pin') ?? '');
  const [poll, setPoll] = useState<PollResult | null>(null);
  const [err, setErr] = useState('');
  const [offline, setOffline] = useState(false);
  const [resolving, setResolving] = useState(false);
  const state = useRef('');

  // Chỉ có mã PIN: hỏi sổ mã PIN xem phòng nằm ở máy chủ của thầy cô nào (như học sinh nhập mã ở trang chủ)
  useEffect(() => {
    if (!pin || s) return;
    let live = true;
    setResolving(true);
    lookupPin(pin).then((refs) => {
      if (!live) return;
      if (refs.length) setParams((old) => { const n = new URLSearchParams(old); n.set('s', refs[0]); return n; }, { replace: true });
    }).finally(() => live && setResolving(false));
    return () => { live = false; };
  }, [pin, s]); // eslint-disable-line react-hooks/exhaustive-deps

  const refresh = useCallback(async () => {
    try {
      const p = await api.poll(pin);
      state.current = p.state;
      setPoll(p);
      setErr('');
      setOffline(false);
      return true;
    } catch (e) {
      // lỗi tạm thời (mất mạng, máy chủ bận): giữ nguyên bảng đang xem, chỉ báo đang mất kết nối
      if ((e as { retryable?: boolean }).retryable) setOffline(true);
      else {
        forgetPin(pin); // mã không còn dẫn tới phòng: lần nhập sau tra lại từ đầu
        setErr((e as Error).message);
      }
      return false;
    }
  }, [pin]);
  useEffect(() => {
    setPoll(null);
    setErr('');
    if (!pin || resolving) return;
    // Đang diễn ra: 4 giây một lần; phòng chờ: 3 giây; đã kết thúc: 20 giây (chỉ để giữ trang còn sống)
    return startPolling(refresh, () => (state.current === 'COMPLETED' ? 20000 : state.current === 'LOBBY_WAITING' ? 3000 : 4000));
  }, [pin, s, resolving, refresh]);

  const rows = useMemo(() => (poll ? [...poll.players].sort((a, b) => totalOf(b) - totalOf(a) || b.correct - a.correct || a.name.localeCompare(b.name, 'vi')) : []), [poll]);
  const total = poll?.question_count ?? 0;
  const done = rows.filter((p) => p.finished).length;
  const lobby = poll?.state === 'LOBBY_WAITING';

  if (!pin) {
    return (
      <div className="play-bg">
        <div className="page stack center" style={{ maxWidth: 460, margin: '0 auto', alignItems: 'stretch' }}>
          <Link to="/" className="btn ghost sm" style={{ alignSelf: 'flex-start' }}><ArrowLeft size={16} /> Trang chủ</Link>
          <h1 style={{ margin: 0, textAlign: 'center' }}><Eye size={30} style={{ verticalAlign: '-5px' }} /> Theo dõi lớp</h1>
          <form className="card stack" onSubmit={(e) => { e.preventDefault(); if (/^\d{6}$/.test(typed)) setParams({ pin: typed }); else setErr('Mã PIN gồm đúng 6 chữ số.'); }}>
            <label className="field">
              <span>Mã PIN của phòng đang tổ chức</span>
              <input className="input" inputMode="numeric" maxLength={6} placeholder="000000" value={typed} autoFocus aria-label="Mã PIN của phòng"
                onChange={(e) => { setErr(''); setTyped(e.target.value.replace(/\D/g, '').slice(0, 6)); }} style={{ fontSize: '1.6rem', textAlign: 'center', letterSpacing: '0.2em', fontWeight: 800 }} />
            </label>
            {err && <div className="alert error" role="alert">{err}</div>}
            <button className="btn primary lg"><Eye size={20} /> Xem lớp</button>
            <p className="muted small" style={{ margin: 0 }}>
              Dành cho thầy cô mở trên máy chiếu hoặc một máy khác trong lớp. Màn này chỉ xem: không bắt đầu, tạm dừng, mời học sinh ra hay sửa điểm được.
            </p>
          </form>
        </div>
        <AppFooter compact />
      </div>
    );
  }

  const [stLabel, stTone] = STATE_LABEL[poll?.state ?? ''] ?? ['', 'blue'];
  return (
    <div className="play-bg">
      <div className="watch">
        <header className="watch-top">
          <Link to="/" aria-label="Quickplay – Trang chủ" className="watch-logo"><Wordmark /></Link>
          <span className="watch-title">
            <b>{poll?.quiz_title || 'Theo dõi lớp'}</b>
            {poll && <span className="badge blue">{MODE_LABEL[poll.mode] ?? poll.mode}</span>}
            {stLabel && <span className={`badge ${stTone}`}>{stLabel}</span>}
          </span>
          <span className="badge watch-ro" title="Màn này không điều khiển được phòng"><Eye size={16} /> Chỉ xem</span>
          <span className="watch-pin" aria-label={`Mã PIN ${pin.split('').join(' ')}`}>{pin.slice(0, 3)} {pin.slice(3)}</span>
          <button className="btn icon ghost" onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())} aria-label="Phóng to toàn màn hình" title="Toàn màn hình"><Maximize size={20} /></button>
          <button className="btn sm" disabled={!rows.length} onClick={() => download(`quickplay-theo-doi-${pin}.csv`, watchCsv(rows, total))}><Download size={18} /> Tải bảng (Excel)</button>
          <button className="btn sm ghost" onClick={() => { setTyped(''); setParams({}); }}>Đổi mã</button>
        </header>

        {offline && poll && <div className="alert warn" role="status"><WifiOff size={18} /> Mất kết nối tạm thời, bảng sẽ tự cập nhật lại khi có mạng.</div>}
        {err && <div className="alert error" role="alert">{/Không tìm thấy phòng/.test(err) ? `Không tìm thấy phòng có mã ${pin}. Thầy cô kiểm tra lại mã PIN trên máy đang tổ chức, hoặc mở bằng link theo dõi chép từ máy đó.` : err}</div>}
        {!poll && !err && <p className="muted" style={{ textAlign: 'center' }} role="status">Đang kết nối tới phòng {pin}…</p>}

        {poll && (
          <>
            <div className="watch-nums">
              <div><Users size={26} /><b>{rows.length}</b><span>học sinh trong phòng</span></div>
              <div className="doing"><PencilLine size={26} /><b>{lobby ? 0 : rows.length - done}</b><span>đang làm bài</span></div>
              <div className="done"><CheckCircle2 size={26} /><b>{done}</b><span>đã làm xong</span></div>
            </div>

            {poll.mode === 'exam' ? (
              <div className="alert" role="status">Phòng này là bài kiểm tra. Điểm của từng em chỉ xem được trên máy thầy cô đang tổ chức, không xem được bằng mã PIN.</div>
            ) : !rows.length ? (
              <p className="muted" style={{ textAlign: 'center', fontSize: '1.2rem' }}>Chưa có học sinh nào vào phòng. Các em vào bằng mã <b>{pin}</b>.</p>
            ) : lobby ? (
              <div className="watch-lobby" aria-live="polite">
                {rows.map((p) => <span key={p.player_id} className="player-chip watch-chip"><span className="av"><Avatar value={p.avatar} size={34} /></span>{p.name}{p.class_name && <small className="muted"> · {p.class_name}</small>}</span>)}
              </div>
            ) : (
              <div className="card watch-card">
                <div className="table-wrap">
                  <table className="table watch-table">
                    <thead><tr><th>Hạng</th><th>Học sinh</th><th>Lớp</th><th>Tiến độ</th><th>Đúng</th><th>Điểm</th><th>Thưởng</th><th>Tổng</th></tr></thead>
                    <tbody>
                      {rows.map((p, i) => (
                        <tr key={p.player_id} className={i < 3 ? `top top-${i + 1}` : ''}>
                          <td className="rk">{i + 1}</td>
                          <td><span className="row" style={{ gap: 8, flexWrap: 'nowrap' }}><Avatar value={p.avatar} size={36} /> <b>{p.name}</b>{p.finished && <span className="badge green">Xong</span>}</span></td>
                          <td>{p.class_name || '—'}</td>
                          <td style={{ minWidth: 140 }}>
                            {total > 0 && <div className="progress"><i style={{ width: `${Math.min(100, (p.answered / total) * 100)}%` }} /></div>}
                            <small className="muted">{p.answered}{total > 0 ? `/${total}` : ''} câu</small>
                          </td>
                          <td>{p.correct}</td>
                          <td>{num(p.score)}</td>
                          <td>{p.coins ? <span className="badge amber">+{num(p.coins)}</span> : '—'}</td>
                          <td className="sum">{num(totalOf(p))}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}
      </div>
      <AppFooter compact />
    </div>
  );
}
