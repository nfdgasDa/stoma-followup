// 模块十六 管理端完善（三）：登录图形验证码、统计看板指标下钻与 CSV 导出、量表删除降级停用
import { BASE, call, check, done, login, sql } from './lib.mjs'

function cleanup() {
  sql(`delete from fu_scale_question where scale_id in (select id from fu_scale where code = 'SCALE_T16')`)
  sql(`delete from fu_scale where code = 'SCALE_T16'`)
  sql(`delete from sys_operation_log where target like '统计看板导出%' or target like '量表:验收临时量表%'`)
}
cleanup()

function solve(question) {
  const m = String(question || '').match(/(\d+)\s*([+-])\s*(\d+)/)
  if (!m) return ''
  return String(m[2] === '+' ? Number(m[1]) + Number(m[3]) : Number(m[1]) - Number(m[3]))
}

// ---- 登录图形验证码 ----
let r = await call('GET', '/api/auth/captcha')
check('图形验证码接口无需登录即可获取', r.json?.code === 0 && !!r.json?.data?.captchaId && /^\d+\s*[+-]\s*\d+\s*=\s*\?$/.test(r.json?.data?.question || ''), JSON.stringify(r.json))
check('验证码返回 SVG 图形与 5 分钟有效期', /^data:image\/svg\+xml;base64,/.test(r.json?.data?.image || '') && r.json?.data?.expireSeconds === 300, String(r.json?.data?.image || '').slice(0, 40))

r = await call('POST', '/api/auth/login', { body: { username: 'admin', password: '123456', captchaId: 'not-exists', captchaCode: '1' } })
check('无效验证码编号被拒绝', r.status === 400 && /验证码/.test(r.json?.message || ''), JSON.stringify(r.json))

let cap = (await call('GET', '/api/auth/captcha')).json.data
r = await call('POST', '/api/auth/login', { body: { username: 'admin', password: '123456', captchaId: cap.captchaId, captchaCode: '99' } })
check('验证码答案错误被拒绝', r.status === 400 && /验证码错误或已过期/.test(r.json?.message || ''), JSON.stringify(r.json))

r = await call('POST', '/api/auth/login', { body: { username: 'admin', password: '123456', captchaId: cap.captchaId, captchaCode: solve(cap.question) } })
check('验证码一次性有效（错误后同编号不可复用）', r.status === 400 && /验证码/.test(r.json?.message || ''), JSON.stringify(r.json))

cap = (await call('GET', '/api/auth/captcha')).json.data
r = await call('POST', '/api/auth/login', { body: { username: 'admin', password: '123456', captchaId: cap.captchaId, captchaCode: solve(cap.question) } })
const token = r.json?.data?.token
check('正确验证码可登录成功', r.json?.code === 0 && !!token, JSON.stringify(r.json))

r = await call('POST', '/api/auth/login', { body: { username: 'admin', password: '123456', captchaId: cap.captchaId, captchaCode: solve(cap.question) } })
check('已使用的验证码不可再次登录', r.status === 400 && /验证码/.test(r.json?.message || ''), JSON.stringify(r.json))

const doc = await login('doctor1', '123456')
const docToken = doc.json?.data?.token
check('未携带验证码的接口调用保持兼容（便于自动化验收）', !!docToken, JSON.stringify(doc.json))

// ---- 统计看板指标下钻 ----
r = await call('GET', '/api/admin/overview/detail?type=patients', { token })
let d = r.json?.data
check('在管患者下钻返回列定义与明细', r.json?.code === 0 && d?.title === '在管患者明细' && d?.columns?.some(c => c.key === 'phone') && Array.isArray(d?.rows) && d.rows.length > 0 && d.total === d.rows.length, JSON.stringify({ title: d?.title, total: d?.total }))
check('下钻明细手机号默认脱敏', d?.rows?.filter(x => x.phone).every(x => /^\d{3}\*{4}\d{4}$/.test(x.phone)), JSON.stringify((d?.rows || []).slice(0, 2)))

const ov = (await call('GET', '/api/admin/overview', { token })).json?.data
r = await call('GET', '/api/admin/overview/detail?type=warnings', { token })
check('待处理预警下钻条数与概览一致', r.json?.data?.rows?.length === ov?.pendingWarnings && r.json?.data?.columns?.some(c => c.key === 'reason'), JSON.stringify({ rows: r.json?.data?.rows?.length, ov: ov?.pendingWarnings }))

