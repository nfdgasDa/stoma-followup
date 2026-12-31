// 模块十七 验收单管理端缺口补齐验收：医护二维码与扫码注册、医护删除、患者手机号检索、
// 量表新增/编辑/删除/启停与题目排序、随访计划模板、随访记录查询、满意度阶段/推送/自动推送/题目维护、
// 宣教定向推送、活动成果展示
import { call, check, done, login, sql } from './lib.mjs'

const PHONE = '13917170001', FAMILY_PHONE = '13717170001', INPATIENT = 'ZY-AC17'
const STAFF_NO = 'N017', STAFF_USER = 'qr_doc17', STAFF_USER2 = 'qr_del17'
const SCALE_CODE = 'SCALE_T17'

function cleanup() {
  const pids = sql(`select id from pat_patient where phone='${PHONE}' or inpatient_no='${INPATIENT}'`).trim().split(/\s+/).filter(Boolean)
  for (const pid of pids) {
    for (const t of ['fu_warning', 'fu_record', 'fu_plan', 'sv_push', 'edu_push', 'edu_read', 'act_signup', 'pat_binding', 'pat_bind_code', 'med_surgery_info']) sql(`delete from ${t} where patient_id=${pid}`)
    sql(`delete from pat_patient where id=${pid}`)
  }
  sql(`delete from sys_user where username in ('${PHONE}','${STAFF_USER}','${STAFF_USER2}','qr_dupno17')`)
  sql(`delete from fu_scale_question where scale_id in (select id from fu_scale where code='${SCALE_CODE}')`)
  sql(`delete from fu_scale where code='${SCALE_CODE}'`)
  sql(`delete from fu_plan_template where name like '验收计划17%'`)
  sql(`delete from edu_push where article_id in (select id from edu_article where title like '验收宣教17%')`)
  sql(`delete from edu_article where title like '验收宣教17%'`)
  sql(`delete from sys_operation_log where target like '%qr_doc17%' or target like '%验收计划17%' or target like '%验收宣教17%' or target like '%验收量表17%'`)
}

