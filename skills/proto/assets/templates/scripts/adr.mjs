#!/usr/bin/env node
// ADR helper: `node scripts/adr.mjs new "Title"` creates the next numbered ADR from the
// template; `node scripts/adr.mjs index` rewrites docs/adr/README.md from the files present.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ADR_DIR = join(process.cwd(), 'docs', 'adr');
const [cmd, ...rest] = process.argv.slice(2);

function adrFiles() {
  return readdirSync(ADR_DIR)
    .filter((f) => /^\d{4}-.*\.md$/.test(f))
    .sort();
}

function slugify(s) {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function field(text, name) {
  const m = text.match(new RegExp(`^${name}:\\s*(.+)$`, 'mi'));
  return m ? m[1].trim() : '';
}

function writeIndex() {
  const rows = adrFiles().map((f) => {
    const text = readFileSync(join(ADR_DIR, f), 'utf8');
    const title = (text.match(/^#\s+(.+)$/m) || [undefined, f])[1].replace(/^\d{4}\.\s*/, '');
    const status = field(text, 'status') || 'unknown';
    const date = field(text, 'date');
    return `| [${f.slice(0, 4)}](${f}) | ${title} | ${status} | ${date} |`;
  });
  const out = `# Architecture Decision Records

One file per decision, numbered, never edited after acceptance except to change its
status (e.g. to \`superseded by 0012\`). History is the git log plus the status chain.
Create one with \`make adr title="..."\`. This index is generated: \`npm run adr index\`.

| # | Title | Status | Date |
| - | ----- | ------ | ---- |
${rows.join('\n')}
`;
  writeFileSync(join(ADR_DIR, 'README.md'), out);
  console.log(`Wrote docs/adr/README.md (${rows.length} records)`);
}

if (cmd === 'new') {
  const title = rest.join(' ').trim();
  if (!title) {
    console.error('Usage: npm run adr -- new "Title of decision"');
    process.exit(1);
  }
  const files = adrFiles();
  const last = files.length ? Number.parseInt(files[files.length - 1].slice(0, 4), 10) : 0;
  const num = String(last + 1).padStart(4, '0');
  const file = `${num}-${slugify(title)}.md`;
  const template = readFileSync(join(ADR_DIR, 'template.md'), 'utf8')
    .replace('NNNN. Title', `${num}. ${title}`)
    .replace('date: YYYY-MM-DD', `date: ${new Date().toISOString().slice(0, 10)}`);
  writeFileSync(join(ADR_DIR, file), template);
  console.log(`Created docs/adr/${file}`);
  writeIndex();
} else if (cmd === 'index') {
  writeIndex();
} else {
  console.error('Usage: adr.mjs new "Title" | adr.mjs index');
  process.exit(1);
}
