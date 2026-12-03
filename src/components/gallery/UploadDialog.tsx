import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import Modal from '../ui/Modal';
import { type LibraryImage, useImageLibrary } from '../../app/ImageLibraryProvider';
import { ACCEPTED_IMAGE_TYPES } from '../../utils/imageProcessing';
import { ArrowUpRight, UploadIcon } from '../ui/Icons';

type UploadMode = 'gallery' | 'cast' | 'background';

interface UploadDialogProps {
  open: boolean;
  mode: UploadMode;
  onClose: () => void;
  onAdded: (image: LibraryImage) => void;
}

const COPY: Record<UploadMode, { title: string; hint: string; cta: string }> = {
  gallery: {
    title: 'ADD A FRAME',
    hint: 'PNG / JPG / WEBP · 最大 20MB · 自动压缩为 WebP',
    cta: 'FILE INTO GALLERY',
  },
  cast: {
    title: 'IMPORT A SUBJECT',
    hint: '透明 PNG 会启用剪影与描边效果，推荐 3:4 竖图。',
    cta: 'ADD TO CAST',
  },
  background: {
    title: 'SET A BACKDROP',
    hint: '背景图会被压暗并与网点、城市剪影叠合。',
    cta: 'USE AS BACKDROP',
  },
};

export default function UploadDialog({ open, mode, onClose, onAdded }: UploadDialogProps) {
  const { addImage } = useImageLibrary();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [alsoGallery, setAlsoGallery] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    if (!open) {
      setFile(null);
      setTitle('');
      setError(null);
      setBusy(false);
      setAlsoGallery(false);
    }
  }, [open]);

  const acceptFile = (candidate: File | undefined) => {
    setError(null);
    if (!candidate) return;
    if (!ACCEPTED_IMAGE_TYPES.includes(candidate.type)) {
      setError('只支持 PNG、JPG 或 WebP 图片。');
      return;
    }
    if (candidate.size > 20 * 1024 * 1024) {
      setError('文件超过 20MB，请先压缩。');
      return;
    }
    setFile(candidate);
    if (!title) {
      setTitle(candidate.name.replace(/\.(png|jpe?g|webp)$/i, '').slice(0, 40).toUpperCase());
    }
  };

  const onInput = (event: ChangeEvent<HTMLInputElement>) => {
    acceptFile(event.target.files?.[0]);
    event.target.value = '';
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    acceptFile(event.dataTransfer.files?.[0]);
  };

  const submit = async () => {
    if (!file || busy) return;
    setBusy(true);
    setError(null);
    try {
      const image = await addImage(file, {
        title,
        inGallery: mode === 'gallery' ? true : alsoGallery,
        inCast: mode === 'cast',
      });
      onAdded(image);
      onClose();
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : '图片处理失败，请重试。');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} label={COPY[mode].title} className="upload-modal">
      <div className="upload-modal__head">
        <span>INGEST / LOCAL ONLY</span>
        <h2>{COPY[mode].title}</h2>
        <p>{COPY[mode].hint}</p>
      </div>

      <div
        className="upload-drop"
        data-has-file={Boolean(file)}
        onDragOver={(event) => event.preventDefault()}
        onDrop={onDrop}
        onClick={() => inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') inputRef.current?.click();
        }}
      >
        {preview ? (
          <img src={preview} alt="Selected upload preview" className="upload-drop__preview" />
        ) : (
          <>
            <span className="upload-drop__icon"><UploadIcon /></span>
            <strong>DROP AN IMAGE</strong>
            <span>OR CLICK TO BROWSE</span>
          </>
        )}
        <span className="upload-drop__corner" aria-hidden="true" />
      </div>
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED_IMAGE_TYPES.join(',')}
        onChange={onInput}
        hidden
      />

      <label className="field">
        <span className="field__label">FRAME TITLE</span>
        <input
          className="field__input"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="NAME THIS FRAME"
          maxLength={60}
        />
      </label>

      {mode !== 'gallery' && (
        <label className="check-row">
          <input
            type="checkbox"
            checked={alsoGallery}
            onChange={(event) => setAlsoGallery(event.target.checked)}
          />
          <span className="check-row__box" aria-hidden="true" />
          <span>也加入相册 / ALSO FILE IN GALLERY</span>
        </label>
      )}

      {error && <p className="inline-error">{error}</p>}

      <div className="upload-modal__foot">
        <span>FILES STAY IN THIS BROWSER / INDEXEDDB</span>
        <button
          type="button"
          className="btn btn--primary"
          onClick={submit}
          disabled={!file || busy}
        >
          {busy ? 'PROCESSING…' : COPY[mode].cta}
          <ArrowUpRight />
        </button>
      </div>
    </Modal>
  );
}
