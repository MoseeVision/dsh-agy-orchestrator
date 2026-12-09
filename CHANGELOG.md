# Changelog

All notable changes to this project are documented here. This project follows
[Semantic Versioning](https://semver.org/).

## [1.1.0] - 2026-12-09

### Added

- Per-route reasoning isolation: each model route keeps its own `reasoning`
  block and replay signature; messages from another route lose both while
  visible text, tool calls, tool results, and the `enter_plan_mode` report
  remain. This covers plaintext (qwen) and encrypted (mpa) providers.
- Tests for both directions: planner route drops executor reasoning, executor
  route drops planner reasoning, and each route keeps its own.

### Fixed

- The planner request no longer carries the executor's provider reasoning item.
- The executor request no longer carries the planner's plaintext reasoning.
- The executor's own chain of thought and replay signature stay intact across
  planner/executor handoffs.

### Changed

- The filter wraps the LLM service's `stream` method and clones the message list,
  so it does not mutate DSH's frozen loop-built request.

## [1.0.0] - 2026-12-09

### Added

- AGY Orchestrator preset with a read-only planner and a full-tool executor
  sharing one Session and transcript.
- `exit_plan_mode`, `enter_plan_mode`, and `set_executor_model` handoff tools.
- Durable `orchestratorPhase` projection folded from ordinary tool events.
- Fixed per-phase tool allow-lists from the first request, including the first
  user message and preset switches.
- `/planner`, `/executor`, `/orchestrator` commands and the **编排器设置** /
  **编排统计** right-sidebar tabs.
- Global cache-hit list and phase usage summary.
- Reasoning-effort preservation across planner/executor handoffs.
- Settings migration from the old `dsh-orchestrator` storage location.
- Headless tests for tool injection, projection, and the client smoke path.

### Known limitations

- DSH 0.2.2 freezes loop-built `llm/stream` requests, so the plugin cannot strip
  foreign reasoning from a planner request; that needs a core message-projection
  hook.
- The preset mirrors the shipped `standard` tool list and does not auto-sync
  future additions.