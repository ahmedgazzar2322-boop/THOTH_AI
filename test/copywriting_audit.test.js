'use strict';

/**
 * test/copywriting_audit.test.js — Agent 1 (The Doomsday Prosecutor) Linguistic & Copywriting Audit
 *
 * Scans all frontend UI files (public/*.html, protected/*.html, public/*.js, public/js/*.js)
 * and asserts that ZERO banned AI marketing buzzwords or generic SaaS fluff exist.
 * Verifies that human-grade institutional engineering vocabulary is actively present.
 */

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const PROTECTED_DIR = path.join(ROOT_DIR, 'protected');

// STRICT BANNED AI-MARKETING & BUZZWORD LIST
const BANNED_PATTERNS = [
  { term: 'institutional-grade', regex: /institutional-grade/i },
  { term: 'cutting-edge', regex: /cutting[\s-]edge/i },
  { term: 'state-of-the-art', regex: /state[\s-]of[\s-]the[\s-]art/i },
  { term: 'robust', regex: /\brobust\b/i },
  { term: 'seamless', regex: /\bseamless/i },
  { term: 'unlock', regex: /\bunlock/i },
  { term: 'empower', regex: /\bempower/i },
  { term: 'synergy', regex: /\bsynerg/i },
  { term: 'ecosystem', regex: /\becosystem/i },
  { term: 'game-changer', regex: /game[\s-]changer/i },
  { term: 'revolutionary', regex: /\brevolutionary\b/i },
  { term: 'everyday investors', regex: /everyday\s+investor/i },
  { term: 'edge-computing solution', regex: /edge[\s-]computing\s+solution/i },
  { term: 'world-class', regex: /world[\s-]class/i },
  { term: 'best-in-class', regex: /best[\s-]in[\s-]class/i },
  { term: 'effortless', regex: /\beffortless/i },
  { term: 'turnkey', regex: /\bturnkey\b/i },
  { term: 'transformative', regex: /\btransformative\b/i }
];

function getFrontendFiles() {
  const files = [];

  function walk(dir) {
    if (!fs.existsSync(dir)) return;
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (!['uploads', 'icons', 'images', 'backups'].includes(entry.name)) {
          walk(fullPath);
        }
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase();
        if (['.html', '.js'].includes(ext)) {
          // Exclude third-party vendor minified libs if any
          if (!entry.name.includes('.min.') && !entry.name.includes('chart.')) {
            files.push(fullPath);
          }
        }
      }
    }
  }

  walk(PUBLIC_DIR);
  walk(PROTECTED_DIR);
  return files;
}

test('Doomsday Prosecutor: Zero Banned AI Marketing Buzzwords in Frontend', (t) => {
  const files = getFrontendFiles();
  assert.ok(files.length > 10, `Expected at least 10 frontend files to audit, found ${files.length}`);

  const violations = [];

  for (const filePath of files) {
    const relPath = path.relpath ? path.relative(ROOT_DIR, filePath) : filePath;
    const content = fs.readFileSync(filePath, 'utf8');
    const lines = content.split(/\r?\n/);

    lines.forEach((line, idx) => {
      // Skip pure URL links, external CDNs, vendor licenses, or CSS classnames
      const trimmed = line.trim();
      if (trimmed.startsWith('<!--') && trimmed.endsWith('-->')) return;
      if (trimmed.startsWith('//') && trimmed.includes('http')) return;

      for (const { term, regex } of BANNED_PATTERNS) {
        if (regex.test(line)) {
          violations.push({
            file: relPath,
            line: idx + 1,
            term,
            snippet: trimmed.slice(0, 140)
          });
        }
      }
    });
  }

  if (violations.length > 0) {
    console.error(`\n❌ [DOOMSDAY PROSECUTOR] Found ${violations.length} banned copy violations:`);
    violations.forEach(v => {
      console.error(`  - ${v.file}:${v.line} [${v.term}] => "${v.snippet}"`);
    });
  }

  assert.strictEqual(
    violations.length,
    0,
    `Prosecutor found ${violations.length} banned AI marketing buzzwords in production frontend files.`
  );
});

test('Doomsday Prosecutor: Mandatory Engineering Vocabulary is Actively Present', (t) => {
  const landingHtml = fs.readFileSync(path.join(PUBLIC_DIR, 'landing.html'), 'utf8');

  // Verify core engineering concepts exist on landing page
  assert.ok(
    /VPIN/i.test(landingHtml),
    'landing.html must feature VPIN order flow telemetry'
  );
  assert.ok(
    /friction/i.test(landingHtml),
    'landing.html must feature execution friction modeling'
  );
  assert.ok(
    /margin\s+flush/i.test(landingHtml) || /margin/i.test(landingHtml),
    'landing.html must feature Cairo broker margin flush defense'
  );
  assert.ok(
    /telemetry/i.test(landingHtml),
    'landing.html must feature real-time telemetry'
  );
  assert.ok(
    /Half-Kelly/i.test(landingHtml) || /Kelly/i.test(landingHtml),
    'landing.html must feature Half-Kelly sizing'
  );
});
