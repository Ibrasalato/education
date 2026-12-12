// Parser of the curriculum outline files (curricula/*.md) — see curricula/README.md for the format.
//
//   # <track title, for people>          a track; "key: value" lines follow (country, stage, grade, subjectKey…)
//   ## <unit title>                       a unit of the last track
//   > objectives                          objectives of the unit / lesson just above (may repeat; lines are joined)
//   - <lesson title> {25}                 a lesson of the last unit; {minutes} is optional
//
// Lines starting with "<!--" … "-->" and blank lines are ignored. Errors carry the file name and line number.

const COUNTRIES = ['EG', 'SA'];
const STAGES = ['KG', 'Primary', 'Preparatory', 'Intermediate', 'Secondary'];
const DIALECTS = ['Egyptian', 'Saudi', 'Msa', 'English'];
const REVIEW = ['draft', 'reviewed'];

/** Same folding as the API's LearnRules.NormalizeArabic, so duplicates are found the way the server merges them. */
export function normalizeTitle(text) {
  let s = String(text).trim().toLowerCase();
  s = s.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
  s = s.replace(/[ً-ٰٟـ]/g, '');
  s = s.replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي');
  s = s.replace(/[^\p{L}\p{N}]+/gu, ' ');
  return s.replace(/\s+/g, ' ').trim();
}

export class OutlineError extends Error {
  constructor(file, line, message) {
    super(`${file}:${line}: ${message}`);
    this.file = file;
    this.line = line;
  }
}

/** Track identity on the server: one track per country + stage + grade + subject + term. */
export function trackKey(t) {
  return `${t.country}|${t.stage}|${t.gradeNumber}|${t.subjectKey}|${t.term}`;
}

/**
 * Parses one outline file. Returns `[{ id, title, review, line, track: LearnTrackUpsertRequest, outline: LearnOutlineRequest }]`.
 * @param {string} text
 * @param {string} [file]
 */
export function parseOutline(text, file = 'outline.md') {
  const tracks = [];
  let track = null;
  let unit = null;
  let last = null; // the unit / lesson the next "> objectives" line belongs to
  let inComment = false;
  const lines = String(text).replace(/\r\n?/g, '\n').split('\n');

  const fail = (n, msg) => {
    throw new OutlineError(file, n, msg);
  };

  lines.forEach((raw, i) => {
    const n = i + 1;
    let line = raw.trim();
    if (inComment) {
      if (line.includes('-->')) inComment = false;
      return;
    }
    if (line.startsWith('<!--')) {
      if (!line.includes('-->')) inComment = true;
      return;
    }
    if (!line) return;

    if (line.startsWith('## ')) {
      if (!track) fail(n, 'unit before any "# track"');
      const title = line.slice(3).trim();
      if (!title) fail(n, 'empty unit title');
      if (track.outline.units.some((u) => normalizeTitle(u.title) === normalizeTitle(title))) fail(n, `duplicate unit "${title}"`);
      unit = { title, objectives: null, lessons: [], line: n };
      track.outline.units.push(unit);
      last = unit;
      return;
    }
    if (line.startsWith('# ')) {
      track = { id: null, title: line.slice(2).trim(), review: 'draft', line: n, meta: {}, outline: { units: [], merge: true } };
      tracks.push(track);
      unit = null;
      last = null;
      return;
    }
    if (line.startsWith('>')) {
      if (!last) fail(n, 'objectives before any unit or lesson');
      const t = line.slice(1).trim();
      if (t) last.objectives = last.objectives ? `${last.objectives}\n${t}` : t;
      return;
    }
    if (line.startsWith('- ')) {
      if (!unit) fail(n, 'lesson before any "## unit"');
      line = line.slice(2).trim();
      let minutes = null;
      const m = line.match(/\{(\d+)\}\s*$/);
      if (m) {
        minutes = Number(m[1]);
        line = line.slice(0, m.index).trim();
        if (minutes < 3 || minutes > 180) fail(n, 'minutes must be 3..180');
      }
      if (!line) fail(n, 'empty lesson title');
      if (unit.lessons.some((l) => normalizeTitle(l.title) === normalizeTitle(line))) fail(n, `duplicate lesson "${line}" in unit "${unit.title}"`);
      const lesson = { title: line, objectives: null, minutes, line: n };
      unit.lessons.push(lesson);
      last = lesson;
      return;
    }
    const kv = line.match(/^([A-Za-z][A-Za-z0-9]*)\s*:\s*(.*)$/);
    if (kv && track && !unit) {
      if (kv[1] in track.meta) fail(n, `"${kv[1]}" given twice`);
      track.meta[kv[1]] = kv[2].trim();
      return;
    }
    fail(n, `cannot read this line: "${line.slice(0, 60)}"`);
  });

  if (inComment) fail(lines.length, 'unclosed <!-- comment');
  const ids = new Set();
  return tracks.map((t) => {
    const out = finish(t, file);
    if (ids.has(out.id)) throw new OutlineError(file, t.line, `duplicate track id "${out.id}"`);
    ids.add(out.id);
    return out;
  });
}

