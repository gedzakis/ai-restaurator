import { Eraser, Focus, Palette } from 'lucide-react';
import {
  RESTORATION_MODES,
  type RestorationMode,
} from '../types/restoration';

interface ModeSelectorProps {
  selectedMode: RestorationMode;
  onSelectMode: (mode: RestorationMode) => void;
  note: string;
  onNoteChange: (value: string) => void;
  disabled?: boolean;
}

const MODE_ICONS: Record<RestorationMode, typeof Eraser> = {
  restore_only: Eraser,
  restore_colorize: Palette,
  sharpen_only: Focus,
};

export function ModeSelector({
  selectedMode,
  onSelectMode,
  note,
  onNoteChange,
  disabled = false,
}: ModeSelectorProps) {
  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-base font-semibold text-[#141413]">
          Izaberite režim restauracije
        </h2>
        <div
          role="group"
          aria-label="Režim restauracije"
          className="mt-3 grid grid-cols-1 gap-2.5 sm:gap-3 md:grid-cols-3"
        >
          {RESTORATION_MODES.map((mode) => {
            const Icon = MODE_ICONS[mode.id];
            const isSelected = selectedMode === mode.id;

            return (
              <button
                key={mode.id}
                type="button"
                disabled={disabled}
                aria-pressed={isSelected}
                onClick={() => onSelectMode(mode.id)}
                className={`flex min-h-[64px] items-start gap-3.5 rounded-xl border p-3.5 text-left transition-colors duration-150 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] disabled:cursor-not-allowed disabled:opacity-60 sm:flex-col sm:gap-0 sm:p-4 cursor-pointer ${
                  isSelected
                    ? 'border-[#1D4ED8] bg-[#1D4ED8]/[0.05]'
                    : 'border-[#E5E3DC] bg-white hover:border-[#B9B5AC] hover:bg-[#FAF9F6]'
                }`}
              >
                <div className="flex shrink-0 items-center justify-between gap-2 sm:w-full">
                  <span
                    className={`inline-flex h-10 w-10 items-center justify-center rounded-lg border sm:h-8 sm:w-8 ${
                      isSelected
                        ? 'border-[#1D4ED8]/25 bg-[#1D4ED8] text-white'
                        : 'border-[#E5E3DC] bg-[#F6F5F1] text-[#141413]'
                    }`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span
                    className={`hidden text-xs font-medium sm:inline ${
                      isSelected ? 'text-[#1D4ED8]' : 'text-[#73716B]'
                    }`}
                  >
                    {isSelected ? 'Izabrano' : 'Izaberi'}
                  </span>
                </div>

                <div className="min-w-0 flex-1 sm:mt-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-sm font-semibold text-[#141413]">
                      {mode.title}
                    </span>
                    <span
                      className={`text-xs font-medium sm:hidden ${
                        isSelected ? 'text-[#1D4ED8]' : 'text-[#73716B]'
                      }`}
                    >
                      {isSelected ? 'Izabrano' : ''}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#575651]">
                    {mode.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <label
          htmlFor="restoration-note"
          className="block text-sm font-medium text-[#141413]"
        >
          Dodatna napomena{' '}
          <span className="font-normal text-[#73716B]">(opciono)</span>
        </label>
        <input
          id="restoration-note"
          type="text"
          maxLength={160}
          disabled={disabled}
          value={note}
          onChange={(e) => onNoteChange(e.target.value)}
          placeholder="Sačuvaj prirodne boje, nemoj menjati crte lica"
          className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#D6D3CB] bg-white px-3.5 py-2.5 text-base text-[#141413] placeholder:text-[#8E8C84] transition-colors focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15 disabled:cursor-not-allowed disabled:bg-[#F6F5F1] sm:rounded-lg sm:text-sm"
        />
      </div>
    </div>
  );
}
