# dsh-agy-orchestrator

给 DeepSeek Harness 用的**双模型 planner / executor** 模式：一个会话、一份事件日志、一份对话。只读的编排模型负责调查、决策和写计划；执行模型拿到完整工具集，按计划改文件、跑验证，再交回报告；编排模型验收后回答用户。

这是在 DSH 自己的接缝上实现的 agent-first IDE plan/execute 协议：

- `agent.model.select()` 做同一轮内的模型切换；
- 每个 agent 的 `tools.restrict({ allow })` + `tools.guard()` 做只读编排；
- 从普通的 `tool/call` / `tool/result` 事件折叠出阶段，恢复和分叉都能还原；
- 系统提示词按阶段条件渲染，但文本跨轮稳定，provider 前缀可缓存。

## 两个模型的分工

| | 编排（Planner） | 执行（Executor） |
|---|---|---|
| 职责 | 调查、决策、写可执行计划、验收报告 | 按计划执行、改文件、跑验证、汇报 |
| 工具 | 只读白名单 | 预设全量工具 |
| 交接 | `exit_plan_mode({ plan })` | `enter_plan_mode({ reason })` |
| 典型模型 | 推理强的模型 | 工具调用快而稳的模型 |

编排阶段永远没有 `write`、`edit`、jobs、subagents、workflow、插件管理；执行阶段拿到预设全量工具加 `enter_plan_mode`。两个阶段的工具集在会话开始时固定，不会在 handoff 后重新计算。

## 安装

要求：DSH `0.2.2-rc.5` 或更新、Node 24，以及 shipped `standard` 预设用到的官方工具包（本 bundle 的预设镜像了那份工具清单）。

### 从 DSH Plugins 界面

直接从 GitHub 安装：

```text
github:MoseeVision/dsh-agy-orchestrator
```

npm 包名 `dsh-agy-orchestrator` 预留给后续发布；发布前用上面的 GitHub spec。

启用 **AGY Orchestrator**，然后用该预设新建会话。

如果还装着旧的本地版本（`@local/dsh-orchestrator` 或名为 `Orchestrator` 的预设），先禁用旧版：两个版本会注册同名的 `/planner`、`/executor`、`/orchestrator` 命令。

### 从源码

```bash
git clone https://github.com/MoseeVision/dsh-agy-orchestrator.git
cd dsh-agy-orchestrator
npm pack
```

把生成的 `dsh-agy-orchestrator-1.0.0.tgz` 作为本地 bundle 安装，或让 profile 指向这个 checkout。

## 用法

1. 新建会话，Agent 预设选 **AGY Orchestrator**。
2. 用会话顶部的模型选择器选编排模型。
3. 选执行模型：
   - **界面**：右侧栏引导页（**开始**）→ **编排器设置** → 选两个模型和各自的推理档位 → **应用**；会话标题栏的 **编排 / 执行** 徽章直接打开 **编排统计**，统计页里有回设置的入口；
   - `/executor <provider>/<model>[@effort]` / `/planner <provider>/<model>[@effort]`：本会话立即生效；
   - `/executor reset` / `/planner reset`：撤销本会话覆盖；
   - 或让编排模型调用 `set_executor_model`。
4. 正常提任务。编排模型调查、出计划、调 `exit_plan_mode`；执行模型改文件、跑验证、调 `enter_plan_mode` 汇报；编排模型验收后回答你。

推理档位要固定。档位是路由的一部分：同一个模型在 `medium` 和 `max` 下是两个不同的前缀，档位在会话中途变化会直接丢掉缓存。设置页会预选模型自己的档位，点**应用**时和模型一起写进请求；只有确实想交给服务商默认时才选 **服务商默认（不固定）**。

每条真实的用户消息都会开启一个编排回合，即使上一轮结束在执行阶段。

**编排器设置** 和 **编排统计** 两个页签在右侧栏里，和 **会话数据诊断** 并排。设置页显示当前阶段、两个模型、两个推理档位和 **同时设为新会话默认**；统计页按阶段汇总 Token、缓存、速度和模型，并带速度历史。阶段切换条底部有一条细带显示当前上下文占用：绿色是从缓存读到的部分，蓝色是新增输入，灰色是剩余空间。底部缓存列表是全局的（所有会话、全部模型），按时间打印每个请求的时间、Token 对、进度条和命中率，超过 30 条改为滚动。默认值保存在 `~/.dsh/storages/dsh-agy-orchestrator/settings.json`；如果新文件不存在，插件会只读一次旧的 `dsh-orchestrator` 位置。

## 命令

