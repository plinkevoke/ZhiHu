export function countCharacters(text: string): number {
  return text.replace(/\s/g, '').length;
}

export function countWords(paragraphs: string[]): number {
  return paragraphs.reduce((total, text) => total + countCharacters(text), 0);
}

export function excerpt(text: string, length = 54): string {
  const normalized = text.replace(/\s+/g, ' ').trim();
  return normalized.length > length ? `${normalized.slice(0, length)}…` : normalized;
}

export function splitCandidate(content: string): string[] {
  return content
    .split(/\n{2,}/)
    .map((part) => part.trim())
    .filter(Boolean);
}

export function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '刚刚';
  const now = new Date();
  const sameDay = date.toDateString() === now.toDateString();
  if (sameDay) {
    return date.toLocaleTimeString('zh-CN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
  }
  return date.toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' });
}

export function formatPrintDate(): string {
  return new Date().toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

export function safeId(prefix: string): string {
  const random = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${random}`;
}

export function toParagraphs(content: string): string[] {
  return splitCandidate(content);
}

/** 选区落在段落内的字符偏移；仅同段落时返回。 */
export function getRangeOffsets(
  paragraphElement: HTMLElement,
  range: Range,
): { start: number; end: number; text: string } | null {
  if (!paragraphElement.contains(range.startContainer) || !paragraphElement.contains(range.endContainer)) {
    return null;
  }
  const prefix = range.cloneRange();
  prefix.selectNodeContents(paragraphElement);
  prefix.setEnd(range.startContainer, range.startOffset);
  const start = prefix.toString().length;
  const text = range.toString();
  return { start, end: start + text.length, text };
}
