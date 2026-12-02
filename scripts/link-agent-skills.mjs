#!/usr/bin/env node
// Exposes the project skills in .claude/skills to other agents (Antigravity,
// Codex, Gemini CLI…), which discover skills in .agents/skills instead.
// .claude/skills stays the single source of truth: this creates links
// (junctions on Windows, no admin needed) that are git-ignored.
// Usage: pnpm skills:link          → links (default)
//        pnpm skills:link --copy   → real copies, for a tool that doesn't follow links
import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, rmSync, symlinkSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const source = join(root, '.claude', 'skills');
const target = join(root, '.agents', 'skills');
const copy = process.argv.includes('--copy');

mkdirSync(target, { recursive: true });

const skills = readdirSync(source, { withFileTypes: true }).filter(
  (entry) => entry.isDirectory() && existsSync(join(source, entry.name, 'SKILL.md')),
);

for (const { name } of skills) {
  const from = join(source, name);
  const to = join(target, name);

  if (existsSync(to) || isLink(to)) {
    // A link is removed without touching what it points to; a previous --copy
    // is a generated copy, so deleting it recursively is safe.
    rmSync(to, isLink(to) ? {} : { recursive: true, force: true });
  }

  if (copy) {
    cpSync(from, to, { recursive: true });
  } else {
    symlinkSync(from, to, process.platform === 'win32' ? 'junction' : 'dir');
  }
  console.log(`${copy ? 'copied' : 'linked'} .agents/skills/${name}`);
}

function isLink(path) {
  try {
    return lstatSync(path).isSymbolicLink();
  } catch {
    return false;
  }
}
