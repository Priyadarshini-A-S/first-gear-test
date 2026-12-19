// Online payment flow (UPI/card).
//
// 1. POST /payments/orders creates a PENDING payment + gateway order on the server.
// 2. The learner pays in Razorpay Checkout (or the labelled dev sandbox).
// 3. The gateway's signed response is sent to POST /payments/verify; ONLY the
//    server decides whether the payment is successful.
import { api, newIdempotencyKey } from './api';
import type { Checkout, Payment } from '../types/api';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void; on: (event: string, cb: (resp: { error?: { description?: string } }) => void) => void };
  }
}

const RAZORPAY_SCRIPT = 'https://checkout.razorpay.com/v1/checkout.js';

function loadRazorpay(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${RAZORPAY_SCRIPT}"]`);
    const script = existing || document.createElement('script');
    script.src = RAZORPAY_SCRIPT;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Could not load the Razorpay checkout. Check your internet connection.'));
    if (!existing) document.body.appendChild(script);
  });
}

export interface OrderResult {
  payment: Payment;
  checkout: Checkout;
}

export async function createOrder(enrollmentId: string, amount: number, method: 'UPI' | 'CARD'): Promise<OrderResult> {
  const res = await api.post<OrderResult>('/payments/orders', { enrollmentId, amount, method, idempotencyKey: newIdempotencyKey('order') });
  return res.data;
}

export async function verifyPayment(paymentId: string, providerOrderId: string, providerPaymentId: string, signature: string): Promise<{ payment: Payment; message?: string; pending: boolean }> {
  const res = await api.post<Payment>('/payments/verify', { paymentId, providerOrderId, providerPaymentId, signature });
  return { payment: res.data, message: res.message, pending: res.data.status === 'PENDING' };
}

export async function cancelOrder(paymentId: string, reason?: string): Promise<void> {
  await api.post(`/payments/${paymentId}/cancel`, { reason });
}

/** Opens Razorpay Checkout and resolves after the server has verified the result. */
export async function payWithRazorpay(order: OrderResult): Promise<{ payment: Payment; pending: boolean }> {
  await loadRazorpay();
  const { checkout, payment } = order;
  return new Promise((resolve, reject) => {
    let settled = false;
    const rzp = new window.Razorpay!({
      key: checkout.keyId,
      order_id: checkout.orderId,
      amount: checkout.amountPaise,
      currency: checkout.currency,
      name: checkout.name,
      description: checkout.description,
      prefill: checkout.prefill,
      config: { display: { preferences: { show_default_blocks: true } } },
      method: checkout.preferredMethod === 'card' ? { card: true, upi: true } : { upi: true, card: true },
      theme: { color: '#B46A72' },
      handler: async (resp: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => {
        settled = true;
        try {
          resolve(await verifyPayment(payment.id, resp.razorpay_order_id, resp.razorpay_payment_id, resp.razorpay_signature));
        } catch (err) {
          reject(err);
        }
      },
      modal: {
        ondismiss: async () => {
          if (settled) return;
          settled = true;
          await cancelOrder(payment.id, 'Checkout closed by the user.').catch(() => undefined);
          reject(new Error('Payment was cancelled. No money was taken.'));
        },
      },
    });
    rzp.on('payment.failed', (resp) => {
      // Razorpay lets the user retry inside the same checkout; the server records
      // the final outcome via verify or webhook, so we only surface the message here.
      console.warn('Razorpay payment attempt failed:', resp?.error?.description);
    });
    rzp.open();
  });
}

/** DEV_SANDBOX only: asks the server to simulate the gateway, then verifies like a real payment. */
export async function completeSandbox(order: OrderResult, outcome: 'success' | 'failure'): Promise<{ payment: Payment | null; pending: boolean }> {
  const res = await api.post<{ outcome: string; providerOrderId?: string; providerPaymentId?: string; signature?: string }>(
    `/payments/${order.payment.id}/dev-complete`,
    { outcome }
  );
  if (outcome === 'failure') return { payment: null, pending: false };
  const sim = res.data;
  return verifyPayment(order.payment.id, sim.providerOrderId!, sim.providerPaymentId!, sim.signature!);
}
