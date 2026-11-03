const test = require('node:test');
const assert = require('node:assert');
const { spawn } = require('child_process');

test('Integration: Server endpoint verification for Agent Readiness', async (t) => {
  const TEST_PORT = 3999;
  const env = { ...process.env, PORT: String(TEST_PORT), ENABLE_HTTPS: 'false' };
  
  // Start server instance
  const serverProc = spawn(process.execPath, ['server.js'], {
    cwd: __dirname + '/..',
    env,
    stdio: ['ignore', 'pipe', 'pipe']
  });

  serverProc.stdout.on('data', (d) => {
    // console.log('[server test]', d.toString());
  });

  // Wait for server to listen
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Server start timed out')), 20000);
    serverProc.stdout.on('data', (d) => {
      if (d.toString().includes('Server listening')) {
        clearTimeout(timer);
        resolve();
      }
    });
  });

  try {
    const baseUrl = `http://127.0.0.1:${TEST_PORT}`;

    // 1. Agent-friendly 404 with Accept: text/markdown
    await t.test('Agent-friendly 404 with Accept: text/markdown', async () => {
      const res = await fetch(`${baseUrl}/__ora-404-probe-qhkmiwd1`, {
        headers: { 'Accept': 'text/markdown' }
      });
      assert.strictEqual(res.status, 404);
      const ct = res.headers.get('content-type') || '';
      assert.ok(ct.includes('text/markdown'), `Expected text/markdown, got ${ct}`);
      const vary = res.headers.get('vary') || '';
      assert.ok(vary.toLowerCase().includes('accept'), `Expected Vary to include Accept, got ${vary}`);
      const cdnCc = res.headers.get('cdn-cache-control') || '';
      assert.strictEqual(cdnCc, 'no-store');
      const body = await res.text();
      assert.ok(body.length > 20);
      assert.ok(body.includes('https://sabeq.org/openapi.json'));
      assert.ok(body.includes('https://sabeq.org/llms.txt'));
      assert.ok(body.includes('https://sabeq.org/sitemap.xml'));
    });

    // 2. Structured JSON error for API 404
    await t.test('JSON error response on nonexistent API path', async () => {
      const res = await fetch(`${baseUrl}/v1/nonexistent-endpoint`, {
        headers: { 'Accept': 'application/json' }
      });
      assert.strictEqual(res.status, 404);
      const ct = res.headers.get('content-type') || '';
      assert.ok(ct.includes('json'), `Expected json, got ${ct}`);
      const data = await res.json();
      assert.strictEqual(data.status, 404);
      assert.strictEqual(data.error.code, 'ENDPOINT_NOT_FOUND');
      assert.ok(data.error.hint);
      assert.ok(data.error.docs_url);
    });

    // 3. Markdown content negotiation on Homepage (acceptmarkdown.com)
    await t.test('Homepage Content Negotiation: text/markdown vs text/html', async () => {
      // Markdown request
      const mdRes = await fetch(`${baseUrl}/`, {
        headers: { 'Accept': 'text/markdown' }
      });
      assert.strictEqual(mdRes.status, 200);
      const mdCt = mdRes.headers.get('content-type') || '';
      assert.ok(mdCt.includes('text/markdown'), `Expected text/markdown, got ${mdCt}`);
      const mdVary = mdRes.headers.get('vary') || '';
      assert.ok(mdVary.toLowerCase().includes('accept'), `Vary must include Accept, got ${mdVary}`);
      const mdBody = await mdRes.text();
      assert.ok(mdBody.includes('# Sabeq // سابق'));

      // HTML request
      const htmlRes = await fetch(`${baseUrl}/`, {
        headers: { 'Accept': 'text/html' }
      });
      assert.strictEqual(htmlRes.status, 200);
      const htmlCt = htmlRes.headers.get('content-type') || '';
      assert.ok(htmlCt.includes('text/html'), `Expected text/html, got ${htmlCt}`);
      const htmlVary = htmlRes.headers.get('vary') || '';
      assert.ok(htmlVary.toLowerCase().includes('accept'), `Vary must include Accept, got ${htmlVary}`);
      const htmlBody = await htmlRes.text();
      assert.ok(htmlBody.includes('<!DOCTYPE html>') || htmlBody.includes('<html'));
    });

    // 4. API Versioning (/v1/) and Rate Limit response headers
    await t.test('API Versioning and RFC RateLimit headers on /v1/ endpoints', async () => {
      const res = await fetch(`${baseUrl}/v1/indices/overview?swing=1w`, {
        headers: { 'Accept': 'application/json' }
      });
      assert.strictEqual(res.status, 200);
      const apiVer = res.headers.get('api-version');
      assert.strictEqual(apiVer, '1.0.0');

      // Rate limit headers
      const rlLimit = res.headers.get('ratelimit-limit');
      assert.strictEqual(rlLimit, '120');
      const rlRemaining = res.headers.get('ratelimit-remaining');
      assert.ok(rlRemaining !== null);
      const rlPolicy = res.headers.get('ratelimit-policy');
      assert.ok(rlPolicy.includes('120;w=60'));
    });

    // 5. CLI Documentation & install.sh endpoints
    await t.test('CLI Documentation and install.sh endpoint', async () => {
      const cliRes = await fetch(`${baseUrl}/cli`, {
        headers: { 'Accept': 'text/markdown' }
      });
      assert.strictEqual(cliRes.status, 200);
      const cliBody = await cliRes.text();
      assert.ok(cliBody.includes('Sabeq CLI'));
      assert.ok(cliBody.includes('npx sabeq status'));

      const installRes = await fetch(`${baseUrl}/install.sh`);
      assert.strictEqual(installRes.status, 200);
      const script = await installRes.text();
      assert.ok(script.includes('#!/usr/bin/env bash'));
      assert.ok(script.includes('Sabeq CLI Installer'));
    });

  } finally {
    serverProc.kill('SIGINT');
  }
});
