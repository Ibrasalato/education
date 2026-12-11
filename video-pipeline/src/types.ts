// Shared types between the Node pipeline and the Remotion composition.
// Mirrors "Lesson video script (LessonScript JSON)" in docs/LEARN_API.md.

export type Dialect = 'Egyptian' | 'Saudi' | 'Msa' | 'English';
export type Country = 'EG' | 'SA';

export interface MathStep {
  math: string;
  note?: string;
}

interface SceneBase {
  narration: string;
}

export interface TitleScene extends SceneBase {
  type: 'title';
  title: string;
  subtitle?: string;
}

export interface ObjectivesScene extends SceneBase {
  type: 'objectives';
  items: string[];
}

export interface ExplainScene extends SceneBase {
  type: 'explain';
  heading: string;
  bullets: string[];
  highlight?: string;
}

export interface StepsScene extends SceneBase {
  type: 'steps';
  heading: string;
  steps: MathStep[];
}

export interface ExampleScene extends SceneBase {
  type: 'example';
  problem: string;
  steps: MathStep[];
  answer: string;
}

export interface GraphScene extends SceneBase {
  type: 'graph';
  heading: string;
  fn: string;
  xRange: [number, number];
  points?: [number, number][];
}

export interface QuizScene extends SceneBase {
  type: 'quiz';
  question: string;
  options: string[];
  correctIndex: number;
  explanation?: string;
}

export interface SummaryScene extends SceneBase {
  type: 'summary';
  items: string[];
}

export type Scene =
  | TitleScene
  | ObjectivesScene
  | ExplainScene
  | StepsScene
  | ExampleScene
  | GraphScene
  | QuizScene
  | SummaryScene;

export type SceneType = Scene['type'];

export interface LessonScript {
  version: 1;
  lessonTitle: string;
  subject?: string;
  grade?: string;
  country?: Country;
  dialect: Dialect;
  direction?: 'rtl' | 'ltr';
  theme?: { primary?: string; accent?: string };
  scenes: Scene[];
}

/** One caption cue, in seconds from the start of the video. */
export interface CaptionCue {
  start: number;
  end: number;
  text: string;
}

/** Timing of one scene, computed by the pipeline from the narration audio. */
export interface SceneTiming {
  startFrame: number;
  durationInFrames: number;
  /** Seconds of narration audio (or the estimate when there is no audio). */
  narrationSeconds: number;
  /** Seconds the quiz waits for the student before revealing (quiz scenes only). */
  thinkSeconds?: number;
  /** File name inside the render's public dir, played with staticFile(); absent with silent TTS. */
  audio?: string;
  /** Caption cues for this scene, relative to the scene start (seconds). */
  cues: CaptionCue[];
}

/** Input props of the `Lesson` composition. */
export interface LessonProps {
  script: LessonScript;
  timings: SceneTiming[];
  fps: number;
  width: number;
  height: number;
  /** Burn the current narration sentence on screen (on by default: helps accessibility and silent previews). */
  showSubtitles: boolean;
  /** Brand name shown in the chrome. */
  brand: string;
  [key: string]: unknown;
}
