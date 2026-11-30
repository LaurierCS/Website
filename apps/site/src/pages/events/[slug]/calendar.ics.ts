/**
 * "Add to calendar": the event as a calendar file, at `/events/<slug>/calendar.ics`. Made on each request, so it
 * always matches the event as it is now.
 */
import type { APIRoute } from 'astro';
import { toIcs } from '../../../lib/calendar';
import { UnavailableError } from '../../../lib/errors';
import { getEventPage } from '../../../lib/queries/event-page';

export const prerender = false;

export const GET: APIRoute = async ({ params, url }) => {
  // The route is `/events/[slug]/calendar.ics`, so the slug is always there.
  const slug = params.slug ?? '';
  try {
    const event = await getEventPage(slug);
    if (!event) return new Response('No event has that link name.', { status: 404 });
    return new Response(toIcs(event, new URL(`/events/${slug}`, url).href, new Date()), {
      headers: {
        'Content-Type': 'text/calendar; charset=utf-8',
        'Content-Disposition': `attachment; filename="${slug}.ics"`,
      },
    });
  } catch (error) {
    if (!(error instanceof UnavailableError)) throw error;
    console.error(error);
    return new Response("The event couldn't be loaded. Try again in a minute.", { status: 503 });
  }
};
