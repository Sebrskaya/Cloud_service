import type { UploadResult } from '../types';

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
export const bucketPath = (bucket: string) => '/api/buckets/' + encodeURIComponent(bucket);
export const objectPath = (bucket: string, key: string) => bucketPath(bucket) + '/objects/' + encodeURIComponent(key);

async function request(path: string, init: RequestInit = {}): Promise<Response> {
  const timeout = AbortSignal.timeout(60000);
  const signal = init.signal ? AbortSignal.any([init.signal, timeout]) : timeout;
  let response: Response;
  try { response = await fetch(path, { ...init, signal }); }//центральная точка обращения к api
  catch (error) {
    if (init.signal?.aborted) throw error;
    throw new ApiError(0, timeout.aborted
      ? 'Сервер не ответил за 60 секунд. Проверьте Spring Boot и соединение с VK Cloud. Обновите список перед повтором операции.'
      : 'Не удалось связаться с сервером. Проверьте запуск Spring Boot на localhost:8080.');
  }
  if (!response.ok) {
    const messages: Record<number, string> = {
      400: 'Сервер отклонил запрос. Проверьте имя бакета или выбранный файл.',
      404: 'Бакет или файл не найден. Обновите список.',
      409: 'Операция конфликтует с состоянием хранилища. Имя может быть занято, а бакет — не пуст.',
      413: 'Файл превышает лимит запроса 10 МБ. Выберите файл меньшего размера.',
      500: 'Ошибка сервера или VK Cloud. Проверьте соединение и журнал Spring Boot.',
      502: 'Spring Boot недоступен или не ответил. Проверьте сервер на localhost:8080.',
      503: 'Сервис временно недоступен. Попробуйте позже.',
      504: 'Сервер не успел ответить. Обновите список перед повтором операции.',
    };
    throw new ApiError(response.status, messages[response.status] ?? 'Неожиданный ответ сервера (HTTP ' + response.status + ').');
  }
  return response;
}
async function json(response: Response): Promise<unknown> {
  try { return await response.json(); }
  catch { throw new Error('Сервер вернул некорректный JSON. Проверьте адрес API.'); }
}
export interface VisionLabel {
  rus: string;
  prob: number;
  coord: [number, number, number, number];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isVisionLabel(value: unknown): value is VisionLabel {
  if (!isRecord(value) || typeof value.rus !== 'string' || !value.rus.trim()) return false;
  if (typeof value.prob !== 'number' || !Number.isFinite(value.prob) || value.prob < 0 || value.prob > 1) return false;
  const c = value.coord;
  return Array.isArray(c) && c.length === 4 && c.every(Number.isFinite) && c[2] > c[0] && c[3] > c[1];
}

export async function recognizeObjects(bucket: string, key: string, signal: AbortSignal): Promise<VisionLabel[]> {
  // Отправляем POST в Spring Boot с полным ключом фотографии.
  const path = '/api/vision/' + encodeURIComponent(bucket) + '/' + encodeURIComponent(key) + '/recognize';
  const response = await request(path, { method: 'POST', signal });
  // Даже при HTTP 200 Vision может вернуть ошибку обработки изображения.
  const data = await json(response);
  const body = isRecord(data) && isRecord(data.body) ? data.body : undefined;
  const result = Array.isArray(body?.multiobject_labels) ? body.multiobject_labels[0] : undefined;
  if (!isRecord(result) || (result.status !== undefined && result.status !== 0)) {
    throw new Error('Vision не вернул результат для этой фотографии. Попробуйте ещё раз.');
  }
  // Извлекаем объекты из labels первого изображения; пустой список допустим.
  const labels = result.labels;
  if (!Array.isArray(labels) || !labels.every(isVisionLabel)) {
    throw new Error('Vision вернул некорректные данные об объектах.');
  }
  return labels;
}
async function list(path: string, signal?: AbortSignal): Promise<string[]> {
  const value = await json(await request(path, { signal }));
  if (!Array.isArray(value) || !value.every(item => typeof item === 'string')) throw new Error('Сервер вернул неожиданный формат списка.');
  return value;
}
//получаем бакеты
export const listBuckets = (signal?: AbortSignal) => list('/api/buckets', signal);
//список объектов в бакете
export const listObjects = (bucket: string, signal?: AbortSignal) => list(bucketPath(bucket) + '/objects', signal);
//создаём бакеты
export async function createBucket(name: string) {
  await request('/api/buckets', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }) });
}
//удаляем бакеты
export async function deleteBucket(bucket: string) { await request(bucketPath(bucket), { method: 'DELETE' }); }
//удаляем объект бакета
export async function deleteObject(bucket: string, key: string) { await request(objectPath(bucket, key), { method: 'DELETE' }); }
//загружаем объект в указанный бакет
export async function uploadFile(bucket: string, file: File): Promise<UploadResult> {
  const data = new FormData(); data.append('file', file);
  const value = await json(await request(bucketPath(bucket) + '/objects', { method: 'POST', body: data }));
  if (!value || typeof value !== 'object' || !('bucket' in value) || !('key' in value) || typeof value.bucket !== 'string' || typeof value.key !== 'string') throw new Error('Неожиданный ответ загрузки. Обновите галерею: файл мог сохраниться.');
  return value as UploadResult;
}
//получаем файл из бакета
export async function getFile(bucket: string, key: string, signal?: AbortSignal) {
  return (await request(objectPath(bucket, key), { signal })).blob();
}
export const displayName = (key: string) => key.replace(/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}-/i, '');
export function fileProblem(file: Pick<File, 'size'>): string | undefined {
  if (!file.size) return 'Пустые файлы не поддерживаются.';
  if (file.size > 10 * 1024 * 1024) return 'Размер файла больше 10 МБ.';
}
export function bucketProblem(name: string): string | undefined {
  if (!/^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/.test(name) || name.includes('..') || name.includes('.-') || name.includes('-.') || /^(\d{1,3}\.){3}\d{1,3}$/.test(name))
    return 'Используйте 3–63 символа: строчные латинские буквы, цифры, точки и дефисы. Начало и конец — буква или цифра; имя не должно быть IP-адресом.';
}
//скачать файл
export async function downloadFile(bucket: string, key: string) {
  const blob = await getFile(bucket, key);
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url; anchor.download = displayName(key); document.body.append(anchor);
  anchor.click(); anchor.remove();
  // Give the browser time to consume the URL before releasing it.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export const errorMessage = (error: unknown) => error instanceof Error ? error.message : 'Неизвестная ошибка. Попробуйте ещё раз.';

