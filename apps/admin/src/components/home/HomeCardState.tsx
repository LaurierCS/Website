/**
 * What a Home page card shows before its data is ready: a pulsing placeholder the card's size while it loads, or
 * why it couldn't load with a way to try again. Each card loads on its own, so one failing leaves the rest working.
 */
import { RotateCw } from 'lucide-react';
import { Button } from '../ui/Button';

export function HomeCardLoading({ label }: { label: string }) {
  return <div role="status" aria-label={label} className="h-80 animate-pulse rounded-card bg-slate motion-reduce:animate-none" />;
}

type HomeCardFailedProps = {
  title: string;
  /** Why, from `messageFor`. */
  message: string;
  onRetry: () => void;
};

export function HomeCardFailed({ title, message, onRetry }: HomeCardFailedProps) {
  return (
    <section
      role="alert"
      aria-label={title}
      className="grid content-start justify-items-start gap-3 rounded-card border-2 border-dashed border-danger-soft bg-slate px-5 py-5 sm:px-7 sm:py-6.5"
    >
      <h2 className="text-2xl font-extrabold">{title}</h2>
      <p className="text-text-2">{message}</p>
      <Button
        variant="quiet"
        size="small"
        icon={<RotateCw aria-hidden="true" className="size-4" strokeWidth={2.5} />}
        onClick={onRetry}
      >
        Try again
      </Button>
    </section>
  );
}