cleanup()
const pad = n => String(n).padStart(2, '0')
const fmt = d => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`
const baseD = new Date(); baseD.setHours(0, 0, 0, 0)
const addDays = n => fmt(new Date(Date.UTC(baseD.getFullYear(), baseD.getMonth(), baseD.getDate() + n)))
const TODAY = addDays(0)
let tempPid = null, tempStaffId = null

try {
  let r = await login('admin', '123456')
  const token = r.json.data.token
  r = await login('doctor1', '123456')
  const docToken = r.json.data.token
  r = await call('GET', '/api/admin/staff')
  check('未登录不可访问受保护接口（401）', r.status === 401, `status=${r.status}`)

  // ===== 1. 医护二维码、重新生成与患者扫码注册 =====
  r = await call('POST', '/api/admin/users', { token, body: { username: STAFF_USER, realName: '二维码验收医师', role: 'DOCTOR', deptId: 1, staffNo: STAFF_NO, title: '主治医师', phone: '13817170001' } })
  tempStaffId = r.json?.data?.id
  check('新增验收医护人员成功', r.json?.code === 0 && !!tempStaffId, JSON.stringify(r.json))
  r = await call('GET', '/api/admin/staff', { token })
  const st = (r.json?.data || []).find(u => u.username === STAFF_USER)
  const qr1 = st?.qrToken
  check('医护列表返回个人二维码链接与令牌', !!st && !!qr1 && st.qrContent.includes(`/patient/register?staffId=${tempStaffId}&t=${qr1}`), JSON.stringify(st))
  r = await call('POST', '/api/admin/users', { token, body: { username: STAFF_USER, realName: '重复', role: 'DOCTOR', deptId: 1 } })
  check('账号唯一性校验', r.status === 400 && r.json?.message === '账号已存在', JSON.stringify(r.json))
  r = await call('POST', '/api/admin/users', { token, body: { realName: '无账号', role: 'DOCTOR', deptId: 1 } })
  check('医护人员必填校验（账号必填）', r.status === 400 && r.json?.message === '账号必填', JSON.stringify(r.json))
  r = await call('POST', '/api/admin/users', { token, body: { username: 'qr_dupno17', realName: '重复工号', role: 'DOCTOR', deptId: 1, staffNo: STAFF_NO } })
  check('医护人员工号唯一性校验', r.status === 400 && r.json?.message === '工号已存在', JSON.stringify(r.json))

  r = await call('GET', `/api/patient/register/staff/${tempStaffId}?t=${qr1}`)
  check('扫码可读取医护人员信息（公开接口）', r.json?.code === 0 && r.json?.data?.name === '二维码验收医师' && r.json?.data?.deptName === '肠外科', JSON.stringify(r.json))
  r = await call('GET', `/api/patient/register/staff/${tempStaffId}?t=wrong`)
  check('错误令牌不可读取医护信息', r.status === 400 && /二维码已失效/.test(r.json?.message || ''), JSON.stringify(r.json))
  const regBody = { staffId: String(tempStaffId), t: qr1, name: '扫码验收患者', gender: 'F', age: 48, phone: PHONE, inpatientNo: INPATIENT, address: '重庆市验收路17号', familyName: '验收家属17', familyRelation: '配偶', familyPhone: FAMILY_PHONE }
  r = await call('POST', '/api/patient/register', { body: { ...regBody, familyPhone: '' } })
  check('扫码注册必填家属信息校验', r.status === 400 && /家属/.test(r.json?.message || ''), JSON.stringify(r.json))
  r = await call('POST', '/api/patient/register', { body: { ...regBody, t: 'wrong' } })
  check('错误令牌不可注册', r.status === 400 && /二维码已失效/.test(r.json?.message || ''), JSON.stringify(r.json))
  r = await call('POST', '/api/patient/register', { body: regBody })
  tempPid = r.json?.data?.patientId
  check('患者扫码注册成功并开通账号', r.json?.code === 0 && !!tempPid && r.json?.data?.username === PHONE, JSON.stringify(r.json))
  r = await call('GET', `/api/patients/${tempPid}`, { token })
  check('注册后患者档案含基本信息、家属信息与绑定医护', r.json?.data?.name === '扫码验收患者' && r.json?.data?.familyName === '验收家属17' && r.json?.data?.familyRelation === '配偶' && r.json?.data?.doctorId === tempStaffId && r.json?.data?.inpatientNo === INPATIENT, JSON.stringify(r.json?.data))
  r = await login(PHONE, '123456')
  const patToken = r.json?.data?.token
  check('扫码注册患者可用手机号登录', r.json?.code === 0 && !!patToken, JSON.stringify(r.json))

  // 患者按手机号检索
  r = await call('GET', `/api/patients?keyword=${PHONE}`, { token })
  check('患者档案支持按手机号检索', (r.json?.data || []).some(p => p.id === tempPid), JSON.stringify((r.json?.data || []).map(p => p.name)))
  r = await call('GET', '/api/patients?keyword=13800001111', { token })
  check('按预置患者手机号可检索到张三', (r.json?.data || []).some(p => p.name === '张三'), JSON.stringify((r.json?.data || []).map(p => p.name)))
  r = await call('GET', `/api/patients?keyword=${encodeURIComponent('扫码验收患者')}`, { token })
  check('患者档案支持按姓名检索', (r.json?.data || []).length === 1 && r.json.data[0].id === tempPid, JSON.stringify((r.json?.data || []).map(p => p.name)))
  r = await call('PUT', `/api/patients/${tempPid}`, { token, body: { name: '扫码验收患者', address: '重庆市验收路18号', familyName: '验收家属17改', familyRelation: '子女' } })
  check('患者档案可编辑基本信息与家属信息', r.json?.code === 0 && r.json?.data?.address === '重庆市验收路18号' && r.json?.data?.familyName === '验收家属17改' && r.json?.data?.familyRelation === '子女', JSON.stringify(r.json))
  r = await call('GET', `/api/patients/${tempPid}`, { token })
  check('患者档案编辑后详情与列表展示一致', r.json?.data?.address === '重庆市验收路18号' && r.json?.data?.familyName === '验收家属17改' && r.json?.data?.familyRelation === '子女' && r.json?.data?.phone === PHONE, JSON.stringify(r.json?.data))

  // 重新生成二维码
  r = await call('POST', `/api/admin/users/${tempStaffId}/regenerate-qr`, { token })
  const qr2 = r.json?.data?.qrToken
  check('重新生成二维码令牌变化', r.json?.code === 0 && !!qr2 && qr2 !== qr1 && r.json?.data?.qrContent.includes(qr2), JSON.stringify(r.json))
  r = await call('GET', `/api/patient/register/staff/${tempStaffId}?t=${qr1}`)
  check('旧二维码立即失效', r.status === 400 && /二维码已失效/.test(r.json?.message || ''), JSON.stringify(r.json))
  r = await call('GET', `/api/patient/register/staff/${tempStaffId}?t=${qr2}`)
  check('新二维码可正常使用', r.json?.code === 0, JSON.stringify(r.json))
  r = await call('POST', `/api/admin/users/${tempStaffId}/regenerate-qr`, { token: docToken })
  check('普通医护不可重新生成二维码（403）', r.status === 403, `status=${r.status}`)

  // 编辑医护基本信息（姓名/职称/工号）与二维码一一对应
  r = await call('PUT', `/api/admin/users/${tempStaffId}`, { token, body: { realName: '二维码验收医师改', title: '副主任医师', staffNo: 'N017C', phone: '13817170002' } })
  check('编辑医护人员基本信息成功', r.json?.code === 0 && r.json?.data?.realName === '二维码验收医师改' && r.json?.data?.title === '副主任医师' && r.json?.data?.staffNo === 'N017C', JSON.stringify(r.json))
  r = await call('GET', '/api/admin/staff', { token })
  const staffAll = r.json?.data || []
  const stEdited = staffAll.find(u => u.id === tempStaffId)
  check('医护信息编辑后列表一致且个人二维码与本人一一对应', stEdited?.realName === '二维码验收医师改' && stEdited?.qrToken === qr2 && staffAll.every(u => u.qrContent?.includes(`staffId=${u.id}&t=${u.qrToken}`)) && new Set(staffAll.map(u => u.qrToken)).size === staffAll.length, JSON.stringify(stEdited))

  // 医护删除：有在管患者不可删
  r = await call('DELETE', `/api/admin/users/${tempStaffId}`, { token })
  check('名下有在管患者的医护不可删除', r.status === 400 && /在管患者/.test(r.json?.message || ''), JSON.stringify(r.json))
  r = await call('POST', '/api/admin/users', { token, body: { username: STAFF_USER2, realName: '待删除医护', role: 'DOCTOR', deptId: 1, staffNo: 'N017B', title: '护士' } })
  const delId = r.json?.data?.id
  r = await call('DELETE', `/api/admin/users/${delId}`, { token })
  const left = Number(sql(`select count(*) from sys_user where username='${STAFF_USER2}'`).trim())
  check('无在管患者的医护可删除', r.json?.code === 0 && left === 0, JSON.stringify(r.json))

  // ===== 2. 量表管理 =====
  r = await call('POST', '/api/scales', { token, body: { name: '验收量表17' } })
  check('量表编码必填校验', r.status === 400 && r.json?.message === '量表编码必填', JSON.stringify(r.json))
  r = await call('POST', '/api/scales', { token, body: { code: SCALE_CODE, name: '验收量表17', timepoint: 'D30', disease: '泌尿造口', deptId: 1, description: '验收用', enabled: true } })
  const sid = r.json?.data?.id
  check('新增量表成功（含病种与适用科室）', r.json?.code === 0 && !!sid && r.json?.data?.disease === '泌尿造口' && r.json?.data?.deptId === 1, JSON.stringify(r.json))
  r = await call('POST', '/api/scales', { token, body: { code: SCALE_CODE, name: '重复编码', timepoint: 'D30' } })
  check('量表编码唯一性校验', r.status === 400 && r.json?.message === '量表编码已存在', JSON.stringify(r.json))
  r = await call('PUT', `/api/scales/${sid}`, { token, body: { name: '验收量表17改', disease: '肠造口', deptId: 1, description: '已修改' } })
  check('编辑量表基本信息成功', r.json?.data?.name === '验收量表17改' && r.json?.data?.disease === '肠造口', JSON.stringify(r.json))
  r = await call('PUT', `/api/scales/${sid}/questions`, { token, body: [
    { content: '题目A', type: 'SINGLE', dimension: '认知', options: '[{"label":"是","score":2},{"label":"否","score":0}]' },
    { content: '题目B', type: 'SINGLE', dimension: '技能', options: '[{"label":"会","score":2},{"label":"不会","score":0}]' },
    { content: '题目C', type: 'SINGLE', dimension: '态度', options: '[{"label":"好","score":2},{"label":"差","score":0}]' }
  ] })
  check('新增量表题目并自动编号', r.json?.data?.length === 3 && r.json.data.map(q => q.seq).join(',') === '1,2,3', JSON.stringify(r.json))
  r = await call('PUT', `/api/scales/${sid}/questions`, { token, body: [
    { content: '题目C', type: 'SINGLE', dimension: '态度', options: '[{"label":"好","score":2},{"label":"差","score":0}]' },
    { content: '题目A', type: 'SINGLE', dimension: '认知', options: '[{"label":"是","score":2},{"label":"否","score":0}]' },
    { content: '题目B', type: 'SINGLE', dimension: '技能', options: '[{"label":"会","score":2},{"label":"不会","score":0}]' }
  ] })
  check('量表题目排序保存生效', r.json?.data?.map(q => q.content).join(',') === '题目C,题目A,题目B' && r.json?.data?.map(q => q.seq).join(',') === '1,2,3', JSON.stringify(r.json?.data?.map(q => q.content)))
  r = await call('PUT', `/api/scales/${sid}/questions`, { token, body: [
    { content: '题目C改', type: 'SINGLE', dimension: '态度', options: '[{"label":"好","score":2},{"label":"差","score":0}]' },
    { content: '题目A', type: 'SINGLE', dimension: '认知', options: '[{"label":"是","score":2},{"label":"否","score":0}]' },
    { content: '题目B', type: 'MULTI', dimension: '技能', options: '[{"label":"会","score":2},{"label":"不会","score":0}]' }
  ] })
  check('量表题目可编辑且题型与选项配置保存一致', r.json?.data?.[0]?.content === '题目C改' && r.json?.data?.[2]?.type === 'MULTI' && JSON.parse(r.json.data[2].options || '[]').length === 2, JSON.stringify(r.json?.data?.map(q => [q.content, q.type])))
  r = await call('GET', '/api/scales', { token })
  const savedScale = (r.json?.data || []).find(x => x.scale.id === sid)
  check('题目变更后与对应量表内容一致', savedScale?.questions?.length === 3 && savedScale.questions[0].content === '题目C改' && savedScale.questions[2].type === 'MULTI', JSON.stringify(savedScale?.questions?.map(q => q.content)))
  r = await call('POST', `/api/scales/${sid}/toggle`, { token })
  const off = r.json?.data?.enabled === false
  r = await call('GET', '/api/scales?enabledOnly=true', { token })
  check('关闭状态的量表不在可选量表列表中', off && !(r.json?.data || []).some(x => x.scale.id === sid), JSON.stringify((r.json?.data || []).map(x => x.scale.code)))
  r = await call('POST', `/api/scales/${sid}/toggle`, { token })
  check('量表开启/关闭切换生效', off && r.json?.data?.enabled === true, JSON.stringify(r.json))
  r = await call('GET', '/api/scales?enabledOnly=true', { token })
  check('开启状态的量表可在随访计划中选用', (r.json?.data || []).some(x => x.scale.id === sid), JSON.stringify((r.json?.data || []).map(x => x.scale.code)))
  r = await call('DELETE', `/api/scales/${sid}`, { token })
  check('未被引用的量表可删除', r.json?.code === 0 && Number(sql(`select count(*) from fu_scale where id=${sid}`).trim()) === 0, JSON.stringify(r.json))

  // ===== 3. 随访计划模板 =====
  r = await call('GET', '/api/plan-templates', { token })
  const tpls = r.json?.data || []
  check('预置 5 条随访计划模板（任务名称/类型/量表/群组/策略）', tpls.length === 5 && tpls.every(t => t.template.name && t.template.taskType && t.template.staffGroup && t.template.strategy && t.scaleName), JSON.stringify(tpls.map(t => [t.template.name, t.template.timepoint, t.scaleName])))
  r = await call('POST', '/api/plan-templates', { token, body: { name: '验收计划17', taskType: 'FOLLOWUP', timepoint: 'D30', offsetDays: 30, mode: 'PHONE', staffGroup: '', strategy: 'x' } })
  check('随访计划医护群组必选校验', r.status === 400 && r.json?.message === '随访医护人员群组必选', JSON.stringify(r.json))
  r = await call('POST', '/api/plan-templates', { token, body: { taskType: 'FOLLOWUP', timepoint: 'D30', offsetDays: 30, staffGroup: '主管医护', mode: 'PHONE' } })
  check('随访计划任务名称必填校验', r.status === 400 && r.json?.message === '任务名称必填', JSON.stringify(r.json))
  r = await call('POST', '/api/plan-templates', { token, body: { name: '验收计划17', taskType: 'FOLLOWUP', timepoint: 'D30', offsetDays: -1, staffGroup: '主管医护', mode: 'PHONE' } })
  check('随访计划策略天数不可为负', r.status === 400 && /非负整数/.test(r.json?.message || ''), JSON.stringify(r.json))
  const scaleId = (tpls.find(t => t.template.timepoint === 'D30') || tpls[0])?.template?.scaleId
  r = await call('POST', '/api/plan-templates', { token, body: { name: '验收计划17-A', taskType: 'EDU', timepoint: 'D30', offsetDays: 30, scaleId, staffGroup: '造口专科护士', mode: 'PHONE', strategy: '验收策略：逾期3天提醒', enabled: true } })
  const tplId = r.json?.data?.id
  check('新增随访计划成功', r.json?.code === 0 && !!tplId && r.json?.data?.staffGroup === '造口专科护士' && r.json?.data?.scaleId === scaleId, JSON.stringify(r.json))
  r = await call('PUT', `/api/plan-templates/${tplId}`, { token, body: { name: '验收计划17-B', taskType: 'REVIEW', timepoint: 'D90', offsetDays: 90, scaleId, staffGroup: '科室医护组', mode: 'CLINIC', strategy: '验收策略：门诊复查', enabled: true } })
  check('编辑随访计划各要素保存一致', r.json?.data?.name === '验收计划17-B' && r.json?.data?.taskType === 'REVIEW' && r.json?.data?.timepoint === 'D90' && r.json?.data?.offsetDays === 90 && r.json?.data?.staffGroup === '科室医护组' && r.json?.data?.mode === 'CLINIC' && r.json?.data?.strategy === '验收策略：门诊复查', JSON.stringify(r.json))
  r = await call('GET', '/api/plan-templates', { token })
  check('随访计划列表可查询到新增项', (r.json?.data || []).some(t => t.template.id === tplId && t.template.name === '验收计划17-B'), '')
  r = await call('DELETE', `/api/plan-templates/${tplId}`, { token })
  check('随访计划可删除', r.json?.code === 0 && !(await call('GET', '/api/plan-templates', { token })).json?.data?.some(t => t.template.id === tplId), JSON.stringify(r.json))

  // ===== 4. 随访记录查询（用注册患者生成计划并提交 D0 随访，同时验证自动推送满意度） =====
  r = await call('PUT', `/api/patients/${tempPid}/surgery`, { token, body: { inpatientNo: INPATIENT, name: '扫码验收患者', surgeryDate: addDays(-1), dischargeDate: TODAY, stomaType: 'COLOSTOMY' } })
  r = await call('POST', `/api/patients/${tempPid}/plans/generate`, { token })
  const plans = r.json?.data || []
  check('按随访计划模板生成 5 条随访计划', plans.length === 5 && plans.map(p => p.timepoint).join(',') === 'D0,D7,D30,D90,D180' && plans.map(p => p.mode).join(',') === 'CLINIC,ONLINE,PHONE,PHONE,PHONE', JSON.stringify(plans.map(p => [p.timepoint, p.mode])))
  const d0 = plans.find(p => p.timepoint === 'D0')

  // 阶段配置与自动推送开关
  r = await call('GET', '/api/survey/stages', { token })
  check('预置 5 个问卷阶段配置', (r.json?.data?.stages || []).length === 5 && r.json?.data?.stages?.[0]?.code === 'D0', JSON.stringify(r.json?.data?.stages?.map(s => [s.code, s.enabled])))
  const origStages = r.json.data.stages
  r = await call('PUT', '/api/survey/stages', { token, body: { stages: origStages.map(s => ({ code: s.code, title: s.title, enabled: s.code === 'D7' ? false : true })) } })
  check('问卷阶段可关闭（D7 关闭）', r.json?.data?.find(s => s.code === 'D7')?.enabled === false && r.json?.data?.find(s => s.code === 'D0')?.enabled === true, JSON.stringify(r.json?.data?.map(s => [s.code, s.enabled])))
  r = await call('POST', '/api/survey/push', { token, body: { patientId: tempPid, stage: 'D7' } })
  check('已关闭阶段的问卷不可推送', r.status === 400 && /该阶段问卷已关闭/.test(r.json?.message || ''), JSON.stringify(r.json))
  r = await call('POST', '/api/survey/push', { token, body: { patientId: tempPid, stage: 'D30' } })
  check('未完成随访阶段不可推送对应问卷', r.status === 400 && /未到推送时点/.test(r.json?.message || ''), JSON.stringify(r.json))
  r = await call('POST', '/api/survey/auto-push', { token, body: { enabled: true } })
  check('开启随访后自动推送', r.json?.data?.autoPush === true, JSON.stringify(r.json))

  // 提交 D0 随访记录
  r = await call('GET', `/api/followups/${d0.id}`, { token })
  const qs = r.json?.data?.questions || []
  const answers = qs.map(q => { const opts = JSON.parse(q.options || '[]'); const o = opts[0] || { score: 0 }; return { questionId: q.id, score: o.score || 0, warning: false, optionIndex: 0 } })
  r = await call('POST', `/api/followups/${d0.id}/record`, { token, body: { answers, chiefComplaint: '验收主诉', advice: '验收处理建议' } })
  check('提交 D0 随访记录成功', r.json?.code === 0 && !!r.json?.data?.id, JSON.stringify(r.json))
  r = await call('GET', '/api/patient/survey', { token: patToken })
  check('随访完成后自动推送对应阶段问卷给患者', r.json?.data?.push?.stage === 'D0' && r.json?.data?.push?.status === 'PUSHED' && r.json?.data?.push?.autoPushed === true, JSON.stringify(r.json?.data?.push))
  r = await call('POST', '/api/survey/push', { token, body: { patientId: tempPid, stage: 'D0' } })
  check('同阶段问卷不可重复推送', r.status === 400 && /已向该患者推送|已提交/.test(r.json?.message || ''), JSON.stringify(r.json))
  r = await call('POST', '/api/survey/auto-push', { token, body: { enabled: false } })
  check('关闭随访后自动推送', r.json?.data?.autoPush === false, JSON.stringify(r.json))
  r = await call('PUT', '/api/survey/stages', { token, body: { stages: origStages.map(s => ({ code: s.code, title: s.title, enabled: true })) } })
  check('恢复问卷阶段配置', r.json?.code === 0 && (r.json?.data || []).every(s => s.enabled === true), JSON.stringify(r.json))

  // 随访记录多条件查询
  r = await call('GET', `/api/followup-records?patientId=${tempPid}`, { token })
  const recs = r.json?.data || []
  check('随访记录含患者、方式、时间、结果、执行人与执行人姓名', recs.length === 1 && recs[0].patientName === '扫码验收患者' && recs[0].mode === 'CLINIC' && recs[0].totalScore != null && recs[0].maxScore != null && recs[0].doctorName && recs[0].actualDate && recs[0].advice === '验收处理建议' && recs[0].chiefComplaint === '验收主诉', JSON.stringify(recs[0]))
  check('随访记录详情含作答明细', JSON.parse(recs[0].answers || '[]').length === qs.length, recs[0]?.answers)
  r = await call('GET', `/api/followup-records?keyword=${encodeURIComponent('扫码验收患者')}`, { token })
  check('按患者姓名查询随访记录', (r.json?.data || []).length === 1 && r.json.data[0].patientId === tempPid, JSON.stringify(r.json?.data?.length))
  r = await call('GET', `/api/followup-records?patientId=${tempPid}&from=${addDays(1)}`, { token })
  check('按时间范围过滤随访记录', (r.json?.data || []).length === 0, JSON.stringify(r.json?.data))
  r = await call('GET', `/api/followup-records?patientId=${tempPid}&doctorId=999999`, { token })
  check('按执行医护过滤随访记录', (r.json?.data || []).length === 0, JSON.stringify(r.json?.data))
  r = await call('GET', `/api/followup-records?patientId=${tempPid}&doctorId=${recs[0].doctorId}&from=${addDays(-1)}&to=${addDays(1)}`, { token })
  check('按执行医护与时间范围可查询到随访记录', (r.json?.data || []).length === 1 && r.json.data[0].id === recs[0].id && r.json.data[0].doctorName === recs[0].doctorName, JSON.stringify(r.json?.data))

  // ===== 4.1 按阶段手动推送问卷（D7 完成后手动推 D7 阶段） =====
  const d7 = plans.find(p => p.timepoint === 'D7')
  r = await call('GET', `/api/followups/${d7.id}`, { token })
  const d7qs = r.json?.data?.questions || []
  const d7ans = d7qs.map(q => { const opts = JSON.parse(q.options || '[]'); const o = opts[0] || { score: 0 }; return { questionId: q.id, score: o.score || 0, warning: false, optionIndex: 0 } })
  r = await call('POST', `/api/followups/${d7.id}/record`, { token, body: { answers: d7ans, chiefComplaint: 'D7 复诊主诉', advice: 'D7 处理建议' } })
  check('提交 D7 随访记录成功', r.json?.code === 0 && !!r.json?.data?.id, JSON.stringify(r.json))
  r = await call('POST', '/api/survey/push', { token, body: { patientId: tempPid, stage: 'D7' } })
  const push7Id = r.json?.data?.id
  check('医护人员按阶段手动推送 D7 满意度问卷', r.json?.code === 0 && !!push7Id && r.json?.data?.stage === 'D7' && r.json?.data?.status === 'PUSHED' && r.json?.data?.autoPushed === false, JSON.stringify(r.json))
  r = await call('GET', '/api/patient/survey', { token: patToken })
  check('患者端可见按阶段推送的 D7 问卷及题目', r.json?.data?.push?.id === push7Id && r.json?.data?.push?.stage === 'D7' && (r.json?.data?.questions || []).length > 0, JSON.stringify(r.json?.data?.push))

  // ===== 5. 满意度问卷题目增删与排序 =====
  r = await call('GET', '/api/survey/questions', { token })
  const origQ = r.json?.data || []
  const withNew = [...origQ.map(q => ({ title: q.title, type: q.type, enabled: q.enabled, options: (q.options || []).map(o => ({ label: o.label, score: o.score })) })), { title: '验收新增建议17', type: 'TEXT', enabled: true, options: [] }]
  r = await call('PUT', '/api/survey/questions', { token, body: withNew })
  check('问卷可新增题目', (r.json?.data || []).length === origQ.length + 1 && r.json.data[r.json.data.length - 1].title === '验收新增建议17', JSON.stringify(r.json?.data?.map(q => q.title)))
  r = await call('GET', '/api/patient/survey', { token: patToken })
  check('题目保存后患者端问卷内容同步更新', (r.json?.data?.questions || []).some(q => q.title === '验收新增建议17' && q.type === 'TEXT'), JSON.stringify((r.json?.data?.questions || []).map(q => q.title)))
  const moved = [withNew[1], withNew[0], ...withNew.slice(2)]
  r = await call('PUT', '/api/survey/questions', { token, body: moved })
  check('问卷题目排序生效', r.json?.data?.[0]?.title === moved[0].title && r.json?.data?.[1]?.title === moved[1].title, JSON.stringify(r.json?.data?.map(q => q.title)))
  r = await call('PUT', '/api/survey/questions', { token, body: withNew.slice(0, origQ.length - 1) })
  check('问卷可删除题目（保留题目可保存）', r.json?.data?.length === origQ.length - 1, JSON.stringify(r.json?.data?.length))
  r = await call('PUT', '/api/survey/questions', { token, body: origQ.map(q => ({ title: q.title, type: q.type, enabled: q.enabled, options: (q.options || []).map(o => ({ label: o.label, score: o.score })) })) })
  check('恢复预置 6 道问卷题目', r.json?.data?.length === origQ.length, JSON.stringify(r.json?.data?.length))
  check('保存问卷复用题目ID（仅删除后重建的题目除外）', (r.json?.data || []).slice(0, origQ.length - 1).every((q, i) => q.id === origQ[i].id), JSON.stringify((r.json?.data || []).map(q => q.id)) + ' vs ' + JSON.stringify(origQ.map(q => q.id)))

  // 患者填写并提交 D7 问卷 → 汇总按阶段统计、已提交状态可查
  r = await call('GET', '/api/patient/survey', { token: patToken })
  const svQs = r.json?.data?.questions || []
  const svAns = svQs.map(q => q.type === 'SINGLE' ? { questionId: q.id, optionId: q.options?.[0]?.id } : { questionId: q.id, text: '验收建议：流程顺畅' })
  r = await call('POST', `/api/patient/survey/${push7Id}/submit`, { token: patToken, body: { answers: svAns } })
  check('患者逐项填写并提交满意度问卷成功', r.json?.code === 0 && r.json?.data?.status === 'SUBMITTED' && !!r.json?.data?.submittedAt, JSON.stringify(r.json))
  r = await call('GET', '/api/survey/summary', { token })
  const stageStats = r.json?.data?.stageStats || []
  const stD7 = stageStats.find(s => s.code === 'D7'), stD0 = stageStats.find(s => s.code === 'D0')
  check('满意度汇总按阶段统计回收数与均分', stD7?.submittedCount === 1 && stD7?.avgScore != null && stD0?.submittedCount === 0, JSON.stringify(stageStats))
  r = await call('GET', '/api/survey/patients', { token })
  const sp = (r.json?.data || []).find(x => x.patientId === tempPid)
  check('已提交问卷状态可查询', (sp?.pushes || []).some(x => x.stage === 'D7' && x.status === 'SUBMITTED'), JSON.stringify(sp?.pushes))


  // ===== 6. 宣教定向推送 =====
  r = await call('GET', '/api/edu/articles', { token })
  const pub = (r.json?.data || []).find(x => x.article.status === 'PUBLISHED')
  check('存在已发布宣教文章', !!pub, '')
  r = await call('POST', `/api/edu/articles/${pub.article.id}/push`, { token, body: { patientIds: [tempPid] } })
  check('向指定患者推送已发布宣教文章', r.json?.code === 0 && r.json?.data?.pushed === 1 && r.json?.data?.pushCount >= 1, JSON.stringify(r.json))
  r = await call('POST', `/api/edu/articles/${pub.article.id}/push`, { token, body: { patientIds: [tempPid] } })
  check('重复推送同一患者不重复计数', r.json?.code === 0 && r.json?.data?.pushed === 0, JSON.stringify(r.json))
  r = await call('GET', `/api/edu/articles/${pub.article.id}/pushes`, { token })
  check('可查询宣教推送记录', (r.json?.data || []).some(x => x.patientId === tempPid && x.patientName === '扫码验收患者'), JSON.stringify(r.json?.data))
  r = await call('GET', '/api/patient/edu/articles', { token: patToken })
  check('推送后患者端可见该宣教文章', (r.json?.data || []).some(x => x.id === pub.article.id), '')
  r = await call('POST', '/api/edu/articles', { token, body: { title: '验收宣教17草稿', category: '造口护理', content: '草稿内容' } })
  const draftId = r.json?.data?.id
  r = await call('POST', `/api/edu/articles/${draftId}/push`, { token, body: { patientIds: [tempPid] } })
  check('未发布文章不可推送', r.status === 400 && /仅已发布的文章可推送/.test(r.json?.message || ''), JSON.stringify(r.json))
  await call('DELETE', `/api/edu/articles/${draftId}`, { token })
  r = await call('POST', '/api/edu/articles', { token, body: { title: '验收宣教17发布', category: '造口护理', content: '发布内容17' } })
  const pubId = r.json?.data?.id
  r = await call('GET', '/api/patient/edu/articles', { token: patToken })
  check('草稿状态宣教文章患者端不可见', !!pubId && !(r.json?.data || []).some(x => x.id === pubId), JSON.stringify((r.json?.data || []).map(x => x.id)))
  r = await call('POST', `/api/edu/articles/${pubId}/publish`, { token })
  const pubOk = r.json?.data?.status === 'PUBLISHED'
  r = await call('GET', '/api/patient/edu/articles', { token: patToken })
  check('宣教文章发布后患者端可见', pubOk && (r.json?.data || []).some(x => x.id === pubId), JSON.stringify((r.json?.data || []).map(x => x.id)))
  r = await call('POST', `/api/edu/articles/${pubId}/offline`, { token })
  const offOk = r.json?.data?.status === 'OFFLINE'
  r = await call('GET', '/api/patient/edu/articles', { token: patToken })
  const listAfterOff = r.json?.data || []
  r = await call('POST', `/api/edu/articles/${pubId}/push`, { token, body: { patientIds: [tempPid] } })
  check('宣教文章下架后患者端不可见且不可推送', offOk && !listAfterOff.some(x => x.id === pubId) && r.status === 400 && /仅已发布/.test(r.json?.message || ''), JSON.stringify(r.json))
  await call('DELETE', `/api/edu/articles/${pubId}`, { token })

  // ===== 7. 公益活动成果展示 =====
  r = await call('GET', '/api/activities', { token })
  const act = (r.json?.data || [])[0]?.activity
  const oldResult = act?.result ?? null
  r = await call('PUT', `/api/activities/${act.id}`, { token, body: { result: '验收成果展示：参与患者 20 人，满意度提升' } })
  check('活动成果展示内容可维护', r.json?.data?.activity?.result === '验收成果展示：参与患者 20 人，满意度提升', JSON.stringify(r.json?.data?.activity))
  r = await call('GET', '/api/patient/activities', { token: patToken })
  check('患者端活动可见成果展示', (r.json?.data || []).some(x => x.activity.id === act.id && x.activity.result === '验收成果展示：参与患者 20 人，满意度提升'), JSON.stringify((r.json?.data || []).map(x => [x.activity.id, x.activity.result])))
  r = await call('PUT', `/api/activities/${act.id}`, { token, body: { result: '' } })
  r = await call('GET', '/api/patient/activities', { token: patToken })
  check('活动成果清空后患者端不再展示且活动列表与配置一致', (r.json?.data || []).some(x => x.activity.id === act.id && !x.activity.result), JSON.stringify((r.json?.data || []).map(x => [x.activity.id, x.activity.result])))
  sql(`update act_activity set result = ${oldResult === null ? 'null' : `'${String(oldResult).replace(/'/g, "''")}'`} where id=${act.id}`)

} catch (e) {
  check('脚本执行异常', false, e.stack || String(e))
} finally {
  cleanup()
}
done()
