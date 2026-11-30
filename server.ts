import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, type GenerateContentResponse } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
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

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('MISSING_API_KEY');
  }

  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function generateWithRetry(
  ai: GoogleGenAI,
  imageBase64: string,
  mimeType: string,
  prompt: string
): Promise<GenerateContentResponse> {
  let lastError: unknown;

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      return await ai.models.generateContent({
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
    } catch (error) {
      lastError = error;
      const msg = error instanceof Error ? error.message : String(error);
      const isTransient =
        msg.includes('503') ||
        msg.includes('500') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('ETIMEDOUT');

      if (!isTransient || attempt === 1) {
        throw error;
      }

      await new Promise((resolve) => setTimeout(resolve, 1000 * (attempt + 1)));
    }
  }

  throw lastError;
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

async function startServer() {
  const app = express();

  app.use(express.json({ limit: '25mb' }));

  app.post('/api/restore', async (req: Request, res: Response) => {
    try {
      const body = req.body as {
        imageBase64?: unknown;
        mimeType?: unknown;
        mode?: unknown;
        note?: unknown;
      };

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
        res.status(400).json({
          code: 'INVALID_FILE',
          error: 'Nedostaje ispravna fotografija za obradu.',
        });
        return;
      }

      if (!ALLOWED_MIME_TYPES.has(mimeType)) {
        res.status(400).json({
          code: 'INVALID_FILE',
          error: 'Podržani formati su JPG, PNG i WEBP.',
        });
        return;
      }

      if (!ALLOWED_MODES.has(mode)) {
        res.status(400).json({
          code: 'INVALID_MODE',
          error: 'Izabrani režim restauracije nije prepoznat.',
        });
        return;
      }

      const ai = getGeminiClient();
      const prompt = buildRestorationPrompt(mode, note);
      const response = await generateWithRetry(ai, imageBase64, mimeType, prompt);
      const restoredImage = extractImagePart(response);

      if (!restoredImage) {
        const blockReason = response.candidates?.[0]?.finishReason;
        res.status(422).json({
          code: 'PROCESSING_FAILED',
          error:
            blockReason === 'SAFETY'
              ? 'AI model nije mogao da obradi ovu fotografiju zbog bezbednosnih pravila. Pokušajte sa drugom slikom.'
              : 'Gemini model nije vratio obrađenu sliku. Pokušajte ponovo.',
        });
        return;
      }

      res.json({
        restoredImageBase64: restoredImage.data,
        mimeType: restoredImage.mimeType,
        model: GEMINI_MODEL,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);

      if (message === 'MISSING_API_KEY') {
        res.status(500).json({
          code: 'CONFIG_ERROR',
          error:
            'Server nema podešen GEMINI_API_KEY. Dodajte ključ u Settings > Secrets panelu.',
        });
        return;
      }

      if (
        message.includes('429') ||
        message.includes('RESOURCE_EXHAUSTED') ||
        message.includes('quota')
      ) {
        res.status(429).json({
          code: 'QUOTA_EXCEEDED',
          error:
            'API kvota za Gemini je trenutno iscrpljena. Pokušajte ponovo za nekoliko trenutaka ili proverite kvotu ključa.',
        });
        return;
      }

      if (
        message.includes('403') ||
        message.includes('401') ||
        message.includes('API_KEY_INVALID') ||
        message.includes('PERMISSION_DENIED')
      ) {
        res.status(403).json({
          code: 'AUTH_ERROR',
          error:
            'GEMINI_API_KEY nije važeći ili nema dozvolu za model gemini-2.5-flash-image. Proverite ključ u Settings > Secrets.',
        });
        return;
      }

      if (message.includes('404') || message.includes('NOT_FOUND')) {
        res.status(404).json({
          code: 'MODEL_NOT_FOUND',
          error:
            'Model gemini-2.5-flash-image trenutno nije dostupan za ovaj API ključ.',
        });
        return;
      }

      console.error('[api/restore] Gemini API error:', error);
      res.status(502).json({
        code: 'PROCESSING_FAILED',
        error:
          'Obrada preko Gemini API-ja trenutno nije uspela. Pokušajte ponovo za par trenutaka.',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AI Restaurator server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
