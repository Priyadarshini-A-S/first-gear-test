// services/payments/providers.js
// Payment-provider abstraction.
//
//   RAZORPAY     real gateway (use rzp_test_* keys for test mode). Enabled when
//                RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET are set.
//   DEV_SANDBOX  clearly-labelled development mode used ONLY when Razorpay keys
//                are missing, PAYMENT_DEV_MODE=true and NODE_ENV != production.
//                The browser never decides the outcome by itself: the sandbox
//                signs a server-side token that the verify step checks, exactly
//                like a gateway signature.
//   OFFLINE      cash / card swipe / UPI recorded at the front desk by staff.
//
// Online success is only ever recorded after the backend verifies a signature
// (checkout callback or webhook).

const crypto = require('crypto');
const logger = require('../../lib/logger');

const RAZORPAY_API = process.env.RAZORPAY_API_BASE || 'https://api.razorpay.com/v1';

function razorpayConfigured() {
  return Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
}

function devSandboxEnabled() {
  return (
    !razorpayConfigured() &&
    String(process.env.PAYMENT_DEV_MODE || '').toLowerCase() === 'true' &&
    process.env.NODE_ENV !== 'production'
  );
}

function activeOnlineProvider() {
  if (razorpayConfigured()) return 'RAZORPAY';
  if (devSandboxEnabled()) return 'DEV_SANDBOX';
  return null;
}

function safeEqualHex(a, b) {
  const ab = Buffer.from(String(a || ''), 'utf8');
  const bb = Buffer.from(String(b || ''), 'utf8');
  return ab.length === bb.length && crypto.timingSafeEqual(ab, bb);
}

function hmac(secret, data) {
  return crypto.createHmac('sha256', secret).update(data).digest('hex');
}

// ------------------------------- Razorpay ----------------------------------
async function razorpayRequest(method, path, body) {
  const auth = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString('base64');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(`${RAZORPAY_API}${path}`, {
      method,
      headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      const message = json?.error?.description || `Razorpay request failed (${res.status})`;
      logger.warn('Razorpay API error', { path, status: res.status, message });
      const err = new Error(`Payment gateway error: ${message}`);
      err.statusCode = 502;
      throw err;
    }
    return json;
  } catch (err) {
    if (err.name === 'AbortError') {
      const e = new Error('The payment gateway did not respond in time. Please try again.');
      e.statusCode = 504;
      throw e;
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

const razorpay = {
  name: 'RAZORPAY',
  async createOrder({ amountPaise, receipt, notes }) {
    const order = await razorpayRequest('POST', '/orders', {
      amount: amountPaise,
      currency: 'INR',
      receipt,
      notes,
    });
    return { providerOrderId: order.id, checkout: { keyId: process.env.RAZORPAY_KEY_ID, orderId: order.id } };
  },
  verifyCheckoutSignature({ providerOrderId, providerPaymentId, signature }) {
    const expected = hmac(process.env.RAZORPAY_KEY_SECRET, `${providerOrderId}|${providerPaymentId}`);
    return safeEqualHex(expected, signature);
  },
  async fetchPayment(providerPaymentId) {
    return razorpayRequest('GET', `/payments/${encodeURIComponent(providerPaymentId)}`);
  },
  verifyWebhookSignature(rawBody, signature) {
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
    if (!secret) return false;
    return safeEqualHex(hmac(secret, rawBody), signature);
  },
  async refund({ providerPaymentId, amountPaise, notes }) {
    const refund = await razorpayRequest('POST', `/payments/${encodeURIComponent(providerPaymentId)}/refund`, {
      amount: amountPaise,
      notes,
    });
    return { providerRefundId: refund.id };
  },
};

// ------------------------------- Dev sandbox -------------------------------
function sandboxSecret() {
  // Derived from the JWT secret so no extra configuration is needed locally.
  return hmac(String(process.env.JWT_SECRET || 'firstgear-dev'), 'firstgear-dev-payment-sandbox');
}

const devSandbox = {
  name: 'DEV_SANDBOX',
  async createOrder({ receipt }) {
    const providerOrderId = `devorder_${crypto.randomBytes(9).toString('hex')}`;
    return { providerOrderId, checkout: { orderId: providerOrderId, sandbox: true, receipt } };
  },
  /** Simulates the gateway: produces a payment id + signature for the chosen outcome. */
  simulate(providerOrderId) {
    const providerPaymentId = `devpay_${crypto.randomBytes(9).toString('hex')}`;
    const signature = hmac(sandboxSecret(), `${providerOrderId}|${providerPaymentId}`);
    return { providerPaymentId, signature };
  },
  verifyCheckoutSignature({ providerOrderId, providerPaymentId, signature }) {
    return safeEqualHex(hmac(sandboxSecret(), `${providerOrderId}|${providerPaymentId}`), signature);
  },
};

function getProvider(name) {
  if (name === 'RAZORPAY') return razorpay;
  if (name === 'DEV_SANDBOX') return devSandbox;
  return null;
}

module.exports = {
  activeOnlineProvider,
  razorpayConfigured,
  devSandboxEnabled,
  getProvider,
  razorpay,
  devSandbox,
};
