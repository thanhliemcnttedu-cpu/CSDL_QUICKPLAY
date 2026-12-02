import { afterEach, describe, expect, it, vi } from 'vitest';
import { pingScript } from './installer';

const URL = 'https://script.google.com/macros/s/AKfycb_test/exec';
// Máy chủ không bao giờ trả lời: chỉ kết thúc khi bị hủy (như trình duyệt làm với AbortController)
const hang = (_u: unknown, init?: RequestInit) => new Promise<Response>((_res, rej) => {
  init?.signal?.addEventListener('abort', () => rej(Object.assign(new Error('aborted'), { name: 'AbortError' })));
});
const reply = (body: unknown) => Promise.resolve(new Response(JSON.stringify(body)));

describe('pingScript: không để màn kiểm tra liên kết quay mãi', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('máy chủ im lặng: thử lại một lần rồi báo lỗi rõ ràng', async () => {
    const f = vi.fn(hang);
    vi.stubGlobal('fetch', f);
    await expect(pingScript(URL, 20)).rejects.toThrow(/không trả lời/);
    expect(f).toHaveBeenCalledTimes(2);
  });

  it('lần đầu im lặng, lần thử lại trả lời: vẫn thành công', async () => {
    const f = vi.fn().mockImplementationOnce(hang).mockImplementationOnce(() => reply({ ok: true, data: { name: 'Quickplay', version: '1.6.7' } }));
    vi.stubGlobal('fetch', f);
    await expect(pingScript(URL, 20)).resolves.toMatchObject({ version: '1.6.7' });
  });

  it('mất mạng: báo ngay, không thử lại', async () => {
    const f = vi.fn(() => Promise.reject(new TypeError('Failed to fetch')));
    vi.stubGlobal('fetch', f);
    await expect(pingScript(URL, 20)).rejects.toThrow(/Không mở được link/);
    expect(f).toHaveBeenCalledTimes(1);
  });
});