r = await call('GET', '/api/admin/overview/detail?type=surveys', { token })
check('满意度样本下钻含平均分列', r.json?.data?.title === '满意度有效样本明细' && r.json?.data?.columns?.some(c => c.key === 'avgScore'), JSON.stringify(r.json?.data?.columns))

r = await call('GET', '/api/admin/overview/detail?type=followups', { token })
check('本月随访下钻含时点与补录标记', r.json?.data?.columns?.some(c => c.key === 'timepoint') && r.json?.data?.columns?.some(c => c.key === 'makeup'), JSON.stringify(r.json?.data?.columns))

r = await call('GET', '/api/admin/overview/detail?type=new', { token })
check('本月新增下钻返回明细结构', r.json?.data?.title === '本月新增患者明细' && Array.isArray(r.json?.data?.rows), JSON.stringify(r.json?.data?.title))
r = await call('GET', '/api/admin/overview/detail?type=bound', { token })
check('已绑定患者下钻返回明细结构', r.json?.data?.title === '已绑定患者明细' && Array.isArray(r.json?.data?.rows), JSON.stringify(r.json?.data?.title))

r = await call('GET', '/api/admin/overview/detail?type=patients', { token: docToken })
check('普通医护不可下钻管理端明细（403）', r.status === 403, `status=${r.status}`)

// ---- 统计看板 CSV 导出 ----
const raw = await fetch(BASE + '/api/admin/overview/export?type=patients', { headers: { Authorization: 'Bearer ' + token } })
const rawBuf = Buffer.from(await raw.arrayBuffer())
check('导出响应为 UTF-8 BOM 的 CSV 附件', raw.status === 200 && rawBuf[0] === 0xEF && rawBuf[1] === 0xBB && rawBuf[2] === 0xBF && /text\/csv/.test(raw.headers.get('content-type') || '') && /attachment/.test(raw.headers.get('content-disposition') || ''), `ct=${raw.headers.get('content-type')} cd=${raw.headers.get('content-disposition')}`)
r = await call('GET', '/api/admin/overview/export?type=patients', { token })
const lines = (r.text || '').replace(/^\uFEFF/, '').trim().split(/\r?\n/)
const detailRows = (await call('GET', '/api/admin/overview/detail?type=patients', { token })).json?.data?.rows?.length
check('导出在管患者 CSV 含中文表头', r.status === 200 && lines[0].includes('姓名') && lines[0].includes('手机号（脱敏）'), lines[0])
check('导出 CSV 行数与明细一致', lines.length === detailRows + 1, `lines=${lines.length}, detail=${detailRows}`)
check('导出内容手机号已脱敏', lines.slice(1).every(l => !/1[3-9]\d{9}/.test(l.replace(/,/g, '')) || l.includes('****')), lines[1])

r = await call('GET', '/api/admin/overview/export?type=followups', { token })
const fl = (r.text || '').replace(/^\uFEFF/, '').trim().split(/\r?\n/)
check('导出本月随访明细 CSV', r.status === 200 && fl[0].includes('时点') && fl[0].includes('是否补录'), fl[0])

r = await call('GET', '/api/admin/overview/export?type=warnings', { token })
check('导出待处理预警 CSV', r.status === 200 && (r.text || '').includes('预警原因'), (r.text || '').slice(0, 80))

const logCnt = Number(sql(`select count(*) from sys_operation_log where type='EXPORT' and target like '统计看板导出%'`).trim())
check('导出动作写入操作日志', logCnt >= 3, `logCnt=${logCnt}`)

r = await call('GET', '/api/admin/overview/export?type=patients', { token: docToken })
check('普通医护不可导出管理端报表（403）', r.status === 403, `status=${r.status}`)

// ---- 量表删除降级停用 ----
r = await call('POST', '/api/scales', { token, body: { code: 'SCALE_T16', name: '验收临时量表', timepoint: 'D7', enabled: true } })
const sid = r.json?.data?.id
r = await call('DELETE', `/api/scales/${sid}`, { token })
const kept = Number(sql(`select count(*) from fu_scale where id=${sid} and enabled=0`).trim())
check('量表删除降级为停用并保留记录', r.json?.code === 0 && r.json?.data?.enabled === false && kept === 1, JSON.stringify(r.json))

cleanup()
done()
