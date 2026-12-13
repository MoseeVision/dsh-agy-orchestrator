import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

// The plugin reads persisted defaults at import; isolate the test from the
// user's real ~/.dsh/storages/dsh-agy-orchestrator/settings.json.
process.env.DSH_HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-agy-orch-test-'))
const { apply, phaseProjection } = await import('../index.js')

const toolNames = () => ['read', 'write', 'edit', 'pwsh', 'glob', 'grep', 'web_search', 'web_fetch', 'skill', 'todo_write', 'ask_user_question', 'exit_plan_mode', 'enter_plan_mode', 'set_executor_model']
const registrations = new Map()
const sections = new Map()
const listeners = new Map()
const streamedRequests = []
const guarded = []
let projection
let restriction = null

const ctx = {
  logger: { warn: (...args) => console.warn('[warn]', ...args) },
  tools: {
    register(definition, options) { registrations.set(definition.name, { definition, options }) },
    guard(fn) { guarded.push(fn) },
    // 0.2.3 replaced `definitions()` with the root registry's `getAll()`.
    getAll() { return toolNames().map(name => ({ name })) },
    restrict({ allow }) {
      restriction = [...allow]
      return () => { restriction = null }
    },
  },
  systemPrompt: {
    getSectionOrder() { return 100 },
    section(section) { sections.set(section.name, section); return () => {} },
  },
  sessionProjections: {
    register(definition) {
      projection = definition
      return Promise.resolve({
        stateOf(session) {
          let state = definition.init()
          for (const event of session.events) state = definition.apply(state, event)
          return state
        },
      })
    },
    // 0.2.3-alpha.4 renamed `snapshot()` to `getProjections()`.
    getProjections(session) {
      return { values: { agentPreset: session.preset ?? 'agy-orchestrator' } }
    },
  },
  llm: {
    async resolveModelInfo() { return { reasoning: { efforts: [{ id: 'max' }] } } },
    stream(options) { streamedRequests.push(options); return [] },
  },
  agentDefaultModel: {
    currentSelection() { return { provider: 'aliyun', model: 'qwen/default', reasoningEffort: 'max' } },
  },
  inject(names, callback) { callback(ctx) },
  effect(fn) { const dispose = fn(); return dispose },
  on(name, fn) { listeners.set(name, fn); return () => {} },
  commands: {
    register(command) { registrations.set(`cmd:${command.name}`, command) },
  },
}

apply(ctx, { executor: { provider: 'aliyun', model: 'qwen/exec', reasoningEffort: 'max' } })
await new Promise(resolve => setTimeout(resolve, 0))

for (const name of ['exit_plan_mode', 'enter_plan_mode', 'set_executor_model', 'cmd:executor', 'cmd:planner', 'cmd:orchestrator']) {
  if (!registrations.has(name)) throw new Error(`missing registration: ${name}`)
}
if (!sections.has('orchestrator:role')) throw new Error('missing prompt section')
if (projection?.key !== 'orchestratorPhase') throw new Error('missing projection')
if (projection.wire === undefined) throw new Error('missing wire view')
const wireView = projection.wire.view(projection.init())
projection.wire.viewSchema.parse(wireView)

const session = {
  id: 's1',
  header: { origin: 'user' },
  events: [],
}
const agent = {
  session,
  options: { provider: 'aliyun', model: 'qwen/planner', reasoningEffort: 'max' },
  model: {
    current: () => ({ provider: 'aliyun', model: 'qwen/planner', reasoningEffort: 'max' }),
    select(selection) { session.events.push({ type: 'model/selection', data: selection }) },
  },
  ctx: {
    tools: {
      restrict({ allow }) { restriction = [...allow]; return () => { restriction = null } },
      getAll() { return toolNames().map(name => ({ name })) },
    },
  },
}

const created = listeners.get('agent/created')
if (created === undefined) throw new Error('missing agent/created listener')
await created({ agent })

