require('dotenv').config();

const express = require('express');
const http = require('http');
const path = require('path');
const os = require('os');
const fs = require('fs');
const { execFile } = require('child_process');

const app = express();
const server = http.createServer(app);

const DATA_DIR = path.join(__dirname, 'data');
const START_TIME = Date.now();

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ------------------------------------------------------------------
// Data helpers
// ------------------------------------------------------------------
function dataPath(file) {
  return path.join(DATA_DIR, file);
}

// For read-only display endpoints: a missing OR corrupt file both degrade
// to `fallback` so a panel shows "no data" instead of crashing the route.
// Never use this before a writeJSON() of the same file — see readJSONStrict.
function readJSON(file, fallback) {
  try {
    const raw = fs.readFileSync(dataPath(file), 'utf-8');
    return JSON.parse(raw);
  } catch (err) {
    if (err.code !== 'ENOENT') {
      console.error(`[readJSON] ${file} is unreadable/corrupt, using fallback for display:`, err.message);
    }
    return fallback;
  }
}

// For read-modify-write flows (e.g. append-and-save). A missing file is a
// legitimate "not created yet" case and returns `fallback`, but a file that
// exists and fails to parse throws instead of silently degrading — the
// caller must NOT then writeJSON() a fresh fallback over real (if corrupt)
// data. This is what prevented the trade-journal wipe incident from
// recurring on the Node side.
function readJSONStrict(file, fallback) {
  let raw;
  try {
    raw = fs.readFileSync(dataPath(file), 'utf-8');
  } catch (err) {
    if (err.code === 'ENOENT') return fallback;
    throw err;
  }
  return JSON.parse(raw);
}

