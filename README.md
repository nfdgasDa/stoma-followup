# 造口术后随访管理系统（stoma-followup）

面向肠造口术后患者的随访管理系统：院内医护工作台（Element Plus）+ 患者 H5（Vant），覆盖 OpenSpec 中 10 个 capability 的全部需求。

## 技术栈

| 层 | 选型 |
|---|---|
| 后端 | Spring Boot 3.2.5（Java 17）、Spring Data JPA、Spring Security（无状态 Token）、MySQL 5.7 |
| 前端 | Vue 3 + Vite 5 + Vue Router + Element Plus 2.7（医护端）+ Vant 4（患者 H5） |
| 规范 | OpenSpec 2.4.2，`openspec/specs/*` 共 10 个 capability |

## 目录

```
stoma-followup/
├─ backend/                  Spring Boot 服务（8080）
│  ├─ src/main/java/com/stoma/{common,config,entity,repo,service,controller}
│  └─ src/main/resources/static/   前端构建产物（随 jar 一起发布，单端口访问）
├─ frontend/                 Vue 3 源码（开发端口 5173，/api 代理到 8080）
│  └─ src/{staff,patient}    医护端 12 页 / 患者端 10 页
└─ openspec/                 规范与变更
```

## 启动

```bash
# 1) 数据库（本机 MySQL 5.7，root/123456）
mysql -uroot -p123456 -e "CREATE DATABASE IF NOT EXISTS stoma_followup DEFAULT CHARACTER SET utf8mb4;"

# 2) 后端（首次会自动建表并初始化医院/科室/账号/字典/量表/知识库/问卷）
cd backend
mvn -DskipTests package
java -jar target/stoma-followup-backend-1.0.0.jar

# 3) 前端（已并入 jar 的 static，可直接访问；如需改前端热更新再用 dev）
cd frontend && npm install && npm run dev
# 改完前端后重新构建并覆盖静态资源：
# npm run build && cp -r dist/* ../backend/src/main/resources/static/
```

浏览器访问：<http://localhost:8080/>（医护端 <http://localhost:8080/staff/login>，患者端 <http://localhost:8080/patient/login>）

## 演示账号

| 角色 | 账号 | 密码 | 说明 |
|---|---|---|---|
| 科室负责人 | admin | 123456 | 全部管理权限 |
| 医护 | doctor1 | 123456 | 仅看本人主管患者 |
| 患者 | 13800001111 | 123456 | 张三（已绑定，主管 doctor1） |
| 患者 | 13800003333 | 123456 | 王五（已绑定，D7 为网络随访，可演示自填） |

> 新患者流程：医护端「患者管理」建档 → 患者在患者端 `/patient/bind-code` 输入手机号＋住院号生成绑定码（二维码＋6 位数字码，24 小时有效）→ 医生/护士用手机扫码打开 `/staff/bind?code=XXXXXX`（或在「扫码绑定」页点“扫一扫患者二维码”直接调用摄像头识别，或手动输入 6 位码）→ 预览患者信息并确认绑定。绑定后患者与扫码医生一对一绑定，手机号即登录账号、初始密码 123456。
> 手机扫码需将 `APP_BASE_URL` 设为局域网/公网可访问地址（默认 `http://localhost:8080`），例如 `APP_BASE_URL=http://192.168.1.10:8080`。管理端与医护端已做移动端适配（窄屏 <768px 侧边栏收为抽屉菜单、弹窗/抽屉/表单/表格自适应、指标卡下钻弹窗与权限矩阵单列排布、统计概览工具栏换行）；页面内“扫一扫”调用摄像头需 HTTPS 或 localhost，HTTP 局域网环境下会提示改用系统相机扫码或手动输入 6 位码。
> 患者端已做 App 化升级（PWA）：支持“添加到主屏幕”独立窗口打开、离线外壳缓存与断网提示、全面屏安全区、首页/随访/宣教/我的下拉刷新；Service Worker 仅在 HTTPS 或 localhost 下注册，局域网 HTTP 下自动跳过不影响使用。