// The prompt section accepts the mock agent and renders the planner prompt.
const plannerPrompt = sections.get('orchestrator:role').text({ agent })
if (!plannerPrompt.includes('planning model') || !plannerPrompt.includes('exit_plan_mode')) {
  throw new Error('planner prompt missing protocol')
}
if (restriction === null) throw new Error('planner restriction was not applied')

// The guard denies write while the projection says planner.
const guardResult = guarded[0]({ agent, name: 'write' })
if (typeof guardResult !== 'string' || !guardResult.includes('read-only')) throw new Error('guard did not deny write')

// Cross-route reasoning: each route keeps its own chain of thought and loses
// the other route's reasoning, while text and tool calls survive.
const lunaAssistant = {
  role: 'assistant',
  source: { kind: 'model', provider: 'mpa', model: 'gpt-6-luna', replayState: { provider: 'mpa', model: 'gpt-6-luna' } },
  content: [
    { type: 'reasoning', text: 'luna-private' },
    { type: 'tool-call', id: 'call-luna', name: 'write', arguments: '{}' },
  ],
}
const qwenAssistant = {
  role: 'assistant',
  source: { kind: 'model', provider: 'aliyun', model: 'qwen/planner' },
  content: [
    { type: 'reasoning', text: 'qwen-private' },
    { type: 'text', text: 'visible-plan' },
  ],
}
ctx.llm.stream({ provider: 'aliyun', model: 'qwen/planner', messages: [lunaAssistant, qwenAssistant] })
const plannerRequest = streamedRequests.at(-1)
if (plannerRequest.messages[0].content.some(block => block.type === 'reasoning')) {
  throw new Error('planner request kept the executor reasoning')
}
if (plannerRequest.messages[0].source.replayState !== undefined) {
  throw new Error('planner request kept the executor replay signature')
}
if (plannerRequest.messages[0].content[0]?.type !== 'tool-call') {
  throw new Error('planner request lost the executor tool call')
}
if (!plannerRequest.messages[1].content.some(block => block.type === 'reasoning' && block.text === 'qwen-private')) {
  throw new Error('planner request lost its own reasoning')
}

ctx.llm.stream({ provider: 'mpa', model: 'gpt-6-luna', messages: [lunaAssistant, qwenAssistant] })
const executorRequest = streamedRequests.at(-1)
if (!executorRequest.messages[0].content.some(block => block.type === 'reasoning' && block.text === 'luna-private')) {
  throw new Error('executor request lost its own reasoning')
}
if (executorRequest.messages[0].source.replayState === undefined) {
  throw new Error('executor request lost its replay signature')
}
if (executorRequest.messages[1].content.some(block => block.type === 'reasoning')) {
  throw new Error('executor request kept the planner reasoning')
}
if (!executorRequest.messages[1].content.some(block => block.type === 'text' && block.text === 'visible-plan')) {
  throw new Error('executor request lost the planner text')
}

// Simulate a successful exit_plan_mode hand-off: the tool executes before the
// loop commits its call/result events.
const exitTool = registrations.get('exit_plan_mode')
const exitResult = await exitTool.definition.execute({ plan: 'PLAN-1' }, { agent, signal: new AbortController().signal })
if (exitResult.phase !== 'executor') throw new Error('exit execute did not switch')
if (!session.events.some(event => event.type === 'model/selection' && event.data.model === 'qwen/exec')) {
  throw new Error('executor model was not selected')
}
session.events.push({
  type: 'tool/call',
  data: { name: 'exit_plan_mode', arguments: JSON.stringify({ plan: 'PLAN-1' }), callId: 'c1' },
})
session.events.push({ type: 'tool/result', data: { message: { source: { callId: 'c1' }, isError: false } } })
const afterExit = projection.apply(
  projection.apply(projection.init(), session.events.find(event => event.type === 'tool/call')),
  session.events.find(event => event.type === 'tool/result'),
)
if (afterExit.role !== 'executor' || afterExit.plan !== 'PLAN-1') throw new Error('exit fold failed')
const executorPrompt = sections.get('orchestrator:role').text({ agent })
if (executorPrompt.includes('<plan>') || executorPrompt.includes('PLAN-1')) {
  throw new Error('executor prompt must not embed the dynamic plan')
}
if (!executorPrompt.includes('most recent `exit_plan_mode` call')) {
  throw new Error('executor prompt lost the plan reference')
}
if (!session.events.some(event => event.type === 'tool/call' && JSON.stringify(event.data).includes('PLAN-1'))) {
  throw new Error('plan is not in the transcript')
}
if (plannerPrompt.includes('<executor_report>')) {
  throw new Error('planner prompt must not embed the dynamic report')
}

