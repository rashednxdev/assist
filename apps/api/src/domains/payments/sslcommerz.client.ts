import { env } from '../../config/env.js';
import { AppError } from '../../shared/errors/AppError.js';

const SANDBOX_BASE = 'https://sandbox.sslcommerz.com';
const LIVE_BASE = 'https://securepay.sslcommerz.com';
const TIMEOUT_MS = 25_000;

export type GatewayPayload = Record<string, unknown>;

export function sslcommerzIsLive(): boolean {
  return env.SSLCOMMERZ_IS_LIVE === 'true';
}

export function sslcommerzConfigured(): boolean {
  return Boolean(env.SSLCOMMERZ_STORE_ID && env.SSLCOMMERZ_STORE_PASSWD);
}

function baseUrl(): string {
  return sslcommerzIsLive() ? LIVE_BASE : SANDBOX_BASE;
}

function credentials(): { store_id: string; store_passwd: string } {
  if (!env.SSLCOMMERZ_STORE_ID || !env.SSLCOMMERZ_STORE_PASSWD) {
    throw new AppError(503, 'PAYMENTS_UNAVAILABLE', 'Online payment is not configured yet. Please try again later.');
  }
  return { store_id: env.SSLCOMMERZ_STORE_ID, store_passwd: env.SSLCOMMERZ_STORE_PASSWD };
}

export function sslcommerzCallbackUrls(): { success_url: string; fail_url: string; cancel_url: string; ipn_url: string } {
  const root = `${env.API_PUBLIC_URL.replace(/\/+$/, '')}/api/v1/payments/sslcommerz`;
  return {
    success_url: env.SSLCOMMERZ_SUCCESS_URL ?? `${root}/success`,
    fail_url: env.SSLCOMMERZ_FAIL_URL ?? `${root}/fail`,
    cancel_url: env.SSLCOMMERZ_CANCEL_URL ?? `${root}/cancel`,
    ipn_url: env.SSLCOMMERZ_IPN_URL ?? `${root}/ipn`,
  };
}

async function readJson(res: Response, what: string): Promise<GatewayPayload> {
  const text = await res.text();
  try {
    return JSON.parse(text) as GatewayPayload;
  } catch {
    throw new AppError(502, 'GATEWAY_ERROR', `SSLCommerz ${what} returned an unreadable response (HTTP ${res.status}).`);
  }
}

interface GatewayRequest {
  method: 'GET' | 'POST';
  body?: string;
  headers?: Record<string, string>;
}

async function gatewayFetch(url: string, init: GatewayRequest, what: string): Promise<GatewayPayload> {
  let res: Response;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    res = await Promise.race([
      fetch(url, init),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('timeout')), TIMEOUT_MS);
      }),
    ]);
  } catch {
    throw new AppError(502, 'GATEWAY_UNREACHABLE', `Could not reach SSLCommerz (${what}). Please try again.`);
  } finally {
    clearTimeout(timer);
  }
  return readJson(res, what);
}

export interface SessionParams {
  total_amount: number;
  tran_id: string;
  product_name: string;
  product_category: string;
  cus_name: string;
  cus_email: string;
  cus_phone: string;
  value_a?: string;
  value_b?: string;
}

/** Creates a hosted checkout session (`gwprocess/v4/api.php`). */
export async function createSession(params: SessionParams): Promise<GatewayPayload> {
  // Round to 2 dp so merchant min/max and fee checks see a clean amount.
  const amount = (Math.round(params.total_amount * 100) / 100).toFixed(2);
  const form = new URLSearchParams({
    ...credentials(),
    ...sslcommerzCallbackUrls(),
    total_amount: amount,
    currency: 'BDT',
    tran_id: params.tran_id,
    product_name: params.product_name.slice(0, 250),
    product_category: params.product_category,
    product_profile: 'non-physical-goods',
    // Explicit zero fees — merchant "convenience fee" / amount rules reject mismatched totals.
    product_amount: amount,
    vat: '0.00',
    discount_amount: '0.00',
    convenience_fee: '0.00',
    emi_option: '0',
    num_of_item: '1',
    shipping_method: 'NO',
    cus_name: params.cus_name.slice(0, 50) || 'ProAssist User',
    cus_email: params.cus_email || 'noreply@proassistbd.com',
    cus_phone: params.cus_phone || '01700000000',
    cus_add1: 'Dhaka',
    cus_city: 'Dhaka',
    cus_postcode: '1000',
    cus_country: 'Bangladesh',
    ...(params.value_a ? { value_a: params.value_a } : {}),
    ...(params.value_b ? { value_b: params.value_b } : {}),
  });
  return gatewayFetch(
    `${baseUrl()}/gwprocess/v4/api.php`,
    { method: 'POST', body: form.toString(), headers: { 'Content-Type': 'application/x-www-form-urlencoded' } },
    'session',
  );
}

/** Order Validation API — the only proof of payment we trust. */
export async function validatePayment(valId: string): Promise<GatewayPayload> {
  const q = new URLSearchParams({ val_id: valId, ...credentials(), v: '1', format: 'json' });
  return gatewayFetch(`${baseUrl()}/validator/api/validationserverAPI.php?${q}`, { method: 'GET' }, 'validation');
}

/** Transaction query by our tran_id; used to reconcile when the browser never came back. */
export async function queryByTranId(tranId: string): Promise<GatewayPayload> {
  const q = new URLSearchParams({ tran_id: tranId, ...credentials(), v: '3', format: 'json' });
  return gatewayFetch(`${baseUrl()}/validator/api/merchantTransIDvalidationAPI.php?${q}`, { method: 'GET' }, 'transaction query');
}
