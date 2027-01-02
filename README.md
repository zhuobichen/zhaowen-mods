# zhaowen-mods

给 AI 客户端做的外挂合集——**一个仓库，两个市场**：

- **Claude Code**：3 个 mod（提示行装饰 / 界面改造），以 marketplace 形式分发
- **Codex**：1 个插件（同一批点子的移植版），以 `.agents/plugins` 市场形式分发

> 2026-12-08 由 `zhaowen-claudemod` 改名，并把 `zhaowen-codexplugin` 并入。两个市场的**内部名保留旧名**（原因见文末「命名说明」）。

## 兼容表：每个功能在两个客户端上有没有

| 功能（插件名） | Claude Code<br>市场 `zhaowen-claudemod` | Codex<br>市场 `zhaowen-codexplugin` |
|---|---|---|
| 账户余额一行（`deepseek-balance`） | ✅ 提示行上方画一行，`/balance` 刷新 | ✅ **但形态不同**：MCP 工具 `deepseek_balance` + skill + `/balance`（Codex 没有提示行接缝） |
| 月相 + 诗句（`moon-band`） | ✅ 提示行上方一行，`/moon` 收起 | ❌ **尚未提供**（只有 Claude 侧） |
| 可折叠读书窗格（`novel-pane`） | ✅ `/novel <文件>` 打开，再敲收起 | ❌ **尚未提供**（Codex 没有画窗格的接缝） |

两条硬约束：

1. **不要拿 Claude 的安装命令去装 Codex 侧的东西**——两个客户端读的是两份不同清单（`.claude-plugin/marketplace.json` 与 `.agents/plugins/marketplace.json`）。
2. **同名 ≠ 同一份东西**：两边都有的 `deepseek-balance` 是两份独立实现（Claude 侧画一行、Codex 侧是工具），别混着排错。

上表依据：Claude 市场清单列了 3 个（`deepseek-balance` / `moon-band` / `novel-pane`），Codex 市场清单只列了 1 个（`deepseek-balance`）——见 `.claude-plugin/marketplace.json` 第 8–24 行、`.agents/plugins/marketplace.json` 第 6–19 行，以及 `plugins/` 下实际只有 `deepseek-balance/`。

## 装：Claude Code（先只装一个，不需要任何密钥）

最短路径先只试 `moon-band`——它**纯装饰，不碰 API key**，不用先配余额密钥：

```bash
git clone git@github.com:zhuobichen/zhaowen-mods.git
```

然后在 Claude Code 里（本地那份克隆就是 marketplace 的**源**）：

```
/plugin marketplace add <本仓库绝对路径>
/plugin install moon-band@zhaowen-claudemod
```

`zhaowen-claudemod` 就是 `.claude-plugin/marketplace.json` 第 2 行的 `"name"`，也是插件登记名里的市场部分（`moon-band@zhaowen-claudemod`）。

**成功信号**：提示行上方多出一行月相 + 诗句，`/moon` 能收起、再敲展开。
（仓库别处旧文档写的等价形式是 `/plugin install moon-band --marketplace zhaowen-claudemod`，两种都指向同一个市场。）

确认这行能出来之后，再按需装另外两个：

```
/plugin install novel-pane@zhaowen-claudemod
/plugin install deepseek-balance@zhaowen-claudemod     # 这个需要 DEEPSEEK_API_KEY，见「密钥从哪来」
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

**这个键是怎么来的**（`插件名@市场名`，两段都能在仓库里查到）：

| 键的一段 | 值 | 出处 |
|---|---|---|
| 插件名 | `deepseek-balance` | `.agents/plugins/marketplace.json` 第 8 行 `"name"`；也是 `plugins/deepseek-balance/.codex-plugin/plugin.json` 第 2 行 |
| 市场名 | `zhaowen-codexplugin` | `.agents/plugins/marketplace.json` 第 2 行 `"name"`（同一个名字也是上面 `[marketplaces.…]` 那个键） |

重启 Codex，敲 `/balance`，或直接问「我还有多少余额」让它调 `deepseek_balance` 工具。

> Codex 侧目前**只有** `deepseek-balance` 这一个插件；上表里 `moon-band` / `novel-pane` 标了「尚未提供」，别照 Claude 的装法往 Codex 里塞。

## 排错：先查装没装上，最后才看密钥

**顺序很重要**——「没装上」和「缺凭据」的现象看起来都像"它不工作"，但其实完全不是一回事：

1. **先查客户端对不对**：Claude Code 的命令只在 Claude Code 里有效，Codex 的 TOML 只在 Codex 里有效。
2. **再查市场来源**：`/plugin marketplace list` 里有没有 `zhaowen-claudemod`；Codex 侧 `~/.codex/config.toml` 里 `[marketplaces.zhaowen-codexplugin]` 的 `source` 是否指向真实存在的本地路径。
3. **再查插件是否启用**：Claude 侧该插件是否已 install；Codex 侧 `[plugins."…@…"]` 是否 `enabled = true`。
4. **以上都对，才轮到密钥** `DEEPSEEK_API_KEY`。

三种现象要分清：

| 现象 | 怎么认出来 | 处理 |
|---|---|---|
| **没装上** | `/plugin` 列表里没有该插件；`/plugin install` 报找不到市场；Codex 里 `/balance` 不认、工具列表里没有 `deepseek_balance` | 回到上面 1–3 步查客户端 / 市场来源 / 是否启用 |
| **已装但缺凭据** | 工具原话：`没有找到 DeepSeek 的 API key。查过：环境变量 DEEPSEEK_API_KEY、以及 ~/.claude/settings.json 里的 env。…`（`server.mjs` 第 70–78 行） | 设好 `DEEPSEEK_API_KEY`，**然后重启 Codex**——MCP 子进程只在启动时读环境变量；或写进 `~/.claude/settings.json` 的 `env` |
| **服务暂不可用** | `DeepSeek 请求超时。` / `无法读取 DeepSeek 响应。` / `DeepSeek 返回 HTTP 5xx`；401 会附带「密钥来源为 …」 | 网络或服务侧问题，稍后重试；只有 HTTP 401 才回头怀疑 key 写错 |

例外一种不算错：`账户报告没有可用余额。`（`server.mjs` 第 103–105 行，`isError: false`）——这是正常结果，意思是余额为 0，不是程序坏了。

## 密钥从哪来

`deepseek-balance` 按顺序找，找到就用：

1. 环境变量 `DEEPSEEK_API_KEY`
2. `~/.claude/settings.json` 里的 `env.DEEPSEEK_API_KEY`

Codex 插件不再使用通用的 `ANTHROPIC_AUTH_TOKEN`。如曾依赖该回退，请显式配置专用密钥并重启 Codex。

（出处：`server.mjs` 第 19 行 `KEY_VARS = ['DEEPSEEK_API_KEY']`、第 43–51 行先看环境变量再看设置；`plugins/deepseek-balance/.mcp.json` 第 11–13 行把这个变量转发给 MCP 子进程。）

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