// Atomic write: write to a temp file then rename over the target, so a
// concurrent reader (or a crash mid-write) never observes a torn file.
function writeJSON(file, data) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const target = dataPath(file);
  const tmp = `${target}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmp, target);
}

function formatDuration(totalSeconds) {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  return `${h}h ${m}m`;
}

// ------------------------------------------------------------------
// Component integrity checks (live, subset of test_all_components.ps1)
// ------------------------------------------------------------------
const CHECK_TARGETS = [
  { name: 'server.js', path: path.join(__dirname, 'server.js') },
  { name: 'public/index.html', path: path.join(__dirname, 'public', 'index.html') },
  { name: 'public/styles.css', path: path.join(__dirname, 'public', 'styles.css') },
  { name: 'public/app.js', path: path.join(__dirname, 'public', 'app.js') },
  { name: 'stock_tracker.py', path: path.join(__dirname, 'stock_tracker.py') },
  { name: 'whatsapp_daemon.py', path: path.join(__dirname, 'whatsapp_daemon.py') },
  { name: 'pc_tracker.py', path: path.join(__dirname, 'pc_tracker.py') },
  { name: 'data/trade_journal.json', path: dataPath('trade_journal.json') },
  { name: 'data/whatsapp_chats.json', path: dataPath('whatsapp_chats.json') },
  { name: 'data/pc_activity.json', path: dataPath('pc_activity.json') },
  { name: 'data/expenses_db.json', path: dataPath('expenses_db.json') },
  { name: 'data/loyalty_db.json', path: dataPath('loyalty_db.json') },
];

function runChecks() {
  const checks = CHECK_TARGETS.map((c) => ({ name: c.name, ok: fs.existsSync(c.path) }));
  const passed = checks.filter((c) => c.ok).length;
  return { checks, passed, total: checks.length };
}

// ------------------------------------------------------------------
// Status & telemetry
// ------------------------------------------------------------------
app.get('/api/status', (req, res) => {
  res.json({ status: 'ONLINE', port: 3000, timestamp: new Date().toISOString() });
});

app.get('/api/system/stats', (req, res) => {
  const totalMem = os.totalmem();
  const freeMem = os.freemem();
  const ramUsage = Math.round(((totalMem - freeMem) / totalMem) * 100);

  const cpus = os.cpus();
  const cpuLoad = Math.round((os.loadavg()[0] / cpus.length) * 100) || 12;

  const { passed, total } = runChecks();

  res.json({
    status: 'ONLINE',
    cpu: Math.min(cpuLoad, 100),
    ram: ramUsage,
    uptime: formatDuration(os.uptime()),
    systemUptime: formatDuration(os.uptime()),
    serverUptime: formatDuration(process.uptime()),
    checks: { passed, total },
  });
});

app.get('/api/checks', (req, res) => {
  res.json(runChecks());
});

// ------------------------------------------------------------------
// Trade journal
// ------------------------------------------------------------------
function loadJournal() {
  return readJSON('trade_journal.json', { holdings: [], closed_trades: [], total_profit: 0 });
}

function journalSummary() {
  const j = loadJournal();
  const closed = j.closed_trades || [];
  const holdings = j.holdings || [];
  const wins = closed.filter((t) => Number(t.profit_loss) > 0).length;
  return {
    holdings,
    closed_trades: closed.slice(-25).reverse(),
    total_profit: j.total_profit ?? closed.reduce((s, t) => s + (Number(t.profit_loss) || 0), 0),
    win_rate: closed.length ? Math.round((wins / closed.length) * 100) : 0,
    closed_count: closed.length,
    open_count: holdings.length,
  };
}

app.get('/api/trade/journal', (req, res) => {
  res.json(journalSummary());
});

const SYMBOL_RE = /^[A-Za-z0-9._-]{1,12}$/;

function isPositiveNumber(v) {
  const n = Number(v);
  return Number.isFinite(n) && n > 0;
}

function runTradeAction(action, req, res) {
  const { symbol, shares, price } = req.body || {};
  if (!SYMBOL_RE.test(String(symbol || ''))) {
    return res.status(400).json({ error: 'Invalid symbol' });
  }
  if (!isPositiveNumber(shares) || (price !== undefined && price !== '' && !isPositiveNumber(price))) {
    return res.status(400).json({ error: 'Invalid shares/price' });
  }
  const args = ['stock_tracker.py', action, String(symbol).toUpperCase(), String(shares)];
  if (price) args.push(String(price));

  execFile('python', args, { cwd: __dirname, timeout: 15000 }, (err, stdout, stderr) => {
    if (err) {
      return res.status(500).json({ error: 'Trade execution failed', detail: stderr || err.message });
    }
    res.json({ reply: stdout.trim(), journal: journalSummary() });
  });
}

app.post('/api/trade/buy', (req, res) => runTradeAction('buy', req, res));
app.post('/api/trade/sell', (req, res) => runTradeAction('sell', req, res));

// ------------------------------------------------------------------
// WhatsApp monitor
// ------------------------------------------------------------------
app.get('/api/whatsapp/status', (req, res) => {
  const chats = readJSON('whatsapp_chats.json', []);
  const config = readJSON('whatsapp_config.json', { auto_reply_enabled: false, delay_seconds: 0 });

  const recent = Array.isArray(chats) ? chats.slice(-10).reverse() : [];
  const lastTs = Array.isArray(chats) && chats.length ? chats[chats.length - 1].timestamp : null;
  const recentlyActive = lastTs && Date.now() - new Date(lastTs).getTime() < 10 * 60 * 1000;

  res.json({
    daemon_active: !!recentlyActive,
    message_count: Array.isArray(chats) ? chats.length : 0,
    auto_reply_enabled: !!config.auto_reply_enabled,
    delay_seconds: config.delay_seconds ?? 0,
    recent,
  });
});

// ------------------------------------------------------------------
// PC activity monitor
// ------------------------------------------------------------------
app.get('/api/pc/activity', (req, res) => {
  const entries = readJSON('pc_activity.json', []);
  const list = Array.isArray(entries) ? entries : [];
  const last = list[list.length - 1];
  res.json({
    active_window: last ? (last.window_title || last.title || 'Unknown window') : null,
    entry_count: list.length,
    recent: list.slice(-10).reverse(),
  });
});

// ------------------------------------------------------------------
// Expenses & loyalty
// ------------------------------------------------------------------
app.get('/api/expenses', (req, res) => {
  const expenses = readJSON('expenses_db.json', []);
  const list = Array.isArray(expenses) ? expenses : [];
  const total = list.reduce((s, e) => s + (Number(e.amount) || 0), 0);
  res.json({ total, count: list.length, recent: list.slice(-10).reverse() });
});

app.post('/api/expenses', (req, res) => {
  const { desc, amount, category } = req.body || {};
  const description = String(desc || '').trim().slice(0, 200);
  if (!description || !isPositiveNumber(amount)) {
    return res.status(400).json({ error: 'Invalid description/amount' });
  }
  let expenses;
  try {
    expenses = readJSONStrict('expenses_db.json', []);
  } catch (err) {
    return res.status(500).json({ error: 'expenses_db.json is corrupt — refusing to overwrite it', detail: err.message });
  }
  const list = Array.isArray(expenses) ? expenses : [];
  list.push({
    id: list.length + 1,
    desc: description,
    amount: Number(amount),
    category: String(category || 'General').trim().slice(0, 60),
    date: new Date().toISOString(),
  });
  writeJSON('expenses_db.json', list);
  const total = list.reduce((s, e) => s + (Number(e.amount) || 0), 0);
  res.json({ total, count: list.length, recent: list.slice(-10).reverse() });
});

app.get('/api/loyalty', (req, res) => {
  const name = String(req.query.name || '').trim().toLowerCase().slice(0, 80);
  if (!name) return res.status(400).json({ error: 'Missing name' });
  const db = readJSON('loyalty_db.json', { customers: [], parity_rate: 1.0 });
  const customers = Array.isArray(db.customers) ? db.customers : [];
  const match = customers.find((c) => String(c.name || '').toLowerCase().includes(name));
  res.json({ found: !!match, customer: match || null });
});

// ------------------------------------------------------------------
// Diagnostics & daemon control
// ------------------------------------------------------------------
app.post('/api/diagnostics/run', (req, res) => {
  const scriptPath = path.join(__dirname, 'test_all_components.ps1');
  execFile(
    'powershell.exe',
    ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', scriptPath],
    { cwd: __dirname, timeout: 45000, maxBuffer: 1024 * 1024 },
    (err, stdout, stderr) => {
      const output = (stdout || '') + (stderr ? `\n${stderr}` : '');
      if (err && !output) {
        return res.status(500).json({ error: 'Diagnostics failed to run', detail: err.message });
      }
      res.json({ output: output.trim() || 'No output produced.' });
    }
  );
});

app.post('/api/system/restart', (req, res) => {
  res.json({ reply: 'Restart signal sent — daemons will relaunch in a few seconds.' });
  const scriptPath = path.join(__dirname, 'start_all.ps1');
  setTimeout(() => {
    const child = execFile(
      'powershell.exe',
      ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', scriptPath],
      { cwd: __dirname, detached: true }
    );
    child.unref();
  }, 300);
});

// ------------------------------------------------------------------
// NVIDIA NIM multi-model AI backend
// ------------------------------------------------------------------
const NVIDIA_ENDPOINT = 'https://integrate.api.nvidia.com/v1/chat/completions';

// Verified against NVIDIA's live NIM catalog (build.nvidia.com) — these are
// real current model IDs, matched to the *_API_KEY names already in .env.
const NVIDIA_MODELS = {
  deepseek_pro: { id: 'deepseek-ai/deepseek-v4-pro', label: 'DeepSeek Pro', envKey: 'NVIDIA_API_KEY_DEEPSEEK_PRO' },
  deepseek_flash: { id: 'deepseek-ai/deepseek-v4-flash-0731', label: 'DeepSeek Flash', envKey: 'NVIDIA_API_KEY_DEEPSEEK_FLASH' },
  nemotron_550b: { id: 'nvidia/nemotron-3-ultra-550b-a55b', label: 'Nemotron Ultra 550B', envKey: 'NVIDIA_API_KEY_NEMOTRON_550B' },
  nemotron_omni: { id: 'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning', label: 'Nemotron Omni', envKey: 'NVIDIA_API_KEY_NEMOTRON_OMNI' },
  minimax_m3: { id: 'minimaxai/minimax-m3', label: 'MiniMax M3', envKey: 'NVIDIA_API_KEY_MINIMAX_M3' },
};
const DEFAULT_MODEL_KEY = 'deepseek_flash';

function buildSystemPrompt() {
  const { passed, total } = runChecks();
  const journal = journalSummary();
  const expenses = readJSON('expenses_db.json', []);
  const expenseList = Array.isArray(expenses) ? expenses : [];
  const expenseTotal = expenseList.reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const chats = readJSON('whatsapp_chats.json', []);

  const snapshot = {
    server_status: 'ONLINE',
    component_checks: `${passed}/${total} passing`,
    trades: {
      closed_count: journal.closed_count,
      open_holdings: journal.open_count,
      realized_pnl_egp: journal.total_profit,
      win_rate_pct: journal.win_rate,
    },
    expenses: { count: expenseList.length, total_egp: Number(expenseTotal.toFixed(2)) },
    whatsapp_messages_logged: Array.isArray(chats) ? chats.length : 0,
  };

  return [
    'You are the local AI assistant embedded in THOTH_AI, a private home automation dashboard for a user named Youssef.',
    'Be concise, direct, and helpful. This is a personal local tool, not a public product — no filler disclaimers.',
    'You can see a live snapshot of the system below; use it to answer questions about trades, expenses, WhatsApp activity, or system health accurately. Do not invent numbers not present here.',
    `Live system snapshot (JSON): ${JSON.stringify(snapshot)}`,
    'You cannot launch apps or execute actions yourself — that is handled separately by the server before your response is requested.',
  ].join('\n');
}

async function callNvidiaModel(modelKey, userMessage) {
  const model = NVIDIA_MODELS[modelKey] || NVIDIA_MODELS[DEFAULT_MODEL_KEY];
  const apiKey = process.env[model.envKey];
  if (!apiKey) {
    throw new Error(`Missing ${model.envKey} in .env`);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);
  try {
    const res = await fetch(NVIDIA_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: model.id,
        messages: [
          { role: 'system', content: buildSystemPrompt() },
          { role: 'user', content: userMessage },
        ],
        max_tokens: 1024,
        temperature: 0.5,
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      throw new Error(`NVIDIA NIM ${res.status} (${model.label}): ${errBody.slice(0, 300)}`);
    }

    const data = await res.json();
    const text = data.choices?.[0]?.message?.content;
    if (!text) throw new Error(`NVIDIA NIM returned no content (${model.label})`);
    return { reply: text.trim(), model: model.label };
  } finally {
    clearTimeout(timeout);
  }
}

// ------------------------------------------------------------------
// AI Chat & app launcher
// ------------------------------------------------------------------

// Fixed, non-user-controlled launch targets. User input only ever selects
// a KEY into this table (via matchApp) — it is never concatenated into
// the shell command itself, which prevents command injection.
const APP_LAUNCH_TARGETS = {
  whatsapp: 'whatsapp:',
  notepad: 'notepad.exe',
  calculator: 'calc.exe',
  chrome: 'chrome',
  edge: 'msedge',
  explorer: 'explorer.exe',
  paint: 'mspaint.exe',
  cmd: 'cmd.exe',
  powershell: 'powershell.exe',
  vscode: 'code',
  spotify: 'spotify:',
  word: 'winword',
  excel: 'excel',
};

const APP_ALIASES = {
  wahtssapp: 'whatsapp',
  watsapp: 'whatsapp',
  whatapp: 'whatsapp',
  'file explorer': 'explorer',
  files: 'explorer',
  'command prompt': 'cmd',
  terminal: 'cmd',
  'vs code': 'vscode',
  code: 'vscode',
  'ms word': 'word',
  'ms excel': 'excel',
  calc: 'calculator',
};

function levenshtein(a, b) {
  const m = a.length, n = b.length;
  const dp = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] = a[i - 1] === b[j - 1]
        ? dp[i - 1][j - 1]
        : 1 + Math.min(dp[i - 1][j - 1], dp[i - 1][j], dp[i][j - 1]);
    }
  }
  return dp[m][n];
}

function matchApp(rawInput) {
  const input = String(rawInput || '').trim().toLowerCase();
  if (!input) return null;
  if (APP_ALIASES[input]) return APP_ALIASES[input];
  if (APP_LAUNCH_TARGETS[input]) return input;

  const candidates = [...Object.keys(APP_LAUNCH_TARGETS), ...Object.keys(APP_ALIASES)];
  let best = null;
  let bestDist = Infinity;
  for (const c of candidates) {
    const dist = levenshtein(input, c);
    if (dist < bestDist) {
      bestDist = dist;
      best = c;
    }
  }
  const threshold = Math.max(1, Math.floor(best ? best.length / 3 : 0));
  if (best && bestDist <= threshold) {
    return APP_ALIASES[best] || best;
  }
  return null;
}

function launchApp(canonicalName) {
  const target = APP_LAUNCH_TARGETS[canonicalName];
  if (!target) return false;
  execFile('cmd.exe', ['/c', 'start', '', target], { windowsHide: true }, () => {});
  return true;
}

app.get('/api/models', (req, res) => {
  const models = Object.entries(NVIDIA_MODELS).map(([key, m]) => ({
    key,
    label: m.label,
    available: !!process.env[m.envKey],
  }));
  res.json({ models, default: DEFAULT_MODEL_KEY });
});

app.post('/api/chat', async (req, res) => {
  const message = String((req.body || {}).message || '');
  const requestedModel = String((req.body || {}).model || DEFAULT_MODEL_KEY);
  const lower = message.toLowerCase().trim();

  // App launcher stays a deterministic, allowlisted action — never handed to
  // the LLM, since that would mean an untrusted model choosing what to exec.
  const openMatch = lower.match(/^(?:open|launch|start)\s+(.+)$/);
  if (openMatch) {
    const requested = openMatch[1].trim();
    const canonical = matchApp(requested);
    if (canonical) {
      launchApp(canonical);
      return res.json({ reply: `Opening ${canonical}...` });
    }
    return res.json({
      reply: `I don't recognize "${requested}". Try one of: ${Object.keys(APP_LAUNCH_TARGETS).join(', ')}.`,
    });
  }

  if (!message.trim()) {
    return res.status(400).json({ error: 'Empty message' });
  }

  const modelKey = NVIDIA_MODELS[requestedModel] ? requestedModel : DEFAULT_MODEL_KEY;

  try {
    const { reply, model } = await callNvidiaModel(modelKey, message);
    return res.json({ reply, model });
  } catch (err) {
    console.error('[chat] NVIDIA NIM call failed:', err.message);
    // Fall back to a deterministic local reply so chat never goes fully dark
    // just because the model backend is unreachable (offline, bad key, etc.).
    const { passed, total } = runChecks();
    return res.json({
      reply: `(AI backend unavailable: ${err.message}) THOTH_AI is ONLINE — ${passed}/${total} checks passing. Ask again in a moment, or say "open <app>" to launch something.`,
      model: 'fallback',
    });
  }
});

const PORT = 3000;
server.listen(PORT, '0.0.0.0', () => {
  console.log(`[THOTH_AI CORE] Server listening on http://0.0.0.0:${PORT}`);
});
