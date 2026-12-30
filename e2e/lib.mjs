// 接口验收脚本公共工具：所有模块脚本复用
export const BASE = process.env.BASE || 'http://localhost:8080'

let pass = 0, fail = 0

export async function call(method, path, { token, body } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {})
    },
    body: body === undefined ? undefined : JSON.stringify(body)
  })
  const text = await res.text()
  let json = null
  try { json = JSON.parse(text) } catch { /* 非 JSON 响应 */ }
  return { status: res.status, json, text }
}

export function check(name, cond, detail = '') {
  if (cond) { pass++; console.log('  PASS ' + name) }
  else { fail++; console.log('  FAIL ' + name + (detail ? ' -> ' + detail : '')) }
}

export function done() {
  console.log(`\n结果: ${pass} passed, ${fail} failed`)
  if (fail > 0) process.exit(1)
}

export async function login(username, password) {
  return call('POST', '/api/auth/login', { body: { username, password } })
}
