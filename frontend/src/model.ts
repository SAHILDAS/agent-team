import type { Edge, Node } from '@xyflow/react'

export type Task = { id: string; description: string; role: string; dependencies: string[]; expected: string; acceptance: string }
export type Artifact = { content: string; citations: string[]; agent: string; task: string }
export type RunEvent = { seq: number; kind: string; body: Record<string, unknown>; created: number }
export type RunRow = { id: string; objective: string; provider: string; mode: string; status: string }
export type Source = { id: string; kind: 'text' | 'csv'; content: string }
export type Agent = { id: string; name: string; role: string; tools: string[]; instructions: string }
export type Team = { id: string; name: string; members: string[] }
export type Tool = { id: string; roles: string[]; arguments: object }
export type Detail = {
  id: string; status: string; snapshot: Agent[];
  input: Omit<RunRow, 'id' | 'status'> & { sources: Source[]; max_tools: number; max_steps: number };
  approval: { kind: string; version: string; content: Task[] | Artifact } | null;
  usage: Record<string, number | null>;
  state: { plan?: Task[]; results?: Record<string, Artifact>; drafts?: Record<string, Artifact>; final?: Artifact; review?: object };
}

export function executionGraph(tasks: Task[], events: RunEvent[], run: Detail): { nodes: Node[]; edges: Edge[] } {
  const levels = new Map<string, number>()
  const byId = new Map(tasks.map(task => [task.id, task]))
  const depth = (task: Task): number => {
    if (!levels.has(task.id)) levels.set(task.id, Math.max(0, ...task.dependencies.map(id => 1 + depth(byId.get(id)!))))
    return levels.get(task.id)!
  }
  const rows = new Map<number, number>()
  const nodes = tasks.map(task => {
    const level = depth(task)
    const row = rows.get(level) ?? 0
    rows.set(level, row + 1)
    const done = Boolean(run.state.results?.[task.id])
    const assigned = events.some(e => e.kind === 'assignment' && e.body.task === task.id)
    const status = done ? 'completed' : assigned ? (run.status === 'failed' || run.status === 'cancelled' ? run.status : 'running') : 'pending'
    return {
      id: task.id, position: { x: 45 + level * 325, y: 45 + row * 120 },
      data: { label: task.description, role: task.role, status }, type: 'task',
    }
  })
  const edges = tasks.flatMap(task => task.dependencies.map(id => ({ id: id + ':' + task.id, source: id, target: task.id })))
  return { nodes, edges }
}

export async function api<T>(path: string, method = 'GET', body?: unknown, key?: string): Promise<T> {
  const response = await fetch('/api/v1' + path, {
    method,
    headers: { ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), ...(key ? { 'Idempotency-Key': key } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (!response.ok) {
    const data = await response.json().catch(() => null)
    throw new Error(typeof data?.detail === 'string' ? data.detail : 'Request failed (' + response.status + ')')
  }
  if (response.status === 204) return undefined as T
  return response.json() as Promise<T>
}
