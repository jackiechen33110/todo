const db = require('../config/database');

class Task {
  // 创建任务
  static async create(taskData) {
    const { title, description, assignee_id, creator_id, due_at, priority, category, estimated_hours, source_type, source_id } = taskData;
    
    const result = await db.run(
      `INSERT INTO tasks (title, description, assignee_id, creator_id, due_at, priority, category, estimated_hours, source_type, source_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [title, description, assignee_id, creator_id, due_at, priority || 'P1', category, estimated_hours, source_type, source_id]
    );
    
    // 记录日志
    await this.logAction(result.lastID, creator_id, 'TASK_CREATED', null, JSON.stringify(taskData));
    
    return result.lastID;
  }

  // 获取任务列表
  static async getAll(filters = {}) {
    let query = `
      SELECT t.*, 
             u1.name as assignee_name, 
             u2.name as creator_name
      FROM tasks t
      LEFT JOIN users u1 ON t.assignee_id = u1.id
      LEFT JOIN users u2 ON t.creator_id = u2.id
      WHERE 1=1
    `;
    const params = [];

    if (filters.assignee_id) {
      query += ' AND t.assignee_id = ?';
      params.push(filters.assignee_id);
    }

    if (filters.status) {
      query += ' AND t.status = ?';
      params.push(filters.status);
    }

    if (filters.priority) {
      query += ' AND t.priority = ?';
      params.push(filters.priority);
    }

    query += ' ORDER BY t.due_at ASC, t.priority ASC';

    const [rows] = await db.execute(query, params);
    return rows;
  }

  // 获取单个任务
  static async getById(id) {
    const [rows] = await db.execute(
      `SELECT t.*, 
              u1.name as assignee_name, 
              u2.name as creator_name
       FROM tasks t
       LEFT JOIN users u1 ON t.assignee_id = u1.id
       LEFT JOIN users u2 ON t.creator_id = u2.id
       WHERE t.id = ?`,
      [id]
    );
    return rows[0];
  }

  // 更新任务状态
  static async updateStatus(id, status, operator_id) {
    const task = await this.getById(id);
    if (!task) throw new Error('Task not found');

    const [result] = await db.execute(
      'UPDATE tasks SET status = ?, updated_at = NOW() WHERE id = ?',
      [status, id]
    );

    // 记录状态变更
    await this.logAction(id, operator_id, 'STATUS_CHANGE', task.status, status);

    // 如果状态变为completed,记录完成时间
    if (status === 'completed') {
      await db.execute('UPDATE tasks SET completed_at = NOW() WHERE id = ?', [id]);
    }

    // 如果状态变为in_progress且未开始,记录开始时间
    if (status === 'in_progress' && !task.started_at) {
      await db.execute('UPDATE tasks SET started_at = NOW() WHERE id = ?', [id]);
    }

    return result;
  }

  // 更新任务
  static async update(id, taskData, operator_id) {
    const task = await this.getById(id);
    if (!task) throw new Error('Task not found');

    const fields = [];
    const values = [];

    Object.keys(taskData).forEach(key => {
      if (taskData[key] !== undefined) {
        fields.push(`${key} = ?`);
        values.push(taskData[key]);
      }
    });

    if (fields.length === 0) return;

    values.push(id);
    const [result] = await db.execute(
      `UPDATE tasks SET ${fields.join(', ')}, updated_at = NOW() WHERE id = ?`,
      values
    );

    // 记录变更日志
    await this.logAction(id, operator_id, 'TASK_UPDATED', JSON.stringify(task), JSON.stringify(taskData));

    return result;
  }

  // 申请延期
  static async applyDelay(id, new_due_at, reason, operator_id) {
    const task = await this.getById(id);
    if (!task) throw new Error('Task not found');

    // 更新截止时间
    await db.execute(
      'UPDATE tasks SET due_at = ?, delay_count = delay_count + 1, updated_at = NOW() WHERE id = ?',
      [new_due_at, id]
    );

    // 记录延期日志
    await db.execute(
      'INSERT INTO task_delay_logs (task_id, operator_id, old_due_at, new_due_at, reason) VALUES (?, ?, ?, ?, ?)',
      [id, operator_id, task.due_at, new_due_at, reason]
    );

    // 记录任务日志
    await this.logAction(id, operator_id, 'DELAY_APPLIED', task.due_at, new_due_at);

    // 获取更新后的延期次数
    const updatedTask = await this.getById(id);
    return updatedTask.delay_count;
  }

  // 获取逾期任务
  static async getOverdueTasks(user_id = null) {
    let query = `
      SELECT t.*, u1.name as assignee_name
      FROM tasks t
      LEFT JOIN users u1 ON t.assignee_id = u1.id
      WHERE t.due_at < NOW() 
        AND t.status NOT IN ('completed', 'cancelled')
    `;
    const params = [];

    if (user_id) {
      query += ' AND t.assignee_id = ?';
      params.push(user_id);
    }

    query += ' ORDER BY t.due_at ASC';

    const [rows] = await db.execute(query, params);
    return rows;
  }

  // 获取今日到期任务
  static async getTodayDueTasks(user_id = null) {
    let query = `
      SELECT t.*, u1.name as assignee_name
      FROM tasks t
      LEFT JOIN users u1 ON t.assignee_id = u1.id
      WHERE DATE(t.due_at) = CURDATE() 
        AND t.status NOT IN ('completed', 'cancelled')
    `;
    const params = [];

    if (user_id) {
      query += ' AND t.assignee_id = ?';
      params.push(user_id);
    }

    const [rows] = await db.execute(query, params);
    return rows;
  }

  // 获取即将到期任务(24小时内)
  static async getUpcomingTasks(user_id = null) {
    let query = `
      SELECT t.*, u1.name as assignee_name
      FROM tasks t
      LEFT JOIN users u1 ON t.assignee_id = u1.id
      WHERE t.due_at BETWEEN NOW() AND DATE_ADD(NOW(), INTERVAL 24 HOUR)
        AND t.status NOT IN ('completed', 'cancelled')
    `;
    const params = [];

    if (user_id) {
      query += ' AND t.assignee_id = ?';
      params.push(user_id);
    }

    const [rows] = await db.execute(query, params);
    return rows;
  }

  // 记录操作日志
  static async logAction(task_id, operator_id, action, old_value, new_value) {
    await db.execute(
      'INSERT INTO task_logs (task_id, operator_id, action, old_value, new_value) VALUES (?, ?, ?, ?, ?)',
      [task_id, operator_id, action, old_value, new_value]
    );
  }

  // 获取任务日志
  static async getLogs(task_id) {
    const [rows] = await db.execute(
      `SELECT tl.*, u.name as operator_name
       FROM task_logs tl
       LEFT JOIN users u ON tl.operator_id = u.id
       WHERE tl.task_id = ?
       ORDER BY tl.created_at DESC`,
      [task_id]
    );
    return rows;
  }

  // 获取延期日志
  static async getDelayLogs(task_id) {
    const [rows] = await db.execute(
      `SELECT tdl.*, u.name as operator_name
       FROM task_delay_logs tdl
       LEFT JOIN users u ON tdl.operator_id = u.id
       WHERE tdl.task_id = ?
       ORDER BY tdl.created_at DESC`,
      [task_id]
    );
    return rows;
  }

  // 删除任务
  static async delete(id, operator_id) {
    await this.logAction(id, operator_id, 'TASK_DELETED', null, null);
    const [result] = await db.execute('DELETE FROM tasks WHERE id = ?', [id]);
    return result;
  }
}

module.exports = Task;
