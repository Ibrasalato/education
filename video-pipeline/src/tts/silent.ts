import { estimateSpeechSeconds } from '../timeline';
import type { TtsProvider, TtsResult } from './types';

/** No audio: estimates how long the narration would take (preview renders, or when no TTS key is configured). */
export class SilentTts implements TtsProvider {
  readonly name = 'silent';
  async synthesize(text: string): Promise<TtsResult> {
    return { seconds: estimateSpeechSeconds(text) };
  }
}
