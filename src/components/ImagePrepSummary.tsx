import { RefreshCw } from 'lucide-react';
import { formatBytes } from '../utils/imagePreparation';
import type { PreparedImage } from '../types/restoration';

interface ImagePrepSummaryProps {
  image: PreparedImage;
  onChangeImage: () => void;
  disabled?: boolean;
}

function formatMimeLabel(mimeType: string): string {
  if (mimeType === 'image/jpeg') return 'JPG';
  if (mimeType === 'image/png') return 'PNG';
  if (mimeType === 'image/webp') return 'WEBP';
  return mimeType.toUpperCase();
}

export function ImagePrepSummary({
  image,
  onChangeImage,
  disabled = false,
}: ImagePrepSummaryProps) {
  return (
    <div className="overflow-hidden rounded-2xl border border-[#E5E3DC] bg-white sm:rounded-xl">
      <div className="flex items-start justify-between gap-3 border-b border-[#E5E3DC] px-4 py-3 sm:items-center sm:px-5">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-[#141413]">
            {image.fileName}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[11px] text-[#575651] tabular-nums sm:text-xs">
            <span>
              Original: {image.originalWidth} × {image.originalHeight} px ·{' '}
              {formatBytes(image.originalSizeBytes)}
            </span>
            {image.wasResized ? (
              <>
                <span aria-hidden="true">→</span>
                <span className="font-medium text-[#1D4ED8]">
                  Pripremljeno: {image.preparedWidth} × {image.preparedHeight}{' '}
                  px · {formatBytes(image.preparedSizeBytes)} (
                  {formatMimeLabel(image.mimeType)})
                </span>
              </>
            ) : (
              <>
                <span aria-hidden="true">·</span>
                <span>{formatMimeLabel(image.mimeType)} · optimalna veličina</span>
              </>
            )}
          </div>
        </div>

        <button
          type="button"
          disabled={disabled}
          onClick={onChangeImage}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#D6D3CB] bg-[#F6F5F1] px-3.5 py-2 text-xs font-medium text-[#141413] transition-colors hover:bg-[#ECEAE3] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-[38px] sm:rounded-lg sm:px-3 sm:py-1.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Promeni</span>
        </button>
      </div>

      <div className="flex max-h-[42vh] min-h-[180px] items-center justify-center bg-[#141413]/[0.03] p-3 sm:max-h-[420px] sm:min-h-[220px] sm:p-4">
        <img
          src={image.dataUrl}
          alt="Učitana fotografija spremna za restauraciju"
          referrerPolicy="no-referrer"
          className="max-h-[36vh] w-auto rounded-lg object-contain shadow-xs sm:max-h-[380px]"
        />
      </div>
    </div>
  );
}
