import { useRef, useState, type DragEvent, type ChangeEvent } from 'react';
import { Camera, ImagePlus, Upload } from 'lucide-react';

interface UploadZoneProps {
  onFileSelected: (file: File) => void;
  onLoadSample: () => void;
  isPreparing: boolean;
  disabled?: boolean;
  samplePreviewUrl: string;
}

export function UploadZone({
  onFileSelected,
  onLoadSample,
  isPreparing,
  disabled = false,
  samplePreviewUrl,
}: UploadZoneProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      onFileSelected(file);
    }
    event.target.value = '';
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (!disabled && !isPreparing) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    if (disabled || isPreparing) return;

    const file = event.dataTransfer.files?.[0];
    if (file) {
      onFileSelected(file);
    }
  };

  return (
    <div className="space-y-4">
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`relative flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-4 py-8 text-center transition-colors duration-150 sm:px-10 sm:py-14 ${
          isDragging
            ? 'border-[#1D4ED8] bg-[#1D4ED8]/[0.04]'
            : 'border-[#D6D3CB] bg-white hover:border-[#A8A49B]'
        } ${disabled ? 'opacity-65' : ''}`}
      >
        <div className="mb-3.5 flex h-12 w-12 items-center justify-center rounded-xl border border-[#E5E3DC] bg-[#F6F5F1] text-[#141413]">
          <Upload className="h-5 w-5" aria-hidden="true" />
        </div>

        <h2 className="font-display text-lg font-semibold text-[#141413] sm:text-xl">
          {isPreparing ? (
            'Pripremam fotografiju...'
          ) : (
            <>
              <span className="sm:hidden">Dodajte staru fotografiju</span>
              <span className="hidden sm:inline">
                Prevucite fotografiju ovde
              </span>
            </>
          )}
        </h2>

        <p className="mt-1.5 max-w-md text-xs leading-relaxed text-[#575651] sm:text-sm">
          Podržani formati: JPG, PNG i WEBP. Veće slike automatski prilagođavamo
          do 2048 px radi brže obrade.
        </p>

        <div className="mt-6 grid w-full max-w-md grid-cols-1 gap-2.5 sm:flex sm:w-auto sm:items-center sm:justify-center sm:gap-3">
          <button
            type="button"
            disabled={disabled || isPreparing}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-5 py-3 text-sm font-medium text-white transition-colors duration-150 hover:bg-[#1E40AF] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-[44px] sm:w-auto sm:rounded-lg sm:py-2.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ImagePlus className="h-4 w-4" aria-hidden="true" />
            <span>Izaberi sliku</span>
          </button>

          <button
            type="button"
            disabled={disabled || isPreparing}
            onClick={() => cameraInputRef.current?.click()}
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-[#D6D3CB] bg-white px-5 py-3 text-sm font-medium text-[#141413] transition-colors duration-150 hover:bg-[#F6F5F1] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-[44px] sm:w-auto sm:rounded-lg sm:py-2.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Camera className="h-4 w-4" aria-hidden="true" />
            <span>Uslikaj / Galerija</span>
          </button>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={handleFileChange}
          className="hidden"
          aria-label="Izaberi fotografiju sa uređaja"
        />

        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleFileChange}
          className="hidden"
          aria-label="Uslikaj fotografiju ili izaberi iz galerije"
        />
      </div>

      <div className="flex flex-col items-stretch justify-between gap-3 rounded-2xl border border-[#E5E3DC] bg-white p-3.5 sm:flex-row sm:items-center sm:rounded-xl sm:px-4 sm:py-3">
        <div className="flex items-center gap-3">
          <img
            src={samplePreviewUrl}
            alt="Primer stare oštećene fotografije"
            referrerPolicy="no-referrer"
            className="h-12 w-14 rounded-lg border border-[#E5E3DC] object-cover shrink-0"
          />
          <div className="min-w-0 text-sm">
            <p className="font-medium text-[#141413]">
              Želite prvo da testirate?
            </p>
            <p className="text-xs text-[#575651]">
              Isprobajte na pripremljenoj staroj fotografiji sa ogrebotinama.
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={disabled || isPreparing}
          onClick={onLoadSample}
          className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl border border-[#D6D3CB] bg-[#F6F5F1] px-4 py-2 text-xs font-medium text-[#141413] transition-colors duration-150 hover:bg-[#ECEAE3] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-[40px] sm:w-auto sm:rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
        >
          Isprobaj na primeru
        </button>
      </div>
    </div>
  );
}
