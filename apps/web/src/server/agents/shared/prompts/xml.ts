export type XmlAttributes = Record<string, string | number | undefined>;

const ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
};

export function escapeXml(text: string): string {
  return text.replace(/[&<>"]/g, (char) => ESCAPES[char] ?? char);
}

function renderAttributes(attributes: XmlAttributes): string {
  return Object.entries(attributes)
    .filter(([, value]) => value !== undefined)
    .map(([name, value]) => ` ${name}="${escapeXml(String(value))}"`)
    .join('');
}

export function xmlText(
  tag: string,
  text: string,
  attributes: XmlAttributes = {},
): string {
  return `<${tag}${renderAttributes(attributes)}>${escapeXml(text)}</${tag}>`;
}

export function xmlBlock(
  tag: string,
  children: string[],
  attributes: XmlAttributes = {},
): string {
  return [
    `<${tag}${renderAttributes(attributes)}>`,
    ...children,
    `</${tag}>`,
  ].join('\n');
}

export function unescapeXml(text: string): string {
  return text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&');
}
