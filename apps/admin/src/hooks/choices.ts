/** A list loaded by TanStack Query, offered as choices in a form field. */
import type { UseQueryResult } from '@tanstack/react-query';

/** The list to choose from, or why there isn't one yet. Without one, a field says so and stays on "none". */
export type Choices<T> = readonly T[] | 'loading' | 'failed';

/** A query's list as choices. */
export function choicesFrom<T>(query: UseQueryResult<readonly T[]>): Choices<T> {
  switch (query.status) {
    case 'pending':
      return 'loading';
    case 'error':
      return 'failed';
    case 'success':
      return query.data;
  }
}
