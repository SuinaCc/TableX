import type { Deliverable } from '../types'

export function deliverableToMarkdown(deliverable: Deliverable): string {
  const parts: string[] = [`# ${deliverable.title}`, '', deliverable.summary, '']
  for (const section of deliverable.sections) {
    parts.push(`## ${section.heading}`, '', section.body, '')
  }
  parts.push(
    '---',
    '',
    `由 TableX 圆桌生成 · ${new Date().toLocaleDateString('zh-CN')}`,
  )
  return parts.join('\n')
}

function saveBlob(content: string, type: string, filename: string): void {
  const blob = new Blob([content], { type })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.rel = 'noopener'
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function downloadMarkdown(deliverable: Deliverable): void {
  saveBlob(
    deliverableToMarkdown(deliverable),
    'text/markdown;charset=utf-8',
    deliverable.filename,
  )
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function inlineMarkdown(text: string): string {
  return escapeHtml(text)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
}

/** Minimal block renderer for exported deliverables (headings, lists, paras). */
function bodyToHtml(body: string): string {
  const output: string[] = []
  let bullets: string[] | null = null
  const flush = (): void => {
    if (!bullets) return
    output.push(`<ul>${bullets.map((item) => `<li>${item}</li>`).join('')}</ul>`)
    bullets = null
  }

  for (const raw of body.split(/\r?\n/)) {
    const line = raw.trimEnd()
    if (!line.trim()) {
      flush()
      continue
    }
    const bullet = /^\s*[-*]\s+(.*)$/.exec(line)
    if (bullet) {
      bullets = [...(bullets ?? []), inlineMarkdown(bullet[1])]
      continue
    }
    flush()
    const heading = /^(#{1,5})\s+(.*)$/.exec(line)
    if (heading) {
      const level = Math.min(6, heading[1].length + 1)
      output.push(`<h${level}>${inlineMarkdown(heading[2])}</h${level}>`)
      continue
    }
    output.push(`<p>${inlineMarkdown(line.trim())}</p>`)
  }
  flush()
  return output.join('\n')
}

/** Standalone, print-ready HTML document for a deliverable. */
export function deliverableToHtml(deliverable: Deliverable): string {
  const sections = deliverable.sections
    .map(
      (section) =>
        `<section>\n<h2>${escapeHtml(section.heading)}</h2>\n${bodyToHtml(section.body)}\n</section>`,
    )
    .join('\n')
  const generated = new Date().toLocaleDateString('zh-CN')
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(deliverable.title)}</title>
<style>
  :root { color-scheme: light; }
  body {
    margin: 0; padding: 48px 24px;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC",
      "Microsoft YaHei", sans-serif;
    color: #1b2432; line-height: 1.72; background: #fff;
  }
  article { max-width: 760px; margin: 0 auto; }
  h1 { font-size: 30px; line-height: 1.25; letter-spacing: -0.02em; margin: 0 0 10px; }
  .summary { color: #4a5568; font-size: 15px; margin: 0 0 28px;
    padding-bottom: 20px; border-bottom: 1px solid #e2e8f0; }
  h2 { font-size: 19px; margin: 30px 0 10px; letter-spacing: -0.01em; }
  h3, h4, h5, h6 { font-size: 16px; margin: 20px 0 8px; }
  p { margin: 0 0 12px; }
  ul { margin: 0 0 12px; padding-left: 22px; }
  li { margin: 0 0 6px; }
  code { background: #f1f5f9; padding: 1px 5px; border-radius: 5px;
    font-family: "SF Mono", Consolas, monospace; font-size: 0.92em; }
  footer { margin-top: 40px; color: #94a3b8; font-size: 12px; }
  @media print {
    body { padding: 0; }
    article { max-width: none; }
    @page { margin: 18mm; }
  }
</style>
</head>
<body>
<article>
<h1>${escapeHtml(deliverable.title)}</h1>
<p class="summary">${escapeHtml(deliverable.summary)}</p>
${sections}
<footer>由 TableX 圆桌生成 · ${generated}</footer>
</article>
</body>
</html>`
}

function htmlFilename(deliverable: Deliverable): string {
  const base = deliverable.filename.replace(/\.(md|markdown)$/i, '')
  return `${base || 'tablex-deliverable'}.html`
}

export function downloadHtml(deliverable: Deliverable): void {
  saveBlob(
    deliverableToHtml(deliverable),
    'text/html;charset=utf-8',
    htmlFilename(deliverable),
  )
}

/** Open the system print dialog with a print-only copy of the deliverable. */
export function printDeliverable(deliverable: Deliverable): void {
  if (typeof document === 'undefined') return
  const frame = document.createElement('iframe')
  frame.setAttribute('aria-hidden', 'true')
  frame.style.position = 'fixed'
  frame.style.right = '0'
  frame.style.bottom = '0'
  frame.style.width = '0'
  frame.style.height = '0'
  frame.style.border = '0'
  frame.style.opacity = '0'
  document.body.appendChild(frame)

  const view = frame.contentWindow
  const doc = view?.document
  if (!view || !doc) {
    frame.remove()
    return
  }
  doc.open()
  doc.write(deliverableToHtml(deliverable))
  doc.close()

  let removed = false
  const cleanup = (): void => {
    if (removed) return
    removed = true
    frame.remove()
  }
  view.addEventListener('afterprint', cleanup, { once: true })
  window.setTimeout(() => {
    try {
      view.focus()
      view.print()
    } catch {
      cleanup()
    }
    window.setTimeout(cleanup, 60_000)
  }, 250)
}

export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // Fall through to the legacy path (e.g. clipboard permission denied).
  }
  try {
    const textarea = document.createElement('textarea')
    textarea.value = text
    textarea.setAttribute('readonly', '')
    textarea.style.position = 'fixed'
    textarea.style.top = '-1000px'
    textarea.style.opacity = '0'
    document.body.appendChild(textarea)
    try {
      textarea.select()
      return document.execCommand('copy')
    } finally {
      textarea.remove()
    }
  } catch {
    return false
  }
}
