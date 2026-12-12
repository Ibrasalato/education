#!/usr/bin/env node
// Imports the curriculum outlines (curricula/*.md) into «أكاديمية كلاستي الذكية» through the content API
// (api/LearnAdmin, SuperAdmin only). For every track of the files:
//   1. find the track on the server (country + stage + grade + subjectKey + term), or create it as a Draft;
//   2. POST tracks/{id}/outline { units, merge: true } — units / lessons with the same (normalized) title are kept,
//      only new ones are added, so running it again is safe.
// Nothing is published: lessons stay Draft until the content team generates, reviews and publishes them.
//
// Usage:
//   node curricula/tools/import.mjs [files…] [--dry-run] [--only <id,id>] [--country EG|SA] [--include-drafts]
//   node curricula/tools/import.mjs --json <id>   prints the outline of one track as JSON, to paste into
//                                                  «استيراد المنهج» of the subject in the content dashboard
//   env CLASSTI_API   (default https://app.classti.com/api)
//   env CLASSTI_TOKEN a SuperAdmin access token (not needed with --dry-run)
// By default only outlines marked "review: reviewed" are sent; --include-drafts sends the drafts too.

import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseOutline, countOf, trackKey } from './parse.mjs';

const here = dirname(fileURLToPath(import.meta.url));
export const DEFAULT_API = 'https://app.classti.com/api';

export function parseArgs(argv) {
  const opts = { files: [], dryRun: false, only: null, country: null, includeDrafts: false, json: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const value = () => {
      const v = argv[++i];
      if (v === undefined || v.startsWith('--')) throw new Error(`${a} needs a value`);
      return v;
    };
    if (a === '--dry-run') opts.dryRun = true;
    else if (a === '--include-drafts') opts.includeDrafts = true;
    else if (a === '--only') opts.only = value().split(',').map((s) => s.trim()).filter(Boolean);
    else if (a === '--country') opts.country = value().toUpperCase();
    else if (a === '--json') opts.json = value();
    else if (a === '--help' || a === '-h') opts.help = true;
    else if (a.startsWith('--')) throw new Error(`unknown option ${a}`);
    else opts.files.push(a);
  }
  return opts;
}

export function defaultFiles() {
  const dir = join(here, '..');
  return readdirSync(dir)
    .filter((f) => f.endsWith('.md') && f !== 'README.md')
    .sort()
    .map((f) => join(dir, f));
}

/** Loads and filters the outlines. */
export function loadTracks(files, { only = null, country = null, includeDrafts = false } = {}) {
  const all = [];
  const ids = new Map();
  for (const f of files) {
    for (const t of parseOutline(readFileSync(f, 'utf8'), basename(f))) {
      if (ids.has(t.id)) throw new Error(`track id "${t.id}" is in ${ids.get(t.id)} and ${basename(f)}`);
      ids.set(t.id, basename(f));
      all.push({ ...t, file: basename(f) });
    }
  }
  const keys = new Map();
  for (const t of all) {
    const k = trackKey(t.track);
    if (keys.has(k)) throw new Error(`tracks "${keys.get(k)}" and "${t.id}" are the same track (${k})`);
    keys.set(k, t.id);
  }
  if (only) for (const id of only) if (!ids.has(id)) throw new Error(`--only: no track "${id}"`);
  const picked = all.filter((t) => (!only || only.includes(t.id)) && (!country || t.track.country === country));
  return {
    send: picked.filter((t) => includeDrafts || t.review === 'reviewed'),
    skipped: picked.filter((t) => !includeDrafts && t.review !== 'reviewed'),
  };
}

/** Minimal client of api/LearnAdmin (fetch is injectable for the tests). */
export function learnAdminClient({ api = DEFAULT_API, token, fetchImpl = fetch }) {
  const base = api.replace(/\/+$/, '') + '/LearnAdmin';
  async function call(method, path, body) {
    const res = await fetchImpl(base + path, {
      method,
      headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'Accept-Language': 'ar', Authorization: `Bearer ${token}` },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    let json = null;
    try {
      json = await res.json();
    } catch {
      json = null;
    }
    if (!res.ok || !json || json.isSuccess !== true) {
      const why = json?.message || (json?.validationErrors ? JSON.stringify(json.validationErrors) : '') || `HTTP ${res.status}`;
      throw new Error(`${method} ${path}: ${why}`);
    }
    return json.data;
  }
  return {
    tracks: (country) => call('GET', `/tracks${country ? `?country=${country}` : ''}`),
    createTrack: (track) => call('POST', '/tracks', track),
    importOutline: (id, outline) => call('POST', `/tracks/${id}/outline`, outline),
  };
}

/**
 * Runs the import. Returns `[{ id, action: 'create' | 'update' | 'skip-draft', trackId?, added? }]`.
 * With dryRun and no client, only the plan of the files is returned (action 'plan').
 */
export async function runImport(tracks, { client = null, dryRun = false, log = () => {} } = {}) {
  const results = [];
  let existing = new Map();
  if (client) {
    const countries = [...new Set(tracks.map((t) => t.track.country))];
    for (const c of countries) {
      for (const s of (await client.tracks(c)) ?? []) existing.set(trackKey(s), s.id);
    }
  }
  for (const t of tracks) {
    const lessons = t.outline.units.reduce((n, u) => n + u.lessons.length, 0);
    const found = existing.get(trackKey(t.track));
    if (!client) {
      results.push({ id: t.id, action: 'plan', units: t.outline.units.length, lessons });
      log(`• ${t.id}: ${t.outline.units.length} units, ${lessons} lessons (${t.review})`);
      continue;
    }
    if (dryRun) {
      results.push({ id: t.id, action: found ? 'update' : 'create', trackId: found ?? null, units: t.outline.units.length, lessons });
      log(`• ${t.id}: would ${found ? `merge into track ${found}` : 'create the track'} — ${t.outline.units.length} units, ${lessons} lessons`);
      continue;
    }
    const trackId = found ?? (await client.createTrack(t.track));
    const added = await client.importOutline(trackId, t.outline);
    results.push({ id: t.id, action: found ? 'update' : 'create', trackId, added });
    log(`✓ ${t.id}: ${found ? 'merged into' : 'created'} ${trackId} — ${added} new lessons`);
  }
  return results;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').filter((l) => l.startsWith('//')).map((l) => l.slice(3)).join('\n'));
    return;
  }
  const files = opts.files.length ? opts.files : defaultFiles();
  if (opts.json) {
    const [t] = loadTracks(files, { only: [opts.json], includeDrafts: true }).send;
    if (t.review !== 'reviewed') console.error(`note: "${t.id}" is still marked "review: draft"`);
    console.log(JSON.stringify(t.outline, null, 2));
    return;
  }
  const { send, skipped } = loadTracks(files, opts);
  const c = countOf(send);
  console.log(`${c.tracks} tracks, ${c.units} units, ${c.lessons} lessons to send${opts.dryRun ? ' (dry run)' : ''}.`);
  for (const t of skipped) console.log(`– ${t.id}: skipped, marked "review: draft" (use --include-drafts)`);
  const token = process.env.CLASSTI_TOKEN;
  if (!token && !opts.dryRun) throw new Error('CLASSTI_TOKEN (a SuperAdmin access token) is required; or use --dry-run');
  const client = token ? learnAdminClient({ api: process.env.CLASSTI_API || DEFAULT_API, token }) : null;
  await runImport(send, { client, dryRun: opts.dryRun, log: (l) => console.log(l) });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((e) => {
    console.error(`error: ${e.message}`);
    process.exit(1);
  });
}
