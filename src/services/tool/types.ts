/**
 * Phase 4: Tool runtime model.
 *
 * Tools are discrete execution capabilities. Permission gating sits in front
 * of handler invocation: read tools run by default, while write, execute and
 * network tools require an explicit approval recorded per tool call.
 */

export type ToolPermission = 'read' | 'write' | 'execute' | 'network'

export interface ToolDefinition {
  id: string
  name: string
  description: string
  inputSchema: Record<string, unknown>
  permission: ToolPermission
}

export interface ToolCall {
  id: string
  toolId: string
  arguments: Record<string, unknown>
}

export interface ToolResult {
  callId: string
  success: boolean
  output?: unknown
  error?: string
}

export type ToolHandler = (args: Record<string, unknown>) => Promise<unknown>
