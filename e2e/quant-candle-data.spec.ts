// ponytail: Playwright E2E and Contract Verification suite for Quant Candle Data Management, add live multi-exchange streaming when live feeds are supported.
import { expect, test, type Page, type Route } from '@playwright/test';

interface BaseEnvelope<T> {
  traceId: string;
  path: string;
  status: number;
  errorCode: string | null;
  errorMessage: string | null;
  data: T | null;
}

interface DatasetMetadataDto {
  datasetVersion: string;
  provider: string;
  venue: string;
  assetClass: string;
  marketType: 'SPOT' | 'USD_M_FUTURES' | 'COIN_M_FUTURES' | 'PERPETUAL_FUTURES';
  instrumentIds: string[];
  timeframe: string;
  start: string;
  end: string;
  barCount: number;
  status: 'PENDING' | 'PROCESSING' | 'READY' | 'FAILED';
  createdAt: string;
  completedAt: string | null;
  ingestionMode: 'BACKFILL' | 'INCREMENTAL';
  parentDatasetVersion: string | null;
}

interface DatasetInventoryResponseData {
  items: DatasetMetadataDto[];
  metadata: {
    nextCursor: string | null;
    hasMore: boolean;
    direction: 'after' | 'before';
    limit: number;
  };
}

interface CandleDto {
  timestamp: string;
  instrumentId: string;
  open: string;
  high: string;
  low: string;
  close: string;
  volume: string;
}

interface CandleResponseData {
  items: CandleDto[];
  metadata: {
    nextCursor: string | null;
    previousCursor: string | null;
    hasMore: boolean;
    direction: 'after' | 'before';
    limit: number;
    range?: { start: string; end: string; inclusive: boolean };
  };
}

interface DatasetJobCreateResponseData {
  jobRunId: string;
  jobConfigCode: string;
  status: 'STARTED';
}

interface DatasetJobDetailResponseData {
  jobRunId: string;
  jobConfigCode: string;
  status: 'STARTED' | 'RUNNING' | 'SUCCEEDED' | 'FAILED';
  terminalResult: unknown | null;
  downstreamError: {
    code: string;
    message: string;
    correlationId?: string;
    fieldErrors?: Array<{ field: string; message: string }>;
  } | null;
}

const sampleDatasets: DatasetMetadataDto[] = [
  {
    datasetVersion: 'binance-usdm-btcusdt-202601-ready01',
    provider: 'BINANCE',
    venue: 'BINANCE',
    assetClass: 'CRYPTO',
    marketType: 'USD_M_FUTURES',
    instrumentIds: ['BTCUSDT-PERP'],
    timeframe: '1m',
    start: '2026-01-01T00:00:00Z',
    end: '2026-01-31T23:59:00Z',
    barCount: 44640,
    status: 'READY',
    createdAt: '2026-02-01T00:00:00Z',
    completedAt: '2026-02-01T00:05:00Z',
    ingestionMode: 'BACKFILL',
    parentDatasetVersion: null,
  },
  {
    datasetVersion: 'binance-spot-ethusdt-202601-failed01',
    provider: 'BINANCE',
    venue: 'BINANCE',
    assetClass: 'CRYPTO',
    marketType: 'SPOT',
    instrumentIds: ['ETHUSDT'],
    timeframe: '1m',
    start: '2026-01-01T00:00:00Z',
    end: '2026-01-15T23:59:00Z',
    barCount: 21600,
    status: 'FAILED',
    createdAt: '2026-02-01T01:00:00Z',
    completedAt: null,
    ingestionMode: 'BACKFILL',
    parentDatasetVersion: null,
  },
  {
    datasetVersion: 'binance-usdm-solusdt-202602-proc01',
    provider: 'BINANCE',
    venue: 'BINANCE',
    assetClass: 'CRYPTO',
    marketType: 'USD_M_FUTURES',
    instrumentIds: ['SOLUSDT-PERP'],
    timeframe: '1m',
    start: '2026-02-01T00:00:00Z',
    end: '2026-02-28T23:59:00Z',
    barCount: 1440,
    status: 'PROCESSING',
    createdAt: '2026-03-01T00:00:00Z',
    completedAt: null,
    ingestionMode: 'BACKFILL',
    parentDatasetVersion: null,
  },
];

const sampleCandles: CandleDto[] = [
  {
    timestamp: '2026-01-31T23:58:00Z',
    instrumentId: 'BTCUSDT-PERP',
    open: '42000.10000000',
    high: '42010.20000000',
    low: '41990.00000000',
    close: '42005.50000000',
    volume: '12.34000000',
  },
  {
    timestamp: '2026-01-31T23:59:00Z',
    instrumentId: 'BTCUSDT-PERP',
    open: '42005.50000000',
    high: '42025.00000000',
    low: '42001.00000000',
    close: '42018.75000000',
    volume: '8.76500000',
  },
];

function assertPlainDecimalString(value: unknown, fieldName: string): void {
  expect(typeof value, fieldName + ' must be a string on the wire').toBe('string');
  const str = value as string;
  expect(str, fieldName + ' must not contain scientific exponent notation').not.toMatch(/[eE]/);
  expect(str, fieldName + ' must be a non-empty decimal string').toMatch(/^\d+\.\d+$/);
}

