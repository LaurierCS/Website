/**
 * A campus building events happen in, matching the v2 `buildings` table: a short code ("BA") and its name.
 */
import { z } from 'zod';

export const BuildingSchema = z.object({
  /** Upper-case letters, e.g. `BA` or `LH`. */
  code: z.string().regex(/^[A-Z]{1,6}$/),
  name: z.string().trim().min(1),
});
export type Building = Readonly<z.infer<typeof BuildingSchema>>;
