const cron = require('node-cron');
const Task = require('../models/Task');
const Notification = require('../models/Notification');
const db = require('../config/database');

// 已发送提醒的缓存(防止重复提醒)
const sentReminders = new Map();

// 清理缓存(每天凌晨)
cron.schedule('0 0 * * *', () => {
  sentReminders.clear();
  console.log('提醒缓存已清理');
});

// 生成提醒唯一键
function getReminderKey(taskId, type) {
  return `${taskId}-${type}-${new Date().toDateString()}`;
}

// 检查是否已发送
function hasBeenSent(taskId, type) {
  return sentReminders.has(getReminderKey(taskId, type));
}

// 标记已发送
function markAsSent(taskId, type) {
  sentReminders.set(getReminderKey(taskId, type), true);
}

// 主提醒任务(每5分钟执行一次)
async function runReminderJob() {
  try {
    console.log(`[${new Date().toISOString()}] 开始执行提醒任务...`);

    // 1. 检查即将到期的任务(24小时内)
    await checkUpcomingTasks();

    // 2. 检查已逾期的任务
    await checkOverdueTasks();

    // 3. 检查逾期48小时的任务(通知创建人)
    await checkOverdue48Hours();

    // 4. 检查逾期72小时的任务(通知管理员)
    await checkOverdue72Hours();

    // 5. 检查延期次数过多的任务
    await checkHighDelayTasks();

    console.log(`[${new Date().toISOString()}] 提醒任务执行完成`);
  } catch (error) {
    console.error('提醒任务执行失败:', error);
  }
}

// 检查即将到期的任务
async function checkUpcomingTasks() {
  const [tasks] = await db.execute(
    `SELECT t.*, u.name as assignee_name
     FROM tasks t
     JOIN users u ON t.assignee_id = u.id
     WHERE t.due_at BETWEEN NOW() AND DATE_ADD(NOW(), INTERVAL 24 HOUR)
       AND t.status NOT IN ('completed', 'cancelled')`
  );

  for (const task of tasks) {
    const key = getReminderKey(task.id, 'DUE_SOON');
    if (!hasBeenSent(task.id, 'DUE_SOON')) {
      await Notification.create(
        task.assignee_id,
        task.id,
        'DUE_SOON',
        `任务"${task.title}"将在24小时内到期`
      );
      markAsSent(task.id, 'DUE_SOON');
      console.log(`已发送即将到期提醒: 任务#${task.id} -> 用户#${task.assignee_id}`);
    }
  }
}

// 检查已逾期的任务
async function checkOverdueTasks() {
  const [tasks] = await db.execute(
    `SELECT t.*, u.name as assignee_name,
            TIMESTAMPDIFF(HOUR, t.due_at, NOW()) as overdue_hours
     FROM tasks t
     JOIN users u ON t.assignee_id = u.id
     WHERE t.due_at < NOW()
       AND t.status NOT IN ('completed', 'cancelled')`
  );

  for (const task of tasks) {
    const overdueHours = task.overdue_hours;
    
    // 每24小时提醒一次
    if (overdueHours % 24 < 1) { // 在5分钟的误差范围内
      const key = getReminderKey(task.id, `OVERDUE_${Math.floor(overdueHours / 24)}`);
      if (!hasBeenSent(task.id, `OVERDUE_${Math.floor(overdueHours / 24)}`)) {
        await Notification.create(
          task.assignee_id,
          task.id,
          'OVERDUE',
          `任务"${task.title}"已逾期${Math.floor(overdueHours / 24)}天`
        );
        markAsSent(task.id, `OVERDUE_${Math.floor(overdueHours / 24)}`);
        console.log(`已发送逾期提醒: 任务#${task.id} -> 用户#${task.assignee_id}`);
      }
    }
  }
}

// 检查逾期48小时(通知创建人)
async function checkOverdue48Hours() {
  const [tasks] = await db.execute(
    `SELECT t.*, u.name as assignee_name,
            TIMESTAMPDIFF(HOUR, t.due_at, NOW()) as overdue_hours
     FROM tasks t
     JOIN users u ON t.assignee_id = u.id
     WHERE t.due_at < DATE_SUB(NOW(), INTERVAL 48 HOUR)
       AND t.status NOT IN ('completed', 'cancelled')`
  );

  for (const task of tasks) {
    if (!hasBeenSent(task.id, 'OVERDUE_48H_CREATOR')) {
      await Notification.create(
        task.creator_id,
        task.id,
        'OVERDUE_48H',
        `您创建的任务"${task.title}"已逾期超过48小时,负责人:${task.assignee_name}`
      );
      markAsSent(task.id, 'OVERDUE_48H_CREATOR');
      console.log(`已发送48小时逾期提醒给创建人: 任务#${task.id} -> 用户#${task.creator_id}`);
    }
  }
}

