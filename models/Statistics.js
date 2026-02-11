const db = require('../config/database');

class Statistics {
  // 个人统计
  static async getPersonalStats(user_id) {
    // 本周完成数
    const [weekCompleted] = await db.execute(
      `SELECT COUNT(*) as count FROM tasks 
       WHERE assignee_id = ? AND status = 'completed' 
       AND YEARWEEK(completed_at, 1) = YEARWEEK(NOW(), 1)`,
      [user_id]
    );

    // 当前任务数
    const [currentTasks] = await db.execute(
      `SELECT COUNT(*) as count FROM tasks 
       WHERE assignee_id = ? AND status NOT IN ('completed', 'cancelled')`,
      [user_id]
    );

    // 逾期数
    const [overdueCount] = await db.execute(
      `SELECT COUNT(*) as count FROM tasks 
       WHERE assignee_id = ? AND due_at < NOW() 
       AND status NOT IN ('completed', 'cancelled')`,
      [user_id]
    );

    // 平均完成时间(小时)
    const [avgTime] = await db.execute(
      `SELECT AVG(TIMESTAMPDIFF(HOUR, created_at, completed_at)) as avg_hours
       FROM tasks 
       WHERE assignee_id = ? AND status = 'completed' AND completed_at IS NOT NULL`,
      [user_id]
    );

    // 延期次数
    const [delayCount] = await db.execute(
      `SELECT SUM(delay_count) as total FROM tasks 
       WHERE assignee_id = ?`,
      [user_id]
    );

    return {
      weekCompleted: weekCompleted[0].count,
      currentTasks: currentTasks[0].count,
      overdueCount: overdueCount[0].count,
      avgCompletionTime: avgTime[0].avg_hours ? Math.round(avgTime[0].avg_hours * 10) / 10 : 0,
      delayCount: delayCount[0].total || 0
    };
  }

  // 团队统计
  static async getTeamStats() {
    // 本周新增
    const [weekNew] = await db.execute(
      `SELECT COUNT(*) as count FROM tasks 
       WHERE YEARWEEK(created_at, 1) = YEARWEEK(NOW(), 1)`
    );

    // 本周完成
    const [weekCompleted] = await db.execute(
      `SELECT COUNT(*) as count FROM tasks 
       WHERE status = 'completed' 
       AND YEARWEEK(completed_at, 1) = YEARWEEK(NOW(), 1)`
    );

    // 当前积压
    const [backlog] = await db.execute(
      `SELECT COUNT(*) as count FROM tasks 
       WHERE status NOT IN ('completed', 'cancelled')`
    );

    // 逾期率
    const [overdueRate] = await db.execute(
      `SELECT 
         COUNT(*) as total,
         SUM(CASE WHEN due_at < NOW() AND status NOT IN ('completed', 'cancelled') THEN 1 ELSE 0 END) as overdue
       FROM tasks`
    );

    const rate = overdueRate[0].total > 0 
      ? Math.round((overdueRate[0].overdue / overdueRate[0].total) * 100) 
      : 0;

    // 人员效率排行
    const [efficiency] = await db.execute(
      `SELECT u.id, u.name,
              COUNT(CASE WHEN t.status = 'completed' THEN 1 END) as completed,
              COUNT(CASE WHEN t.due_at < NOW() AND t.status NOT IN ('completed', 'cancelled') THEN 1 END) as overdue,
              AVG(CASE WHEN t.status = 'completed' THEN TIMESTAMPDIFF(HOUR, t.created_at, t.completed_at) END) as avg_hours
       FROM users u
       LEFT JOIN tasks t ON u.id = t.assignee_id
       GROUP BY u.id, u.name
       ORDER BY completed DESC, overdue ASC
       LIMIT 10`
    );

    return {
      weekNew: weekNew[0].count,
      weekCompleted: weekCompleted[0].count,
      backlog: backlog[0].count,
      overdueRate: rate,
      efficiency: efficiency
    };
  }

  // 管理员监控数据
  static async getAdminMonitoring() {
    // 当前逾期总数
    const [totalOverdue] = await db.execute(
      `SELECT COUNT(*) as count FROM tasks 
       WHERE due_at < NOW() AND status NOT IN ('completed', 'cancelled')`
    );

    // 人员逾期排行
    const [overdueRanking] = await db.execute(
      `SELECT u.id, u.name,
              COUNT(*) as overdue_count
       FROM tasks t
       JOIN users u ON t.assignee_id = u.id
       WHERE t.due_at < NOW() AND t.status NOT IN ('completed', 'cancelled')
       GROUP BY u.id, u.name
       ORDER BY overdue_count DESC
       LIMIT 10`
    );

    // 延期次数排行
    const [delayRanking] = await db.execute(
      `SELECT u.id, u.name,
              SUM(t.delay_count) as total_delays
       FROM tasks t
       JOIN users u ON t.assignee_id = u.id
       WHERE t.delay_count > 0
       GROUP BY u.id, u.name
       ORDER BY total_delays DESC
       LIMIT 10`
    );

    // 高风险任务(延期>5次)
    const [highRiskTasks] = await db.execute(
      `SELECT t.*, u.name as assignee_name
       FROM tasks t
       JOIN users u ON t.assignee_id = u.id
       WHERE t.delay_count > 5 AND t.status NOT IN ('completed', 'cancelled')
       ORDER BY t.delay_count DESC`
    );

    // 最长逾期天数
    const [longestOverdue] = await db.execute(
      `SELECT t.*, u.name as assignee_name,
              DATEDIFF(NOW(), t.due_at) as overdue_days
       FROM tasks t
       JOIN users u ON t.assignee_id = u.id
       WHERE t.due_at < NOW() AND t.status NOT IN ('completed', 'cancelled')
       ORDER BY overdue_days DESC
       LIMIT 1`
    );

    return {
      totalOverdue: totalOverdue[0].count,
      overdueRanking: overdueRanking,
      delayRanking: delayRanking,
      highRiskTasks: highRiskTasks,
      longestOverdue: longestOverdue[0] || null
    };
  }
}

module.exports = Statistics;
