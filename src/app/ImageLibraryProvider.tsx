import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { deleteImageRecord, getAllImages, patchImage, putImage } from '../utils/idb';
import { fileToProcessedImage } from '../utils/imageProcessing';

export interface LibraryImage {
  id: string;
  title: string;
  width: number;
  height: number;
  createdAt: number;
  inGallery: boolean;
  inCast: boolean;
  hasAlpha: boolean;
  url: string;
}

interface AddOptions {
  title?: string;
  inGallery?: boolean;
  inCast?: boolean;
}

interface ImageLibraryContextValue {
  images: LibraryImage[];
  loading: boolean;
  error: string | null;
  addImage: (file: File, options?: AddOptions) => Promise<LibraryImage>;
  removeImage: (id: string) => Promise<void>;
  updateImage: (
    id: string,
    patch: Partial<Pick<LibraryImage, 'title' | 'inGallery' | 'inCast'>>,
  ) => Promise<void>;
  getImage: (id: string | null | undefined) => LibraryImage | undefined;
}

const ImageLibraryContext = createContext<ImageLibraryContextValue | null>(null);

export function ImageLibraryProvider({ children }: { children: ReactNode }) {
  const [images, setImages] = useState<LibraryImage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const urls = useRef(new Map<string, string>());

  useEffect(() => {
    let cancelled = false;
    getAllImages()
      .then((records) => {
        if (cancelled) return;
        const mapped = records.map((record) => {
          const url = URL.createObjectURL(record.blob);
          urls.current.set(record.id, url);
          return {
            id: record.id,
            title: record.title,
            width: record.width,
            height: record.height,
            createdAt: record.createdAt,
            inGallery: record.inGallery,
            inCast: record.inCast,
            hasAlpha: record.hasAlpha ?? false,
            url,
          } satisfies LibraryImage;
        });
        setImages(mapped);
      })
      .catch(() => {
        if (!cancelled) {
          setError('无法读取本地图片库，浏览器可能禁用了 IndexedDB。');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      urls.current.forEach((url) => URL.revokeObjectURL(url));
      urls.current.clear();
    };
  }, []);

  const addImage = useCallback(async (file: File, options: AddOptions = {}) => {
    const processed = await fileToProcessedImage(file);
    const id = crypto.randomUUID();
    const cleanTitle =
      options.title?.trim() ||
      file.name.replace(/\.(png|jpe?g|webp)$/i, '').slice(0, 60) ||
      'UNTITLED FRAME';
    const record = {
      id,
      blob: processed.blob,
      title: cleanTitle.toUpperCase(),
      width: processed.width,
      height: processed.height,
      createdAt: Date.now(),
      inGallery: options.inGallery ?? true,
      inCast: options.inCast ?? false,
      hasAlpha: processed.hasAlpha,
    };
    await putImage(record);
    const url = URL.createObjectURL(processed.blob);
    urls.current.set(id, url);
    const libraryImage: LibraryImage = {
      id,
      title: record.title,
      width: record.width,
      height: record.height,
      createdAt: record.createdAt,
      inGallery: record.inGallery,
      inCast: record.inCast,
      hasAlpha: record.hasAlpha,
      url,
    };
    setImages((previous) => [libraryImage, ...previous]);
    return libraryImage;
  }, []);

  const removeImage = useCallback(async (id: string) => {
    await deleteImageRecord(id);
    const url = urls.current.get(id);
    if (url) URL.revokeObjectURL(url);
    urls.current.delete(id);
    setImages((previous) => previous.filter((image) => image.id !== id));
  }, []);

  const updateImage = useCallback<ImageLibraryContextValue['updateImage']>(
    async (id, patch) => {
      const updated = await patchImage(id, patch);
      if (!updated) return;
      setImages((previous) =>
        previous.map((image) =>
          image.id === id
            ? {
                ...image,
                title: updated.title,
                inGallery: updated.inGallery,
                inCast: updated.inCast,
              }
            : image,
        ),
      );
    },
    [],
  );

  const getImage = useCallback(
    (id: string | null | undefined) => (id ? images.find((image) => image.id === id) : undefined),
    [images],
  );

  const value = useMemo<ImageLibraryContextValue>(
    () => ({ images, loading, error, addImage, removeImage, updateImage, getImage }),
    [images, loading, error, addImage, removeImage, updateImage, getImage],
  );

  return <ImageLibraryContext.Provider value={value}>{children}</ImageLibraryContext.Provider>;
}

export function useImageLibrary(): ImageLibraryContextValue {
  const context = useContext(ImageLibraryContext);
  if (!context) throw new Error('useImageLibrary must be used inside ImageLibraryProvider');
  return context;
}
