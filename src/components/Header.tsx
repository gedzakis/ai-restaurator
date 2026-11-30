import type { QuotaStatus } from '../types/restoration';

interface HeaderProps {
  quota: QuotaStatus;
}

export function Header({ quota }: HeaderProps) {
  const isExhausted = quota.remaining === 0;

  return (
    <header className="border-b border-[#E5E3DC] bg-white/95">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6 sm:py-4">
        <div className="min-w-0">
          <h1 className="font-display truncate text-lg font-semibold tracking-tight text-[#141413] sm:text-2xl">
            AI Restaurator
          </h1>
          <p className="mt-0.5 text-xs leading-snug text-[#575651] sm:text-sm">
            Vrati jasnoću i ukloni oštećenja sa starih slika
          </p>
        </div>

        <div
          aria-live="polite"
          className={`inline-flex shrink-0 items-center rounded-lg border px-2.5 py-1.5 text-xs font-medium tabular-nums whitespace-nowrap sm:px-3.5 sm:py-2 sm:text-sm ${
            isExhausted
              ? 'border-[#FCA5A5] bg-[#FEF2F2] text-[#991B1B]'
              : 'border-[#E5E3DC] bg-[#F6F5F1] text-[#141413]'
          }`}
        >
          <span>
            <strong className="font-semibold">
              {quota.remaining}/{quota.limit}
            </strong>{' '}
            <span className="sm:hidden">danas</span>
            <span className="hidden sm:inline">
              {quota.remaining === 1
                ? 'besplatna obrada danas'
                : 'besplatne obrade danas'}
            </span>
          </span>
        </div>
      </div>
    </header>
  );
}
