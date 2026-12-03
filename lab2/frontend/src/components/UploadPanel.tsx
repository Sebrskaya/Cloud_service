import { useRef, useState, type DragEvent } from 'react';
import { UploadCloud, CheckCircle2, CircleAlert, LoaderCircle } from 'lucide-react';
import type { UploadItem } from '../types';
export default function UploadPanel({ onFiles, busy, items }: { onFiles: (files: File[]) => void; busy: boolean; items: UploadItem[] }) {
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  function drop(event: DragEvent) { event.preventDefault(); setDragging(false); if (!busy) onFiles(Array.from(event.dataTransfer.files)); }
  return <section aria-label="Загрузка файлов">
    <div className={'drop-zone ' + (dragging ? 'dragging' : '')} onDragOver={event => { event.preventDefault(); if (!busy) setDragging(true); }} onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setDragging(false); }} onDrop={drop}>
      <div className="upload-icon"><UploadCloud size={26}/></div><div><h3>Место для ваших новых снимков</h3><p>Перетащите файлы сюда или выберите на устройстве · до 10 МБ каждый</p></div>
      <button className="primary" onClick={() => input.current?.click()} disabled={busy}><UploadCloud size={18}/>{busy ? 'Загрузка…' : 'Загрузить файлы'}</button>
      <input ref={input} type="file" multiple hidden onChange={event => { onFiles(Array.from(event.target.files ?? [])); event.target.value = ''; }}/>
    </div>
    {items.length > 0 && <div className="upload-queue" aria-live="polite"><div className="queue-heading">Загрузка файлов <span>{items.filter(i => i.status === 'done').length} / {items.length} успешно</span></div>
      {items.map((item, index) => <div className={'queue-item ' + (item.status === 'error' ? 'danger-text' : '')} key={index}>
        {item.status === 'done' ? <CheckCircle2 size={16}/> : item.status === 'error' ? <CircleAlert size={16}/> : <LoaderCircle size={16} className={item.status === 'uploading' ? 'spin' : ''}/>}
        <span>{item.name}</span><small>{item.error ?? ({ waiting: 'В очереди', uploading: 'Отправляем…', done: 'Готово', error: 'Ошибка' }[item.status])}</small>
      </div>)}
    </div>}
  </section>;
}

