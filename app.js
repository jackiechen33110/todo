const express = require('express');
const path = require('path');
const session = require('express-session');
const cookieParser = require('cookie-parser');
const bodyParser = require('body-parser');
const cron = require('node-cron');
require('dotenv').config();

const i18n = require('./config/i18n');
const i18nextMiddleware = require('i18next-http-middleware');
const routes = require('./routes');
const { runReminderJob, sendDailySummary } = require('./cron/reminderJob');

const app = express();
const PORT = process.env.PORT || 3000;

// 视图引擎设置
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// 中间件
app.use(express.static(path.join(__dirname, 'public')));
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(cookieParser());

// Session配置
app.use(session({
  secret: process.env.SESSION_SECRET || 'your-secret-key',
  resave: false,
  saveUninitialized: false,
  cookie: { 
    secure: false, // 生产环境应设为true(需要HTTPS)
    maxAge: 24 * 60 * 60 * 1000 // 24小时
  }
}));

// i18n中间件
app.use(i18nextMiddleware.handle(i18n));

// 路由
app.use('/', routes);

// 404处理
app.use((req, res) => {
  res.status(404).send('页面未找到');
});

// 错误处理
app.use((err, req, res, next) => {
  console.error('服务器错误:', err);
  res.status(500).send('服务器内部错误');
});

// 启动定时任务
if (process.env.CRON_ENABLED === 'true') {
  console.log('启动定时任务...');
  
  // 每5分钟执行一次提醒检查
  cron.schedule('*/5 * * * *', () => {
    runReminderJob();
  });

  // 每天早上9:00发送每日汇总
  cron.schedule('0 9 * * *', () => {
    sendDailySummary();
  }, {
    timezone: 'Europe/Berlin' // 德国时区
  });

  console.log('定时任务已启动');
}

// 启动服务器
app.listen(PORT, () => {
  console.log(`========================================`);
  console.log(`任务中心系统已启动`);
  console.log(`访问地址: http://localhost:${PORT}`);
  console.log(`环境: ${process.env.NODE_ENV || 'development'}`);
  console.log(`========================================`);
});

module.exports = app;
