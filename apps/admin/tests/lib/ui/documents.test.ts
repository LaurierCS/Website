import { checkDocument } from '../../../src/lib/ui/documents';

function fileOf(type: string, bytes = 1): File {
  return new File([new Uint8Array(bytes)], 'resource', { type });
}

describe('a resource file', () => {
  it('can be a PDF or a PowerPoint deck', () => {
    expect(checkDocument(fileOf('application/pdf'))).toMatchObject({ kind: 'accepted', file: { extension: 'pdf' } });
    expect(checkDocument(fileOf('application/vnd.openxmlformats-officedocument.presentationml.presentation'))).toMatchObject({
      kind: 'accepted',
      file: { extension: 'pptx' },
    });
  });

  it('cannot be anything else, and says what it can be', () => {
    expect(checkDocument(fileOf('application/zip'))).toEqual({
      kind: 'rejected',
      reason: "That file isn't a PDF or a PowerPoint deck. Choose a .pdf or .pptx.",
    });
  });

  it('can be up to 20 MB', () => {
    expect(checkDocument(fileOf('application/pdf', 21 * 1024 * 1024))).toEqual({
      kind: 'rejected',
      reason: 'That file is 21.0 MB. Files can be up to 20 MB.',
    });
  });
});
