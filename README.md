# zhaowen-mods

给 AI 客户端做的外挂合集——**一个仓库，两个市场**：

- **Claude Code**：3 个 mod（提示行装饰 / 界面改造），以 marketplace 形式分发
- **Codex**：1 个插件（同一批点子的移植版），以 `.agents/plugins` 市场形式分发

> 2026-12-08 由 `zhaowen-claudemod` 改名，并把 `zhaowen-codexplugin` 并入。两个市场的**内部名保留旧名**（原因见文末「命名说明」）。

## 装：Claude Code

```bash
git clone git@github.com:zhuobichen/zhaowen-mods.git
```

然后在 Claude Code 里（本地那份克隆就是 marketplace 的**源**）：

```
/plugin marketplace add <本仓库路径>
/plugin install deepseek-balance --marketplace zhaowen-claudemod
/plugin install moon-band --marketplace zhaowen-claudemod
/plugin install novel-pane --marketplace zhaowen-claudemod
```

从别的机器装，走 GitHub 也行：`/plugin marketplace add zhuobichen/zhaowen-mods`。
换机器怎么完整复现这套配置，看 [MODS.md](./MODS.md)。

## 装：Codex

Codex 读的是根目录的 `.agents/plugins/marketplace.json`，把本仓库 clone 到本地后写进 `~/.codex/config.toml`：

```toml
[marketplaces.zhaowen-codexplugin]
source_type = "local"
source = '<本仓库的本地路径>'

[plugins."deepseek-balance@zhaowen-codexplugin"]
enabled = true
```

重启 Codex，敲 `/balance`。

### 密钥从哪来

`deepseek-balance` 按顺序找，找到就用：

1. 环境变量 `DEEPSEEK_API_KEY`
2. `~/.claude/settings.json` 里的 `env.DEEPSEEK_API_KEY`

Codex 插件不再使用通用的 `ANTHROPIC_AUTH_TOKEN`。如曾依赖该回退，请显式配置专用密钥并重启 Codex。

## 两边形态不一样（这是两个市场并存的原因）

Claude Code 的 mod 能**在输入框上方画一行**（`ui.render{component:'AbovePrompt'}`）。
Codex 没有这个接缝，所以同一个点子只能落在它支持的两种形态上：

| 原 mod（Claude Code） | 在 Codex 里 | 说明 |
|---|---|---|
| `deepseek-balance`（画一行余额） | **MCP 工具** `deepseek_balance` + skill + `/balance` | Codex 按需查询并分币种显示，Claude Code 提示行展示首个币种 |
| `moon-band`（月相 + 诗句 + 详解） | skill + 脚本（待做） | 语料与月相表随包，脚本算「这一分钟那一句」 |
| `novel-pane`（可折叠读书窗格） | skill + 脚本（待做） | 分页读、记位置；没有窗格可画 |

一句话：**Claude 那套是「装饰 + hook」，Codex 这套是「工具 + 说明书」**；移植时不能照抄文件结构，只能照抄「它替你做了什么」。

## 目录

```
.claude-plugin/marketplace.json   Claude 市场清单
deepseek-balance/ moon-band/ novel-pane/   Claude mod 源码（每个一个目录）
.agents/plugins/marketplace.json  Codex 市场清单
plugins/<name>/                   Codex 插件（.codex-plugin / skills / commands / .mcp.json）
tools/                            两个市场共用的开发小工具
MODS.md                           换机器复现清单（Claude 侧）
HISTORY.md                        改名与合并的时间线
```

## 一个 Claude mod 长什么样

```
<mod>/.claude-plugin/plugin.json   名字、版本、类型契约的位置
<mod>/hooks/hooks.json             模块清单
<mod>/hooks/register.tsx           钩子：注册事件、取数、画界面
<mod>/hooks/*.ts                   纯函数（解析、措辞），测试盯的就是这层
<mod>/types/index.d.ts             $.state 的类型契约
<mod>/tests/*.test.tsx             claude plugin test 跑的用例
```

## 改一个 mod

```
claude plugin validate <mod 目录>    静态检查：清单、钩子、$.env 读写了哪些
claude plugin test <mod 目录>        在跟钩子相同的环境里跑 tests/
```

装的是**目录**（不是快照），改完源码下一个会话生效；当前会话里可以敲 `/reload-plugins` 立刻生效。

## 命名说明（为什么市场内部名还是旧名）

| 位置 | 现在的名字 | 为什么不换 |
|---|---|---|
| `.claude-plugin/marketplace.json` 的 `name` | `zhaowen-claudemod` | 本机已装的插件登记成 `deepseek-balance@zhaowen-claudemod`，改这个 name 会让它们全部失效，必须 remove 后重装 |
| `.agents/plugins/marketplace.json` 的 `name` | `zhaowen-codexplugin` | 同上，`~/.codex/config.toml` 的 `[marketplaces.*]` 键按它写 |

仓库名改成 `zhaowen-mods` 不影响上面两个登记（GitHub 仓库名 ≠ marketplace 名）。想彻底统一，就把这两处的 `name` 改成 `zhaowen-mods`，然后：

- Claude：`/plugin marketplace remove zhaowen-claudemod` → 重新 `add` 并逐个 `install`
- Codex：改 `~/.codex/config.toml` 里的 market 键与 `plugins."…@…"` 两处