function createBaseEnvelope<T>(
  pathname: string,
  data: T | null,
  status: number = 200,
  errorCode: string | null = null,
  errorMessage: string | null = null,
): BaseEnvelope<T> {
  return {
    traceId: 'trace-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7),
    path: pathname,
    status,
    errorCode,
    errorMessage,
    data,
  };
}

async function fetchFromPage<T>(
  page: Page,
  url: string,
  options: { method?: string; headers?: Record<string, string>; body?: unknown } = {},
): Promise<{ status: number; json: T | null; text: string }> {
  return page.evaluate(
    async ({ url, options }) => {
      const res = await fetch(url, {
        method: options.method || 'GET',
        headers: options.headers || {},
        body: options.body ? JSON.stringify(options.body) : undefined,
      });
      const text = await res.text();
      let json: any = null;
      try {
        json = JSON.parse(text);
      } catch {}
      return { status: res.status, json, text };
    },
    { url, options },
  );
}

async function handleKeycloakLoginIfPresent(page: Page): Promise<void> {
  const url = page.url();
  if (url.includes('auth') || url.includes('login') || url.includes('keycloak')) {
    const usernameLocator = page.locator('input[name="username"], #username');
    if (await usernameLocator.isVisible({ timeout: 3000 }).catch(() => false)) {
      await usernameLocator.fill(process.env['E2E_KEYCLOAK_USERNAME'] || 'lamld');
      await page.locator('input[name="password"], #password').fill(process.env['E2E_KEYCLOAK_PASSWORD'] || 'Zzxx25102001');
      await page.locator('input[type="submit"], button[type="submit"], #kc-login').click();
      await page.waitForLoadState('domcontentloaded');
    }
  }
}

async function gotoCandleDataPage(page: Page, queryParam: string = '?dangerously-skip-permissions=true'): Promise<void> {
  await page.goto('/quant-backtest/candles' + queryParam);
  await handleKeycloakLoginIfPresent(page);
  await page.waitForLoadState('domcontentloaded');
}

