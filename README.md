# 任务中心系统 - 高压执行力版本

## 项目简介

这是一个专为公司内部设计的**强提醒 + 强约束 + 强追踪**的任务执行管理系统。系统通过打卡强绑定机制、自动化提醒、延期管理等功能,确保任务不被忽略、逾期必须处理、延期必须留痕。

## 核心特性

### 1. 强提醒机制
- ✅ 任务创建时自动通知负责人
- ✅ 截止前24小时自动提醒
- ✅ 逾期后每24小时持续提醒
- ✅ 逾期48小时通知创建人
- ✅ 逾期72小时通知管理员
- ✅ 每日早上9:00自动发送任务汇总

### 2. 打卡强绑定
- ✅ 上班打卡前必须处理逾期/今日到期任务
- ✅ 未处理完任务无法完成打卡
- ✅ 支持标记完成、申请延期、继续进行三种操作
- ✅ 下班打卡时填写今日完成任务的实际工时

### 3. 延期管理
- ✅ 延期必须填写原因(不少于10字)
- ✅ 延期次数自动累计
- ✅ 延期>2次通知创建人
- ✅ 延期>3次通知管理员
- ✅ 延期>5次标记为"高风险任务"

### 4. 数据分析
- ✅ 个人统计:本周完成、当前任务、逾期次数、平均完成时间
- ✅ 团队统计:本周新增、本周完成、当前积压、逾期率
- ✅ 效率排行榜

### 5. 管理员监控
- ✅ 当前逾期总数
- ✅ 人员逾期排行
- ✅ 延期次数排行
- ✅ 高风险任务列表
- ✅ 最长逾期天数

## 技术栈

- **后端**: Node.js + Express
- **数据库**: MySQL
- **模板引擎**: EJS
- **定时任务**: node-cron
- **多语言**: i18next (支持中文/德语)

## 安装部署

### 1. 环境要求

- Node.js >= 14.x
- MySQL >= 5.7
- Windows Server (推荐) 或 Linux

### 2. 数据库初始化

```bash
# 登录MySQL
mysql -u root -p

# 创建数据库
CREATE DATABASE verwaltung CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

# 导入数据表
mysql -u root -p verwaltung < database.sql
```

### 3. 配置环境变量

复制`.env`文件并修改配置:

```env
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_password
DB_NAME=verwaltung
DB_PORT=3306

PORT=3000
NODE_ENV=production

SESSION_SECRET=your_session_secret_key_here
JWT_SECRET=your_jwt_secret_key_here

CRON_ENABLED=true
```

### 4. 安装依赖

```bash
npm install
```

### 5. 启动服务

```bash
# 生产环境
npm start

# 开发环境(需要安装nodemon)
npm run dev
```

### 6. 访问系统

打开浏览器访问: `http://localhost:3000`

**测试账号:**
- 管理员: `admin` / `admin123`
- 员工: `employee1` / `employee123`

## 目录结构

```
task-center/
├── app.js                 # 主应用入口
├── package.json           # 项目配置
├── database.sql           # 数据库初始化脚本
├── .env                   # 环境变量配置
├── config/                # 配置文件
│   ├── database.js        # 数据库连接
│   └── i18n.js            # 多语言配置
├── controllers/           # 控制器
│   ├── taskController.js
│   ├── attendanceController.js
│   └── statsController.js
├── models/                # 数据模型
│   ├── Task.js
│   ├── Notification.js
│   ├── Attendance.js
│   └── Statistics.js
├── routes/                # 路由
│   └── index.js
├── middleware/            # 中间件
│   └── auth.js
├── cron/                  # 定时任务
│   └── reminderJob.js
├── views/                 # EJS模板
│   ├── login.ejs
│   ├── index.ejs
│   ├── tasks.ejs
│   ├── attendance.ejs
│   ├── analysis.ejs
│   ├── notifications.ejs
│   ├── admin-monitoring.ejs
│   └── partials/
│       └── bottom-nav.ejs
├── public/                # 静态资源
│   ├── css/
│   │   └── style.css
│   └── js/
└── locales/               # 多语言文件
    ├── zh.json
    └── de.json
```

## 验收标准

系统已实现以下关键验收点:

- ✅ 无法绕过任务确认直接完成上班打卡
- ✅ 逾期任务按规则自动触发提醒
- ✅ 所有延期操作都记录在`task_delay_logs`表
- ✅ 延期原因必须不少于10个字
- ✅ 所有关键变更都记录在`task_logs`表
- ✅ 提醒机制完全独立于前端,由后端定时任务执行

## 定时任务说明

系统使用`node-cron`实现以下定时任务:

1. **提醒检查任务** (每5分钟执行)
   - 检查即将到期的任务(24小时内)
   - 检查已逾期的任务
   - 检查逾期48小时的任务
   - 检查逾期72小时的任务
   - 检查延期次数过多的任务

2. **每日汇总任务** (每天早上9:00)
   - 生成并发送每日任务汇总通知

## API接口文档

### 任务相关

- `GET /api/tasks` - 获取任务列表
- `GET /api/tasks/my` - 获取我的任务
- `GET /api/tasks/:id` - 获取任务详情
- `POST /api/tasks` - 创建任务
- `PUT /api/tasks/:id` - 更新任务
- `PATCH /api/tasks/:id/status` - 更新任务状态
- `POST /api/tasks/:id/delay` - 申请延期
- `DELETE /api/tasks/:id` - 删除任务

### 打卡相关

- `POST /api/attendance/clock-in` - 上班打卡
- `POST /api/attendance/clock-in-confirm` - 确认任务后打卡
- `POST /api/attendance/clock-out` - 下班打卡
- `GET /api/attendance/today` - 获取今日打卡状态
- `GET /api/attendance/history` - 获取打卡历史

### 统计相关

- `GET /api/stats/personal` - 个人统计
- `GET /api/stats/team` - 团队统计
- `GET /api/admin/monitoring` - 管理员监控数据

### 通知相关

- `GET /api/notifications` - 获取通知列表
- `PATCH /api/notifications/:id/read` - 标记为已读
- `PATCH /api/notifications/read-all` - 标记所有为已读

## 注意事项

1. **位置权限**: 打卡功能需要浏览器授权位置信息
2. **定时任务**: 确保服务器时区设置正确(建议设为欧洲/柏林时区)
3. **数据备份**: 建议定期备份MySQL数据库
4. **密码安全**: 生产环境请修改`.env`中的密钥
5. **HTTPS**: 生产环境建议启用HTTPS

## 系统截图

(手机端优先设计,响应式布局)

- 📱 首页: 任务总览仪表盘
- 📋 任务: 任务列表与筛选
- 👤 打卡: 强制任务确认机制
- 📊 分析: 个人与团队数据统计
- 🔔 通知: 自动提醒通知中心
- 🎯 监控: 管理员执行监控页面

## 开发团队

- **版本**: 1.0.0
- **开发日期**: 2026年2月
- **联系方式**: 请联系系统管理员

## 许可证

ISC License - 仅供公司内部使用
