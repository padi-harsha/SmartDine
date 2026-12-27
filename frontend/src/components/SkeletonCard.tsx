export function SkeletonCard() {
  return (
    <div className="animate-pulse overflow-hidden rounded-lg border border-earth/10 bg-ivory-50">
      <div className="aspect-[4/3] bg-ivory-200" />
      <div className="space-y-3 p-5">
        <div className="h-3 w-20 rounded bg-ivory-200" />
        <div className="h-5 w-3/4 rounded bg-ivory-200" />
        <div className="h-3 w-full rounded bg-ivory-200" />
        <div className="h-3 w-2/3 rounded bg-ivory-200" />
      </div>
    </div>
  );
}
