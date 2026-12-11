import { writeFile } from 'node:fs/promises';
import type { Dialect } from '../types';
import { ensureOk, probeDuration, withRetry } from '../media';
import type { TtsProvider, TtsResult } from './types';

/**
 * ElevenLabs text-to-speech (multilingual model, natural Arabic dialects with a suitable voice).
 * Env: ELEVENLABS_API_KEY, ELEVENLABS_VOICE_EGYPTIAN / _SAUDI / _MSA / _ENGLISH (voice ids from your voice library),
 *      ELEVENLABS_MODEL (default eleven_multilingual_v2).
 */
export class ElevenLabsTts implements TtsProvider {
  readonly name = 'elevenlabs';
  constructor(
    private readonly apiKey = process.env.ELEVENLABS_API_KEY ?? '',
    private readonly model = process.env.ELEVENLABS_MODEL || 'eleven_multilingual_v2',
  ) {
    if (!apiKey) throw new Error('ELEVENLABS_API_KEY is not set');
  }

  private voiceFor(dialect: Dialect): string {
    const key = `ELEVENLABS_VOICE_${dialect.toUpperCase()}`;
    const voice = process.env[key] || process.env.ELEVENLABS_VOICE_DEFAULT;
    if (!voice) throw new Error(`Set ${key} (or ELEVENLABS_VOICE_DEFAULT) to an ElevenLabs voice id`);
    return voice;
  }

  async synthesize(text: string, dialect: Dialect, outPath: string): Promise<TtsResult> {
    const voice = this.voiceFor(dialect);
    const audio = await withRetry('elevenlabs', async () => {
      const res = await fetch(
        `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voice)}?output_format=mp3_44100_128`,
        {
          method: 'POST',
          headers: { 'xi-api-key': this.apiKey, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
          body: JSON.stringify({
            text,
            model_id: this.model,
            voice_settings: { stability: 0.5, similarity_boost: 0.8, style: 0.2, use_speaker_boost: true },
          }),
        },
      );
      await ensureOk(res, 'ElevenLabs');
      return Buffer.from(await res.arrayBuffer());
    });
    await writeFile(outPath, audio);
    return { seconds: await probeDuration(outPath), file: outPath };
  }
}
