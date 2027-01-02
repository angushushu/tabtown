import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { resolveArtifactCollider } from '../packages/core/src/protocol/collision';
import { resolveArtifactPhysics } from '../packages/core/src/protocol/physics';
import { generateSeedSmallvilleArtifacts } from '../packages/core/src/protocol/smallvilleCatalog';
import { TAP_RESOURCES, TAP_TOOLS } from '../packages/core/src/protocol/tap';
import { generateSeedTownArtifacts } from '../packages/core/src/protocol/townWorldSeeds';

const REPO_ROOT = resolve(import.meta.dirname, '..');

const listFilesRecursive = (dir: string, ext: string): string[] => {
  const out: string[] = [];
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) out.push(...listFilesRecursive(full, ext));
    else if (full.endsWith(ext)) out.push(full);
  }
  return out.sort();
};

const stripComments = (source: string): string =>
  source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');

const stripFencedCodeBlocks = (md: string): string =>
  md.replace(/```[\s\S]*?```/g, '');

const extractRelativeMdLinks = (md: string): string[] => {
  const clean = stripFencedCodeBlocks(md);
  const links: string[] = [];
  const re = /\[[^\]]*\]\(([^)]+)\)/g;
  for (const match of clean.matchAll(re)) {
    const raw = (match[1] ?? '').trim().split(/\s+/)[0] ?? '';
    if (!raw) continue;
    if (raw.startsWith('#')) continue;
    if (/^(https?:|mailto:|town:\/\/|file:)/i.test(raw)) continue;
    const withoutHash = raw.split('#')[0] ?? '';
    if (!withoutHash) continue;
    links.push(withoutHash);
  }
  return links;
};

