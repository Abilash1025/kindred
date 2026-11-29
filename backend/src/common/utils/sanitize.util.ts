import sanitizeHtml from 'sanitize-html';

export function sanitizePlainText(value: string): string {
  const stripped = sanitizeHtml(value, {
    allowedTags: [],
    allowedAttributes: {},
  });

  return stripped
    .replaceAll(/\r\n/g, '\n')
    .replaceAll(/\n{3,}/g, '\n\n')
    .trim();
}
