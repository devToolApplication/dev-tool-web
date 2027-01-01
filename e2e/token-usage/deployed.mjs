import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { appendFile, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(scriptDir, '../..');
const evidenceDir = process.env.EVIDENCE_DIR || path.join('/tmp', `e2e-token-usage-deployed-${Date.now()}`);
const logDir = path.join(evidenceDir, 'logs');
const screenshotsDir = path.join(evidenceDir, 'screenshots');
const webUrl = 'https://devtool.169.58.153.62.nip.io/ai-agent/token-usage';
const webHost = new URL(webUrl).hostname;
const apiOrigin = 'https://api.169.58.153.62.nip.io';
const apiHost = new URL(apiOrigin).hostname;
const sdkBase = `${apiOrigin}/ai-agent-sdk-service`;
const mcrsBase = `${apiOrigin}/ai-agent-mcrs`;
const keycloakHost = 'keycloak.169.58.153.62.nip.io';
const safeMethods = new Set(['GET', 'HEAD', 'OPTIONS']);
const explicitRedactions = new Set([process.env.WEB_USERNAME, process.env.WEB_PASSWORD].filter(Boolean));
const results = new Map(['D-01', 'D-02', 'D-03'].map((id) => [id, { status: 'NOT-RUN', details: 'Chưa chạy.' }]));
const blockedRequests = [];
const severeConsoleErrors = [];
const startedAt = new Date().toISOString();
const rangeTo = vietnamDate(new Date());
const rangeFrom = shiftDate(rangeTo, -6);
const longRangeFrom = shiftDate(rangeTo, -90);
let browser;
let browserContext;
let webPage;
let apiPage;
let userToken;
let serviceToken;
let caHome;
let fatalReason;
let usageReport;
let uiReport;

await mkdir(logDir, { recursive: true, mode: 0o700 });
await mkdir(screenshotsDir, { recursive: true, mode: 0o700 });
await writeFile(path.join(logDir, 'requests.jsonl'), '', { mode: 0o600 });
await writeFile(path.join(logDir, 'browser.log'), '', { mode: 0o600 });

function scrubText(input) {
  let text = String(input);
  for (const value of [...explicitRedactions].sort((left, right) => right.length - left.length)) {
    text = text.replaceAll(value, '[REDACTED]');
  }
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

function cleanError(error) {
  const message = error instanceof Error ? error.message : String(error);
  return scrubText(message).replace(/\s+/g, ' ').slice(0, 1000);
}

async function logLine(file, text) {
  await appendFile(file, `${scrubText(text)}\n`, { mode: 0o600 });
}

function safeUrl(value) {
  const url = new URL(value);
  return `${url.origin}${url.pathname}`;
}

async function recordHttp(method, url, status, details) {
  const record = redact({ at: new Date().toISOString(), method, url: safeUrl(url), status, details });
  await appendFile(path.join(logDir, 'requests.jsonl'), `${JSON.stringify(record)}\n`, { mode: 0o600 });
}

function capture(command, args) {
  const child = spawn(command, args, { cwd: repo });
  const chunks = [];
  child.stdout?.on('data', (chunk) => chunks.push(String(chunk)));
  child.stderr?.on('data', (chunk) => chunks.push(String(chunk)));
  return new Promise((resolve) => {
    child.on('error', () => resolve('unavailable'));
    child.on('close', (code) => resolve(code === 0 ? chunks.join('').trim() : 'unavailable'));
  });
}

async function setupBrowserCa() {
  const caBundle = process.env.E2E_CA_BUNDLE || process.env.NODE_EXTRA_CA_CERTS || '/root/.ccr/ca-bundle.crt';
  const contents = await readFile(caBundle, 'utf8');
  const certificates = contents.match(/-----BEGIN CERTIFICATE-----[\s\S]*?-----END CERTIFICATE-----/g) || [];
  assert.ok(certificates.length, 'Java CA bundle contains no certificates.');
  caHome = await mkdtemp(path.join(tmpdir(), 'e2e-token-usage-deployed-ca-'));
  const nssDatabase = path.join(caHome, '.pki', 'nssdb');
  await mkdir(nssDatabase, { recursive: true, mode: 0o700 });
  const initialized = await capture('certutil', ['-N', '-d', `sql:${nssDatabase}`, '--empty-password']);
  assert.notEqual(initialized, 'unavailable', 'Could not initialize Chromium NSS trust store.');
  for (const [index, certificate] of certificates.entries()) {
    const certificatePath = path.join(caHome, `ca-${index}.pem`);
    await writeFile(certificatePath, `${certificate}\n`, { mode: 0o600 });
    const imported = await capture('certutil', [
      '-A', '-d', `sql:${nssDatabase}`, '-n', `e2e-ca-${index}`, '-t', 'C,,', '-i', certificatePath,
    ]);
    assert.notEqual(imported, 'unavailable', 'Could not load CA into Chromium NSS trust store.');
  }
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
  assert.ok(browserRoot, 'Playwright Chromium binary is missing and PLAYWRIGHT_BROWSERS_PATH is unset.');
  const installations = (await readdir(browserRoot))
    .filter((name) => /^chromium(?:_headless_shell)?-\d+$/.test(name))
    .sort((left, right) => Number(right.match(/\d+$/)[0]) - Number(left.match(/\d+$/)[0]));
  for (const installation of installations) {
    const headless = installation.startsWith('chromium_headless_shell-');
    const directory = path.join(browserRoot, installation, headless ? 'chrome-headless-shell-linux64' : 'chrome-linux64');
    const executable = path.join(directory, headless ? 'chrome-headless-shell' : 'chrome');
    if (existsSync(executable)) return executable;
  }
  throw new Error('Playwright Chromium binary is missing from PLAYWRIGHT_BROWSERS_PATH.');
}

function browserEnvironment() {
  const environment = { ...process.env, HOME: caHome };
  for (const name of Object.keys(environment)) {
    if (/^(WEB_|KC_|KEYCLOAK_|E2E_)/i.test(name) || /(?:PASSWORD|SECRET|ACCESS_TOKEN|REFRESH_TOKEN)$/i.test(name)) {
      delete environment[name];
    }
  }
  return environment;
}

async function blockRequest(route, url, method, reason) {
  const entry = { at: new Date().toISOString(), method, url: safeUrl(url), reason };
  blockedRequests.push(entry);
  await logLine(path.join(logDir, 'requests.jsonl'), JSON.stringify(redact({ ...entry, status: 'BLOCKED' })));
  await route.abort();
}

async function routeRequest(route, captureUserToken = false) {
  const request = route.request();
  const url = new URL(request.url());
  const method = request.method().toUpperCase();
  const keycloakPost = url.hostname === keycloakHost && method === 'POST' && (
    /\/realms\/[^/]+\/protocol\/openid-connect\/token$/.test(url.pathname) ||
    /\/realms\/[^/]+\/login-actions\//.test(url.pathname)
  );
  if (!safeMethods.has(method) && !keycloakPost) {
    await blockRequest(route, request.url(), method, url.hostname === apiHost ? 'API write request' : 'Non-Keycloak write request');
    return;
  }
  if (captureUserToken && url.hostname === apiHost) {
    const authorization = request.headers().authorization;
    if (authorization?.startsWith('Bearer ')) userToken = authorization.slice('Bearer '.length);
  }
  await route.continue();
}

function observePage(page, captureUserToken = false, captureConsole = false) {
  if (captureConsole) {
    page.on('console', (message) => {
      const line = `console ${message.type()}: ${cleanError(message.text())}`;
      void logLine(path.join(logDir, 'browser.log'), line);
      if (message.type() === 'error') severeConsoleErrors.push(line);
    });
    page.on('pageerror', (error) => {
      const line = `pageerror: ${cleanError(error)}`;
      severeConsoleErrors.push(line);
      void logLine(path.join(logDir, 'browser.log'), line);
    });
  }
  page.on('requestfailed', (request) => {
    const line = `requestfailed ${request.method()} ${safeUrl(request.url())}: ${cleanError(request.failure()?.errorText || 'unknown')}`;
    void logLine(path.join(logDir, 'browser.log'), line);
  });
  page.route('**/*', (route) => routeRequest(route, captureUserToken));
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

async function acquireServiceToken() {
  const config = JSON.parse(await readFile('/root/.e2e/kc.json', 'utf8'));
  for (const value of Object.values(config.secrets ?? {})) {
    if (typeof value === 'string') explicitRedactions.add(value);
  }
  const tokenUrl = resolveTokenUrl(config.base);
  assert.equal(new URL(tokenUrl).hostname, keycloakHost, 'Keycloak credential file points to an unexpected host.');
  const clientId = 'job-service';
  const clientSecret = config.secrets?.[clientId];
  assert.equal(typeof clientSecret, 'string', `Missing Keycloak service secret for ${clientId}.`);
  const keycloakPage = await browserContext.newPage();
  observePage(keycloakPage);
  try {
    await keycloakPage.goto(new URL(tokenUrl).origin, { waitUntil: 'domcontentloaded', timeout: 60000 });
    const result = await keycloakPage.evaluate(async ({ tokenUrl: endpoint, clientId: id, clientSecret: secret }) => {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ grant_type: 'client_credentials', client_id: id, client_secret: secret }),
        signal: AbortSignal.timeout(20000),
      });
      const body = await response.json().catch(() => ({}));
      return { status: response.status, accessToken: body.access_token };
    }, { tokenUrl, clientId, clientSecret });
    await recordHttp('POST', tokenUrl, result.status, { request: '[REDACTED: Keycloak credentials]', response: '[REDACTED: Keycloak token response]' });
    assert.equal(result.status, 200, `Keycloak client_credentials returned ${result.status}.`);
    assert.equal(typeof result.accessToken, 'string', 'Keycloak did not return an access token.');
    explicitRedactions.add(result.accessToken);
    return result.accessToken;
  } finally {
    await keycloakPage.close();
  }
}

