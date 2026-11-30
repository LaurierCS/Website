# Event hosts panel

## Remaining work

Issues #299 and #300 already have resources, related events, topics, partners, and guest-side event links. This change completes the joined host read and the event-side speakers and hosts editor.

## Design

- Read `event_hosts` with its team or guest relation and map each valid row to a display-ready host card.
- Save the desired host list as one ordered operation: remove rows that are no longer wanted, then upsert the remaining rows with their current positions.
- Add the first event-extra panel for speakers and hosts. It supports an accessible grouped picker, draft-only add/remove/reorder controls, and a single save action.
- Keep guest links in sync after saves; team hosts remain visibly marked as not yet published on the site.

## Files and tests

- Update the host types, data functions, query hooks, event extras, guide, and add `EventHostsPanel`.
- Extend data tests for joined mapping and whole-list saves; extend event extras tests for keyboard reordering, picker choices, saving, and host visibility notes.
- Verify the admin lint, test, and build commands, plus the site build. Resource reordering will be checked but is outside this change if unsupported.

## Review fixes

- Match the other extras panels' formatting, helper comments, and picker-state handling.
- Reuse the guest company mark and show a newly picked guest's company before saving.
- Only show picker results after a search, with distinct loading, failed, and empty states.
- Add event-page and data-layer coverage for host editing, ordering, failures, and incomplete joined rows.
