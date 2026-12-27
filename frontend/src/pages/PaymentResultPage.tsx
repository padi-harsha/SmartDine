import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, Clock, RefreshCw, XCircle } from 'lucide-react';
import { api } from '@/services/api';
import type { Order, PaymentRecord } from '@/types';
import { formatCurrency } from '@/utils/format';

export function PaymentResultPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const orderId = params.get('orderId');
  const accessToken = params.get('token');
  const [retryErr, setRetryErr] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['payment-receipt', orderId, accessToken],
    queryFn: () =>
      api.get<{ order: Order; payments: PaymentRecord[] }>(
        `/payments/receipt/${orderId}?accessToken=${encodeURIComponent(accessToken || '')}`
      ),
    enabled: Boolean(orderId && accessToken),
  });

  const { data: payConfig } = useQuery({
    queryKey: ['payment-config'],
    queryFn: () => api.get<{ razorpayConfigured: boolean; currencySymbol: string }>('/payments/config'),
  });

  if (!orderId || !accessToken) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="font-serif text-3xl font-bold text-ink">Missing Payment Reference</h1>
        <Link to="/menu" className="mt-4 inline-block text-sm font-semibold text-earth">
          Return to Menu
        </Link>
      </div>
    );
  }

  if (isLoading || !data) {
    return <div className="mx-auto max-w-2xl px-4 py-16 text-center text-sm">Loading receipt...</div>;
  }

  const { order, payments } = data;
  const currency = payConfig?.currencySymbol || '₹';

  const handleRetryOnline = async () => {
    if (!payConfig?.razorpayConfigured || !window.Razorpay) {
      setRetryErr('Online payment gateway is unavailable. Please settle at the counter.');
      return;
    }
    setRetrying(true);
    setRetryErr(null);
    try {
      const rzpOrder = await api.post<{
        razorpayOrderId: string;
        amount: number;
        currency: string;
        keyId: string;
      }>('/payments/razorpay/create-order', {
        orderId: order._id,
        orderAccessToken: accessToken,
      });

      const rzp = new window.Razorpay({
        key: rzpOrder.keyId,
        amount: rzpOrder.amount,
        currency: rzpOrder.currency,
        name: 'SmartDine',
        description: `Retry Payment - ${order.orderNumber}`,
        order_id: rzpOrder.razorpayOrderId,
        handler: async (resp: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          await api.post('/payments/razorpay/verify', {
            orderId: order._id,
            orderAccessToken: accessToken,
            razorpayOrderId: resp.razorpay_order_id,
            razorpayPaymentId: resp.razorpay_payment_id,
            razorpaySignature: resp.razorpay_signature,
          });
          await refetch();
        },
        theme: { color: '#5A3E2B' },
      });
      rzp.open();
    } catch (err) {
      setRetryErr(err instanceof Error ? err.message : 'Retry failed');
    } finally {
      setRetrying(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-12">
      <div className="rounded-xl border border-earth/20 bg-ivory-50 p-8 shadow-editorial text-center">
        {order.paymentStatus === 'paid' ? (
          <CheckCircle2 className="mx-auto h-12 w-12 text-sage-dark" />
        ) : order.paymentStatus === 'failed' ? (
          <XCircle className="mx-auto h-12 w-12 text-red-700" />
        ) : (
          <Clock className="mx-auto h-12 w-12 text-amber-dark" />
        )}

        <h1 className="mt-4 font-serif text-3xl font-bold text-ink">
          {order.paymentStatus === 'paid'
            ? 'Payment Verified'
            : order.paymentStatus === 'failed'
              ? 'Payment Not Completed'
              : 'Payment Pending at Counter'}
        </h1>

        <p className="mt-2 text-sm text-ink-muted">
          Order <strong className="font-mono">{order.orderNumber}</strong> • Table{' '}
          {order.tableNumber} • Total{' '}
          <strong className="font-mono text-earth">
            {formatCurrency(order.totalAmount, currency)}
          </strong>
        </p>

        {payments[0] && (
          <div className="mt-6 rounded-lg border border-earth/15 bg-ivory p-4 text-left text-xs space-y-1">
            <p>
              <strong>Receipt:</strong> <span className="font-mono">{payments[0].receiptNumber}</span>
            </p>
            <p>
              <strong>Method:</strong> {payments[0].method}
            </p>
            <p>
              <strong>Gateway Status:</strong> {payments[0].status}
            </p>
          </div>
        )}

        {retryErr && <p className="mt-4 text-xs text-red-700">{retryErr}</p>}

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          {order.paymentStatus === 'failed' && payConfig?.razorpayConfigured && (
            <button
              type="button"
              onClick={handleRetryOnline}
              disabled={retrying}
              className="inline-flex items-center gap-2 rounded-md bg-amber-gold px-5 py-2.5 text-sm font-semibold text-earth-dark hover:bg-amber-dark"
            >
              <RefreshCw className="h-4 w-4" /> Retry Online Payment
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              navigate(`/orders/${order._id}?token=${encodeURIComponent(accessToken)}`)
            }
            className="rounded-md bg-earth px-5 py-2.5 text-sm font-semibold text-ivory hover:bg-earth-dark"
          >
            Track Live Order Status
          </button>
        </div>
      </div>
    </div>
  );
}
