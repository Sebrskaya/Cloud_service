import { useEffect, useRef, useState } from 'react';
import { Download, File, ImageOff, LoaderCircle, Maximize2, Trash2 } from 'lucide-react';
import { displayName, errorMessage, getFile } from '../api/media';

export default function MediaCard({ bucket, objectKey, onView, onDownload, onDelete, busy }: {
  bucket: string; objectKey: string; onView: (url: string, key: string) => void; onDownload: () => void; onDelete: () => void; busy: boolean;
}) {
  const ref = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState(false);
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const imageCandidate = /\.(jpe?g|png|gif|webp|avif|bmp|svg|ico)$/i.test(objectKey);
  useEffect(() => {
    const observer = new IntersectionObserver(entries => { if (entries.some(entry => entry.isIntersecting)) { setVisible(true); observer.disconnect(); } }, { rootMargin: '200px' });
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!visible || !imageCandidate) return;
    const controller = new AbortController();
    let localUrl = '';
    setLoaded(false); setError(''); setUrl('');
    getFile(bucket, objectKey, controller.signal).then(blob => {
      if (controller.signal.aborted) return;
      if (!blob.type.startsWith('image/')) { setLoaded(true); return; }
      localUrl = URL.createObjectURL(blob); setUrl(localUrl); setLoaded(true);
    }).catch(error => { if (!controller.signal.aborted) { setError(errorMessage(error)); setLoaded(true); } });
    return () => { controller.abort(); if (localUrl) URL.revokeObjectURL(localUrl); };
  }, [bucket, objectKey, visible, imageCandidate, attempt]);
  return <article className="media-card" ref={ref}>
    <button className="thumbnail" disabled={!url || !!error} onClick={() => onView(url, objectKey)} aria-label={'Открыть ' + displayName(objectKey)}>
      {url && !error ? <><img src={url} alt={displayName(objectKey)} onError={() => setError('Формат изображения не поддерживается браузером или файл повреждён.')} /><span className="expand"><Maximize2 size={20}/></span></>
        : error ? <ImageOff size={36}/> : imageCandidate && !loaded ? <LoaderCircle className="spin" size={28}/> : <File size={42}/>}
    </button>
    <div className="card-details"><h3 title={objectKey}>{displayName(objectKey)}</h3><span className="file-kind">{imageCandidate ? 'Изображение' : 'Файл'}</span>
      {error && <div className="card-error"><span>{error}</span><button className="text-button" onClick={() => setAttempt(n => n + 1)}>Повторить</button></div>}
      <div className="card-actions"><button onClick={onDownload} disabled={busy}><Download size={16}/> Скачать</button><button className="icon-button danger-text" onClick={onDelete} disabled={busy} aria-label={'Удалить ' + displayName(objectKey)}><Trash2 size={16}/></button></div>
    </div>
  </article>;
}

