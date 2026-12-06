/**
 * The event's check-in code, big enough to read out at the door, and "New code" for when it has leaked (say, a
 * photo of the slide posted online). A new code turns the old one and its QR code off at once, so it asks first.
 */
import { RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { useNewCheckinCode } from '../../hooks/useCheckin';
import { messageFor } from '../../lib/server/errors';
import { Button } from '../ui/Button';
import { ConfirmDialog } from '../ui/ConfirmDialog';

type CheckinCodeRowProps = {
  eventId: string;
  /** Null until check-in is first turned on, which makes one. */
  code: string | null;
};

export function CheckinCodeRow({ eventId, code }: CheckinCodeRowProps) {
  const [asking, setAsking] = useState(false);
  const newCode = useNewCheckinCode(eventId);

  if (code === null) {
    return <p className="text-sm text-muted">Turn check-in on to get a code.</p>;
  }

  return (
    <div className="flex items-center gap-3">
      <p className="flex items-baseline gap-3">
        <span className="font-display text-base font-bold text-muted">Code</span>
        <span className="font-display text-3xl font-extrabold tracking-widest text-yellow">{code}</span>
      </p>
      <Button
        variant="quiet"
        size="small"
        className="ml-auto"
        icon={<RefreshCw aria-hidden="true" className="size-4" />}
        onClick={() => {
          newCode.reset();
          setAsking(true);
        }}
      >
        New code
      </Button>
      {asking && (
        <ConfirmDialog
          kind="replace"
          question="Make a new code?"
          detail={`${code} and the QR code on the slides stop working straight away.`}
          confirmLabel="Make a new code"
          pendingLabel="Making…"
          pending={newCode.isPending}
          error={newCode.isError ? messageFor(newCode.error) : null}
          onConfirm={() => newCode.mutate(undefined, { onSuccess: () => setAsking(false) })}
          onCancel={() => setAsking(false)}
        />
      )}
    </div>
  );
}
