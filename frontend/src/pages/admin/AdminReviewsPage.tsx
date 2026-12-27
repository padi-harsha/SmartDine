import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, EyeOff, Star } from 'lucide-react';
import { api } from '@/services/api';
import type { Review } from '@/types';

export function AdminReviewsPage() {
  const queryClient = useQueryClient();

  const { data: reviews = [], isLoading } = useQuery({
    queryKey: ['admin-reviews'],
    queryFn: () => api.get<Review[]>('/admin/reviews'),
  });

  const moderateMut = useMutation({
    mutationFn: ({ id, isModeratedHidden }: { id: string; isModeratedHidden: boolean }) =>
      api.patch(`/admin/reviews/${id}/moderate`, { isModeratedHidden }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-reviews'] });
      queryClient.invalidateQueries({ queryKey: ['public-reviews'] });
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-bold text-ink">Reviews &amp; Ratings Moderation</h1>
        <p className="mt-1 text-sm text-ink-muted">
          Only verified completed-order reviews appear here. Moderate visibility without altering
          authentic scores.
        </p>
      </div>

      {isLoading ? (
        <p className="text-sm text-ink-muted">Loading reviews...</p>
      ) : reviews.length === 0 ? (
        <div className="rounded-xl border border-dashed border-earth/25 bg-ivory-50 p-10 text-center text-sm text-ink-muted">
          No customer reviews submitted yet.
        </div>
      ) : (
        <div className="space-y-3">
          {reviews.map((rev) => (
            <div
              key={rev._id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-earth/15 bg-ivory-50 p-5 shadow-card"
            >
              <div className="max-w-2xl">
                <div className="flex items-center gap-3">
                  <span className="font-semibold text-ink">{rev.reviewerName}</span>
                  <span className="text-xs text-ink-subtle">Table {rev.tableNumber}</span>
                  <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-amber-dark">
                    <Star className="h-3.5 w-3.5 fill-amber-gold text-amber-gold" /> Food{' '}
                    {rev.foodRating}/5
                  </span>
                </div>
                <p className="mt-2 text-sm text-ink-muted">{rev.comment}</p>
              </div>

              <button
                type="button"
                onClick={() =>
                  moderateMut.mutate({
                    id: rev._id,
                    isModeratedHidden: !rev.isModeratedHidden,
                  })
                }
                className={`inline-flex items-center gap-1.5 rounded-md border px-3.5 py-2 text-xs font-semibold ${
                  rev.isModeratedHidden
                    ? 'border-sage-dark text-sage-dark'
                    : 'border-earth/30 text-earth'
                }`}
              >
                {rev.isModeratedHidden ? (
                  <>
                    <Eye className="h-3.5 w-3.5" /> Restore Publicly
                  </>
                ) : (
                  <>
                    <EyeOff className="h-3.5 w-3.5" /> Hide Review
                  </>
                )}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
