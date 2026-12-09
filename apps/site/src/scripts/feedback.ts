/** Starts the feedback page after the browser can read the remembered check-in. */
import { deviceStorage, requiredElement } from '../lib/dom';
import { wireFeedbackForm } from '../lib/feedback-form';

wireFeedbackForm(requiredElement(document, '[data-response-page]'), {
  storage: deviceStorage(),
  replace: (url) => window.location.replace(url),
});
