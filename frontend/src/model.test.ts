import { describe, expect, it } from 'vitest'
import { executionGraph, type Detail, type Task } from './model'

const evidence: Task = { id: 'data', description: 'Read CSV', role: 'analyst', expected: 'total', acceptance: 'correct sum', dependencies: [] }
const report: Task = { ...evidence, id: 'report', role: 'writer', dependencies: ['data'] }
const detail: Detail = {
  id: 'run', status: 'running', snapshot: [], approval: null, usage: {},
  input: { objective: 'Check sales', provider: 'mock', mode: 'parallel', max_tools: 20, max_steps: 30, sources: [] },
  state: { plan: [evidence, report] },
}

describe('live task graph', () => {
  it('uses the real dependency edge and stable task positions', () => {
    const graph = executionGraph([report, evidence], [], detail)
    expect(graph.edges).toEqual([{ id: 'data:report', source: 'data', target: 'report' }])
    expect(graph.nodes[0].position.x).toBeGreaterThan(graph.nodes[1].position.x)
  })
  it('shows issued assignments and persisted results', () => {
    const events = [{ seq: 1, kind: 'assignment', body: { task: 'data' }, created: 0 }]
    expect(executionGraph([evidence, report], events, detail).nodes.map(node => node.data.status)).toEqual(['running', 'pending'])
    const finished = { ...detail, state: { results: { data: { task: 'data', agent: 'analyst', content: 'Total 8', citations: ['sales'] } } } }
    expect(executionGraph([evidence, report], events, finished).nodes[0].data.status).toBe('completed')
  })
})
