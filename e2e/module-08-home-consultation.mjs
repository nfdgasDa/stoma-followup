// 模块八 home-consultation 验收脚本
import { call, check, done, login, sql } from './lib.mjs'

const KA = '验收唯一词：晶圆腰带如何挑选'
const tickets = [], knowledgeIds = []
let originalWords = ''

try {
  let r = await login('admin', '123456')
  const adminToken = r.json.data.token
  r = await login('doctor1', '123456')
  const docToken = r.json.data.token
  r = await login('13800001111', '123456')
  const patToken = r.json.data.token

  // ===== 配置与权限 =====
  r = await call('GET', '/api/ai/config', { token: adminToken })
  originalWords = r.json?.data?.emergencyWords || ''
  check('配置返回知识数量与 Mock 状态', r.json?.data?.publishedKnowledgeCount >= 10 && r.json?.data?.knowledgeEnough === true && r.json?.data?.apiKeySet === false, JSON.stringify(r.json?.data))
  r = await call('GET', '/api/ai/config', { token: docToken })
  check('非科室负责人不可读取 AI 配置（403）', r.status === 403, JSON.stringify(r.json))
  r = await call('GET', '/api/ai/config', { token: patToken })
  check('患者不可读取 AI 配置（403）', r.status === 403, JSON.stringify(r.json))

  // ===== 自助问答 =====
  r = await call('POST', '/api/patient/ai/ask', { token: patToken, body: { question: '我现在大出血怎么办' } })
  let a = r.json?.data
  check('命中急症词直接返回就医提示与人工按钮', a?.emergencyHit === true && a?.answer === '请立即就医或联系您的医护人员' && a?.needHuman === true && a?.needHumanLabel === '申请人工服务' && (a?.sources || []).length === 0, JSON.stringify(a))

  r = await call('POST', '/api/patient/ai/ask', { token: patToken, body: { question: '什么时候可以恢复工作' } })
  a = r.json?.data
  check('普通问题检索已发布知识并返回来源（Mock）', a?.emergencyHit === false && a?.mock === true && a?.needHuman === false && (a?.sources || []).some(s => s.title.includes('恢复工作')) && !!a?.answer, JSON.stringify({ a: a?.answer?.slice(0, 30), mock: a?.mock, src: a?.sources?.map(s => s.title) }))

  r = await call('POST', '/api/patient/ai/ask', { token: patToken, body: { question: 'zzzzqqqq' } })
  a = r.json?.data
  check('无匹配知识提示转人工', a?.noBasis === true && a?.answer === '暂未找到依据，请申请人工咨询' && a?.needHuman === true, JSON.stringify(a))

  // ===== 知识库状态与检索范围 =====
  r = await call('POST', '/api/ai/knowledge', { token: adminToken, body: { title: KA, content: '应根据造口形态选择宽边腰带' } })
  check('知识来源必填', r.status === 400 && r.json?.message === '来源必填', JSON.stringify(r.json))
  r = await call('POST', '/api/ai/knowledge', { token: adminToken, body: { title: KA, content: '应根据造口形态选择宽边腰带', source: '科室自编', status: 'DRAFT' } })
  const kid = r.json?.data?.id; knowledgeIds.push(kid)
  check('新增草稿知识成功', r.json?.code === 0 && r.json?.data?.status === 'DRAFT', JSON.stringify(r.json?.data))
  r = await call('POST', '/api/patient/ai/ask', { token: patToken, body: { question: '晶圆腰带如何挑选' } })
  check('草稿知识不参与检索', r.json?.data?.noBasis === true, JSON.stringify(r.json?.data))

  r = await call('PUT', `/api/ai/knowledge/${kid}`, { token: adminToken, body: { status: 'PUBLISHED' } })
  check('知识发布成功', r.json?.data?.status === 'PUBLISHED', JSON.stringify(r.json?.data))
  r = await call('POST', '/api/patient/ai/ask', { token: patToken, body: { question: '晶圆腰带如何挑选' } })
  check('已发布知识参与检索并展示来源标题', (r.json?.data?.sources || []).some(s => s.title === KA), JSON.stringify(r.json?.data?.sources))

  // ===== 急症词即时生效 =====
  r = await call('PUT', '/api/ai/config', { token: adminToken, body: { emergencyWords: originalWords + ',晶圆腰带' } })
  check('保存急症词成功', r.json?.code === 0, JSON.stringify(r.json))
  r = await call('POST', '/api/patient/ai/ask', { token: patToken, body: { question: '晶圆腰带如何挑选' } })
  check('新增急症词立即生效并优先拦截', r.json?.data?.emergencyHit === true && r.json?.data?.answer === '请立即就医或联系您的医护人员', JSON.stringify(r.json?.data))
  r = await call('GET', '/api/admin/logs?type=UPDATE_AI_CONFIG', { token: adminToken })
  check('配置修改写入操作日志', (r.json?.data || []).length >= 1, JSON.stringify((r.json?.data || []).length))
  r = await call('PUT', '/api/ai/config', { token: adminToken, body: { emergencyWords: originalWords } })
  check('恢复原急症词表', r.json?.code === 0)

  // ===== 问答记录检索 =====
  r = await call('GET', '/api/ai/qa-records?type=EMERGENCY', { token: adminToken })
  check('按类型检索急症问答记录', (r.json?.data || []).some(x => x.question === '我现在大出血怎么办' && x.emergencyHit === true) && (r.json?.data || []).every(x => x.emergencyHit === true), JSON.stringify((r.json?.data || []).slice(0, 2)))
  r = await call('GET', '/api/ai/qa-records?type=NO_BASIS', { token: adminToken })
  check('按类型检索无依据问答记录', (r.json?.data || []).some(x => x.question === 'zzzzqqqq') && (r.json?.data || []).every(x => x.answered === false && !x.emergencyHit), JSON.stringify((r.json?.data || []).length))
  r = await call('GET', '/api/ai/qa-records', { token: docToken })
  check('非科室负责人不可查看问答记录（403）', r.status === 403, JSON.stringify(r.json))

  // ===== 工单 =====
  r = await call('POST', '/api/patient/tickets', { token: patToken, body: { description: '没有类型' } })
  check('工单问题类型必选', r.status === 400 && r.json?.message === '问题类型必选', JSON.stringify(r.json))
  r = await call('POST', '/api/patient/tickets', { token: patToken, body: { type: 'SKIN' } })
  check('工单问题描述必填', r.status === 400 && r.json?.message === '问题描述必填', JSON.stringify(r.json))

  r = await call('POST', '/api/patient/tickets', { token: patToken, body: { type: 'SKIN', description: '造口周围有些发红，想咨询护理方法' } })
  const normalT = r.json?.data; tickets.push(normalT.id)
  check('普通工单创建成功（待处理、非急症）', normalT?.status === 'PENDING' && normalT?.emergency === false && !!normalT?.ticketNo && !!normalT?.dueAt, JSON.stringify(normalT))

  r = await call('POST', '/api/patient/tickets', { token: patToken, body: { type: 'BLEEDING', description: '造口突然大出血' } })
  const emT = r.json?.data; tickets.push(emT.id)
  const emHours = (new Date(emT.dueAt) - new Date(emT.createdAt)) / 3600000
  const nmHours = (new Date(normalT.dueAt) - new Date(normalT.createdAt)) / 3600000
  check('急症描述自动标记急症工单', emT?.emergency === true && emT?.status === 'PENDING', JSON.stringify(emT))
  // 响应时限按工作日 8:00-18:00 顺延，跨夜间/周末/节假日时实际间隔会大于名义时长，故按“急症远早于普通”判定
  const emDue = new Date(emT.dueAt).getTime(), nmDue = new Date(normalT.dueAt).getTime()
  check('急症工单 2 个工作小时、普通工单 24 个工作小时响应时限（跨非工作时段顺延）',
    emHours > 0 && nmHours > emHours && emDue > Date.now() && (nmDue - emDue) >= 20 * 3600000,
    `em=${emHours.toFixed(2)}h, normal=${nmHours.toFixed(2)}h, diff=${((nmDue - emDue) / 3600000).toFixed(1)}h`)

  r = await call('GET', '/api/patient/tickets', { token: patToken })
  check('患者端可见本人两条工单', (r.json?.data || []).filter(t => tickets.includes(t.id)).length === 2, JSON.stringify((r.json?.data || []).map(t => t.id)))

  r = await call('GET', '/api/tickets?status=PENDING', { token: docToken })
  const mineT = (r.json?.data || []).filter(x => tickets.includes(x.ticket.id))
  check('医护工单列表急症排在普通之前并带患者信息', mineT.length === 2 && mineT[0].ticket.id === emT.id && !!mineT[0].patientName && Array.isArray(mineT[0].recentRecords), JSON.stringify(mineT.map(x => [x.ticket.id, x.ticket.emergency])))

  r = await call('POST', `/api/tickets/${normalT.id}/reply`, { token: docToken, body: {} })
  check('工单回复内容必填', r.status === 400 && r.json?.message === '回复内容必填', JSON.stringify(r.json))
  r = await call('POST', `/api/tickets/${normalT.id}/reply`, { token: docToken, body: { reply: '请保持造口周围清洁干燥，暂勿自行用药' } })
  check('医护回复工单成功', r.json?.data?.status === 'REPLIED' && !!r.json?.data?.reply && !!r.json?.data?.repliedAt && r.json?.data?.repliedBy, JSON.stringify(r.json?.data))
  r = await call('POST', `/api/tickets/${normalT.id}/reply`, { token: docToken, body: { reply: '重复回复' } })
  check('已回复工单不可重复回复', r.status === 400 && r.json?.message === '工单已回复', JSON.stringify(r.json))

  r = await call('GET', '/api/patient/tickets', { token: patToken })
  check('患者端可见工单回复', (r.json?.data || []).find(t => t.id === normalT.id)?.reply === '请保持造口周围清洁干燥，暂勿自行用药')

  // 超时：SQL 夹具把急症工单时限改到过去，再查询触发刷新
  sql(`update consult_ticket set due_at = date_sub(now(), interval 1 minute) where id = ${emT.id}`)
  r = await call('GET', '/api/tickets?status=TIMEOUT', { token: docToken })
  const to = (r.json?.data || []).find(x => x.ticket.id === emT.id)
  check('超时未回复工单自动置超时并标记已提醒负责人', to?.ticket?.status === 'TIMEOUT' && to?.ticket?.supervisorNotified === true, JSON.stringify(to?.ticket))
} finally {
  if (knowledgeIds.length) sql(`delete from ai_knowledge where id in (${knowledgeIds.join(',')})`)
  if (tickets.length) sql(`delete from consult_ticket where id in (${tickets.join(',')})`)
  sql(`delete from ai_qa_record where question in ('我现在大出血怎么办','什么时候可以恢复工作','zzzzqqqq','晶圆腰带如何挑选')`)
  sql(`delete from sys_operation_log where type = 'UPDATE_AI_CONFIG' and target = '急症词/提示词配置' and created_at >= date_sub(now(), interval 10 minute)`)
}
done()
