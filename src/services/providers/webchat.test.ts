import { describe, expect, it } from 'vitest'
import {
  isMeaningfulWebReply,
  webChatFailure,
  webPromptFrom,
} from './webchat'
import type { StreamRequest } from './types'

function request(messages: StreamRequest['messages'], system = ''): StreamRequest {
  return {
    config: {
      model: 'web',
      baseUrl: '',
      apiKey: '',
      mode: 'web',
      webUrl: 'https://chat.example.com/',
    },
    system,
    messages,
    signal: new AbortController().signal,
    handlers: { onDelta: () => {} },
  }
}

describe('webChatFailure', () => {
  it('delivers an already-streamed reply despite a late backend error', () => {
    const failure = webChatFailure(
      new Error('网页版响应超时。请检查该窗口是否仍在生成或需要登录。'),
      '完整的回复内容',
      false,
    )
    expect(failure).toBeNull()
  })

  it('fails when the backend errors before any text arrived', () => {
    const failure = webChatFailure(new Error('窗口已关闭'), '', false)
    expect(failure).not.toBeNull()
    expect(failure?.message).toContain('窗口已关闭')
  })

  it('fails when the run finished without any content', () => {
    const failure = webChatFailure(null, '   ', false)
    expect(failure?.message).toContain('没有返回内容')
  })

  it('stays silent on abort so stop does not surface an error', () => {
    expect(webChatFailure(new Error('anything'), '', true)).toBeNull()
    expect(webChatFailure(null, '', true)).toBeNull()
  })

  it('treats whitespace-only streaming output as no reply', () => {
    const failure = webChatFailure(new Error('超时'), '\n\t  ', false)
    expect(failure).not.toBeNull()
  })

  it('rejects page chrome and disclaimers collected as if they were a reply', () => {
    const chrome = 'ChatGPT 可能会出错。请核查重要信息。 最新一条回复 思考'
    expect(isMeaningfulWebReply(chrome)).toBe(false)
    expect(isMeaningfulWebReply('思考')).toBe(false)
    expect(isMeaningfulWebReply('雪在文学中常被用来象征孤独与纯洁。')).toBe(true)
    const failure = webChatFailure(null, chrome, false)
    expect(failure).not.toBeNull()
    expect(failure?.message).toContain('没有返回内容')
  })

  it('keeps a real reply even when a trailing disclaimer is attached', () => {
    const reply = '雪在文学中常被用来象征孤独与纯洁。 ChatGPT 可能会出错。请核查重要信息。'
    expect(isMeaningfulWebReply(reply)).toBe(true)
    expect(webChatFailure(new Error('超时'), reply, false)).toBeNull()
  })
})

describe('webPromptFrom', () => {
  it('joins system and turns into a single self-contained prompt', () => {
    const prompt = webPromptFrom(
      request(
        [
          { role: 'user', content: '问题一' },
          { role: 'assistant', content: '回答一' },
          { role: 'user', content: '问题二' },
        ],
        '你是评审员',
      ),
    )
    expect(prompt).toContain('你是评审员')
    expect(prompt).toContain('用户：问题一')
    expect(prompt).toContain('助手：回答一')
    expect(prompt).toContain('用户：问题二')
    expect(prompt).toContain('请只回复最后一条用户消息的正文')
  })
})
