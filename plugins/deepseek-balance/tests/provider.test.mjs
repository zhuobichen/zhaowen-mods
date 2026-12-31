import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const server = fileURLToPath(new URL('../server.mjs', import.meta.url))

function balance(t, env, settings = {}, response = {}) {
  const home = mkdtempSync(join(tmpdir(), 'mod-test-'))
  t.after(() => rmSync(home, { recursive: true, force: true }))
  mkdirSync(join(home, '.claude'))
  writeFileSync(join(home, '.claude', 'settings.json'), JSON.stringify({ env: settings }))
  // Stub all network access before the server is imported.
  const mock = join(home, 'offline.cjs')
  writeFileSync(mock, [
    'const config = ' + JSON.stringify(response),
    'global.fetch = async (url, options) => {',
    "  if (config.requireSignal && !options.signal) throw Error('missing signal')",
    "  if (config.networkError) throw Error('fixture-only')",
    '  return { ok: !config.status, status: config.status || 200, text: async () => {',
    "    if (config.broken) throw Error('fixture-only')",
    "    return config.body ?? JSON.stringify({balance_infos:[{currency:'CNY',total_balance:'5'}]})",
    '  }}',
    '}',
  ].join('\n'))
  const child = spawnSync(process.execPath, ['--require', mock, server], {
    env: { HOME: home, USERPROFILE: home, ...env },
    input: JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'deepseek_balance'}}) + '\n',
    timeout: 5000, encoding: 'utf8',
  })
  assert.equal(child.status, 0, child.stderr)
  return JSON.parse(child.stdout).result
}

test('ignores general session tokens in both locations', t => {
  const env = { ANTHROPIC_AUTH_TOKEN: 'fixture-only' }
  const result = balance(t, env, env)
  assert.equal(result.isError, true)
  assert.match(result.content[0].text, /DEEPSEEK_API_KEY/)
  assert.doesNotMatch(result.content[0].text, /fixture-only/)
})

test('accepts a dedicated key from either source with an offline response', t => {
  const env = { DEEPSEEK_API_KEY: 'fixture-only' }
  for (const result of [balance(t, env), balance(t, {}, env)]) {
    assert.match(result.content[0].text, /¥5/)
  }
})

const ask = (t, response) => balance(t, { DEEPSEEK_API_KEY: 'fixture-only' }, {}, response)

test('transport failures, HTTP errors and malformed bodies never echo provider text', t => {
  for (const response of [{ status: 401, body: 'fixture-only' }, { body: 'fixture-only' },
    { networkError: true }, { body: '{"message":"fixture-only"}' }]) {
    const result = ask(t, response)
    assert.equal(result.isError, true)
    assert.doesNotMatch(JSON.stringify(result), /fixture-only/)
  }
})

test('body failures still receive an RPC response', t => {
  const result = ask(t, { broken: true })
  assert.equal(result.isError, true)
  assert.doesNotMatch(JSON.stringify(result), /fixture-only/)
})

test('the request has a timeout covering body reads', t => {
  assert.match(ask(t, { requireSignal: true }).content[0].text, /¥5/)
})

test('null, booleans and blanks are unknown, real zero is preserved', t => {
  for (const total_balance of [null, false, true, '', '   ', [], '0x10', '1e309']) {
    const body = JSON.stringify({ balance_infos: [{ currency: 'CNY', total_balance }] })
    assert.equal(ask(t, { body }).isError, true)
  }
  const body = JSON.stringify({ balance_infos: [{ currency: 'CNY', total_balance: '0.00' }] })
  assert.match(ask(t, { body }).content[0].text, /¥0\.00/)
})

test('returns all balances in their own currency and filters invalid components', t => {
  const body = JSON.stringify({ balance_infos: [
    { currency: 'CNY', total_balance: '10.50', granted_balance: 'fixture-only' },
    { currency: 'USD', total_balance: '1.20', topped_up_balance: '0.30' },
  ] })
  const text = ask(t, { body }).content[0].text
  assert.match(text, /¥10\.50/)
  assert.match(text, /\$1\.20/)
  assert.match(text, /\$0\.30/)
  assert.doesNotMatch(text, /fixture-only/)
})

test('malformed messages receive errors, notifications receive no replies, ping survives', () => {
  const input = ['{', 'null', '{"jsonrpc":"2.0","method":"ping"}',
    '{"jsonrpc":"2.0","id":2,"method":"ping"}', ''].join('\n')
  const child = spawnSync(process.execPath, [server], { input, timeout: 5000, encoding: 'utf8', env: {} })
  assert.equal(child.status, 0)
  const replies = child.stdout.trim().split('\n').map(line => JSON.parse(line))
  assert.deepEqual(replies.map(r => r.error?.code ?? r.id), [-32700, -32600, 2])
})
