import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Download,
  RotateCcw,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { BeforeAfterSlider } from './components/BeforeAfterSlider';
import { Header } from './components/Header';
import { ImagePrepSummary } from './components/ImagePrepSummary';
import { ModeSelector } from './components/ModeSelector';
import { ProcessingView } from './components/ProcessingView';
import { QuotaExhaustedNotice } from './components/QuotaExhaustedNotice';
import { RelatedTools } from './components/RelatedTools';
import { UploadZone } from './components/UploadZone';
import { DAILY_FREE_LIMIT, quotaService } from './services/quotaService';
import { restoreImage } from './services/restoreImageService';
import {
  RESTORATION_MODES,
  RestorationError,
  type PreparedImage,
  type QuotaStatus,
  type RestorationMode,
  type RestoreImageResult,
} from './types/restoration';
import {
  loadSampleImageAsFile,
  prepareImageForRestoration,
} from './utils/imagePreparation';

const SAMPLE_VINTAGE_PHOTO_URL =
  '/src/assets/images/sample_vintage_photo_1796079968542.jpg';

const INITIAL_QUOTA_FALLBACK: QuotaStatus = {
  limit: DAILY_FREE_LIMIT,
  used: 0,
  remaining: DAILY_FREE_LIMIT,
  dateKey: '',
  resetsAtIso: '',
  resetsAtLabel: 'Sutra u 00:00',
};