## 模块与接口概览

| capability | 入口 |
|---|---|
| platform-admin | `/api/auth/*`、`/api/admin/{users,hospitals,departments,dicts,logs}` |
| patient-bind | `/api/patients`、`/api/patient/bind-code|bind-status`、`/api/bind/preview|confirm` |
| pre-discharge-assessment | `/api/patients/{id}/assessments` |
| surgery-info | `/api/patients/{id}/surgery` |
| followup-plan | `/api/patients/{id}/plans[/generate]`、`/api/followups/*` |
| followup-execution | `/api/scales`、`/api/followups/{id}/record|remind|adjust`、`/api/warnings`、`/api/dashboard/*`、`/api/patient/plans/*` |
| health-education | `/api/edu/articles`、`/api/patient/edu/articles`、`/api/patients/{id}/discharge-edu` |
| home-consultation | `/api/ai/{config,knowledge,qa-records}`、`/api/patient/ai/ask`、`/api/tickets`、`/api/patient/tickets` |
| public-activity | `/api/activities`、`/api/patient/activities` |
| survey-report | `/api/survey/*`、`/api/patient/survey`、`/api/reports/patient/{id}`、`/api/patient/reports` |

## 关键业务规则

- 随访计划：出院日为 D0，自动生成 D0/D7/D30/D90/D180 五条，重复生成被拒绝；过期未访按天数转「逾期/失访风险」。
- 量表：5 份量表按时点自动匹配；掌握率 ≥80% 良好、≥60% 一般、<60% 需强化；掌握率 <60% 或命中预警选项自动生成预警。
- 访前评估：四维度必填，硬性指标「独立完成 1 次造口袋更换」不达标时只能「暂缓出院」且原因、复评日期必填。
- AI 咨询：先急症词匹配（不调用模型，提示立即就医并引导人工），再按 2-gram 相似度检索已发布知识，Mock 开关或无 API Key 时返回预置应答；记录不含患者身份。
- 人工工单：急症 2 小时、普通 24 工作小时（8:00–18:00，跳过周末与 2027-01-01 元旦）为响应时限，超时自动置 TIMEOUT 并记日志。
- 宣教：仅 PUBLISHED 对患者可见，置顶全局最多 1 篇，患者已读幂等记录。
- 公益活动：名额满自动置 CLOSED 并提示「名额已满」，活动前 1 天起可导出 CSV（手机号中间 4 位脱敏，导出记日志）。
- 满意度：仅 D180 随访完成后可推送，提交后不可修改，提醒仅 1 次。
- 康复报告：含 5 次随访按时完成率、量表总分与维度趋势、预警次数、满意度均分，缺数据标注「数据不足」，附免责声明，越权访问 403 并记日志。

## OpenSpec 模块化开发记录

12 个 capability 按模块顺序逐个走完 OpenSpec 流程：`openspec new change` → `proposal.md` → `specs/<capability>/spec.md`（delta）→ `design.md` → `tasks.md` → `openspec validate --strict` → 实现并运行验收脚本 → `openspec archive`。归档记录位于 `openspec/changes/archive/2026-12-30-module-01…13-*`（module-11 为绑定流程变更：患者端生成绑定码、医生扫码确认一对一绑定；module-12 新增 `staff-mobile` 能力：医护端移动端适配与页面内扫一扫；module-13 新增 `patient-mobile` 能力：患者端 PWA 安装、离线壳、安全区与下拉刷新）。

