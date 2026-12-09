# dsh-agy-orchestrator

A two-model **planner / executor** mode for [DeepSeek Harness](https://github.com/deepseek-ai). One Session, one event log, one conversation: a read-only planner investigates and writes a plan, an executor model carries it out with the full toolset, and the planner reviews the report and answers you.

This is the DSH equivalent of the planner/executor split used by agent-first IDEs, built on DSH's own seams:

- `agent.model.select()` for the per-step model handoff;
- per-agent `tools.restrict({ allow })` plus `tools.guard()` for a read-only planner;
- a Session projection folded from ordinary committed `tool/call` and `tool/result` events, so resume and fork restore the phase;
- a conditional system prompt whose text stays stable across turns, so the provider prefix remains cacheable.

## Why two models

| | Planner | Executor |
|---|---|---|
| Job | Investigate, decide, write an executable plan, review the report | Carry out the plan, edit, run, verify, report back |
| Tools | Read-only allow-list only | Full preset tool set |
| Handoff | `exit_plan_mode({ plan })` | `enter_plan_mode({ reason })` |
| Typical model | Strong reasoning model | Fast, strong tool-use model |

The planner never gets `write`, `edit`, jobs, subagents, workflow, or plugin management. The executor gets the full preset tool set plus `enter_plan_mode`. Both tool lists are fixed for the whole Session — they are not recomputed after a handoff.

## Install

Requirements: DSH `0.2.2-rc.5` or newer, Node 24, and the packages used by the shipped `standard` preset (the preset in this bundle mirrors that tool list).

### From the DSH Plugins UI

Install directly from GitHub:

```text
github:MoseeVision/dsh-agy-orchestrator
```

The npm name `dsh-agy-orchestrator` is reserved for when the package is
published; until then use the GitHub spec above.

Then enable **AGY Orchestrator** and create a new Session with that preset.

If an older local build (`@local/dsh-orchestrator` or a preset named
`Orchestrator`) is still installed, disable it first: the two builds register
the same `/planner`, `/executor`, and `/orchestrator` commands.

### From a checkout

```bash
git clone https://github.com/MoseeVision/dsh-agy-orchestrator.git
cd dsh-agy-orchestrator
npm pack
```

Install the produced `dsh-agy-orchestrator-1.0.0.tgz` as a local bundle, or point the profile at the checkout.

## Use it

1. New Session → preset picker → **AGY Orchestrator**.
2. Pick the planner model in the normal model picker.
3. Pick the executor model:
   - **UI**: right-sidebar guide → **编排器设置** → choose both models and their reasoning effort → **应用**. The **编排 / 执行** chip in the Session header opens **编排统计** directly; the stats tab links back to settings.
   - `/executor <provider>/<model>[@effort]` for this Session.
   - `/planner <provider>/<model>[@effort]` for this Session's planner.
   - `/executor reset` / `/planner reset` to drop the Session override.
   - Ask the planner to call `set_executor_model` in conversation.
4. Ask for work. The planner inspects and calls `exit_plan_mode`; the executor edits, runs, and verifies; the planner reviews and answers you.

Pin the reasoning effort for both models. An effort is part of the route: the same model at `medium` and at `max` is two different prefixes, so an unpinned effort can flip mid-Session and throw away the cache. The settings tab preselects the model's own effort and writes it with the route on Apply; pick **服务商默认（不固定）** only when you deliberately want the provider's own default.

Every real user message starts a planning turn, even when the previous turn ended in the executor phase.

The **编排器设置** and **编排统计** tabs sit next to **会话数据诊断** in the right sidebar. Settings shows the current phase, both models, both reasoning efforts, and the **同时设为新会话默认** checkbox. Stats shows the phase split plus token usage, cache, speed, and a speed history. The scope switch carries a thin bottom strip for the current context: green is the part served from cache, blue is new input, grey is free. The cache list is global (all sessions, all models): it prints each request's time, token pair, bar, and hit rate, and scrolls after 30 rows. Defaults live in `~/.dsh/storages/dsh-agy-orchestrator/settings.json`; if that file does not exist, the plugin reads the old `dsh-orchestrator` location once.

## Commands

| Command | Meaning |
|---|---|
| `/planner` | Show the planner model and defaults. |
| `/planner <provider>/<model>[@effort]` | Set the planner for this Session. |
| `/planner reset` | Drop the Session planner override. |
| `/planner default <provider>/<model>[@effort]` | Save the new-Session planner default. |
| `/executor` | Show the executor model and defaults. |
| `/executor <provider>/<model>[@effort]` | Set the executor for this Session. |
| `/executor reset` | Drop the Session executor override. |
| `/executor default <provider>/<model>[@effort]` | Save the new-Session executor default. |
| `/orchestrator` | Show phase, both models, plan/report sizes, and any pending handoff. |

## Tools

| Tool | Phase | Purpose |
|---|---|---|
| `exit_plan_mode({ plan })` | planner | Turn plan mode off and hand the plan to the executor. |
| `enter_plan_mode({ reason })` | executor | Hand control back with what changed, what ran, and what failed. |
| `set_executor_model({ provider, model, reasoning_effort? })` | planner | Record a durable executor choice for this Session. |

The planner sees `read`, `glob`, `grep`, `read_image`, web tools, skills, goal and observation tools, `ask_user_question`, and the three tools above. `write`, `edit`, jobs, subagents, workflow and plugin management are absent from the planning request and are also denied by `tools.guard()`. Command tools are absent by default; add `pwsh` / `bash` to `readOnlyTools` if the planner should run observing commands (builds, tests, queries) — the prompt then forbids using them to write. The executor sees the full preset tool set plus `enter_plan_mode`.

## Configuration

The default row is `agy-orchestrator-mode` in `cordis.patch.yml`:

```yaml
- id: agy-orchestrator-mode
  name: 'dsh-agy-orchestrator'
  # no provider or model is hard-coded here
```

Set the models in the UI or with the commands above. For a fixed default, add any of:

```yaml
  config:
    executor:
      provider: <provider>
      model: <model>
      # reasoningEffort: <effort>
    orchestrator:                 # fallback when the Session has no recorded planner
      provider: <provider>
      model: <model>
    readOnlyTools: []              # extra names appended to the planner allow-list
```

Changing the row config changes the new-Session default; the UI panel, `/executor`, `/planner`, and `set_executor_model` override it per Session.

## Reasoning and cache

DSH stores each assistant `reasoning` block in the Session. The plugin wraps the LLM service's `stream` method and rebuilds the request messages with a per-route filter before the adapter sees them: messages whose `source.provider` and `source.model` match the request route keep their reasoning and replay signature; messages from another route lose the reasoning block and the replay state, while visible text, tool calls, tool results, and the `enter_plan_mode` report remain.

So the planner route keeps qwen's own reasoning and drops luna's; the executor route keeps luna's own (encrypted) reasoning and drops qwen's (plaintext) reasoning. Both directions are covered. The plugin does not mutate the frozen loop-built request: it clones the message list and passes the clone to the original `llm.stream`, and the core adapter still replays the same-route signature so the executor's own chain stays complete.

The planner and executor prompts are stable and identify the latest plan/report through the transcript, not through interpolated text. That keeps the provider prefix cacheable across handoffs.

## Tests

```bash
npm test
```

The tests cover:

- preset switch and first-user-message planner restriction injection;
- first-turn planner allow-list from the very first request (no 38 → 21 transition);
- planner → executor → planner round-trip with identical tool lists;
- standard Sessions left unrestricted;
- phase projection and the client tab/header/chip smoke path.

## Limits

- The planner restriction is a tool restriction plus a guard, not a security sandbox. Use DSH's sandbox and approval settings for hard guarantees.
- Native tool executor only. Do not use this preset with the PTC `run_code` executor: the planner would still need `run_code` to call anything, and the allow-list cannot meaningfully restrict the program.
- Subagent children are left untouched; they keep their own preset composition and tool set.
- If the executor model does not support the Session's tool-update protocol, DSH resends full declarations. That is normal DSH behavior, not a mode failure.
- The preset mirrors the shipped `standard` preset's tool list. A DSH upgrade that adds tools to `standard` does not automatically add them here.
- The UI tabs require the DSH web GUI; the Host plugin and commands work without them.

## License

MIT. See [LICENSE](./LICENSE).