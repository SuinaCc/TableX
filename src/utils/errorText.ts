/**
 * Turn raw provider / network failures into short, actionable Chinese copy.
 * Anything already written in Chinese (our own ProviderError messages, web-chat
 * adapter hints) is returned unchanged so specific guidance is never lost.
 */

const TIMEOUT_RE = /(timeout|timed out|etimedout|aborted|abort error)/i
const NETWORK_RE =
  /(failed to fetch|fetch failed|networkerror|network error|econnrefused|econnreset|enotfound|econnaborted|connection to .* failed|err_connection|err_name_not_resolved|err_internet_disconnected|socket hang up|load failed|dns)/i
const AUTH_RE =
  /(401|403|unauthorized|invalid[ _-]?api[ _-]?key|incorrect api key|authentication|permission denied|api key.*(invalid|expired|not valid))/i
const RATE_RE =
  /(429|rate[ _-]?limit|too many requests|insufficient[ _-]?quota|quota|overloaded)/i
const MODEL_RE =
  /(404|model.*not found|does not exist|no such model|unknown model|invalid model)/i

const CJK_RE = /[\u4e00-\u9fff]/

export const ERROR_TEXT = {
  empty: '调用失败，请稍后重试。',
  network: '无法连接模型服务：请检查 Base URL、网络或代理后重试。',
  auth: '鉴权失败：API Key 无效或已过期，请在「设置 → 模型与 API」中更新。',
  rate: '请求过于频繁或额度不足：请稍后重试，或检查账户余额。',
  timeout: '模型响应超时：请稍后重试，或换用更快的模型。',
  model: '模型不可用：请检查模型 ID 与 Base URL 是否正确。',
} as const

export function friendlyError(error: unknown): string {
  const raw =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
        ? error
        : ''
  const message = raw.trim()
  if (!message) return ERROR_TEXT.empty
  if (CJK_RE.test(message)) return message
  if (AUTH_RE.test(message)) return ERROR_TEXT.auth
  if (RATE_RE.test(message)) return ERROR_TEXT.rate
  if (MODEL_RE.test(message)) return ERROR_TEXT.model
  if (TIMEOUT_RE.test(message)) return ERROR_TEXT.timeout
  if (NETWORK_RE.test(message)) return ERROR_TEXT.network
  return `模型调用失败：${message.slice(0, 160)}`
}