| 模块 | change | 验收脚本 | 断言数 |
|---|---|---|---|
| 1 平台管理 | module-01-platform-admin | `e2e/module-01-platform-admin.mjs` | 32 |
| 2 患者绑定 | module-02-patient-bind | `e2e/module-02-patient-bind.mjs` | 43 |
| 3 出院前评估 | module-03-pre-discharge-assessment | `e2e/module-03-pre-discharge-assessment.mjs` | 10 |
| 4 手术信息 | module-04-surgery-info | `e2e/module-04-surgery-info.mjs` | 10 |
| 5 随访计划 | module-05-followup-plan | `e2e/module-05-followup-plan.mjs` | 18 |
| 6 随访执行 | module-06-followup-execution | `e2e/module-06-followup-execution.mjs` | 29 |
| 7 健康教育 | module-07-health-education | `e2e/module-07-health-education.mjs` | 31 |
| 8 居家咨询 | module-08-home-consultation | `e2e/module-08-home-consultation.mjs` | 30 |
| 9 公益活动 | module-09-public-activity | `e2e/module-09-public-activity.mjs` | 24 |
| 10 问卷与报告 | module-10-survey-report | `e2e/module-10-survey-report.mjs` | 26 |
| 11 患者生成码/医护扫码绑定 | module-11-patient-bind-qr | `e2e/module-11-patient-bind-qr.mjs` | 22 |
| 12 医护端移动适配与扫码 | module-12-staff-mobile | `e2e/module-12-staff-mobile.mjs` | 30 |
| 13 患者端 PWA 升级 | module-13-patient-pwa | `e2e/module-13-patient-pwa.mjs` | 28 |
| 14 管理端完善（医院/科室/医护人员/患者档案） | — | `e2e/module-14-admin-management.mjs` | 21 |
| 15 管理端完善（角色权限/登录锁定/统计概览/评分规则/脱敏与停用校验） | — | `e2e/module-15-admin-rbac-overview.mjs` | 30 |
| 16 管理端完善（图形验证码/看板下钻与导出/量表删除降级停用） | — | `e2e/module-16-admin-captcha-board-export.mjs` | 25 |
| 17 验收单缺口补齐（个人二维码/删除医护/手机号检索/量表与计划模板/随访记录/阶段推送/宣教推送/活动成果） | — | `e2e/module-17-acceptance-gaps.mjs` | 87 |

### 管理端（科室负责人）完善说明

