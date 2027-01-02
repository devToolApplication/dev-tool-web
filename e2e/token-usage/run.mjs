import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, writeFile, appendFile, readFile, readdir, mkdtemp, rm } from 'node:fs/promises';
import path from 'node:path';
import { randomBytes, randomUUID } from 'node:crypto';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { chromium, request as playwrightRequest } from '@playwright/test';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(scriptDir, '../..');
const sdkRepo = '/home/user/ai-agent-sdk-service';
const mcrsRepo = '/home/user/ai-agent-mcrs';
const evidenceDir = process.env.EVIDENCE_DIR || path.join('/tmp', `e2e-token-usage-${Date.now()}`);
const logDir = path.join(evidenceDir, 'logs');
const screenshotsDir = path.join(evidenceDir, 'screenshots');
const sdkBase = 'http://127.0.0.1:8080';
const mcrsBase = 'http://127.0.0.1:31001/ai-agent-mcrs';
const mcrsAdmin = `${mcrsBase}/v1/admin`;
const keycloakOrigin = 'https://keycloak.169.58.153.62.nip.io';
const apiOrigin = 'https://api.169.58.153.62.nip.io';
const prefix = `e2e-token-usage-${randomUUID()}`;
const databaseName = `e2e_token_usage_${randomBytes(8).toString('hex')}`;
const testIds = ['E2E-01', 'E2E-02', 'E2E-03', 'E2E-04', 'E2E-05', 'E2E-06', 'E2E-07', 'E2E-08', 'E2E-09'];
const results = new Map(testIds.map((id) => [id, { status: 'NOT-RUN', details: 'Chưa tới lượt chạy.' }]));
const requestLog = path.join(evidenceDir, 'requests.jsonl');
const startedAt = new Date().toISOString();
const explicitRedactions = new Set([process.env.WEB_USERNAME, process.env.WEB_PASSWORD].filter(Boolean));
const children = new Set();
const serverProcesses = new Map();
const scopeRegistry = new Set();
let mongoClient;
let db;
let browser;
let browserContext;
let page;
let keycloakRequest;
let userToken;
let serviceToken;
let proxyServer;
let delayedReportOnce = false;
let fatalReason;
let postgresName;
let postgresLogProcess;
let javaTrustDir;
let chromiumHome;
let sdkRuntimeDir;
let mcrsBuildDir;
let mcrsWorkspaceDir;

const sdkRequire = createRequire(path.join(sdkRepo, 'package.json'));
const { MongoClient } = sdkRequire('mongodb');

await mkdir(logDir, { recursive: true, mode: 0o700 });
await mkdir(screenshotsDir, { recursive: true, mode: 0o700 });
await writeFile(requestLog, '', { mode: 0o600 });

