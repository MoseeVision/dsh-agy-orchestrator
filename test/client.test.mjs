/**
 * Minimal render smoke test for the browser half. No DOM and no React
 * renderer: enough to catch module-level, registration and hook-shape errors.
 */


const cells = new Map()
const styles = []
const tabDefinitions = []
let openedKind = null
let rightbarOpened = null
let startedSession = null

// Enough of the hook contract to render, let async effects settle, and render
// again with the state they produced. Slots are assigned in call order, so a
// second render of the same component instance sees the loaded catalog.
let hookStore = []
let effectSlots = new Set()
let hookCursor = 0

function resetHooks() {
  hookStore = []
  effectSlots = new Set()
  hookCursor = 0
}

function renderComponent(component, props) {
  hookCursor = 0
  return component(props)
}

const React = {
  createElement(type, props, ...children) {
    return { type, props: props ?? {}, children }
  },
  useState(initial) {
    const slot = hookCursor++
    if (!(slot in hookStore)) hookStore[slot] = typeof initial === 'function' ? initial() : initial
    return [hookStore[slot], next => {
      hookStore[slot] = typeof next === 'function' ? next(hookStore[slot]) : next
    }]
  },
  useEffect(fn) {
    const slot = hookCursor++
    if (effectSlots.has(slot)) return
    effectSlots.add(slot)
    return fn()
  },
}

const spec = { id: undefined, factory: undefined }
globalThis.window = {
  __ModuleLoader__: {
    load(value) {
      spec.id = value.id
      spec.factory = value.factory
    },
  },
}
globalThis.document = {
  createElement() { return { dataset: {}, textContent: '', remove() {} } },
  head: { appendChild(node) { styles.push(node) } },
}

await import(`${new URL('../client.js', import.meta.url).href}?t=${Date.now()}`)
if (typeof spec.factory !== 'function') throw new Error('client factory did not load')

const plugin = spec.factory(name => {
  if (name === 'react') return React
  throw new Error(`unexpected require: ${name}`)
})
for (const service of ['slots', 'remote', 'remote.session', 'remote.commands', 'layout', 'sidebarRight', 'sidebarRightTabs', 'uiWorkspace', 'uiConversation']) {
  if (!plugin.inject.includes(service)) throw new Error(`client inject list missing ${service}`)
}

const statsSnapshot = {
  turns: [{
    // Before any header exists the route is genuinely unknown: this row must not
    // borrow a later turn's header (the old `headers[0]` fallback did exactly that).
    turn: 0,
    steps: [{
      turn: 0, step: 1, startTime: 500, context: 1_000, output: 10, cacheRead: 999_000, cacheWrite: 0,
      cacheHit: 0.1, tps: 10, ttft: 100, toolOutput: 0,
    }],
    events: [],
  }, {
    turn: 1,
    steps: [{
      turn: 1, step: 1, startTime: 1_000, context: 17_500, output: 911, cacheRead: 12_000, cacheWrite: 0,
      cacheHit: 0.684, tps: 111, ttft: 1_160, toolOutput: 567,
    }, {
      turn: 1, step: 2, startTime: 2_000, context: 7_000, output: 0, cacheRead: null, cacheWrite: 0,
      cacheHit: null, tps: null, ttft: null, toolOutput: 0,
    }],
    // Real logs stamp a request header a couple of milliseconds AFTER step/start.
    events: [
      { kind: 'request-header', step: null, time: 1_002, provider: 'p', model: 'm1' },
      { kind: 'request-header', step: null, time: 2_002, provider: 'q', model: 'm2' },
    ],
  }, {
    turn: 2,
    steps: [{
      turn: 2, step: 1, startTime: 3_000, context: 9_000, output: 100, cacheRead: 4_000, cacheWrite: 0,
      cacheHit: 0.444, tps: 50, ttft: 900, toolOutput: 0,
    }, {
      // No header in this step's own window: it keeps the route carried from step 1.
      turn: 2, step: 2, startTime: 4_000, context: 5_000, output: 100, cacheRead: 1_000, cacheWrite: 0,
      cacheHit: 0.2, tps: 50, ttft: 900, toolOutput: 0,
    }],
    events: [
      { kind: 'request-header', step: null, time: 3_002, provider: 'p', model: 'm1' },
    ],
  }],
  stepCount: 4,
}

const executedCommands = []

