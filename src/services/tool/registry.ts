import type { ToolDefinition, ToolHandler } from './types'

interface RegisteredTool {
  definition: ToolDefinition
  handler: ToolHandler
}

export interface ToolRegistry {
  register: (definition: ToolDefinition, handler: ToolHandler) => boolean
  get: (toolId: string) => RegisteredTool | undefined
  list: () => ToolDefinition[]
  has: (toolId: string) => boolean
}

const PERMISSIONS = new Set(['read', 'write', 'execute', 'network'])

export function createToolRegistry(): ToolRegistry {
  const tools = new Map<string, RegisteredTool>()

  return {
    register(definition, handler) {
      const id = definition.id.trim()
      const name = definition.name.trim()
      if (!id || !name || !PERMISSIONS.has(definition.permission)) return false
      if (tools.has(id)) return false
      tools.set(id, { definition, handler })
      return true
    },
    get(toolId) {
      return tools.get(toolId)
    },
    list() {
      return Array.from(tools.values()).map((item) => item.definition)
    },
    has(toolId) {
      return tools.has(toolId)
    },
  }
}