function scrubText(input) {
  let text = String(input);
  for (const value of explicitRedactions) text = text.replaceAll(value, '[REDACTED]');
  return text
    .replace(/((?:"|')?(?:authorization|access_token|refresh_token|id_token|client_secret|password|secret|username|user.?id)(?:"|')?\s*[:=]\s*["']?)(?:bearer\s+)?[^\s,"';}]+/gi, '$1[REDACTED]')
    .replace(/((?:"|')?(?:cookie|set-cookie)(?:"|')?\s*[:=]\s*).*/gi, '$1[REDACTED]')
    .replace(/\b(?:mongodb(?:\+srv)?|postgres(?:ql)?|redis|kafka):\/\/[^\s"'<>]+/gi, '[CONNECTION-STRING-REDACTED]')
    .replace(/\bjdbc:[^\s"'<>]+/gi, '[CONNECTION-STRING-REDACTED]')
    .replace(/\beyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g, '[JWT-REDACTED]')
    .replace(/(https?:\/\/)[^/@\s]+:[^/@\s]+@/gi, '$1[REDACTED]@');
}

function redact(value, key = '') {
  if (/authorization|cookie|password|secret|access.?token|refresh.?token|id.?token/i.test(key)) {
    return '[REDACTED]';
  }
  if (typeof value === 'string') return scrubText(value);
  if (Array.isArray(value)) return value.map((item) => redact(item));
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([childKey, child]) => [childKey, redact(child, childKey)]));
  }
  return value;
}

async function logLine(file, text) {
  await appendFile(file, `${scrubText(text)}\n`, { mode: 0o600 });
}

async function setupJavaCa() {
  const caBundle = process.env.E2E_CA_BUNDLE || process.env.NODE_EXTRA_CA_CERTS || '/root/.ccr/ca-bundle.crt';
  const contents = await readFile(caBundle, 'utf8');
  const certificates = contents.match(/-----BEGIN CERTIFICATE-----[\s\S]*?-----END CERTIFICATE-----/g) || [];
  assert.ok(certificates.length, 'Java CA bundle contains no certificates.');
  javaTrustDir = await mkdtemp(path.join(tmpdir(), 'e2e-token-usage-ca-'));
  chromiumHome = path.join(javaTrustDir, 'chromium-home');
  const nssDatabase = path.join(chromiumHome, '.pki', 'nssdb');
  await mkdir(nssDatabase, { recursive: true });
  const initialized = await capture('certutil', ['-N', '-d', `sql:${nssDatabase}`, '--empty-password']);
  assert.notEqual(initialized, 'unavailable', 'Could not initialize Chromium NSS trust store.');
  const truststore = path.join(javaTrustDir, 'truststore.p12');
  for (const [index, certificate] of certificates.entries()) {
    const certificatePath = path.join(javaTrustDir, `ca-${index}.pem`);
    await writeFile(certificatePath, `${certificate}\n`, { mode: 0o600 });
    const imported = await capture('keytool', [
      '-importcert', '-noprompt', '-trustcacerts', '-storetype', 'PKCS12',
      '-keystore', truststore, '-storepass', 'changeit', '-alias', `e2e-ca-${index}`, '-file', certificatePath,
    ]);
    assert.notEqual(imported, 'unavailable', 'Could not load CA into the temporary Java truststore.');
    const browserImported = await capture('certutil', [
      '-A', '-d', `sql:${nssDatabase}`, '-n', `e2e-ca-${index}`, '-t', 'C,,', '-i', certificatePath,
    ]);
    assert.notEqual(browserImported, 'unavailable', 'Could not load CA into Chromium NSS trust store.');
  }
  return truststore;
}

async function recordHttp(method, url, status, body) {
  const record = redact({ at: new Date().toISOString(), method, url, status, response: body });
  await appendFile(requestLog, `${JSON.stringify(record)}\n`, { mode: 0o600 });
}

function cleanError(error) {
  const message = error instanceof Error ? error.message : String(error);
  return scrubText(message).replace(/\s+/g, ' ').slice(0, 1000);
}

async function currentCommits() {
  const entries = await Promise.all([
    ['sdk', sdkRepo],
    ['mcrs', mcrsRepo],
    ['web', repo],
  ].map(async ([name, cwd]) => [name, await capture('git', ['-C', cwd, 'rev-parse', '--short', 'HEAD'])]));
  return Object.fromEntries(entries);
}

function capture(command, args, cwd = repo) {
  const child = spawn(command, args, { cwd, encoding: 'utf8' });
  const chunks = [];
  child.stdout?.on('data', (chunk) => chunks.push(String(chunk)));
  child.stderr?.on('data', (chunk) => chunks.push(String(chunk)));
  return new Promise((resolve) => {
    child.on('error', () => resolve('unavailable'));
    child.on('close', (code) => resolve(code === 0 ? chunks.join('').trim() : 'unavailable'));
  });
}

async function runCase(id, action) {
  const caseStarted = new Date().toISOString();
  try {
    const outcome = await action();
    const status = outcome?.status || 'PASS';
    const details = outcome?.details || 'Các assertion của case đều đạt.';
    results.set(id, { status, details, started: caseStarted, ended: new Date().toISOString() });
    console.log(`${id} ${status}: ${scrubText(details)}`);
  } catch (error) {
    const details = cleanError(error);
    results.set(id, { status: 'FAIL', details, started: caseStarted, ended: new Date().toISOString() });
    console.error(`${id} FAIL: ${details}`);
    if (page) await page.screenshot({ path: path.join(screenshotsDir, `${id.toLowerCase()}-failure.png`), fullPage: true }).catch(() => {});
  }
  await writeSummary();
}

async function withScope(action) {
  const scope = new FixtureScope();
  scopeRegistry.add(scope);
  try {
    return await action(scope);
  } finally {
    await scope.cleanup();
    scopeRegistry.delete(scope);
  }
}

class FixtureScope {
  constructor() {
    this.runIds = new Set();
    this.taskIds = new Set();
    this.agentTaskIds = new Set();
    this.workflowRunIds = new Set();
    this.flowKeys = new Set();
  }

  addRun(run) {
    run.created_at ??= new Date();
    run.updated_at ??= run.created_at;
    this.runIds.add(run.taskId);
    return run;
  }

  addAgentTask(id) {
    this.agentTaskIds.add(id);
    return id;
  }

  addWorkflowRun(id) {
    this.workflowRunIds.add(id);
    return id;
  }

  addFlow(key) {
    this.flowKeys.add(key);
    return key;
  }

  async cleanup() {
    if (!db) return;
    if (this.runIds.size) {
      await db.collection('ai_task_runs').deleteMany({ taskId: { $in: [...this.runIds] } });
      await db.collection('ai_task_runs_events').deleteMany({ taskId: { $in: [...this.runIds] } });
    }
    if (this.agentTaskIds.size) {
      await db.collection('agent_tasks').deleteMany({ _id: { $in: [...this.agentTaskIds] } });
    }
    if (this.workflowRunIds.size) {
      await db.collection('workflow_runs').deleteMany({ _id: { $in: [...this.workflowRunIds] } });
    }
    if (this.flowKeys.size) {
      await db.collection('workflow_definitions').deleteMany({ _id: { $in: [...this.flowKeys] } });
      await db.collection('workflow_versions').deleteMany({ key: { $in: [...this.flowKeys] } });
    }
    const prefixRegex = new RegExp(`^${prefix}`);
    const leftovers = await Promise.all([
      db.collection('ai_task_runs').countDocuments({ taskId: prefixRegex }),
      db.collection('ai_task_runs_events').countDocuments({ taskId: prefixRegex }),
      db.collection('agent_tasks').countDocuments({ $or: [{ _id: prefixRegex }, { sdkTaskId: prefixRegex }, { idempotencyKey: prefixRegex }] }),
      db.collection('workflow_runs').countDocuments({ _id: prefixRegex }),
      db.collection('workflow_definitions').countDocuments({ _id: prefixRegex }),
      db.collection('workflow_versions').countDocuments({ key: prefixRegex }),
    ]);
    assert.equal(leftovers.reduce((sum, count) => sum + count, 0), 0, 'Fixture cleanup left prefixed records.');
  }
}

function fixtureId(label) {
  return `${prefix}-${label}-${randomUUID()}`;
}

async function selectThemeMode(mode) {
  const accountMenu = page.locator('details.header__account > summary[aria-label]');
  const themeSwitch = page.getByRole('group', { name: /appearance|giao diện/i });
  if (!(await themeSwitch.isVisible())) await accountMenu.click();
  await themeSwitch.waitFor({ state: 'visible' });
  const label = mode === 'light' ? /light|sáng/i : /dark|tối/i;
  await themeSwitch.getByRole('button', { name: label }).click();
  await accountMenu.click();
  await themeSwitch.waitFor({ state: 'hidden' });
}

function utc(value) {
  return new Date(value);
}

function runFixture(scope, { label, date, provider = 'codex', model = 'e2e-token-usage-model', input = 10, cache = 0, output = 1, status = 'COMPLETED', usageContext }) {
  const taskId = fixtureId(label);
  const completedAt = new Date(date).toISOString();
  const run = {
    taskId,
    agentCode: 'e2e-token-usage-agent',
    provider,
    model,
    status,
    created_at: utc(completedAt),
    updated_at: utc(completedAt),
    completedAt,
    result: { status, provider, execution: { usage: { inputTokens: input, cachedInputTokens: cache, outputTokens: output } } },
    ...(usageContext ? { usageContext } : {}),
  };
  scope.addRun(run);
  return run;
}

async function seedRuns(scope, fixtures) {
  const runs = fixtures.map((fixture) => runFixture(scope, fixture));
  await db.collection('ai_task_runs').insertMany(runs);
  return runs;
}

async function apiRequest(base, method, route, token, body) {
  const headers = { accept: 'application/json' };
  if (token) headers.authorization = `Bearer ${token}`;
  if (body !== undefined) headers['content-type'] = 'application/json';
  const response = await fetch(`${base}${route}`, {
    method,
    headers,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(15000),
  });
  const raw = await response.text();
  let parsed;
  try {
    parsed = raw ? JSON.parse(raw) : null;
  } catch {
    parsed = raw.slice(0, 1000);
  }
  await recordHttp(method, `${base}${route}`, response.status, { request: body, response: parsed, authorizationPresent: Boolean(token) });
  return { status: response.status, body: parsed };
}

function responseData(result) {
  return result.body?.data ?? result.body;
}

async function report(query, token = userToken) {
  const params = new URLSearchParams(query);
  const result = await apiRequest(sdkBase, 'GET', `/v1/admin/token-usage?${params}`, token);
  assert.equal(result.status, 200, `Token usage report returned ${result.status}.`);
  return responseData(result);
}

function total(item) {
  return item.newInput + item.cachedInput + item.output;
}

function vietnamDate(date) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(date);
  const part = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${part.year}-${part.month}-${part.day}`;
}

function dateRange(from, to) {
  const dates = [];
  for (let cursor = new Date(`${from}T00:00:00Z`); cursor <= new Date(`${to}T00:00:00Z`); cursor.setUTCDate(cursor.getUTCDate() + 1)) {
    dates.push(cursor.toISOString().slice(0, 10));
  }
  return dates;
}

async function independentDays(taskIds, from, to) {
  const records = await db.collection('ai_task_runs').find({ taskId: { $in: taskIds } }).toArray();
  const sums = new Map();
  for (const run of records) {
    const usage = run.result?.execution?.usage;
    if (!usage) continue;
    const date = vietnamDate(new Date(run.completedAt ?? run.created_at));
    const cachedInput = usage.cachedInputTokens ?? 0;
    const newInput = run.provider === 'claude' ? (usage.inputTokens ?? 0) : (usage.inputTokens ?? 0) - cachedInput;
    const current = sums.get(date) ?? { date, tasks: 0, newInput: 0, cachedInput: 0, output: 0 };
    current.tasks += 1;
    current.newInput += newInput;
    current.cachedInput += cachedInput;
    current.output += usage.outputTokens ?? 0;
    sums.set(date, current);
  }
  return dateRange(from, to).map((date) => sums.get(date) ?? { date, tasks: 0, newInput: 0, cachedInput: 0, output: 0 });
}

async function acquireServiceToken() {
  const config = JSON.parse(await readFile('/root/.e2e/kc.json', 'utf8'));
  for (const value of Object.values(config.secrets ?? {})) {
    if (typeof value === 'string') explicitRedactions.add(value);
  }
  const tokenUrl = resolveTokenUrl(config.base);
  const clientId = 'job-service';
  const clientSecret = config.secrets?.[clientId];
  assert.equal(typeof clientSecret, 'string', `Missing Keycloak service secret for ${clientId}.`);
  const response = await keycloakRequest.post(tokenUrl, {
    form: { grant_type: 'client_credentials', client_id: clientId, client_secret: clientSecret },
    timeout: 15000,
  });
  const body = await response.json();
  assert.equal(response.status(), 200, `Keycloak client_credentials returned ${response.status()}.`);
  assert.equal(typeof body.access_token, 'string', 'Keycloak did not return an access token.');
  return body.access_token;
}

function resolveTokenUrl(base) {
  const value = typeof base === 'string' ? base : base?.tokenUrl || base?.url || base?.baseUrl || base?.issuer;
  assert.equal(typeof value, 'string', 'Keycloak base URL is missing in the E2E credential file.');
  const url = new URL(value);
  if (url.pathname.endsWith('/protocol/openid-connect/token')) return url.toString();
  const root = url.toString().replace(/\/$/, '');
  if (url.pathname.endsWith('/protocol/openid-connect')) return `${root}/token`;
  if (url.pathname.endsWith('/realms/develop_tool_realm')) return `${root}/protocol/openid-connect/token`;
  return `${root}/realms/develop_tool_realm/protocol/openid-connect/token`;
}

function jwtPayload(token) {
  return JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8'));
}

function parseProxy() {
  const configured = process.env.HTTPS_PROXY || process.env.https_proxy || process.env.HTTP_PROXY || process.env.http_proxy;
  if (configured) return configured;
  const host = process.env.JAVA_TOOL_OPTIONS?.match(/-Dhttps\.proxyHost=([^\s]+)/)?.[1];
  const port = process.env.JAVA_TOOL_OPTIONS?.match(/-Dhttps\.proxyPort=(\d+)/)?.[1];
  return host && port ? `http://${host}:${port}` : undefined;
}

async function resolveChromiumExecutable() {
  if (process.env.E2E_CHROMIUM_EXECUTABLE) return process.env.E2E_CHROMIUM_EXECUTABLE;
  if (existsSync(chromium.executablePath())) return undefined;
  const browserRoot = process.env.PLAYWRIGHT_BROWSERS_PATH;
  if (!browserRoot) throw new Error('Playwright Chromium binary is missing and PLAYWRIGHT_BROWSERS_PATH is unset.');
  const installations = (await readdir(browserRoot))
    .filter((name) => /^chromium(?:_headless_shell)?-\d+$/.test(name))
    .sort((left, right) => Number(right.match(/\d+$/)[0]) - Number(left.match(/\d+$/)[0])
      || Number(right.startsWith('chromium_headless_shell-')) - Number(left.startsWith('chromium_headless_shell-')));
  for (const installation of installations) {
    const headless = installation.startsWith('chromium_headless_shell-');
    const directory = path.join(browserRoot, installation, headless ? 'chrome-headless-shell-linux64' : 'chrome-linux64');
    const candidates = headless
      ? ['chrome-headless-shell.real', 'chrome-headless-shell']
      : ['chrome'];
    for (const candidate of candidates) {
      const executable = path.join(directory, candidate);
      if (existsSync(executable)) return executable;
    }
  }
  throw new Error('Playwright Chromium binary is missing from PLAYWRIGHT_BROWSERS_PATH.');
}

function javaOptions() {
  const existing = (process.env.JAVA_TOOL_OPTIONS || '').split(/\s+/).filter((option) =>
    option && !/^-D(?:https|http)\.proxy(?:Host|Port)=/.test(option) && !/^-Djavax\.net\.ssl\.trustStore(?:Type|Password)?=/.test(option),
  );
  const proxy = parseProxy();
  if (proxy) {
    const url = new URL(proxy);
    const port = url.port || (url.protocol === 'https:' ? '443' : '80');
    existing.push(`-Dhttps.proxyHost=${url.hostname}`, `-Dhttps.proxyPort=${port}`, `-Dhttp.proxyHost=${url.hostname}`, `-Dhttp.proxyPort=${port}`);
  }
  if (javaTrustDir) {
    existing.push(`-Djavax.net.ssl.trustStore=${path.join(javaTrustDir, 'truststore.p12')}`, '-Djavax.net.ssl.trustStoreType=PKCS12', '-Djavax.net.ssl.trustStorePassword=changeit');
  }
  return existing.join(' ');
}

function safeChildEnvironment(overrides = {}) {
  const environment = { ...process.env };
  for (const name of Object.keys(environment)) {
    if (/^(WEB_|KC_|KEYCLOAK_|E2E_)/i.test(name) || /(?:PASSWORD|SECRET|ACCESS_TOKEN|REFRESH_TOKEN)$/i.test(name)) delete environment[name];
  }
  if (parseProxy()) environment.HTTPS_PROXY = parseProxy();
  environment.JAVA_TOOL_OPTIONS = javaOptions();
  delete environment.MONGODB_URI;
  delete environment.MONGODB_DB;
  delete environment.MONGO_URL;
  delete environment.OPENAI_API_KEY;
  delete environment.CODEX_API_KEY;
  environment.NO_PROXY = 'localhost,127.0.0.1,::1';
  environment.no_proxy = environment.NO_PROXY;
  environment.NODE_USE_ENV_PROXY = '1';
  return { ...environment, ...overrides };
}

async function assertPortsFree(ports) {
  for (const port of ports) {
    const available = await new Promise((resolve) => {
      const server = createServer();
      server.once('error', () => resolve(false));
      server.listen(port, '127.0.0.1', () => server.close(() => resolve(true)));
    });
    assert.ok(available, `Port ${port} is already in use; refusing to attach to an unowned service.`);
  }
}

async function loginToWeb() {
  assert.ok(process.env.WEB_USERNAME && process.env.WEB_PASSWORD, 'WEB_USERNAME and WEB_PASSWORD are required.');
  const executablePath = await resolveChromiumExecutable();
  browser = await chromium.launch({
    ...(executablePath ? { executablePath } : {}),
    env: safeChildEnvironment({ HOME: chromiumHome }),
    ...(parseProxy() ? { proxy: { server: parseProxy(), bypass: 'localhost,127.0.0.1' } } : {}),
  });
  browserContext = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  page = await browserContext.newPage();
  page.on('console', (message) => void logLine(path.join(logDir, 'browser.log'), `console ${message.type()}: ${cleanError(message.text())}`));
  page.on('pageerror', (error) => void logLine(path.join(logDir, 'browser.log'), `pageerror: ${cleanError(error)}`));
  page.on('requestfailed', (request) => {
    const url = new URL(request.url());
    void logLine(path.join(logDir, 'browser.log'), `requestfailed ${request.method()} ${url.origin}${url.pathname}: ${cleanError(request.failure()?.errorText || 'unknown')}`);
  });
  await page.route('**/*', routeWebRequest);
  await page.routeWebSocket('**/*', (socket) => socket.close());
  await page.goto('http://localhost:4200/ai-agent/token-usage', { waitUntil: 'domcontentloaded', timeout: 60000 });
  if (new URL(page.url()).hostname === 'keycloak.169.58.153.62.nip.io') {
    await page.locator('#username').fill(process.env.WEB_USERNAME);
    await page.locator('#password').fill(process.env.WEB_PASSWORD);
    await page.locator('#kc-login').click();
    await page.waitForURL((url) => url.hostname === 'localhost' && url.port === '4200', { timeout: 60000 });
  }
  await page.waitForLoadState('domcontentloaded');
  await page.locator('main.page-shell').waitFor({ state: 'visible', timeout: 30000 });
  for (let attempt = 0; attempt < 30 && !userToken; attempt += 1) await page.waitForTimeout(250);
  assert.ok(userToken, 'No authenticated local API request exposed a user token.');
  const roles = jwtPayload(userToken).realm_access?.roles ?? [];
  assert.ok(roles.includes('AI_SDK_ADMIN'), 'WEB_USERNAME does not have AI_SDK_ADMIN.');
  assert.ok(roles.includes('AI_AGENT_ADMIN'), 'WEB_USERNAME does not have AI_AGENT_ADMIN.');
}

async function routeWebRequest(route) {
  const request = route.request();
  const url = new URL(request.url());
  const authorization = request.headers().authorization;
  if (url.hostname === new URL(apiOrigin).hostname) {
    if (authorization?.startsWith('Bearer ')) userToken = authorization.slice(7);
    let target;
    if (url.pathname.startsWith('/ai-agent-sdk-service/')) {
      target = new URL(url.pathname.replace(/^\/ai-agent-sdk-service/, '') + url.search, sdkBase);
    } else if (url.pathname.startsWith('/ai-agent-mcrs/')) {
      target = new URL(url.pathname + url.search, 'http://127.0.0.1:31001');
    } else {
      await logLine(requestLog, `BLOCKED deployed API request ${request.method()} ${url.pathname}`);
      await route.abort();
      return;
    }
    let response;
    try {
      const headers = request.headers();
      delete headers.host;
      delete headers['content-length'];
      response = await route.fetch({ url: target.toString(), headers, timeout: 7000 });
    } catch {
      await recordHttp(request.method(), `${target.origin}${target.pathname}${target.search}`, 503, { error: 'local upstream unavailable' });
      await route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ errorCode: 'LOCAL_UPSTREAM_UNAVAILABLE', errorMessage: 'Local test service unavailable.' }) });
      return;
    }
    if (delayedReportOnce && target.pathname.endsWith('/token-usage')) {
      delayedReportOnce = false;
      await new Promise((resolve) => setTimeout(resolve, 600));
    }
    const responseBody = await response.body();
    const responseHeaders = response.headers();
    delete responseHeaders['content-encoding'];
    delete responseHeaders['content-length'];
    await recordHttp(request.method(), `${target.origin}${target.pathname}${target.search}`, response.status(), {
      mappedFrom: url.origin,
      authorizationPresent: Boolean(authorization),
    });
    await route.fulfill({ status: response.status(), headers: responseHeaders, body: responseBody });
    return;
  }
  if (url.hostname === new URL(keycloakOrigin).hostname && keycloakRequest) {
    const headers = await request.allHeaders();
    delete headers.host;
    delete headers['content-length'];
    delete headers['accept-encoding'];
    delete headers.connection;
    const response = await keycloakRequest.fetch(request.url(), {
      method: request.method(),
      headers,
      data: request.postDataBuffer() ?? undefined,
      maxRedirects: 0,
      timeout: 30000,
    });
    await recordHttp(request.method(), `${url.origin}${url.pathname}`, response.status(), {
      request: '[REDACTED: browser authentication payload not retained]',
      response: '[REDACTED: authentication response body and cookies not retained]',
    });
    await route.fulfill({ response });
    return;
  }
  if (url.hostname !== 'localhost' && url.hostname !== '127.0.0.1' && url.hostname !== 'keycloak.169.58.153.62.nip.io') {
    await logLine(requestLog, `BLOCKED non-local request ${request.method()} ${url.origin}`);
    await route.abort();
    return;
  }
  await route.continue();
}

async function selectAppFilter(index, value) {
  const filterLabels = [/provider|nhà cung cấp/i, /model|mô hình/i];
  await page.getByRole('button', { name: filterLabels[index] }).click();
  await page.getByRole('button', { name: value, exact: true }).last().click();
}

function waitForUsageResponse(predicate = () => true) {
  return page.waitForResponse((response) => {
    if (!response.url().includes('/token-usage')) return false;
    return predicate(new URL(response.url()));
  }, { timeout: 20000 });
}

async function bodyContrastRatio() {
  return page.evaluate(() => {
    const bodyStyle = getComputedStyle(document.body);
    const parseColor = (value) => value.match(/\d+(?:\.\d+)?/g).slice(0, 3).map(Number);
    const luminance = (color) => {
      const channels = color.map((channel) => {
        const normalized = channel / 255;
        return normalized <= 0.04045 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
    };
    const foreground = luminance(parseColor(bodyStyle.color));
    const background = luminance(parseColor(bodyStyle.backgroundColor));
    return (Math.max(foreground, background) + 0.05) / (Math.min(foreground, background) + 0.05);
  });
}

async function createPublishedFlow(scope, key, name, xml, version = 4) {
  scope.addFlow(key);
  const created = await apiRequest(mcrsAdmin, 'POST', '/workflows', userToken, {
    key, name, service: 'novel-translate-service',
  });
  assert.equal(created.status, 200, `Creating local fixture flow returned ${created.status}.`);
  await db.collection('workflow_definitions').updateOne({ _id: key }, { $set: { publishedVersion: version } });
  await db.collection('workflow_versions').insertOne({
    key,
    version,
    definitionId: fixtureId('deployment'),
    xml,
    blocksByKey: {},
    publishedAt: new Date('2027-01-01T00:00:00.000Z'),
    seeded: false,
  });
}

const flowXml = (key, stepNames = ['QA', 'Write', 'Empty']) => {
  const tasks = stepNames.map((name, index) => `<bpmn:serviceTask id="${name.toLowerCase()}" name="${name}" />`).join('');
  return `<?xml version="1.0" encoding="UTF-8"?><bpmn:definitions xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL" id="Definitions_${key}" targetNamespace="urn:e2e"><bpmn:process id="Process_${key}" isExecutable="false"><bpmn:startEvent id="start"/>${tasks}<bpmn:endEvent id="end"/></bpmn:process></bpmn:definitions>`;
};

async function runBackfill(args) {
  const child = spawn('npm', ['run', 'migrate:usage-context', ...(args.length ? ['--', ...args] : [])], {
    cwd: sdkRepo,
    env: safeChildEnvironment({ MONGODB_URI: 'mongodb://127.0.0.1:27017', MONGODB_DATABASE: databaseName, MONGODB_DB: databaseName }),
    detached: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  children.add(child);
  let output = '';
  child.stdout.on('data', (chunk) => { output += scrubText(chunk); });
  child.stderr.on('data', (chunk) => { output += scrubText(chunk); });
  const code = await new Promise((resolve) => child.on('close', resolve));
  children.delete(child);
  assert.equal(code, 0, `Backfill command failed: ${output.trim().slice(-800)}`);
  const match = output.match(/(?:Dry run|Applied): matched=(\d+) updated=(\d+) skipped=(\d+)/);
  assert.ok(match, `Backfill result was not reported: ${output.trim().slice(-500)}`);
  return { matched: Number(match[1]), updated: Number(match[2]), skipped: Number(match[3]) };
}

async function startPostgres() {
  const name = `e2e-token-usage-pg-${randomBytes(5).toString('hex')}`;
  const dbName = `e2e_${randomBytes(5).toString('hex')}`;
  assert.equal(await capture('docker', ['inspect', '--format', '{{.Name}}', name]), 'unavailable', 'Generated PostgreSQL container name already exists.');
  const created = await capture('docker', ['run', '--detach', '--rm', '--name', name, '-e', `POSTGRES_DB=${dbName}`, '-e', 'POSTGRES_USER=e2e', '-e', 'POSTGRES_HOST_AUTH_METHOD=trust', '-p', '127.0.0.1::5432', 'postgres:16']);
  assert.notEqual(created, 'unavailable', 'Could not start the isolated postgres:16 container.');
  postgresName = name;
  const mapping = await capture('docker', ['port', name, '5432/tcp']);
  const port = Number(mapping.split(':').at(-1));
  assert.ok(Number.isInteger(port) && port > 0, 'Could not resolve the isolated PostgreSQL port.');
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const ready = await capture('docker', ['exec', name, 'pg_isready', '-U', 'e2e', '-d', dbName]);
    if (ready !== 'unavailable') return { host: '127.0.0.1', port, dbName, username: 'e2e', password: '' };
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error('Isolated PostgreSQL did not become ready.');
}

function attachLog(child, filename) {
  children.add(child);
  const outputPath = path.join(logDir, filename);
  let pending = '';
  const writeChunks = (chunk) => {
    pending += String(chunk);
    const lines = pending.split(/\r?\n/);
    pending = lines.pop() || '';
    for (const line of lines) {
      if (line.startsWith('Picked up JAVA_TOOL_OPTIONS:')) continue;
      void logLine(outputPath, line);
    }
  };
  child.stdout?.on('data', writeChunks);
  child.stderr?.on('data', writeChunks);
  child.on('close', () => {
    if (pending && !pending.startsWith('Picked up JAVA_TOOL_OPTIONS:')) void logLine(outputPath, pending);
    children.delete(child);
  });
}

function spawnServer(name, command, args, cwd, env) {
  const count = (serverProcesses.get(name)?.count || 0) + 1;
  const child = spawn(command, args, { cwd, env, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
  attachLog(child, `${name}${count > 1 ? `-${count}` : ''}.log`);
  serverProcesses.set(name, { child, count });
  return child;
}

function sdkEnvironment() {
  return {
    ...safeChildEnvironment(),
    SERVER_PORT: '8080',
    MANAGEMENT_PORT: '8081',
    CONTEXT_PATH: '/',
    OAUTH2_ISSUER_URI: `${keycloakOrigin}/realms/develop_tool_realm`,
    OAUTH2_AUDIENCE: 'ai-agent-sdk-service',
    MONGODB_URI: 'mongodb://127.0.0.1:27017',
    MONGODB_DATABASE: databaseName,
    MONGODB_DB: databaseName,
    AI_AGENT_HOME_ROOT: sdkRuntimeDir,
    AI_TASK_RUN_COLLECTION: 'ai_task_runs',
    CODEX_RUNTIME_BOOTSTRAP_ENABLED: 'false',
    CODEX_MCP_ENABLED: 'false',
    CODEX_REQUEST_LOG_ENABLED: 'false',
    CORS_ALLOWED_ORIGINS: 'http://localhost:4200',
    LOG_HTTP_BODY: 'false',
  };
}

function mcrsEnvironment(postgres) {
  return {
    ...safeChildEnvironment(),
    SERVER_PORT: '31001',
    MANAGEMENT_PORT: '31003',
    CONTEXT_PATH: '/ai-agent-mcrs',
    OAUTH2_ISSUER_URI: `${keycloakOrigin}/realms/develop_tool_realm`,
    OAUTH2_AUDIENCE: 'ai-agent-mcrs',
    MONGODB_URI: 'mongodb://127.0.0.1:27017',
    MONGODB_DATABASE: databaseName,
    WORKFLOW_FLOWABLE_ENABLED: 'true',
    FLOWABLE_DB_HOST: postgres.host,
    FLOWABLE_DB_PORT: String(postgres.port),
    FLOWABLE_DB_NAME: postgres.dbName,
    FLOWABLE_DB_USERNAME: postgres.username,
    FLOWABLE_DB_PASSWORD: postgres.password,
    FLOWABLE_DATABASE_SCHEMA_UPDATE: 'true',
    AGENT_SDK_BASE_URL: 'http://127.0.0.1:8080',
    CORS_ALLOWED_ORIGINS: 'http://localhost:4200',
    LOG_HTTP_BODY: 'false',
  };
}

function webEnvironment() {
  return safeChildEnvironment({ NG_CLI_ANALYTICS: 'false' });
}

async function waitForHttp(label, url, expectedStatus, child, timeoutMs = 120000) {
  const until = Date.now() + timeoutMs;
  let lastError = 'no response';
  while (Date.now() < until) {
    if (child.exitCode !== null) throw new Error(`${label} exited with code ${child.exitCode}.`);
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(2500) });
      if (response.status === expectedStatus) return;
      lastError = `HTTP ${response.status}`;
    } catch (error) {
      lastError = cleanError(error);
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`${label} did not become ready (${lastError}).`);
}

async function stopChild(child) {
  if (!child?.pid || child.exitCode !== null || child.signalCode !== null) return;
  const waitForExit = (timeoutMs) => new Promise((resolve) => {
    if (child.exitCode !== null || child.signalCode !== null) return resolve(true);
    const timer = setTimeout(() => resolve(false), timeoutMs);
    child.once('close', () => {
      clearTimeout(timer);
      resolve(true);
    });
  });
  try { process.kill(-child.pid, 'SIGTERM'); } catch { return; }
  if (await waitForExit(5000)) return;
  try { process.kill(-child.pid, 'SIGKILL'); } catch { return; }
  await waitForExit(2000);
}

async function startSdk() {
  const child = spawnServer('sdk', 'node', ['--env-file-if-exists=.env', '--import', 'tsx', 'src/main.ts'], sdkRepo, sdkEnvironment());
  serverProcesses.set('sdk', { ...serverProcesses.get('sdk'), child });
  await waitForHttp('SDK', `${sdkBase}/v1/admin/token-usage?from=2026-12-26&to=2027-01-01`, 401, child);
  return child;
}

async function startMcrs(postgres) {
  const child = spawnServer('mcrs', 'bash', ['./mvnw', '-o', '-DskipTests', 'spring-boot:run'], mcrsWorkspaceDir, mcrsEnvironment(postgres));
  await waitForHttp('MCRS', `${mcrsBase}/v1/admin/workflows`, 401, child);
  return child;
}

async function runCases() {
  await runCase('E2E-01', async () => {
    const noToken = await apiRequest(sdkBase, 'POST', '/v1/internal/ai/tasks/runs', undefined, {});
    const user = await apiRequest(sdkBase, 'POST', '/v1/internal/ai/tasks/runs', userToken, {});
    assert.equal(noToken.status, 401);
    assert.equal(user.status, 403);
    return {
      status: 'NOT-RUN',
      details: 'PASS: internal route trả 401 khi thiếu token và 403 với user token. NOT-RUN: không có flow publish, agent/provider fixture cục bộ và service credential MCRS để trigger AI thật an toàn; không tạo task tính phí hay ghi dữ liệu.',
    };
  });

  await runCase('E2E-02', () => withScope(async (scope) => {
    const fixtures = [
      { label: 'day-codex', date: '2026-12-31T16:30:00Z', provider: 'codex', model: 'codex-e2e', input: 100, cache: 30, output: 20 },
      { label: 'day-agy', date: '2026-12-31T17:30:00Z', provider: 'agy', model: 'agy-e2e', input: 50, cache: 10, output: 5 },
      { label: 'day-claude', date: '2026-12-31T17:45:00Z', provider: 'claude', model: 'claude-e2e', input: 20, cache: 5, output: 2, status: 'FAILED' },
      { label: 'without-usage', date: '2026-12-31T17:50:00Z', provider: 'codex', model: 'unused-e2e', input: undefined },
    ];
    const runs = [];
    for (const fixture of fixtures) {
      if (fixture.input === undefined) {
        const run = { taskId: fixtureId(fixture.label), provider: fixture.provider, model: fixture.model, status: 'COMPLETED', created_at: utc(fixture.date) };
        scope.addRun(run);
        runs.push(run);
      } else {
        runs.push(runFixture(scope, fixture));
      }
    }
    await db.collection('ai_task_runs').insertMany(runs);
    const actual = await report({ from: '2026-12-26', to: '2027-01-01' });
    const expected = [
      { date: '2026-12-26', tasks: 0, newInput: 0, cachedInput: 0, output: 0 },
      { date: '2026-12-27', tasks: 0, newInput: 0, cachedInput: 0, output: 0 },
      { date: '2026-12-28', tasks: 0, newInput: 0, cachedInput: 0, output: 0 },
      { date: '2026-12-29', tasks: 0, newInput: 0, cachedInput: 0, output: 0 },
      { date: '2026-12-30', tasks: 0, newInput: 0, cachedInput: 0, output: 0 },
      { date: '2026-12-31', tasks: 1, newInput: 70, cachedInput: 30, output: 20 },
      { date: '2027-01-01', tasks: 2, newInput: 60, cachedInput: 15, output: 7 },
    ];
    assert.deepEqual(actual.days, expected);
    assert.deepEqual(actual.days, await independentDays(runs.map(({ taskId }) => taskId), '2026-12-26', '2027-01-01'));
    assert.equal(total(actual.days[5]), 120);
    assert.equal(total(actual.days[6]), 82);
    return { details: '7 ngày khớp API và phép tính Mongo độc lập; FAILED được tính, run không usage bị loại, múi giờ VN đúng.' };
  }));
  await runCase('E2E-03', () => withScope(async (scope) => {
    await seedRuns(scope, [
      { label: 'translate', date: '2027-01-01T03:00:00Z', provider: 'codex', model: 'translate-model', input: 100, cache: 30, output: 20 },
      { label: 'codex-review', date: '2027-01-01T04:00:00Z', provider: 'codex', model: 'review-model', input: 40, cache: 10, output: 5 },
      { label: 'other', date: '2027-01-01T05:00:00Z', provider: 'codex', model: 'other-model', input: 20, cache: 0, output: 5 },
      { label: 'claude-review', date: '2027-01-01T06:00:00Z', provider: 'claude', model: 'review-model', input: 100, cache: 30, output: 20 },
    ]);
    const all = await report({ from: '2026-12-26', to: '2027-01-01' });
    assert.deepEqual(all.models.map(({ model, provider, tasks }) => ({ model, provider, tasks, total: total(all.models.find((item) => item.model === model && item.provider === provider)) })).sort((a, b) => `${a.provider}:${a.model}`.localeCompare(`${b.provider}:${b.model}`)), [
      { model: 'review-model', provider: 'claude', tasks: 1, total: 150 },
      { model: 'other-model', provider: 'codex', tasks: 1, total: 25 },
      { model: 'review-model', provider: 'codex', tasks: 1, total: 45 },
      { model: 'translate-model', provider: 'codex', tasks: 1, total: 120 },
    ]);
    assert.deepEqual(all.providers, ['claude', 'codex']);
    assert.deepEqual(all.modelOptions, ['other-model', 'review-model', 'translate-model']);
    const filtered = await report({ from: '2026-12-26', to: '2027-01-01', provider: 'codex', model: 'review-model' });
    assert.equal(all.models.reduce((sum, item) => sum + total(item), 0), 340);
    assert.equal(filtered.models.length, 1);
    assert.equal(total(filtered.models[0]), 45);
    assert.deepEqual(filtered.providers, all.providers);
    assert.deepEqual(filtered.modelOptions, all.modelOptions);

    delayedReportOnce = true;
    const reload = page.reload({ waitUntil: 'domcontentloaded' });
    await page.getByRole('status').first().waitFor({ state: 'visible', timeout: 10000 });
    await reload;
    await page.getByText('translate-model', { exact: true }).waitFor({ state: 'visible' });
    const body = await page.locator('main.page-shell').innerText();
    for (const model of ['translate-model', 'review-model', 'other-model', 'claude', 'codex']) assert.ok(body.includes(model));
    assert.equal(await page.getByRole('button', { name: /provider|nhà cung cấp/i }).count(), 1);
    assert.equal(await page.getByRole('button', { name: /model|mô hình/i }).count(), 1);
    await page.getByRole('button', { name: /model|mô hình/i }).click();
    for (const model of all.modelOptions) await page.getByRole('button', { name: model, exact: true }).waitFor({ state: 'visible' });
    await page.keyboard.press('Escape');
    const codexOnlyResponse = waitForUsageResponse((url) => url.searchParams.get('provider') === 'codex' && !url.searchParams.has('model'));
    await selectAppFilter(0, 'codex');
    assert.equal((await codexOnlyResponse).status(), 200);
    const codexReviewResponse = waitForUsageResponse((url) => url.searchParams.get('provider') === 'codex' && url.searchParams.get('model') === 'review-model');
    await selectAppFilter(1, 'review-model');
    assert.equal((await codexReviewResponse).status(), 200);
    const filteredBody = await page.locator('main.page-shell').innerText();
    assert.ok(filteredBody.includes('review-model'));
    assert.ok(filteredBody.includes('45'));
    const restoredResponsePromise = waitForUsageResponse();
    await page.reload({ waitUntil: 'domcontentloaded' });
    const restoredResponse = await restoredResponsePromise;
    assert.equal(restoredResponse.status(), 200);
    const restoredReport = await report({ from: '2026-12-26', to: '2027-01-01' });
    assert.equal(restoredReport.models.reduce((sum, item) => sum + total(item), 0), 340);
    assert.deepEqual(restoredReport.providers, all.providers);
    assert.deepEqual(restoredReport.modelOptions, all.modelOptions);
    await page.getByText('translate-model', { exact: true }).waitFor({ state: 'visible' });
    const restored = await page.locator('main.page-shell').innerText();
    assert.ok(restored.includes('translate-model') && restored.includes('other-model') && restored.includes('340'));
    return { details: 'Filter provider/model, filter options không bị thu hẹp, tổng model và trạng thái loading khớp report thật.' };
  }));
  await runCase('E2E-04', () => withScope(async (scope) => {
    const flowKey = scope.addFlow(fixtureId('flow-steps'));
    await createPublishedFlow(scope, flowKey, 'E2E token usage flow', flowXml(flowKey));
    const runId = fixtureId('workflow-run');
    const fixtures = [
      ...[1, 2, 2].map((round, index) => ({
        label: `qa-${index + 1}`, date: '2026-12-31T16:30:00Z', input: 21_200_000, cache: 0, output: 0,
        usageContext: { flowKey, runId, stepKey: 'qa', stepName: 'QA', round },
      })),
      { label: 'write', date: '2026-12-31T16:30:00Z', input: 54_200_000, cache: 0, output: 0, usageContext: { flowKey, runId, stepKey: 'write', stepName: 'Write', round: 1 } },
      { label: 'legacy', date: '2026-12-31T16:30:00Z', input: 7_000_000, cache: 0, output: 0, usageContext: { flowKey, runId, stepKey: 'legacy', stepName: 'Legacy', round: 1 } },
    ];
    await seedRuns(scope, fixtures);
    const actual = await report({ from: '2026-12-26', to: '2027-01-01' });
    const qa = actual.steps.find((step) => step.flowKey === flowKey && step.stepKey === 'qa');
    const write = actual.steps.find((step) => step.flowKey === flowKey && step.stepKey === 'write');
    const legacy = actual.steps.find((step) => step.flowKey === flowKey && step.stepKey === 'legacy');
    assert.deepEqual({ calls: qa?.calls, reruns: qa?.reruns, total: qa && total(qa) }, { calls: 3, reruns: 2, total: 63_600_000 });
    assert.deepEqual({ calls: write?.calls, total: write && total(write) }, { calls: 1, total: 54_200_000 });
    assert.equal(total(legacy), 7_000_000);
    const diagram = await apiRequest(mcrsAdmin, 'GET', `/workflows/${encodeURIComponent(flowKey)}/published-diagram`, userToken);
    assert.equal(diagram.status, 200);
    assert.equal(responseData(diagram).version, 4);
    assert.ok(!responseData(diagram).xml.includes('id="legacy"'));
    return {
      status: 'NOT-RUN',
      details: 'PASS: aggregation calls=3/reruns=2, step riêng, diagram version 4 và legacy ngoài sơ đồ. NOT-RUN: không gửi retry MCRS vì thiếu agent/provider test an toàn để chứng minh idempotency mà không tạo AI task thật.',
    };
  }));

  await runCase('E2E-05', () => withScope(async (scope) => {
    const fixture = runFixture(scope, { label: 'auth', date: '2027-01-01T03:00:00Z', input: 10, cache: 2, output: 3 });
    await db.collection('ai_task_runs').insertOne(fixture);
    const before = JSON.stringify(await db.collection('ai_task_runs').findOne({ taskId: fixture.taskId }));
    const noToken = await apiRequest(sdkBase, 'GET', '/v1/admin/token-usage?from=2026-12-26&to=2027-01-01', undefined);
    const insufficient = await apiRequest(sdkBase, 'GET', '/v1/admin/token-usage?from=2026-12-26&to=2027-01-01', serviceToken);
    const admin = await report({ from: '2026-12-26', to: '2027-01-01' });
    const tooWide = await apiRequest(sdkBase, 'GET', '/v1/admin/token-usage?from=2026-10-03&to=2027-01-01', userToken);
    const invalid = await apiRequest(sdkBase, 'GET', '/v1/admin/token-usage?from=2027-02-30&to=2027-03-01', userToken);
    const reversed = await apiRequest(sdkBase, 'GET', '/v1/admin/token-usage?from=2027-01-02&to=2027-01-01', userToken);
    assert.ok(['days', 'models', 'steps', 'providers', 'modelOptions'].every((key) => Array.isArray(admin[key])), 'Authorized report is missing a required array.');
    const adminDay = admin.days.find((day) => day.date === '2027-01-01');
    assert.deepEqual(adminDay, { date: '2027-01-01', tasks: 1, newInput: 8, cachedInput: 2, output: 3 });
    assert.equal(total(adminDay), 13);
    assert.deepEqual([noToken.status, insufficient.status, tooWide.status, invalid.status, reversed.status], [401, 403, 400, 400, 400]);
    const actual = await db.collection('ai_task_runs').findOne({ taskId: fixture.taskId });
    assert.equal(JSON.stringify(actual), before, 'GET auth/validation requests mutated the Mongo fixture.');
    return { details: '401/403/200 and 400 for 91-day, invalid, reversed ranges; fixture unchanged and token totals 8/2/3/13.' };
  }));

  await runCase('E2E-06', () => withScope(async (scope) => {
    const flowKey = fixtureId('backfill-flow');
    scope.addFlow(flowKey);
    const runId = fixtureId('backfill-run');
    const sdkTaskId = scope.addRun({ taskId: fixtureId('backfill-sdk') }).taskId;
    const existingId = scope.addRun({ taskId: fixtureId('backfill-existing') }).taskId;
    const malformedId = scope.addRun({ taskId: fixtureId('backfill-malformed') }).taskId;
    const missingFlowId = scope.addRun({ taskId: fixtureId('backfill-missing-flow') }).taskId;
    const eligible = scope.addAgentTask(fixtureId('agent-eligible'));
    const malformed = scope.addAgentTask(fixtureId('agent-malformed'));
    const existing = scope.addAgentTask(fixtureId('agent-existing'));
    const missingFlow = scope.addAgentTask(fixtureId('agent-missing-flow'));
    const auditAt = new Date();
    const auditFields = { created_at: auditAt, updated_at: auditAt };
    await db.collection('ai_task_runs').insertMany([
      { taskId: sdkTaskId, ...auditFields, result: { execution: { usage: { inputTokens: 10, cachedInputTokens: 2, outputTokens: 3 } } } },
      { taskId: existingId, ...auditFields, usageContext: { flowKey: 'preserve-me', runId, stepKey: 'old', stepName: 'Keep', round: 9 } },
      { taskId: malformedId, ...auditFields },
      { taskId: missingFlowId, ...auditFields },
    ]);
    scope.addWorkflowRun(runId);
    await db.collection('workflow_runs').insertOne({ _id: runId, flowKey });
    await db.collection('workflow_versions').insertOne({ key: flowKey, version: 4, xml: '<definitions><serviceTask id="qa" name="Kiểm tra" /></definitions>' });
    await db.collection('agent_tasks').insertMany([
      { _id: eligible, idempotencyKey: `wf:${runId}:qa:2:1`, sdkTaskId, correlationId: runId },
      { _id: malformed, idempotencyKey: 'malformed-key', sdkTaskId: malformedId, correlationId: runId },
      { _id: existing, idempotencyKey: `wf:${runId}:qa:1:1`, sdkTaskId: existingId, correlationId: runId },
      { _id: missingFlow, idempotencyKey: `wf:${fixtureId('unknown-run')}:qa:1:1`, sdkTaskId: missingFlowId, correlationId: fixtureId('missing-flow') },
    ]);
    const dryRun = await runBackfill([]);
    assert.deepEqual(dryRun, { matched: 3, updated: 0, skipped: 2 });
    assert.equal((await db.collection('ai_task_runs').findOne({ taskId: sdkTaskId }))?.usageContext, undefined);
    const applied = await runBackfill(['--apply']);
    assert.deepEqual(applied, { matched: 3, updated: 1, skipped: 2 });
    assert.deepEqual((await db.collection('ai_task_runs').findOne({ taskId: sdkTaskId }))?.usageContext, {
      flowKey, runId, stepKey: 'qa', stepName: 'Kiểm tra', round: 2,
    });
    const second = await runBackfill(['--apply']);
    assert.deepEqual(second, { matched: 3, updated: 0, skipped: 2 });
    assert.equal((await db.collection('ai_task_runs').findOne({ taskId: existingId }))?.usageContext.flowKey, 'preserve-me');

    const concurrentRunId = fixtureId('concurrent-run');
    scope.addWorkflowRun(concurrentRunId);
    const concurrentTaskId = scope.addRun({ taskId: fixtureId('concurrent-sdk') }).taskId;
    const concurrentAgentId = scope.addAgentTask(fixtureId('concurrent-agent'));
    await db.collection('workflow_runs').insertOne({ _id: concurrentRunId, flowKey });
    await db.collection('ai_task_runs').insertOne({ taskId: concurrentTaskId, ...auditFields });
    await db.collection('agent_tasks').insertOne({ _id: concurrentAgentId, idempotencyKey: `wf:${concurrentRunId}:qa:2:1`, sdkTaskId: concurrentTaskId, correlationId: concurrentRunId });
    const raced = await Promise.all([runBackfill(['--apply']), runBackfill(['--apply'])]);
    assert.equal(raced.reduce((sum, result) => sum + result.updated, 0), 1);
    assert.equal(raced.reduce((sum, result) => sum + result.skipped, 0), 4);
    return { details: 'Dry-run không ghi; apply ghi context chính xác; apply lại updated=0; malformed bị skip; context cũ giữ nguyên; concurrent apply chỉ update một lần.' };
  }));

  await runCase('E2E-07', () => withScope(async (scope) => {
    const key = scope.addFlow(fixtureId('published-flow'));
    const pendingKey = scope.addFlow(fixtureId('unpublished-flow'));
    const publishedXml = flowXml(key, ['Published']);
    const draftXml = flowXml(key, ['DraftOnly']);
    await createPublishedFlow(scope, key, 'E2E published version four', publishedXml, 4);
    const created = await apiRequest(mcrsAdmin, 'POST', '/workflows', userToken, { key: pendingKey, name: 'E2E unpublished', service: 'novel-translate-service' });
    assert.equal(created.status, 200);
    const noToken = await apiRequest(mcrsAdmin, 'GET', `/workflows/${encodeURIComponent(key)}/published-diagram`, undefined);
    const insufficient = await apiRequest(mcrsAdmin, 'GET', `/workflows/${encodeURIComponent(key)}/published-diagram`, serviceToken);
    const read = await apiRequest(mcrsAdmin, 'GET', `/workflows/${encodeURIComponent(key)}/published-diagram`, userToken);
    assert.deepEqual([noToken.status, insufficient.status, read.status], [401, 403, 200]);
    assert.equal(responseData(read).version, 4);
    assert.equal(responseData(read).xml, publishedXml);
    const draft = await apiRequest(mcrsAdmin, 'PUT', `/workflows/${encodeURIComponent(key)}/draft`, userToken, { xml: draftXml, revision: 0 });
    assert.equal(draft.status, 200);
    const stillPublished = await apiRequest(mcrsAdmin, 'GET', `/workflows/${encodeURIComponent(key)}/published-diagram`, userToken);
    assert.equal(responseData(stillPublished).version, 4);
    assert.equal(responseData(stillPublished).xml, publishedXml);
    assert.ok(!responseData(stillPublished).xml.includes('DraftOnly'));
    const unpublished = await apiRequest(mcrsAdmin, 'GET', `/workflows/${encodeURIComponent(pendingKey)}/published-diagram`, userToken);
    const missing = await apiRequest(mcrsAdmin, 'GET', `/workflows/${encodeURIComponent(fixtureId('missing-flow'))}/published-diagram`, userToken);
    assert.deepEqual([unpublished.status, missing.status], [409, 404]);
    return { details: 'Auth 401/403/200, version 4 giữ published XML sau draft, unpublish 409 và key lạ 404.' };
  }));

  await runCase('E2E-08', () => withScope(async (scope) => {
    const flowKey = scope.addFlow(fixtureId('ui-flow'));
    await createPublishedFlow(scope, flowKey, 'E2E UI flow', flowXml(flowKey));
    await seedRuns(scope, [
      { label: 'ui-qa-1', date: '2026-12-26T04:00:00Z', input: 21_200_000, output: 0, usageContext: { flowKey, runId: fixtureId('ui-run'), stepKey: 'qa', stepName: 'QA', round: 1 } },
      { label: 'ui-qa-2', date: '2026-12-28T04:00:00Z', input: 21_200_000, output: 0, usageContext: { flowKey, runId: fixtureId('ui-run'), stepKey: 'qa', stepName: 'QA', round: 2 } },
      { label: 'ui-qa-3', date: '2027-01-01T04:00:00Z', input: 21_200_000, output: 0, usageContext: { flowKey, runId: fixtureId('ui-run'), stepKey: 'qa', stepName: 'QA', round: 2 } },
      { label: 'ui-write', date: '2026-12-31T04:00:00Z', input: 54_200_000, output: 0, usageContext: { flowKey, runId: fixtureId('ui-run'), stepKey: 'write', stepName: 'Write', round: 1 } },
      { label: 'ui-legacy', date: '2026-12-31T04:00:00Z', input: 7_000_000, output: 0, usageContext: { flowKey, runId: fixtureId('ui-run'), stepKey: 'legacy', stepName: 'Legacy', round: 1 } },
      { label: 'ui-filter', date: '2026-12-30T04:00:00Z', provider: 'claude', model: 'ui-filter-model', input: 10, cache: 2, output: 3 },
    ]);
    const diagram = await apiRequest(mcrsAdmin, 'GET', `/workflows/${encodeURIComponent(flowKey)}/published-diagram`, userToken);
    assert.equal(diagram.status, 200);
    assert.ok(responseData(diagram).xml.includes('id="qa"') && responseData(diagram).xml.includes('id="write"'));
    const actual = await report({ from: '2026-12-26', to: '2027-01-01' });
    assert.equal(actual.days.length, 7);
    assert.ok(actual.days.some((day) => day.tasks === 0));
    assert.equal(actual.dataFrom, '2026-12-26');
    assert.deepEqual([total(actual.steps.find((step) => step.stepKey === 'qa')), total(actual.steps.find((step) => step.stepKey === 'write'))], [63_600_000, 54_200_000]);
    assert.equal(actual.models.length, 2);
    assert.deepEqual(actual.models.map((model) => ({ model: model.model, provider: model.provider, total: total(model) })), [
      { model: 'e2e-token-usage-model', provider: 'codex', total: 124_800_000 },
      { model: 'ui-filter-model', provider: 'claude', total: 15 },
    ]);
    assert.equal(actual.days.reduce((sum, day) => sum + total(day), 0), 124_800_015);

    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: /tuỳ chọn|custom/i }).click();
    const populatedRange = waitForUsageResponse((url) => url.searchParams.get('from') === '2026-12-26' && url.searchParams.get('to') === '2027-01-01');
    await page.getByLabel(/Đến ngày|To date/i).fill('2027-01-01');
    await page.getByLabel(/Từ ngày|From date/i).fill('2026-12-26');
    assert.equal((await populatedRange).status(), 200);
    await page.getByText('QA', { exact: true }).waitFor({ state: 'visible', timeout: 20000 });
    const populatedBody = await page.locator('main.page-shell').innerText();
    await page.screenshot({ path: path.join(screenshotsDir, 'token-usage-populated.png'), fullPage: true });
    assert.ok(populatedBody.includes('124,8 tr') || populatedBody.includes('124.8M') || populatedBody.includes('124.8 tr'), `Expected compact total for 124,800,000 tokens; page text: ${JSON.stringify(populatedBody)}`);
    assert.ok(populatedBody.includes('e2e-token-usage-model'));
    assert.ok(populatedBody.includes('ui-filter-model'));
    const chart = page.getByRole('group', { name: /token theo ngày|daily usage/i });
    const chartBars = await chart.getByRole('img').all();
    assert.equal(chartBars.length, actual.days.length);
    const chartLabels = await Promise.all(chartBars.map((bar) => bar.getAttribute('aria-label')));
    for (const day of actual.days) {
      const formats = [
        new Intl.NumberFormat('vi-VN'),
        new Intl.NumberFormat('en-US'),
      ];
      assert.ok(chartLabels.some((label) => [day.newInput, day.cachedInput, day.output].every((value) =>
        formats.some((format) => label?.includes(format.format(value))))));
    }
    const legacyDisclosure = page.locator('details.flow-usage__legacy');
    await legacyDisclosure.locator('summary').click();
    assert.equal(await legacyDisclosure.evaluate((element) => element.open), true);
    const legacyRows = await legacyDisclosure.getByRole('row').allInnerTexts();
    assert.ok(legacyRows.some((row) => row.includes('Legacy') && row.includes('7')));
    const dayTable = page.getByRole('table').last();
    const dayRows = await dayTable.getByRole('rowgroup').getByRole('row').allInnerTexts();
    const dates = dayRows.map((row) => row.match(/202\d-\d\d-\d\d/)?.[0]).filter(Boolean);
    assert.equal(dates.length, 7);
    assert.equal(dates[0], '2027-01-01');

    const downloadButton = page.getByRole('button', { name: /CSV/i });
    const downloadPromise = page.waitForEvent('download');
    await downloadButton.click();
    const download = await downloadPromise;
    assert.equal(download.suggestedFilename(), 'token-usage_2026-12-26_2027-01-01.csv');
    const stream = await download.createReadStream();
    let csv = '';
    for await (const chunk of stream) csv += chunk.toString('utf8');
    const expectedCsv = [
      'date,tasks,newInput,cachedInput,output,total',
      ...actual.days.map((day) => `${day.date},${day.tasks},${day.newInput},${day.cachedInput},${day.output},${total(day)}`),
    ].join('\n');
    assert.equal(csv, expectedCsv);

    const emptyResponse = waitForUsageResponse((url) => url.searchParams.get('from') === '2026-12-19' && url.searchParams.get('to') === '2026-12-25');
    await page.getByLabel(/Đến ngày|To date/i).fill('2026-12-25');
    await page.getByLabel(/Từ ngày|From date/i).fill('2026-12-19');
    const emptyHttp = await emptyResponse;
    assert.equal(emptyHttp.status(), 200);
    const emptyBody = await page.locator('main.page-shell').innerText();
    const emptyScreenshot = path.join(screenshotsDir, 'token-usage-empty.png');
    await page.screenshot({ path: emptyScreenshot, fullPage: true });
    assert.ok(
      emptyBody.includes('No token usage yet') || emptyBody.includes('Chưa có số liệu token'),
      `Expected the empty-state title for 2026-12-19..2026-12-25; actual page rendered zero-valued summary/chart/model panels instead. Evidence=${emptyScreenshot}; suspected src/app/features/ai-agent/pages/token-usage/token-usage.page.html:7.`,
    );
    assert.ok(emptyBody.includes('2026-12-26'), 'Empty state does not show the actual dataFrom date.');

    const thirtyResponse = waitForUsageResponse((url) => dateRange(url.searchParams.get('from'), url.searchParams.get('to')).length === 30);
    await page.getByRole('button', { name: /30/ }).first().click();
    const thirtyHttp = await thirtyResponse;
    assert.equal(thirtyHttp.status(), 200);
    assert.equal(dateRange(new URL(thirtyHttp.url()).searchParams.get('from'), new URL(thirtyHttp.url()).searchParams.get('to')).length, 30);
    const sevenResponse = waitForUsageResponse((url) => dateRange(url.searchParams.get('from'), url.searchParams.get('to')).length === 7);
    await page.getByRole('button', { name: /7/ }).first().click();
    const sevenHttp = await sevenResponse;
    assert.equal(sevenHttp.status(), 200);
    assert.equal(dateRange(new URL(sevenHttp.url()).searchParams.get('from'), new URL(sevenHttp.url()).searchParams.get('to')).length, 7);
    await page.getByRole('button', { name: /tuỳ chọn|custom/i }).click();
    const customResponse = waitForUsageResponse((url) => url.searchParams.get('from') === '2026-12-27' && url.searchParams.get('to') === '2026-12-31');
    await page.getByLabel(/Đến ngày|To date/i).fill('2026-12-31');
    await page.getByLabel(/Từ ngày|From date/i).fill('2026-12-27');
    const customHttp = await customResponse;
    assert.equal(customHttp.status(), 200);
    const customReport = await report({ from: '2026-12-27', to: '2026-12-31' });
    assert.equal(customReport.days.length, 5);
    assert.equal(customReport.days.reduce((sum, day) => sum + total(day), 0), 82_400_015);
    const resetSeven = waitForUsageResponse((url) => dateRange(url.searchParams.get('from'), url.searchParams.get('to')).length === 7);
    await page.getByRole('button', { name: /7/ }).first().click();
    const resetSevenResponse = await resetSeven;
    assert.equal(resetSevenResponse.status(), 200);

    const providerFilteredPromise = waitForUsageResponse((url) => url.searchParams.get('provider') === 'claude' && !url.searchParams.has('model'));
    await selectAppFilter(0, 'claude');
    const providerFilteredResponse = await providerFilteredPromise;
    assert.equal(providerFilteredResponse.status(), 200);
    const providerFilteredReport = await report({ from: '2026-12-26', to: '2027-01-01', provider: 'claude' });
    assert.equal(providerFilteredReport.models.reduce((sum, model) => sum + total(model), 0), 15);
    assert.deepEqual(providerFilteredReport.providers, actual.providers);
    assert.deepEqual(providerFilteredReport.modelOptions, actual.modelOptions);
    const modelFilteredPromise = waitForUsageResponse((url) => url.searchParams.get('provider') === 'claude' && url.searchParams.get('model') === 'ui-filter-model');
    await selectAppFilter(1, 'ui-filter-model');
    const modelFilteredResponse = await modelFilteredPromise;
    assert.equal(modelFilteredResponse.status(), 200);
    const modelFilteredReport = await report({ from: '2026-12-26', to: '2027-01-01', provider: 'claude', model: 'ui-filter-model' });
    assert.equal(modelFilteredReport.models.length, 1);
    assert.equal(total(modelFilteredReport.models[0]), 15);
    const unfilteredPromise = waitForUsageResponse((url) => !url.searchParams.has('provider') && !url.searchParams.has('model'));
    await page.reload({ waitUntil: 'domcontentloaded' });
    assert.equal((await unfilteredPromise).status(), 200);
    await page.getByRole('button', { name: /tuỳ chọn|custom/i }).click();
    const finalFixtureRange = waitForUsageResponse((url) => url.searchParams.get('from') === '2026-12-26' && url.searchParams.get('to') === '2027-01-01');
    await page.getByLabel(/Đến ngày|To date/i).fill('2027-01-01');
    await page.getByLabel(/Từ ngày|From date/i).fill('2026-12-26');
    assert.equal((await finalFixtureRange).status(), 200);

    await selectThemeMode('light');
    assert.equal(await page.evaluate(() => document.documentElement.dataset['theme']), 'light');
    assert.ok(await bodyContrastRatio() >= 4.5, 'Light theme body contrast is below WCAG AA text threshold.');
    await page.screenshot({ path: path.join(screenshotsDir, 'token-usage-desktop.png'), fullPage: true });
    await page.setViewportSize({ width: 375, height: 812 });
    await page.waitForTimeout(200);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    assert.equal(overflow, false, 'Mobile page has horizontal overflow.');
    const mobileTable = page.getByRole('table').last();
    const mobileRows = await mobileTable.getByRole('rowgroup').getByRole('row').all();
    assert.equal(mobileRows.length, 7);
    for (const row of mobileRows) assert.equal(await row.getByRole('cell').count(), 2);
    await page.screenshot({ path: path.join(screenshotsDir, 'token-usage-mobile.png'), fullPage: true });
    await page.setViewportSize({ width: 1440, height: 1000 });
    await selectThemeMode('dark');
    assert.equal(await page.evaluate(() => document.documentElement.dataset['theme']), 'dark');
    assert.ok(await bodyContrastRatio() >= 4.5, 'Dark theme body contrast is below WCAG AA text threshold.');
    const darkBody = await page.locator('main.page-shell').innerText();
    assert.ok(darkBody.includes('e2e-token-usage-model') && (darkBody.includes('124,8 tr') || darkBody.includes('124.8M') || darkBody.includes('124.8 tr')));
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement?.matches(':focus-visible') ?? false), true, 'Keyboard focus is not visible in dark mode.');
    await page.screenshot({ path: path.join(screenshotsDir, 'token-usage-dark.png'), fullPage: true });

    const refresh = page.getByRole('button', { name: /refresh|làm mới/i }).first();
    const currentSdk = serverProcesses.get('sdk')?.child;
    await stopChild(currentSdk);
    const [failedResponse] = await Promise.all([waitForUsageResponse(), refresh.click()]);
    assert.ok([502, 503].includes(failedResponse.status()), `Stopped SDK returned ${failedResponse.status()} instead of 502/503.`);
    await page.getByRole('alert').first().waitFor({ state: 'visible', timeout: 15000 });
    await page.screenshot({ path: path.join(screenshotsDir, 'token-usage-error.png'), fullPage: true });
    const restartedSdk = await startSdk();
    const retry = page.getByRole('button', { name: /retry|thử lại/i }).first();
    const [recoveredResponse] = await Promise.all([waitForUsageResponse(), retry.click()]);
    assert.equal(recoveredResponse.status(), 200);
    await page.getByText('QA', { exact: true }).waitFor({ state: 'visible' });
    assert.equal(serverProcesses.get('sdk')?.child, restartedSdk);
    return { details: 'Empty/dataFrom, populated totals/chart/model/days, exact CSV, 7/30/custom ranges, filters, mobile width/table, light/dark contrast, keyboard focus, screenshots and SDK stop/retry all checked.' };
  }));

  await runCase('E2E-09', async () => ({
    status: 'NOT-RUN',
    details: 'Không có user thật có AI_SDK_ADMIN nhưng thiếu AI_AGENT_READ; không giả lập role hay token theo yêu cầu.',
  }));
}

async function writeSummary() {
  const endedAt = new Date().toISOString();
  const commits = await currentCommits();
  const lines = [
    '# Token usage B6 E2E evidence',
    '',
    `- Started: ${startedAt}`,
    `- Updated: ${endedAt}`,
    `- Evidence directory: ${evidenceDir}`,
    `- Web URL: http://localhost:4200/ai-agent/token-usage`,
    `- SDK URL: ${sdkBase}`,
    `- MCRS URL: ${mcrsBase}`,
    `- Keycloak URL: ${keycloakOrigin}/realms/develop_tool_realm`,
    `- Mongo test database: ${mongoClient ? `${databaseName} on local tok-mongo` : `not reached (${databaseName}); no database was created`}; no connection string recorded`,
    `- Commits: sdk=${commits.sdk}, mcrs=${commits.mcrs}, web=${commits.web}`,
    '',
    '| Case | Status | Reason / assertion |',
    '|---|---|---|',
    ...testIds.map((id) => {
      const result = results.get(id);
      return `| ${id} | ${result.status} | ${scrubText(result.details).replaceAll('|', '\\|')} |`;
    }),
    '',
    `- Logs: ${logDir} (service logs when started; setup.log on startup failure), ${requestLog}`,
    `- Screenshots: ${screenshotsDir}`,
    `- Fatal setup issue: ${fatalReason || 'none'}`,
    '',
  ];
  await writeFile(path.join(evidenceDir, 'summary.md'), lines.join('\n'), { mode: 0o600 });
}

async function shutdown() {
  for (const scope of [...scopeRegistry]) {
    try { await scope.cleanup(); } catch (error) { fatalReason ||= `Fixture cleanup: ${cleanError(error)}`; }
  }
  for (const { child } of serverProcesses.values()) await stopChild(child);
  for (const child of [...children]) await stopChild(child);
  if (postgresLogProcess) await stopChild(postgresLogProcess);
  if (postgresName) await capture('docker', ['rm', '--force', postgresName]);
  if (browserContext) await browserContext.close().catch(() => {});
  if (browser) await browser.close().catch(() => {});
  if (keycloakRequest) await keycloakRequest.dispose().catch(() => {});
  if (mongoClient) {
    if (db) {
      try {
        await db.dropDatabase();
        const remains = await mongoClient.db('admin').admin().listDatabases({ nameOnly: true });
        assert.ok(!remains.databases.some((database) => database.name === databaseName), 'Unique E2E Mongo database remains after cleanup.');
      } catch (error) {
        fatalReason ||= `Mongo cleanup: ${cleanError(error)}`;
      }
    }
    await mongoClient.close().catch(() => {});
  }
  if (javaTrustDir) await rm(javaTrustDir, { recursive: true, force: true });
  if (sdkRuntimeDir) await rm(sdkRuntimeDir, { recursive: true, force: true });
  if (mcrsBuildDir) await rm(mcrsBuildDir, { recursive: true, force: true });
  if (fatalReason) {
    for (const [id, result] of results) {
      if (result.status === 'NOT-RUN' && result.details === 'Chưa tới lượt chạy.') results.set(id, { status: 'NOT-RUN', details: fatalReason });
    }
  }
  await writeSummary();
}

async function main() {
  if (!process.env.WEB_USERNAME || !process.env.WEB_PASSWORD) throw new Error('Set WEB_USERNAME and WEB_PASSWORD for browser login.');
  proxyServer = parseProxy();
  if (!proxyServer) throw new Error('Set HTTPS_PROXY or configure HTTPS proxy host/port in JAVA_TOOL_OPTIONS.');
  await assertPortsFree([8080, 8081, 31001, 31003, 4200]);
  const dockerInfo = await capture('docker', ['info', '--format', '{{.ServerVersion}}']);
  assert.notEqual(dockerInfo, 'unavailable', 'Docker daemon is unavailable.');
  const mongoInfo = await capture('docker', ['inspect', '--format', '{{.State.Running}}|{{.Config.Image}}|{{json (index .NetworkSettings.Ports "27017/tcp")}}', 'tok-mongo']);
  assert.notEqual(mongoInfo, 'unavailable', 'Required isolated Mongo container tok-mongo is unavailable.');
  const [mongoRunning, mongoImage, mongoPorts] = mongoInfo.split('|');
  assert.equal(mongoRunning, 'true', 'Required isolated Mongo container tok-mongo is not running.');
  assert.match(mongoImage, /^mongo:7(?:\.|$)/, 'tok-mongo is not running mongo:7.');
  assert.ok(JSON.parse(mongoPorts || '[]').some((mapping) => mapping.HostIp === '127.0.0.1' && mapping.HostPort === '27017'), 'tok-mongo must bind to 127.0.0.1:27017.');
  const postgresImage = await capture('docker', ['image', 'inspect', '--format', '{{.Id}}', 'postgres:16']);
  assert.notEqual(postgresImage, 'unavailable', 'postgres:16 image is not available locally.');

  mongoClient = new MongoClient('mongodb://127.0.0.1:27017', { serverSelectionTimeoutMS: 5000 });
  await mongoClient.connect();
  await mongoClient.db('admin').command({ ping: 1 });
  db = mongoClient.db(databaseName);
  await setupJavaCa();
  sdkRuntimeDir = await mkdtemp(path.join(tmpdir(), 'e2e-token-usage-sdk-runtime-'));
  mcrsBuildDir = await mkdtemp(path.join(tmpdir(), 'e2e-token-usage-mcrs-build-'));
  mcrsWorkspaceDir = path.join(mcrsBuildDir, 'source');
  await mkdir(mcrsWorkspaceDir);
  const archivedMcrs = await capture('bash', ['-o', 'pipefail', '-c', 'git archive --format=tar HEAD | tar -xf - -C "$1"', 'bash', mcrsWorkspaceDir], mcrsRepo);
  assert.notEqual(archivedMcrs, 'unavailable', 'Could not create the isolated MCRS build workspace.');
  const postgres = await startPostgres();
  postgresLogProcess = spawn('docker', ['logs', '--follow', postgresName], { detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
  attachLog(postgresLogProcess, 'postgres.log');

  const sdkChild = await startSdk();
  await startMcrs(postgres);
  const webChild = spawnServer('web', 'npm', ['run', 'start:prod', '--', '--host', '127.0.0.1', '--port', '4200'], repo, webEnvironment());
  await waitForHttp('Web', 'http://127.0.0.1:4200/ai-agent/token-usage', 200, webChild);

  const proxyConfig = proxyServer ? { proxy: { server: proxyServer } } : {};
  keycloakRequest = await playwrightRequest.newContext(proxyConfig);
  serviceToken = await acquireServiceToken();
  await loginToWeb();
  assert.ok(sdkChild.pid);
  await runCases();
}

if (process.argv.includes('--self-check')) {
  assert.equal(vietnamDate(new Date('2026-12-31T17:30:00Z')), '2027-01-01');
  assert.deepEqual(dateRange('2026-12-26', '2027-01-01').length, 7);
  assert.equal(resolveTokenUrl('https://keycloak.example/realms/develop_tool_realm'), 'https://keycloak.example/realms/develop_tool_realm/protocol/openid-connect/token');
  assert.equal(redact({ access_token: 'test-token', password: 'test-password' }).access_token, '[REDACTED]');
  const scrubbedConnectionStrings = scrubText('mongodb://user:pass@mongo/db jdbc:postgresql://db/test');
  assert.ok(!scrubbedConnectionStrings.includes('user:pass') && !scrubbedConnectionStrings.includes('jdbc:postgresql://'));
  console.log('Self-check PASS: date boundaries, range size, token URL, and secret/connection-string redaction.');
} else {
  try {
    await main();
  } catch (error) {
    fatalReason = cleanError(error);
    console.error(`Setup failed: ${fatalReason}`);
    await logLine(path.join(logDir, 'setup.log'), `Setup failed: ${fatalReason}`);
    if (page) {
      try {
        const currentUrl = new URL(page.url());
        const screenshot = currentUrl.hostname === 'localhost' || currentUrl.hostname === '127.0.0.1'
          ? path.join(screenshotsDir, 'setup-failure.png')
          : undefined;
        if (screenshot) await page.screenshot({ path: screenshot, fullPage: true });
        await logLine(path.join(logDir, 'setup.log'), `Browser state: ${currentUrl.origin}${currentUrl.pathname}; title=${cleanError(await page.title())}; screenshot=${screenshot || 'skipped for non-local page'}`);
      } catch (diagnosticError) {
        await logLine(path.join(logDir, 'setup.log'), `Browser diagnostics unavailable: ${cleanError(diagnosticError)}`);
      }
    }
    for (const [id, result] of results) {
      if (result.status === 'NOT-RUN' && result.details === 'Chưa tới lượt chạy.') {
        results.set(id, { status: 'NOT-RUN', details: fatalReason });
      }
    }
  } finally {
    await shutdown();
  }
}

if (!process.argv.includes('--self-check')) {
  const failures = [...results.values()].filter((result) => result.status === 'FAIL').length;
  process.exitCode = failures || fatalReason ? 1 : 0;
}
