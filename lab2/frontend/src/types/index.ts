export type UploadResult = { bucket: string; key: string };
export type Notice = { id: number; text: string; kind: 'success' | 'error' };
export type UploadItem = { name: string; status: 'waiting' | 'uploading' | 'done' | 'error'; error?: string };

