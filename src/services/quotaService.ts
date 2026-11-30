import { RestorationError, type QuotaStatus } from '../types/restoration';

export const DAILY_FREE_LIMIT = 3;
const STORAGE_KEY = 'ai_restaurator_daily_quota_v1';

interface StoredQuotaRecord {
  dateKey: string;
  used: number;
}

/**
 * Apstraktni interfejs za praćenje dnevnog limita obrada.
 *
 * Podrazumevana implementacija koristi localStorage u pregledaču.
 * Za produkcijsku zaštitu na nivou servera, implementirajte ovaj interfejs
 * pozivima ka backend ruti (npr. Redis INCR sa ključem `quota:{ip}:{YYYY-MM-DD}`
 * i EXPIREAT na ponoć) i zamenite izvezenu instancu `quotaService` ispod.
 */
export interface QuotaProvider {
  getStatus(): Promise<QuotaStatus>;
  consumeOne(): Promise<QuotaStatus>;
}

function getLocalDateKey(now = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getNextMidnight(now = new Date()): Date {
  const next = new Date(now);
  next.setHours(24, 0, 0, 0);
  return next;
}

function formatResetCountdown(now: Date, nextMidnight: Date): string {
  const diffMs = Math.max(0, nextMidnight.getTime() - now.getTime());
  const totalMinutes = Math.ceil(diffMs / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (hours === 0) {
    return `Sutra u 00:00 (za ${minutes} min)`;
  }
  if (minutes === 0) {
    return `Sutra u 00:00 (za ${hours} h)`;
  }
  return `Sutra u 00:00 (za ${hours} h ${minutes} min)`;
}

function buildStatus(used: number, now = new Date()): QuotaStatus {
  const dateKey = getLocalDateKey(now);
  const clampedUsed = Math.min(DAILY_FREE_LIMIT, Math.max(0, used));
  const nextMidnight = getNextMidnight(now);

  return {
    limit: DAILY_FREE_LIMIT,
    used: clampedUsed,
    remaining: Math.max(0, DAILY_FREE_LIMIT - clampedUsed),
    dateKey,
    resetsAtIso: nextMidnight.toISOString(),
    resetsAtLabel: formatResetCountdown(now, nextMidnight),
  };
}

export class LocalStorageQuotaProvider implements QuotaProvider {
  private memoryFallback: StoredQuotaRecord | null = null;

  private readRecord(todayKey: string): StoredQuotaRecord {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return { dateKey: todayKey, used: 0 };
      }
      const parsed = JSON.parse(raw) as Partial<StoredQuotaRecord>;
      if (
        typeof parsed.dateKey === 'string' &&
        parsed.dateKey === todayKey &&
        typeof parsed.used === 'number' &&
        Number.isFinite(parsed.used)
      ) {
        return { dateKey: todayKey, used: Math.max(0, Math.floor(parsed.used)) };
      }
      // Novi dan: automatsko resetovanje brojača
      return { dateKey: todayKey, used: 0 };
    } catch {
      if (this.memoryFallback && this.memoryFallback.dateKey === todayKey) {
        return this.memoryFallback;
      }
      return { dateKey: todayKey, used: 0 };
    }
  }

  private writeRecord(record: StoredQuotaRecord): void {
    this.memoryFallback = record;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(record));
    } catch {
      // Ignoriši ako je localStorage blokiran (npr. privatni režim)
    }
  }

  async getStatus(): Promise<QuotaStatus> {
    const now = new Date();
    const todayKey = getLocalDateKey(now);
    const record = this.readRecord(todayKey);
    return buildStatus(record.used, now);
  }

  async consumeOne(): Promise<QuotaStatus> {
    const now = new Date();
    const todayKey = getLocalDateKey(now);
    const record = this.readRecord(todayKey);

    if (record.used >= DAILY_FREE_LIMIT) {
      throw new RestorationError(
        'QUOTA_EXCEEDED',
        `Iskoristili ste sve ${DAILY_FREE_LIMIT} besplatne obrade za danas. Limit se obnavlja sutra u 00:00.`
      );
    }

    const updated: StoredQuotaRecord = {
      dateKey: todayKey,
      used: record.used + 1,
    };
    this.writeRecord(updated);
    return buildStatus(updated.used, now);
  }
}

/**
 * Primer za buduće povezivanje sa serverom / Redis brojačem:
 *
 * export class ServerRedisQuotaProvider implements QuotaProvider {
 *   async getStatus(): Promise<QuotaStatus> {
 *     const res = await fetch('/api/quota');
 *     if (!res.ok) throw new Error('Neuspešno učitavanje kvote');
 *     return res.json();
 *   }
 *   async consumeOne(): Promise<QuotaStatus> {
 *     const res = await fetch('/api/quota/consume', { method: 'POST' });
 *     if (res.status === 429) throw new RestorationError('QUOTA_EXCEEDED', '...');
 *     return res.json();
 *   }
 * }
 */
export const quotaService: QuotaProvider = new LocalStorageQuotaProvider();