- **医院管理**：医院列表、新增、编辑（名称必填、等级、地址、电话）。
- **科室数据**：按验收范围管理端不提供“科室管理”菜单与标签页（已从侧边菜单、系统管理标签页移除）；科室作为基础数据保留，仍用于用户归属、患者分配与量表适用范围选择。
- **用户管理**：按姓名/账号、角色、状态筛选；列表展示科室名称；编辑、重置密码、启用停用、锁定解锁；新增入口仅创建科室负责人账号，医护账号与档案统一在「医护人员管理」新增、编辑与删除。
- **医护人员管理**：独立的医护列表（按姓名/账号/工号、状态筛选），支持账号与基本信息维护、重置密码、启停、删除（名下有患者时拒绝删除并改为停用）；每位医护提供**个人二维码**（查看/下载/重新生成，重新生成后旧二维码立即失效），患者扫码填写患者基本信息与家属信息即可自动建档并与该医护一对一绑定。管理端不提供扫码入口，患者绑定统一走医护端「扫码绑定」（绑定码由患者端生成）。
- **登录图形验证码（P-01）**：管理端登录页新增算术图形验证码（SVG 图片，点击刷新），验证码 5 分钟内一次性有效，答错或重复使用均拒绝登录；连续 5 次密码错误锁定 10 分钟。未携带验证码编号的接口调用保持兼容，便于自动化验收。
- **看板指标下钻与导出（P-02/P-19）**：统计概览六个指标卡均可点击打开明细弹窗（在管患者、本月新增、已绑定、待处理预警、满意度样本、本月随访），明细手机号默认脱敏；支持导出在管患者、本月随访明细、预警等 CSV（UTF-8 BOM，手机号脱敏），导出动作写入操作日志。
- **量表删除（P-10）**：量表支持新增、编辑、启停、适用病种/科室、题目增删与排序；已被随访记录或计划引用的量表删除时降级为停用并保留历史记录，未被引用的量表可直接删除。
- **角色与权限（P-07）**：系统管理内新增“角色与权限”矩阵，左侧为科室负责人/医护/患者三角色与成员数，右侧为菜单权限与操作权限勾选；医护默认只能查看业务配置、不能维护，授权后即时生效；科室负责人固定全部权限不可取消；变更写入操作日志。
- **统计概览（P-02/P-19）**：科室负责人登录后工作台展示 6 项核心指标（在管患者、本月新增、绑定率、待处理预警、满意度均分、本月随访量）、各时点完成率柱状图（85% 达标线）、近 6 个月按时完成率趋势、医护人员随访完成情况与今日动态。
- **评分规则与映射（P-11）**：量表页新增标签页，展示 D0~D180 时点—量表映射、满分/题数、判定区间与预警症状清单；可调整掌握率达标线（默认 80%）与预警阈值（默认 60%），新提交的随访按新阈值判定。
- **登录安全**：连续 5 次密码错误锁定账号 10 分钟，管理员可在用户管理中“解锁”；用户/医护列表手机号默认脱敏（138****6721），编辑时留空保持不变。
- **停用校验**：存在下属科室的医院不可停用；存在在职医护或在管患者的科室不可停用；管理端删除类操作统一降级为“停用”。
- **管理端侧栏与账号安全**：侧栏新增“业务管理”分组（患者管理、随访管理、预警处理、人工咨询工单），科室负责人可直接进入患者档案维护、随访计划模板与随访记录查询；修改密码弹窗增加“确认新密码”二次校验。
- **满意度问卷统计兼容**：保存问卷题目时按题目 ID / 题干复用已有题目，不再删光重建；汇总统计优先按 questionId 匹配并在失配时按题干兜底，修复历史已提交问卷均分与分布统计为 0 的问题。
- **患者档案**：列表展示绑定状态、科室、主管医护、家属；支持按姓名 / 手机号 / 住院号检索；详情展示并支持编辑基本信息、住址与家属信息（已开通账号的患者手机号不可修改）。
- **随访计划模板（验收单缺口补齐）**：随访管理下新增“随访计划”标签，维护任务名称、任务类型（随访评估/健康教育/复查提醒）、时点、出院后第 N 天、关联量表、医护群组、随访方式与策略；新增患者生成计划时优先按启用的模板生成。
- **随访记录查询**：随访管理下新增“随访记录”标签，可按患者/住院号、执行医护、日期范围组合查询，详情展示得分、等级、补录原因、主诉、处理建议、作答明细与执行人。
- **满意度问卷阶段推送**：新增“阶段与推送”标签，维护 D0~D180 阶段名称与开关、开启“随访完成后自动推送”开关；可按已完成阶段手动推送、对未提交患者催办提醒；汇总页新增按阶段回收数与均分。
- **宣教定向推送**：宣教文章列表显示已推送人数，可勾选患者定向推送（不选则推送给全部在管患者）。
- **活动成果展示**：管理端可编辑活动“成果展示”，患者端活动详情页展示活动成果；不配置则患者端不显示该板块。

验收脚本依赖运行中的服务（`http://localhost:8080`）与本机 MySQL 客户端（`e2e/lib.mjs` 中路径可用 `MYSQL_BIN` 覆盖），仅用于构造过期/超时夹具与清理测试数据；module-12、module-13 为无头浏览器验收（390×844 移动视口，module-12 含 1440×900 桌面视口，依赖本机 Chrome 与 `npm install`）。脚本均可重复执行（运行前后自动清理验收夹具）：

```bash
npm run verify                          # 顺序跑完全部模块脚本并汇总（当前 499 断言）
node e2e/module-01-platform-admin.mjs   # 单独跑某一个模块
npm run verify:ui                       # 无头 Chrome 巡检医护端 10 页 + 患者端 8 页（需本机 Chrome 与 npm install）
openspec validate --specs --strict      # 验证 12 个基线 spec
```

`e2e/smoke.mjs` 与 `e2e/module-12-staff-mobile.mjs` / `module-13-patient-pwa.mjs` 的截图输出到 `e2e/shots/`（已忽略提交，module-12 为 `m*.png`，module-13 为 `p13-*.png`），Chrome 路径可用 `CHROME` 环境变量覆盖，脚本共用 `BASE`。

