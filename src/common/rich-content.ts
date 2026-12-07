import sanitizeHtml from 'sanitize-html';
export function cleanRichContent(body: string) {
  return sanitizeHtml(body, {
    allowedTags: [
      'p',
      'br',
      'h2',
      'h3',
      'strong',
      'em',
      'u',
      's',
      'ul',
      'ol',
      'li',
      'blockquote',
      'a',
      'code',
      'pre',
      'hr',
    ],
    allowedAttributes: { a: ['href', 'title', 'target', 'rel'] },
    allowedSchemes: ['https', 'http', 'mailto'],
    allowProtocolRelative: false,
    transformTags: {
      a: (tagName, attributes) => ({
        tagName: 'a',
        attribs: { ...attributes, target: '_blank', rel: 'noopener noreferrer' },
      }),
    },
  });
}
export function visibleText(body: string, format?: string) {
  return format === 'html'
    ? sanitizeHtml(body, { allowedTags: [], allowedAttributes: {} })
        .replace(/&nbsp;|&#160;/g, ' ')
        .trim()
    : body.trim();
}
