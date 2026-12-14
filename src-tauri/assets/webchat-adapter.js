/*
 * TableX web-chat adapter.
 *
 * Injected into the provider's web page. It only reads and drives the page's
 * own composer and messages; it does not touch cookies or credentials.
 * Selectors live here so a provider redesign can be fixed in one place.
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
        'fieldset button[type="submit"]',
      ],
      stop: [
        'button[aria-label*="Stop" i]',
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
        '[contenteditable="true"][data-lexical-editor="true"]',
      ],
      send: [
        '[data-testid="send-button"]',
        '#composer-submit-button',
        'button[aria-label="Send prompt"]',
        'button[aria-label*="Send" i]',
      ],
      stop: [
        '[data-testid="stop-button"]',
        'button[aria-label*="Stop" i]',
      ],
      assistant: ['[data-message-author-role="assistant"]'],
    },
    gemini: {
      composer: [
        'rich-textarea .ql-editor[contenteditable="true"]',
        'rich-textarea div[contenteditable="true"]',
        'div.ql-editor[contenteditable="true"]',
      ],
      send: [
        'button[aria-label*="Send" i]',
        'button.send-button',
        'button[type="submit"]',
      ],
      stop: [
        'button[aria-label*="Stop" i]',
        'button.stop',
      ],
      assistant: [
        'model-response .model-response-text',
        'model-response message-content',
        'message-content .markdown',
      ],
    },
    generic: {
      composer: ['textarea', '[contenteditable="true"]'],
      send: ['button[type="submit"]', 'button[aria-label*="Send" i]'],
      stop: ['button[aria-label*="Stop" i]'],
      assistant: [
        '[data-message-author-role="assistant"]',
        '[data-testid="assistant-message"]',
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

  function textOf(element) {
    const raw = (element.innerText || element.textContent || '').trim()
    return raw.replace(/\n{3,}/g, '\n\n')
  }

  function assistantNodes() {
    const nodes = pickAll(selectors[provider].assistant)
    if (provider !== 'claude') return nodes
    return nodes.filter(
      (node) => !node.closest('[data-testid="user-message"]'),
    )
  }

  function composer() {
    return pick(selectors[provider].composer)
  }

  function sendButton() {
    return pick(selectors[provider].send)
  }

  function stopButton() {
    return pick(selectors[provider].stop)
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

  function clickWhenReady(element, tries) {
    const button = sendButton()
    if (button && !button.disabled && button.getAttribute('aria-disabled') !== 'true') {
      button.click()
      return
    }
    if (tries <= 0) {
      pressEnter(element)
      return
    }
    setTimeout(() => clickWhenReady(element, tries - 1), 150)
  }

  const api = {
    provider,
    read() {
      const nodes = assistantNodes()
      return {
        composer: Boolean(composer()),
        count: nodes.length,
        text: nodes.length ? textOf(nodes[nodes.length - 1]) : '',
        generating: Boolean(stopButton()),
        url: location.href,
        title: document.title,
      }
    },
    send(prompt) {
      const element = composer()
      if (!element) {
        return { ok: false, error: 'composer-missing' }
      }
      typeInto(element, prompt)
      const typed = (
        element.value !== undefined ? element.value : element.innerText || ''
      ).trim()
      if (!typed) {
        return { ok: false, error: 'composer-empty' }
      }
      setTimeout(() => clickWhenReady(element, 20), 120)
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
