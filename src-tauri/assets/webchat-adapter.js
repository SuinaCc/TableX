/*
 * TableX web-chat adapter.
 *
 * Injected into the provider's web page. It only reads and drives the page's
 * own composer and messages; it does not touch cookies or credentials.
 *
 * Every web model is the same shape: an editable composer and a transcript
 * that echoes the prompt we just typed. Provider selectors are hints; the
 * reply is located by finding the tail of the prompt in the page text and
 * taking what follows. A site redesign (or a new site without any selectors)
 * therefore needs no new reply code.
 */
;(() => {
  if (window.__TABLEX_WEB__) return

  const host = location.hostname

  const provider = /(^|\.)claude\.ai$/.test(host)
    ? 'claude'
    : /(^|\.)chatgpt\.com$|(^|\.)openai\.com$/.test(host)
      ? 'gpt'
      : /(^|\.)gemini\.google\.com$/.test(host)
        ? 'gemini'
        : 'generic'

  // Optional shortcuts. The generic engine works without them; keep entries
  // here only while they make the common case faster or cleaner.
  const selectors = {
    claude: {
      composer: [
        'div[contenteditable="true"][aria-label*="prompt" i]',
        'fieldset div[contenteditable="true"]',
        'div.ProseMirror[contenteditable="true"]',
      ],
      send: [
        'button[aria-label*="Send message" i]',
        'button[aria-label*="Send" i]',
        'button[aria-label*="发送"]',
        'fieldset button[type="submit"]',
      ],
      stop: [
        'button[aria-label*="Stop" i]',
        'button[aria-label*="停止"]',
        '[data-testid="stop-button"]',
      ],
      assistant: [
        '.font-claude-message',
        '[data-testid="message-content"]',
      ],
    },
    gpt: {
      composer: [
        '#prompt-textarea',
        'textarea[data-testid="prompt-textarea"]',
        '#mobile-composer-prompt',
        'textarea[aria-label*="ChatGPT" i]',
        'form textarea',
        '[contenteditable="true"][data-lexical-editor="true"]',
        'div.ProseMirror[contenteditable="true"]',
        '[contenteditable="true"]',
      ],
      send: [
        '[data-testid="send-button"]',
        '#composer-submit-button',
        'button[aria-label*="Send" i]',
        'button[aria-label*="发送"]',
        'button:has([data-composer-send-icon])',
        'button[type="submit"]',
      ],
      stop: [
        '[data-testid="stop-button"]',
        'button[aria-label*="Stop" i]',
        'button[aria-label*="停止"]',
      ],
      assistant: [
        '[data-message-author-role="assistant"] .markdown',
        '[data-message-author-role="assistant"]',
        '[data-content-search-unit-key$=":assistant"]',
        '[data-chatgpt-search-unit-key$=":assistant"]',
        '[data-message-role="assistant"]',
        '[data-markdown-text-style="assistant-message"]',
        '[data-turn="assistant"]',
        'article[data-turn="assistant"]',
      ],
    },
    gemini: {
      composer: [
        'rich-textarea .ql-editor[contenteditable="true"]',
        'rich-textarea div[contenteditable="true"]',
        'div.ql-editor[contenteditable="true"]',
      ],
      send: [
        'button[aria-label*="Send" i]',
        'button[aria-label*="发送"]',
        'button.send-button',
        'button[type="submit"]',
      ],
      stop: [
        'button[aria-label*="Stop" i]',
        'button[aria-label*="停止"]',
        'button.stop',
      ],
      assistant: [
        'model-response message-content',
        'model-response .markdown',
        'message-content .markdown',
        'model-response .model-response-text',
        '.response-content',
        'model-response',
      ],
    },
    generic: {
      composer: [
        'textarea[placeholder*="message" i]:not([readonly])',
        'textarea[placeholder*="ask" i]:not([readonly])',
        'textarea[placeholder*="消息"]:not([readonly])',
        'textarea[placeholder*="问"]:not([readonly])',
        'textarea[aria-label*="prompt" i]:not([readonly])',
        'textarea[aria-label*="message" i]:not([readonly])',
        'textarea:not([readonly]):not([type="password"]):not([type="email"])',
        '[contenteditable="true"][role="textbox"]',
        '[contenteditable="true"]',
      ],
      send: [
        'button[type="submit"]',
        'button[aria-label*="Send" i]',
        'button[aria-label*="发送"]',
        'button[aria-label*="Submit" i]',
      ],
      stop: ['button[aria-label*="Stop" i]'],
      assistant: [
        '[data-message-author-role="assistant"]',
        '[data-testid="assistant-message"]',
        '[data-testid="message-content"]',
        'model-response',
      ],
    },
  }

  function visible(element) {
    if (!element || !element.isConnected) return false
    const rect = element.getBoundingClientRect()
    return rect.width > 0 && rect.height > 0
  }

  function pick(list) {
    for (const selector of list) {
      let nodes = []
      try {
        nodes = Array.from(document.querySelectorAll(selector))
      } catch (error) {
        continue
      }
      const shown = nodes.filter(visible)
      if (shown.length) return shown[shown.length - 1]
    }
    return null
  }

  function pickAll(list) {
    for (const selector of list) {
      let nodes = []
      try {
        nodes = Array.from(document.querySelectorAll(selector))
      } catch (error) {
        continue
      }
      const shown = nodes.filter(visible)
      if (shown.length) return shown
    }
    return []
  }

  function composer() {
    const hinted = pick(selectors[provider].composer)
    if (hinted) return hinted
    if (provider === 'generic') return null
    return pick(selectors.generic.composer)
  }

  function labelsOf(element) {
    return [
      element.getAttribute('aria-label') || '',
      element.getAttribute('title') || '',
      element.textContent || '',
    ]
      .map((label) => label.trim())
      .filter(Boolean)
  }

  function matchesLabel(element, pattern) {
    return labelsOf(element).some((label) => pattern.test(label))
  }

  function buttonByLabel(pattern) {
    const buttons = Array.from(document.querySelectorAll('button, [role="button"]'))
    for (let index = buttons.length - 1; index >= 0; index -= 1) {
      const button = buttons[index]
      if (!visible(button)) continue
      if (matchesLabel(button, pattern)) return button
    }
    return null
  }

  function usable(button) {
    return Boolean(
      button &&
        !button.disabled &&
        button.getAttribute('aria-disabled') !== 'true',
    )
  }

  function sendButton() {
    const hinted = pick(selectors[provider].send)
    if (usable(hinted)) return hinted
    return buttonByLabel(/^(发送(消息)?|提交|send( message)?|submit)$/i)
  }

  function stopButton() {
    const hinted = pick(selectors[provider].stop)
    if (usable(hinted)) return hinted
    // A disabled stop control left in the DOM after generation ends must not
    // keep `generating` true — that stalls the poller until its hard timeout.
    const labeled = buttonByLabel(
      /^(停止(回答|生成|响应|输出)?|停|stop( generating| responding| response| output)?|cancel|取消生成)$/i,
    )
    return usable(labeled) ? labeled : null
  }

  /** A site's own login wall must never receive the transcript as input. */
  function loginWall() {
    for (const element of document.querySelectorAll('[role="dialog"], dialog, form')) {
      if (!visible(element)) continue
      const password = element.querySelector('input[type="password"]')
      if (password && visible(password)) return true
    }
    const region = mainRegion()
    const email = region && region.querySelector('input[type="email"]')
    return Boolean(email && visible(email))
  }

  // ---------------------------------------------------------------------
  // Generic reply engine
  // ---------------------------------------------------------------------

  const SPEAKER_NAMES =
    'ChatGPT|Claude|Gemini|Copilot|Grok|DeepSeek|Qwen|通义千问|文心一言|豆包|Kimi|GLM|智谱清言|MiniMax|元宝|Mistral'
  const SPEAKER_SAID_RE = new RegExp(
    '(^|\\n)\\s*(?:' + SPEAKER_NAMES + ')\\s*(?:说|said)\\s*[:：]?\\s*',
    'gi',
  )
  const SPEAKER_LINE = new RegExp(
    '^(?:' + SPEAKER_NAMES + ')\\s*(?:说|said)\\s*[:：]?$',
    'i',
  )
  const SPEAKER_PREFIX = new RegExp(
    '^(?:' + SPEAKER_NAMES + ')\\s*(?:说|said)\\s*[:：]\\s*',
    'i',
  )
  const THINKING_LINE =
    /^(?:已思考(?:了)?\s*\d*\s*秒?|思考了\s*\d*\s*秒?|思考中.*|正在思考.*|思考\s*$|思考过程|显示思路|隐藏思路|收起思路|展开思路|显示思考过程|隐藏思考过程|thinking(?:\s+for)?\b.*|thought for .*|reasoning\b.*|正在搜索.*|搜索中.*|searching.*|正在浏览.*|browsing.*|正在分析.*|analyzing.*|正在生成.*|generating.*|show thinking|hide thinking|show thoughts)$/i

  const CHROME_LINES = new Set([
    '复制',
    '复制回答',
    '复制代码',
    '重新生成',
    '重新回答',
    '重新生成回答',
    '分享',
    '共享',
    '导出',
    '导出到文档',
    '朗读',
    '听取回答',
    '编辑',
    '更多',
    '查看来源',
    '来源',
    '显示更多',
    '展开',
    '收起',
    '停止',
    '停止生成',
    '停止回答',
    '赞',
    '踩',
    '喜欢',
    '不喜欢',
    '有帮助',
    '没帮助',
    '上一条',
    '下一条',
    '反馈',
    '报告',
    '重试',
    '已复制',
    '最新一条回复',
    '跳至最新回复',
    '跳到最新回复',
    '最新回复',
    '思考',
    '已思考',
    '思考过程',
    '显示思路',
    '隐藏思路',
    '收起思路',
    '展开思路',
    '显示思考过程',
    '隐藏思考过程',
    '正在思考',
    'thinking',
    'show thinking',
    'hide thinking',
    'show thoughts',
    'new chat',
    'new conversation',
    'copy',
    'copy code',
    'copy response',
    'regenerate',
    'regenerate response',
    'share',
    'edit',
    'read aloud',
    'listen',
    'more',
    'sources',
    'show more',
    'stop',
    'stop generating',
    'good response',
    'bad response',
    'helpful',
    'not helpful',
    'export',
    'export to docs',
    'previous',
    'next',
    'feedback',
    'report',
    'retry',
  ])

  // Shown below the conversation; always the end of the answer.
  const DISCLAIMERS = [
    'chatgpt 可能会出错',
    'chatgpt can make mistakes',
    'gemini 可能会出错',
    'gemini can make mistakes',
    'gemini 是一款 ai 工具',
    'gemini is ai',
    'claude 可能会出错',
    'claude can make mistakes',
    'claude can still make mistakes',
    '到目前为止，这段对话对你有帮助吗',
    'was this conversation helpful',
  ]

  function isChromeLine(line) {
    return CHROME_LINES.has(line.trim().toLowerCase())
  }

  function isDisclaimerLine(line) {
    const lower = line.trim().toLowerCase()
    return DISCLAIMERS.some((prefix) => lower.startsWith(prefix))
  }

  function isTerminalLine(line) {
    const trimmed = line.trim()
    return (
      isChromeLine(trimmed) ||
      isDisclaimerLine(trimmed) ||
      THINKING_LINE.test(trimmed)
    )
  }

  // innerText often joins trailing button labels onto the answer's last line
  // ("答案内容 最新一条回复 思考"). Strip those tokens only when they are
  // whitespace-separated suffixes, so ordinary prose is never truncated.
  const TRAILING_CHROME_RE =
    /(?:\s+(?:最新一条回复|跳至最新回复|跳到最新回复|最新回复|思考|已思考|思考了?\s*\d*\s*秒?|思考过程|显示思路|隐藏思路|收起思路|展开思路|显示思考过程|隐藏思考过程|复制回答|复制代码|复制|分享|重新生成回答|重新生成|朗读|听取回答|更多|查看来源|来源|停止生成|停止回答|停止|已复制|copy code|copy response|copy|share|regenerate response|regenerate|read aloud|listen|more|sources|stop generating|stop|export|feedback|retry))+$/i

  function stripTrailingChrome(line) {
    let current = line
    let previous = ''
    while (current !== previous) {
      previous = current
      current = current.replace(TRAILING_CHROME_RE, '').trimEnd()
    }
    return current
  }

  function disclaimerAt(line) {
    const lower = line.toLowerCase()
    let best = -1
    for (const phrase of DISCLAIMERS) {
      const at = lower.indexOf(phrase)
      if (at >= 0 && (best < 0 || at < best)) best = at
    }
    return best
  }

  function isMeaningful(text) {
    return /[A-Za-z0-9\u00C0-\u024F\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/.test(
      text,
    )
  }

  /** Controls at the end of the answer, not the copy buttons inside it. */
  function endOfAnswer(lines) {
    for (let index = 0; index < lines.length; index += 1) {
      if (!isTerminalLine(lines[index])) continue
      let restIsChrome = true
      for (let next = index + 1; next < lines.length; next += 1) {
        if (!lines[next].trim()) continue
        if (!isTerminalLine(lines[next])) {
          restIsChrome = false
          break
        }
      }
      if (restIsChrome) return index
    }
    return lines.length
  }

  function cleanReply(raw) {
    let lines = raw.replace(/\r\n?/g, '\n').split('\n')

    // Cut at the site's disclaimer footer even when it lands on the first
    // line or is concatenated with chrome labels by innerText. Leaving a
    // leading disclaimer in place used to report page chrome as the reply
    // while the model was still thinking.
    for (let index = 0; index < lines.length; index += 1) {
      const at = disclaimerAt(lines[index])
      if (at < 0) continue
      const before = lines[index].slice(0, at).trimEnd()
      lines = lines.slice(0, index).concat(before ? [before] : [])
      break
    }

    let start = 0
    while (start < lines.length) {
      const line = lines[start].trim()
      if (
        !line ||
        SPEAKER_LINE.test(line) ||
        THINKING_LINE.test(line) ||
        isChromeLine(line) ||
        isDisclaimerLine(line)
      ) {
        start += 1
        continue
      }
      break
    }
    lines = lines.slice(start)
    if (lines.length) lines[0] = lines[0].replace(SPEAKER_PREFIX, '')

    // Drop trailing chrome / thinking labels, including tokens that innerText
    // glued onto the last answer line.
    let end = lines.length
    while (end > 0) {
      const rawLine = lines[end - 1]
      const line = rawLine.trim()
      if (!line) {
        end -= 1
        continue
      }
      const stripped = stripTrailingChrome(line)
      if (stripped !== line) {
        lines[end - 1] = stripped
        if (!stripped) {
          end -= 1
          continue
        }
        break
      }
      if (isTerminalLine(line)) {
        end -= 1
        continue
      }
      break
    }
    lines = lines.slice(0, end)

    const answerEnd = endOfAnswer(lines)
    const text = lines
      .slice(0, answerEnd)
      .join('\n')
      .trim()
      .replace(/\n{3,}/g, '\n\n')
    return isMeaningful(text) ? text : ''
  }

  function mainRegion() {
    for (const selector of ['main', '[role="main"]']) {
      const element = document.querySelector(selector)
      if (element && visible(element)) return element
    }

    let best = null
    let bestArea = 0
    for (const element of document.querySelectorAll('div, section')) {
      if (!visible(element)) continue
      const style = getComputedStyle(element)
      if (style.overflowY !== 'auto' && style.overflowY !== 'scroll') continue
      const rect = element.getBoundingClientRect()
      if (rect.width < 240 || rect.height < 240) continue
      const area = rect.width * rect.height
      if (area > bestArea) {
        best = element
        bestArea = area
      }
    }
    return best || document.body
  }

  function normalizeForMatch(value) {
    return value
      .replace(/[\u200b\u200c\u200d\ufeff]/g, '')
      .replace(/[*_`~]/g, '')
      .replace(/^\s*[#>\-+•]+\s*/gm, '')
      .replace(/\s+/g, ' ')
      .trim()
  }

  function composerHasPrompt() {
    const box = composer()
    if (!box) return false
    const value = (box.value !== undefined ? box.value : box.innerText || '').trim()
    if (!value) return false
    return normalizeForMatch(value) === normalizeForMatch(currentPrompt)
  }

  function lastSpeakerLabel(raw) {
    SPEAKER_SAID_RE.lastIndex = 0
    let last = -1
    let match
    while ((match = SPEAKER_SAID_RE.exec(raw)) !== null) {
      last = match.index
      if (match[0].length === 0) SPEAKER_SAID_RE.lastIndex += 1
    }
    return last
  }

  function markdownLite(line) {
    return line
      .replace(/^[#>*\-+•\s]+/, '')
      .replace(/[*_`~]/g, '')
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .trim()
  }

  function escapeRegExp(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  }

  /** Last line-start match of `text` before `limit` and after `floor`. */
  function lastMatchEnd(raw, text, limit, floor) {
    const chars = Array.from(text).filter(
      (ch) => ch && !/[\s\u200b\u200c\u200d\ufeff]/.test(ch),
    )
    if (!chars.length) return -1
    let pattern
    try {
      pattern = chars.map((ch) => escapeRegExp(ch)).join('\\s*')
    } catch (error) {
      return -1
    }
    let re
    try {
      re = new RegExp('(?:^|\\n)[\\s>*•\\-]*' + pattern, 'g')
    } catch (error) {
      return -1
    }
    let last = -1
    let match
    while ((match = re.exec(raw)) !== null) {
      if (match.index >= limit) break
      const end = match.index + match[0].length
      if (end > floor) last = end
      if (match[0].length === 0) re.lastIndex += 1
    }
    return last
  }

  /**
   * The last line of the prompt that appears in the page. Usually the final
   * line of the composed prompt; if a long bubble is clipped, the latest line
   * that is still present wins.
   */
  function anchorAt(raw, limit, floor) {
    const lines = currentPrompt
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
    let tried = 0
    for (let index = lines.length - 1; index >= 0 && tried < 12; index -= 1) {
      const line = lines[index]
      if (line.length < 4) continue
      const clipped = line.slice(0, 80)
      const variants = [clipped]
      const lite = markdownLite(clipped)
      if (lite && lite !== clipped) variants.push(lite)
      for (const variant of variants) {
        if (variant.length < 4) continue
        const at = lastMatchEnd(raw, variant, limit, floor)
        if (at >= 0) return at
      }
      tried += 1
    }
    return -1
  }

  function promptAnchor() {
    if (!currentPrompt) return null
    if (composerHasPrompt()) return null
    const region = mainRegion()
    const raw = (region.innerText || '').replace(/\r\n?/g, '\n')
    if (!raw) return null

    const labelAt = lastSpeakerLabel(raw)
    let at = anchorAt(raw, labelAt >= 0 ? labelAt : raw.length, lastTurnAt)
    if (at < 0 && labelAt >= 0) {
      at = anchorAt(raw, raw.length, lastTurnAt)
    }
    if (at < 0) return null

    const text = cleanReply(raw.slice(at))
    return { count: askGeneration * 1_000_000 + text.length, text }
  }

  /** Older layouts name the assistant turn in the text ("Gemini 说："). */
  function speakerFallback() {
    const region = mainRegion()
    const raw = (region.innerText || '').replace(/\r\n?/g, '\n')
    SPEAKER_SAID_RE.lastIndex = 0
    let at = -1
    let count = 0
    let match
    while ((match = SPEAKER_SAID_RE.exec(raw)) !== null) {
      at = match.index + match[0].length
      count += 1
      if (match[0].length === 0) SPEAKER_SAID_RE.lastIndex += 1
    }
    if (at < 0) return null
    const text = cleanReply(raw.slice(at))
    if (!text) return null
    return { count, text }
  }

  function assistantNodes() {
    const nodes = pickAll(selectors[provider].assistant)
    if (provider !== 'claude') return nodes
    return nodes.filter(
      (node) => !node.closest('[data-testid="user-message"]'),
    )
  }

  function textOf(element) {
    const raw = (element.innerText || element.textContent || '').trim()
    return cleanReply(raw)
  }

  // State of the generic engine. The generation makes the count grow with
  // every send, so the Rust side sees a new turn even when the text is equal.
  let currentPrompt = ''
  let askGeneration = 0
  let sendAt = 0
  let lastTurnAt = 0
  let baselineSelectorCount = 0
  let baselineSelectorText = ''
  let baselineSpeakerCount = 0
  let baselineSpeakerText = ''

  function clickWhenReady(element, tries) {
    const button = sendButton()
    if (usable(button)) {
      button.click()
      return
    }
    if (tries <= 0) {
      pressEnter(element)
      return
    }
    setTimeout(() => clickWhenReady(element, tries - 1), 150)
  }

  function typeInto(element, value) {
    if (element.tagName === 'TEXTAREA' || element.tagName === 'INPUT') {
      const proto =
        element.tagName === 'TEXTAREA'
          ? HTMLTextAreaElement.prototype
          : HTMLInputElement.prototype
      const setter = Object.getOwnPropertyDescriptor(proto, 'value').set
      if (setter) setter.call(element, value)
      element.dispatchEvent(new Event('input', { bubbles: true }))
      element.dispatchEvent(new Event('change', { bubbles: true }))
      return
    }

    element.focus()
    const range = document.createRange()
    range.selectNodeContents(element)
    const selection = window.getSelection()
    if (selection) {
      selection.removeAllRanges()
      selection.addRange(range)
    }

    let inserted = false
    try {
      inserted = document.execCommand('insertText', false, value)
    } catch (error) {
      inserted = false
    }

    if (!inserted || !(element.innerText || '').trim()) {
      element.textContent = value
      try {
        element.dispatchEvent(
          new InputEvent('input', {
            bubbles: true,
            inputType: 'insertText',
            data: value,
          }),
        )
      } catch (error) {
        element.dispatchEvent(new Event('input', { bubbles: true }))
      }
    }
  }

  function pressEnter(element) {
    element.focus()
    const options = {
      key: 'Enter',
      code: 'Enter',
      keyCode: 13,
      which: 13,
      bubbles: true,
      cancelable: true,
    }
    for (const type of ['keydown', 'keypress', 'keyup']) {
      element.dispatchEvent(new KeyboardEvent(type, options))
    }
  }

  const api = {
    provider,
    read() {
      let count = 0
      let text = ''

      // 1. Assistant nodes first: they point at the answer body itself, so a
      //    clipped or collapsed user bubble cannot drag prompt text (or a
      //    thinking panel) into the reply. Baseline snapshots taken in send()
      //    keep the previous turn out; chrome-only turns clean to ''.
      const nodes = assistantNodes()
      if (nodes.length) {
        const last = textOf(nodes[nodes.length - 1])
        if (
          last &&
          (nodes.length > baselineSelectorCount || last !== baselineSelectorText)
        ) {
          text = last
          count = askGeneration * 1_000_000 + last.length
        }
      }

      // 2. Prompt-tail anchor: fallback for sites without usable selectors.
      //    Only trusted when the tail of the prompt is fully rendered — a
      //    clipped bubble could otherwise anchor on an earlier prompt line.
      if (!text) {
        const anchor = promptAnchor()
        if (anchor && anchor.text) {
          count = anchor.count
          text = anchor.text
        }
      }

      // 3. Last resort for layouts that name the speaker in plain text.
      if (!text) {
        const speaker = speakerFallback()
        if (
          speaker &&
          speaker.text &&
          (speaker.count > baselineSpeakerCount ||
            speaker.text !== baselineSpeakerText)
        ) {
          text = speaker.text
          count = Math.max(count, speaker.count)
        }
      }

      return {
        composer: Boolean(composer()) && !loginWall(),
        count: text ? count : 0,
        text,
        generating: Boolean(stopButton()),
        pending: composerHasPrompt(),
        url: location.href,
        title: document.title,
      }
    },
    send(prompt) {
      if (loginWall()) {
        return { ok: false, error: 'login-required' }
      }
      const element = composer()
      if (!element) {
        return { ok: false, error: 'composer-missing' }
      }

      // Snapshot the previous turn before typing, so no fallback can report
      // an old reply as the answer to this prompt.
      const nodes = assistantNodes()
      baselineSelectorCount = nodes.length
      baselineSelectorText = nodes.length
        ? textOf(nodes[nodes.length - 1])
        : ''
      const previous = speakerFallback()
      baselineSpeakerCount = previous ? previous.count : 0
      baselineSpeakerText = previous ? previous.text : ''

      // Remember where the previous turn ended. The new prompt bubble must
      // appear beyond it; otherwise a line shared by every prompt could
      // anchor on the previous turn and report its reply.
      lastTurnAt = 0
      if (currentPrompt) {
        const region = mainRegion()
        const raw = (region.innerText || '').replace(/\r\n?/g, '\n')
        const labelAt = lastSpeakerLabel(raw)
        let at = anchorAt(raw, labelAt >= 0 ? labelAt : raw.length, 0)
        if (at < 0 && labelAt >= 0) at = anchorAt(raw, raw.length, 0)
        if (at >= 0) lastTurnAt = at
      }

      currentPrompt = prompt
      askGeneration += 1
      sendAt = Date.now()

      typeInto(element, prompt)
      const typed = (
        element.value !== undefined ? element.value : element.innerText || ''
      ).trim()
      if (!typed) {
        return { ok: false, error: 'composer-empty' }
      }
      setTimeout(() => clickWhenReady(element, 20), 120)

      // If the click did not clear the composer, Enter is the reliable submit
      // on every chat site we support. Nudge twice: some editors (Gemini's
      // Quill composer in particular) enable the send button a moment after
      // the input event and ignore a click that lands while it is disabled.
      const nudge = (delay) => {
        setTimeout(() => {
          if (!composerHasPrompt()) return
          const box = composer()
          if (!box) return
          const button = sendButton()
          if (usable(button)) button.click()
          pressEnter(box)
        }, delay)
      }
      nudge(1800)
      nudge(4200)

      return { ok: true }
    },
    stop() {
      const button = stopButton()
      if (button) {
        button.click()
        return { ok: true }
      }
      return { ok: false }
    },
  }

  Object.defineProperty(window, '__TABLEX_WEB__', {
    value: api,
    configurable: true,
  })
})()
