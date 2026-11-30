import { Loader2 } from 'lucide-react';

interface ProcessingViewProps {
  previewUrl: string;
  stageText: string;
}

export function ProcessingView({ previewUrl, stageText }: ProcessingViewProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="overflow-hidden rounded-xl border border-[#E5E3DC] bg-white"
    >
      <div className="relative flex max-h-[440px] min-h-[280px] w-full items-center justify-center overflow-hidden bg-[#141413]">
        <img
          src={previewUrl}
          alt="Fotografija u obradi"
          referrerPolicy="no-referrer"
          className="max-h-[440px] w-full object-contain opacity-45 filter blur-[1px]"
        />

        <div
          aria-hidden="true"
          className="animate-scan-line pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-transparent via-[#1D4ED8]/30 to-transparent"
        />

        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#141413]/40 px-4 text-center">
          <div className="flex max-w-sm flex-col items-center rounded-xl border border-white/15 bg-[#141413]/85 px-6 py-5 text-white backdrop-blur-md">
            <Loader2
              className="h-7 w-7 animate-spin text-[#60A5FA]"
              aria-hidden="true"
            />
            <p className="mt-3 font-display text-base font-semibold">
              {stageText}
            </p>
            <p className="mt-1 text-xs text-white/75">
              Molimo sačekajte nekoliko trenutaka...
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
