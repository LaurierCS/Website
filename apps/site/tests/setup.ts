import { configure } from '@testing-library/dom';

// A query that finds nothing says what it looked for, and stops there. By default it also prints every role on
// the page and the page's whole HTML, which for a full section is thousands of lines to scroll past.
configure({
  getElementError: (message) => {
    const error = new Error((message ?? '').split('\n\nHere are the')[0]);
    error.name = 'TestingLibraryElementError';
    return error;
  },
});
