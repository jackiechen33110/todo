const Statistics = require('../models/Statistics');
const Notification = require('../models/Notification');

// 个人统计
exports.getPersonalStats = async (req, res) => {
  try {
    const userId = req.session.userId;
    const stats = await Statistics.getPersonalStats(userId);

    res.json({ success: true, data: stats });
  } catch (error) {
    console.error('获取个人统计失败:', error);
    res.status(500).json({ success: false, error: req.t('error.serverError') });
  }
};

// 团队统计
exports.getTeamStats = async (req, res) => {
  try {
    const stats = await Statistics.getTeamStats();

    res.json({ success: true, data: stats });
  } catch (error) {
    console.error('获取团队统计失败:', error);
    res.status(500).json({ success: false, error: req.t('error.serverError') });
  }
};

// 管理员监控数据
exports.getAdminMonitoring = async (req, res) => {
  try {
    const data = await Statistics.getAdminMonitoring();

    res.json({ success: true, data });
  } catch (error) {
    console.error('获取监控数据失败:', error);
    res.status(500).json({ success: false, error: req.t('error.serverError') });
  }
};

// 获取通知列表
exports.getNotifications = async (req, res) => {
  try {
    const userId = req.session.userId;
    const unreadOnly = req.query.unread === 'true';
    
    const notifications = await Notification.getByUserId(userId, unreadOnly);
    const unreadCount = await Notification.getUnreadCount(userId);

    res.json({ 
      success: true, 
      data: {
        notifications,
        unreadCount
      }
    });
  } catch (error) {
    console.error('获取通知列表失败:', error);
    res.status(500).json({ success: false, error: req.t('error.serverError') });
  }
};

// 标记通知为已读
exports.markAsRead = async (req, res) => {
  try {
    const userId = req.session.userId;
    const notificationId = req.params.id;

    await Notification.markAsRead(notificationId, userId);

    res.json({ success: true });
  } catch (error) {
    console.error('标记已读失败:', error);
    res.status(500).json({ success: false, error: req.t('error.serverError') });
  }
};

// 标记所有通知为已读
exports.markAllAsRead = async (req, res) => {
  try {
    const userId = req.session.userId;

    await Notification.markAllAsRead(userId);

    res.json({ success: true });
  } catch (error) {
    console.error('标记所有已读失败:', error);
    res.status(500).json({ success: false, error: req.t('error.serverError') });
  }
};

// 删除通知
exports.deleteNotification = async (req, res) => {
  try {
    const userId = req.session.userId;
    const notificationId = req.params.id;

    await Notification.delete(notificationId, userId);

    res.json({ success: true });
  } catch (error) {
    console.error('删除通知失败:', error);
    res.status(500).json({ success: false, error: req.t('error.serverError') });
  }
};

module.exports = exports;
