/**
 * An on/off switch, like showing a member on the site. The knob springs across and the words beside it say the
 * new state. Where flipping it saves straight away (a member's badge), `saving` makes it say "Saving…" and wait.
 * A switch whose state is already said nearby (check-in's status line) leaves the words off.
 */

/** The colour of a switch that is on. `live` is for something happening right now, like check-in being open. */
const TONES = {
  sky: 'border-sky bg-sky',
  live: 'border-live bg-live',
} as const;

type SwitchTone = keyof typeof TONES;

type SwitchProps = {
  checked: boolean;
  saving: boolean;
  /** What it switches, read out by screen readers, e.g. "Show Sam Rivera on the site". */
  label: string;
  /** The words shown beside it for the current state, e.g. "On the site" or "Hidden"; left off when not given. */
  stateText?: string;
  tone?: SwitchTone;
  /** Greyed out and can't be flipped, like check-in once its event has ended. */
  disabled?: boolean;
  onChange: (checked: boolean) => void;
};

export function Switch({ checked, saving, label, stateText, tone, disabled = false, onChange }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={saving || disabled}
      onClick={() => onChange(!checked)}
      className={`inline-flex min-h-11 items-center gap-3 rounded-full font-display font-bold ${
        disabled ? 'cursor-not-allowed opacity-45' : 'disabled:cursor-wait'
      } ${
        stateText === undefined ? '' : 'pr-2'
      }`}
    >
      <SwitchFace checked={checked} saving={saving} stateText={stateText} tone={tone} />
    </button>
  );
}

type SwitchFaceProps = Pick<SwitchProps, 'checked' | 'saving' | 'stateText' | 'tone'>;

/** How a switch looks, without the button: for a switch shown in a preview, where it can't be flipped. */
export function SwitchFace({ checked, saving, stateText, tone = 'sky' }: SwitchFaceProps) {
  return (
    <>
      <span
        aria-hidden="true"
        className={`flex h-8 w-14 shrink-0 items-center rounded-full border-2 p-0.5 transition-colors duration-150 ${
          checked ? TONES[tone] : 'border-line bg-slate'
        } ${saving ? 'opacity-70' : ''}`}
      >
        <span
          className={`size-6 rounded-full transition-transform duration-(--dur-base) ease-(--ease-spring) motion-reduce:transition-none ${
            checked ? 'translate-x-6 bg-deep' : 'bg-muted'
          }`}
        />
      </span>
      {/* A fixed width, so switching between the words doesn't shift the buttons next to it. */}
      {stateText !== undefined && (
        <span className={`w-24 text-left ${checked ? 'text-white' : 'text-text-2'}`}>{saving ? 'Saving…' : stateText}</span>
      )}
    </>
  );
}
