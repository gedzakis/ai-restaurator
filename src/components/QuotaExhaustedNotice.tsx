import { Clock } from 'lucide-react';
import type { QuotaStatus } from '../types/restoration';

interface QuotaExhaustedNoticeProps {
  quota: QuotaStatus;
}

export function QuotaExhaustedNotice({ quota }: QuotaExhaustedNoticeProps) {
  return (
    <div
      role="alert"
      className="flex items-start gap-3.5 rounded-xl border border-[#F59E0B]/40 bg-[#FFFBEB] px-4 py-4 text-[#78350F]"
    >
      <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#F59E0B]/30 bg-white text-[#B45309]">
        <Clock className="h-4 w-4" aria-hidden="true" />
      </div>
      <div className="space-y-1 text-sm">
        <p className="font-display font-semibold text-[#78350F]">
          Dnevni limit besplatnih obrada je iskorišćen
        </p>
        <p className="leading-relaxed text-[#92400E]">
          Iskoristili ste sve {quota.limit} besplatne obrade za danas. Nova
          kvota od {quota.limit} obrade biće dostupna automatski:{' '}
          <strong className="font-semibold tabular-nums">
            {quota.resetsAtLabel}
          </strong>
          .
        </p>
      </div>
    </div>
  );
}
