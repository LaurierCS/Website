/** A guest's headshot pasted on like a small print, or their initial when there isn't one. */
export function GuestHeadshot({ url, name }: { url: string | null; name: string }) {
  const shape = 'relative size-14 shrink-0 rounded-md border-3 border-white shadow-(--shadow-cutout) sm:size-16';
  if (url) return <img src={url} alt="" className={`${shape} object-cover`} />;
  return (
    <span aria-hidden="true" className={`${shape} grid place-items-center bg-pink font-display text-2xl font-extrabold text-ink`}>
      {name.charAt(0)}
    </span>
  );
}
