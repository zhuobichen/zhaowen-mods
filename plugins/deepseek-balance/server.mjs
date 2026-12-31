#!/usr/bin/env node
// DeepSeek 余额查询的 MCP 服务（stdio）。
//
// 从 Claude Code 的 `deepseek-balance` mod 移植。那边是 hooks 里画一行；Codex 没有
// 画 UI 的地方，所以这里换成**模型能调的工具**：什么时候查、查完怎么讲，交给模型。
//
// 协议：stdin/stdout 上按行收发 JSON-RPC 2.0（MCP stdio 传输）。
// 只实现 initialize / tools/list / tools/call / ping 四个必须的。

import { readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

const BALANCE_URL = 'https://api.deepseek.com/user/balance'
const SERVER_NAME = 'deepseek-balance'
const SERVER_VERSION = '0.1.0'

/** 找 key 的顺序：环境变量优先，最后回退到 Claude Code 的 settings。 */
const KEY_VARS = ['DEEPSEEK_API_KEY']

/**
 * 只允许明确指定给 DeepSeek 的密钥。其他提供商的会话令牌不应发送到余额端点。
 */
const settingsKeyOf = () => {
  try {
    const path = join(homedir(), '.claude', 'settings.json')
    const parsed = JSON.parse(readFileSync(path, 'utf8'))
    const env = parsed?.env ?? {}

    for (const name of KEY_VARS) {
      const value = env[name]

      if (typeof value === 'string' && value.trim() !== '') return { value: value.trim(), source: `Claude Code settings env.${name}` }
    }
  } catch {
    // 没装过 Claude Code、或者文件坏了：跳过
  }

  return null
}

/** 返回 `{ value, source }`，找不到就是 null。 */
const keyOf = () => {
  for (const name of KEY_VARS) {
    const value = process.env[name]

    if (typeof value === 'string' && value.trim() !== '') return { value: value.trim(), source: `环境变量 ${name}` }
  }

  return settingsKeyOf()
}

/** 账号余额接口的返回，只取我们这个工具用得到的部分。 */
const amountOf = (currency, total) => {
  if (currency === 'CNY') return `¥${total}`
  if (currency === 'USD') return `$${total}`

  return currency === undefined || currency === '' ? total : `${total} ${currency}`
}

// Number(null), Number(false) and Number('') would all invent a zero.
const isAmount = value =>
  (typeof value === 'number' || (typeof value === 'string' && /^-?\d+(?:\.\d+)?$/.test(value))) &&
  Number.isFinite(Number(value))

/** 查一次余额，返回给模型看的文本。 */
const readBalance = async () => {
  const found = keyOf()

  if (found === null) {
    return {
      text:
        `没有找到 DeepSeek 的 API key。查过：环境变量 ${KEY_VARS.join(' / ')}、` +
        '以及 ~/.claude/settings.json 里的 env。' +
        `把 key 放进环境变量 DEEPSEEK_API_KEY 后重启 Codex（MCP 子进程只在启动时读环境变量）。`,
      isError: true,
    }
  }

  let body
  try {
    const response = await fetch(BALANCE_URL, {
      headers: { Authorization: `Bearer ${found.value}` },
      signal: AbortSignal.timeout(15000),
    })
    if (!response.ok) {
      const hint = response.status === 401 ? `（密钥来源为 ${found.source}）` : ''
      await response.body?.cancel()
      return { text: `DeepSeek 返回 HTTP ${response.status}${hint}`, isError: true }
    }
    body = await response.text()
  } catch (error) {
    const text = error?.name === 'TimeoutError' ? 'DeepSeek 请求超时。' : '无法读取 DeepSeek 响应。'
    return { text, isError: true }
  }

  let payload
  try {
    payload = JSON.parse(body)
  } catch {
    return { text: 'DeepSeek 响应格式无效。', isError: true }
  }
  if (payload?.is_available === false) {
    return { text: '账户报告没有可用余额。', isError: false }
  }
  const balances = payload?.balance_infos
  if (!Array.isArray(balances) || !balances.length ||
      balances.some(info => !isAmount(info?.total_balance) ||
        typeof info.currency !== 'string' || !/^[A-Z]{3}$/.test(info.currency))) {
    return { text: '未获得有效的余额与币种。', isError: true }
  }
  const lines = []
  for (const info of balances) {
    lines.push(`可用余额：${amountOf(info.currency, info.total_balance)}`)
    if (isAmount(info.granted_balance)) lines.push(`赠送余额：${amountOf(info.currency, info.granted_balance)}`)
    if (isAmount(info.topped_up_balance)) lines.push(`充值余额：${amountOf(info.currency, info.topped_up_balance)}`)
  }
  return { text: lines.join('\n'), isError: false }
}

const TOOLS = [
  {
    name: 'deepseek_balance',
    description:
      '查询 DeepSeek 账户的可用余额（含赠送/充值余额）。用 /user/balance 接口，' +
      '需要环境变量 DEEPSEEK_API_KEY。用户问“我还有多少钱”“余额多少”时用它。',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
]

const send = message => {
  process.stdout.write(`${JSON.stringify(message)}\n`)
}

const reply = (id, result) => send({ jsonrpc: '2.0', id, result })
const fail = (id, code, message) => send({ jsonrpc: '2.0', id, error: { code, message } })

/** 处理一条消息；通知（没有 id）不回。 */
const handle = async message => {
  if (message?.jsonrpc !== '2.0' || typeof message.method !== 'string') {
    fail(null, -32600, 'invalid request')
    return
  }
  const { id, method, params } = message
  if (id === undefined) return

  if (method === 'initialize') {
    reply(id, {
      // 回客户端自己的版本号，它说什么就是什么；没给就用一个通用的
      protocolVersion: params?.protocolVersion ?? '2024-11-05',
      capabilities: { tools: {} },
      serverInfo: { name: SERVER_NAME, version: SERVER_VERSION },
    })

    return
  }

  if (method === 'notifications/initialized') return
  if (method === 'ping') {
    reply(id, {})

    return
  }

  if (method === 'tools/list') {
    reply(id, { tools: TOOLS })

    return
  }

  if (method === 'tools/call') {
    const name = params?.name

    if (name !== 'deepseek_balance') {
      fail(id, -32602, `unknown tool: ${String(name)}`)

      return
    }

    const outcome = await readBalance()

    reply(id, {
      content: [{ type: 'text', text: outcome.text }],
      ...(outcome.isError ? { isError: true } : {}),
    })

    return
  }

  fail(id, -32601, `method not found: ${String(method)}`)
}

// ---- stdio 按行收发 ------------------------------------------------------
let buffer = ''
let pending = 0
let ending = false

/**
 * stdin 关了之后**不要** `process.exit()`：在有句柄正在关闭时强退，Node 会在
 * Windows 上抛 libuv 断言（`handle->flags & UV_HANDLE_CLOSING`）并以 0xC0000409 崩掉。
 * 没有在飞的请求时，事件循环会自己结束，退出码是 0。
 */
const maybeExit = () => {
  // 故意留空：让事件循环耗尽后自然退出
}

process.stdin.setEncoding('utf8')
process.stdin.on('data', chunk => {
  buffer += chunk

  let newline = buffer.indexOf('\n')

  while (newline >= 0) {
    const line = buffer.slice(0, newline).trim()

    buffer = buffer.slice(newline + 1)

    if (line !== '') {
      try {
        const message = JSON.parse(line)

        pending += 1
        void handle(message)
          .catch(() => {
            if (message?.id !== undefined) fail(message.id, -32603, 'internal error')
          })
          .finally(() => {
            pending -= 1
            maybeExit()
          })
      } catch {
        fail(null, -32700, 'parse error')
      }
    }

    newline = buffer.indexOf('\n')
  }
})

process.stdin.on('end', () => {
  ending = true
  maybeExit()
})