async function loginToWeb() {
  assert.ok(process.env.WEB_USERNAME && process.env.WEB_PASSWORD, 'WEB_USERNAME and WEB_PASSWORD are required.');
  const proxy = parseProxy();
  assert.ok(proxy, 'Set HTTPS_PROXY or configure HTTPS proxy host/port in JAVA_TOOL_OPTIONS.');
  const executablePath = await resolveChromiumExecutable();
  browser = await chromium.launch({
    ...(executablePath ? { executablePath } : {}),
    env: browserEnvironment(),
    proxy: { server: proxy, bypass: 'localhost,127.0.0.1' },
  });
  browserContext = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  webPage = await browserContext.newPage();
  webPage.on('response', (response) => {
    const url = new URL(response.url());
    if (url.hostname !== apiHost || !url.pathname.endsWith('/token-usage') || response.request().method() !== 'GET') return;
    void response.json().then((body) => {
      uiReport = responseData(body);
    }).catch(() => {});
  });
  observePage(webPage, true, true);
  await webPage.goto(webUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
  if (new URL(webPage.url()).hostname === keycloakHost) {
    await webPage.locator('#username').fill(process.env.WEB_USERNAME);
    await webPage.locator('#password').fill(process.env.WEB_PASSWORD);
    await webPage.locator('#kc-login').click();
    await webPage.waitForURL((url) => url.hostname === webHost && url.pathname === '/ai-agent/token-usage', { timeout: 60000 });
  }
  await webPage.locator('main.page-shell').waitFor({ state: 'visible', timeout: 30000 });
  for (let attempt = 0; attempt < 40 && !userToken; attempt += 1) await webPage.waitForTimeout(250);
  assert.ok(userToken, 'No authenticated browser API request exposed a user token.');
}

async function apiGet(url, token) {
  const result = await apiPage.evaluate(async ({ endpoint, bearer }) => {
    const headers = { accept: 'application/json' };
    if (bearer) headers.authorization = `Bearer ${bearer}`;
    const response = await fetch(endpoint, {
      method: 'GET',
      headers,
      credentials: 'omit',
      cache: 'no-store',
      signal: AbortSignal.timeout(20000),
    });
    const raw = await response.text();
    let body;
    try {
      body = raw ? JSON.parse(raw) : null;
    } catch {
      body = raw.slice(0, 1000);
    }
    return { status: response.status, body };
  }, { endpoint: url, bearer: token ?? null });
  await recordHttp('GET', url, result.status, {
    authorizationPresent: Boolean(token),
    responseKeys: result.body && typeof result.body === 'object' && !Array.isArray(result.body)
      ? Object.keys(result.body)
      : [],
  });
  return result;
}

function responseData(result) {
  return result?.data ?? result;
}

function vietnamDate(date) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(date);
  const part = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${part.year}-${part.month}-${part.day}`;
}

function shiftDate(date, offset) {
  const result = new Date(`${date}T00:00:00.000Z`);
  result.setUTCDate(result.getUTCDate() + offset);
  return result.toISOString().slice(0, 10);
}

function expectedDates(from, to) {
  const dates = [];
  for (let date = from; date <= to; date = shiftDate(date, 1)) dates.push(date);
  return dates;
}

function reportTotal(report) {
  return report.days.reduce((sum, day) => sum + day.newInput + day.cachedInput + day.output, 0);
}

function compactTokenLabels(value) {
  const unit = Math.abs(value) >= 1_000_000_000
    ? { divisor: 1_000_000_000, vi: ' tỷ', en: 'B' }
    : Math.abs(value) >= 1_000_000
      ? { divisor: 1_000_000, vi: ' tr', en: 'M' }
      : Math.abs(value) >= 1_000
        ? { divisor: 1_000, vi: ' N', en: 'K' }
        : null;
  if (!unit) return ['en-US', 'vi-VN'].map((locale) => new Intl.NumberFormat(locale).format(value));
  return [
    `${new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(value / unit.divisor)}${unit.en}`,
    `${new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 }).format(value / unit.divisor)}${unit.vi}`,
  ];
}

async function runCase(id, action) {
  const at = new Date().toISOString();
  try {
    const details = await action();
    results.set(id, { status: 'PASS', details, started: at, ended: new Date().toISOString() });
    console.log(`${id} PASS: ${scrubText(details)}`);
  } catch (error) {
    const details = cleanError(error);
    results.set(id, { status: 'FAIL', details, started: at, ended: new Date().toISOString() });
    console.error(`${id} FAIL: ${details}`);
    if (webPage && id === 'D-03') {
      await webPage.screenshot({ path: path.join(screenshotsDir, 'd-03-failure.png'), ...screenshotOptions() }).catch(() => {});
    }
  }
}

async function checkTokenUsageApi() {
  const query = `?from=${rangeFrom}&to=${rangeTo}`;
  const endpoint = `${sdkBase}/v1/admin/token-usage${query}`;
  const noToken = await apiGet(endpoint);
  const insufficient = await apiGet(endpoint, serviceToken);
  const authorized = await apiGet(endpoint, userToken);
  const tooWide = await apiGet(`${sdkBase}/v1/admin/token-usage?from=${longRangeFrom}&to=${rangeTo}`, userToken);
  assert.equal(noToken.status, 401, `Missing-token token-usage returned ${noToken.status}.`);
  assert.equal(insufficient.status, 403, `Service-token token-usage returned ${insufficient.status}.`);
  assert.equal(authorized.status, 200, `User token-usage returned ${authorized.status}.`);
  assert.equal(tooWide.status, 400, `91-day token-usage returned ${tooWide.status}.`);
  const report = responseData(authorized.body);
  for (const key of ['days', 'models', 'steps', 'providers', 'modelOptions', 'dataFrom']) {
    assert.ok(Object.hasOwn(report ?? {}, key), `Token-usage response is missing ${key}.`);
  }
  assert.ok(Array.isArray(report?.days), 'Token-usage response has no days array.');
  assert.ok(Array.isArray(report.models), 'Token-usage response has no models array.');
  assert.ok(Array.isArray(report.steps), 'Token-usage response has no steps array.');
  assert.ok(Array.isArray(report.providers), 'Token-usage response has no providers array.');
  assert.ok(Array.isArray(report.modelOptions), 'Token-usage response has no modelOptions array.');
  assert.ok(report.dataFrom === null || typeof report.dataFrom === 'string', 'Token-usage dataFrom is invalid.');
  assert.equal(report.days.length, 7, `Expected 7 day rows; received ${report.days.length}.`);
  assert.deepEqual(report.days.map((day) => day.date).sort(), expectedDates(rangeFrom, rangeTo));
  const dayKeys = ['date', 'tasks', 'newInput', 'cachedInput', 'output'];
  for (const [index, day] of report.days.entries()) {
    for (const key of dayKeys) assert.ok(Object.hasOwn(day, key), `Day row ${index} is missing ${key}.`);
  }
  const modelKeys = ['model', 'provider', 'tasks', 'newInput', 'cachedInput', 'output'];
  for (const [index, model] of report.models.entries()) {
    for (const key of modelKeys) assert.ok(Object.hasOwn(model, key), `Model row ${index} is missing ${key}.`);
  }
  const stepKeys = ['flowKey', 'stepKey', 'stepName', 'calls', 'reruns', 'newInput', 'cachedInput', 'output'];
  for (const [index, step] of report.steps.entries()) {
    for (const key of stepKeys) assert.ok(Object.hasOwn(step, key), `Step row ${index} is missing ${key}.`);
  }
  usageReport = report;
  return `401/403/200 and 400 for 91 days; 7 consecutive rows ${rangeFrom}..${rangeTo} with required keys.`;
}

async function checkPublishedDiagramApi() {
  const workflowsResult = await apiGet(`${mcrsBase}/v1/admin/workflows`, userToken);
  assert.equal(workflowsResult.status, 200, `Workflow list returned ${workflowsResult.status}.`);
  const workflows = responseData(workflowsResult.body);
  assert.ok(Array.isArray(workflows), 'Workflow list response is not an array.');
  const published = workflows.find((workflow) => workflow.publishedVersion !== null && workflow.publishedVersion !== undefined);
  assert.ok(published?.key, 'No published workflow is available for the diagram check.');
  const diagramUrl = `${mcrsBase}/v1/admin/workflows/${encodeURIComponent(published.key)}/published-diagram`;
  const noToken = await apiGet(diagramUrl);
  const insufficient = await apiGet(diagramUrl, serviceToken);
  const authorized = await apiGet(diagramUrl, userToken);
  assert.equal(noToken.status, 401, `Missing-token published-diagram returned ${noToken.status}.`);
  assert.equal(insufficient.status, 403, `Service-token published-diagram returned ${insufficient.status}.`);
  assert.equal(authorized.status, 200, `User published-diagram returned ${authorized.status}.`);
  const diagram = responseData(authorized.body);
  assert.equal(diagram.key, published.key, 'Published diagram key does not match the selected workflow.');
  assert.equal(typeof diagram.xml, 'string', 'Published diagram has no XML.');
  return `Published diagram auth statuses 401/403/200; GET list selected flow ${published.key}.`;
}

function screenshotOptions() {
  return {
    fullPage: true,
    animations: 'disabled',
    mask: process.env.WEB_USERNAME ? [webPage.getByText(process.env.WEB_USERNAME, { exact: true })] : [],
    maskColor: '#000000',
  };
}

async function checkDeployedUi() {
  assert.ok(usageReport, 'The authorized token-usage API response is unavailable for UI comparison.');
  await webPage.waitForFunction(() =>
    Boolean(document.querySelector('.token-summary__total')) ||
    document.body.innerText.includes('No token usage yet') ||
    document.body.innerText.includes('Chưa có số liệu token'), null, { timeout: 30000 });
  for (let attempt = 0; attempt < 20 && !uiReport; attempt += 1) await webPage.waitForTimeout(100);
  assert.ok(uiReport, 'The screen token-usage GET response was not captured.');
  const bodyText = await webPage.locator('body').innerText();
  const mainText = await webPage.locator('main.page-shell').innerText();
  const heading = webPage.getByRole('heading', { name: /Token usage|Token đã dùng/i }).first();
  const menuItem = webPage.getByRole('link', { name: /Token usage|Token đã dùng/i }).first();
  const headingVisible = await heading.isVisible().catch(() => false);
  const menuVisible = await menuItem.isVisible().catch(() => false);
  await webPage.screenshot({ path: path.join(screenshotsDir, 'desktop.png'), ...screenshotOptions() });

  const diagram = webPage.locator('.flow-usage__diagram').first();
  if (await diagram.isVisible().catch(() => false)) {
    await diagram.scrollIntoViewIfNeeded();
    const flowPanel = webPage.locator('.flow-usage').first();
    await flowPanel.screenshot({ path: path.join(screenshotsDir, 'flow-diagram-and-table.png'), animations: 'disabled' });
    const dailyPanel = webPage.locator('app-section-panel')
      .filter({ hasText: /Daily usage|Số liệu từng ngày/i }).last();
    if (await dailyPanel.count()) {
      await dailyPanel.scrollIntoViewIfNeeded();
      await dailyPanel.screenshot({ path: path.join(screenshotsDir, 'daily-table.png'), animations: 'disabled' });
    }
  }

  await webPage.setViewportSize({ width: 375, height: 812 });
  await webPage.waitForTimeout(150);
  const overflow = await webPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  await webPage.screenshot({ path: path.join(screenshotsDir, 'mobile-375.png'), ...screenshotOptions() });
  await webPage.setViewportSize({ width: 1440, height: 1000 });

  assert.ok(headingVisible, 'Token usage page title is not visible.');
  assert.ok(menuVisible, 'Token usage menu item is not visible.');
  assert.ok(!/aiAgent\./.test(bodyText), 'Raw aiAgent. i18n key is visible.');
  assert.equal(overflow, false, 'Mobile 375px viewport has horizontal overflow.');
  if (blockedRequests.length) assert.fail(`${blockedRequests.length} unsafe request(s) were blocked; see logs/requests.jsonl.`);
  assert.equal(severeConsoleErrors.length, 0, `Browser console has ${severeConsoleErrors.length} error(s).`);

  const total = reportTotal(uiReport);
  if (total === 0) {
    assert.ok(mainText.includes('No token usage yet') || mainText.includes('Chưa có số liệu token'), 'Zero usage did not render the empty state.');
    const totalVisible = await webPage.locator('.token-summary__total').isVisible().catch(() => false);
    assert.equal(totalVisible, false, 'Zero usage unexpectedly rendered a visible total summary.');
  } else {
    assert.ok(mainText.includes('Total tokens') || mainText.includes('Tổng token'), 'Total-token summary label is missing.');
    const displayedTotal = (await webPage.locator('.token-summary__total .token-summary__value').innerText()).trim();
    assert.ok(compactTokenLabels(total).includes(displayedTotal), `UI total ${displayedTotal} does not match API total ${total}.`);
  }
  return `Title/menu, translated strings, API total or empty state, console errors and 375px overflow checked; blocked writes=${blockedRequests.length}.`;
}

async function writeSummary() {
  const endedAt = new Date().toISOString();
  const overall = fatalReason || [...results.values()].some((result) => result.status !== 'PASS') ? 'FAIL' : 'PASS';
  const lines = [
    '# Token usage deployed E2E',
    '',
    `- Overall: ${overall}`,
    `- Started: ${startedAt}`,
    `- Finished: ${endedAt}`,
    `- Web URL: ${webUrl}`,
    `- SDK API: ${sdkBase}`,
    `- MCRS API: ${mcrsBase}`,
    `- 7-day range (Vietnam time): ${rangeFrom}..${rangeTo}`,
    `- 91-day range: ${longRangeFrom}..${rangeTo}`,
    `- Blocked unsafe requests: ${blockedRequests.length}`,
    '',
    '## Results',
    ...[...results].map(([id, result]) => `- ${id}: ${result.status} — ${scrubText(result.details)}`),
    ...(fatalReason ? ['', `- Setup/runtime failure: ${cleanError(fatalReason)}`] : []),
    '',
    '## Evidence',
    '- `logs/requests.jsonl` and `logs/browser.log` contain redacted records only.',
    '- Browser tokens, cookies, passwords, and browser storage are not saved.',
  ];
  await writeFile(path.join(evidenceDir, 'summary.md'), `${lines.join('\n')}\n`, { mode: 0o600 });
  return overall;
}

try {
  assert.ok(process.env.WEB_USERNAME && process.env.WEB_PASSWORD, 'WEB_USERNAME and WEB_PASSWORD are required.');
  await setupBrowserCa();
  await loginToWeb();
  serviceToken = await acquireServiceToken();
  apiPage = await browserContext.newPage();
  observePage(apiPage);
  await apiPage.goto(apiOrigin, { waitUntil: 'domcontentloaded', timeout: 60000 });

  await runCase('D-01', checkTokenUsageApi);
  await runCase('D-02', checkPublishedDiagramApi);
  await runCase('D-03', checkDeployedUi);
} catch (error) {
  fatalReason = cleanError(error);
  console.error(`Setup/runtime FAIL: ${fatalReason}`);
  for (const [id, result] of results) {
    if (result.status === 'NOT-RUN') results.set(id, { status: 'NOT-RUN', details: fatalReason });
  }
} finally {
  if (browser) await browser.close().catch(() => {});
  if (caHome) await rm(caHome, { recursive: true, force: true }).catch(() => {});
  const overall = await writeSummary().catch((error) => {
    console.error(`Could not write summary: ${cleanError(error)}`);
    return 'FAIL';
  });
  process.exitCode = overall === 'PASS' ? 0 : 1;
}
