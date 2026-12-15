import { describe, expect, it } from 'vitest'
import { createToolRegistry } from './registry'
import { approvalRequired, executeToolCall } from './executor'
import type { ToolCall } from './types'

function registryWith(permission: 'read' | 'write' | 'execute' | 'network', handler: (args: Record<string, unknown>) => Promise<unknown>) {
  const registry = createToolRegistry()
  registry.register(
    { id: 'tool-a', name: 'Tool A', description: 'test tool', inputSchema: {}, permission },
    handler,
  )
  return registry
}

const call = (toolId: string, arguments_: Record<string, unknown> = {}): ToolCall => ({
  id: 'call-1',
  toolId,
  arguments: arguments_,
})

describe('tool registry', () => {
  it('rejects duplicate ids and invalid permission', () => {
    const registry = registryWith('read', async () => 'ok')
    expect(registry.register(
      { id: 'tool-a', name: 'Again', description: 'x', inputSchema: {}, permission: 'read' },
      async () => 'x',
    )).toBe(false)
    expect(registry.register(
      { id: 'tool-b', name: 'Bad', description: 'x', inputSchema: {}, permission: 'admin' as never },
      async () => 'x',
    )).toBe(false)
    expect(registry.list()).toHaveLength(1)
  })
})

describe('permission gating', () => {
  it('runs read tools without approval', async () => {
    const registry = registryWith('read', async (args) => args.value)
    const result = await executeToolCall(registry, call('tool-a', { value: 42 }), {
      approvedCallIds: new Set(),
    })
    expect(result.success).toBe(true)
    expect(result.output).toBe(42)
  })

  it('blocks write/execute/network tools until approved per call', async () => {
    for (const permission of ['write', 'execute', 'network'] as const) {
      const registry = registryWith(permission, async () => 'ran')
      const blocked = await executeToolCall(registry, call('tool-a'), {
        approvedCallIds: new Set(),
      })
      expect(blocked.success).toBe(false)
      expect(blocked.error).toContain('approval required')

      const approved = await executeToolCall(registry, call('tool-a'), {
        approvedCallIds: new Set(['call-1']),
      })
      expect(approved.success).toBe(true)
    }
  })

  it('reports unknown tools and invalid arguments without throwing', async () => {
    const registry = registryWith('read', async () => 'ok')
    const unknown = await executeToolCall(registry, call('missing'), { approvedCallIds: new Set() })
    expect(unknown.success).toBe(false)

    const badArgs = await executeToolCall(registry, {
      id: 'c2',
      toolId: 'tool-a',
      arguments: [] as unknown as Record<string, unknown>,
    }, {
      approvedCallIds: new Set(),
    })
    expect(badArgs.success).toBe(false)
    expect(badArgs.error).toContain('object')
  })

  it('captures handler failures in the result', async () => {
    const registry = registryWith('read', async () => {
      throw new Error('boom')
    })
    const result = await executeToolCall(registry, call('tool-a'), { approvedCallIds: new Set() })
    expect(result.success).toBe(false)
    expect(result.error).toBe('boom')
  })

  it('reports a cancelled call without invoking the handler', async () => {
    let invoked = false
    const registry = registryWith('read', async () => {
      invoked = true
      return 'ok'
    })
    const result = await executeToolCall(registry, call('tool-a'), {
      approvedCallIds: new Set(),
      cancelledCallIds: new Set(['call-1']),
    })
    expect(result.success).toBe(false)
    expect(result.error).toBe('tool call cancelled')
    expect(invoked).toBe(false)
  })

  it('marks non-read permissions as requiring approval', () => {
    expect(approvalRequired('read')).toBe(false)
    expect(approvalRequired('write')).toBe(true)
  })
})
