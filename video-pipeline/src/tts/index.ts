import { AzureTts } from './azure';
import { ElevenLabsTts } from './elevenlabs';
import { SilentTts } from './silent';
import type { TtsProvider } from './types';

export type { TtsProvider, TtsResult } from './types';

/**
 * Picks the TTS provider: TTS_PROVIDER=elevenlabs|azure|silent, or the first one whose key is configured
 * (ElevenLabs, then Azure), falling back to silent.
 */
export function createTts(name = process.env.TTS_PROVIDER): TtsProvider {
  switch ((name || '').toLowerCase()) {
    case 'elevenlabs':
      return new ElevenLabsTts();
    case 'azure':
      return new AzureTts();
    case 'silent':
      return new SilentTts();
    case '':
      if (process.env.ELEVENLABS_API_KEY) return new ElevenLabsTts();
      if (process.env.AZURE_SPEECH_KEY && process.env.AZURE_SPEECH_REGION) return new AzureTts();
      return new SilentTts();
    default:
      throw new Error(`Unknown TTS_PROVIDER "${name}" (use elevenlabs, azure or silent)`);
  }
}
