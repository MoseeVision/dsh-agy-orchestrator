import { phaseProjection } from '../index.js'

const P = (state, event) => phaseProjection.apply(state, event)
const header = (provider, model) => ({
  type: 'request/header',
  data: { header: { config: { provider, model }, adapterDefaults: { reasoningEffort: true } } },
})
const call = (name, args, callId) => ({ type: 'tool/call', data: { name, arguments: JSON.stringify(args), callId } })
const result = (callId, isError = false) => ({ type: 'tool/result', data: { message: { source: { callId }, isError } } })

let s = phaseProjection.init()
s = P(s, header('aliyun', 'planner'))
if (s.role !== 'orchestrator' || s.orchestrator?.model !== 'planner') throw new Error('header planner')
s = P(s, call('exit_plan_mode', { plan: 'PLAN-A' }, 'c1'))
if (s.pending?.call !== 'exit_plan_mode' || s.pending.plan !== 'PLAN-A') throw new Error('exit pending')
s = P(s, result('c1'))
if (s.role !== 'executor' || s.plan !== 'PLAN-A' || s.pending !== null) throw new Error('exit apply')
s = P(s, header('aliyun', 'executor'))
if (s.executor?.model !== 'executor') throw new Error('header executor')
s = P(s, call('enter_plan_mode', { reason: 'REPORT-B' }, 'c2'))
s = P(s, result('c2'))
if (s.role !== 'orchestrator' || s.report !== 'REPORT-B') throw new Error('enter apply')
s = P(s, header('aliyun', 'planner2'))
if (s.orchestrator?.model !== 'planner2') throw new Error('header planner2')

// Error result does not switch.
let e = P(phaseProjection.init(), call('exit_plan_mode', { plan: 'X' }, 'c3'))
e = P(e, result('c3', true))
if (e.role !== 'orchestrator' || e.pending !== null) throw new Error('error result')

// A user message during execution starts a planning turn.
let u = P(phaseProjection.init(), call('exit_plan_mode', { plan: 'PLAN-U' }, 'c4'))
u = P(u, result('c4'))
u = P(u, { type: 'user/message', data: { source: { kind: 'user' }, content: [] } })
if (u.role !== 'orchestrator') throw new Error('user return')

// Runtime context messages do not.
let r = P(phaseProjection.init(), call('exit_plan_mode', { plan: 'PLAN-R' }, 'c5'))
r = P(r, result('c5'))
r = P(r, { type: 'user/message', data: { source: { kind: 'runtime-context' }, content: [] } })
if (r.role !== 'executor') throw new Error('runtime context should not return')

// set_executor_model updates the executor selection.
let m = P(phaseProjection.init(), call('set_executor_model', { provider: 'p', model: 'm2' }, 'c6'))
m = P(m, result('c6'))
if (m.executor?.provider !== 'p' || m.executor?.model !== 'm2') throw new Error('set executor')

console.log('projection tests OK')