// A second plan must not change the executor system prompt: the plan lives in
// the transcript, so the provider prefix stays cacheable across turns.
const stablePrompt = sections.get('orchestrator:role').text({ agent })
session.events.push({
  type: 'tool/call',
  data: { name: 'exit_plan_mode', arguments: JSON.stringify({ plan: 'PLAN-2' }), callId: 'c2' },
})
session.events.push({ type: 'tool/result', data: { message: { source: { callId: 'c2' }, isError: false } } })
const afterSecondPlan = sections.get('orchestrator:role').text({ agent })
if (afterSecondPlan !== stablePrompt) throw new Error('executor prompt changed with the plan')
if (afterSecondPlan.includes('PLAN-2')) throw new Error('second plan leaked into the system prompt')

// A session created standard and switched to orchestrator must get the
// planner restriction on the next pre-step, even though agent/created ran while
// the session was still standard.
const freshSession = { id: 's2', header: { origin: 'user' }, events: [], preset: 'standard' }
const freshAgent = { ...agent, session: freshSession }
restriction = null
const preStep = listeners.get('agent/pre-step')
await created({ agent: freshAgent })
if (restriction !== null) throw new Error('standard session was restricted')
await preStep({ agent: freshAgent, messages: [] }, () => {})
if (restriction !== null) throw new Error('standard session was restricted')
if (sections.get('orchestrator:role').text({ agent: freshAgent }) !== '') throw new Error('standard session got the orchestrator prompt')
if (guarded[0]({ agent: freshAgent, name: 'write' }) !== undefined) throw new Error('standard session was guarded')
freshSession.preset = 'agy-orchestrator'
listeners.get('session/event')(freshSession, { type: 'agent-preset/selected', data: { agentPreset: 'agy-orchestrator' } })
if (!Array.isArray(restriction) || !restriction.includes('read') || restriction.includes('write')) {
  throw new Error('preset switch did not inject the planner restriction')
}
await preStep({ agent: freshAgent, messages: [] }, () => {})
if (!Array.isArray(restriction) || !restriction.includes('read') || restriction.includes('write')) {
  throw new Error('switched session did not get the planner restriction')
}
if (!sections.get('orchestrator:role').text({ agent: freshAgent }).includes('planning model')) {
  throw new Error('switched session did not get the planner prompt')
}
if (typeof guarded[0]({ agent: freshAgent, name: 'write' }) !== 'string') {
  throw new Error('switched session did not get the planner guard')
}
const inboxSession = { id: 's3', header: { origin: 'user' }, events: [], preset: 'agy-orchestrator' }
const inboxAgent = { ...agent, session: inboxSession }
restriction = null
listeners.get('agent/inbox/claimed')({ agent: inboxAgent, message: { source: { kind: 'user' } } })
if (!Array.isArray(restriction) || !restriction.includes('read') || restriction.includes('write')) {
  throw new Error('first user message did not inject the planner restriction')
}