const remote = {
  session: {
    async modelCatalog() {
      return {
        ok: true,
        value: {
          groups: [
            {
              id: 'p',
              name: 'P',
              models: [{
                id: 'm1',
                name: 'M1',
                contextWindow: 272_000,
                reasoning: { efforts: [{ id: 'medium', name: '中' }, { id: 'max', name: '最高' }], defaultEffort: 'max' },
              }],
            },
            {
              id: 'q',
              name: 'Q',
              models: [{
                id: 'm2',
                name: 'M2',
                reasoning: { efforts: [{ id: 'low', name: '低' }, { id: 'high', name: '高' }], defaultEffort: 'high' },
              }],
            },
          ],
        },
      }
    },
  },
  commands: {
    async execute(sessionId, line) {
      executedCommands.push(line)
      return { ok: true, value: { result: { kind: 'success', text: 'phase: orchestrator\nplanner model: p/m1\nexecutor model: q/m2\nplan: none\nreport: none\npending: none' } } }
    },
  },
}

const ctx = {
  remote,
  effect(fn) { return fn() },
  layout: {
    openRightbar(track, fullscreen) { rightbarOpened = { track, fullscreen } },
  },
  sidebarRight: {
    openTab(kind) { openedKind = kind },
  },
  sidebarRightTabs: {
    register(definition) { tabDefinitions.push(definition); return () => {} },
  },
  uiWorkspace: {
    startSession(workspaceId, options) { startedSession = { workspaceId, options } },
  },
  uiConversation: {
    binding() {
      return {
        target(kind) {
          return kind === 'stats'
            ? { getSnapshot: () => statsSnapshot, subscribe: () => () => {} }
            : undefined
        },
      }
    },
  },
  slots: {
    inject(slot, callback) {
      const cell = callback()
      if (!cells.has(slot)) cells.set(slot, [])
      cells.get(slot).push(cell)
    },
    register(definition, component) { return { definition, component } },
  },
}

plugin.apply(ctx)

const settingsDefinition = tabDefinitions.find(definition => definition.id === 'dsh-agy-orchestrator')
const statsDefinition = tabDefinitions.find(definition => definition.id === 'dsh-agy-orchestrator-stats')
if (settingsDefinition === undefined || settingsDefinition.kind !== 'agy-orchestrator-settings') throw new Error('settings tab is not registered')
if (settingsDefinition.title() !== '编排器设置') throw new Error('settings tab title is wrong')
if (settingsDefinition.guide?.[0]?.title() !== '编排器设置') throw new Error('settings guide card is missing')
if (statsDefinition === undefined || statsDefinition.kind !== 'agy-orchestrator-stats') throw new Error('stats tab is not registered')
if (statsDefinition.title() !== '编排统计') throw new Error('stats tab title is wrong')
if (statsDefinition.guide?.[0]?.title() !== '编排统计') throw new Error('stats guide card is missing')
if (!cells.has('sidebar.right.pane.tab')) throw new Error('tab bodies are not registered')
if (!cells.has('conversation.session.header.utilities')) throw new Error('phase chip not registered')
if (cells.has('conversation.session.header.views.actions')) throw new Error('old View More row is still registered')
if (cells.has('conversation.composer.dock')) throw new Error('old composer dock panel is still registered')

const tabCells = cells.get('sidebar.right.pane.tab')
const settingsCell = tabCells.find(cell => cell.definition.key === 'dsh-agy-orchestrator')
const statsCell = tabCells.find(cell => cell.definition.key === 'dsh-agy-orchestrator-stats')
if (settingsCell === undefined || statsCell === undefined) throw new Error('a tab body key is missing')

const phase = {
  useProjection(key) {
    if (key === 'agentPreset') return 'agy-orchestrator'
    if (key === 'orchestratorPhase') {
      return {
        role: 'executor',
        planner: { provider: 'p', model: 'm1' },
        executor: { provider: 'q', model: 'm2' },
        hasPlan: true,
        hasReport: false,
      }
    }
    if (key === 'modelSelection') return { lastUsed: { provider: 'p', model: 'm1' }, next: { provider: 'p', model: 'm1' } }
    return undefined
  },
}

resetHooks()
const settingsTab = renderComponent(settingsCell.component, { ...phase, sessionId: 's1' })
if (settingsTab === null || settingsTab.type !== 'div' || settingsTab.props.className !== 'dsh-orch-tab') {
  throw new Error('settings tab body did not render')
}
const head = settingsTab.children[0]
const links = head.children[1]
const statsButton = links.children[0]
const inspectorButton = links.children[1]
if (statsButton.type !== 'button' || !String(statsButton.children).includes('统计')) {
  throw new Error('settings stats link is missing')
}
statsButton.props.onClick()
if (openedKind !== 'agy-orchestrator-stats') throw new Error('settings stats link did not open the stats tab')
if (inspectorButton.type !== 'button' || !String(inspectorButton.children).includes('会话数据诊断')) {
  throw new Error('inspector link is missing')
}
inspectorButton.props.onClick()
if (openedKind !== 'session-inspector-log') throw new Error('inspector link did not open the inspector tab')

