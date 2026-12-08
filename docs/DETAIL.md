# AGY Orchestrator — implementation detail

## What it adds

**AGY Orchestrator** is a selectable agent preset. A Session that uses it runs two
models over one shared conversation:

| Phase | Model | Tools | Job |
|---|---|---|---|
| planner | the model chosen in the Session model picker | read-only allow-list + `exit_plan_mode` + `set_executor_model` | investigate read-only, plan, review the report |
| executor | the configured or `/executor`-chosen model | the full preset tool set + `enter_plan_mode` | edit, run, test, report |

A handoff appends a durable `model/selection` event and changes the next step's
tool set, so the next model continues the same turn with the same transcript.
The executor sees the planner's plan; the planner sees the executor's report and
all committed tool results.

## Phase projection

`orchestratorPhase` is a Session projection (`stateVersion: 2`) folded from
ordinary events only:

- `tool/call` + matching `tool/result` for `exit_plan_mode` → `role: 'executor'`,
  store the plan.
- `tool/call` + matching `tool/result` for `enter_plan_mode` → `role: 'planner'`,
  store the report.
- `tool/call` + matching `tool/result` for `set_executor_model` → update the
  Session executor selection.
- `user/message` with `source.kind === 'user'` while in the executor phase →
  `role: 'planner'`. Every real user message starts a planning turn.
- `turn/end` → clear any pending call.
- `request/header` → remember which model each phase actually requested.

No custom session event type is written. Resume and fork reconstruct the phase
from the normal log. The wire view is
`{ role, planner, executor, hasPlan, hasReport }`; a `WeakMap` keeps the view
reference stable across internal-only state changes.

The `agent/pre-step` and `agent/inbox/claimed` listeners are a fallback for a
user message that arrives during an executor turn: they select the planner
model and re-apply the planner restriction before the next step. The projection
is authoritative; the in-memory `userReturns` flag only bridges the moment
between the user event and the projection fold.

## Tool gating

The built-in planner allow-list is:

```
read, read_image, glob, grep, web_search, web_fetch,
skill, todo_write, ask_user_question,
create_goal, get_goal, update_goal,
list_agents, list_subagent_models, wait_agent,
job_list, job_output,
render_ui, validate_dsh_ui,
exit_plan_mode, set_executor_model
```

`readOnlyTools` in the config appends names. The default has no shell; add
`pwsh`/`bash` if you want the planner to run observing commands (builds, tests,
queries). The planner prompt then tells it never to use the shell to create,
modify, move, or delete files. The planner request is built from
`agent.ctx.tools.restrict({ allow })`, and a `ctx.tools.guard()` denies anything
outside the allow-list as defense in depth. The guard message points at
`exit_plan_mode`.

The executor lifts the restriction and sees the preset's full tool set plus
`enter_plan_mode`. `exit_plan_mode` is registered `when` the phase is planner;
`enter_plan_mode` is registered `when` the phase is executor.

## Prompt sections

A single `orchestrator:role` section is registered at the preset scope. Its text
is a function of the current phase:

- **planner** — the plan/execute protocol: investigate read-only, write a plan
  for a competent but less capable engineer, name files and exact changes,
  include verification commands and expected output, end with `Re-plan if:`,
  then call `exit_plan_mode`. It also explains `set_executor_model` and that a
  user message starts a new planning turn.
- **executor** — carry out the plan, make only small deviations, run the named
  verification, hand back with `enter_plan_mode` when verification fails twice,
  an assumption is missing, the plan did not name a file that must change, or a
  `Re-plan if:` sign occurs. The first failed attempt is the executor's; the
  second is the planner's.

The current plan and executor report are **not** embedded in the system prompt.
They stay in the shared transcript as the `exit_plan_mode` / `enter_plan_mode`
tool call and result, and the stable protocol prompt points at that call. Keeping
the system prompt unchanged across turns preserves the provider prompt cache;
the old `<plan>` / `<executor_report>` blocks changed every turn and forced a
cache miss.

## Commands

- `/planner` — show the planner model and defaults.
- `/planner <provider>/<model>` — Session planner override.
- `/planner reset` — drop the override.
- `/planner default <provider>/<model>` — save the new-Session default.
- `/executor` and the same three forms — executor.
- `/orchestrator` — phase, both models, plan/report sizes, pending handoff.

## Settings and defaults

