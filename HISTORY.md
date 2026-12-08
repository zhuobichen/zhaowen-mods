# 历史记录

只记「什么时期改了什么」，逐行代码变更看 git 历史。

## 2026-10

- **10-15** `zhaowen-claudemod` 建库：`deepseek-balance` 作为第一个 mod 入库（提示行上方一行 DeepSeek 余额 + `/balance`）；当天补上「最近五个整点每小时花费」。
- **10-15** `moon-band` 入库：月相 + 月龄 + 一句古诗；随后迭代了几版——月龄改成距上次新月的真实天数、诗句换成 46167 句的唐诗宋词语料（每分钟一句、一轮不重复）、加朝代与「详解」按钮（答案缓存）、再加 `/poem` 命令。
- **10-15** `novel-pane` 入库：会话里开可折叠窗格读书；前后改了十几版画法与交互——控件先搬到提示框上面、又退回窗格第一行、一次一屏、按钮 + 滚轮卷轴、书单点着换书、进度按文件记住。
- **10-15** 加 `MODS.md`：换机器照着复现整套 Claude Code 配置的清单。
- **10-20** `zhaowen-codexplugin` 建库：Codex 插件市场骨架 + `deepseek-balance`（`/balance` 命令 + MCP 工具 + skill，2 个提交）。原因是 Codex 没有「在输入框上方画一行」的接缝，同一批点子只能换成「工具 + 说明书」的形态。

## 2026-12

- **12-08** 合并：`zhaowen-claudemod` 改名为 `zhaowen-mods`（保留原 27 个提交），把 `zhaowen-codexplugin` 的 `.agents/` 与 `plugins/` 原样并入，README 重写成一份（两边各怎么装、形态对照、命名说明），另加本文件。`zhaowen-codexplugin` 仓库随后由用户删除；两个市场的内部名保留旧名，避免本机已装插件失效（详见 README「命名说明」）。
