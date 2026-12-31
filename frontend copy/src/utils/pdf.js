const LINES_PER_PAGE = 48;

/** Escapes text for a PDF string; the built-in font only covers basic Latin. */
const escapePdfText = (value) => String(value ?? '')
  .normalize('NFKD')
  .replace(/[^\x20-\x7E]/g, '?')
  .replaceAll('\\', '\\\\')
  .replaceAll('(', '\\(')
  .replaceAll(')', '\\)');

function splitIntoPages(lines) {
  const pages = [];
  for (let index = 0; index < lines.length; index += LINES_PER_PAGE) {
    pages.push(lines.slice(index, index + LINES_PER_PAGE));
  }
  return pages;
}

function createPageStream(lines) {
  const text = lines.flatMap((line) => [`(${escapePdfText(line)}) Tj`, 'T*']);
  return ['BT', '/F1 9 Tf', '42 750 Td', '13 TL', ...text, 'ET'].join('\n');
}

/** Builds a plain-text PDF, repeating the title at the top of later pages. */
export function createTextPdf(title, lines) {
  // Index 0 is unused because PDF object numbers start at 1.
  const objects = [
    null,
    '<< /Type /Catalog /Pages 2 0 R >>',
    '',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'
  ];
  const pageRefs = [];

  splitIntoPages([title, ...lines]).forEach((pageLines, pageIndex) => {
    const pageId = objects.length;
    pageRefs.push(`${pageId} 0 R`);
    const stream = createPageStream(pageIndex === 0 ? pageLines : [`${title} (continued)`, ...pageLines]);
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${pageId + 1} 0 R >>`,
      `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`
    );
  });
  objects[2] = `<< /Type /Pages /Kids [${pageRefs.join(' ')}] /Count ${pageRefs.length} >>`;

  let pdf = '%PDF-1.4\n';
  let references = '0000000000 65535 f \n';
  for (let id = 1; id < objects.length; id += 1) {
    references += `${String(pdf.length).padStart(10, '0')} 00000 n \n`;
    pdf += `${id} 0 obj\n${objects[id]}\nendobj\n`;
  }
  const referencesOffset = pdf.length;
  pdf += `xref\n0 ${objects.length}\n${references}`;
  pdf += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${referencesOffset}\n%%EOF`;
  return new Blob([pdf], { type: 'application/pdf' });
}
