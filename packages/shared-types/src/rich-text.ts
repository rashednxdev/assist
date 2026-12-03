/**
 * Rich text for questions (question text, options, model answers, explanations).
 *
 * Content is stored in the same string fields as before. Text that starts with an HTML tag is
 * rich text written in the web editor; anything else is legacy plain text that may use the older
 * `*bold*`, `//`, `///`, `/---` and `[]` markup. Both keep working everywhere.
 */

const RICH_START =
  /^\s*<(?:p|div|span|strong|b|em|i|u|s|sub|sup|mark|ul|ol|li|table|h[1-6]|br|hr|blockquote|pre)(?:\s|>|\/)/i;

/** True when the stored text is HTML written in the rich editor. */
export function isRichText(text?: string | null): boolean {
  return Boolean(text) && RICH_START.test(text as string);
}

const SUP_MAP: Record<string, string> = {
  '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹',
  '+': '⁺', '-': '⁻', '−': '⁻', '=': '⁼', '(': '⁽', ')': '⁾', ' ': ' ',
  a: 'ᵃ', b: 'ᵇ', c: 'ᶜ', d: 'ᵈ', e: 'ᵉ', f: 'ᶠ', g: 'ᵍ', h: 'ʰ', i: 'ⁱ', j: 'ʲ', k: 'ᵏ', l: 'ˡ', m: 'ᵐ',
  n: 'ⁿ', o: 'ᵒ', p: 'ᵖ', r: 'ʳ', s: 'ˢ', t: 'ᵗ', u: 'ᵘ', v: 'ᵛ', w: 'ʷ', x: 'ˣ', y: 'ʸ', z: 'ᶻ',
};

const SUB_MAP: Record<string, string> = {
  '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉',
  '+': '₊', '-': '₋', '−': '₋', '=': '₌', '(': '₍', ')': '₎', ' ': ' ',
  a: 'ₐ', e: 'ₑ', h: 'ₕ', i: 'ᵢ', j: 'ⱼ', k: 'ₖ', l: 'ₗ', m: 'ₘ', n: 'ₙ', o: 'ₒ', p: 'ₚ', r: 'ᵣ', s: 'ₛ',
  t: 'ₜ', u: 'ᵤ', v: 'ᵥ', x: 'ₓ',
};

function mapScript(inner: string, map: Record<string, string>): string | null {
  const text = inner.replace(/<[^>]+>/g, '');
  if (!text) return null;
  let out = '';
  for (const ch of text) {
    const mapped = map[ch] ?? map[ch.toLowerCase()];
    if (mapped == null) return null;
    out += mapped;
  }
  return out;
}

/**
 * Replaces `<sup>` / `<sub>` with Unicode superscript / subscript characters when every character
 * has one (x², H₂O, ¹⁄₂). Used where the screen or PDF cannot shift text above or below the line.
 * Anything that cannot be mapped keeps its tag.
 */
export function richScriptsToUnicode(html: string): string {
  return html
    .replace(/<sup(?:\s[^>]*)?>([\s\S]*?)<\/sup>/gi, (all, inner: string) => mapScript(inner, SUP_MAP) ?? all)
    .replace(/<sub(?:\s[^>]*)?>([\s\S]*?)<\/sub>/gi, (all, inner: string) => mapScript(inner, SUB_MAP) ?? all);
}

const NAMED_ENTITIES: Record<string, string> = {
  nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", emsp: ' ', ensp: ' ', thinsp: ' ',
  times: '×', divide: '÷', minus: '−', plusmn: '±', deg: '°', frac12: '½', frac14: '¼', frac34: '¾',
};

function decodeEntities(value: string): string {
  return value.replace(/&(#x[0-9a-f]+|#\d+|[a-z0-9]+);/gi, (all, body: string) => {
    if (body[0] === '#') {
      const code = body[1] === 'x' || body[1] === 'X' ? Number.parseInt(body.slice(2), 16) : Number.parseInt(body.slice(1), 10);
      if (!Number.isFinite(code) || code < 0 || code > 0x10ffff) return all;
      try {
        return String.fromCodePoint(code);
      } catch {
        return all;
      }
    }
    return NAMED_ENTITIES[body.toLowerCase()] ?? all;
  });
}

/**
 * Plain text of rich text for previews, search, PDFs and notifications: tags removed, paragraphs
 * and rows kept as line breaks, sub/superscripts turned into Unicode. Legacy plain text is returned
 * unchanged.
 */
export function richToPlain(text?: string | null): string {
  if (!text) return '';
  if (!isRichText(text)) return text;
  const withScripts = richScriptsToUnicode(text);
  const plain = withScripts
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(?:p|div|li|h[1-6]|tr|blockquote|pre|caption)>/gi, '\n')
    .replace(/<\/(?:td|th)>/gi, ' | ')
    .replace(/<hr\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '');
  return decodeEntities(plain)
    .replace(/[ \t]*\|[ \t]*\n/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** True when rich text has no visible content (empty paragraphs only). */
export function richTextIsEmpty(text?: string | null): boolean {
  if (!text || !text.trim()) return true;
  if (!isRichText(text)) return false;
  if (/<(?:table|hr|li)\b/i.test(text)) return false;
  return richToPlain(text).replace(/\s+/g, '') === '';
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function boldAndBreaks(value: string): string {
  return escapeHtml(value)
    .replace(/\*([^*\n]+)\*/g, '<strong>$1</strong>')
    .replace(/\[\]/g, '&emsp;&emsp;')
    .replace(/\n/g, '<br>');
}

/**
 * Turns legacy markup text (`*bold*`, `//` new line, `///` centred, `////` right, `/---` rule,
 * `[]` gap) into HTML so the rich editor can open it without losing the formatting.
 */
export function legacyMarkupToHtml(text: string): string {
  const parts = text.split(/(\/{4}|\/{3}|\/---|\/--|\/{2})/);
  type Line = { text: string; align: 'left' | 'center' | 'right' | 'rule' };
  const lines: Line[] = [];
  let buffer = '';
  let align: Line['align'] = 'left';
  for (const part of parts) {
    if (part === '////' || part === '///' || part === '/---' || part === '/--' || part === '//') {
      lines.push({ text: buffer.trim(), align });
      buffer = '';
      if (part === '/---' || part === '/--') {
        lines.push({ text: '', align: 'rule' });
        align = 'left';
      } else if (part === '////') align = 'right';
      else if (part === '///') align = 'center';
      else align = 'left';
      continue;
    }
    if (part.trim() === '') continue;
    buffer += part;
  }
  lines.push({ text: buffer.trim(), align });
  while (lines.length > 0 && lines[0]!.text === '' && lines[0]!.align !== 'rule') lines.shift();
  while (lines.length > 0 && lines[lines.length - 1]!.text === '' && lines[lines.length - 1]!.align !== 'rule') lines.pop();
  return lines
    .map((line) => {
      if (line.align === 'rule') return '<hr>';
      if (!line.text) return '<p><br></p>';
      const style = line.align === 'center' ? ' style="text-align:center"' : line.align === 'right' ? ' style="text-align:right"' : '';
      return `<p${style}>${boldAndBreaks(line.text)}</p>`;
    })
    .join('');
}

/** What the rich editor should show for a stored value (HTML as is; legacy markup converted). */
export function toRichEditorValue(stored?: string | null): string {
  const text = stored ?? '';
  if (!text.trim()) return '';
  return isRichText(text) ? text : legacyMarkupToHtml(text);
}
