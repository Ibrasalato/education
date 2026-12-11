/** Minimal --flag value / --flag parser (no dependency). */
export function parseArgs(argv: string[]): Record<string, string | boolean> {
  const out: Record<string, string | boolean> = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) continue;
    const [key, inline] = a.slice(2).split('=', 2);
    if (inline !== undefined) out[key] = inline;
    else if (argv[i + 1] && !argv[i + 1].startsWith('--')) out[key] = argv[++i];
    else out[key] = true;
  }
  return out;
}

/** Loads ./.env when present (Node's built-in loader; real environment variables win). */
export function loadDotEnv(file = '.env'): void {
  try {
    const before = { ...process.env };
    process.loadEnvFile(file);
    Object.assign(process.env, before);
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e;
  }
}
