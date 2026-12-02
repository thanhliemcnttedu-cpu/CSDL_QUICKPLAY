// Gửi lệnh tới Apps Script có dự phòng: chặng Google trả kết quả về trình duyệt thỉnh thoảng treo, gửi yêu cầu mới thì được ngay.
const HEDGE_MAX = 5;

/**
 * Gửi một lệnh, tự gửi thêm yêu cầu song song khi yêu cầu trước im lặng quá hedgeMs. Hết timeoutMs thì ném AbortError.
 * gate: chỉ gửi thêm khi lời hứa này trả về true (ví dụ: máy chủ đã đủ mới để chống trùng lệnh này).
 */
export async function hedgedPost(url: string, body: string, timeoutMs: number, hedgeMs = 0, gate?: Promise<boolean>): Promise<string> {
  const ctls: AbortController[] = [];
  const timers: ReturnType<typeof setTimeout>[] = [];
  const abortAll = () => ctls.forEach((c) => c.abort());
  try {
    return await new Promise<string>((resolve, reject) => {
      let live = 0;
      let settled = false;
      const more = () => { if (gate) void gate.then((ok) => { if (ok) launch(); }, () => {}); else launch(); };
      const launch = () => {
        if (settled || ctls.length >= HEDGE_MAX) return;
        const ctl = new AbortController();
        ctls.push(ctl);
        live++;
        fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body, redirect: 'follow', signal: ctl.signal })
          .then((res) => res.text())
          .then((t) => { settled = true; resolve(t); })
          .catch((e) => { if (--live > 0 || settled) return; if (ctls.length >= HEDGE_MAX || !hedgeMs || gate) reject(e); else launch(); });
        if (hedgeMs && ctls.length < HEDGE_MAX) timers.push(setTimeout(more, hedgeMs));
      };
      timers.push(setTimeout(() => { settled = true; reject(Object.assign(new Error('timeout'), { name: 'AbortError' })); }, timeoutMs));
      launch();
    });
  } finally {
    timers.forEach(clearTimeout);
    abortAll();
  }
}