function finish(t, file) {
  const m = t.meta;
  const fail = (msg) => {
    throw new OutlineError(file, t.line, `track "${t.title}": ${msg}`);
  };
  const need = (k) => {
    if (!m[k]) fail(`"${k}" is required`);
    return m[k];
  };
  const known = ['id', 'country', 'stage', 'grade', 'gradeNameAr', 'gradeNameEn', 'subjectKey', 'subjectNameAr', 'subjectNameEn', 'term',
    'language', 'dialect', 'color', 'icon', 'description', 'sortOrder', 'minutes', 'review', 'source'];
  for (const k of Object.keys(m)) if (!known.includes(k)) fail(`unknown key "${k}"`);

  const id = need('id');
  if (!/^[a-z0-9-]+$/.test(id)) fail('id must be lowercase letters, digits and "-"');
  const country = need('country');
  if (!COUNTRIES.includes(country)) fail(`country must be one of ${COUNTRIES.join(', ')}`);
  const stage = need('stage');
  if (!STAGES.includes(stage)) fail(`stage must be one of ${STAGES.join(', ')}`);
  const gradeNumber = Number(need('grade'));
  if (!Number.isInteger(gradeNumber) || gradeNumber < 0 || gradeNumber > 12) fail('grade must be 0..12');
  const subjectKey = need('subjectKey');
  if (!/^[a-z0-9_-]+$/.test(subjectKey) || subjectKey.length > 50) fail('subjectKey must match ^[a-z0-9_-]+$ (50 at most)');
  const term = Number(m.term ?? 0);
  if (!Number.isInteger(term) || term < 0 || term > 3) fail('term must be 0..3 (0 = the whole year)');
  const language = m.language ?? 'ar';
  if (!['ar', 'en'].includes(language)) fail('language must be ar or en');
  if (m.dialect && !DIALECTS.includes(m.dialect)) fail(`dialect must be one of ${DIALECTS.join(', ')}`);
  if (m.color && !/^#[0-9a-fA-F]{6}$/.test(m.color)) fail('color must look like #1d4ed8');
  const review = m.review ?? 'draft';
  if (!REVIEW.includes(review)) fail(`review must be one of ${REVIEW.join(', ')}`);
  const minutes = m.minutes ? Number(m.minutes) : 15;
  if (!Number.isInteger(minutes) || minutes < 3 || minutes > 180) fail('minutes must be 3..180');
  const sortOrder = m.sortOrder ? Number(m.sortOrder) : 0;
  if (!Number.isInteger(sortOrder)) fail('sortOrder must be a whole number');
  for (const k of ['gradeNameAr', 'subjectNameAr']) if (need(k).length > 100) fail(`${k} is longer than 100`);
  if (t.outline.units.length === 0) fail('no units');
  for (const u of t.outline.units) if (u.lessons.length === 0) throw new OutlineError(file, u.line, `unit "${u.title}" has no lessons`);

  return {
    id,
    title: t.title,
    review,
    source: m.source ?? null,
    line: t.line,
    track: {
      country,
      stage,
      gradeNumber,
      gradeNameAr: m.gradeNameAr,
      gradeNameEn: m.gradeNameEn || null,
      subjectKey,
      subjectNameAr: m.subjectNameAr,
      subjectNameEn: m.subjectNameEn || null,
      term,
      description: m.description || null,
      language,
      defaultDialect: m.dialect || null,
      color: m.color || null,
      icon: m.icon || null,
      sortOrder,
      status: 'Draft',
    },
    outline: {
      merge: true,
      units: t.outline.units.map((u) => ({
        title: u.title,
        objectives: u.objectives,
        lessons: u.lessons.map((l) => ({ title: l.title, objectives: l.objectives, minutes: l.minutes ?? minutes })),
      })),
    },
  };
}

/** Counts of a parsed list (for summaries). */
export function countOf(tracks) {
  let units = 0;
  let lessons = 0;
  for (const t of tracks) {
    units += t.outline.units.length;
    for (const u of t.outline.units) lessons += u.lessons.length;
  }
  return { tracks: tracks.length, units, lessons };
}