// 检查逾期72小时(通知管理员)
async function checkOverdue72Hours() {
  const [tasks] = await db.execute(
    `SELECT t.*, u.name as assignee_name,
            TIMESTAMPDIFF(HOUR, t.due_at, NOW()) as overdue_hours
     FROM tasks t
     JOIN users u ON t.assignee_id = u.id
     WHERE t.due_at < DATE_SUB(NOW(), INTERVAL 72 HOUR)
       AND t.status NOT IN ('completed', 'cancelled')`
  );

  // 获取所有管理员
  const [admins] = await db.execute(
    `SELECT id FROM users WHERE role = 'admin'`
  );

  for (const task of tasks) {
    if (!hasBeenSent(task.id, 'OVERDUE_72H_ADMIN')) {
      for (const admin of admins) {
        await Notification.create(
          admin.id,
          task.id,
          'OVERDUE_72H',
          `任务"${task.title}"已逾期超过72小时,负责人:${task.assignee_name}`
        );
      }
      markAsSent(task.id, 'OVERDUE_72H_ADMIN');
      console.log(`已发送72小时逾期提醒给管理员: 任务#${task.id}`);
    }
  }
}

// 检查延期次数过多的任务
async function checkHighDelayTasks() {
  const [tasks] = await db.execute(
    `SELECT t.*, u1.name as assignee_name, u2.name as creator_name
     FROM tasks t
     JOIN users u1 ON t.assignee_id = u1.id
     JOIN users u2 ON t.creator_id = u2.id
     WHERE t.delay_count >= 2
       AND t.status NOT IN ('completed', 'cancelled')`
  );

  // 获取所有管理员
  const [admins] = await db.execute(
    `SELECT id FROM users WHERE role = 'admin'`
  );

  for (const task of tasks) {
    // 延期>2次通知创建人
    if (task.delay_count >= 2 && !hasBeenSent(task.id, `DELAY_${task.delay_count}_CREATOR`)) {
      await Notification.create(
        task.creator_id,
        task.id,
        'HIGH_DELAY',
        `任务"${task.title}"已延期${task.delay_count}次,负责人:${task.assignee_name}`
      );
      markAsSent(task.id, `DELAY_${task.delay_count}_CREATOR`);
    }

    // 延期>3次通知管理员
    if (task.delay_count >= 3 && !hasBeenSent(task.id, `DELAY_${task.delay_count}_ADMIN`)) {
      for (const admin of admins) {
        await Notification.create(
          admin.id,
          task.id,
          'HIGH_DELAY',
          `任务"${task.title}"已延期${task.delay_count}次,负责人:${task.assignee_name}`
        );
      }
      markAsSent(task.id, `DELAY_${task.delay_count}_ADMIN`);
    }

    // 延期>5次标记为高风险
    if (task.delay_count > 5 && !hasBeenSent(task.id, `HIGH_RISK_${task.delay_count}`)) {
      for (const admin of admins) {
        await Notification.create(
          admin.id,
          task.id,
          'HIGH_RISK',
          `⚠️ 高风险任务:"${task.title}"已延期${task.delay_count}次,负责人:${task.assignee_name}`
        );
      }
      markAsSent(task.id, `HIGH_RISK_${task.delay_count}`);
      console.log(`已标记高风险任务: 任务#${task.id}`);
    }
  }
}

// 每日汇总提醒(每天早上9:00)
async function sendDailySummary() {
  try {
    console.log(`[${new Date().toISOString()}] 开始发送每日汇总...`);

    const [users] = await db.execute(`SELECT id FROM users WHERE role = 'employee'`);

    for (const user of users) {
      // 今日到期
      const todayDue = await Task.getTodayDueTasks(user.id);
      
      // 当前逾期
      const overdue = await Task.getOverdueTasks(user.id);
      
      // 进行中
      const [inProgress] = await db.execute(
        `SELECT COUNT(*) as count FROM tasks 
         WHERE assignee_id = ? AND status = 'in_progress'`,
        [user.id]
      );

      const content = `
📋 每日任务汇总
• 今日到期: ${todayDue.length}个
• 当前逾期: ${overdue.length}个
• 进行中: ${inProgress[0].count}个
      `.trim();

      await Notification.create(user.id, null, 'DAILY_SUMMARY', content);
    }

    console.log(`[${new Date().toISOString()}] 每日汇总发送完成`);
  } catch (error) {
    console.error('每日汇总发送失败:', error);
  }
}

module.exports = {
  runReminderJob,
  sendDailySummary
};
