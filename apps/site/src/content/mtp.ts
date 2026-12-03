/**
 * The words on the home page's Meet the Professionals spotlight. Marketing changes these, so they live here rather
 * than in the markup. The speakers, the term and the room come from the database (`lib/queries/speakers.ts`).
 */

export const MTP = {
  label: 'Our flagship event',
  title: 'Meet the Professionals',
  summary:
    'People who work in technology come in, tell students what the job is really like, answer every question, and stay to talk after.',
  pitch: {
    /** The heading, a line each, so it never breaks somewhere awkward on a phone. */
    title: ['Work in tech?', 'Speak at the next one.'],
    text: 'Twenty minutes about your job and a Q&A with students who want to do it. We handle the room, the snacks and the posters.',
    action: { label: 'Apply to speak', href: 'https://forms.gle/BpvTx7gEzU4M7vwT7' },
  },
} as const;
