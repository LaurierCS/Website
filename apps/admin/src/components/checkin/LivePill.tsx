/** The small live indicator shared by the door list and feedback responses. */
export function LivePill({ label = 'live' }: { label?: string }) {
  return (
    <p className="inline-flex items-center gap-1.5 rounded-full bg-well px-2.5 py-1 font-display text-sm font-bold text-live">
      <span aria-hidden="true" className="size-1.5 rounded-full bg-live" />
      {label}
    </p>
  );
}
