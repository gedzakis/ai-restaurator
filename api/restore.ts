import { GoogleGenAI, type GenerateContentResponse } from '@google/genai';

const GEMINI_MODEL = 'gemini-2.5-flash-image';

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

function buildRestorationPrompt(mode: RestorationMode, note?: string): string {
  const basePrompt =
    mode === 'restore_only'
      ? 'Restore this old photograph to clear archival studio quality. Carefully remove scratches, dust specks, paper creases, tears, stains, and blur while strictly preserving the original monochrome, black-and-white, sepia, or vintage tonal palette without adding new colors. Keep every person’s exact facial features, proportions, expression, clothing details, and identity completely faithful to the original photograph. Return only the restored photograph.'
      : mode === 'restore_colorize'
        ? 'Restore and naturally colorize this photograph. Remove all scratches, dust specks, creases, stains, and blur, sharpen fine facial and environmental details, and apply restrained, realistic, historically natural colors (natural skin tones, realistic hair, clothing, architecture, sky, and foliage). Strictly preserve every person’s exact facial features, expression, and identity without changing who they are. Return only the restored and colorized photograph.'
        : 'Enhance sharpness, clarity, and fine detail on this slightly blurry or grainy photograph while gently reducing digital noise and compression artifacts. Strictly preserve the original colors, lighting, mood, and every person’s exact facial features and identity. Return only the enhanced photograph.';

  const trimmedNote = typeof note === 'string' ? note.trim().slice(0, 200) : '';
  return trimmedNote
    ? `${basePrompt} Additional user instruction: ${trimmedNote}`
    : basePrompt;
}

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function extractImagePart(response: GenerateContentResponse): {
  data: string;
  mimeType: string;
} | null {
  const parts = response.candidates?.[0]?.content?.parts ?? [];
  for (const part of parts) {
    if (part.inlineData?.data) {
      return {
        data: part.inlineData.data,
        mimeType: part.inlineData.mimeType || 'image/png',
      };
    }
  }
  return null;
}

export async function POST(request: Request): Promise<Response> {
  try {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return jsonResponse(
        {
          code: 'CONFIG_ERROR',
          error:
            'Server nema podešen GEMINI_API_KEY. Dodajte ključ u Environment Variables podešavanjima.',
        },
        500
      );
    }

    const body = (await request.json().catch(() => null)) as {
      imageBase64?: unknown;
      mimeType?: unknown;
      mode?: unknown;
      note?: unknown;
    } | null;

    if (!body) {
      return jsonResponse(
        { code: 'INVALID_FILE', error: 'Neispravan zahtev.' },
        400
      );
    }

    const imageBase64 =
      typeof body.imageBase64 === 'string'
        ? body.imageBase64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '')
        : '';
    const mimeType =
      typeof body.mimeType === 'string'
        ? body.mimeType.toLowerCase()
        : 'image/jpeg';
    const mode = body.mode as RestorationMode;
    const note = typeof body.note === 'string' ? body.note : undefined;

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

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const prompt = buildRestorationPrompt(mode, note);
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: {
        parts: [
          {
            inlineData: {
              data: imageBase64,
              mimeType,
            },
          },
          {
            text: prompt,
          },
        ],
      },
    });

    const restoredImage = extractImagePart(response);
    if (!restoredImage) {
      const blockReason = response.candidates?.[0]?.finishReason;
      return jsonResponse(
        {
          code: 'PROCESSING_FAILED',
          error:
            blockReason === 'SAFETY'
              ? 'AI model nije mogao da obradi ovu fotografiju zbog bezbednosnih pravila. Pokušajte sa drugom slikom.'
              : 'Gemini model nije vratio obrađenu sliku. Pokušajte ponovo.',
        },
        422
      );
    }

    return jsonResponse({
      restoredImageBase64: restoredImage.data,
      mimeType: restoredImage.mimeType,
      model: GEMINI_MODEL,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);

    if (
      message.includes('429') ||
      message.includes('RESOURCE_EXHAUSTED') ||
      message.includes('quota')
    ) {
      return jsonResponse(
        {
          code: 'QUOTA_EXCEEDED',
          error:
            'API kvota za Gemini je trenutno iscrpljena. Pokušajte ponovo za nekoliko trenutaka.',
        },
        429
      );
    }

    if (
      message.includes('403') ||
      message.includes('401') ||
      message.includes('API_KEY_INVALID') ||
      message.includes('PERMISSION_DENIED')
    ) {
      return jsonResponse(
        {
          code: 'AUTH_ERROR',
          error:
            'GEMINI_API_KEY nije važeći ili nema dozvolu za model gemini-2.5-flash-image.',
        },
        403
      );
    }

    return jsonResponse(
      {
        code: 'PROCESSING_FAILED',
        error:
          'Obrada preko Gemini API-ja trenutno nije uspela. Pokušajte ponovo za par trenutaka.',
      },
      502
    );
  }
}
