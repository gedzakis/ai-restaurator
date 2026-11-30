import {
  useCallback,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import { MoveHorizontal } from 'lucide-react';

interface BeforeAfterSliderProps {
  beforeUrl: string;
  afterUrl: string;
  alt?: string;
}

export function BeforeAfterSlider({
  beforeUrl,
  afterUrl,
  alt = 'Poređenje fotografije pre i posle restauracije',
}: BeforeAfterSliderProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState(50);
  const [isDragging, setIsDragging] = useState(false);

  const updatePositionFromClientX = useCallback((clientX: number) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const rawPercent = ((clientX - rect.left) / rect.width) * 100;
    const clamped = Math.max(0, Math.min(100, rawPercent));
    setPosition(clamped);
  }, []);

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    setIsDragging(true);
    updatePositionFromClientX(event.clientX);
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    updatePositionFromClientX(event.clientX);
  };

  const handlePointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    setIsDragging(false);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      setPosition((prev) => Math.max(0, prev - 5));
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      setPosition((prev) => Math.min(100, prev + 5));
    } else if (event.key === 'Home') {
      event.preventDefault();
      setPosition(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      setPosition(100);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-[#575651]">
          Prevucite liniju levo-desno za poređenje ili izaberite brzi prikaz:
        </p>

        <div
          role="group"
          aria-label="Brzi prikaz poređenja"
          className="grid w-full grid-cols-3 items-center gap-1 rounded-xl border border-[#E5E3DC] bg-[#F6F5F1] p-1 sm:inline-flex sm:w-auto sm:rounded-lg"
        >
          <button
            type="button"
            onClick={() => setPosition(100)}
            className={`min-h-[42px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors sm:min-h-[36px] sm:rounded-md sm:py-1 whitespace-nowrap shrink-0 cursor-pointer ${
              position >= 95
                ? 'bg-white text-[#141413] shadow-xs'
                : 'text-[#575651] hover:text-[#141413]'
            }`}
          >
            Pre
          </button>
          <button
            type="button"
            onClick={() => setPosition(50)}
            className={`min-h-[42px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors tabular-nums sm:min-h-[36px] sm:rounded-md sm:py-1 whitespace-nowrap shrink-0 cursor-pointer ${
              position > 5 && position < 95
                ? 'bg-white text-[#141413] shadow-xs'
                : 'text-[#575651] hover:text-[#141413]'
            }`}
          >
            50 / 50
          </button>
          <button
            type="button"
            onClick={() => setPosition(0)}
            className={`min-h-[42px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors sm:min-h-[36px] sm:rounded-md sm:py-1 whitespace-nowrap shrink-0 cursor-pointer ${
              position <= 5
                ? 'bg-white text-[#141413] shadow-xs'
                : 'text-[#575651] hover:text-[#141413]'
            }`}
          >
            Posle
          </button>
        </div>
      </div>

      <div
        ref={containerRef}
        role="slider"
        tabIndex={0}
        aria-label="Klizač za poređenje pre i posle restauracije"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(position)}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onKeyDown={handleKeyDown}
        className="relative flex max-h-[58vh] w-full select-none items-center justify-center overflow-hidden rounded-xl border border-[#E5E3DC] bg-[#141413] touch-none cursor-ew-resize focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] sm:max-h-[580px]"
      >
        {/* Posle (osnovni sloj) */}
        <img
          src={afterUrl}
          alt={`${alt} — posle`}
          draggable={false}
          referrerPolicy="no-referrer"
          className="pointer-events-none block max-h-[58vh] w-full object-contain sm:max-h-[580px]"
        />

        {/* Pre (isečeni sloj sa leve strane) */}
        <img
          src={beforeUrl}
          alt={`${alt} — pre`}
          draggable={false}
          referrerPolicy="no-referrer"
          style={{
            clipPath: `inset(0 ${100 - position}% 0 0)`,
          }}
          className="pointer-events-none absolute inset-0 h-full w-full object-contain"
        />

        {/* Oznake u uglovima sa kontrastnom pozadinom */}
        {position > 14 && (
          <span className="pointer-events-none absolute top-2.5 left-2.5 rounded-md bg-[#141413]/80 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-xs sm:top-3 sm:left-3">
            Pre
          </span>
        )}
        {position < 86 && (
          <span className="pointer-events-none absolute top-2.5 right-2.5 rounded-md bg-[#1D4ED8]/90 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-xs sm:top-3 sm:right-3">
            Posle
          </span>
        )}

        {/* Vertikalna linija i ručica klizača (48x48px na dodir) */}
        <div
          aria-hidden="true"
          style={{ left: `${position}%` }}
          className="pointer-events-none absolute inset-y-0 -translate-x-1/2"
        >
          <div className="h-full w-0.5 bg-white shadow-[0_0_8px_rgba(0,0,0,0.45)]" />
          <div className="absolute top-1/2 left-1/2 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-[#141413]/85 text-white shadow-md sm:h-11 sm:w-11">
            <MoveHorizontal className="h-5 w-5 sm:h-4 sm:w-4" />
          </div>
        </div>
      </div>
    </div>
  );
}
