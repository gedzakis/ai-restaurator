export type RestorationMode =
  | 'restore_only'
  | 'restore_colorize'
  | 'sharpen_only';

export interface RestorationModeOption {
  id: RestorationMode;
  title: string;
  description: string;
}

export const RESTORATION_MODES: RestorationModeOption[] = [
  {
    id: 'restore_only',
    title: 'Samo restauracija',
    description:
      'Uklanja ogrebotine, pukotine, mrlje i mutnoću uz čuvanje originalnog tona ili crno-belog izgleda.',
  },
  {
    id: 'restore_colorize',
    title: 'Restauracija + boje',
    description:
      'Čisti oštećenja, izoštrava detalje i dodaje umereno, prirodno kolorisanje.',
  },
  {
    id: 'sharpen_only',
    title: 'Samo oštrina',
    description:
      'Izoštrava detalje i smanjuje šum na blago zamućenim ili zrnastim novijim fotografijama.',
  },
];

export interface PreparedImage {
  dataUrl: string;
  blob: Blob;
  mimeType: string;
  fileName: string;
  originalWidth: number;
  originalHeight: number;
  preparedWidth: number;
  preparedHeight: number;
  originalSizeBytes: number;
  preparedSizeBytes: number;
  wasResized: boolean;
}

export interface RestoreImageRequest {
  imageDataUrl: string;
  blob?: Blob;
  mimeType: string;
  mode: RestorationMode;
  note?: string;
  width: number;
  height: number;
  onStageChange?: (stageText: string) => void;
}

export interface RestoreImageResult {
  restoredDataUrl: string;
  mimeType: string;
  engine: 'huggingface-inference';
  model?: string;
  processingTimeMs: number;
}

export type RestorationErrorCode =
  | 'INVALID_FILE'
  | 'FILE_TOO_LARGE'
  | 'QUOTA_EXCEEDED'
  | 'NETWORK_ERROR'
  | 'PROCESSING_FAILED';

export class RestorationError extends Error {
  public readonly code: RestorationErrorCode;

  constructor(code: RestorationErrorCode, message: string) {
    super(message);
    this.name = 'RestorationError';
    this.code = code;
  }
}

export interface QuotaStatus {
  limit: number;
  used: number;
  remaining: number;
  dateKey: string;
  resetsAtIso: string;
  resetsAtLabel: string;
}

export interface RelatedTool {
  id: string;
  name: string;
  category: string;
  description: string;
  url: string;
}
