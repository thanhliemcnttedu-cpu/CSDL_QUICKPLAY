import { afterEach, describe, expect, it, vi } from 'vitest';
import { hedgedPost } from './hedge';

/** fetch giả: mỗi lượt gọi lấy một kịch bản: 'hang' (im lặng tới khi bị hủy), 'fail' (lỗi mạng), hoặc chuỗi trả lời. */
function fakeFetch(plan: string[]) {
  let n = 0;
  const f = vi.fn((_u: string, init: RequestInit) => {
    const step = plan[n++] ?? 'hang';
    return new Promise<Response>((resolve, reject) => {
      init.signal?.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })));
      if (step === 'fail') reject(new TypeError('network'));
      else if (step !== 'hang') resolve({ text: async () => step } as Response);
    });
  });
  vi.stubGlobal('fetch', f);
  return f;
}

describe('hedgedPost: gửi dự phòng khi Google im lặng', () => {
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it('trả lời nhanh thì chỉ gửi một yêu cầu', async () => {
    const f = fakeFetch(['ok']);
    expect(await hedgedPost('u', '{}', 20000, 5000)).toBe('ok');
    expect(f).toHaveBeenCalledTimes(1);
  });

  it('yêu cầu đầu treo: sau hedgeMs gửi yêu cầu thứ hai và lấy kết quả của nó', async () => {
    vi.useFakeTimers();
    const f = fakeFetch(['hang', 'ok2']);
    const p = hedgedPost('u', '{}', 20000, 5000);
    await vi.advanceTimersByTimeAsync(4999);
    expect(f).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(2);
    expect(await p).toBe('ok2');
    expect(f).toHaveBeenCalledTimes(2);
  });

  it('không có hedgeMs (lệnh ghi) thì không bao giờ gửi lặp', async () => {
    vi.useFakeTimers();
    const f = fakeFetch(['hang']);
    const p = hedgedPost('u', '{}', 20000).catch((e) => e.name);
    await vi.advanceTimersByTimeAsync(20001);
    expect(await p).toBe('AbortError');
    expect(f).toHaveBeenCalledTimes(1);
  });

  it('mọi yêu cầu đều treo: báo hết giờ, không gửi quá 5 yêu cầu', async () => {
    vi.useFakeTimers();
    const f = fakeFetch([]);
    const p = hedgedPost('u', '{}', 50000, 5000).catch((e) => e.name);
    await vi.advanceTimersByTimeAsync(60000);
    expect(await p).toBe('AbortError');
    expect(f).toHaveBeenCalledTimes(5);
  });

  it('mất mạng: thử lại ngay tối đa 5 lần rồi báo lỗi mạng', async () => {
    const f = fakeFetch(['fail', 'fail', 'fail', 'fail', 'fail']);
    await expect(hedgedPost('u', '{}', 20000, 5000)).rejects.toBeInstanceOf(TypeError);
    expect(f).toHaveBeenCalledTimes(5);
  });

  it('có cổng (lệnh vào phòng): cổng false thì không gửi lặp, cổng true thì gửi lặp', async () => {
    vi.useFakeTimers();
    const f1 = fakeFetch(['hang', 'ok2']);
    const p1 = hedgedPost('u', '{}', 20000, 5000, Promise.resolve(false)).catch((e) => e.name);
    await vi.advanceTimersByTimeAsync(20001);
    expect(await p1).toBe('AbortError');
    expect(f1).toHaveBeenCalledTimes(1);
    const f2 = fakeFetch(['hang', 'ok2']);
    const p2 = hedgedPost('u', '{}', 20000, 5000, Promise.resolve(true));
    await vi.advanceTimersByTimeAsync(5001);
    expect(await p2).toBe('ok2');
    expect(f2).toHaveBeenCalledTimes(2);
  });
});
