import { Fragment, useEffect, useRef, useState } from 'react';
import { Download, LoaderCircle, Scan } from 'lucide-react';
import { displayName, errorMessage, recognizeObjects, type VisionLabel } from '../api/media';
import Modal from './Modal';
import '../styles/vision.css';

type Props = {
  bucket: string;
  objectKey: string;
  url: string;
  busy: boolean;
  onClose: () => void;
  onDownload: () => void;
};

const percent = new Intl.NumberFormat('ru-RU', { style: 'percent', maximumFractionDigits: 2 });

export default function PhotoViewer({ bucket, objectKey, url, busy, onClose, onDownload }: Props) {
  const active = useRef<AbortController | null>(null);
  const [size, setSize] = useState<{ width: number; height: number }>();
  const [labels, setLabels] = useState<VisionLabel[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showBoxes, setShowBoxes] = useState(true);
  useEffect(() => () => active.current?.abort(), []);

  async function recognize() {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setError('');
    setLoading(true);
    try {
      const objects = await recognizeObjects(bucket, objectKey, controller.signal);
      if (!controller.signal.aborted) {
        setLabels(objects);
        setShowBoxes(true);
      }
    } catch (reason) {
      if (!controller.signal.aborted) setError(errorMessage(reason));
    } finally {
      active.current = null;
      if (!controller.signal.aborted) setLoading(false);
    }
  }

  return <Modal title={displayName(objectKey)} onClose={onClose} wide>
    <div className="modal-actions vision-actions">
      <button className="primary" disabled={loading || !size} onClick={recognize}>
        {loading ? <LoaderCircle className="spin" size={18}/> : <Scan size={18}/>}
        {loading ? 'Распознаём…' : 'Распознать объекты'}
      </button>
      <button className="secondary" disabled={busy} onClick={onDownload}><Download size={18}/> Скачать оригинал</button>
    </div>
    {error && <p className="inline-error" role="alert">{error}</p>}
    {labels?.length === 0 && <p role="status">Объекты не обнаружены.</p>}
    <div className="vision-frame" style={size ? {
      width: `min(100%, calc(max(120px, 100dvh - 260px) * ${size.width / size.height}))`,
    } : undefined}>
      <img src={url} alt={displayName(objectKey)} onLoad={({ currentTarget }) =>
        setSize({ width: currentTarget.naturalWidth, height: currentTarget.naturalHeight })} />
      {size && showBoxes && labels?.map(({ coord, rus, prob }, i) => {
          // Переводим координаты Vision в проценты от исходного фото, чтобы рамки следовали за ним при масштабировании.
          const [left, top, right, bottom] = coord;
          const color = `hsl(${(158 + i * 137.5) % 360} 85% 72%)`;
          const alignRight = left > size.width / 2;
          const anchor = alignRight ? (size.width - right) / size.width : left / size.width;
          return <Fragment key={i}>
            <span className="vision-box" aria-hidden="true" style={{
              left: `${100 * left / size.width}%`, top: `${100 * top / size.height}%`,
              width: `${100 * (right - left) / size.width}%`, height: `${100 * (bottom - top) / size.height}%`,
              borderColor: color,
            }}/>
            <span className="vision-tag" style={{
              [alignRight ? 'right' : 'left']: `${100 * anchor}%`,
              top: `clamp(0px, ${100 * top / size.height}%, calc(100% - 1.6rem))`,
              backgroundColor: color,
            }}>{rus} · {percent.format(prob)}</span>
          </Fragment>;
        })}
    </div>
    {!!labels?.length && <label className="vision-toggle"><input type="checkbox" checked={showBoxes}
      onChange={event => setShowBoxes(event.target.checked)} /> Показывать рамки</label>}
  </Modal>;
}
