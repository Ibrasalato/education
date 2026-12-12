# Curriculum outlines — أكاديمية كلاستي الذكية

The units and lessons of each subject (a **track**) are kept as text files here. A tool imports them into the
academy through the content API (`api/LearnAdmin`, SuperAdmin only).

| File | Content | Tracks | Units | Lessons |
|---|---|---|---|---|
| `eg-secondary.md` | Egypt, secondary: math (grade 10, terms 1 and 2), physics and chemistry (grade 12) | 4 | 19 | 107 |
| `sa-secondary.md` | Saudi Arabia, secondary (first common year): math 1, math 2, physics 1 | 3 | 12 | 65 |

## ⚠️ Every outline is a draft until the content team reviews it

These outlines were written from general knowledge of the Egyptian and Saudi ministry books. They have **not** been
checked against the official edition of the current school year:

- Names and order of units and lessons may differ.
- The split across terms may differ. Saudi Arabia moved to three terms, and the books' split across them changes between years.
- Egypt's secondary system is being reformed (the Egyptian Baccalaureate and new grade-10 subjects from 2025), so first confirm the subject is still taught in that grade.

Every track is marked `review: draft`. The import tool **skips drafts** unless given `--include-drafts`.

Once a reviewer has checked a track against the book:
1. Fix the file.
2. Change the line to `review: reviewed`.
3. Commit.

Imported lessons are created as **Draft** in any case. Nothing reaches students until the team generates the content, reviews it and publishes each lesson from the dashboard.

## File format

```
# <track title, for people>
id: eg-g10-math-t1            unique id (lowercase, digits, -)
country: EG                   EG | SA
stage: Secondary              KG | Primary | Preparatory | Intermediate | Secondary
grade: 10                     0..12 (secondary = 10, 11, 12)
gradeNameAr: الصف الأول الثانوي
gradeNameEn: Grade 10         optional
subjectKey: math              ^[a-z0-9_-]+$ — the same key for every term of a subject
subjectNameAr: الرياضيات
subjectNameEn: Mathematics    optional
term: 1                       0 = the whole year, 1..3
dialect: Egyptian             Egyptian | Saudi | Msa | English (video narration)
color: #2563eb                optional; also icon, description, sortOrder
minutes: 20                   default length of a lesson (3..180), else 15
review: draft                 draft | reviewed
source: <official book>       which book the outline follows

## <unit title>
> unit objectives (optional, several lines allowed)
- <lesson title>
> lesson objectives (optional)
- <lesson title> {30}         {minutes} overrides the default
```

`<!-- … -->` comments and blank lines are ignored. Errors give the file and the line.

A track on the server is identified by **country + stage + grade + subjectKey + term**:
- A track that doesn't exist yet is created.
- An existing track is merged. A unit or lesson whose title matches an existing one is kept, after the same Arabic folding the API uses (hamza, taa marbuta, diacritics, digits). Only new ones are added.

So running the import twice is safe.

## Commands

```bash
node --test curricula/tools/import.test.mjs
```

```bash
node curricula/tools/import.mjs --dry-run --include-drafts
```

```bash
CLASSTI_TOKEN=<SuperAdmin token> node curricula/tools/import.mjs --dry-run
```

```bash
CLASSTI_TOKEN=<SuperAdmin token> node curricula/tools/import.mjs --country EG
```

```bash
node curricula/tools/import.mjs --json eg-g12-physics
```

- **Test:** the first command runs the tests of the parser and the importer.
- **Plan:** `--dry-run --include-drafts` shows what every file holds, without network.
- **Check against the server:** `--dry-run` with a token reads the server and says create or merge for each track, without writing.
- **Import:** without `--dry-run`, the reviewed tracks are sent. `--only <id,id>` and `--country` narrow the run.
- **One subject from the dashboard:** `--json <id>` prints one track as JSON. Paste it into «استيراد المنهج» of the subject.

`CLASSTI_API` changes the API, e.g. a test server. The default is `https://app.classti.com/api`.