`openspec/config.yaml` 的 `operations` 中已写入流程约束：每个模块先有验收脚本、断言全通过再勾选 `tasks` 并归档，归档前跑 `npm run verify` 并在提交信息注明断言数。

模块化过程中发现并修复的问题：登录日志操作人缺失（`AuthContext` 未写入）、患者 token 可调用建档/绑定码/改绑/评估/出院宣教写接口、重复扫码绑定返回 1001 而非 1002、字典项删除缺少引用校验、工作台缺少待回复工单数、统计缺少满意度均分、问卷题目整体保存缺少事务（`@Transactional`）。

## 手机安装包（Android APK）

前端已用 Capacitor 8 封装为 Android 应用（`frontend/android`），把网页资源打进 APK，接口指向后端服务器地址，安装后直接运行，医护端 / 患者端共用同一个 App（登录页可切换）。

- 构建产物：`output/造口随访-v1.1.apk`（release 签名，约 4MB，minSdk 24 / targetSdk 36；v1.1 含最新管理端/患者端与管理端移动端适配，默认服务器 `http://10.159.83.72:8080`）
- 默认后端地址：`http://10.159.44.74:8080`（构建时写入 `src/api.js` 的 `DEFAULT_SERVER`，可用 `VITE_DEFAULT_SERVER` 覆盖）；IP 变化时在 App 登录页点“服务器设置”修改即可，无需重新打包
- App 内自动切换为 hash 路由、跳过 PWA Service Worker，接口走跨域请求（后端 CORS 已允许 `https://localhost`）
- 后端需以局域网地址启动，患者绑定码二维码才会指向手机可访问的地址：`APP_BASE_URL=http://<本机IP>:8080 java -jar target/stoma-followup-backend-1.0.0.jar`

重新打包（需 JDK 21 + Android SDK，`ANDROID_HOME` 指向 SDK 目录）：

```bash
cd frontend
npm run build
npx cap sync android
cd android && ./gradlew assembleRelease      # 产物 app/build/outputs/apk/release/app-release.apk
```

签名密钥库：`frontend/android/keystore/stoma-release.keystore`（alias `stoma`，口令 `123456`，演示用途）。

手机使用条件：手机与电脑连接同一 Wi-Fi，且电脑防火墙放行 8080 入站（管理员命令行：`New-NetFirewallRule -DisplayName "StomaFollowup 8080" -Direction Inbound -Protocol TCP -LocalPort 8080 -Action Allow`）；App 内“扫一扫”需要授权相机，也可用系统相机扫码或手动输入 6 位绑定码。

## 离线演示版（患者端 / 管理端）

不依赖后端、不联网即可完整演示：`frontend/src/offline/` 用本地内存 + `localStorage` 模拟全部接口，并复用真实页面组件。打包为单文件 HTML（JS/CSS 全内联，约 2.6MB），双击用浏览器打开即可；页面右下角“离线演示”浮标可查看说明并重置演示数据。

### 患者端离线版

用本地数据模拟患者接口（登录、首页、随访计划与在线量表评分/预警、宣教阅读、智能问答与人工工单、活动报名、满意度问卷、康复报告、绑定码、扫描医护个人二维码注册）。

- 交付产物：`output/造口随访-患者端离线版.html`（单文件，传手机用浏览器打开即可）；手机安装包统一为 `output/造口随访-离线演示版.apk`（v1.3，独立包名 `com.stomafollow.offline`，可与在线版 App 同时安装，内置同一份离线包，打开默认进入管理端登录页，登录页底部可切换患者端）
- 演示账号：任意手机号 + 密码 `123456`（默认 `13800001111` 张三）
- 预置数据：张三，2026-06-01 出院，D0/D7/D30/D180 已完成，D90 待填在线量表（超过计划日期需填未按时原因）；宣教 4 篇、活动 2 个、工单 1 条、问卷 1 份；绑定码生成后约 12 秒模拟医护扫码绑定成功
- 扫码注册演示：`#/patient/register?staffId=1&t=offline-demo` 可体验患者扫描医护二维码注册（填写基本信息与家属信息），缺少令牌或令牌失效时提示“二维码已失效”

