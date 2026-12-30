// 全量接口验收：顺序执行 10 个模块脚本，汇总断言数
// 用法：npm run verify（需服务运行在 BASE，默认 http://localhost:8080）
import { spawn } from 'node:child_process'
import { readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const scripts = readdirSync(here).filter(f => /^module-\d+-.*\.mjs$/.test(f)).sort()

function runOne(file) {
  return new Promise(resolve => {
    const child = spawn(process.execPath, [join(here, file)], { env: process.env, shell: false })
    let out = ''
    child.stdout.on('data', d => (out += d))
    child.stderr.on('data', d => (out += d))
    child.on('close', code => {
      const m = out.match(/结果:\s*(\d+)\s*passed,\s*(\d+)\s*failed/)
      const fails = out.split('\n').filter(l => l.includes('FAIL')).map(l => l.trim())
      resolve({
        file,
        code,
        passed: m ? Number(m[1]) : 0,
        failed: m ? Number(m[2]) : -1,
        fails,
        out
      })
    })
  })
}

const results = []
for (const s of scripts) {
  process.stdout.write(`→ ${s} ... `)
  const r = await runOne(s)
  results.push(r)
  if (r.failed === 0 && r.code === 0) console.log(`OK (${r.passed} 断言)`)
  else console.log(`失败 (${r.passed} passed, ${r.failed < 0 ? '脚本异常' : r.failed + ' failed'})`)
}

console.log('\n模块验收汇总：')
console.log('| 脚本 | 断言 | 结果 |')
console.log('|---|---|---|')
let totalPassed = 0
let totalFailed = 0
for (const r of results) {
  const ok = r.failed === 0 && r.code === 0
  totalPassed += r.passed
  totalFailed += r.failed < 0 ? 1 : r.failed
  console.log(`| ${r.file} | ${r.passed} | ${ok ? '通过' : '失败'} |`)
}
console.log(`\n合计: ${totalPassed} passed, ${totalFailed} failed`)

for (const r of results.filter(x => x.failed !== 0 || x.code !== 0)) {
  console.log(`\n===== ${r.file} 失败详情 =====`)
  if (r.fails.length) console.log(r.fails.join('\n'))
  else console.log(r.out.slice(-2000))
}

process.exit(totalFailed > 0 ? 1 : 0)
