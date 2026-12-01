const HF_ROUTER_BASE = 'https://router.huggingface.co/hf-inference/models';
const DEFAULT_RESTORE_MODEL =
  process.env.HUGGINGFACE_MODEL?.trim() ||
  'caidas/swin2SR-realworld-sr-x4-64-bsrgan-psnr';
const FALLBACK_MODELS = [
  'caidas/swin2SR-classical-sr-x2-64',
  'caidas/swin2SR-lightweight-x2-64',
];

type RestorationMode = 'restore_only' | 'restore_colorize' | 'sharpen_only';

const ALLOWED_MODES = new Set<RestorationMode>([
  'restore_only',
  'restore_colorize',
  'sharpen_only',
]);

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

class HfHttpError extends Error {
  public readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'HfHttpError';
    this.status = status;
  }
}

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

async function callHuggingFaceModel(
  modelId: string,
  apiKey: string,
  imageBuffer: Buffer,
  mimeType: string
): Promise<{ base64: string; mimeType: string; model: string }> {
  const endpoint = `${HF_ROUTER_BASE}/${modelId}`;

  for (let attempt = 0; attempt < 2; attempt++) {
    const hfRes = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': mimeType,
        'x-wait-for-model': 'true',
      },
      body: new Uint8Array(imageBuffer),
    });

    const contentType = (hfRes.headers.get('content-type') || '').toLowerCase();

    if (hfRes.ok && contentType.startsWith('image/')) {
      const arrayBuf = await hfRes.arrayBuffer();
      return {
        base64: Buffer.from(arrayBuf).toString('base64'),
        mimeType: contentType.split(';')[0].trim() || 'image/png',
        model: modelId,
      };
    }

    if (hfRes.ok && contentType.includes('application/json')) {
      const jsonData = (await hfRes.json().catch(() => null)) as
        | { image?: string; error?: string }
        | Array<{ image?: string }>
        | null;
      const firstImage = Array.isArray(jsonData)
        ? jsonData[0]?.image
        : jsonData?.image;

      if (typeof firstImage === 'string' && firstImage.length > 32) {
        const clean = firstImage.replace(
          /^data:image\/[a-zA-Z0-9+.-]+;base64,/,
          ''
        );
        return {
          base64: clean,
          mimeType: 'image/png',
          model: modelId,
        };
      }
    }

    const rawErrorText = await hfRes.text().catch(() => '');
    let parsedError: { error?: string; estimated_time?: number } | null = null;
    try {
      parsedError = rawErrorText ? JSON.parse(rawErrorText) : null;
    } catch {
      parsedError = null;
    }
    const errorMsg =
      parsedError?.error ||
      rawErrorText.trim() ||
      `Hugging Face API greška (HTTP ${hfRes.status})`;

    if (hfRes.status === 503 && attempt === 0) {
      const waitMs = Math.min(
        12_000,
        Math.max(2500, Math.round((parsedError?.estimated_time || 5) * 1000))
      );
      await new Promise((resolve) => setTimeout(resolve, waitMs));
      continue;
    }

    throw new HfHttpError(hfRes.status, errorMsg);
  }

  throw new HfHttpError(
    503,
    'Hugging Face model se trenutno učitava. Pokušajte ponovo za nekoliko sekundi.'
  );
}

async function restoreWithHuggingFace(
  apiKey: string,
  imageBase64: string,
  mimeType: string
): Promise<{ base64: string; mimeType: string; model: string }> {
  const imageBuffer = Buffer.from(imageBase64, 'base64');
  const candidateModels = process.env.HUGGINGFACE_MODEL?.trim()
    ? [DEFAULT_RESTORE_MODEL]
    : [DEFAULT_RESTORE_MODEL, ...FALLBACK_MODELS];

  let lastError: unknown;

  for (const modelId of candidateModels) {
    try {
      return await callHuggingFaceModel(modelId, apiKey, imageBuffer, mimeType);
    } catch (err) {
      lastError = err;
      const isModelUnavailable =
        err instanceof HfHttpError &&
        (err.status === 404 || err.status === 410 || err.status === 422);

      if (!isModelUnavailable) {
        throw err;
      }
    }
  }

  throw lastError;
}

export async function POST(request: Request): Promise<Response> {
  try {
    const apiKey = process.env.HUGGINGFACE_API_KEY?.trim();
    if (!apiKey) {
      return jsonResponse(
        {
          code: 'CONFIG_ERROR',
          error:
            'Server nema podešen HUGGINGFACE_API_KEY. Dodajte vaš Hugging Face token u Vercel Environment Variables podešavanjima.',
        },
        500
      );
    }

    const body = (await request.json().catch(() => null)) as {
      imageBase64?: unknown;
      mimeType?: unknown;
      mode?: unknown;
    } | null;

    if (!body) {
      return jsonResponse(
        { code: 'INVALID_FILE', error: 'Neispravan zahtev.' },
        400
      );
    }

    const imageBase64 =
      typeof body.imageBase64 === 'string'
        ? body.imageBase64.replace(
            /^data:image\/[a-zA-Z0-9+.-]+;base64,/,
            ''
          )
        : '';
    const mimeType =
      typeof body.mimeType === 'string'
        ? body.mimeType.toLowerCase()
        : 'image/jpeg';
    const mode = body.mode as RestorationMode;

    if (!imageBase64 || imageBase64.length < 32) {
      return jsonResponse(
        {
          code: 'INVALID_FILE',
          error: 'Nedostaje ispravna fotografija za obradu.',
        },
        400
      );
    }

    if (!ALLOWED_MIME_TYPES.has(mimeType)) {
      return jsonResponse(
        {
          code: 'INVALID_FILE',
          error: 'Podržani formati su JPG, PNG i WEBP.',
        },
        400
      );
    }

    if (!ALLOWED_MODES.has(mode)) {
      return jsonResponse(
        {
          code: 'INVALID_MODE',
          error: 'Izabrani režim restauracije nije prepoznat.',
        },
        400
      );
    }

    const restored = await restoreWithHuggingFace(
      apiKey,
      imageBase64,
      mimeType
    );

    return jsonResponse({
      restoredImageBase64: restored.base64,
      mimeType: restored.mimeType,
      model: restored.model,
    });
  } catch (error) {
    if (error instanceof HfHttpError) {
      if (error.status === 401 || error.status === 403) {
        return jsonResponse(
          {
            code: 'AUTH_ERROR',
            error: `HUGGINGFACE_API_KEY greška (${error.status}): ${error.message}`,
          },
          403
        );
      }

      if (error.status === 429) {
        return jsonResponse(
          {
            code: 'QUOTA_EXCEEDED',
            error: `Hugging Face kvota je iscrpljena (429): ${error.message}`,
          },
          429
        );
      }

      return jsonResponse(
        {
          code: 'PROCESSING_FAILED',
          error: `Hugging Face API greška (${error.status}): ${error.message}`,
        },
        error.status >= 400 && error.status < 600 ? error.status : 502
      );
    }

    const rawMsg =
      error instanceof Error ? error.message : 'Nepoznata greška servera.';
    console.error('[api/restore] Hugging Face API error:', error);
    return jsonResponse(
      {
        code: 'PROCESSING_FAILED',
        error: `Greška pri obradi slike: ${rawMsg}`,
      },
      502
    );
  }
}