describe('architecture invariants', () => {
  it('keeps packages/core/src free of DOM, React, and Three.js dependencies', () => {
    const coreDir = join(REPO_ROOT, 'packages/core/src');
    const files = listFilesRecursive(coreDir, '.ts');
    expect(files.length).toBeGreaterThan(0);

    const violations: string[] = [];
    const badImportRe = /(?:import|export)\s+(?:type\s+)?[\s\S]*?from\s+['"](three|@react-three\/[^'"]*|react|react-dom)['"]|require\(\s*['"](three|@react-three\/[^'"]*|react|react-dom)['"]\s*\)/g;
    const badGlobalRe = /\b(window|document)\./g;

    for (const file of files) {
      const code = stripComments(readFileSync(file, 'utf8'));
      const rel = file.slice(REPO_ROOT.length + 1).replace(/\\/g, '/');
      if (badImportRe.test(code)) violations.push(`${rel}: forbidden framework/3D import`);
      badImportRe.lastIndex = 0;
      if (badGlobalRe.test(code)) violations.push(`${rel}: forbidden browser DOM global`);
      badGlobalRe.lastIndex = 0;
    }

    expect(violations).toEqual([]);
  });

  it('keeps src/ directory-level bidirectional dependencies at or below four pairs', () => {
    const srcDir = join(REPO_ROOT, 'src');
    const srcFiles = [...listFilesRecursive(srcDir, '.ts'), ...listFilesRecursive(srcDir, '.tsx')];
    const fileSet = new Set(srcFiles.map((file) => resolve(file)));
    const resolveRelative = (from: string, specifier: string): string | null => {
      if (!specifier.startsWith('.')) return null;
      const base = resolve(dirname(from), specifier);
      return [base, `${base}.ts`, `${base}.tsx`, join(base, 'index.ts'), join(base, 'index.tsx')]
        .find((candidate) => fileSet.has(candidate)) ?? null;
    };
    const dirOf = (file: string): string => {
      const parts = file.slice(srcDir.length + 1).split(/[\\/]/);
      return parts.length > 1 ? parts[0]! : '(root)';
    };
    const edges = new Set<string>();
    for (const file of srcFiles) {
      const source = readFileSync(file, 'utf8');
      // Lexer-only scan of imports/exports/dynamic imports/import types: same specifiers as a full
      // AST walk (the invariant's 60 directory edges are unchanged) without parsing 358 files.
      const { importedFiles } = ts.preProcessFile(source, true, false);
      for (const { fileName: specifier } of importedFiles) {
        const target = resolveRelative(file, specifier);
        if (target) edges.add(`${dirOf(file)}->${dirOf(target)}`);
      }
    }
    const dirs = [...new Set([...edges].flatMap((edge) => edge.split('->')))].sort();
    const pairs: string[] = [];
    for (let i = 0; i < dirs.length; i += 1) {
      for (let j = i + 1; j < dirs.length; j += 1) {
        if (edges.has(`${dirs[i]}->${dirs[j]}`) && edges.has(`${dirs[j]}->${dirs[i]}`)) {
          pairs.push(`${dirs[i]} ↔ ${dirs[j]}`);
        }
      }
    }
    expect(pairs.length, `Bidirectional src/ directory pairs: ${pairs.join(', ')}`).toBeLessThanOrEqual(4);
  }, 15_000);

  it('ensures every deterministic starter SemanticArtifact seed has valid physics and collider', () => {
    const seeds = [
      ...generateSeedTownArtifacts('0_0'),
      ...generateSeedSmallvilleArtifacts('0_0'),
    ];
    expect(seeds.length).toBeGreaterThan(0);

    const seenIds = new Set<string>();
    for (const seed of seeds) {
      expect(seenIds.has(seed.artifactId)).toBe(false);
      seenIds.add(seed.artifactId);

      const p = resolveArtifactPhysics(seed);
      expect(Number.isFinite(p.massKg) && p.massKg > 0).toBe(true);
      expect(Number.isFinite(p.maxDurability) && p.maxDurability > 0).toBe(true);
      expect(Number.isFinite(p.durability) && p.durability >= 0 && p.durability <= p.maxDurability).toBe(true);
      expect(Number.isFinite(p.hardness) && p.hardness >= 0.5).toBe(true);
      expect(Number.isFinite(p.footprintRadiusM) && p.footprintRadiusM > 0).toBe(true);

      const col = resolveArtifactCollider(seed);
      expect(typeof col.solid).toBe('boolean');
      if (col.solid) {
        if (col.shape === 'circle') {
          expect(Number.isFinite(col.radius) && col.radius > 0).toBe(true);
          expect(Number.isFinite(col.height) && col.height > 0).toBe(true);
        } else if (col.shape === 'obb') {
          expect(Number.isFinite(col.halfW) && col.halfW > 0).toBe(true);
          expect(Number.isFinite(col.halfD) && col.halfD > 0).toBe(true);
          expect(Number.isFinite(col.height) && col.height > 0).toBe(true);
          expect(Number.isFinite(col.rot)).toBe(true);
        } else {
          expect(col.parts.length).toBeGreaterThan(0);
        }
      }
    }
  });

  it('documents every TAP tool and resource in docs/protocol-mcp.md', () => {
    const doc = readFileSync(join(REPO_ROOT, 'docs/protocol-mcp.md'), 'utf8');
    const entries = [...TAP_TOOLS.map((tool) => tool.name), ...TAP_RESOURCES.map((res) => res.uri)];
    expect(entries.filter((entry) => !doc.includes(`\`${entry}\``))).toEqual([]);
  });

  it('keeps TAP_RESOURCES URIs and TAP_TOOLS names unique, non-empty, and well-formed', () => {
    expect(TAP_RESOURCES.length).toBeGreaterThan(0);
    expect(TAP_TOOLS.length).toBeGreaterThan(0);

    const uris = new Set<string>();
    for (const res of TAP_RESOURCES) {
      expect(res.uri).toMatch(/^town:\/\/[a-z0-9-]+(\?[^\s]+)?$/);
      expect(res.name.trim().length).toBeGreaterThan(0);
      expect(res.description.trim().length).toBeGreaterThan(0);
      expect(res.mimeType.trim().length).toBeGreaterThan(0);
      expect(uris.has(res.uri)).toBe(false);
      uris.add(res.uri);
    }

    const toolNames = new Set<string>();
    for (const tool of TAP_TOOLS) {
      expect(tool.name).toMatch(/^[a-z][a-z0-9_]*$/);
      expect(tool.description.trim().length).toBeGreaterThan(0);
      expect(tool.inputSchema.type).toBe('object');
      expect(toolNames.has(tool.name)).toBe(false);
      toolNames.add(tool.name);
    }
  });

  it('enforces agent entry points, AGENTS.md <= 150 lines, required docs, and zero broken relative Markdown links', () => {
    const requiredFiles = [
      'AGENTS.md',
      'CLAUDE.md',
      '.github/PULL_REQUEST_TEMPLATE.md',
      'docs/README.md',
      'docs/architecture.md',
      'docs/world-systems.md',
      'docs/protocol-mcp.md',
      'docs/agent-loop.md',
      'docs/specs/semantic-artifact.md',
      'docs/specs/3d-craft-and-audio.md',
      'docs/specs/interaction-and-camera.md',
      'docs/specs/agent-parity.md',
      'docs/specs/persistence-and-p2p.md',
      '.agents/playbooks/add-semantic-artifact.md',
      '.agents/playbooks/add-mcp-tool.md',
      '.agents/playbooks/add-ecology-survival.md',
      '.agents/playbooks/pr-verification-gate.md',
    ];
    for (const rel of requiredFiles) {
      expect(existsSync(join(REPO_ROOT, rel)), `Missing required file: ${rel}`).toBe(true);
    }

    const agentsText = readFileSync(join(REPO_ROOT, 'AGENTS.md'), 'utf8');
    const agentsLines = agentsText.replace(/\r?\n$/, '').split(/\r?\n/).length;
    expect(agentsLines, `AGENTS.md has ${agentsLines} lines (max 150)`).toBeLessThanOrEqual(150);

    const claudeLines = readFileSync(join(REPO_ROOT, 'CLAUDE.md'), 'utf8').replace(/\r?\n$/, '').split(/\r?\n/).length;
    expect(claudeLines, `CLAUDE.md has ${claudeLines} lines (max 15)`).toBeLessThanOrEqual(15);

    const mdFiles = [
      join(REPO_ROOT, 'AGENTS.md'),
      join(REPO_ROOT, 'CLAUDE.md'),
      join(REPO_ROOT, 'README.md'),
      join(REPO_ROOT, 'README.zh.md'),
      join(REPO_ROOT, '.github/PULL_REQUEST_TEMPLATE.md'),
      ...listFilesRecursive(join(REPO_ROOT, '.agents/playbooks'), '.md'),
      ...listFilesRecursive(join(REPO_ROOT, 'docs'), '.md'),
    ];

    const broken: string[] = [];
    for (const file of mdFiles) {
      const content = readFileSync(file, 'utf8');
      const relSource = file.slice(REPO_ROOT.length + 1).replace(/\\/g, '/');
      for (const link of extractRelativeMdLinks(content)) {
        const target = resolve(dirname(file), link);
        if (!existsSync(target)) {
          broken.push(`${relSource} -> ${link}`);
        }
      }
    }

    expect(broken).toEqual([]);
  });
});
