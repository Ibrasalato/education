import type { Dialect } from '../types';

export interface TtsResult {
  /** Length of the narration in seconds (measured from the audio, or estimated). */
  seconds: number;
  /** Absolute path of the written audio file; absent for the silent provider. */
  file?: string;
}

export interface TtsProvider {
  readonly name: string;
  /** Speaks `text` in `dialect`. Providers that produce audio write it to `outPath` (an .mp3 path). */
  synthesize(text: string, dialect: Dialect, outPath: string): Promise<TtsResult>;
}
