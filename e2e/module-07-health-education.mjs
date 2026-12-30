// 模块七 health-education 验收脚本
import { call, check, done, login, sql } from './lib.mjs'

const sleep = ms => new Promise(r => setTimeout(r, ms))
const articles = [], patientIds = []
let articleA1, articleA2, articleA3

try {
  let r = await login('admin', '123456')
  const adminToken = r.json.data.token
  r = await login('doctor1', '123456')
  const docToken = r.json.data.token
  r = await login('13800001111', '123456')
  const patToken = r.json.data.token
  r = await call('GET', '/api/patient/me', { token: patToken })
  const ownPid = r.json.data.patient.id

  // ===== 文章管理 =====
  r = await call('POST', '/api/edu/articles', { token: adminToken, body: { content: '无标题' } })
  check('文章标题必填', r.status === 400 && r.json?.message === '标题必填', JSON.stringify(r.json))
  r = await call('POST', '/api/edu/articles', { token: adminToken, body: { title: '无正文' } })
  check('文章正文必填', r.status === 400 && r.json?.message === '正文必填', JSON.stringify(r.json))
  r = await call('POST', '/api/edu/articles', { token: docToken, body: { title: '越权文章', content: 'x' } })
  check('非负责人不可新增文章（403）', r.status === 403, JSON.stringify(r.json))

  const mk = async (title, category) => {
    const res = await call('POST', '/api/edu/articles', { token: adminToken, body: { title, category, content: title + ' 正文内容', source: '肠外科', videoUrl: '' } })
    articles.push(res.json.data.id)
    return res.json.data
  }
  articleA1 = await mk('模块七验收文章一', '造口护理')
  articleA2 = await mk('模块七验收文章二', '饮食指导')
  articleA3 = await mk('模块七验收文章三', '复诊指导')
  check('新增文章为草稿状态', articleA1.status === 'DRAFT' && articleA1.pinned === false, JSON.stringify(articleA1))

  r = await call('GET', '/api/patient/edu/articles', { token: patToken })
  check('草稿文章患者端不可见', !(r.json?.data || []).some(a => articles.includes(a.id)), JSON.stringify((r.json?.data || []).map(a => a.id)))

  r = await call('POST', `/api/edu/articles/${articleA3.id}/pin`, { token: adminToken })
  check('草稿文章不可置顶', r.status === 400 && r.json?.message === '仅已发布文章可置顶', JSON.stringify(r.json))

  r = await call('POST', `/api/edu/articles/${articleA1.id}/publish`, { token: adminToken })
  check('发布文章一成功', r.json?.data?.status === 'PUBLISHED' && !!r.json?.data?.publishedAt, JSON.stringify(r.json?.data))
  await sleep(30)
  r = await call('POST', `/api/edu/articles/${articleA2.id}/publish`, { token: adminToken })
  check('发布文章二成功', r.json?.data?.status === 'PUBLISHED', JSON.stringify(r.json?.data))
  r = await call('POST', `/api/edu/articles/${articleA1.id}/publish`, { token: adminToken })
  check('重复发布被拒绝', r.status === 400 && r.json?.message === '文章已发布', JSON.stringify(r.json))

  r = await call('GET', '/api/patient/edu/articles', { token: patToken })
  let mine = (r.json?.data || []).filter(a => articles.includes(a.id))
  check('已发布文章患者端可见并按发布时间倒序', mine.length === 2 && mine[0].id === articleA2.id && mine[1].id === articleA1.id, JSON.stringify(mine.map(a => [a.id, a.publishedAt])))

  r = await call('POST', `/api/edu/articles/${articleA1.id}/pin`, { token: adminToken })
  check('置顶文章一成功', r.json?.data?.pinned === true, JSON.stringify(r.json?.data))
  r = await call('POST', `/api/edu/articles/${articleA2.id}/pin`, { token: adminToken })
  check('置顶文章二后文章一自动取消置顶', r.json?.data?.pinned === true, JSON.stringify(r.json?.data))
  r = await call('GET', '/api/patient/edu/articles', { token: patToken })
  mine = (r.json?.data || []).filter(a => articles.includes(a.id))
  check('同屏仅保留 1 篇置顶且置顶在最前', mine.filter(a => a.pinned).length === 1 && mine[0].id === articleA2.id && mine[0].pinned === true, JSON.stringify(mine.map(a => [a.id, a.pinned])))

  // ===== 已读 =====
  r = await call('GET', `/api/patient/edu/articles/${articleA1.id}`, { token: patToken })
  const firstRead = r.json?.data?.readAt
  check('患者查看已发布文章详情并记录已读', r.json?.code === 0 && r.json?.data?.article?.id === articleA1.id && !!firstRead, JSON.stringify(r.json?.data?.readAt))
  await sleep(30)
  r = await call('GET', `/api/patient/edu/articles/${articleA1.id}`, { token: patToken })
  check('重复打开已读时间保持幂等', r.json?.data?.readAt === firstRead, `${r.json?.data?.readAt} vs ${firstRead}`)
  r = await call('GET', '/api/patient/edu/articles', { token: patToken })
  check('患者端列表回显已读标记', (r.json?.data || []).find(a => a.id === articleA1.id)?.read === true)

  // ===== 下架 =====
  r = await call('POST', `/api/edu/articles/${articleA2.id}/offline`, { token: adminToken })
  check('下架文章成功并取消置顶', r.json?.data?.status === 'OFFLINE' && r.json?.data?.pinned === false, JSON.stringify(r.json?.data))
  r = await call('GET', '/api/patient/edu/articles', { token: patToken })
  check('下架文章患者端不再展示', !(r.json?.data || []).some(a => a.id === articleA2.id))
  r = await call('GET', `/api/patient/edu/articles/${articleA2.id}`, { token: patToken })
  check('访问下架文章详情被拒绝', r.status === 400 && r.json?.message === '文章未发布或已下架', JSON.stringify(r.json))
  r = await call('GET', `/api/patient/edu/articles/${articleA3.id}`, { token: patToken })
  check('访问草稿文章详情被拒绝', r.status === 400 && r.json?.message === '文章未发布或已下架', JSON.stringify(r.json))

  // ===== 出院宣教 =====
  r = await call('POST', '/api/patients', { token: docToken, body: { name: '模块七验收患者', gender: 'F', age: 59, phone: '13966660001', inpatientNo: 'M07ZY0001' } })
  const pid = r.json.data.id
  patientIds.push(pid)
  const dUrl = `/api/patients/${pid}/discharge-edu`

  r = await call('POST', dUrl, { token: docToken, body: { content: '造口护理与饮食', mode: 'ORAL' } })
  check('复述结果必填', r.status === 400 && r.json?.message === '请选择复述结果', JSON.stringify(r.json))
  r = await call('POST', dUrl, { token: docToken, body: { content: '', mode: 'ORAL', retellResult: 'MASTERED' } })
  check('宣教内容必填', r.status === 400 && r.json?.message === '宣教内容必填', JSON.stringify(r.json))
  r = await call('POST', dUrl, { token: docToken, body: { content: '造口护理', retellResult: 'MASTERED' } })
  check('宣教方式必填', r.status === 400 && r.json?.message === '宣教方式必填', JSON.stringify(r.json))

  r = await call('POST', dUrl, { token: docToken, body: { content: '造口护理、饮食、活动、并发症预警、复诊时间', mode: 'ORAL', retellResult: '已掌握' } })
  check('宣教已掌握保存成功', r.json?.data?.retellResult === 'MASTERED' && r.json?.data?.educatorName === '李护士' && !!r.json?.data?.taughtAt, JSON.stringify(r.json?.data))

  r = await call('POST', dUrl, { token: docToken, body: { content: '造口护理复训', mode: 'VIDEO', retellResult: 'RETEACH' } })
  check('需再宣教须填写复评计划', r.status === 400 && r.json?.message === '需再宣教须填写复评计划', JSON.stringify(r.json))
  r = await call('POST', dUrl, { token: docToken, body: { content: '造口护理复训', mode: 'VIDEO', retellResult: '需再宣教', recheckPlan: '电话复评' } })
  check('需再宣教须填写复评日期', r.status === 400 && r.json?.message === '需再宣教须填写复评日期', JSON.stringify(r.json))

  r = await call('POST', dUrl, { token: docToken, body: { content: '造口护理复训', mode: 'VIDEO', retellResult: '需再宣教', recheckPlan: '电话复评', recheckDate: '2027-01-05' } })
  const reteachId = r.json?.data?.id
  check('需再宣教保存成功并生成待办', r.json?.data?.retellResult === 'RETEACH' && r.json?.data?.recheckDone === false, JSON.stringify(r.json?.data))

  r = await call('GET', '/api/discharge-edu/todos', { token: docToken })
  check('再宣教待办列表包含该记录', (r.json?.data || []).some(d => d.id === reteachId), JSON.stringify((r.json?.data || []).map(d => d.id)))
  r = await call('POST', `/api/discharge-edu/${reteachId}/finish`, { token: docToken })
  check('完成复评后待办消除', r.json?.data?.recheckDone === true, JSON.stringify(r.json?.data))
  r = await call('GET', '/api/discharge-edu/todos', { token: docToken })
  check('待办列表不再包含已完成记录', !(r.json?.data || []).some(d => d.id === reteachId))

  r = await call('POST', `/api/patients/${ownPid}/discharge-edu`, { token: patToken, body: { content: '越权', mode: 'ORAL', retellResult: 'MASTERED' } })
  check('患者越权记录出院宣教返回 403', r.status === 403, JSON.stringify(r.json))
} finally {
  if (articles.length) {
    sql(`delete from edu_read where article_id in (${articles.join(',')})`)
    sql(`delete from edu_article where id in (${articles.join(',')})`)
  }
  if (patientIds.length) {
    sql(`delete from edu_discharge where patient_id in (${patientIds.join(',')})`)
    sql(`delete from pat_patient where id in (${patientIds.join(',')})`)
  }
  sql(`delete from sys_operation_log where target like '%模块七验收%'`)
}
done()