The config row supplies `executor` (and an optional planner fallback) for new
Sessions. Per-Session choices live in the projection and in
`agent.model.select()` events; saved defaults live in:

```
$DSH_HOME/storages/dsh-agy-orchestrator/settings.json
```

Keys: `defaultPlanner`, `defaultExecutor`. A new Session applies
`defaultPlanner` only when its initial model still equals the global
`agentDefaultModel` selection, so an explicit model pick is never overwritten.
The executor default is applied at the first `exit_plan_mode`.

## Browser half

`client.js` is the bundle's `dsh.client` entry (`platform: web`,
`immediately: true`). The bundle patch also inserts a root-level
`agy-orchestrator-client-entry` row with `clientOnly: true`: the Client module
scanner discovers `dsh.client` only from mounted Loader rows, and a preset's
nested rows are not root rows. That row's Host half returns immediately; the
preset-scoped `agy-orchestrator-mode` row is the real Host plugin.

It registers two Session right-Sidebar tabs and their guide cards:

- `ctx.sidebarRightTabs.register` — **编排器设置** (`orchestrator-settings`) and
  **编排统计** (`orchestrator-stats`), each with a right-Sidebar guide card
  (the **开始** page). The cards sit next to **会话数据诊断**.
- `sidebar.right.pane.tab` — the settings page (phase/model summary,
  planner/executor selects, **同时设为新会话默认**, apply, inspector shortcut)
  and the stats page. Stats reads the shipped `stats` conversation View target
  through `ctx.uiConversation.binding(sessionId).target('stats')`, maps each
  step's `request-header` provider/model to the planner or executor route, and
  summarizes Token usage, cache, speed, output, and a speed history per phase.
  A global cache-hit section at the bottom groups every model and lists the
  latest requests with time, model, token pair, bar, and hit rate.
- `conversation.session.header.utilities` — a small **编排 / 执行** chip that
  opens the settings tab. It is hidden outside AGY Orchestrator Sessions.

The settings tab reads the model catalog through
`ctx.remote.session.modelCatalog()` and applies choices through
`ctx.remote.commands.execute()` (`/planner`, `/planner default`, `/executor`,
`/executor default`). The cards and chip open tabs through
`ctx.layout.openRightbar()` + `ctx.sidebarRight.openTab()`. No new Host RPC
surface. The tabs check the Session's `agentPreset`; outside an Orchestrator
Session they explain why and offer **新建 AGY Orchestrator 会话**. If the Host
commands are not available yet (a fresh Session), the settings tab keeps the
form and shows a **重新检查** button instead of treating that as an error. The
client injects `@deepseek-ai/dsh-api-session-controller`,
`@deepseek-ai/dsh-api-remotes`, `@deepseek-ai/dsh-client-ui-commands`,
`@deepseek-ai/dsh-client-ui-conversation`, `@deepseek-ai/dsh-client-ui-layout`,
`@deepseek-ai/dsh-client-ui-sidebar-right`, and
`@deepseek-ai/dsh-client-ui-workspace`.

## Verified behavior

The headless E2E in `lab/orch-e2e3` created a real Session on the preset and ran
one task:

- planner header: only the read-only allow-list, including `exit_plan_mode`,
  without `write`/`pwsh`/`edit`;
- planner read `e2e/input.txt`, then called `exit_plan_mode` with a plan;
- executor header: full tool set plus `enter_plan_mode`, without
  `exit_plan_mode`;
- executor wrote `e2e/out.txt` (7 bytes, `plan-ok`, no newline), verified the
  bytes, read it back, and called `enter_plan_mode` with a report;
- planner verified the file, then answered `DONE`.

`summary.json` in that directory lists the request headers, tool calls, and the
final answer; `trace.json` contains the full event log.

## Behavior and limits

- The phase is folded from committed `tool/call` / `tool/result` events. No
  private event types are written, so resume and fork reconstruct the phase.
- The read-only phase hides non-allow-listed tools with
  `agent.ctx.tools.restrict()` and denies them with `ctx.tools.guard()` as a
  fallback. This is a capability restriction, not a sandbox.
- Native tool executor only. Do not use PTC `run_code`: the planner would need
  it to call anything, and the allow-list cannot meaningfully restrict the
  program.
- Subagent children composed from this preset are exempted and keep their full
  tool set.
- The preset mirrors the shipped `standard` preset's tool list; a DSH upgrade
  does not automatically sync new tools into it.