export function escapeCsvValue(value: any): string {
  if (value === null || value === undefined) {
    return '';
  }

  let text = String(value);
  if (/^\s*[=+\-@]/.test(text)) {
    text = "'" + text;
  }

  const escapedText = text.replace(/"/g, '""');
  const mustQuote = /[",\r\n]/.test(escapedText);
  return mustQuote ? '"' + escapedText + '"' : escapedText;
}

export function buildCsvContent(headers: string[], rows: any[][]): string {
  const lines: string[] = [];
  lines.push((headers || []).map(header => escapeCsvValue(header)).join(','));

  (rows || []).forEach(row => {
    lines.push((row || []).map(value => escapeCsvValue(value)).join(','));
  });

  return lines.join('\n') + '\n';
}