// Round trip: planner -> executor -> planner must restore exactly the same
// fixed planner allow-list, while the executor has no restriction.
const firstPlannerTools = [...restriction]
const roundTripExit = registrations.get('exit_plan_mode')
await roundTripExit.definition.execute({ plan: 'PLAN-3' }, { agent: freshAgent, signal: new AbortController().signal })
if (restriction !== null) throw new Error('executor kept the planner restriction')
freshSession.events.push({
  type: 'tool/call',
  data: { name: 'exit_plan_mode', arguments: JSON.stringify({ plan: 'PLAN-3' }), callId: 'c3' },
})
freshSession.events.push({ type: 'tool/result', data: { message: { source: { callId: 'c3' }, isError: false } } })
await preStep({ agent: freshAgent, messages: [] }, () => {})
if (restriction !== null) throw new Error('executor pre-step kept the planner restriction')
const roundTripEnter = registrations.get('enter_plan_mode')
await roundTripEnter.definition.execute({ reason: 'done' }, { agent: freshAgent, signal: new AbortController().signal })
if (!Array.isArray(restriction)) throw new Error('planner restriction was not restored')
if (JSON.stringify([...restriction]) !== JSON.stringify(firstPlannerTools)) {
  throw new Error('planner tool set changed after the round trip')
}

// Effort is part of the route: `/planner provider/model@effort` must record and
// select it, and a missing level must be rejected rather than silently dropped.
const plannerCommand = registrations.get('cmd:planner')
// Put the *folded* phase back on the planner side: the projection reads committed
// tool events, not just the execute() call above.
freshSession.events.push({
  type: 'tool/call',
  data: { name: 'enter_plan_mode', arguments: JSON.stringify({ reason: 'done' }), callId: 'c4' },
})
freshSession.events.push({ type: 'tool/result', data: { message: { source: { callId: 'c4' }, isError: false } } })
// `freshAgent` reuses `agent.model`, whose select() writes into the original
// session's event list, so watch that list for the recorded selection.
const selectionMark = session.events.length
const selected = await plannerCommand.handler({ agent: freshAgent, rawInput: 'aliyun/qwen/planner@max' })
if (selected.kind !== 'success') throw new Error(`effort route was rejected: ${selected.text}`)
const selectionEvent = session.events.slice(selectionMark).filter(event => event.type === 'model/selection').at(-1)
if (selectionEvent?.data.reasoningEffort !== 'max') throw new Error('effort did not reach the selection')
const savedDefault = await plannerCommand.handler({ agent: freshAgent, rawInput: 'default aliyun/qwen/planner@max' })
if (savedDefault.kind !== 'success' || !savedDefault.text.includes('@max')) {
  throw new Error(`default effort was not confirmed: ${savedDefault.text}`)
}
const persistedState = JSON.parse(fs.readFileSync(path.join(process.env.DSH_HOME, 'storages', 'dsh-agy-orchestrator', 'settings.json'), 'utf8'))
if (persistedState.defaultPlanner?.reasoningEffort !== 'max') throw new Error('default effort was not persisted')
const unsupported = await plannerCommand.handler({ agent: freshAgent, rawInput: 'aliyun/qwen/planner@bogus' })
if (unsupported.kind !== 'error') throw new Error('unsupported effort level was accepted')

// 0.2.3 renamed the Office tools to `document_*`; a preset that still names the
// old package fails to compose and the whole mode disappears.
const patchText = fs.readFileSync(new URL('../cordis.patch.yml', import.meta.url), 'utf8')
if (patchText.includes('dsh-tool-office')) throw new Error('the preset still names the removed dsh-tool-office package')
if (!patchText.includes("'@deepseek-ai/dsh-tool-document'")) throw new Error('the preset lost its document tools row')

// The root-level client-discovery row must not register any Host behavior.
apply(undefined, { clientOnly: true })

console.log('apply/registration tests OK')
console.log('planner prompt chars:', plannerPrompt.length)
console.log('executor prompt chars:', executorPrompt.length)