export default function App() {
  const [quota, setQuota] = useState<QuotaStatus>(INITIAL_QUOTA_FALLBACK);
  const [preparedImage, setPreparedImage] = useState<PreparedImage | null>(
    null
  );
  const [mode, setMode] = useState<RestorationMode>('restore_only');
  const [note, setNote] = useState('');
  const [isPreparing, setIsPreparing] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [stageText, setStageText] = useState('Analiziram fotografiju...');
  const [result, setResult] = useState<RestoreImageResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const refreshQuota = useCallback(async () => {
    try {
      const current = await quotaService.getStatus();
      setQuota(current);
    } catch {
      // Zadrži podrazumevano stanje ako čitanje kvote nije uspelo
    }
  }, []);

  useEffect(() => {
    void refreshQuota();

    const handleVisibilityOrFocus = () => {
      void refreshQuota();
    };

    window.addEventListener('focus', handleVisibilityOrFocus);
    const intervalId = window.setInterval(() => {
      void refreshQuota();
    }, 60_000);

    return () => {
      window.removeEventListener('focus', handleVisibilityOrFocus);
      window.clearInterval(intervalId);
    };
  }, [refreshQuota]);

  const handleFileSelected = async (file: File) => {
    setErrorMessage(null);
    setIsPreparing(true);
    setResult(null);

    try {
      const prepared = await prepareImageForRestoration(file);
      setPreparedImage(prepared);
    } catch (err) {
      if (err instanceof RestorationError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage(
          'Došlo je do neočekivane greške pri učitavanju slike. Pokušajte sa drugom fotografijom.'
        );
      }
    } finally {
      setIsPreparing(false);
    }
  };

  const handleLoadSample = async () => {
    setErrorMessage(null);
    setIsPreparing(true);
    setResult(null);

    try {
      const sampleFile = await loadSampleImageAsFile(
        SAMPLE_VINTAGE_PHOTO_URL,
        'stara-porodicna-fotografija.jpg'
      );
      const prepared = await prepareImageForRestoration(sampleFile);
      setPreparedImage(prepared);
    } catch (err) {
      if (err instanceof RestorationError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Nije moguće učitati probnu fotografiju.');
      }
    } finally {
      setIsPreparing(false);
    }
  };

  const handleRestore = async () => {
    if (!preparedImage || isProcessing) return;

    setErrorMessage(null);

    const latestQuota = await quotaService.getStatus();
    setQuota(latestQuota);

    if (latestQuota.remaining <= 0) {
      setErrorMessage(
        `Iskoristili ste sve ${latestQuota.limit} besplatne obrade za danas. Limit se obnavlja ${latestQuota.resetsAtLabel}.`
      );
      return;
    }

    setIsProcessing(true);
    setStageText('Analiziram fotografiju...');

    try {
      const restorationResult = await restoreImage({
        imageDataUrl: preparedImage.dataUrl,
        blob: preparedImage.blob,
        mimeType: preparedImage.mimeType,
        mode,
        note,
        width: preparedImage.preparedWidth,
        height: preparedImage.preparedHeight,
        onStageChange: (stage) => setStageText(stage),
      });

      const updatedQuota = await quotaService.consumeOne();
      setQuota(updatedQuota);
      setResult(restorationResult);
    } catch (err) {
      if (err instanceof RestorationError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage(
          'Obrada fotografije nije uspela. Proverite vezu i pokušajte ponovo.'
        );
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDownload = () => {
    if (!result || !preparedImage) return;

    const ext = result.mimeType === 'image/png' ? 'png' : 'jpg';
    const baseName = preparedImage.fileName.replace(/\.[^/.]+$/, '');
    const downloadName = `ai-restaurator-${baseName}.${ext}`;

    const link = document.createElement('a');
    link.href = result.restoredDataUrl;
    link.download = downloadName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleResetWorkspace = () => {
    setPreparedImage(null);
    setResult(null);
    setNote('');
    setErrorMessage(null);
  };

  const isQuotaExhausted = quota.remaining <= 0;
  const activeModeMeta = RESTORATION_MODES.find((m) => m.id === mode);
  const showMobileStickyRestoreCta =
    Boolean(preparedImage) &&
    !isProcessing &&
    !result &&
    !isQuotaExhausted;

  return (
    <div className="min-h-screen bg-[#F6F5F1] text-[#141413]">
      <Header quota={quota} />

      <main
        className={`mx-auto max-w-5xl space-y-8 px-4 py-6 sm:space-y-10 sm:px-6 sm:py-10 ${
          showMobileStickyRestoreCta ? 'pb-28 sm:pb-10' : 'pb-10'
        }`}
      >
        {errorMessage && (
          <div
            role="alert"
            className="flex items-start justify-between gap-2 rounded-2xl border border-[#FCA5A5] bg-[#FEF2F2] px-4 py-3 text-sm text-[#991B1B] sm:rounded-xl"
          >
            <div className="flex items-start gap-2.5 pt-1">
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <p className="leading-relaxed">{errorMessage}</p>
            </div>
            <button
              type="button"
              onClick={() => setErrorMessage(null)}
              aria-label="Zatvori obaveštenje o grešci"
              className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg text-[#991B1B]/80 transition-colors hover:bg-[#FEE2E2] hover:text-[#991B1B] cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {isQuotaExhausted && !result && (
          <QuotaExhaustedNotice quota={quota} />
        )}

        {/* Stanje 1: Ubacivanje fotografije */}
        {!preparedImage && !isProcessing && !result && (
          <section aria-label="Dodavanje fotografije">
            <UploadZone
              onFileSelected={handleFileSelected}
              onLoadSample={handleLoadSample}
              isPreparing={isPreparing}
              samplePreviewUrl={SAMPLE_VINTAGE_PHOTO_URL}
            />
          </section>
        )}

        {/* Stanje 2: Pripremljena slika + izbor režima */}
        {preparedImage && !isProcessing && !result && (
          <section
            aria-label="Podešavanje restauracije"
            className="space-y-5 sm:space-y-6"
          >
            <ImagePrepSummary
              image={preparedImage}
              onChangeImage={handleResetWorkspace}
              disabled={isProcessing}
            />

            <div className="rounded-2xl border border-[#E5E3DC] bg-white p-4 sm:rounded-xl sm:p-6">
              <ModeSelector
                selectedMode={mode}
                onSelectMode={setMode}
                note={note}
                onNoteChange={setNote}
                disabled={isProcessing}
              />

              {/* Desktop & tablet inline CTA (na mobilnom je fiksirano u zoni palca ispod) */}
              <div className="mt-6 hidden border-t border-[#E5E3DC] pt-5 sm:block">
                {isQuotaExhausted ? (
                  <QuotaExhaustedNotice quota={quota} />
                ) : (
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-xs text-[#575651]">
                      Izabrani režim:{' '}
                      <strong className="font-medium text-[#141413]">
                        {activeModeMeta?.title}
                      </strong>
                    </p>

                    <button
                      type="button"
                      disabled={isProcessing || isQuotaExhausted}
                      onClick={handleRestore}
                      className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-lg bg-[#1D4ED8] px-6 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-[#1E40AF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <SlidersHorizontal
                        className="h-4 w-4"
                        aria-hidden="true"
                      />
                      <span>Restauriraj sliku</span>
                    </button>
                  </div>
                )}
              </div>

              {isQuotaExhausted && (
                <div className="mt-5 sm:hidden">
                  <QuotaExhaustedNotice quota={quota} />
                </div>
              )}
            </div>
          </section>
        )}

        {/* Stanje 3: Obrada u toku */}
        {preparedImage && isProcessing && (
          <section aria-label="Obrada u toku">
            <ProcessingView
              previewUrl={preparedImage.dataUrl}
              stageText={stageText}
            />
          </section>
        )}

        {/* Stanje 4: Pre / Posle pregled i preuzimanje */}
        {preparedImage && result && !isProcessing && (
          <section aria-label="Rezultat restauracije" className="space-y-6">
            <div className="rounded-2xl border border-[#E5E3DC] bg-white p-4 sm:rounded-xl sm:p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E3DC] pb-3.5">
                <div>
                  <h2 className="font-display text-lg font-semibold text-[#141413]">
                    Rezultat restauracije
                  </h2>
                  <p className="mt-0.5 text-xs text-[#575651] tabular-nums">
                    Režim: {activeModeMeta?.title} ·{' '}
                    {preparedImage.preparedWidth} ×{' '}
                    {preparedImage.preparedHeight} px
                  </p>
                </div>
              </div>

              <BeforeAfterSlider
                beforeUrl={preparedImage.dataUrl}
                afterUrl={result.restoredDataUrl}
              />

              <div className="mt-5 grid grid-cols-1 gap-2.5 sm:mt-6 sm:flex sm:flex-row sm:items-center sm:gap-3">
                <button
                  type="button"
                  onClick={handleDownload}
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-5 py-3 text-sm font-semibold text-white transition-colors duration-150 hover:bg-[#1E40AF] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] sm:min-h-[44px] sm:w-auto sm:rounded-lg sm:py-2.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>Preuzmi fotografiju</span>
                </button>

                <button
                  type="button"
                  onClick={handleResetWorkspace}
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-[#D6D3CB] bg-white px-5 py-3 text-sm font-medium text-[#141413] transition-colors duration-150 hover:bg-[#F6F5F1] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] sm:min-h-[44px] sm:w-auto sm:rounded-lg sm:py-2.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  <span>Obradi novu sliku</span>
                </button>
              </div>

              <p className="mt-5 border-t border-[#E5E3DC] pt-4 text-xs leading-relaxed text-[#575651]">
                Napomena: Rezultat zavisi od stanja originalne slike. AI može
                blago interpretirati sitne nedostajuće detalje — trudimo se da
                crte lica i identitet ostanu verni originalu.
              </p>
            </div>
          </section>
        )}

        <RelatedTools />
      </main>

      {/* Mobilna fiksna CTA traka u zoni palca (ispod 15% visine ekrana) */}
      {showMobileStickyRestoreCta && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#E5E3DC] bg-white/95 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur-md sm:hidden">
          <button
            type="button"
            disabled={isProcessing || isQuotaExhausted}
            onClick={handleRestore}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-5 py-3 text-sm font-semibold text-white shadow-md shadow-[#1D4ED8]/15 transition-transform active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap cursor-pointer"
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            <span>Restauriraj sliku</span>
          </button>
        </div>
      )}
    </div>
  );
}
