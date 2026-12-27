import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Star } from 'lucide-react';
import { api } from '@/services/api';
import { useTableStore } from '@/store/useTableStore';
import type { Order, Review } from '@/types';

export function ReviewsPage() {
  const queryClient = useQueryClient();
  const recentOrders = useTableStore((s) => s.recentOrders);

  const [selectedOrderId, setSelectedOrderId] = useState(recentOrders[0]?.orderId || '');
  const [selectedDishId, setSelectedDishId] = useState('');
  const [reviewerName, setReviewerName] = useState('');
  const [foodRating, setFoodRating] = useState(5);
  const [restaurantRating, setRestaurantRating] = useState(5);
  const [serviceRating, setServiceRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitMsg, setSubmitMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const { data: reviewData, isLoading } = useQuery({
    queryKey: ['public-reviews'],
    queryFn: () =>
      api.get<{
        reviews: Review[];
        summary: {
          totalReviews: number;
          averageRestaurantRating: number;
          averageServiceRating: number;
        };
      }>('/reviews'),
  });

  const selectedRef = recentOrders.find((r) => r.orderId === selectedOrderId);

  const { data: orderDetail } = useQuery({
    queryKey: ['review-order-detail', selectedRef?.orderId],
    queryFn: () =>
      api.get<Order>(
        `/orders/${selectedRef!.orderId}/track?accessToken=${encodeURIComponent(
          selectedRef!.orderAccessToken
        )}`
      ),
    enabled: Boolean(selectedRef),
  });

  const mutation = useMutation({
    mutationFn: () =>
      api.post<Review>('/reviews', {
        orderId: selectedRef!.orderId,
        orderAccessToken: selectedRef!.orderAccessToken,
        menuItemId: selectedDishId || null,
        reviewerName: reviewerName.trim(),
        foodRating,
        restaurantRating,
        serviceRating,
        comment: comment.trim(),
      }),
    onSuccess: () => {
      setSubmitMsg({ ok: true, text: 'Thank you! Your verified review has been published.' });
      setComment('');
      queryClient.invalidateQueries({ queryKey: ['public-reviews'] });
      queryClient.invalidateQueries({ queryKey: ['menu-items'] });
    },
    onError: (err) => {
      setSubmitMsg({
        ok: false,
        text: err instanceof Error ? err.message : 'Could not submit review.',
      });
    },
  });

  const reviews = reviewData?.reviews || [];
  const summary = reviewData?.summary;

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-earth/15 pb-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sage-dark">
            Verified Dining Feedback
          </p>
          <h1 className="mt-1 font-serif text-4xl font-bold text-ink">
            Food Ratings &amp; Guest Reviews
          </h1>
        </div>
        {summary && summary.totalReviews > 0 && (
          <div className="flex gap-5 rounded-lg border border-earth/15 bg-ivory-50 px-5 py-3 text-sm">
            <div>
              <span className="block text-xs text-ink-subtle">Kitchen &amp; Food</span>
              <span className="font-mono text-lg font-bold text-earth">
                {summary.averageRestaurantRating}/5
              </span>
            </div>
            <div>
              <span className="block text-xs text-ink-subtle">Table Service</span>
              <span className="font-mono text-lg font-bold text-earth">
                {summary.averageServiceRating}/5
              </span>
            </div>
            <div>
              <span className="block text-xs text-ink-subtle">Verified Reviews</span>
              <span className="font-mono text-lg font-bold text-earth">{summary.totalReviews}</span>
            </div>
          </div>
        )}
      </div>

      <div className="mt-10 grid gap-10 lg:grid-cols-5">
        {/* Verified Reviews List */}
        <div className="lg:col-span-3 space-y-4">
          <h2 className="font-serif text-2xl font-bold text-ink">Guest Reviews</h2>
          {isLoading ? (
            <p className="text-sm text-ink-muted">Loading reviews...</p>
          ) : reviews.length === 0 ? (
            <div className="rounded-xl border border-dashed border-earth/25 bg-ivory-50 p-8 text-center">
              <p className="font-serif text-lg text-ink">No verified guest reviews yet</p>
              <p className="mt-1 text-sm text-ink-muted">
                Only guests with a completed table order can submit a review, keeping every rating
                authentic.
              </p>
            </div>
          ) : (
            reviews.map((rev) => (
              <article
                key={rev._id}
                className="rounded-xl border border-earth/15 bg-ivory-50 p-5 shadow-card"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-serif text-lg font-semibold text-ink">
                      {rev.reviewerName}
                    </h3>
                    <p className="text-xs text-sage-dark inline-flex items-center gap-1">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Verified Table {rev.tableNumber} Order
                    </p>
                  </div>
                  <div className="flex items-center gap-3 font-mono text-xs font-semibold">
                    <span className="inline-flex items-center gap-1 rounded bg-amber-light px-2 py-1 text-earth-dark">
                      <Star className="h-3 w-3 fill-amber-gold text-amber-gold" /> Food:{' '}
                      {rev.foodRating}/5
                    </span>
                    <span className="rounded border border-earth/20 px-2 py-1 text-ink">
                      Service: {rev.serviceRating}/5
                    </span>
                  </div>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-ink-muted">{rev.comment}</p>
              </article>
            ))
          )}
        </div>

        {/* Verified Order Review Form */}
        <div className="lg:col-span-2">
          <div className="rounded-xl border border-earth/20 bg-ivory-50 p-6 shadow-card">
            <h2 className="font-serif text-xl font-bold text-ink">Submit Verified Review</h2>
            <p className="mt-1 text-xs text-ink-muted">
              Available once your table order reaches <strong>Completed</strong> status.
            </p>

            {recentOrders.length === 0 ? (
              <div className="mt-5 rounded-md border border-earth/15 bg-ivory p-4 text-sm text-ink-muted">
                Place and complete a table order first to unlock verified review submission on this
                device.
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setSubmitMsg(null);
                  mutation.mutate();
                }}
                className="mt-5 space-y-4"
              >
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-earth">
                    Select Order
                  </label>
                  <select
                    value={selectedOrderId}
                    onChange={(e) => {
                      setSelectedOrderId(e.target.value);
                      setSelectedDishId('');
                    }}
                    className="mt-1 w-full rounded-md border border-earth/20 bg-ivory px-3 py-2 text-sm"
                  >
                    {recentOrders.map((ref) => (
                      <option key={ref.orderId} value={ref.orderId}>
                        {ref.orderNumber} (Table {ref.tableNumber})
                      </option>
                    ))}
                  </select>
                </div>

                {orderDetail && (
                  <p className="text-xs text-ink-muted">
                    Order Status: <strong>{orderDetail.status}</strong>
                  </p>
                )}

                {orderDetail && orderDetail.items.length > 0 && (
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-earth">
                      Dish to Rate (Optional)
                    </label>
                    <select
                      value={selectedDishId}
                      onChange={(e) => setSelectedDishId(e.target.value)}
                      className="mt-1 w-full rounded-md border border-earth/20 bg-ivory px-3 py-2 text-sm"
                    >
                      <option value="">Overall Dining Experience</option>
                      {orderDetail.items.map((it) => (
                        <option key={it.menuItemId} value={it.menuItemId}>
                          {it.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-earth">
                    Your Name
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={reviewerName}
                    onChange={(e) => setReviewerName(e.target.value)}
                    placeholder="Guest name"
                    className="mt-1 w-full rounded-md border border-earth/20 bg-ivory px-3 py-2 text-sm"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-earth">Food (1-5)</label>
                    <input
                      type="number"
                      min={1}
                      max={5}
                      value={foodRating}
                      onChange={(e) => setFoodRating(Number(e.target.value))}
                      className="mt-1 w-full rounded-md border border-earth/20 bg-ivory px-2.5 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-earth">
                      Ambiance (1-5)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={5}
                      value={restaurantRating}
                      onChange={(e) => setRestaurantRating(Number(e.target.value))}
                      className="mt-1 w-full rounded-md border border-earth/20 bg-ivory px-2.5 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-earth">
                      Service (1-5)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={5}
                      value={serviceRating}
                      onChange={(e) => setServiceRating(Number(e.target.value))}
                      className="mt-1 w-full rounded-md border border-earth/20 bg-ivory px-2.5 py-1.5 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-earth">
                    Written Feedback
                  </label>
                  <textarea
                    rows={3}
                    required
                    minLength={5}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Share your honest thoughts on flavor, spice balance, and service..."
                    className="mt-1 w-full rounded-md border border-earth/20 bg-ivory p-3 text-sm"
                  />
                </div>

                {submitMsg && (
                  <p
                    className={`rounded-md p-2.5 text-xs ${
                      submitMsg.ok
                        ? 'bg-sage-light text-sage-dark'
                        : 'bg-red-50 text-red-800 border border-red-200'
                    }`}
                  >
                    {submitMsg.text}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={mutation.isPending || orderDetail?.status !== 'Completed'}
                  className="w-full rounded-md bg-earth py-2.5 text-sm font-semibold text-ivory hover:bg-earth-dark disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {mutation.isPending ? 'Submitting...' : 'Publish Verified Review'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
