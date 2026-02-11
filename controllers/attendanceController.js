const Attendance = require('../models/Attendance');
const Task = require('../models/Task');

// 上班打卡
exports.clockIn = async (req, res) => {
  try {
    const userId = req.session.userId;
    const { location_lat, location_lng } = req.body;

    // 检查位置信息
    if (!location_lat || !location_lng) {
      return res.status(400).json({ 
        success: false, 
        error: req.t('attendance.locationRequired') 
      });
    }

    // 检查今日是否已打卡
    const hasClockedIn = await Attendance.hasClockedInToday(userId);
    if (hasClockedIn) {
      return res.status(400).json({ 
        success: false, 
        error: '今日已打卡' 
      });
    }

    // 检查是否有需要确认的任务
    const overdueTasks = await Task.getOverdueTasks(userId);
    const todayDueTasks = await Task.getTodayDueTasks(userId);
    const tasksToConfirm = [...overdueTasks, ...todayDueTasks];

    if (tasksToConfirm.length > 0) {
      // 返回需要确认的任务列表
      return res.json({ 
        success: false, 
        requireConfirmation: true,
        tasks: tasksToConfirm,
        message: req.t('attendance.overdueTasksWarning')
      });
    }

    // 创建打卡记录
    const attendanceId = await Attendance.create(
      userId, 
      'clock_in', 
      location_lat, 
      location_lng, 
      true, 
      null
    );

    res.json({ success: true, data: { id: attendanceId } });
  } catch (error) {
    console.error('上班打卡失败:', error);
    res.status(500).json({ success: false, error: req.t('error.serverError') });
  }
};

// 确认任务后打卡
exports.clockInWithConfirmation = async (req, res) => {
  try {
    const userId = req.session.userId;
    const { location_lat, location_lng, confirmed_tasks } = req.body;

    // 检查位置信息
    if (!location_lat || !location_lng) {
      return res.status(400).json({ 
        success: false, 
        error: req.t('attendance.locationRequired') 
      });
    }

    // 验证所有任务都已处理
    if (!confirmed_tasks || confirmed_tasks.length === 0) {
      return res.status(400).json({ 
        success: false, 
        error: '必须处理所有任务' 
      });
    }

    // 处理每个任务
    for (const item of confirmed_tasks) {
      const { task_id, action, new_due_at, reason } = item;

      if (action === 'complete') {
        // 标记为待审核
        await Task.updateStatus(task_id, 'review', userId);
      } else if (action === 'delay') {
        // 申请延期
        if (!reason || reason.length < 10) {
          return res.status(400).json({ 
            success: false, 
            error: req.t('delay.reasonRequired') 
          });
        }
        await Task.applyDelay(task_id, new_due_at, reason, userId);
      }
      // action === 'continue' 不需要操作
    }

    // 创建打卡记录
    const attendanceId = await Attendance.create(
      userId, 
      'clock_in', 
      location_lat, 
      location_lng, 
      true, 
      `已确认${confirmed_tasks.length}个任务`
    );

    res.json({ success: true, data: { id: attendanceId } });
  } catch (error) {
    console.error('确认任务打卡失败:', error);
    res.status(500).json({ success: false, error: req.t('error.serverError') });
  }
};

// 下班打卡
exports.clockOut = async (req, res) => {
  try {
    const userId = req.session.userId;
    const { location_lat, location_lng, completed_tasks, notes } = req.body;

    // 检查今日是否已下班打卡
    const hasClockedOut = await Attendance.hasClockedOutToday(userId);
    if (hasClockedOut) {
      return res.status(400).json({ 
        success: false, 
        error: '今日已下班打卡' 
      });
    }

    // 更新今日完成任务的实际工时
    if (completed_tasks && completed_tasks.length > 0) {
      for (const item of completed_tasks) {
        const { task_id, actual_hours } = item;
        if (actual_hours) {
          await Task.update(task_id, { actual_hours }, userId);
        }
      }
    }

    // 创建打卡记录
    const attendanceId = await Attendance.create(
      userId, 
      'clock_out', 
      location_lat, 
      location_lng, 
      false, 
      notes
    );

    res.json({ success: true, data: { id: attendanceId } });
  } catch (error) {
    console.error('下班打卡失败:', error);
    res.status(500).json({ success: false, error: req.t('error.serverError') });
  }
};

// 获取今日打卡状态
exports.getTodayStatus = async (req, res) => {
  try {
    const userId = req.session.userId;
    const records = await Attendance.getTodayRecord(userId);

    const hasClockedIn = records.some(r => r.type === 'clock_in');
    const hasClockedOut = records.some(r => r.type === 'clock_out');

    res.json({ 
      success: true, 
      data: { 
        hasClockedIn, 
        hasClockedOut,
        records 
      } 
    });
  } catch (error) {
    console.error('获取打卡状态失败:', error);
    res.status(500).json({ success: false, error: req.t('error.serverError') });
  }
};

// 获取打卡历史
exports.getHistory = async (req, res) => {
  try {
    const userId = req.session.userId;
    const limit = parseInt(req.query.limit) || 30;
    
    const history = await Attendance.getHistory(userId, limit);

    res.json({ success: true, data: history });
  } catch (error) {
    console.error('获取打卡历史失败:', error);
    res.status(500).json({ success: false, error: req.t('error.serverError') });
  }
};

// 管理员查看所有人打卡状态
exports.getAllStatus = async (req, res) => {
  try {
    const status = await Attendance.getTodayAllStatus();

    res.json({ success: true, data: status });
  } catch (error) {
    console.error('获取所有人打卡状态失败:', error);
    res.status(500).json({ success: false, error: req.t('error.serverError') });
  }
};

module.exports = exports;
