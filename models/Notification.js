const db = require('../config/database');

class Notification {
  // 创建通知
  static async create(user_id, task_id, type, content) {
    const [result] = await db.execute(
      'INSERT INTO notifications (user_id, task_id, type, content) VALUES (?, ?, ?, ?)',
      [user_id, task_id, type, content]
    );
    return result.insertId;
  }

  // 批量创建通知
  static async createBatch(notifications) {
    if (notifications.length === 0) return;
    
    const values = notifications.map(n => [n.user_id, n.task_id, n.type, n.content]);
    const placeholders = notifications.map(() => '(?, ?, ?, ?)').join(', ');
    const flatValues = values.flat();
    
    await db.execute(
      `INSERT INTO notifications (user_id, task_id, type, content) VALUES ${placeholders}`,
      flatValues
    );
  }

  // 获取用户通知
  static async getByUserId(user_id, unread_only = false) {
    let query = `
      SELECT n.*, t.title as task_title
      FROM notifications n
      LEFT JOIN tasks t ON n.task_id = t.id
      WHERE n.user_id = ?
    `;
    
    if (unread_only) {
      query += ' AND n.is_read = FALSE';
    }
    
    query += ' ORDER BY n.created_at DESC LIMIT 50';
    
    const [rows] = await db.execute(query, [user_id]);
    return rows;
  }

  // 标记为已读
  static async markAsRead(id, user_id) {
    const [result] = await db.execute(
      'UPDATE notifications SET is_read = TRUE WHERE id = ? AND user_id = ?',
      [id, user_id]
    );
    return result;
  }

  // 标记所有为已读
  static async markAllAsRead(user_id) {
    const [result] = await db.execute(
      'UPDATE notifications SET is_read = TRUE WHERE user_id = ? AND is_read = FALSE',
      [user_id]
    );
    return result;
  }

  // 获取未读数量
  static async getUnreadCount(user_id) {
    const [rows] = await db.execute(
      'SELECT COUNT(*) as count FROM notifications WHERE user_id = ? AND is_read = FALSE',
      [user_id]
    );
    return rows[0].count;
  }

  // 删除通知
  static async delete(id, user_id) {
    const [result] = await db.execute(
      'DELETE FROM notifications WHERE id = ? AND user_id = ?',
      [id, user_id]
    );
    return result;
  }
}

module.exports = Notification;