const chip = cells.get('conversation.session.header.utilities')[0].component(phase)
if (chip.type !== 'button' || !JSON.stringify(chip.children).includes('执行')) {
  throw new Error('phase chip is wrong')
}
chip.props.onClick()
if (openedKind !== 'agy-orchestrator-stats') throw new Error('phase chip did not open the stats tab')
if (rightbarOpened === null || rightbarOpened.track !== true) throw new Error('rightbar was not opened')

// Settings tab: the effort selects come from the catalog and Apply pins them into
// the command, so a session cannot silently run on the provider default.
await new Promise(resolve => setTimeout(resolve, 0))
const loadedSettings = renderComponent(settingsCell.component, { ...phase, sessionId: 's1' })
const settingsText = JSON.stringify(loadedSettings)
if (!settingsText.includes('编排档位') || !settingsText.includes('执行档位')) {
  throw new Error('settings tab did not render the effort selects')
}
const actions = loadedSettings.children[loadedSettings.children.length - 1]
if (actions?.type !== 'div' || actions.props.className !== 'dsh-orch-actions') {
  throw new Error('settings actions row is missing')
}
await actions.children[0].props.onClick()
for (const expected of ['/planner p/m1@max', '/executor q/m2@high', '/planner default p/m1@max', '/executor default q/m2@high']) {
  if (!executedCommands.includes(expected)) {
    throw new Error(`apply did not send "${expected}" (sent: ${executedCommands.join(' | ')})`)
  }
}

const standardProjection = {
  useProjection(key) {
    if (key === 'agentPreset') return 'standard'
    return undefined
  },
}
resetHooks()
const standardTab = renderComponent(settingsCell.component, { ...standardProjection, sessionId: 's1' })
const standardEmpty = standardTab.children[1]
const newSessionButton = standardEmpty.children[2].children[0]
newSessionButton.props.onClick()
if (startedSession?.options?.agentPreset !== 'agy-orchestrator') throw new Error('new Orchestrator session button is wrong')
const standardChip = cells.get('conversation.session.header.utilities')[0].component(standardProjection)
if (standardChip !== null) throw new Error('phase chip must stay hidden outside Orchestrator Sessions')

resetHooks()
const statsTab = renderComponent(statsCell.component, { ...phase, sessionId: 's1' })
if (statsTab === null || statsTab.type !== 'div' || statsTab.props.className !== 'dsh-orch-tab') {
  throw new Error('stats tab body did not render')
}
const statsText = JSON.stringify(statsTab)
if (!statsText.includes('编排统计') || !statsText.includes('已用') || !statsText.includes('缓存命中')) {
  throw new Error('stats tab did not render the usage summary')
}
if (!statsText.includes('全局缓存命中') || !statsText.includes('12.0K')) {
  throw new Error('stats tab did not render the global cache list')
}
if (statsText.includes('未知模型')) throw new Error('cache rows failed to resolve their model')
if (!statsText.includes('m1 54.0%')) throw new Error('planner cache rows were attributed to the wrong model')
if (!statsText.includes('m2 0.0%')) throw new Error('model without cache data was not listed')
// The pre-header step must stay unattributed: the old fallback labelled it with a
// later turn's model, which is how a qwen request showed up as luna.
if (statsText.includes('999.0K')) throw new Error('a step before the first header borrowed a later route')
if (!statsText.includes('dsh-orch-cache-scroll')) throw new Error('cache list is not wrapped in a scroll container')
if (!statsText.includes('dsh-orch-seg-fill')) throw new Error('scope switch is missing the context fill strip')
const statsHead = statsTab.children[0]
const statsLinks = statsHead.children[1]
if (!String(statsLinks.children[1].children).includes('会话数据诊断')) {
  throw new Error('stats inspector link is missing')
}
statsLinks.children[1].props.onClick()
if (openedKind !== 'session-inspector-log') throw new Error('stats inspector link did not open the inspector tab')

await new Promise(resolve => setTimeout(resolve, 0))

console.log('client smoke test OK')
console.log('styles:', styles.length)
console.log('slots:', [...cells.keys()].join(', '))