const test = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const fs = require('node:fs');
const path = require('path');
const { execSync } = require('child_process');

const agentReadiness = require('../agent_readiness_engine.js');

test('Agent Readiness: prefersMarkdown content negotiation logic', () => {
  assert.strictEqual(agentReadiness.prefersMarkdown({ headers: { accept: 'text/markdown' } }), true);
  assert.strictEqual(agentReadiness.prefersMarkdown({ headers: { accept: 'text/html, text/markdown;q=0.9' } }), false);
  assert.strictEqual(agentReadiness.prefersMarkdown({ headers: { accept: 'text/markdown;q=1.0, text/html;q=0.8' } }), true);
  assert.strictEqual(agentReadiness.prefersMarkdown({ headers: { accept: 'text/html,application/xhtml+xml' } }), false);
  assert.strictEqual(agentReadiness.prefersMarkdown({ headers: {} }), false);
});

test('Agent Readiness: 404 Markdown body exceeds 20 characters and contains required links', () => {
  const md = agentReadiness.get404Markdown('/__ora-404-probe-test');
  assert.ok(md.length > 20, '404 markdown must exceed 20 characters');
  assert.ok(md.includes('/__ora-404-probe-test'), 'Should mention requested resource');
  assert.ok(md.includes('https://sabeq.org/openapi.json'), 'Must link to OpenAPI spec');
  assert.ok(md.includes('https://sabeq.org/llms.txt'), 'Must link to llms.txt');
  assert.ok(md.includes('https://sabeq.org/sitemap.xml'), 'Must link to sitemap.xml');
  assert.ok(md.includes('https://sabeq.org/cli'), 'Must link to CLI tool');
});

test('Agent Readiness: RFC 9457 structured error formatter', () => {
  const err = agentReadiness.formatApiError(404, 'ENDPOINT_NOT_FOUND', 'Endpoint does not exist', 'Consult /developers', '/api/test');
  assert.strictEqual(err.status, 404);
  assert.strictEqual(err.title, 'ENDPOINT NOT FOUND');
  assert.strictEqual(err.error.code, 'ENDPOINT_NOT_FOUND');
  assert.strictEqual(err.error.message, 'Endpoint does not exist');
  assert.ok(err.error.hint.includes('/developers'));
  assert.strictEqual(err.error.path, '/api/test');
  assert.ok(err.type.includes('endpoint-not-found'));
});

test('Agent Readiness: OpenAPI 3.1 JSON contains typed error model, rate limit headers, and v1 versioning', () => {
  const openapiPath = path.join(__dirname, '..', 'public', 'openapi.json');
  assert.ok(fs.existsSync(openapiPath), 'openapi.json must exist');
  const spec = JSON.parse(fs.readFileSync(openapiPath, 'utf8'));

  // Versioning
  assert.ok(spec.info['x-api-versioning'], 'Must have x-api-versioning');
  assert.ok(spec.info['x-deprecation-policy'], 'Must have x-deprecation-policy');
  assert.ok(spec.paths['/v1/indices/overview'], 'Must document /v1/indices/overview');
  assert.ok(spec.paths['/v1/sabeq/top5'], 'Must document /v1/sabeq/top5');

  // Rate Limit Headers in components
  assert.ok(spec.components.headers['RateLimit-Limit'], 'Must have RateLimit-Limit header definition');
  assert.ok(spec.components.headers['RateLimit-Remaining'], 'Must have RateLimit-Remaining header definition');
  assert.ok(spec.components.headers['RateLimit-Reset'], 'Must have RateLimit-Reset header definition');
  assert.ok(spec.components.headers['RateLimit-Policy'], 'Must have RateLimit-Policy header definition');

  // Typed Error Schemas
  assert.ok(spec.components.schemas['ProblemDetails'], 'Must have ProblemDetails schema');
  assert.ok(spec.components.responses['404NotFound'], 'Must have 404NotFound response definition');
  assert.ok(spec.components.responses['429TooManyRequests'], 'Must have 429TooManyRequests response definition');
});

test('Agent Readiness: OpenAPI 3.1 YAML exists and matches schemas', () => {
  const yamlPath = path.join(__dirname, '..', 'public', 'openapi.yaml');
  assert.ok(fs.existsSync(yamlPath), 'openapi.yaml must exist');
  const content = fs.readFileSync(yamlPath, 'utf8');
  assert.ok(content.includes('ProblemDetails:'), 'YAML must include ProblemDetails');
  assert.ok(content.includes('RateLimit-Limit:'), 'YAML must include RateLimit-Limit');
  assert.ok(content.includes('/v1/indices/overview:'), 'YAML must include /v1/ paths');
  assert.ok(content.includes('x-api-versioning:'), 'YAML must include versioning strategy');
});

test('Agent Readiness: CLI executable script and package.json registration', () => {
  const cliPath = path.join(__dirname, '..', 'bin', 'sabeq.js');
  assert.ok(fs.existsSync(cliPath), 'bin/sabeq.js must exist');
  const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8'));
  assert.ok(pkg.bin && pkg.bin.sabeq, 'package.json must declare bin.sabeq');

  // Test executing bin/sabeq.js with --help
  const out = execSync('node bin/sabeq.js --help', { cwd: path.join(__dirname, '..') }).toString();
  assert.ok(out.includes('Usage: sabeq'), 'CLI output should include usage');
  assert.ok(out.includes('indices'), 'CLI should have indices command');
  assert.ok(out.includes('top5'), 'CLI should have top5 command');
  assert.ok(out.includes('status'), 'CLI should have status command');
});

test('Agent Readiness: Public resources (llms.txt, robots.txt, sitemap.xml, cli.html, install.sh)', () => {
  const llms = fs.readFileSync(path.join(__dirname, '..', 'public', 'llms.txt'), 'utf8');
  assert.ok(llms.includes('npx sabeq'), 'llms.txt must document CLI tool');
  assert.ok(llms.includes('/v1/'), 'llms.txt must document v1 endpoints');
  assert.ok(llms.includes('RateLimit-Limit'), 'llms.txt must document rate limits');
  assert.ok(llms.includes('RFC 9457'), 'llms.txt must document error models');

  const robots = fs.readFileSync(path.join(__dirname, '..', 'public', 'robots.txt'), 'utf8');
  assert.ok(robots.includes('Allow: /cli'), 'robots.txt must allow /cli');
  assert.ok(robots.includes('Allow: /v1/'), 'robots.txt must allow /v1/');

  const sitemap = fs.readFileSync(path.join(__dirname, '..', 'public', 'sitemap.xml'), 'utf8');
  assert.ok(sitemap.includes('https://sabeq.org/cli'), 'sitemap.xml must list /cli');
  assert.ok(sitemap.includes('https://sabeq.org/openapi.json'), 'sitemap.xml must list /openapi.json');

  assert.ok(fs.existsSync(path.join(__dirname, '..', 'public', 'cli.html')), 'cli.html must exist');
  assert.ok(fs.existsSync(path.join(__dirname, '..', 'public', 'install.sh')), 'install.sh must exist');
});
