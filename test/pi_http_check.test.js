const assert = require('assert');
const http = require('http');

function checkUrl(urlPath, headers = {}) {
  return new Promise((resolve, reject) => {
    const req = http.get(`http://192.168.1.41:3000${urlPath}`, { headers, timeout: 30000 }, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        resolve({ statusCode: res.statusCode, headers: res.headers, body });
      });
    });
    req.on('error', reject);
    req.on('timeout', () => {
      req.destroy();
      reject(new Error(`Timeout fetching ${urlPath}`));
    });
  });
}

async function run() {
  console.log('Verifying HTTP endpoints on Raspberry Pi (192.168.1.41:3000)...');
  
  // 1. Root / (Sabeq Main Page)
  const rootRes = await checkUrl('/');
  console.log(`- GET / => HTTP ${rootRes.statusCode}`);
  assert.strictEqual(rootRes.statusCode, 200, 'Root must return HTTP 200');
  assert.match(rootRes.body, /sabeq/i, 'Root must return sabeq branding');
  assert.match(rootRes.body, /Egyptian Exchange|EGX/i, 'Root must mention EGX');

  // 2. SVG Logo
  const svgRes = await checkUrl('/icons/sabeq_logo.svg');
  console.log(`- GET /icons/sabeq_logo.svg => HTTP ${svgRes.statusCode}`);
  assert.strictEqual(svgRes.statusCode, 200, 'SVG logo must return HTTP 200');

  // 3. Gateway /login
  const loginRes = await checkUrl('/login');
  console.log(`- GET /login => HTTP ${loginRes.statusCode}`);
  assert.strictEqual(loginRes.statusCode, 200, 'Gateway /login must return HTTP 200');
  assert.match(loginRes.body, /sabeq/i, 'login must feature sabeq branding');
  assert.match(loginRes.body, /Before it becomes obvious\./, 'login must feature official tagline');

  // 4. Live Login POST check
  const postData = JSON.stringify({ username: 'ahmed', password: 'Ahmed512012@@' });
  const loginPostRes = await new Promise((resolve, reject) => {
    const postReq = http.request('http://192.168.1.41:3000/api/client-scanner/auth/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData)
      },
      timeout: 10000
    }, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => resolve({ statusCode: res.statusCode, headers: res.headers, body }));
    });
    postReq.on('error', reject);
    postReq.write(postData);
    postReq.end();
  });
  console.log(`- POST /api/client-scanner/auth/login => HTTP ${loginPostRes.statusCode}`);
  assert.strictEqual(loginPostRes.statusCode, 200, 'Login must return HTTP 200');
  const loginData = JSON.parse(loginPostRes.body);
  assert.strictEqual(loginData.ok, true, 'loginData.ok must be true');
  assert.strictEqual(loginData.isDeveloper, true, 'isDeveloper must be true');
  assert.ok(loginData.token, 'Session token must be present');
  console.log(`  Live Developer token minted: ${loginData.token.substring(0, 24)}...`);
  const authHeader = { 'Authorization': `Bearer ${loginData.token}` };

  // 5. API Top 5 (Authenticated)
  const top5Res = await checkUrl('/api/sabeq/top5', authHeader);
  console.log(`- GET /api/sabeq/top5 => HTTP ${top5Res.statusCode}`);
  assert.strictEqual(top5Res.statusCode, 200, '/api/sabeq/top5 must return HTTP 200');
  const top5Data = JSON.parse(top5Res.body);
  assert.strictEqual(top5Data.ok, true, 'top5Data.ok must be true');
  assert.strictEqual(top5Data.top5Week.length, 5, 'top5Week must have 5 items');
  assert.strictEqual(top5Data.top5Day.length, 5, 'top5Day must have 5 items');
  console.log(`  Top 5 1-Week #1: ${top5Data.top5Week[0].symbol} (Score: ${top5Data.top5Week[0].score})`);
  console.log(`  Top 5 1-Day #1: ${top5Data.top5Day[0].symbol} (Score: ${top5Data.top5Day[0].score})`);

  // 6. API Predictions (Authenticated)
  const predRes = await checkUrl('/api/sabeq/predictions', authHeader);
  console.log(`- GET /api/sabeq/predictions => HTTP ${predRes.statusCode}`);
  assert.strictEqual(predRes.statusCode, 200, '/api/sabeq/predictions must return HTTP 200');
  const predData = JSON.parse(predRes.body);
  assert.strictEqual(predData.ok, true, 'predData.ok must be true');
  assert.strictEqual(predData.top5Week.length, 5, 'predictions top5Week must have 5 items');
  assert.strictEqual(predData.top5Day.length, 5, 'predictions top5Day must have 5 items');

  // 7. Payment Page: Step 2 InstaPay & Debit Card Disabled / Coming Soon
  const payRes = await checkUrl('/payment');
  console.log(`- GET /payment => HTTP ${payRes.statusCode}`);
  assert.strictEqual(payRes.statusCode, 200, 'Payment page must return HTTP 200');
  assert.match(payRes.body, /tabInstapay/, 'Payment page must contain InstaPay tab');
  assert.match(payRes.body, /id="tabCardBtn"[^>]*disabled/, 'Payment page must have disabled Debit Card button');
  assert.match(payRes.body, /Step 2: Official Transfer Details/, 'Payment page must contain Step 2: Official Transfer Details');
  assert.match(payRes.body, /cardSoonTitle/, 'Payment page must feature Card Coming Soon section');
  assert.match(payRes.body, /01100093333/, 'Payment page must contain InstaPay phone');

  // 8. /v1/ Public Endpoint RFC RateLimit headers
  const v1Res = await checkUrl('/v1/indices/overview?swing=1w');
  console.log(`- GET /v1/indices/overview => HTTP ${v1Res.statusCode}`);
  assert.strictEqual(v1Res.statusCode, 200, '/v1/indices/overview must return HTTP 200');
  const rLimit = v1Res.headers['ratelimit-limit'];
  console.log(`  v1 RateLimit-Limit header: ${rLimit}`);
  assert.strictEqual(rLimit, '120', 'v1 RateLimit-Limit must be 120');

  // 9. Developer Alias Sign-in with "ahmed elgazzar" and "ahmed512012"
  const aliasData = JSON.stringify({ email: 'ahmed elgazzar', password: 'ahmed512012' });
  const aliasPostRes = await new Promise((resolve, reject) => {
    const postReq = http.request('http://192.168.1.41:3000/api/client-scanner/auth/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(aliasData)
      },
      timeout: 10000
    }, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => resolve({ statusCode: res.statusCode, headers: res.headers, body }));
    });
    postReq.on('error', reject);
    postReq.write(aliasData);
    postReq.end();
  });
  console.log(`- POST /api/client-scanner/auth/login (alias: ahmed elgazzar) => HTTP ${aliasPostRes.statusCode}`);
  assert.strictEqual(aliasPostRes.statusCode, 200, 'Alias login must succeed with HTTP 200');
  const aliasJson = JSON.parse(aliasPostRes.body);
  assert.strictEqual(aliasJson.ok, true, 'aliasJson.ok must be true');
  assert.strictEqual(aliasJson.isDeveloper, true, 'isDeveloper must be true for Ahmed Elgazzar');
  console.log('  Developer Ahmed Elgazzar authenticated seamlessly with alias!');

  // 10. Protected Terminal Page Step 2 modal check
  const termRes = await checkUrl('/terminal', authHeader);
  console.log(`- GET /terminal (authenticated) => HTTP ${termRes.statusCode}`);
  assert.strictEqual(termRes.statusCode, 200, '/terminal must return HTTP 200');
  assert.match(termRes.body, /id="titleStep2"/, 'Terminal must contain #titleStep2 for Step 2');
  assert.match(termRes.body, /id="tabPayCard"[^>]*disabled/, 'Terminal must have disabled #tabPayCard');

  console.log('\nAll Raspberry Pi HTTP endpoints and new features verified successfully!');
}

run().catch(err => {
  console.error('Pi verification failed:', err);
  process.exit(1);
});
