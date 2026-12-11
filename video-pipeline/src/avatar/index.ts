import type { Dialect, LessonScript } from '../types';

/**
 * Optional talking-teacher avatar (phase 3 of the academy plan).
 *
 * A provider turns a short narration (the title scene and the closing summary are the usual choices) into a
 * talking-head clip. The renderer can then show that clip picture-in-picture on those scenes. Avatars cost far more
 * per minute than TTS, so the plan uses them only for the intro / outro, never for the whole lesson.
 */
export interface AvatarClip {
  /** Absolute path of the downloaded clip (MP4 with alpha or a plain background). */
  file: string;
  seconds: number;
}

export interface AvatarProvider {
  readonly name: string;
  /** Produces a talking-head clip for `text`, or null when the provider decides not to (e.g. budget). */
  createClip(text: string, dialect: Dialect, outPath: string): Promise<AvatarClip | null>;
}

/**
 * HeyGen stub. To implement:
 *  1. POST https://api.heygen.com/v2/video/generate with { video_inputs: [{ character: { type: "avatar", avatar_id },
 *     voice: { type: "text", input_text, voice_id } }], dimension } and header X-Api-Key.
 *  2. Poll GET /v1/video_status.get?video_id=... until status "completed", then download video_url to outPath.
 * Env: HEYGEN_API_KEY, HEYGEN_AVATAR_ID, HEYGEN_VOICE_EGYPTIAN / _SAUDI / _MSA / _ENGLISH.
 */
export class HeyGenAvatar implements AvatarProvider {
  readonly name = 'heygen';
  async createClip(): Promise<AvatarClip | null> {
    throw new Error('HeyGen avatar is not implemented yet (see src/avatar/index.ts for the integration steps)');
  }
}

/** Default: no avatar. */
export class NoAvatar implements AvatarProvider {
  readonly name = 'none';
  async createClip(): Promise<AvatarClip | null> {
    return null;
  }
}

export function createAvatar(name = process.env.AVATAR_PROVIDER): AvatarProvider {
  return name === 'heygen' ? new HeyGenAvatar() : new NoAvatar();
}

/** Which scenes get an avatar clip when a provider is enabled. */
export function avatarSceneIndexes(script: LessonScript): number[] {
  const idx: number[] = [];
  const first = script.scenes.findIndex((s) => s.type === 'title');
  const last = script.scenes.map((s) => s.type).lastIndexOf('summary');
  if (first >= 0) idx.push(first);
  if (last >= 0 && last !== first) idx.push(last);
  return idx;
}
