import { RestorationError, type PreparedImage } from '../types/restoration';

const SUPPORTED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

/** Maksimalna dužina duže strane slike pre slanja na obradu */
export const MAX_IMAGE_DIMENSION = 2048;

/** Maksimalna dozvoljena veličina sirovog fajla (25 MB) radi stabilnosti pregledača */
export const MAX_RAW_FILE_BYTES = 25 * 1024 * 1024;

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb < 100 ? 1 : 0)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(2)} MB`;
}

function normalizeMimeType(mimeType: string, fileName: string): string {
  const lower = mimeType.toLowerCase();
  if (lower === 'image/jpg') return 'image/jpeg';
  if (SUPPORTED_MIME_TYPES.has(lower)) return lower;

  const ext = fileName.toLowerCase().split('.').pop();
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
  if (ext === 'png') return 'image/png';
  if (ext === 'webp') return 'image/webp';
  return lower;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () =>
      reject(
        new RestorationError(
          'INVALID_FILE',
          'Nije moguće učitati ovu sliku. Proverite da fajl nije oštećen.'
        )
      );
    img.src = src;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(
            new RestorationError(
              'PROCESSING_FAILED',
              'Greška pri pripremi slike u pregledaču.'
            )
          );
          return;
        }
        resolve(blob);
      },
      mimeType,
      quality
    );
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(
          new RestorationError(
            'PROCESSING_FAILED',
            'Nije moguće pročitati pripremljenu sliku.'
          )
        );
      }
    };
    reader.onerror = () =>
      reject(
        new RestorationError(
          'PROCESSING_FAILED',
          'Nije moguće pročitati pripremljenu sliku.'
        )
      );
    reader.readAsDataURL(blob);
  });
}

/**
 * Validira izabrani fajl i automatski ga skalira na maksimalno 2048px po dužoj strani
 * radi brže obrade i manje potrošnje kvote.
 */
export async function prepareImageForRestoration(
  file: File
): Promise<PreparedImage> {
  const mimeType = normalizeMimeType(file.type, file.name);

  if (!SUPPORTED_MIME_TYPES.has(mimeType)) {
    throw new RestorationError(
      'INVALID_FILE',
      'Nepodržan format fajla. Izaberite fotografiju u JPG, PNG ili WEBP formatu.'
    );
  }

  if (file.size <= 0) {
    throw new RestorationError(
      'INVALID_FILE',
      'Izabrani fajl je prazan ili neispravan.'
    );
  }

  if (file.size > MAX_RAW_FILE_BYTES) {
    throw new RestorationError(
      'FILE_TOO_LARGE',
      `Fajl je prevelik (${formatBytes(file.size)}). Maksimalna veličina za učitavanje je 25 MB.`
    );
  }

  const objectUrl = URL.createObjectURL(file);

  try {
    const img = await loadImageElement(objectUrl);
    const originalWidth = img.naturalWidth;
    const originalHeight = img.naturalHeight;

    if (!originalWidth || !originalHeight) {
      throw new RestorationError(
        'INVALID_FILE',
        'Dimenzije slike nisu prepoznate. Pokušajte sa drugom fotografijom.'
      );
    }

    const longerSide = Math.max(originalWidth, originalHeight);
    const needsResize = longerSide > MAX_IMAGE_DIMENSION;
    const scale = needsResize ? MAX_IMAGE_DIMENSION / longerSide : 1;

    const preparedWidth = Math.max(1, Math.round(originalWidth * scale));
    const preparedHeight = Math.max(1, Math.round(originalHeight * scale));

    // Ako slika nije prevelika i manja je od 3.5 MB, možemo sačuvati originalni format bez nepotrebne rekompresije
    const shouldReencode = needsResize || file.size > 3.5 * 1024 * 1024;

    if (!shouldReencode) {
      const dataUrl = await blobToDataUrl(file);
      return {
        dataUrl,
        blob: file,
        mimeType,
        fileName: file.name,
        originalWidth,
        originalHeight,
        preparedWidth,
        preparedHeight,
        originalSizeBytes: file.size,
        preparedSizeBytes: file.size,
        wasResized: false,
      };
    }

    const canvas = document.createElement('canvas');
    canvas.width = preparedWidth;
    canvas.height = preparedHeight;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new RestorationError(
        'PROCESSING_FAILED',
        'Vaš pregledač ne podržava obradu slika putem Canvas-a.'
      );
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, preparedWidth, preparedHeight);

    // Za velike fajlove koristimo efikasnu JPEG/WEBP kompresiju (0.92)
    const outputMime =
      mimeType === 'image/png' && file.size <= 4 * 1024 * 1024
        ? 'image/png'
        : mimeType === 'image/webp'
          ? 'image/webp'
          : 'image/jpeg';

    const blob = await canvasToBlob(canvas, outputMime, 0.92);
    const dataUrl = await blobToDataUrl(blob);

    return {
      dataUrl,
      blob,
      mimeType: outputMime,
      fileName: file.name,
      originalWidth,
      originalHeight,
      preparedWidth,
      preparedHeight,
      originalSizeBytes: file.size,
      preparedSizeBytes: blob.size,
      wasResized: needsResize || blob.size < file.size,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function loadSampleImageAsFile(
  imageUrl: string,
  fileName: string
): Promise<File> {
  const response = await fetch(imageUrl);
  if (!response.ok) {
    throw new RestorationError(
      'NETWORK_ERROR',
      'Nije moguće učitati probnu fotografiju.'
    );
  }
  const blob = await response.blob();
  return new File([blob], fileName, { type: blob.type || 'image/jpeg' });
}