### 管理端离线版

按在线后端真实响应采集的种子数据（`frontend/src/offline/staff-seed.js`）模拟全部管理端 / 医护端接口（`staff-mock.js`）：登录与图形验证码、统计概览与指标下钻/CSV 导出、患者档案与详情抽屉、随访执行/随访计划模板/随访记录查询、预警处置、工单回复、量表（新增/编辑/启停/删除与题目排序）与评分规则、宣教（含定向推送）、AI 配置/知识库/问答记录、公益活动（含成果展示）与报名名单、满意度问卷（题目管理/阶段与推送/自动推送/评价汇总，按已提交问卷实时统计各题均分、分布与按阶段回收数）、系统管理（用户/角色权限/医护/个人二维码/医院/字典/日志）；数据改动保存在本机浏览器，可反复重置演示。

- 交付产物：`output/造口随访-管理端离线版.html`（单文件，双击用浏览器打开即可）与 `output/造口随访-离线演示版.apk`（Android 安装包，打开默认即管理端登录页）
- 演示账号：`admin / 123456`（科室负责人，登录页已预填）；`doctor1 / 123456`（医护，可查看医护工作台与移动端布局）；按登录页图片中的算式输入图形验证码答案
- 预置数据：住院患者 3 人（张三、李四、王五）、2 名医护账号、5 个随访量表、5 条随访计划模板、15 条随访计划、3 条预警、3 条工单、2 个活动、1 份已提交满意度问卷、5 个问卷阶段
- 兼容说明：同一份离线包同时包含管理端与患者端页面，登录页底部可互相跳转（管理端登录页“我是患者，前往患者端”，患者端登录页“医护 / 科室负责人登录”）

### 苹果设备（iPhone / iPad / Mac）离线版

单文件离线包已针对苹果设备做过兼容处理，产物：`output/造口随访-苹果离线版.html`（内容与管理端离线版一致，同时包含管理端与患者端，登录页底部可互相切换）。

- **Mac**：双击文件用 Safari / Chrome 打开即可（`file://` 运行，不联网）。
- **iPhone / iPad**：系统「文件」App 直接点开 HTML 只做静态预览、不执行脚本，需用本地网页查看器打开——App Store 搜索「Local HTML Viewer」「小码盒」「HTML 预览器」等免费工具，先把 HTML 存到「文件」App，再在该工具中导入打开；也可以在 Mac 上用 Safari 打开后，通过「开发 → 响应式设计模式」切到 iPhone 尺寸演示。
- **兼容处理**：补充 `apple-mobile-web-app-*`、`viewport-fit=cover`、`color-scheme`、`format-detection` 等 iOS 元信息；构建目标降至 `es2019 + safari13` 兼容较旧 iOS；若运行环境禁用 `localStorage`（iOS 隔离 WebView / 文件预览），自动降级为内存存储，页面仍可正常打开、登录、切换管理端与患者端（数据仅本次会话有效，重开回到初始演示数据）。
- **验收**：`npm run verify:offline:apple`（12 断言：iPhone UA + 390×844 视口、禁用 localStorage、file:// 打开、登录管理端、抽屉菜单、患者管理页、切换患者端并登录、零外网请求与零脚本报错）

### 重新构建与验收

```bash
cd frontend
npm run build:offline         # 患者端入口产物 frontend/dist-offline/offline.html
npm run build:offline:staff   # 管理端入口产物 frontend/dist-offline-staff/offline-staff.html
cd ..
npm run verify:offline        # 患者端离线验收（26 断言，无网络 file:// 打开，拦截全部外部请求）
npm run verify:offline:staff  # 管理端离线验收（49 断言，含登录验证码、各页面、关键交互、窄屏溢出与零外部请求）
npm run verify:offline:apple  # 苹果设备兼容验收（12 断言，iPhone 视口 + 禁用 localStorage + file:// 打开）
```
