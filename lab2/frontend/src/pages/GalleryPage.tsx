import { useEffect, useRef, useState } from 'react';
import { Cloud, FolderOpen, Plus, RefreshCw, Search, Trash2, Images, CircleAlert, X, Download, CheckCircle2 } from 'lucide-react';
import * as api from '../api/media';
import type { Notice, UploadItem } from '../types';
import MediaCard from '../components/MediaCard';
import Modal from '../components/Modal';
import UploadPanel from '../components/UploadPanel';

type Confirmation = { bucket: string; key?: string };
export default function GalleryPage() {
  const [buckets, setBuckets] = useState<string[]>([]);
  const [selected, setSelected] = useState('');
  const [keys, setKeys] = useState<string[]>([]);
  const [bucketVersion, setBucketVersion] = useState(0);
  const [objectVersion, setObjectVersion] = useState(0);
  const [bucketLoading, setBucketLoading] = useState(true);
  const [objectLoading, setObjectLoading] = useState(false);
  const [bucketError, setBucketError] = useState('');
  const [objectError, setObjectError] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [formError, setFormError] = useState('');
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [viewer, setViewer] = useState<{ url: string; key: string } | null>(null);
  const [uploads, setUploads] = useState<UploadItem[]>([]);
  const [notices, setNotices] = useState<Notice[]>([]);
  const noticeId = useRef(0);

  function notify(text: string, kind: Notice['kind'] = 'success') {
    setNotices(previous => [...previous.slice(-3), { id: ++noticeId.current, text, kind }]);
  }
  async function perform(action: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true; setBusy(true);
    try { await action(); } catch (error) { notify(api.errorMessage(error), 'error'); }
    finally { lock.current = false; setBusy(false); }
  }
  useEffect(() => {
    const controller = new AbortController();
    setBucketLoading(true); setBucketError('');
    //список бакетов
    api.listBuckets(controller.signal).then(result => {
      if (controller.signal.aborted) return;
      setBuckets(result);
      setSelected(previous => result.includes(previous) ? previous : result[0] ?? '');
    }).catch(error => { if (!controller.signal.aborted) setBucketError(api.errorMessage(error)); })
      .finally(() => { if (!controller.signal.aborted) setBucketLoading(false); });
    return () => controller.abort();
  }, [bucketVersion]);
  useEffect(() => {
    setKeys([]); setObjectError(''); setViewer(null);
    if (!selected) { setObjectLoading(false); return; }
    const controller = new AbortController();
    setObjectLoading(true);
    api.listObjects(selected, controller.signal).then(result => { if (!controller.signal.aborted) setKeys(result); })
      .catch(error => { if (!controller.signal.aborted) setObjectError(api.errorMessage(error)); })
      .finally(() => { if (!controller.signal.aborted) setObjectLoading(false); });
    return () => controller.abort();
  }, [selected, objectVersion]);
  function refresh() { setBucketVersion(v => v + 1); setObjectVersion(v => v + 1); }
  function selectBucket(bucket: string) { setViewer(null); setSelected(bucket); setSearch(''); setUploads([]); }

  async function create() {
    const value = name.trim();
    const problem = api.bucketProblem(value);
    if (problem) { setFormError(problem); return; }
    await perform(async () => {
      try { await api.createBucket(value); }//вызов функции создания бакета
      catch (error) { setFormError(api.errorMessage(error)); return; }
      setCreating(false); setName(''); setSelected(value);
      setBucketVersion(v => v + 1); notify('Бакет «' + value + '» создан.');
    });
  }
  async function remove() {
    if (!confirmation) return;
    const target = confirmation;
    await perform(async () => {
      try {
        if (target.key !== undefined) await api.deleteObject(target.bucket, target.key);
        else {
          // A fresh check avoids deleting a bucket whose contents were not loaded in the UI.
          if ((await api.listObjects(target.bucket)).length) {
            notify('Бакет не пуст. Сначала удалите все файлы.', 'error'); setConfirmation(null); return;
          }
          await api.deleteBucket(target.bucket);
        }
      } catch (error) {
        notify(api.errorMessage(error) + (target.key === undefined ? ' Удаление возможно только для пустого бакета; состояние могло измениться.' : ''), 'error');
        setConfirmation(null); refresh(); return;
      }
      setConfirmation(null); setViewer(null);
      if (target.key !== undefined) { setObjectVersion(v => v + 1); notify('Файл удалён.'); }
      else { setBucketVersion(v => v + 1); notify('Бакет удалён.'); }
    });
  }
  async function upload(files: File[]) {
    if (!selected || !files.length) return;
    const target = selected;
    await perform(async () => {
      const queue: UploadItem[] = files.map(file => ({ name: file.name, status: 'waiting' }));
      setUploads([...queue]); let succeeded = 0;
      for (let index = 0; index < files.length; index++) {
        const problem = api.fileProblem(files[index]);
        if (problem) queue[index] = { ...queue[index], status: 'error', error: problem };
        else {
          queue[index] = { ...queue[index], status: 'uploading' }; setUploads([...queue]);
          try { await api.uploadFile(target, files[index]); queue[index] = { ...queue[index], status: 'done' }; succeeded++; }
          catch (error) { queue[index] = { ...queue[index], status: 'error', error: api.errorMessage(error) }; }
        }
        setUploads([...queue]);
      }
      setObjectVersion(v => v + 1);
      notify('Загружено ' + succeeded + ' из ' + files.length + ' файлов.' + (succeeded < files.length ? ' Подробности — в списке загрузки.' : ''), succeeded === files.length ? 'success' : 'error');
    });
  }
  function download(key: string) { void perform(async () => { await api.downloadFile(selected, key); notify('Файл передан браузеру для скачивания.'); }); }
  const visible = keys.filter(key => api.displayName(key).toLocaleLowerCase().includes(search.toLocaleLowerCase()) && (filter === 'all' || /\.(jpe?g|png|gif|webp|avif|bmp|svg|ico)$/i.test(key)));
  return <div className="app-shell">
    <header className="topbar"><a className="brand" href="/"><span className="brand-mark"><Cloud/></span>Cloud<span>Media</span></a><span className="local-label">Лабораторная №2 <span>/</span> Локальная среда</span><div className="environment"><span/> localhost</div></header>
    <aside className="sidebar">
      <div className="workspace-label">ВАШЕ ПРОСТРАНСТВО</div>
      <div className="sidebar-title"><h2>Бакеты <span>{buckets.length}</span></h2><button className="icon-button" aria-label="Обновить бакеты" disabled={busy || bucketLoading} onClick={refresh}><RefreshCw size={17} className={bucketLoading ? 'spin' : ''}/></button></div>
      <button className="new-bucket" onClick={() => { setCreating(true); setFormError(''); }} disabled={busy}><Plus size={18}/> Создать бакет</button>
      {bucketLoading && <p className="muted" role="status">Загружаем бакеты…</p>}
      {bucketError && <div className="inline-error" role="alert">{bucketError}<button onClick={refresh} disabled={busy}>Повторить</button></div>}
      <nav aria-label="Бакеты">{buckets.map(bucket => <button key={bucket} className={'bucket ' + (selected === bucket ? 'selected' : '')} onClick={() => selectBucket(bucket)} disabled={busy} aria-current={selected === bucket ? 'true' : undefined}><FolderOpen size={19}/><span>{bucket}</span></button>)}</nav>
      {!bucketLoading && !bucketError && !buckets.length && <p className="muted">Пока нет бакетов. Создайте первый, чтобы загрузить фотографии.</p>}
      <div className="storage-note"><Cloud size={22}/><strong>VK Cloud Object Storage</strong><p>Файлы в облаке.<br/>Управление через ваш Spring Boot.</p><span>Лабораторная работа · S3</span></div>
    </aside>
    <main>
      <div className="breadcrumb">Медиатека <span>/</span> {selected || 'Обзор'}</div>
      <div className="page-heading"><div><div className="eyebrow">ВАША ОБЛАЧНАЯ ГАЛЕРЕЯ</div><h1>{selected ? 'Все ваши моменты' : 'Добро пожаловать'}</h1><p>{selected ? 'Снимки и файлы, собранные в одном месте.' : 'Создайте бакет и сохраните свою первую фотографию.'}</p></div><div className="heading-actions"><button className="secondary" onClick={refresh} disabled={busy || bucketLoading || objectLoading}><RefreshCw size={17}/> Обновить</button>{selected && <button className="icon-button delete-bucket" aria-label="Удалить выбранный бакет" onClick={() => setConfirmation({ bucket: selected })} disabled={busy || objectLoading}><Trash2 size={18}/></button>}</div></div>
      {selected && <UploadPanel onFiles={files => void upload(files)} busy={busy} items={uploads}/>}
      {selected ? <>
        <div className="gallery-toolbar"><div className="tabs" aria-label="Фильтр файлов"><button className={filter === 'all' ? 'active' : ''} onClick={() => setFilter('all')}>Все файлы <span>{keys.length}</span></button><button className={filter === 'images' ? 'active' : ''} onClick={() => setFilter('images')}>Фотографии</button></div><label className="search"><Search size={18}/><input aria-label="Поиск по названию" placeholder="Найти по названию…" value={search} onChange={event => setSearch(event.target.value)}/></label></div>
        <div className="collection-caption"><FolderOpen size={15}/><span>{selected}</span><span className="count">{visible.length} файлов</span></div>
        {objectError ? <div className="empty-state" role="alert"><CircleAlert/><h2>Не удалось открыть галерею</h2><p>{objectError}</p><button className="secondary" onClick={refresh} disabled={busy}>Попробовать снова</button></div>
          : objectLoading ? <div className="skeleton-grid" role="status" aria-label="Загрузка галереи">{[0,1,2,3,4,5].map(i => <div key={i}/>)}</div>
          : !visible.length ? <div className="empty-state"><Images/><h2>{keys.length ? 'Ничего не найдено' : 'Здесь будут ваши фотографии'}</h2><p>{keys.length ? 'Попробуйте другое название или выберите «Все файлы».' : 'Перетащите первые файлы в область загрузки выше.'}</p></div>
          : <div className="media-grid">{visible.map(key => <MediaCard key={selected + '/' + key} bucket={selected} objectKey={key} busy={busy} onView={(url, key) => setViewer({ url, key })} onDownload={() => download(key)} onDelete={() => setConfirmation({ bucket: selected, key })}/>)}</div>}
      </> : !bucketLoading && !bucketError && <div className="empty-state welcome"><Images/><h2>Большие истории начинаются с одного снимка</h2><p>Бакет — это отдельное хранилище для вашей коллекции.</p><button className="primary" onClick={() => { setCreating(true); setFormError(''); }}><Plus size={18}/> Создать первый бакет</button></div>}
      <footer>Cloud Media <span>React + Spring Boot · лабораторная №2</span></footer>
    </main>
    <div className="notifications" aria-live="polite">{notices.map(notice => <div className={'toast ' + notice.kind} key={notice.id}>{notice.kind === 'error' ? <CircleAlert size={20}/> : <CheckCircle2 size={20}/>}<span>{notice.text}</span><button className="icon-button" aria-label="Закрыть уведомление" onClick={() => setNotices(items => items.filter(item => item.id !== notice.id))}><X size={16}/></button></div>)}</div>
    {creating && <Modal title="Новый бакет" onClose={() => setCreating(false)} busy={busy}><form onSubmit={event => { event.preventDefault(); void create(); }}><p className="muted">Создайте отдельное пространство для фотографий. Имя должно быть уникальным в хранилище.</p><label className="field">Название бакета<input autoFocus placeholder="my-photo-collection" value={name} onChange={event => { setName(event.target.value); setFormError(''); }} disabled={busy} required minLength={3} maxLength={63}/></label><p className="field-hint">3–63 символа: a–z, цифры, дефисы и точки.</p>{formError && <p className="inline-error" role="alert">{formError}</p>}<div className="modal-actions"><button type="button" className="secondary" onClick={() => setCreating(false)} disabled={busy}>Отмена</button><button className="primary" disabled={busy}>{busy ? 'Создаём…' : 'Создать бакет'}</button></div></form></Modal>}
    {confirmation && <Modal title={confirmation.key !== undefined ? 'Удалить файл?' : 'Удалить бакет?'} onClose={() => setConfirmation(null)} busy={busy}><p className="delete-name">{confirmation.key !== undefined ? api.displayName(confirmation.key) : confirmation.bucket}</p><p className="muted">{confirmation.key !== undefined ? 'Файл будет удалён из хранилища. Это действие нельзя отменить в приложении.' : 'Можно удалить только пустой бакет. Перед удалением проверим, что в нём нет файлов.'}</p><div className="modal-actions"><button className="secondary" onClick={() => setConfirmation(null)} disabled={busy} autoFocus>Отмена</button><button className="danger" onClick={() => void remove()} disabled={busy}>{busy ? 'Проверяем и удаляем…' : 'Удалить'}</button></div></Modal>}
    {viewer && <Modal title={api.displayName(viewer.key)} onClose={() => setViewer(null)} wide><img className="full-image" src={viewer.url} alt={api.displayName(viewer.key)}/><div className="modal-actions"><button className="secondary" disabled={busy} onClick={() => download(viewer.key)}><Download size={18}/> Скачать оригинал</button></div></Modal>}
  </div>;
}

