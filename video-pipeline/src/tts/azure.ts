import { writeFile } from 'node:fs/promises';
import type { Dialect } from '../types';
import { ensureOk, probeDuration, withRetry } from '../media';
import type { TtsProvider, TtsResult } from './types';

const DEFAULT_VOICES: Record<Dialect, string> = {
  Egyptian: 'ar-EG-SalmaNeural',
  Saudi: 'ar-SA-ZariyahNeural',
  Msa: 'ar-SA-HamedNeural',
  English: 'en-US-JennyNeural',
};

const escapeXml = (s: string) =>
  s.replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[c]!);

/**
 * Azure AI Speech neural voices (ar-EG, ar-SA, ...).
 * Env: AZURE_SPEECH_KEY, AZURE_SPEECH_REGION, optional AZURE_TTS_VOICE_EGYPTIAN / _SAUDI / _MSA / _ENGLISH,
 *      AZURE_TTS_RATE (e.g. "-5%" for a calmer teaching pace; default "-4%").
 */
export class AzureTts implements TtsProvider {
  readonly name = 'azure';
  constructor(
    private readonly key = process.env.AZURE_SPEECH_KEY ?? '',
    private readonly region = process.env.AZURE_SPEECH_REGION ?? '',
  ) {
    if (!key || !region) throw new Error('AZURE_SPEECH_KEY and AZURE_SPEECH_REGION are required');
  }

  voiceFor(dialect: Dialect): string {
    return process.env[`AZURE_TTS_VOICE_${dialect.toUpperCase()}`] || DEFAULT_VOICES[dialect];
  }

  ssml(text: string, dialect: Dialect): string {
    const voice = this.voiceFor(dialect);
    const lang = voice.split('-').slice(0, 2).join('-');
    const rate = process.env.AZURE_TTS_RATE || '-4%';
    return (
      `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="${lang}">` +
      `<voice name="${escapeXml(voice)}"><prosody rate="${escapeXml(rate)}">${escapeXml(text)}</prosody></voice></speak>`
    );
  }

  async synthesize(text: string, dialect: Dialect, outPath: string): Promise<TtsResult> {
    const body = this.ssml(text, dialect);
    const audio = await withRetry('azure-tts', async () => {
      const res = await fetch(`https://${this.region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
        method: 'POST',
        headers: {
          'Ocp-Apim-Subscription-Key': this.key,
          'Content-Type': 'application/ssml+xml',
          'X-Microsoft-OutputFormat': 'audio-24khz-96kbitrate-mono-mp3',
          'User-Agent': 'classti-learn-video-pipeline',
        },
        body,
      });
      await ensureOk(res, 'Azure TTS');
      return Buffer.from(await res.arrayBuffer());
    });
    await writeFile(outPath, audio);
    return { seconds: await probeDuration(outPath), file: outPath };
  }
}
