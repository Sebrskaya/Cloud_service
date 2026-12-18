import { afterEach, describe, expect, it, vi } from 'vitest';
import * as api from './media';

afterEach(() => vi.unstubAllGlobals());
describe('REST API contract', () => {
  it('encodes each dynamic path segment', () => {
    expect(api.objectPath('a b', 'x/фото?#.jpg')).toBe('/api/buckets/a%20b/objects/x%2F%D1%84%D0%BE%D1%82%D0%BE%3F%23.jpg');
  });
  it('accepts empty creation and deletion responses', async () => {
    const fetch = vi.fn().mockResolvedValueOnce(new Response(null, { status: 201 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetch);
    await api.createBucket('photos');
    await api.deleteBucket('photos');
    await api.deleteObject('photos', 'file.jpg');
    expect(fetch.mock.calls[0][1].body).toBe('{"name":"photos"}');
    expect(fetch.mock.calls[1][1].method).toBe('DELETE');
  });
  it('uploads multipart file without overriding its boundary header', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response('{"bucket":"photos","key":"uuid-file.png"}', { status: 201 }));
    vi.stubGlobal('fetch', fetch);
    const file = new File(['image'], 'file.png', { type: 'image/png' });
    await api.uploadFile('photos', file);
    const options = fetch.mock.calls[0][1];
    expect(options.body.get('file').name).toBe('file.png');
    expect(options.headers).toBeUndefined();
  });
  it('rejects unexpected list data and invalid JSON', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(new Response('{}')).mockResolvedValueOnce(new Response('<html/>')));
    await expect(api.listBuckets()).rejects.toThrow('формат списка');
    await expect(api.listBuckets()).rejects.toThrow('некорректный JSON');
  });
  it('explains unavailable backend and oversized requests', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValueOnce(new TypeError('fetch failed')).mockResolvedValueOnce(new Response(null, { status: 413 })));
    await expect(api.listBuckets()).rejects.toThrow('localhost:8080');
    await expect(api.listBuckets()).rejects.toThrow('10 МБ');
  });
  it('retrieves binary files', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('bytes', { headers: { 'Content-Type': 'image/png' } })));
    const blob = await api.getFile('photos', 'file.png');
    expect(blob.type).toBe('image/png');
    expect(await blob.text()).toBe('bytes');
  });
  it('validates files and names without changing stored keys', () => {
    expect(api.fileProblem({ size: 0 })).toBeTruthy();
    expect(api.fileProblem({ size: 10 * 1024 * 1024 + 1 })).toBeTruthy();
    expect(api.fileProblem({ size: 1024 })).toBeUndefined();
    expect(api.bucketProblem('my-photos.2026')).toBeUndefined();
    for (const name of ['UPPERCASE', 'ab', '127.0.0.1', 'a..b', 'a.-b', '-test']) expect(api.bucketProblem(name)).toBeTruthy();
    expect(api.displayName('9008f042-a15a-47d2-ac02-75c263866793-photo.jpg')).toBe('photo.jpg');
  });
});
