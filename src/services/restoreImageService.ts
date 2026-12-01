import {
  RestorationError,
  type RestoreImageRequest,
  type RestoreImageResult,
} from '../types/restoration';

const RESTORE_API_URL = '/api/restore';

/**
 * Poziva serversku rutu /api/restore koja koristi besplatni
 * Hugging Face Inference API preko process.env.HUGGINGFACE_API_KEY.
 */
export async function restoreImage(
  request: RestoreImageRequest
): Promise<RestoreImageResult> {
  if (!request.imageDataUrl) {
    throw new RestorationError(
      'INVALID_FILE',
      'Nema izabrane fotografije za obradu.'
    );
  }

  const startedAt = performance.now();

  request.onStageChange?.('Analiziram fotografiju...');

  const stageTimer1 = window.setTimeout(() => {
    request.onStageChange?.(
      request.mode === 'restore_colorize'
        ? 'Uklanjam oštećenja i poboljšavam tonove...'
        : request.mode === 'sharpen_only'
          ? 'Izoštravam detalje i smanjujem šum...'
          : 'Uklanjam oštećenja i poboljšavam oštrinu...'
    );
  }, 1600);

  const stageTimer2 = window.setTimeout(() => {
    request.onStageChange?.('Obrada na AI modelu je u toku...');
  }, 6000);

  const base64Data = request.imageDataUrl.includes(',')
    ? request.imageDataUrl.split(',')[1]
    : request.imageDataUrl;

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 90_000);

  try {
    const response = await fetch(RESTORE_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      signal: controller.signal,
      body: JSON.stringify({
        imageBase64: base64Data,
        mimeType: request.mimeType,
        mode: request.mode,
        note: request.note?.trim() || undefined,
      }),
    });

    const rawText = await response.text();
    let payload: {
      restoredImageBase64?: string;
      mimeType?: string;
      model?: string;
      error?: string;
      code?: string;
    } | null = null;

    if (rawText) {
      try {
        payload = JSON.parse(rawText);
      } catch {
        payload = null;
      }
    }

    if (!response.ok) {
      const serverMessage =
        payload?.error ||
        rawText.trim() ||
        `Server je vratio grešku (HTTP ${response.status}).`;

      if (response.status === 429) {
        throw new RestorationError('QUOTA_EXCEEDED', serverMessage);
      }

      if (response.status === 400) {
        throw new RestorationError('INVALID_FILE', serverMessage);
      }

      throw new RestorationError('PROCESSING_FAILED', serverMessage);
    }

    const outputMime = payload?.mimeType || 'image/png';
    const restoredDataUrl = payload?.restoredImageBase64
      ? `data:${outputMime};base64,${payload.restoredImageBase64}`
      : '';

    if (!restoredDataUrl) {
      throw new RestorationError(
        'PROCESSING_FAILED',
        payload?.error ||
          'AI servis nije vratio obrađenu fotografiju. Pokušajte ponovo.'
      );
    }

    return {
      restoredDataUrl,
      mimeType: outputMime,
      engine: 'huggingface-inference',
      model: payload?.model,
      processingTimeMs: Math.round(performance.now() - startedAt),
    };
  } catch (err) {
    if (err instanceof RestorationError) {
      throw err;
    }
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new RestorationError(
        'NETWORK_ERROR',
        'Obrada je trajala predugo i veza je prekinuta. Pokušajte ponovo.'
      );
    }
    const detail = err instanceof Error ? err.message : String(err);
    throw new RestorationError(
      'NETWORK_ERROR',
      `Greška prilikom povezivanja sa serverom: ${detail}`
    );
  } finally {
    window.clearTimeout(stageTimer1);
    window.clearTimeout(stageTimer2);
    window.clearTimeout(timeoutId);
  }
}