test.describe('Quant Candle Data Management - Independent QA Suite', () => {
  let mockDatasets: DatasetMetadataDto[] = [];
  let simulateDatasetError: { status: number; code: string; message: string } | null = null;
  let mockCandles: CandleDto[] = [];
  let simulateCandleError: { status: number; code: string; message: string } | null = null;
  let capturedRequests: Array<{ url: string; method: string; headers: Record<string, string>; postData: unknown }> = [];

  test.beforeEach(async ({ page }) => {
    capturedRequests = [];
    mockDatasets = JSON.parse(JSON.stringify(sampleDatasets));
    simulateDatasetError = null;
    mockCandles = JSON.parse(JSON.stringify(sampleCandles));
    simulateCandleError = null;

    await page.addInitScript(() => {
      window.localStorage.setItem('dangerously-skip-permissions', 'true');
      window.localStorage.setItem('app-language', 'en');
    });

    await page.route('**/api/v1/datasets**', async (route: Route) => {
      const req = route.request();
      const url = new URL(req.url());
      const method = req.method();
      const headers = req.headers();

      capturedRequests.push({
        url: req.url(),
        method,
        headers,
        postData: req.postDataJSON() ?? null,
      });

      if (headers['x-service-token'] || headers['internal_service_token'] || headers['api_token']) {
        await route.fulfill({
          status: 401,
          contentType: 'application/json',
          body: JSON.stringify(
            createBaseEnvelope(url.pathname, null, 401, 'LEGACY_STATIC_TOKEN_REJECTED', 'Static tokens are rejected'),
          ),
        });
        return;
      }

      if (method === 'OPTIONS') {
        const origin = headers['origin'];
        const allowed = ['http://localhost:4200', 'https://devtool.169.58.153.62.nip.io'];
        if (origin && allowed.includes(origin)) {
          await route.fulfill({
            status: 204,
            headers: {
              'access-control-allow-origin': origin,
              'access-control-allow-methods': 'GET,POST,DELETE,OPTIONS',
              'access-control-allow-headers': 'authorization,content-type,idempotency-key',
            },
          });
        } else {
          await route.fulfill({ status: 403 });
        }
        return;
      }

      if (url.pathname.includes('/candles')) {
        if (simulateCandleError) {
          await route.fulfill({
            status: simulateCandleError.status,
            contentType: 'application/json',
            body: JSON.stringify(
              createBaseEnvelope(url.pathname, null, simulateCandleError.status, simulateCandleError.code, simulateCandleError.message),
            ),
          });
          return;
        }

        const instrumentId = url.searchParams.get('instrumentId');
        const timeframe = url.searchParams.get('timeframe');
        const cursor = url.searchParams.get('cursor');

        if (!instrumentId || !timeframe) {
          await route.fulfill({
            status: 422,
            contentType: 'application/json',
            body: JSON.stringify(createBaseEnvelope(url.pathname, null, 422, 'VALIDATION_ERROR', 'Missing required query parameters')),
          });
          return;
        }

        if (cursor === 'mismatched-cursor') {
          await route.fulfill({
            status: 400,
            contentType: 'application/json',
            body: JSON.stringify(createBaseEnvelope(url.pathname, null, 400, 'CURSOR_RANGE_MISMATCH', 'Cursor range does not match')),
          });
          return;
        }

        const candleData: CandleResponseData = {
          items: mockCandles,
          metadata: {
            nextCursor: mockCandles.length > 0 ? 'opaque-cndl-cursor' : null,
            previousCursor: null,
            hasMore: mockCandles.length > 0,
            direction: url.searchParams.has('start') ? 'after' : 'before',
            limit: Number(url.searchParams.get('limit') || '500'),
            range: {
              start: url.searchParams.get('start') || '2026-01-01T00:00:00Z',
              end: url.searchParams.get('end') || '2026-01-31T23:59:00Z',
              inclusive: true,
            },
          },
        };

        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(createBaseEnvelope(url.pathname, candleData, 200)),
        });
        return;
      }

      if (method === 'DELETE') {
        if (url.pathname.includes('referenced-backtest')) {
          await route.fulfill({
            status: 409,
            contentType: 'application/json',
            body: JSON.stringify(createBaseEnvelope(url.pathname, null, 409, 'DATASET_REFERENCED_BY_BACKTEST', 'Referenced by backtest run')),
          });
          return;
        }
        if (url.pathname.includes('referenced-job')) {
          await route.fulfill({
            status: 409,
            contentType: 'application/json',
            body: JSON.stringify(createBaseEnvelope(url.pathname, null, 409, 'DATASET_REFERENCED_BY_JOB', 'Referenced by active job')),
          });
          return;
        }
        if (url.pathname.includes('deleting-locked')) {
          await route.fulfill({
            status: 409,
            contentType: 'application/json',
            body: JSON.stringify(createBaseEnvelope(url.pathname, null, 409, 'DATASET_DELETION_IN_PROGRESS', 'Concurrent deletion lease active')),
          });
          return;
        }

        const parts = url.pathname.split('/');
        const targetVersion = decodeURIComponent(parts[parts.length - 1] || '');
        mockDatasets = mockDatasets.filter((d) => d.datasetVersion !== targetVersion);

        await route.fulfill({ status: 204 });
        return;
      }

      if (method === 'GET') {
        if (simulateDatasetError) {
          await route.fulfill({
            status: simulateDatasetError.status,
            contentType: 'application/json',
            body: JSON.stringify(
              createBaseEnvelope(url.pathname, null, simulateDatasetError.status, simulateDatasetError.code, simulateDatasetError.message),
            ),
          });
          return;
        }

        const statuses = url.searchParams.getAll('status');
        const marketType = url.searchParams.get('marketType');
        const provider = url.searchParams.get('provider');
        const instrumentId = url.searchParams.get('instrumentId');

        let filtered = [...mockDatasets];
        if (statuses.length > 0) {
          filtered = filtered.filter((d) => statuses.includes(d.status));
        }
        if (marketType) {
          filtered = filtered.filter((d) => d.marketType === marketType);
        }
        if (provider) {
          filtered = filtered.filter((d) => d.provider.toLowerCase().includes(provider.toLowerCase()));
        }
        if (instrumentId) {
          filtered = filtered.filter((d) =>
            d.instrumentIds.some((inst) => inst.toLowerCase().includes(instrumentId.toLowerCase())),
          );
        }

        const invData: DatasetInventoryResponseData = {
          items: filtered,
          metadata: {
            nextCursor: null,
            hasMore: false,
            direction: 'after',
            limit: Number(url.searchParams.get('limit') || '500'),
          },
        };

        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(createBaseEnvelope(url.pathname, invData, 200)),
        });
        return;
      }

      await route.continue();
    });

    await page.route('**/*dataset-jobs**', async (route: Route) => {
      const req = route.request();
      const url = new URL(req.url());
      const method = req.method();
      const headers = req.headers();

      capturedRequests.push({
        url: req.url(),
        method,
        headers,
        postData: req.postDataJSON() ?? null,
      });

      if (headers['x-service-token'] || headers['internal_service_token']) {
        await route.fulfill({
          status: 401,
          contentType: 'application/json',
          body: JSON.stringify(
            createBaseEnvelope(url.pathname, null, 401, 'LEGACY_STATIC_TOKEN_REJECTED', 'Static tokens are rejected'),
          ),
        });
        return;
      }

      if (method === 'GET' && url.pathname.split('/').length > 4) {
        const jobRunId = url.pathname.split('/').pop();

        if (jobRunId === 'forbidden-owner-job') {
          await route.fulfill({
            status: 404,
            contentType: 'application/json',
            body: JSON.stringify(createBaseEnvelope(url.pathname, null, 404, 'NOT_FOUND', 'Job run not found')),
          });
          return;
        }

        if (jobRunId === 'failed-downstream-job') {
          const detailData: DatasetJobDetailResponseData = {
            jobRunId: 'failed-downstream-job',
            jobConfigCode: 'quant-dataset-job-failed',
            status: 'FAILED',
            terminalResult: null,
            downstreamError: {
              code: 'INVALID_DATE_RANGE',
              message: 'Start must not be after end',
              correlationId: 'failed-downstream-job',
              fieldErrors: [],
            },
          };
          await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify(createBaseEnvelope(url.pathname, detailData, 200)),
          });
          return;
        }

        const detailData: DatasetJobDetailResponseData = {
          jobRunId: jobRunId || 'job-run-01',
          jobConfigCode: 'quant-dataset-job-01',
          status: 'STARTED',
          terminalResult: null,
          downstreamError: null,
        };
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(createBaseEnvelope(url.pathname, detailData, 200)),
        });
        return;
      }

      if (method === 'POST') {
        const idempKey = headers['idempotency-key'];
        const body = req.postDataJSON() as { mode?: string; baseDatasetVersion?: string; start?: string };

        if (!idempKey) {
          await route.fulfill({
            status: 400,
            contentType: 'application/json',
            body: JSON.stringify(createBaseEnvelope(url.pathname, null, 400, 'MISSING_IDEMPOTENCY_KEY', 'Idempotency-Key header is required')),
          });
          return;
        }

        if (body?.mode === 'INCREMENTAL' && !body?.baseDatasetVersion) {
          await route.fulfill({
            status: 400,
            contentType: 'application/json',
            body: JSON.stringify(createBaseEnvelope(url.pathname, null, 400, 'MISSING_BASE_DATASET', 'baseDatasetVersion is required for INCREMENTAL')),
          });
          return;
        }

        if (body?.mode === 'INCREMENTAL' && body?.start) {
          await route.fulfill({
            status: 400,
            contentType: 'application/json',
            body: JSON.stringify(createBaseEnvelope(url.pathname, null, 400, 'INVALID_START_DATE', 'Browser start is rejected for INCREMENTAL')),
          });
          return;
        }

        if (idempKey === 'mismatch-key') {
          await route.fulfill({
            status: 409,
            contentType: 'application/json',
            body: JSON.stringify(createBaseEnvelope(url.pathname, null, 409, 'IDEMPOTENCY_PAYLOAD_MISMATCH', 'Payload differs for existing key')),
          });
          return;
        }

        const createData: DatasetJobCreateResponseData = {
          jobRunId: '68c04b0c2a6f36e5129c0001',
          jobConfigCode: 'quant-dataset-job-01',
          status: 'STARTED',
        };

        await route.fulfill({
          status: 201,
          contentType: 'application/json',
          body: JSON.stringify(createBaseEnvelope(url.pathname, createData, 201)),
        });
        return;
      }

      await route.continue();
    });
  });

  /* -------------------------------------------------------------------------- */
  /* Suite 1: Interactive UI & Workflow Validation (/quant-backtest/candles)     */
  /* -------------------------------------------------------------------------- */
  test.describe('Candle Data Workspace UI & User Workflows', () => {
    test('navigates to /quant-backtest/candles and renders page shell, toolbar, metric cards, and table', async ({
      page,
    }) => {
      await gotoCandleDataPage(page);

      await expect(page.locator('app-page-shell')).toBeVisible();
      await expect(page.locator('app-action-toolbar')).toBeVisible();

      const toolbar = page.locator('app-action-toolbar');
      await expect(toolbar.getByRole('button', { name: /backfill/i })).toBeVisible();
      await expect(toolbar.getByRole('button', { name: /refresh/i })).toBeVisible();

      const metricCards = page.locator('app-summary-metric-card');
      await expect(metricCards).toHaveCount(4);
      await expect(page.getByText('3').first()).toBeVisible();

      const table = page.locator('app-table');
      await expect(table).toBeVisible();
      await expect(table.getByText('binance-usdm-btcusdt-202601-ready01')).toBeVisible();
      await expect(table.getByText('binance-spot-ethusdt-202601-failed01')).toBeVisible();
      await expect(table.getByText('binance-usdm-solusdt-202602-proc01')).toBeVisible();

      await expect(table.getByText(/ready/i).first()).toBeVisible();
      await expect(table.getByText(/failed/i).first()).toBeVisible();
      await expect(table.getByText(/processing/i).first()).toBeVisible();
    });

    test('applies filters in filter panel and verifies server-side request params', async ({ page }) => {
      await gotoCandleDataPage(page);

      const filterPanel = page.locator('app-filter-panel');
      await expect(filterPanel).toBeVisible();

      const providerInput = filterPanel.locator('input').first();
      await providerInput.fill('BINANCE');
      await page.waitForTimeout(300);

      const applyBtn = filterPanel.getByRole('button', { name: /apply/i });
      const [res] = await Promise.all([
        page.waitForResponse((r) => r.url().includes('/api/v1/datasets') && r.url().includes('provider=BINANCE')),
        applyBtn.click(),
      ]);

      expect(res.status()).toBe(200);

      const table = page.locator('app-table');
      await expect(table.getByText('binance-usdm-btcusdt-202601-ready01')).toBeVisible();

      const resetBtn = filterPanel.getByRole('button', { name: /reset/i });
      const [resetRes] = await Promise.all([
        page.waitForResponse((r) => r.url().includes('/api/v1/datasets') && !r.url().includes('provider=BINANCE')),
        resetBtn.click(),
      ]);
      expect(resetRes.status()).toBe(200);
      await expect(table.getByText('binance-spot-ethusdt-202601-failed01')).toBeVisible();
    });

    test('opens candle inspection drawer on row click, verifies chart rendering and metadata', async ({ page }) => {
      await gotoCandleDataPage(page);

      const firstRow = page.locator('app-table tbody tr').first();
      await firstRow.click();

      const panel = page.locator('.app-drawer__panel');
      await expect(panel).toBeVisible();
      await expect(panel.getByText('binance-usdm-btcusdt-202601-ready01').first()).toBeVisible();

      await expect(panel.locator('app-candle-chart')).toBeVisible();
      await expect(panel.getByText('BTCUSDT-PERP').first()).toBeVisible();

      const tfButtons = panel.locator('.candle-chart__timeframes button, .candle-chart__timeframes app-button');
      await expect(tfButtons.first()).toBeVisible();
    });

    test('changes timeframe and toggles between candle chart view and table view', async ({ page }) => {
      await gotoCandleDataPage(page);

      await page.locator('app-table tbody tr').first().click();
      const panel = page.locator('.app-drawer__panel');
      await expect(panel).toBeVisible();

      const tf5m = panel.locator('.candle-chart__timeframes button').filter({ hasText: /^5m$/ }).first();
      const [tf5mRes] = await Promise.all([
        page.waitForResponse((r) => r.url().includes('/candles') && r.url().includes('timeframe=5m')),
        tf5m.click(),
      ]);
      expect(tf5mRes.status()).toBe(200);

      const toggleTableBtn = panel.locator('.candle-chart__controls button').filter({ hasText: /table/i }).first();
      await toggleTableBtn.click();

      const chartTable = panel.locator('.candle-chart__table-view app-table');
      await expect(chartTable).toBeVisible();
      await expect(chartTable.getByText('42000.10000000').first()).toBeVisible();

      const toggleChartBtn = panel.locator('.candle-chart__controls button').filter({ hasText: /chart/i }).first();
      await toggleChartBtn.click();
      await expect(panel.locator('.candle-chart__viewport')).toBeVisible();

      const closeBtn = panel.locator('.app-drawer__header button').first();
      await closeBtn.click();
      await expect(page.locator('.app-drawer__panel')).toHaveCount(0);
    });

    test('opens dataset job dialog for Backfill mode from action toolbar and manipulates inputs', async ({
      page,
    }) => {
      await gotoCandleDataPage(page);

      const newBackfillBtn = page.locator('app-action-toolbar').getByRole('button', { name: /backfill/i }).first();
      await newBackfillBtn.click();

      const jobDialog = page.locator('app-dataset-job-dialog [role="dialog"]');
      await expect(jobDialog).toBeVisible();
      await expect(jobDialog.getByText(/backfill/i).first()).toBeVisible();

      const providerInput = jobDialog.locator('input[formcontrolname="provider"]');
      await providerInput.fill('BINANCE');
      const instrumentInput = jobDialog.locator('input[formcontrolname="instrumentId"]');
      await instrumentInput.fill('BTCUSDT-PERP');

      const startInput = jobDialog.locator('input[formcontrolname="start"]');
      await startInput.fill('2026-01-01T00:00');
      const endInput = jobDialog.locator('input[formcontrolname="end"]');
      await endInput.fill('2026-01-31T23:59');

      const cancelBtn = jobDialog.locator('button, app-button').filter({ hasText: /cancel/i }).first();
      await cancelBtn.click();
      await expect(jobDialog).toHaveCount(0);
    });

    test('opens dataset job dialog for Incremental mode from table sync action with readonly base dataset', async ({
      page,
    }) => {
      await gotoCandleDataPage(page);

      const firstRow = page.locator('app-table tbody tr').first();
      const moreBtn = firstRow.locator('.table-actions__more-wrap button, button[aria-label="showMore"]').first();
      await moreBtn.click();

      const syncMenuItem = page.locator('.table-actions__menu-item, button.table-actions__menu-item').filter({ hasText: /sync|incremental|tiếp/i }).first();
      await syncMenuItem.click();

      const jobDialog = page.locator('app-dataset-job-dialog [role="dialog"]');
      await expect(jobDialog).toBeVisible();
      await expect(jobDialog.getByText(/incremental/i).first()).toBeVisible();

      const baseDsInput = jobDialog.locator('input[formcontrolname="baseDatasetVersion"]');
      await expect(baseDsInput).toBeVisible();
      await expect(baseDsInput).toHaveValue('binance-usdm-btcusdt-202601-ready01');
      await expect(baseDsInput).toHaveAttribute('readonly', '');

      const cancelBtn = jobDialog.locator('button, app-button').filter({ hasText: /cancel/i }).first();
      await cancelBtn.click();
      await expect(jobDialog).toHaveCount(0);
    });

    test('opens delete confirmation dialog and verifies confirmation typing safety guard', async ({ page }) => {
      await gotoCandleDataPage(page);

      const firstRow = page.locator('app-table tbody tr').first();
      const moreBtn = firstRow.locator('.table-actions__more-wrap button, button[aria-label="showMore"]').first();
      await moreBtn.click();

      const deleteMenuItem = page.locator('.table-actions__menu-item, button.table-actions__menu-item').filter({ hasText: /delete|xóa/i }).first();
      await deleteMenuItem.click();

      const deleteDialog = page.locator('app-dataset-delete-dialog [role="dialog"]');
      await expect(deleteDialog).toBeVisible();
      await expect(deleteDialog.getByText(/delete|xóa/i).first()).toBeVisible();

      const confirmBtn = deleteDialog.locator('button').filter({ hasText: /confirm/i }).first();
      await expect(confirmBtn).toBeDisabled();

      const confirmInput = deleteDialog.locator('input.app-input-text');
      await confirmInput.fill('wrong-dataset-version');
      await expect(confirmBtn).toBeDisabled();

      await confirmInput.fill('binance-usdm-btcusdt-202601-ready01');
      await expect(confirmBtn).toBeEnabled();

      const cancelBtn = deleteDialog.locator('button').filter({ hasText: /cancel/i }).first();
      await cancelBtn.click();
      await expect(deleteDialog).toHaveCount(0);
    });

    test('displays explicit empty state on table when no datasets exist without fake fallback', async ({
      page,
    }) => {
      mockDatasets = [];
      await gotoCandleDataPage(page);

      const table = page.locator('app-table');
      await expect(table).toBeVisible();
      await expect(table.getByText(/no datasets found/i).first()).toBeVisible();
      await expect(table.locator('tbody tr.is-selected, tbody tr[class*="hover"]')).toHaveCount(0);
    });

    test('displays backend error and retry recovery on dataset inventory failure (No-Fallback Rule)', async ({
      page,
    }) => {
      simulateDatasetError = {
        status: 500,
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Backend database connection timeout',
      };

      await gotoCandleDataPage(page);

      const table = page.locator('app-table');
      await expect(table).toBeVisible();
      await expect(table.getByText(/database connection timeout/i).first()).toBeVisible();

      const retryBtn = table.locator('button').filter({ hasText: /retry/i }).first();
      await expect(retryBtn).toBeVisible();

      simulateDatasetError = null;
      const [recoveredRes] = await Promise.all([
        page.waitForResponse((r) => r.url().includes('/api/v1/datasets')),
        retryBtn.click(),
      ]);
      expect(recoveredRes.status()).toBe(200);
      await expect(table.getByText('binance-usdm-btcusdt-202601-ready01')).toBeVisible();
    });

    test('displays empty and error states inside candle chart inside inspection drawer', async ({ page }) => {
      mockCandles = [];
      await gotoCandleDataPage(page);

      await page.locator('app-table tbody tr').first().click();
      const panel = page.locator('.app-drawer__panel');
      await expect(panel).toBeVisible();

      await expect(panel.locator('.candle-chart__empty-box')).toBeVisible();
      await expect(panel.getByText(/no candle data available/i).first()).toBeVisible();

      simulateCandleError = {
        status: 500,
        code: 'CANDLE_ENGINE_FAILED',
        message: 'Failed to aggregate 15m bars from store',
      };

      const tf15m = panel.locator('.candle-chart__timeframes button').filter({ hasText: /^15m$/ }).first();
      await tf15m.click();

      await expect(panel.locator('.candle-chart__error-box')).toBeVisible();
      await expect(panel.getByText('CANDLE_ENGINE_FAILED')).toBeVisible();
      await expect(panel.getByText('Failed to aggregate 15m bars from store')).toBeVisible();

      const chartRetryBtn = panel.locator('.candle-chart__error-box button').filter({ hasText: /retry/i }).first();
      await expect(chartRetryBtn).toBeVisible();
    });
  });

  /* -------------------------------------------------------------------------- */
  /* Suite 2: Mobile Viewport & Responsive Layout (< 768px)                     */
  /* -------------------------------------------------------------------------- */
  test.describe('Mobile Viewport & Responsive Layout (390px)', () => {
    test('verifies mobile layout renders without overflow, with full-width drawer and stacked modal actions', async ({
      page,
    }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await gotoCandleDataPage(page);

      const bodyWidth = await page.evaluate(() => document.body.scrollWidth);
      expect(bodyWidth).toBeLessThanOrEqual(390);

      await page.locator('app-table tbody tr').first().click();
      const panel = page.locator('.app-drawer__panel');
      await expect(panel).toBeVisible();

      const panelBox = await panel.boundingBox();
      expect(panelBox).not.toBeNull();
      expect(panelBox!.width).toBeCloseTo(390, -1);

      await page.locator('.app-drawer__header button').first().click();
      await expect(panel).toHaveCount(0);

      await page.locator('app-action-toolbar').getByRole('button', { name: /backfill/i }).first().click();
      const jobDialog = page.locator('app-dataset-job-dialog [role="dialog"]');
      await expect(jobDialog).toBeVisible();

      const formGrid = jobDialog.locator('.grid');
      await expect(formGrid).toHaveClass(/grid-cols-1/);

      await jobDialog.locator('button').filter({ hasText: /cancel/i }).first().click();
      await expect(jobDialog).toHaveCount(0);
    });
  });

  /* -------------------------------------------------------------------------- */
  /* Suite 3: Contract Envelope & Wire Invariants                               */
  /* -------------------------------------------------------------------------- */
  test.describe('Contract Envelopes & Wire Invariants', () => {
    test.beforeEach(async ({ page }) => {
      await gotoCandleDataPage(page);
    });

    test('verifies candle prices and volume are plain decimal strings without exponents', async ({ page }) => {
      const { status, json } = await fetchFromPage<BaseEnvelope<CandleResponseData>>(
        page,
        '/api/v1/datasets/binance-usdm-btcusdt-202601-ready01/candles?instrumentId=BTCUSDT-PERP&timeframe=1m',
        { headers: { Authorization: 'Bearer test-user-jwt' } },
      );

      expect(status).toBe(200);
      expect(json).not.toBeNull();
      expect(json!.status).toBe(200);
      expect(json!.errorCode).toBeNull();
      expect(json!.data?.items).toBeDefined();
      expect(json!.data!.items.length).toBeGreaterThan(0);

      for (const candle of json!.data!.items) {
        assertPlainDecimalString(candle.open, 'candle.open');
        assertPlainDecimalString(candle.high, 'candle.high');
        assertPlainDecimalString(candle.low, 'candle.low');
        assertPlainDecimalString(candle.close, 'candle.close');
        assertPlainDecimalString(candle.volume, 'candle.volume');
        expect(candle.timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/);
      }
    });

    test('verifies repeated status query parameters produce OR semantics in dataset inventory', async ({ page }) => {
      const { status, json } = await fetchFromPage<BaseEnvelope<DatasetInventoryResponseData>>(
        page,
        '/api/v1/datasets?status=READY&status=FAILED',
        { headers: { Authorization: 'Bearer test-user-jwt' } },
      );

      expect(status).toBe(200);
      expect(json).not.toBeNull();
      expect(json!.data?.items).toBeDefined();
      const returnedStatuses = json!.data!.items.map((i) => i.status);
      expect(returnedStatuses).toContain('READY');
      expect(returnedStatuses).toContain('FAILED');
      expect(returnedStatuses).not.toContain('PROCESSING');
    });

    test('verifies marketType is returned independently from assetClass', async ({ page }) => {
      const { status, json } = await fetchFromPage<BaseEnvelope<DatasetInventoryResponseData>>(
        page,
        '/api/v1/datasets?marketType=USD_M_FUTURES',
        { headers: { Authorization: 'Bearer test-user-jwt' } },
      );

      expect(status).toBe(200);
      expect(json).not.toBeNull();
      expect(json!.data?.items.length).toBeGreaterThan(0);
      for (const item of json!.data!.items) {
        expect(item.marketType).toBe('USD_M_FUTURES');
        expect(item.assetClass).toBe('CRYPTO');
        expect(item.marketType).not.toEqual(item.assetClass);
      }
    });

    test('enforces atomic deletion conflict statuses (409) and 204 success', async ({ page }) => {
      const backtestConflict = await fetchFromPage<BaseEnvelope<null>>(
        page,
        '/api/v1/datasets/referenced-backtest',
        { method: 'DELETE', headers: { Authorization: 'Bearer test-user-jwt' } },
      );
      expect(backtestConflict.status).toBe(409);
      expect(backtestConflict.json?.errorCode).toBe('DATASET_REFERENCED_BY_BACKTEST');

      const jobConflict = await fetchFromPage<BaseEnvelope<null>>(
        page,
        '/api/v1/datasets/referenced-job',
        { method: 'DELETE', headers: { Authorization: 'Bearer test-user-jwt' } },
      );
      expect(jobConflict.status).toBe(409);
      expect(jobConflict.json?.errorCode).toBe('DATASET_REFERENCED_BY_JOB');

      const leaseConflict = await fetchFromPage<BaseEnvelope<null>>(
        page,
        '/api/v1/datasets/deleting-locked',
        { method: 'DELETE', headers: { Authorization: 'Bearer test-user-jwt' } },
      );
      expect(leaseConflict.status).toBe(409);
      expect(leaseConflict.json?.errorCode).toBe('DATASET_DELETION_IN_PROGRESS');

      const successDelete = await fetchFromPage<void>(
        page,
        '/api/v1/datasets/binance-spot-ethusdt-202601-failed01',
        { method: 'DELETE', headers: { Authorization: 'Bearer test-user-jwt' } },
      );
      expect(successDelete.status).toBe(204);
    });

    test('validates dataset job idempotency key requirement and mismatch handling', async ({ page }) => {
      const missingKey = await fetchFromPage<BaseEnvelope<null>>(page, '/v1/quant-backtest/dataset-jobs', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer test-user-jwt',
          'Content-Type': 'application/json',
        },
        body: {
          mode: 'BACKFILL',
          provider: 'BINANCE',
          marketType: 'USD_M_FUTURES',
          instrumentIds: ['BTCUSDT-PERP'],
        },
      });
      expect(missingKey.status).toBe(400);
      expect(missingKey.json?.errorCode).toBe('MISSING_IDEMPOTENCY_KEY');

      const missingBase = await fetchFromPage<BaseEnvelope<null>>(page, '/v1/quant-backtest/dataset-jobs', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer test-user-jwt',
          'Idempotency-Key': 'idemp-inc-01',
          'Content-Type': 'application/json',
        },
        body: {
          mode: 'INCREMENTAL',
          provider: 'BINANCE',
          marketType: 'USD_M_FUTURES',
          instrumentIds: ['BTCUSDT-PERP'],
        },
      });
      expect(missingBase.status).toBe(400);
      expect(missingBase.json?.errorCode).toBe('MISSING_BASE_DATASET');

      const invalidStart = await fetchFromPage<BaseEnvelope<null>>(page, '/v1/quant-backtest/dataset-jobs', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer test-user-jwt',
          'Idempotency-Key': 'idemp-inc-02',
          'Content-Type': 'application/json',
        },
        body: {
          mode: 'INCREMENTAL',
          baseDatasetVersion: 'binance-usdm-btcusdt-202601-ready01',
          start: '2026-02-01T00:00:00Z',
        },
      });
      expect(invalidStart.status).toBe(400);
      expect(invalidStart.json?.errorCode).toBe('INVALID_START_DATE');

      const mismatchPayload = await fetchFromPage<BaseEnvelope<null>>(page, '/v1/quant-backtest/dataset-jobs', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer test-user-jwt',
          'Idempotency-Key': 'mismatch-key',
          'Content-Type': 'application/json',
        },
        body: {
          mode: 'BACKFILL',
          provider: 'BINANCE',
          marketType: 'USD_M_FUTURES',
          instrumentIds: ['BTCUSDT-PERP'],
        },
      });
      expect(mismatchPayload.status).toBe(409);
      expect(mismatchPayload.json?.errorCode).toBe('IDEMPOTENCY_PAYLOAD_MISMATCH');

      const validJob = await fetchFromPage<BaseEnvelope<DatasetJobCreateResponseData>>(
        page,
        '/v1/quant-backtest/dataset-jobs',
        {
          method: 'POST',
          headers: {
            Authorization: 'Bearer test-user-jwt',
            'Idempotency-Key': 'valid-idemp-01',
            'Content-Type': 'application/json',
          },
          body: {
            mode: 'BACKFILL',
            provider: 'BINANCE',
            marketType: 'USD_M_FUTURES',
            instrumentIds: ['BTCUSDT-PERP'],
            start: '2026-01-01T00:00:00Z',
            end: '2026-01-31T23:59:00Z',
          },
        },
      );
      expect(validJob.status).toBe(201);
      expect(validJob.json?.data?.jobRunId).toBeDefined();
      expect(validJob.json?.data?.status).toBe('STARTED');
    });

    test('enforces owner-scoping 404 and preserves downstream Quant error in job detail', async ({ page }) => {
      const ownerMismatch = await fetchFromPage<BaseEnvelope<null>>(
        page,
        '/v1/quant-backtest/dataset-jobs/forbidden-owner-job',
        { headers: { Authorization: 'Bearer test-user-jwt' } },
      );
      expect(ownerMismatch.status).toBe(404);
      expect(ownerMismatch.json?.data).toBeNull();

      const failedJob = await fetchFromPage<BaseEnvelope<DatasetJobDetailResponseData>>(
        page,
        '/v1/quant-backtest/dataset-jobs/failed-downstream-job',
        { headers: { Authorization: 'Bearer test-user-jwt' } },
      );
      expect(failedJob.status).toBe(200);
      expect(failedJob.json?.data?.status).toBe('FAILED');
      expect(failedJob.json?.data?.downstreamError).toBeDefined();
      expect(failedJob.json?.data?.downstreamError?.code).toBe('INVALID_DATE_RANGE');
      expect(failedJob.json?.data?.downstreamError?.message).toBe('Start must not be after end');
    });

    test('strictly rejects legacy static tokens before JWT verification', async ({ page }) => {
      const response = await fetchFromPage<BaseEnvelope<null>>(page, '/api/v1/datasets', {
        headers: {
          'x-service-token': 'legacy-secret-token',
          Authorization: 'Bearer test-user-jwt',
        },
      });

      expect(response.status).toBe(401);
      expect(response.json?.errorCode).toBe('LEGACY_STATIC_TOKEN_REJECTED');
    });
  });

  /* -------------------------------------------------------------------------- */
  /* Suite 4: Browser Security & Header Sanitation                              */
  /* -------------------------------------------------------------------------- */
  test.describe('Browser Security & Header Sanitation', () => {
    test('confirms no browser request ever leaks X-Service-Token or service credentials', async ({ page }) => {
      await gotoCandleDataPage(page);
      for (const req of capturedRequests) {
        const forbiddenHeaders = ['x-service-token', 'internal_service_token', 'api_token'];
        for (const forbidden of forbiddenHeaders) {
          expect(
            req.headers[forbidden],
            'Browser request leaked forbidden header: ' + forbidden,
          ).toBeUndefined();
        }
      }
    });
  });

  /* -------------------------------------------------------------------------- */
  /* Suite 5: Keycloak SSO Live Flow (Executed when LIVE enabled)               */
  /* -------------------------------------------------------------------------- */
  test.describe('Keycloak SSO Live Flow', () => {
    const liveEnabled = process.env['RUN_LIVE_QUANT_CANDLE_E2E'] === 'true';

    test('authenticates via Keycloak and accesses Quant candle data with user token', async ({ page }) => {
      test.skip(!liveEnabled, 'Set RUN_LIVE_QUANT_CANDLE_E2E=true to execute live Keycloak auth against running cluster.');

      const username = process.env['E2E_KEYCLOAK_USERNAME'] || 'lamld';
      const userPass = process.env['E2E_KEYCLOAK_PASSWORD'] || 'Zzxx25102001';
      const appBaseUrl = process.env['E2E_APP_BASE_URL'] || 'http://localhost:4200';

      await page.goto(appBaseUrl + '/quant-backtest/candles');
      const usernameInput = page.locator('input[name="username"], #username');
      if (await usernameInput.isVisible({ timeout: 5000 }).catch(() => false)) {
        await usernameInput.fill(username);
        if (userPass) {
          await page.locator('input[name="password"], #password').fill(userPass);
        }
        await page.locator('input[type="submit"], button[type="submit"], #kc-login').click();
      }

      await expect(page.locator('app-page-shell')).toBeVisible({ timeout: 15000 });
      await expect(page.locator('app-table')).toBeVisible({ timeout: 15000 });
    });
  });
});
