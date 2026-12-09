/** Checks the Edge Function contract, view selection and half-star steps. */
import { describe, expect, it } from 'vitest';
import {
  feedbackView,
  parseFeedbackResult,
  parseFeedbackStatus,
  starRating,
  stepRating,
} from '../../src/lib/feedback';

const windowFields = {
  event: { title: 'Review', date: '2026-12-05', slug: null, category: 'review', buildingCode: null, room: null },
  opensAt: '2026-12-06T00:32:00Z',
  closesAt: '2026-12-09T00:32:00Z',
  rating: null,
  comment: null,
  updatedAt: null,
};

describe('feedback replies', () => {
  it.each(['waiting', 'open', 'closed'])('reads %s with the event and window', (state) => {
    expect(parseFeedbackStatus({ ...windowFields, state })).toEqual({ ...windowFields, state });
  });
  it('reads empty windows, unknown keys and a saved answer', () => {
    const closed = { ...windowFields, state: 'closed', opensAt: null, closesAt: null };
    expect(parseFeedbackStatus(closed)?.state).toBe('closed');
    expect(parseFeedbackStatus({ state: 'unknown' })).toEqual({ state: 'unknown' });
    const answer = { ...windowFields, state: 'sent', rating: 3.5, comment: 'Nice!', updatedAt: windowFields.opensAt };
    expect(parseFeedbackStatus(answer)).toEqual(answer);
    expect(parseFeedbackStatus({ ...answer, rating: 3.25 })).toBeNull();
    expect(parseFeedbackStatus({ ...answer, updatedAt: 'yesterday' })).toBeNull();
    expect(parseFeedbackStatus({ state: 'open' })).toBeNull();
  });
  const results = ['saved', 'not_open_yet', 'closed', 'unknown_key', 'slow_down', 'invalid_input'];
  it.each(results)('reads a %s result', (result) => {
    expect(parseFeedbackResult({ result })).toBe(result);
  });
  it('handles invalid input responses and rejects an unfamiliar reply', () => {
    expect(parseFeedbackResult({ error: 'invalid_input', problems: ['rating'] })).toBe('invalid_input');
    expect(parseFeedbackResult({ result: 'redirect' })).toBe('failed');
  });
});

it('sends people with no active feedback to check-in while it is open', () => {
  for (const status of ['absent', { state: 'unknown' }] as const) {
    expect(feedbackView(status, true)).toBe('checkin');
  }
  expect(feedbackView('absent', false)).toBe('absent');
  expect(feedbackView({ state: 'unknown' }, false)).toBe('closed');
  expect(feedbackView('failed', true)).toBe('failed');
});

it('uses half stars for both pointer and keyboard input and bounds the rating', () => {
  expect(starRating(4, 0.49)).toBe(3.5);
  expect(starRating(4, 0.5)).toBe(4);
  expect(stepRating(3.5, -1)).toBe(3);
  expect(stepRating(3.5, 1)).toBe(4);
  expect(stepRating(0.5, -1)).toBe(0.5);
  expect(stepRating(5, 1)).toBe(5);
});
