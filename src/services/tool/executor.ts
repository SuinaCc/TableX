import type { ToolRegistry } from './registry'
import type { ToolCall, ToolPermission, ToolResult } from './types'

export function approvalRequired(permission: ToolPermission): boolean {
  return permission !== 'read'
}

export interface ExecuteOptions {
  approvedCallIds: ReadonlySet<string>
  cancelledCallIds?: ReadonlySet<string>
  timeoutMs?: number
}

function withTimeout(promise: Promise<unknown>, timeoutMs?: number): Promise<unknown> {
  if (!timeoutMs || timeoutMs <= 0) return promise
  return new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error(`tool timed out after ${timeoutMs}ms`)),
      timeoutMs,
    )
    promise.then(
      (value) => {
        clearTimeout(timer)
        resolve(value)
      },
      (error) => {
        clearTimeout(timer)
        reject(error)
      },
    )
  })
}

/** Execute an authorized tool call; blocked or failed calls return a result, never throw. */
export async function executeToolCall(
  registry: ToolRegistry,
  call: ToolCall,
  options: ExecuteOptions,
): Promise<ToolResult> {
  const tool = registry.get(call.toolId)
  if (!tool) {
    return { callId: call.id, success: false, error: `unknown tool: ${call.toolId}` }
  }

  const args = call.arguments
  if (args === null || typeof args !== 'object' || Array.isArray(args)) {
    return { callId: call.id, success: false, error: 'arguments must be an object' }
  }

  if (options.cancelledCallIds?.has(call.id)) {
    return { callId: call.id, success: false, error: 'tool call cancelled' }
  }

  if (approvalRequired(tool.definition.permission) && !options.approvedCallIds.has(call.id)) {
    return {
      callId: call.id,
      success: false,
      error: `approval required for ${tool.definition.permission} tool`,
    }
  }

  try {
    const output = await withTimeout(tool.handler(args), options.timeoutMs)
    return { callId: call.id, success: true, output }
  } catch (error) {
    return {
      callId: call.id,
      success: false,
      error: error instanceof Error ? error.message : String(error),
    }
  }
}
