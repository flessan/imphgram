import { describe, expect, it } from 'vitest';
import { classifyUrl, extractUrls, getPostEmbed } from '../web/src/utils/embedParser.js';
import { normalizeBareUrlPunctuation } from '../web/src/utils/markdownParser.js';

describe('post link parsing', () => {
  it('keeps closing prose parentheses outside a bare URL', () => {
    const content = 'Baca panduannya (https://example.com/docs?from=post).';
    expect(extractUrls(content)).toEqual(['https://example.com/docs?from=post']);
    expect(normalizeBareUrlPunctuation(content)).toBe('Baca panduannya (<https://example.com/docs?from=post>).');
  });

  it('preserves balanced parentheses that are part of a URL path', () => {
    const url = 'https://example.com/reference_(v2)';
    expect(extractUrls(url)).toEqual([url]);
    expect(normalizeBareUrlPunctuation(url)).toBe(url);
  });

  it('cleans a trailing prose parenthesis from a persisted embed URL', () => {
    const embedUrl = 'https://example.com/watch?v=video123)';
    expect(classifyUrl(embedUrl)?.url).toBe('https://example.com/watch?v=video123');
    expect(getPostEmbed({ embedUrl })?.url).toBe('https://example.com/watch?v=video123');
  });

  it('preserves balanced parentheses in persisted embed URLs', () => {
    const embedUrl = 'https://example.com/reference_(v2)';
    expect(classifyUrl(embedUrl)?.url).toBe(embedUrl);
    expect(getPostEmbed({ embedUrl })?.url).toBe(embedUrl);
  });

  it('does not rewrite explicit Markdown link destinations', () => {
    const content = '[Dokumentasi](https://example.com/reference_(v2))';
    expect(normalizeBareUrlPunctuation(content)).toBe(content);
  });

  it('leaves inline and fenced code untouched', () => {
    const content = 'Use `https://example.com/a_(b)` and:\n\n```txt\nhttps://example.com/a_(b)\n```';
    expect(normalizeBareUrlPunctuation(content)).toBe(content);
  });
});
