# 🦞 OpenClaw Command Center

[English](README.md) | 简体中文

<div align="center">

**你的 AI 代理任务指挥中心**

[![CI](https://github.com/jontsai/openclaw-command-center/actions/workflows/ci.yml/badge.svg)](https://github.com/jontsai/openclaw-command-center/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Node](https://img.shields.io/badge/node-%3E%3D18-brightgreen)](https://nodejs.org)
[![ClawHub](https://img.shields.io/badge/ClawHub-command--center-blue)](https://www.clawhub.ai/jontsai/command-center)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](https://github.com/jontsai/openclaw-command-center/pulls)

[功能特性](#功能特性) • [快速开始](#快速开始) • [安全](#-安全) • [配置](#配置)

</div>

---

## 独立监控与推荐配套工具

**Command Center 无需 Spacesuit 即可开箱即用。** 它提供 OpenClaw 会话、健康状态、
任务、用量和通用仪表板。运行 `COMMAND_CENTER_MODE=core npm start` 可使用仅核心监控模式。

**强烈推荐 Spacesuit 作为配套工具**，提供代理定制方案、领域面板和工作流。
Spacesuit 可以独立创建工作区框架和采集数据，但**自身不提供人类与代理交互的图形界面**；
仪表板和现有控制功能由 Command Center 提供。本次扩展系统不新增聊天输入界面。

[只读扩展 API](docs/architecture/extension-api-v1.md) 通过现有状态通道加载明确选择的、
绑定配置档案的 Spacesuit 快照。在选择定制方案或核心模式之前，默认保留旧版领域面板以兼容
现有安装，不会悄悄删除面板或数据。详见[职责划分与迁移计划](docs/architecture/core-and-flavors.md)。

## 为什么需要 Command Center？

你的 AI 代理 24/7 在运行，但你需要实时知道它们在做什么。

Command Center 为 OpenClaw 提供统一的可视化看板：**会话状态、Token/成本、系统健康、定时任务** 一屏掌握。

### ⚡ 快速

- **单次 API 聚合**：统一状态端点，而非 16+ 个分散请求
- **2 秒更新**：基于 SSE 实时推送，不依赖轮询
- **5 秒缓存**：高负载下保持后端响应
- **即开即用**：无需构建、无需编译

### 🪶 轻量

- **用户零依赖**：只需 Node.js
- **约 200KB**：看板 + 服务端总量小
- **无 webpack/vite/bundler**：直接运行
- **无 React/Vue/Angular**：原生 JavaScript（Vanilla JS），兼容性高

### 📱 自适应

- **桌面/移动端**：任意屏幕可用
- **深色主题**：长时间使用更舒适（Starcraft 风格）
- **实时更新**：无需手动刷新
- **离线友好**：支持优雅降级

### 🔧 现代

- **ES Modules**：组件化结构清晰
- **SSE 流式更新**：实时且高效
- **REST API**：可集成到你自己的工具链
- **TypeScript-ready**：附带 JSDoc 类型信息

### 🔒 安全（最重要）

| 特性              | 说明                                           |
| ----------------- | ---------------------------------------------- |
| **认证模式**      | Token、Tailscale、Cloudflare Access、IP 白名单 |
| **无外部调用**    | 本地 100% 运行：无遥测、无 CDN                 |
| **默认本机监听**  | 默认绑定 `127.0.0.1`                           |
| **默认只读**      | 先看后控，降低误操作风险                       |
| **UI 不暴露密钥** | API Key / Token 不在前端展示                   |
| **审计日志**      | 谁在何时访问了什么，一目了然                   |

```bash
# 安全部署示例（Tailscale）
DASHBOARD_AUTH_MODE=tailscale node lib/server.js
# 仅允许你 Tailscale 网络内用户访问
```

---

## 功能特性

| 功能                       | 说明                       |
| -------------------------- | -------------------------- |
| 📊 **会话监控**            | 实时查看活跃 AI 会话       |
| ⛽ **LLM 用量仪表**        | Token 用量、成本、剩余额度 |
| 💻 **系统状态**            | CPU、内存、磁盘、温度      |
| ⏰ **定时任务**            | 查看与管理 Cron Jobs       |
| 🧠 **Cerebro 话题**        | 自动话题聚类与追踪         |
| 👥 **Operators（操作者）** | 查看谁在与代理交互         |
| 📝 **记忆浏览**            | 浏览 memory 文件与状态     |
| 🔒 **隐私控制**            | 演示/截图时隐藏敏感内容    |
| 💰 **成本拆解**            | 模型维度成本明细           |
| 📈 **节省预测**            | 与人工估算做月度对比       |

---

## 快速开始

```bash
npx clawhub@latest install command-center
cd skills/command-center
node lib/server.js
```

**默认访问地址： http://localhost:3333** 🎉

<details>
<summary>备选：Git clone</summary>

```bash
git clone https://github.com/jontsai/openclaw-command-center
cd openclaw-command-center
node lib/server.js
```

</details>

---

## 零配置体验

要查看会话、计划任务和服务商用量，请先完成 OpenClaw 设置。Command Center 可以独立启动，
但安装它不会设置 OpenClaw 或填充其工作区。

Command Center 会检查 OpenClaw 配置和常用工作区路径，包括 `~/.openclaw/workspace`。
如果使用命名配置档案，请通过对应的 `OPENCLAW_PROFILE` 启动 Command Center。
如果自动探测选错了目录，请将 `OPENCLAW_WORKSPACE` 设为工作区的绝对路径。

### 仪表盘数据来源

| 面板                  | 数据来源及首次运行检查                                                                                                                                         |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 计划任务（Cron Jobs） | 显示 OpenClaw 调度器中的任务。运行 `openclaw cron list --agent main --all --json` 可查看 Command Center 读取的任务。                                           |
| AI 任务（AI Jobs）    | 需要单独的可选提供方。「未连接」表示 Command Center 无法加载该提供方。OpenClaw 的计划任务显示在 Cron Jobs 面板中。                                             |
| LLM 用量（LLM Fuel）  | 从 `openclaw status --usage --json` 读取服务商的配额窗口。对于 Codex，请检查 `openai` 或 `openai-codex` 条目中是否包含用量窗口。缺少配额数据时会显示为不可用。 |

如果使用命名配置档案，请在这些命令中的 `openclaw` 后面紧接着加上 `--profile <name>`。

---

## 可选系统依赖

Command Center 仅需 **Node.js** 即可运行。部分系统监控功能可通过安装可选依赖获得增强体验，缺少时仪表盘仍可正常运行，相关指标会显示为零或优雅降级。

| 操作系统              | 软件包         | 用途                              | 安装方式                                               | 缺少时                        |
| --------------------- | -------------- | --------------------------------- | ------------------------------------------------------ | ----------------------------- |
| Linux                 | `sysstat`      | 磁盘 I/O（IOPS、吞吐量）          | `sudo apt install sysstat`                             | 磁盘统计显示为零              |
| Linux                 | `lm-sensors`   | 额外温度传感器                    | `sudo apt install lm-sensors`                          | 使用 thermal_zone（通常可用） |
| macOS (Intel)         | `osx-cpu-temp` | CPU 温度                          | [从源码编译](https://github.com/lavoiesl/osx-cpu-temp) | 回退至电池温度                |
| macOS (Apple Silicon) | 免密 `sudo`    | 通过 `powermetrics` 获取 CPU 温度 | 在 sudoers 中配置                                      | 界面显示提示                  |

Command Center 在启动时会一次性提示缺少的可选依赖。

---

## 配置

### 环境变量

| 变量                 | 说明                  | 默认值   |
| -------------------- | --------------------- | -------- |
| `PORT`               | 服务端口              | `3333`   |
| `OPENCLAW_WORKSPACE` | 工作区根目录          | 自动探测 |
| `OPENCLAW_PROFILE`   | 配置档名称（Profile） | （无）   |

### 🔒 认证模式

| 模式         | 适用场景       | 配置                                                      |
| ------------ | -------------- | --------------------------------------------------------- |
| `none`       | 本地开发       | `DASHBOARD_AUTH_MODE=none`                                |
| `token`      | API 访问       | `DASHBOARD_AUTH_MODE=token DASHBOARD_TOKEN=secret`        |
| `tailscale`  | 团队内网访问   | `DASHBOARD_AUTH_MODE=tailscale`                           |
| `cloudflare` | 公网部署       | `DASHBOARD_AUTH_MODE=cloudflare`                          |
| `allowlist`  | 固定 IP 白名单 | `DASHBOARD_AUTH_MODE=allowlist DASHBOARD_ALLOWED_IPS=...` |

### 📋 推荐的 OpenClaw 配置

#### Slack 线程能力（关键项）

```yaml
slack:
  capabilities:
    threading: all # all, dm, group, none
```

如果不启用线程，仪表盘对话题追踪能力会大幅下降。

#### 会话标签

```yaml
sessions:
  labelFormat: "{channel}:{topic}"
```

#### Cerebro（话题追踪）

Cerebro 是可选的工作区流程。仪表盘会展示工作区中 `cerebro/topics/` 下已有的话题数据。
也可以通过 `OPENCLAW_CEREBRO_DIR` 指定 Cerebro 根目录。只创建目录时面板仍为空，
直到有工作流程写入话题数据。

---

## API

| Endpoint            | 说明                             |
| ------------------- | -------------------------------- |
| `GET /api/state`    | **统一状态接口**（看板核心数据） |
| `GET /api/health`   | 健康检查                         |
| `GET /api/vitals`   | 系统指标                         |
| `GET /api/sessions` | 活跃会话                         |
| `GET /api/events`   | SSE 实时流                       |

---

## 截图

### 看板总览

<p align="center">
  <img src="docs/screenshots/hero.png" alt="Dashboard Hero" width="800">
</p>

### 会话面板

<p align="center">
  <img src="docs/screenshots/sessions-panel.png" alt="Sessions Panel" width="800">
</p>

### 定时任务面板

<p align="center">
  <img src="docs/screenshots/cron-panel.png" alt="Cron Jobs Panel" width="800">
</p>

### Cerebro 话题面板

<p align="center">
  <img src="docs/screenshots/cerebro-panel.png" alt="Cerebro Topics Panel" width="800">
</p>

### Operators（操作者）面板

<p align="center">
  <img src="docs/screenshots/operators-panel.png" alt="Operators Panel" width="800">
</p>

### 记忆浏览面板

<p align="center">
  <img src="docs/screenshots/memory-panel.png" alt="Memory Panel" width="800">
</p>

### 成本拆解弹窗

<p align="center">
  <img src="docs/screenshots/cost-modal.png" alt="Cost Breakdown Modal" width="800">
</p>

### Operator（操作者）详情

<p align="center">
  <img src="docs/screenshots/operator-modal.png" alt="Operator Details Modal" width="800">
</p>

### 隐私设置

<p align="center">
  <img src="docs/screenshots/privacy-modal.png" alt="Privacy Settings Modal" width="800">
</p>

### 会话详情

<p align="center">
  <img src="docs/screenshots/session-detail.png" alt="Session Details Panel" width="800">
</p>

---

## 贡献

欢迎贡献，提交前请先阅读 [CONTRIBUTING.md](CONTRIBUTING.md)。

### 保留国际化支持

修改界面时，必须保留现有的 `data-i18n` 属性及相关翻译钩子。新增或修改面向用户的文案（包括加载和错误状态）时，必须同步更新所有支持的语言。将翻译标签与动态数值分开，并在相关面板打开时及实时更新后验证英文 → 中文 → 英文切换。完整的代理要求请参阅 [AGENTS.md](AGENTS.md#-preserve-internationalization)。

### 开发命令

```bash
npm install          # 安装开发依赖
npm run dev          # 监听模式
npm run lint         # 代码规范检查
npm run format       # 自动格式化
./scripts/verify.sh  # 健康检查
```

---

## License

MIT © [Jonathan Tsai](https://github.com/jontsai)

---

<div align="center">

**[Install from ClawHub](https://www.clawhub.ai/jontsai/command-center)** · **[OpenClaw](https://github.com/openclaw/openclaw)** · **[Discord](https://discord.gg/clawd)**

</div>

## 项目看板（只读预览）

[项目看板](docs/architecture/project-portfolio.md)按工作流阶段汇总不同来源的交付目标，
而不是将任务或会话当作项目。Spacesuit 提供 Linear/Jira 适配器，Command Center
提供统一视图。保留来源状态、数据新鲜度和未知指标；安装不会自动连接跟踪系统，
也不会修改任务状态。当前版本读取明确选择的数据快照。

### 无需任务跟踪器即可浏览会话

作战视图默认显示原生目录中的**所有会话**。可按频道、智能体或活动时段分组；
有数据时再叠加成果、角色和主题关系。可点击的分组、组合筛选面包屑、密度缩放
与详情检查器支持无需预先搜索的浏览。隐私规则、快照覆盖范围和未知计费均明确
标记。参阅[源码试运行指南](docs/operations-source-pilot.md)，无需发布软件包即可
使用固定版本在其他配置文件中独立测试。
