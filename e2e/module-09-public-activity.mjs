// 模块九 public-activity 验收脚本
import { call, check, done, login, sql } from './lib.mjs'

const iso = offsetMs => { const d = new Date(Date.now() + offsetMs); const p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}` }
const TITLE = '模块九公益：造口患者居家护理沙龙'
const acts = []
let a1, a2, a3

try {
  let r = await login('admin', '123456')
  const adminToken = r.json.data.token
  r = await login('doctor1', '123456')
  const docToken = r.json.data.token
  r = await login('13800001111', '123456')
  const pat1 = r.json.data.token
  r = await login('13800003333', '123456')
  const pat2 = r.json.data.token

  const create = async (body, token = adminToken) => { const res = await call('POST', '/api/activities', { token, body }); if (res.json?.data?.activity?.id || res.json?.data?.id) acts.push(res.json.data.activity?.id || res.json.data.id); return res }

  // ===== 发布校验 =====
  const base = { title: TITLE, startTime: iso(2 * 3600 * 1000), location: '门诊大厅', quota: 2, description: '造口护理经验分享' }
  r = await create({ ...base, title: '' }); check('活动标题必填', r.status === 400 && r.json?.message === '活动标题必填', JSON.stringify(r.json))
  r = await create({ ...base, startTime: iso(-3600 * 1000) }); check('活动时间不能早于当前时间', r.status === 400 && r.json?.message === '活动时间不能早于当前时间', JSON.stringify(r.json))
  r = await create({ ...base, location: ' ' }); check('活动地点必填', r.status === 400 && r.json?.message === '活动地点必填', JSON.stringify(r.json))
  r = await create({ ...base, quota: 0 }); check('名额须为正整数', r.status === 400 && r.json?.message === '名额须为正整数', JSON.stringify(r.json))
  r = await create(base, docToken); check('非科室负责人不可发布活动（403）', r.status === 403, JSON.stringify(r.json))

  r = await create(base)
  a1 = r.json.data
  check('发布活动成功（报名中、患者可见）', a1?.activity?.status === 'OPEN' && a1?.activity?.listed === true && a1?.remaining === 2, JSON.stringify(r.json?.data))

  r = await create({ ...base, title: TITLE + '（远期）', startTime: iso(3 * 24 * 3600 * 1000), quota: 5 })
  a2 = r.json.data
  r = await create({ ...base, title: TITLE + '（单名额）', startTime: iso(3 * 3600 * 1000), quota: 1 })
  a3 = r.json.data
  check('创建名额为 1 的活动', a3?.activity?.status === 'OPEN' && a3?.remaining === 1, JSON.stringify(r.json?.data))

  // ===== 患者端可见 =====
  r = await call('GET', '/api/patient/activities', { token: pat1 })
  check('患者端可见已发布活动', (r.json?.data || []).some(x => (x.id || x.activity?.id) === a1.activity.id), JSON.stringify((r.json?.data || []).map(x => x.id || x.activity?.id)))
  r = await call('GET', '/api/activities', { token: pat1 })
  check('患者访问活动管理接口返回 403', r.status === 403, JSON.stringify(r.json))

  // ===== 报名 =====
  r = await call('POST', `/api/patient/activities/${a1.activity.id}/signup`, { token: pat1, body: { phone: '13800001111' } })
  check('报名姓名必填', r.status === 400 && r.json?.message === '姓名必填', JSON.stringify(r.json))
  r = await call('POST', `/api/patient/activities/${a1.activity.id}/signup`, { token: pat1, body: { name: '张三', phone: '12345' } })
  check('报名手机号格式校验', r.status === 400 && r.json?.message === '手机号格式不正确', JSON.stringify(r.json))

  r = await call('POST', `/api/patient/activities/${a1.activity.id}/signup`, { token: pat1, body: { name: '张三', phone: '13800001111' } })
  check('报名成功剩余名额减 1', r.json?.code === 0 && r.json?.data?.signedCount === 1 && r.json?.data?.remaining === 1, JSON.stringify(r.json?.data))
  r = await call('POST', `/api/patient/activities/${a1.activity.id}/signup`, { token: pat1, body: { name: '张三', phone: '13800001111' } })
  check('重复报名被拒绝', r.status === 400 && r.json?.message === '您已报名，不可重复报名', JSON.stringify(r.json))

  r = await call('POST', `/api/patient/activities/${a1.activity.id}/signup`, { token: pat2, body: { name: '王五', phone: '13800003333' } })
  check('最后一名报名后活动自动截止', r.json?.code === 0 && r.json?.data?.remaining === 0 && r.json?.data?.activity?.status === 'CLOSED', JSON.stringify(r.json?.data))
  r = await call('POST', `/api/patient/activities/${a1.activity.id}/signup`, { token: pat1, body: { name: '张三', phone: '13800001111' } })
  check('截止后报名被拒绝', r.status === 400 && ['您已报名，不可重复报名', '活动报名已截止', '名额已满'].includes(r.json?.message), JSON.stringify(r.json))

  r = await call('POST', `/api/patient/activities/${a3.activity.id}/signup`, { token: pat2, body: { name: '王五', phone: '13800003333' } })
  check('单名额活动报名后截止', r.json?.code === 0 && r.json?.data?.activity?.status === 'CLOSED' && r.json?.data?.remaining === 0, JSON.stringify(r.json?.data))
  r = await call('POST', `/api/patient/activities/${a3.activity.id}/signup`, { token: pat1, body: { name: '张三', phone: '13800001111' } })
  check('名额已满后他人报名提示名额已满', r.status === 400 && r.json?.message === '名额已满', JSON.stringify(r.json))

  // ===== 下架 =====
  r = await call('POST', `/api/activities/${a2.activity.id}/offline`, { token: adminToken })
  check('下架活动成功', r.json?.code === 0, JSON.stringify(r.json))
  r = await call('GET', '/api/patient/activities', { token: pat1 })
  check('下架活动患者端不再展示', !(r.json?.data || []).some(x => (x.id || x.activity?.id) === a2.activity.id))
  r = await call('POST', `/api/patient/activities/${a2.activity.id}/signup`, { token: pat1, body: { name: '张三', phone: '13800001111' } })
  check('下架活动不可报名', r.status === 400 && r.json?.message === '活动已下架', JSON.stringify(r.json))

  // ===== 名单与导出 =====
  r = await call('GET', `/api/activities/${a1.activity.id}/signups`, { token: docToken })
  const list = r.json?.data?.list || r.json?.data || []
  check('报名名单手机号脱敏', list.length === 2 && list.every(x => /^\d{3}\*{4}\d{4}$/.test(x.phoneMasked || '') && x.phone === undefined), JSON.stringify(list))

  r = await call('GET', `/api/activities/${a2.activity.id}/export`, { token: docToken })
  check('活动前 1 天之前不可导出', r.status === 400 && /才可导出报名名单/.test(r.json?.message || ''), JSON.stringify(r.json))

  r = await call('GET', `/api/activities/${a1.activity.id}/export`, { token: docToken })
  const exp = r.json?.data
  check('活动前 1 天内可导出且手机号脱敏并带 BOM', exp?.count === 2 && exp?.content?.startsWith('\uFEFF') && exp.content.includes('138****1111') && !exp.content.includes('13800001111') && exp.content.includes('138****3333'), JSON.stringify(exp && { f: exp.filename, c: exp.count, head: exp.content.slice(0, 80) }))

  r = await call('GET', `/api/admin/logs?type=EXPORT`, { token: adminToken })
  check('导出操作写入操作日志', (r.json?.data || []).some(l => (l.target || '').includes(TITLE) && /导出报名名单/.test(l.result || '')), JSON.stringify((r.json?.data || []).slice(0, 2)))
} finally {
  if (acts.length) {
    sql(`delete from act_signup where activity_id in (${acts.join(',')})`)
    sql(`delete from act_activity where id in (${acts.join(',')})`)
  }
  sql(`delete from sys_operation_log where target like '%模块九公益%'`)
}
done()
