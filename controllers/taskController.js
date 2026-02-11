const Task = require('../models/Task');
const Notification = require('../models/Notification');

// 获取任务列表
exports.getTasks = async (req, res) => {
  try {
    const filters = {
      assignee_id: req.query.assignee_id,
      status: req.query.status,
      priority: req.query.priority
    };

    const tasks = await Task.getAll(filters);
    
    // 标记逾期任务
    const now = new Date();
    tasks.forEach(task => {
      task.isOverdue = new Date(task.due_at) < now && !['completed', 'cancelled'].includes(task.status);
    });

    res.json({ success: true, data: tasks });
  } catch (error) {
    console.error('获取任务列表失败:', error);
    res.status(500).json({ success: false, error: req.t('error.serverError') });
  }
};

// 获取单个任务
exports.getTask = async (req, res) => {
  try {
    const task = await Task.getById(req.params.id);
    
    if (!task) {
      return res.status(404).json({ success: false, error: req.t('error.taskNotFound') });
    }

    // 获取任务日志
    const logs = await Task.getLogs(task.id);
    const delayLogs = await Task.getDelayLogs(task.id);

    res.json({ 
      success: true, 
      data: {
        ...task,
        logs,
        delayLogs,
        isOverdue: new Date(task.due_at) < new Date() && !['completed', 'cancelled'].includes(task.status)
      }
    });
  } catch (error) {
    console.error('获取任务详情失败:', error);
    res.status(500).json({ success: false, error: req.t('error.serverError') });
  }
};

// 创建任务
exports.createTask = async (req, res) => {
  try {
    const { title, description, assignee_id, due_at, priority, category, estimated_hours, source_type, source_id } = req.body;

    // 验证必填字段
    if (!title || !assignee_id) {
      return res.status(400).json({ success: false, error: req.t('task.noAssignee') });
    }

    // 如果没有截止时间,默认+24小时
    const dueDate = due_at || new Date(Date.now() + 24 * 60 * 60 * 1000);

    const taskData = {
      title,
      description,
      assignee_id,
      creator_id: req.session.userId,
      due_at: dueDate,
      priority: priority || 'P1',
      category,
      estimated_hours,
      source_type,
      source_id
    };

    const taskId = await Task.create(taskData);

    // 通知负责人
    await Notification.create(
      assignee_id,
      taskId,
      'TASK_CREATED',
      req.t('notification.taskCreated') + `: ${title}`
    );

    res.json({ success: true, data: { id: taskId } });
  } catch (error) {
    console.error('创建任务失败:', error);
    res.status(500).json({ success: false, error: req.t('error.serverError') });
  }
};

// 更新任务
exports.updateTask = async (req, res) => {
  try {
    const taskId = req.params.id;
    const task = await Task.getById(taskId);

    if (!task) {
      return res.status(404).json({ success: false, error: req.t('error.taskNotFound') });
    }

    // 权限检查:只有创建人、负责人或管理员可以更新
    if (task.creator_id !== req.session.userId && 
        task.assignee_id !== req.session.userId && 
        req.session.userRole !== 'admin') {
      return res.status(403).json({ success: false, error: req.t('error.permissionDenied') });
    }

    await Task.update(taskId, req.body, req.session.userId);

    res.json({ success: true });
  } catch (error) {
    console.error('更新任务失败:', error);
    res.status(500).json({ success: false, error: req.t('error.serverError') });
  }
};

// 更新任务状态
exports.updateStatus = async (req, res) => {
  try {
    const taskId = req.params.id;
    const { status } = req.body;
    const task = await Task.getById(taskId);

    if (!task) {
      return res.status(404).json({ success: false, error: req.t('error.taskNotFound') });
    }

    // 状态流转权限检查
    if (status === 'in_progress' || status === 'review') {
      // 负责人可以操作
      if (task.assignee_id !== req.session.userId) {
        return res.status(403).json({ success: false, error: req.t('error.permissionDenied') });
      }
    } else if (status === 'completed') {
      // 创建人或管理员可以操作
      if (task.creator_id !== req.session.userId && req.session.userRole !== 'admin') {
        return res.status(403).json({ success: false, error: req.t('error.permissionDenied') });
      }
    } else if (status === 'cancelled') {
      // 仅管理员可以取消
      if (req.session.userRole !== 'admin') {
        return res.status(403).json({ success: false, error: req.t('error.permissionDenied') });
      }
    }

    await Task.updateStatus(taskId, status, req.session.userId);

    // 如果完成,通知创建人
    if (status === 'completed' && task.creator_id !== req.session.userId) {
      await Notification.create(
        task.creator_id,
        taskId,
        'TASK_COMPLETED',
        req.t('notification.taskCompleted') + `: ${task.title}`
      );
    }

    res.json({ success: true });
  } catch (error) {
    console.error('更新任务状态失败:', error);
    res.status(500).json({ success: false, error: req.t('error.serverError') });
  }
};

// 申请延期
exports.applyDelay = async (req, res) => {
  try {
    const taskId = req.params.id;
    const { new_due_at, reason } = req.body;
    const task = await Task.getById(taskId);

    if (!task) {
      return res.status(404).json({ success: false, error: req.t('error.taskNotFound') });
    }

    // 只有负责人可以申请延期
    if (task.assignee_id !== req.session.userId) {
      return res.status(403).json({ success: false, error: req.t('error.permissionDenied') });
    }

    // 验证延期原因
    if (!reason || reason.length < 10) {
      return res.status(400).json({ success: false, error: req.t('delay.reasonRequired') });
    }

    const delayCount = await Task.applyDelay(taskId, new_due_at, reason, req.session.userId);

    res.json({ success: true, data: { delayCount } });
  } catch (error) {
    console.error('申请延期失败:', error);
    res.status(500).json({ success: false, error: req.t('error.serverError') });
  }
};

// 删除任务
exports.deleteTask = async (req, res) => {
  try {
    const taskId = req.params.id;
    const task = await Task.getById(taskId);

    if (!task) {
      return res.status(404).json({ success: false, error: req.t('error.taskNotFound') });
    }

    // 只有创建人或管理员可以删除
    if (task.creator_id !== req.session.userId && req.session.userRole !== 'admin') {
      return res.status(403).json({ success: false, error: req.t('error.permissionDenied') });
    }

    await Task.delete(taskId, req.session.userId);

    res.json({ success: true });
  } catch (error) {
    console.error('删除任务失败:', error);
    res.status(500).json({ success: false, error: req.t('error.serverError') });
  }
};

// 获取我的任务
exports.getMyTasks = async (req, res) => {
  try {
    const tasks = await Task.getAll({ assignee_id: req.session.userId });
    
    const now = new Date();
    tasks.forEach(task => {
      task.isOverdue = new Date(task.due_at) < now && !['completed', 'cancelled'].includes(task.status);
    });

    res.json({ success: true, data: tasks });
  } catch (error) {
    console.error('获取我的任务失败:', error);
    res.status(500).json({ success: false, error: req.t('error.serverError') });
  }
};

// 获取需要确认的任务(打卡用)
exports.getTasksForConfirmation = async (req, res) => {
  try {
    const userId = req.session.userId;
    
    // 获取逾期任务
    const overdueTasks = await Task.getOverdueTasks(userId);
    
    // 获取今日到期任务
    const todayDueTasks = await Task.getTodayDueTasks(userId);

    const tasks = [...overdueTasks, ...todayDueTasks];

    res.json({ success: true, data: tasks });
  } catch (error) {
    console.error('获取待确认任务失败:', error);
    res.status(500).json({ success: false, error: req.t('error.serverError') });
  }
};

module.exports = exports;
