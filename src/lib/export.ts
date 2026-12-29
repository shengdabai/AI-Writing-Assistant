export interface ExportMetadata {
  title?: string;
  contentTypeLabel?: string;
  createdAt?: string;
}

const HTML_ESCAPE_MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export function escapeHtml(input: string): string {
  return input.replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch] ?? ch);
}

export function buildMarkdownExport(content: string, meta?: ExportMetadata): string {
  const lines: string[] = [];
  if (meta?.title) {
    lines.push(`# ${meta.title.replace(/\r?\n/g, ' ').trim()}`);
    lines.push('');
  }
  const metaParts: string[] = [];
  if (meta?.contentTypeLabel) metaParts.push(`类型：${meta.contentTypeLabel}`);
  if (meta?.createdAt) metaParts.push(`导出时间：${meta.createdAt}`);
  if (metaParts.length > 0) {
    lines.push(`> ${metaParts.join(' · ')}`);
    lines.push('');
  }
  lines.push(content);
  return `${lines.join('\n')}\n`;
}

export function buildTextExport(content: string, meta?: ExportMetadata): string {
  const header: string[] = [];
  if (meta?.title) {
    header.push(meta.title.replace(/\r?\n/g, ' ').trim());
  }
  if (meta?.contentTypeLabel || meta?.createdAt) {
    header.push([meta.contentTypeLabel, meta.createdAt].filter(Boolean).join(' | '));
  }
  if (header.length > 0) {
    return `${header.join('\n')}\n\n${content}\n`;
  }
  return `${content}\n`;
}

export function buildPrintableHtmlExport(content: string, meta?: ExportMetadata): string {
  const safeTitle = escapeHtml(meta?.title?.trim() || 'AI写作助手导出文档');
  const metaLine = [meta?.contentTypeLabel, meta?.createdAt]
    .filter((v): v is string => Boolean(v))
    .map(escapeHtml)
    .join(' · ');

  const paragraphs = content
    .split(/\r?\n\r?\n+/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => `<p>${escapeHtml(block).replace(/\r?\n/g, '<br />')}</p>`)
    .join('\n      ');

  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
  <style>
    :root { color-scheme: light; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Noto Sans SC", "Segoe UI", sans-serif;
      color: #111827;
      background: #ffffff;
      margin: 0;
      padding: 32px 20px;
      line-height: 1.75;
    }
    main {
      max-width: 780px;
      margin: 0 auto;
    }
    h1 {
      font-size: 1.65rem;
      line-height: 1.4;
      margin: 0 0 8px;
    }
    .meta {
      color: #6b7280;
      font-size: 0.875rem;
      margin-bottom: 24px;
      padding-bottom: 12px;
      border-bottom: 1px solid #e5e7eb;
    }
    p {
      margin: 0 0 14px;
      word-break: break-word;
    }
    @media print {
      body { padding: 0; }
      @page { margin: 18mm; }
    }
  </style>
</head>
<body>
  <main>
    <h1>${safeTitle}</h1>
    ${metaLine ? `<div class="meta">${metaLine}</div>` : ''}
    <article>
      ${paragraphs || `<p>${escapeHtml(content)}</p>`}
    </article>
  </main>
</body>
</html>
`;
}

export function triggerFileDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  try {
    document.body.append(link);
    link.click();
  } finally {
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

export function printContentAsPdf(content: string, meta?: ExportMetadata): boolean {
  const html = buildPrintableHtmlExport(content, meta);
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.setAttribute('aria-hidden', 'true');
  iframe.srcdoc = html;
  document.body.append(iframe);

  const cleanup = () => {
    window.setTimeout(() => iframe.remove(), 1000);
  };

  iframe.onload = () => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } catch {
      window.print();
    } finally {
      cleanup();
    }
  };
  return true;
}