| 命令 | 作用 |
|---|---|
| `/planner` | 查看编排模型和默认值。 |
| `/planner <provider>/<model>[@effort]` | 本会话改编排模型。 |
| `/planner reset` | 撤销本会话覆盖。 |
| `/planner default <provider>/<model>[@effort]` | 保存新会话默认。 |
| `/executor` | 查看执行模型和默认值。 |
| `/executor <provider>/<model>[@effort]` | 本会话改执行模型。 |
| `/executor reset` | 撤销本会话覆盖。 |
| `/executor default <provider>/<model>[@effort]` | 保存新会话默认。 |
| `/orchestrator` | 查看阶段、两个模型、计划/报告大小和待处理交接。 |

## 工具

| 工具 | 阶段 | 用途 |
|---|---|---|
| `exit_plan_mode({ plan })` | 编排 | 关闭 plan mode，把计划交给执行模型。 |
| `enter_plan_mode({ reason })` | 执行 | 交回控制权，汇报改了什么、跑了什么、哪里失败。 |
| `set_executor_model({ provider, model, reasoning_effort? })` | 编排 | 为本会话记录执行模型。 |

编排模型能看到 `read`、`glob`、`grep`、`read_image`、web 工具、skills、goal/observation 工具、`ask_user_question` 和上面三个工具。`write`、`edit`、jobs、subagents、workflow、插件管理不会出现在编排请求里，也会被 `tools.guard()` 拒绝。命令工具默认不在编排阶段；要把 `pwsh` / `bash` 加进 `readOnlyTools` 才能让编排模型跑构建/测试/查询，提示词会禁止用它写文件。执行模型拿到预设全量工具加 `enter_plan_mode`。

## 配置

默认行是 `cordis.patch.yml` 里的 `agy-orchestrator-mode`：

```yaml
- id: agy-orchestrator-mode
  name: 'dsh-agy-orchestrator'
  # 这里不硬编码任何 provider/model
```

模型在界面或命令里选。要固定默认值，可以加：

```yaml
  config:
    executor:
      provider: <provider>
      model: <model>
      # reasoningEffort: <effort>
    orchestrator:                 # 会话还没有记录编排模型时的 fallback
      provider: <provider>
      model: <model>
    readOnlyTools: []              # 追加到编排白名单的工具名
```

改这里只影响新会话默认；界面、`/executor`、`/planner`、`set_executor_model` 仍然按会话覆盖。

## 思考链与缓存

DSH 会把 assistant 的 `reasoning` 块存进会话。插件包住 LLM 服务的 `stream` 方法，在适配器看到请求之前按当前 route 重建消息列表：`source.provider` 和 `source.model` 与当前请求一致的 assistant 消息保留 reasoning 和 replay 签名；来自另一条 route 的消息删掉 reasoning 块和 replay 状态，但保留可见文本、tool call、tool result 和 `enter_plan_mode` 报告。

所以编排 route 保留 qwen 自己的 reasoning、删掉 luna 的；执行 route 保留 luna 自己的加密 reasoning、删掉 qwen 的明文 reasoning。两个方向都覆盖。插件不改写 frozen 的 loop-built 请求：它克隆消息列表，把克隆交给原来的 `llm.stream`；核心适配器仍然按同 route 的签名 replay，所以执行器自己的思考链保持完整。

编排和执行两边的系统提示词都是稳定的，计划/报告通过 transcript 里的工具调用定位，不把动态文本插进系统提示词；这样 provider 前缀在 handoff 前后仍然可缓存。

## 测试

```bash
npm test
```

覆盖：

- 预设切换和首条用户消息时的编排工具注入；
- 从第一条请求开始就是编排白名单（不会 38 → 21）；
- planner → executor → planner 往返，工具列表保持一致；
- standard 会话不受限制；
- 阶段投影和客户端页签/标题徽章的基本渲染。

## 限制

- 编排阶段是工具白名单 + 守卫，不是安全沙箱；硬隔离仍用 DSH 的 sandbox/审批设置。
- 只适用于原生工具执行器（native），不要配 PTC `run_code`：编排模型仍需要 `run_code` 才能调用任何东西，白名单无法有意义地限制程序。
- 子代理保持自己的预设组合和工具集，不受主会话阶段影响。
- 执行模型不支持会话的 tool-update 协议时，DSH 会重发完整声明；这是 DSH 的正常行为，不是模式故障。
- 预设复制了 shipped `standard` 的工具清单；DSH 升级给 `standard` 加工具时不会自动同步到这里。
- 统计页签需要 DSH Web GUI；Host 插件和命令不依赖它。

## License

MIT，见 [LICENSE](./LICENSE)。