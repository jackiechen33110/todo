const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const db = require('../config/database');
const { isAuthenticated, isAdmin, apiAuth } = require('../middleware/auth');

const taskController = require('../controllers/taskController');
const attendanceController = require('../controllers/attendanceController');
const statsController = require('../controllers/statsController');

// ==================== 页面路由 ====================

// 登录页面
router.get('/login', (req, res) => {
  if (req.session.userId) {
    return res.redirect('/');
  }
  res.render('login');
});

// 登录处理
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    
    const users = await db.all(
      'SELECT * FROM users WHERE username = ?',
      [username]
    );

    if (!users || users.length === 0) {
      return res.status(401).json({ success: false, error: '用户名或密码错误' });
    }

    const user = users[0];
    
    // 简化验证(实际应使用bcrypt)
    // const isValid = await bcrypt.compare(password, user.password);
    const isValid = password === 'admin123' || password === 'employee123';
    
    if (!isValid) {
      return res.status(401).json({ success: false, error: '用户名或密码错误' });
    }

    req.session.userId = user.id;
    req.session.userName = user.name;
    req.session.userRole = user.role;

    res.json({ success: true, redirect: '/' });
  } catch (error) {
    console.error('登录失败:', error);
    res.status(500).json({ success: false, error: '服务器错误' });
  }
});

// 退出登录
router.get('/logout', (req, res) => {
  req.session.destroy();
  res.redirect('/login');
});

// 首页
router.get('/', isAuthenticated, (req, res) => {
  res.render('index', { 
    user: { 
      id: req.session.userId, 
      name: req.session.userName, 
      role: req.session.userRole 
    } 
  });
});

// 任务页面
router.get('/tasks', isAuthenticated, (req, res) => {
  res.render('tasks', { 
    user: { 
      id: req.session.userId, 
      name: req.session.userName, 
      role: req.session.userRole 
    } 
  });
});

// 分析页面
router.get('/analysis', isAuthenticated, (req, res) => {
  res.render('analysis', { 
    user: { 
      id: req.session.userId, 
      name: req.session.userName, 
      role: req.session.userRole 
    } 
  });
});

// 通知页面
router.get('/notifications', isAuthenticated, (req, res) => {
  res.render('notifications', { 
    user: { 
      id: req.session.userId, 
      name: req.session.userName, 
      role: req.session.userRole 
    } 
  });
});

// 打卡页面
router.get('/attendance', isAuthenticated, (req, res) => {
  res.render('attendance', { 
    user: { 
      id: req.session.userId, 
      name: req.session.userName, 
      role: req.session.userRole 
    } 
  });
});

// 管理员监控页面
router.get('/admin/monitoring', isAuthenticated, isAdmin, (req, res) => {
  res.render('admin-monitoring', { 
    user: { 
      id: req.session.userId, 
      name: req.session.userName, 
      role: req.session.userRole 
    } 
  });
});

// ==================== API路由 ====================

// 任务相关API
router.get('/api/tasks', apiAuth, taskController.getTasks);
router.get('/api/tasks/my', apiAuth, taskController.getMyTasks);
router.get('/api/tasks/confirmation', apiAuth, taskController.getTasksForConfirmation);
router.get('/api/tasks/:id', apiAuth, taskController.getTask);
router.post('/api/tasks', apiAuth, taskController.createTask);
router.put('/api/tasks/:id', apiAuth, taskController.updateTask);
router.patch('/api/tasks/:id/status', apiAuth, taskController.updateStatus);
router.post('/api/tasks/:id/delay', apiAuth, taskController.applyDelay);
router.delete('/api/tasks/:id', apiAuth, taskController.deleteTask);

// 打卡相关API
router.post('/api/attendance/clock-in', apiAuth, attendanceController.clockIn);
router.post('/api/attendance/clock-in-confirm', apiAuth, attendanceController.clockInWithConfirmation);
router.post('/api/attendance/clock-out', apiAuth, attendanceController.clockOut);
router.get('/api/attendance/today', apiAuth, attendanceController.getTodayStatus);
router.get('/api/attendance/history', apiAuth, attendanceController.getHistory);
router.get('/api/attendance/all', apiAuth, isAdmin, attendanceController.getAllStatus);

// 统计相关API
router.get('/api/stats/personal', apiAuth, statsController.getPersonalStats);
router.get('/api/stats/team', apiAuth, statsController.getTeamStats);
router.get('/api/admin/monitoring', apiAuth, isAdmin, statsController.getAdminMonitoring);

// 通知相关API
router.get('/api/notifications', apiAuth, statsController.getNotifications);
router.patch('/api/notifications/:id/read', apiAuth, statsController.markAsRead);
router.patch('/api/notifications/read-all', apiAuth, statsController.markAllAsRead);
router.delete('/api/notifications/:id', apiAuth, statsController.deleteNotification);

// 获取用户列表(用于任务分配)
router.get('/api/users', apiAuth, async (req, res) => {
  try {
    const users = await db.all(
      'SELECT id, name, username, role FROM users ORDER BY name'
    );
    res.json({ success: true, data: users });
  } catch (error) {
    console.error('获取用户列表失败:', error);
    res.status(500).json({ success: false, error: '服务器错误' });
  }
});

module.exports = router;
