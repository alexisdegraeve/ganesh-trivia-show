#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const files = [
  { name: 'round-1.json', rel: 'src/assets/questions/round-1.json', kind: 'round1' },
  { name: 'round-2.json', rel: 'src/assets/questions/round-2.json', kind: 'choice' },
  { name: 'round-3.json', rel: 'src/assets/questions/round-3.json', kind: 'choice' },
];

let errors = [];
let warnings = [];
const seenIds = new Set();
const seenPrompts = new Set();
let total = 0;

function err(file, msg) { errors.push(`[${file}] ${msg}`); }
function warn(file, msg) { warnings.push(`[${file}] ${msg}`); }

function isNonEmptyString(v) { return typeof v === 'string' && v.trim().length > 0; }

for (const f of files) {
  const full = path.join(root, f.rel);
  if (!fs.existsSync(full)) {
    err(f.name, `Missing file: ${f.rel}`);
    continue;
  }
  let data;
  try {
    data = JSON.parse(fs.readFileSync(full, 'utf8'));
  } catch (e) {
    err(f.name, `Invalid JSON: ${e.message}`);
    continue;
  }
  if (!Array.isArray(data)) {
    err(f.name, 'Root must be an array');
    continue;
  }
  if (data.length !== 100) {
    err(f.name, `Expected 100 questions, got ${data.length}`);
  }
  total += data.length;

  data.forEach((q, i) => {
    const ctx = `${f.name}#${i + 1}(${q?.id ?? 'no-id'})`;
    if (!q || typeof q !== 'object') { err(ctx, 'Question must be an object'); return; }

    // common fields
    for (const field of ['id', 'prompt', 'category', 'explanation']) {
      if (!isNonEmptyString(q[field])) err(ctx, `Missing or invalid field: ${field}`);
    }

    if (isNonEmptyString(q.id)) {
      if (seenIds.has(q.id)) err(ctx, `Duplicate id: ${q.id}`);
      seenIds.add(q.id);
    }
    if (isNonEmptyString(q.prompt)) {
      const key = q.prompt.trim().toLowerCase();
      if (seenPrompts.has(key)) err(ctx, `Duplicate prompt: ${q.prompt}`);
      seenPrompts.add(key);
    }

    if (f.kind === 'round1') {
      for (const field of ['visibleAnswer', 'maskedAnswer']) {
        if (!isNonEmptyString(q[field])) err(ctx, `Missing or invalid field: ${field}`);
      }
      if (!['visible', 'masked'].includes(q.correctAnswer)) {
        err(ctx, `correctAnswer must be "visible" or "masked"`);
      }
      if (isNonEmptyString(q.visibleAnswer) && isNonEmptyString(q.maskedAnswer) && q.visibleAnswer.trim().toLowerCase() === q.maskedAnswer.trim().toLowerCase()) {
        err(ctx, 'visibleAnswer and maskedAnswer must be different');
      }
    } else {
      if (!Array.isArray(q.choices) || q.choices.length !== 4) {
        err(ctx, 'choices must be an array of exactly 4 strings');
      } else {
        const trimmed = q.choices.map((c) => (typeof c === 'string' ? c.trim() : ''));
        trimmed.forEach((c, idx) => { if (!c) err(ctx, `choices[${idx}] is empty`); });
        const uniqueChoices = new Set(trimmed.map((c) => c.toLowerCase()));
        if (uniqueChoices.size !== 4) err(ctx, 'choices must be distinct');
      }
      if (!Number.isInteger(q.correctIndex) || q.correctIndex < 0 || q.correctIndex > 3) {
        err(ctx, `correctIndex must be an integer between 0 and 3`);
      }
    }
  });
}

console.log(`Question validation`);
console.log(`-------------------`);
console.log(`Files checked: ${files.length}`);
console.log(`Total questions: ${total}`);
console.log(`Unique IDs: ${seenIds.size}`);
console.log(`Unique prompts: ${seenPrompts.size}`);
console.log(`Warnings: ${warnings.length}`);
console.log(`Errors: ${errors.length}`);

if (warnings.length) {
  console.log('\nWarnings:');
  for (const w of warnings) console.log(`- ${w}`);
}
if (errors.length) {
  console.log('\nErrors:');
  for (const e of errors) console.log(`- ${e}`);
  process.exit(1);
}

console.log('\nOK: all question banks are valid.');
