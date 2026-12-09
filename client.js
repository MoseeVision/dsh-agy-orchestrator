/**
 * Browser half of the Orchestrator bundle.
 *
 * The settings live in a Session right-Sidebar tab, next to the shipped
 * "会话数据诊断" tab, and in the right-Sidebar guide (the "开始" card list).
 * The Session header keeps a small 编排 / 执行 chip that opens the same tab.
 *
 * All model and command work goes through existing Host entry points:
 * `ctx.remote.session.modelCatalog()` and `ctx.remote.commands.execute()`.
 */

window.__ModuleLoader__.load({
  id: 'dsh-agy-orchestrator',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    const TAB_ID = 'dsh-agy-orchestrator'
    const TAB_KIND = 'agy-orchestrator-settings'
    const STATS_ID = 'dsh-agy-orchestrator-stats'
    const STATS_KIND = 'agy-orchestrator-stats'
    const INSPECTOR_KIND = 'session-inspector-log'

    const CSS = `
      .dsh-orch-chip {
        display: inline-flex; align-items: center; gap: 5px;
        padding: 1px 7px; border: 1px solid rgba(127, 127, 127, 0.28);
        border-radius: 999px; background: rgba(64, 132, 255, 0.10);
        color: inherit; font: inherit; font-size: 10.5px; line-height: 17px;
        cursor: pointer; white-space: nowrap;
      }
      .dsh-orch-chip:hover { background: rgba(64, 132, 255, 0.18); }
      .dsh-orch-tab {
        display: flex; flex-direction: column; gap: 9px;
        height: 100%; min-height: 0; overflow: auto;
        padding: 10px 12px 18px; color: inherit; font: inherit;
      }
      .dsh-orch-tab-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; }
      .dsh-orch-tab-title { font-size: 14px; font-weight: 650; line-height: 1.3; }
      .dsh-orch-hint { opacity: 0.66; font-size: 11px; line-height: 1.45; }
      .dsh-orch-link {
        border: 0; background: transparent; color: inherit; opacity: 0.72;
        font: inherit; font-size: 11px; cursor: pointer; padding: 2px 0;
        white-space: nowrap;
      }
      .dsh-orch-link:hover { opacity: 1; }
      .dsh-orch-phase-card {
        display: flex; flex-direction: column; gap: 5px;
        padding: 8px 9px; border: 1px solid rgba(127, 127, 127, 0.24);
        border-radius: 8px; background: rgba(127, 127, 127, 0.06);
      }
      .dsh-orch-phase-row { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
      .dsh-orch-phase-pill {
        display: inline-flex; align-items: center; gap: 4px;
        padding: 1px 6px; border-radius: 999px;
        background: rgba(64, 132, 255, 0.16); font-size: 10px; font-weight: 600;
      }
      .dsh-orch-model-line { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; font-size: 11px; }
      .dsh-orch-model-line span { opacity: 0.6; flex: none; }
      .dsh-orch-model-line b { font-weight: 600; text-align: right; overflow-wrap: anywhere; }
      .dsh-orch-field { display: flex; flex-direction: column; gap: 4px; font-size: 11px; }
      .dsh-orch-field > span { opacity: 0.7; }
      .dsh-orch-field select {
        width: 100%; padding: 6px 8px;
        border: 1px solid rgba(127, 127, 127, 0.3); border-radius: 7px;
        background: transparent; color: inherit; font: inherit; font-size: 12px;
      }
      .dsh-orch-check { display: flex; align-items: center; gap: 6px; font-size: 11px; opacity: 0.88; }
      .dsh-orch-check input { accent-color: #4084ff; }
      .dsh-orch-actions { display: flex; gap: 6px; margin-top: 1px; }
      .dsh-orch-actions button {
        flex: 1; padding: 6px 10px; border: 1px solid rgba(127, 127, 127, 0.3);
        border-radius: 7px; background: transparent; color: inherit;
        font: inherit; font-size: 12px; cursor: pointer;
      }
      .dsh-orch-actions button[data-primary="true"] {
        border-color: transparent; background: #4084ff; color: #fff;
      }
      .dsh-orch-actions button:disabled { opacity: 0.5; cursor: default; }
      .dsh-orch-error { color: #e5484d; font-size: 11px; white-space: pre-wrap; line-height: 1.5; }
      .dsh-orch-ok { color: #30a46c; font-size: 11px; line-height: 1.5; }
      .dsh-orch-empty {
        padding: 10px; border: 1px solid rgba(127, 127, 127, 0.22);
        border-radius: 8px; opacity: 0.78; font-size: 12px; line-height: 1.5;
      }
      .dsh-orch-empty-actions { display: flex; gap: 6px; margin-top: 8px; }
      .dsh-orch-empty-actions button {
        padding: 5px 10px; border: 1px solid rgba(127, 127, 127, 0.3);
        border-radius: 7px; background: transparent; color: inherit;
        font: inherit; font-size: 11px; cursor: pointer;
      }
      .dsh-orch-head-links { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; justify-content: flex-end; }
      .dsh-orch-seg {
        position: relative; display: flex; gap: 3px; padding: 2px 2px 8px;
        border: 1px solid rgba(127, 127, 127, 0.24); border-radius: 8px;
        background: rgba(127, 127, 127, 0.06);
      }
      .dsh-orch-seg-fill {
        position: absolute; left: 2px; right: 2px; bottom: 2px;
        display: flex; height: 3px; border-radius: 999px;
        background: rgba(127, 127, 127, 0.16); overflow: hidden;
      }
      .dsh-orch-seg-fill > i { display: block; height: 100%; }
      .dsh-orch-seg-fill > i[data-kind="cached"] { background: #30a46c; }
      .dsh-orch-seg-fill > i[data-kind="fresh"] { background: #4084ff; }
      .dsh-orch-seg button {
        flex: 1; min-width: 0; border: 0; border-radius: 5px; background: transparent;
        color: inherit; font: inherit; font-size: 10px; line-height: 1.35;
        padding: 4px 5px; cursor: pointer; opacity: 0.72; text-align: left;
      }
      .dsh-orch-seg button[data-active="true"] { background: rgba(64, 132, 255, 0.16); opacity: 1; font-weight: 600; }
      .dsh-orch-seg button small { display: block; font-size: 9px; font-weight: 400; opacity: 0.7; overflow: hidden; text-overflow: ellipsis; }
      .dsh-orch-card {
        display: flex; flex-direction: column; gap: 6px;
        padding: 8px 9px; border: 1px solid rgba(127, 127, 127, 0.24);
        border-radius: 8px;
      }
      .dsh-orch-card-head { display: flex; align-items: baseline; justify-content: space-between; gap: 6px; font-size: 11px; }
      .dsh-orch-card-head b { font-size: 12px; font-weight: 650; }
      .dsh-orch-bar { height: 5px; border-radius: 999px; background: rgba(127, 127, 127, 0.18); overflow: hidden; }
      .dsh-orch-bar > i { display: block; height: 100%; border-radius: 999px; background: #4084ff; }
      .dsh-orch-kv { display: flex; align-items: baseline; justify-content: space-between; gap: 6px; font-size: 11px; }
      .dsh-orch-kv span { opacity: 0.6; }
      .dsh-orch-kv b { font-weight: 600; text-align: right; }
      .dsh-orch-stat-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
      .dsh-orch-stat { border: 1px solid rgba(127, 127, 127, 0.2); border-radius: 7px; padding: 6px 8px; }
      .dsh-orch-stat span { display: block; font-size: 9px; opacity: 0.6; }
      .dsh-orch-stat b { display: block; margin-top: 1px; font-size: 13px; font-weight: 650; }
      .dsh-orch-spark { display: flex; align-items: flex-end; gap: 2px; height: 30px; }
      .dsh-orch-spark i { flex: 1; min-width: 2px; border-radius: 2px 2px 0 0; background: rgba(64, 132, 255, 0.55); }
      .dsh-orch-spark i[data-latest="true"] { background: #4084ff; }
      .dsh-orch-cache-models { display: flex; flex-wrap: wrap; gap: 3px 8px; font-size: 10px; opacity: 0.72; }
      .dsh-orch-cache-scroll {
        display: flex; flex-direction: column; gap: 1px;
        max-height: 480px; overflow-y: auto; overscroll-behavior: contain;
      }
      .dsh-orch-cache-row { display: flex; align-items: center; gap: 5px; font-size: 10px; line-height: 1.5; }
      .dsh-orch-cache-time { flex: none; width: 42px; opacity: 0.5; font-variant-numeric: tabular-nums; }
      .dsh-orch-cache-model { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .dsh-orch-cache-track { flex: none; width: 44px; height: 4px; border-radius: 999px; background: rgba(127, 127, 127, 0.18); overflow: hidden; }
      .dsh-orch-cache-track > i { display: block; height: 100%; border-radius: 999px; background: #4084ff; }
      .dsh-orch-cache-tokens { flex: none; width: 64px; text-align: right; opacity: 0.72; font-variant-numeric: tabular-nums; }
      .dsh-orch-cache-pct { flex: none; width: 38px; text-align: right; font-weight: 600; font-variant-numeric: tabular-nums; }
    `

    const routeOf = (selection) => selection === null || selection === undefined
      ? ''
      : `${selection.provider}/${selection.model}`

    const shortModel = (selection) => {
      if (selection === null || selection === undefined) return ''
      const id = selection.model
      const slash = id.lastIndexOf('/')
      const short = slash === -1 ? id : id.slice(slash + 1)
      return short.length > 20 ? `${short.slice(0, 18)}…` : short
    }

    const formatTokenShort = (value) => {
      if (value === null || value === undefined || !Number.isFinite(value)) return '—'
      if (value >= 10_000_000) return `${(value / 1_000_000).toFixed(1)}M`
      return value >= 1_000 ? `${(value / 1_000).toFixed(1)}K` : String(Math.round(value))
    }

    const formatPercent = (value) => value === null || value === undefined || !Number.isFinite(value)
      ? '—'
      : `${(value * 100).toFixed(1)}%`

    const formatSeconds = (value) => value === null || value === undefined || !Number.isFinite(value)
      ? '—'
      : `${(value / 1_000).toFixed(2)} s`

    const formatClock = (value) => {
      if (typeof value !== 'number' || !Number.isFinite(value)) return '—'
      const date = new Date(value)
      const pad = (part) => String(part).padStart(2, '0')
      return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
    }

    const sumField = (steps, field) => steps.reduce((sum, step) => {
      const value = step[field]
      return sum + (typeof value === 'number' && Number.isFinite(value) ? value : 0)
    }, 0)

    const parseDescribe = (text) => {
      const fields = {}
      for (const line of String(text ?? '').split('\n')) {
        const colon = line.indexOf(':')
        if (colon <= 0) continue
        fields[line.slice(0, colon).trim()] = line.slice(colon + 1).trim()
      }
      return fields
    }

    const allRoutes = (catalog) => {
      const routes = []
      for (const group of catalog?.groups ?? []) {
        for (const model of group.models ?? []) {
          const efforts = Array.isArray(model.reasoning?.efforts)
            ? model.reasoning.efforts
              .filter(effort => typeof effort?.id === 'string' && effort.id !== '')
              .map(effort => ({
                id: effort.id,
                name: typeof effort.name === 'string' && effort.name !== '' ? effort.name : effort.id,
              }))
            : []
          routes.push({
            value: `${group.id}/${model.id}`,
            label: `${group.name || group.id} · ${model.name || model.id}`,
            group: group.name || group.id,
            contextWindow: typeof model.contextWindow === 'number' ? model.contextWindow : null,
            efforts,
            ...(typeof model.reasoning?.defaultEffort === 'string'
              ? { defaultEffort: model.reasoning.defaultEffort }
              : {}),
          })
        }
      }
      return routes
    }

    const runCommand = async (ctx, sessionId, line) => {
      const result = await ctx.remote.commands.execute(sessionId, line, [])
      if (!result.ok) throw new Error(`${result.error.code}: ${result.error.message}`)
      if (result.value === undefined) throw new Error(`unknown command: ${line}`)
      if (result.value.result.kind === 'error') throw new Error(result.value.result.text)
      return result.value.result
    }

    const loadCatalog = async (ctx) => {
      const result = await ctx.remote.session.modelCatalog()
      if (!result.ok) throw new Error(`${result.error.code}: ${result.error.message}`)
      return result.value
    }

    function OrchestratorIcon(props) {
      return h('svg', {
        width: 16, height: 16, viewBox: '0 0 16 16', fill: 'none',
        'aria-hidden': true, ...props,
      },
      h('path', {
        d: 'M3 5.5h10M3 10.5h10M5.5 3v10M10.5 3v10',
        stroke: 'currentColor', strokeWidth: 1.2, strokeLinecap: 'round', opacity: 0.8,
      }))
    }

    return {
      inject: ['slots', 'remote', 'remote.session', 'remote.commands', 'layout', 'sidebarRight', 'sidebarRightTabs', 'uiWorkspace', 'uiConversation'],
      apply(ctx) {
        const style = document.createElement('style')
        style.dataset.dshOrchestrator = ''
        style.textContent = CSS
        document.head.appendChild(style)
        ctx.effect(() => () => { style.remove() }, 'dsh-agy-orchestrator: client styles')

        function routeSelect(value, onChange, routesFor) {
          const groups = new Map()
          for (const route of routesFor) {
            const group = route.group || 'models'
            if (!groups.has(group)) groups.set(group, [])
            groups.get(group).push(route)
          }
          const options = []
          if (value === '') options.push(h('option', { key: '__default', value: '' }, '使用默认'))
          for (const [group, items] of groups) {
            options.push(h('optgroup', { key: group, label: group },
              items.map(route => h('option', { key: route.value, value: route.value }, route.label))))
          }
          return h('select', {
            value,
            onChange: event => onChange(event.target.value),
          }, options)
        }

        function effortSelect(value, onChange, efforts) {
          return h('select', {
            value,
            onChange: event => onChange(event.target.value),
          },
          h('option', { key: '__default', value: '' }, '服务商默认（不固定）'),
          ...efforts.map(effort => h('option', { key: effort.id, value: effort.id }, effort.name)))
        }

        /** `provider/model@effort` -> its two halves; the model id may itself contain "/". */
        function splitSelection(value) {
          const text = String(value ?? '')
          const at = text.lastIndexOf('@')
          return at > 0
            ? { route: text.slice(0, at), effort: text.slice(at + 1) }
            : { route: text, effort: '' }
        }

        function joinSelection(route, effort) {
          if (route === '') return ''
          return effort === '' ? route : `${route}@${effort}`
        }

        function recommendedEffort(entry) {
          if (entry === undefined || entry.efforts.length === 0) return ''
          if (entry.defaultEffort !== undefined
            && entry.efforts.some(effort => effort.id === entry.defaultEffort)) {
            return entry.defaultEffort
          }
          return entry.efforts[entry.efforts.length - 1].id
        }

        function useSessionStats(sessionId) {
          const read = () => {
            try {
              const target = ctx.uiConversation.binding(sessionId)?.target('stats')
              return target?.getSnapshot() ?? null
            } catch {
              return null
            }
          }
          const [snapshot, setSnapshot] = React.useState(read)
          React.useEffect(() => {
            let target
            try {
              target = ctx.uiConversation.binding(sessionId)?.target('stats')
            } catch {
              return undefined
            }
            if (target === undefined || target === null) return undefined
            setSnapshot(target.getSnapshot() ?? null)
            if (typeof target.subscribe !== 'function') return undefined
            return target.subscribe(() => setSnapshot(target.getSnapshot() ?? null))
          }, [sessionId])
          return snapshot
        }

        function SettingsTab(props) {
          const sessionId = props.sessionId
          const preset = props.useProjection('agentPreset')
          const orchestratorPreset = preset === 'agy-orchestrator'
          const phase = props.useProjection('orchestratorPhase')
          const modelSelection = props.useProjection('modelSelection')
          const [catalog, setCatalog] = React.useState(null)
          const [planner, setPlanner] = React.useState('')
          const [executor, setExecutor] = React.useState('')
          const [plannerEffort, setPlannerEffort] = React.useState('')
          const [executorEffort, setExecutorEffort] = React.useState('')
          const [initialPlanner, setInitialPlanner] = React.useState('')
          const [initialExecutor, setInitialExecutor] = React.useState('')
          const [saveDefault, setSaveDefault] = React.useState(true)
          const [busy, setBusy] = React.useState(false)
          const [commandReady, setCommandReady] = React.useState(false)
          const [reload, setReload] = React.useState(0)
          const [error, setError] = React.useState(null)
          const [message, setMessage] = React.useState(null)

          React.useEffect(() => {
            if (!orchestratorPreset) {
              setCommandReady(false)
              setError(null)
              setMessage(null)
              return undefined
            }
            let cancelled = false
            setError(null)
            setMessage(null)
            // `initialX` keeps exactly what the session uses now (route, maybe @effort).
            // When no effort is recorded yet, preselect the model's own effort so the
            // first Apply pins it instead of leaving the provider default in charge.
            const adopt = (plannerValue, executorValue, catalogValue) => {
              const knownRoutes = allRoutes(catalogValue)
              const plannerParts = splitSelection(plannerValue ?? '')
              const executorParts = splitSelection(executorValue ?? '')
              const plannerEntry = knownRoutes.find(route => route.value === plannerParts.route)
              const executorEntry = knownRoutes.find(route => route.value === executorParts.route)
              const nextPlannerEffort = plannerParts.effort || recommendedEffort(plannerEntry)
              const nextExecutorEffort = executorParts.effort || recommendedEffort(executorEntry)
              setPlanner(plannerParts.route)
              setExecutor(executorParts.route)
              setPlannerEffort(nextPlannerEffort)
              setExecutorEffort(nextExecutorEffort)
              setInitialPlanner(plannerParts.route === '' ? '' : plannerValue ?? '')
              setInitialExecutor(executorParts.route === '' ? '' : executorValue ?? '')
            }
            ;(async () => {
              try {
                const cat = await loadCatalog(ctx)
                if (cancelled) return
                setCatalog(cat)

                let described
                try {
                  described = await ctx.remote.commands.execute(sessionId, '/orchestrator', [])
                } catch {
                  described = undefined
                }
                if (cancelled) return

                if (described === undefined) {
                  setCommandReady(false)
                  const fallbackPlanner = routeOf(phase?.planner)
                    || routeOf(modelSelection?.lastUsed)
                  adopt(fallbackPlanner, routeOf(phase?.executor), cat)
                  return
                }
                if (!described.ok) {
                  setCommandReady(false)
                  setError(`${described.error.code}: ${described.error.message}`)
                  return
                }
                if (described.value === undefined || described.value.result.kind === 'error') {
                  setCommandReady(false)
                  const fallbackPlanner = routeOf(phase?.planner)
                    || routeOf(modelSelection?.lastUsed)
                  adopt(fallbackPlanner, routeOf(phase?.executor), cat)
                  return
                }

                setCommandReady(true)
                const fields = parseDescribe(described.value.result.text)
                const fallbackPlanner = routeOf(phase?.planner)
                  || routeOf(modelSelection?.next)
                  || routeOf(modelSelection?.lastUsed)
                const chosenPlanner = fields['planner model'] !== undefined
                  && fields['planner model'] !== 'not configured'
                  ? fields['planner model']
                  : fallbackPlanner
                const chosenExecutor = fields['executor model'] !== undefined
                  && fields['executor model'] !== 'not configured'
                  ? fields['executor model']
                  : routeOf(phase?.executor)
                adopt(chosenPlanner, chosenExecutor, cat)
              } catch (failure) {
                if (!cancelled) setError(failure instanceof Error ? failure.message : String(failure))
              }
            })()
            return () => { cancelled = true }
          }, [orchestratorPreset, sessionId, reload])

          const routes = allRoutes(catalog)
          const ensureOption = (value) => {
            if (value === '' || routes.some(route => route.value === value)) return routes
            return [{ value, label: value, group: 'current' }, ...routes]
          }
          const plannerRoutes = ensureOption(planner)
          const executorRoutes = ensureOption(executor)
          const plannerEntry = routes.find(route => route.value === planner)
          const executorEntry = routes.find(route => route.value === executor)
          const plannerEfforts = plannerEntry?.efforts ?? []
          const executorEfforts = executorEntry?.efforts ?? []

          const apply = async () => {
            if (!commandReady) return
            setBusy(true)
            setError(null)
            setMessage(null)
            try {
              const plannerValue = joinSelection(planner, plannerEffort)
              const executorValue = joinSelection(executor, executorEffort)
              const lines = []
              if (plannerValue !== '' && plannerValue !== initialPlanner) lines.push(`/planner ${plannerValue}`)
              if (executorValue !== '' && executorValue !== initialExecutor) lines.push(`/executor ${executorValue}`)
              if (saveDefault) {
                if (plannerValue !== '') lines.push(`/planner default ${plannerValue}`)
                if (executorValue !== '') lines.push(`/executor default ${executorValue}`)
              }
              for (const line of lines) await runCommand(ctx, sessionId, line)
              setInitialPlanner(plannerValue)
              setInitialExecutor(executorValue)
              setMessage(lines.length === 0 ? '没有需要应用的改动' : '已应用')
            } catch (failure) {
              setError(failure instanceof Error ? failure.message : String(failure))
            } finally {
              setBusy(false)
            }
          }

          const openInspector = () => {
            try {
              ctx.layout.openRightbar(true, false)
              ctx.sidebarRight.openTab(INSPECTOR_KIND)
            } catch (failure) {
              setError(failure instanceof Error ? failure.message : String(failure))
            }
          }

          const openStats = () => {
            try {
              ctx.layout.openRightbar(true, false)
              ctx.sidebarRight.openTab(STATS_KIND)
            } catch (failure) {
              setError(failure instanceof Error ? failure.message : String(failure))
            }
          }

          const createSession = () => {
            try {
              ctx.uiWorkspace.startSession(undefined, { agentPreset: 'agy-orchestrator' })
            } catch (failure) {
              setError(failure instanceof Error ? failure.message : String(failure))
            }
          }

          const head = h('div', { className: 'dsh-orch-tab-head' },
            h('div', null,
              h('div', { className: 'dsh-orch-tab-title' }, '编排器设置'),
              h('div', { className: 'dsh-orch-hint' }, '两阶段共用同一份对话；编排只读，执行器用全量工具。')),
            h('div', { className: 'dsh-orch-head-links' },
              h('button', { type: 'button', className: 'dsh-orch-link', onClick: openStats }, '统计'),
              h('button', { type: 'button', className: 'dsh-orch-link', onClick: openInspector }, '会话数据诊断')))

          if (!orchestratorPreset) {
            return h('div', { className: 'dsh-orch-tab' },
              head,
              h('div', { className: 'dsh-orch-empty' },
                h('div', null, '当前会话不是 AGY Orchestrator 预设。'),
                h('div', { className: 'dsh-orch-hint', style: { marginTop: 6 } }, '新建一个 AGY Orchestrator 会话后，在这里设置编排与执行模型。'),
                h('div', { className: 'dsh-orch-empty-actions' },
                  h('button', { type: 'button', onClick: createSession }, '新建 AGY Orchestrator 会话'))))
          }

          return h('div', { className: 'dsh-orch-tab' },
            head,
            h('div', { className: 'dsh-orch-phase-card' },
              h('div', { className: 'dsh-orch-phase-row' },
                h('span', { className: 'dsh-orch-phase-pill' }, phase?.role === 'executor' ? '执行阶段' : '编排阶段'),
                h('span', { className: 'dsh-orch-hint' },
                  `${phase?.hasPlan ? '已有计划' : '尚无计划'} · ${phase?.hasReport ? '报告已交回' : '报告未交回'}`)),
              h('div', { className: 'dsh-orch-model-line' },
                h('span', null, '编排'),
                h('b', { title: routeOf(phase?.planner) || '未记录' }, shortModel(phase?.planner) || '未记录')),
              h('div', { className: 'dsh-orch-model-line' },
                h('span', null, '执行'),
                h('b', { title: routeOf(phase?.executor) || '未记录' }, shortModel(phase?.executor) || '未记录'))),
            h('label', { className: 'dsh-orch-field' },
              h('span', null, '编排模型'),
              routeSelect(planner, value => {
                setPlanner(value)
                const entry = routes.find(route => route.value === value)
                setPlannerEffort(recommendedEffort(entry))
              }, plannerRoutes)),
            plannerEfforts.length === 0 ? null : h('label', { className: 'dsh-orch-field' },
              h('span', null, '编排档位'),
              effortSelect(plannerEffort, setPlannerEffort, plannerEfforts)),
            h('label', { className: 'dsh-orch-field' },
              h('span', null, '执行模型'),
              routeSelect(executor, value => {
                setExecutor(value)
                const entry = routes.find(route => route.value === value)
                setExecutorEffort(recommendedEffort(entry))
              }, executorRoutes)),
            executorEfforts.length === 0 ? null : h('label', { className: 'dsh-orch-field' },
              h('span', null, '执行档位'),
              effortSelect(executorEffort, setExecutorEffort, executorEfforts)),
            h('div', { className: 'dsh-orch-hint' },
              '档位会写进每次请求；固定后缓存不会被档位变化打断。“服务商默认”是不指定，由对方决定。'),
            h('label', { className: 'dsh-orch-check' },
              h('input', {
                type: 'checkbox',
                checked: saveDefault,
                onChange: event => setSaveDefault(event.target.checked),
              }),
              '同时设为新会话默认'),
            commandReady ? null : h('div', { className: 'dsh-orch-empty' },
              h('div', null, '命令暂不可用；会话可能还没启动。'),
              h('div', { className: 'dsh-orch-hint', style: { marginTop: 6 } }, '发送第一条消息后点“重新检查”，或直接关掉本页再打开。'),
              h('div', { className: 'dsh-orch-empty-actions' },
                h('button', { type: 'button', onClick: () => setReload(value => value + 1) }, '重新检查'))),
            error === null ? null : h('div', { className: 'dsh-orch-error' }, error),
            message === null ? null : h('div', { className: 'dsh-orch-ok' }, message),
            h('div', { className: 'dsh-orch-actions' },
              h('button', { type: 'button', disabled: busy || !commandReady, onClick: apply }, busy ? '应用中…' : '应用')))
        }

        function StatsTab(props) {
          const sessionId = props.sessionId
          const preset = props.useProjection('agentPreset')
          const phase = props.useProjection('orchestratorPhase')
          const orchestratorPreset = preset === 'agy-orchestrator'
          const stats = useSessionStats(sessionId)
          const [catalog, setCatalog] = React.useState(null)
          const [scope, setScope] = React.useState('all')
          const [error, setError] = React.useState(null)

          React.useEffect(() => {
            if (!orchestratorPreset) return undefined
            let cancelled = false
            ;(async () => {
              try {
                const cat = await loadCatalog(ctx)
                if (!cancelled) setCatalog(cat)
              } catch (failure) {
                if (!cancelled) setError(failure instanceof Error ? failure.message : String(failure))
              }
            })()
            return () => { cancelled = true }
          }, [orchestratorPreset])

          const openInspector = () => {
            try {
              ctx.layout.openRightbar(true, false)
              ctx.sidebarRight.openTab(INSPECTOR_KIND)
            } catch (failure) {
              setError(failure instanceof Error ? failure.message : String(failure))
            }
          }
          const openSettings = () => {
            try {
              ctx.layout.openRightbar(true, false)
              ctx.sidebarRight.openTab(TAB_KIND)
            } catch (failure) {
              setError(failure instanceof Error ? failure.message : String(failure))
            }
          }
          const createSession = () => {
            try {
              ctx.uiWorkspace.startSession(undefined, { agentPreset: 'agy-orchestrator' })
            } catch (failure) {
              setError(failure instanceof Error ? failure.message : String(failure))
            }
          }

          const head = h('div', { className: 'dsh-orch-tab-head' },
            h('div', null,
              h('div', { className: 'dsh-orch-tab-title' }, '编排统计'),
              h('div', { className: 'dsh-orch-hint' }, '按阶段看 Token、缓存和速度。')),
            h('div', { className: 'dsh-orch-head-links' },
              h('button', { type: 'button', className: 'dsh-orch-link', onClick: openSettings }, '设置'),
              h('button', { type: 'button', className: 'dsh-orch-link', onClick: openInspector }, '会话数据诊断')))

          if (!orchestratorPreset) {
            return h('div', { className: 'dsh-orch-tab' },
              head,
              h('div', { className: 'dsh-orch-empty' },
                h('div', null, '当前会话不是 AGY Orchestrator 预设。'),
                h('div', { className: 'dsh-orch-hint', style: { marginTop: 6 } }, '新建一个 AGY Orchestrator 会话后，这里会显示两个阶段的用量。'),
                h('div', { className: 'dsh-orch-empty-actions' },
                  h('button', { type: 'button', onClick: createSession }, '新建 AGY Orchestrator 会话'))))
          }

          const routes = allRoutes(catalog)
          const plannerRoute = routeOf(phase?.planner)
          const executorRoute = routeOf(phase?.executor)
          // `request-header` events are change points, not one stamp per step: DSH
          // records one only when the route changes, and the route carries into
          // later turns. A header lands ~2ms after its own step/start, so it belongs
          // to the step whose window contains it. Steps that record no header keep
          // the last route seen before them — never a later turn's first header,
          // which used to paint qwen steps as luna in the cache list.
          const headerEvents = []
          for (const turn of stats?.turns ?? []) {
            for (const event of turn.events ?? []) {
              if (event.kind !== 'request-header') continue
              if (typeof event.provider !== 'string' || typeof event.model !== 'string') continue
              if (typeof event.time !== 'number') continue
              headerEvents.push(event)
            }
          }
          headerEvents.sort((a, b) => a.time - b.time)
          const flatSteps = []
          for (const turn of stats?.turns ?? []) {
            for (const step of turn.steps ?? []) flatSteps.push(step)
          }
          flatSteps.sort((a, b) => (a.startTime ?? 0) - (b.startTime ?? 0))
          const allSteps = []
          let cursor = 0
          let carried
          for (let index = 0; index < flatSteps.length; index += 1) {
            const step = flatSteps[index]
            const next = flatSteps[index + 1]
            if (typeof step.startTime === 'number') {
              while (cursor < headerEvents.length && headerEvents[cursor].time <= step.startTime) {
                carried = headerEvents[cursor]
                cursor += 1
              }
              if (cursor < headerEvents.length
                && (typeof next?.startTime !== 'number' || headerEvents[cursor].time < next.startTime)) {
                carried = headerEvents[cursor]
                cursor += 1
              }
            }
            const header = carried
            const route = header ? `${header.provider}/${header.model}` : ''
            const phaseKey = header === undefined
              ? 'other'
              : route === plannerRoute || header.model === phase?.planner?.model
                ? 'planner'
                : route === executorRoute || header.model === phase?.executor?.model ? 'executor' : 'other'
            allSteps.push({ ...step, route, phaseKey })
          }
          const plannerSteps = allSteps.filter(step => step.phaseKey === 'planner')
          const executorSteps = allSteps.filter(step => step.phaseKey === 'executor')
          const steps = scope === 'planner' ? plannerSteps : scope === 'executor' ? executorSteps : allSteps
          const totalOutput = sumField(allSteps, 'output')
          const share = (items) => totalOutput > 0
            ? sumField(items, 'output') / totalOutput
            : allSteps.length > 0 ? items.length / allSteps.length : null
          const scopedOutput = sumField(steps, 'output')
          const last = [...steps].reverse().find(step => typeof step.context === 'number') ?? steps[steps.length - 1]
          const used = typeof last?.context === 'number' ? last.context : null
          const window = routes.find(route => route.value === last?.route)?.contextWindow ?? 272000
          const available = used === null ? null : Math.max(0, window - used)
          const cacheSteps = steps.filter(step => typeof step.context === 'number'
            || typeof step.cacheRead === 'number'
            || typeof step.cacheHit === 'number')
          const cacheRead = sumField(cacheSteps, 'cacheRead')
          const cacheContext = sumField(cacheSteps, 'context')
          const cacheHit = cacheContext > 0 ? cacheRead / cacheContext : (cacheSteps[cacheSteps.length - 1]?.cacheHit ?? null)
          const tps = typeof last?.tps === 'number' ? last.tps : null
          const ttft = typeof last?.ttft === 'number' ? last.ttft : null
          const toolOutput = sumField(steps, 'toolOutput')
          const recent = steps.slice(-16)
          const maxTps = Math.max(...recent.map(step => typeof step.tps === 'number' ? step.tps : 0), 1)

          const cacheRows = allSteps
            .filter(step => step.route !== ''
              && (typeof step.context === 'number'
                || typeof step.cacheRead === 'number'
                || typeof step.cacheHit === 'number'))
            .sort((a, b) => (b.startTime ?? 0) - (a.startTime ?? 0))
          const globalCacheRead = sumField(cacheRows, 'cacheRead')
          const globalCacheContext = sumField(cacheRows, 'context')
          const globalCacheHit = globalCacheContext > 0 ? globalCacheRead / globalCacheContext : null
          const cacheModels = new Map()
          for (const step of cacheRows) {
            const route = step.route || '未知模型'
            const entry = cacheModels.get(route) ?? { route, read: 0, context: 0, count: 0 }
            entry.read += typeof step.cacheRead === 'number' ? step.cacheRead : 0
            entry.context += typeof step.context === 'number' ? step.context : 0
            entry.count += 1
            cacheModels.set(route, entry)
          }
          const modelSummary = [...cacheModels.values()].sort((a, b) => b.context - a.context)
          const modelLabel = (route) => {
            const slash = route.indexOf('/')
            const id = slash >= 0 ? route.slice(slash + 1) : route
            return id.length > 24 ? `${id.slice(0, 22)}…` : id
          }
          const cacheEntry = (step, index) => {
            const read = typeof step.cacheRead === 'number' ? step.cacheRead : 0
            const ratio = typeof step.cacheHit === 'number'
              ? step.cacheHit
              : (typeof step.context === 'number' && step.context > 0
                ? read / step.context
                : null)
            return h('div', {
              className: 'dsh-orch-cache-row',
              key: `cache-${index}`,
              title: `${formatClock(step.startTime)} · ${step.route || '未知模型'}`,
            },
            h('span', { className: 'dsh-orch-cache-time' }, formatClock(step.startTime)),
            h('span', { className: 'dsh-orch-cache-model' }, modelLabel(step.route || '未知模型')),
            h('span', { className: 'dsh-orch-cache-track' },
              h('i', { style: { width: `${ratio === null ? 0 : Math.min(100, ratio * 100)}%` } })),
            h('span', { className: 'dsh-orch-cache-tokens' }, `${formatTokenShort(read)} / ${formatTokenShort(step.context)}`),
            h('span', { className: 'dsh-orch-cache-pct' }, formatPercent(ratio)))
          }
          const cacheSection = h('div', { className: 'dsh-orch-card dsh-orch-cache-card' },
            h('div', { className: 'dsh-orch-card-head' },
              h('span', null, '全局缓存命中'),
              h('b', null, formatPercent(globalCacheHit))),
            h('div', { className: 'dsh-orch-cache-models' }, modelSummary.map(entry => h('span', {
              key: entry.route,
              title: entry.route,
            }, `${modelLabel(entry.route)} ${formatPercent(entry.context > 0 ? entry.read / entry.context : null)}`))),
            cacheRows.length === 0 ? h('div', { className: 'dsh-orch-hint' }, '还没有缓存记录。') : null,
            h('div', { className: 'dsh-orch-cache-scroll' }, ...cacheRows.map(cacheEntry)))

          const segButton = (key, label, small) => h('button', {
            type: 'button',
            'data-active': scope === key,
            onClick: () => setScope(key),
          }, label, h('small', null, small))
          // Bottom strip of the scope switch: how much of the window this Session
          // holds, left to right. Green is the part served from cache, blue is new
          // input, grey is still free.
          const lastCacheRead = typeof last?.cacheRead === 'number' ? Math.max(0, last.cacheRead) : 0
          const usedShare = used !== null && window > 0 ? Math.min(100, used / window * 100) : 0
          const cachedShare = used !== null && window > 0
            ? Math.min(usedShare, Math.min(used, lastCacheRead) / window * 100)
            : 0
          const segFill = h('i', {
            className: 'dsh-orch-seg-fill',
            title: used === null
              ? '上下文占用未知'
              : `上下文 ${formatTokenShort(used)} / ${formatTokenShort(window)} · 缓存 ${formatTokenShort(lastCacheRead)}`,
          },
          h('i', { 'data-kind': 'cached', style: { width: `${cachedShare}%` } }),
          h('i', { 'data-kind': 'fresh', style: { width: `${Math.max(0, usedShare - cachedShare)}%` } }))
          const seg = h('div', { className: 'dsh-orch-seg' },
            segButton('all', '全部', `${formatTokenShort(totalOutput)} out`),
            segButton('planner', '规划', `${shortModel(phase?.planner) || '—'} ${formatPercent(share(plannerSteps))}`),
            segButton('executor', '执行', `${shortModel(phase?.executor) || '—'} ${formatPercent(share(executorSteps))}`),
            segFill)

          if (stats === null || allSteps.length === 0) {
            return h('div', { className: 'dsh-orch-tab' },
              head,
              seg,
              h('div', { className: 'dsh-orch-empty' },
                h('div', null, '还没有统计数据。'),
                h('div', { className: 'dsh-orch-hint', style: { marginTop: 6 } }, '先在会话里发一条消息，或打开顶部的「统计」视图再回来。')),
              error === null ? null : h('div', { className: 'dsh-orch-error' }, error))
          }

          const stat = (label, value) => h('div', { className: 'dsh-orch-stat' },
            h('span', null, label),
            h('b', null, value))

          return h('div', { className: 'dsh-orch-tab' },
            head,
            seg,
            h('div', { className: 'dsh-orch-card' },
              h('div', { className: 'dsh-orch-card-head' },
                h('span', null, '已用'),
                h('b', null, `${formatTokenShort(used)} / ${formatTokenShort(window)}`)),
              h('div', { className: 'dsh-orch-bar' },
                h('i', { style: { width: `${used !== null && window > 0 ? Math.min(100, used / window * 100) : 0}%` } })),
              h('div', { className: 'dsh-orch-kv' }, h('span', null, '上下文'), h('b', null, formatTokenShort(used))),
              h('div', { className: 'dsh-orch-kv' }, h('span', null, '缓存读'), h('b', null, formatTokenShort(cacheRead))),
              h('div', { className: 'dsh-orch-kv' }, h('span', null, '输出'), h('b', null, formatTokenShort(scopedOutput))),
              h('div', { className: 'dsh-orch-kv' }, h('span', null, '工具输出'), h('b', null, formatTokenShort(toolOutput))),
              h('div', { className: 'dsh-orch-kv' }, h('span', null, '可用'), h('b', null, formatTokenShort(available)))),
            h('div', { className: 'dsh-orch-stat-grid' },
              stat('缓存命中', formatPercent(cacheHit)),
              stat('输出速度', tps === null ? '—' : `${tps.toFixed(1)} t/s`),
              stat('首字延迟', formatSeconds(ttft)),
              stat('输出', formatTokenShort(scopedOutput))),
            h('div', { className: 'dsh-orch-card' },
              h('div', { className: 'dsh-orch-card-head' },
                h('span', null, '速度历史'),
                h('b', null, `近 ${recent.length} 步`)),
              h('div', { className: 'dsh-orch-spark' }, recent.map((step, index) => h('i', {
                key: index,
                'data-latest': index === recent.length - 1,
                style: { height: `${Math.max(4, ((typeof step.tps === 'number' ? step.tps : 0) / maxTps) * 30)}px` },
                title: typeof step.tps === 'number' ? `${step.tps.toFixed(1)} t/s` : '—',
              })))),
            h('div', { className: 'dsh-orch-card' },
              h('div', { className: 'dsh-orch-card-head' }, h('span', null, '阶段模型'), h('b', null, '')),
              h('div', { className: 'dsh-orch-kv' }, h('span', null, '编排'), h('b', { title: plannerRoute || '未记录' }, shortModel(phase?.planner) || '未记录')),
              h('div', { className: 'dsh-orch-kv' }, h('span', null, '执行'), h('b', { title: executorRoute || '未记录' }, shortModel(phase?.executor) || '未记录'))),
            cacheSection,
            h('div', { className: 'dsh-orch-hint' }, '缓存列表为全局（所有会话）全部模型；账号用量页含标题生成等辅助请求。'),
            error === null ? null : h('div', { className: 'dsh-orch-error' }, error))
        }

        function PhaseChip(props) {
          const preset = props.useProjection('agentPreset')
          const phase = props.useProjection('orchestratorPhase')
          if (preset !== 'agy-orchestrator' || phase === undefined || phase === null) return null
          const active = phase.role === 'executor' ? phase.executor : phase.planner
          const label = phase.role === 'executor' ? '执行' : '编排'
          const title = active === null || active === undefined
            ? label
            : `${label} · ${active.provider}/${active.model}`
          return h('button', {
            type: 'button',
            className: 'dsh-orch-chip',
            title,
            onClick: () => {
              try {
                ctx.layout.openRightbar(true, false)
                ctx.sidebarRight.openTab(STATS_KIND)
              } catch (error) {
                console.warn('dsh-agy-orchestrator: cannot open stats tab', error)
              }
            },
          },
          h('span', { style: { opacity: 0.72 } }, label),
          active ? h('span', { style: { fontWeight: 600 } }, shortModel(active)) : null)
        }

        ctx.effect(() => ctx.sidebarRightTabs.register({
          id: TAB_ID,
          kind: TAB_KIND,
          title: () => '编排器设置',
          guide: [{
            id: 'open',
            order: 70,
            title: () => '编排器设置',
            description: () => '设置编排/执行模型；两阶段共用同一份对话。',
            icon: OrchestratorIcon,
          }],
        }), 'dsh-agy-orchestrator: right-sidebar settings tab')

        ctx.effect(() => ctx.sidebarRightTabs.register({
          id: STATS_ID,
          kind: STATS_KIND,
          title: () => '编排统计',
          guide: [{
            id: 'open',
            order: 71,
            title: () => '编排统计',
            description: () => '按阶段看 Token、缓存、速度和模型。',
            icon: OrchestratorIcon,
          }],
        }), 'dsh-agy-orchestrator: right-sidebar stats tab')

        ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register({
          name: 'sidebar.right.pane.tab',
          key: TAB_ID,
        }, SettingsTab))

        ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register({
          name: 'sidebar.right.pane.tab',
          key: STATS_ID,
        }, StatsTab))

        ctx.slots.inject('conversation.session.header.utilities', () => ctx.slots.register({
          name: 'conversation.session.header.utilities',
          id: 'dsh-agy-orchestrator-phase',
          order: 20,
        }, PhaseChip))
      },
    }
  },
})