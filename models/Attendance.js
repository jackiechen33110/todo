const db = require('../config/database');

class Attendance {
  // 创建打卡记录
  static async create(user_id, type, location_lat, location_lng, tasks_confirmed, notes) {
    const [result] = await db.execute(
      'INSERT INTO attendance_logs (user_id, type, location_lat, location_lng, tasks_confirmed, notes) VALUES (?, ?, ?, ?, ?, ?)',
      [user_id, type, location_lat, location_lng, tasks_confirmed, notes]
    );
    return result.insertId;
  }

  // 获取今日打卡记录
  static async getTodayRecord(user_id) {
    const [rows] = await db.execute(
      `SELECT * FROM attendance_logs 
       WHERE user_id = ? AND DATE(created_at) = CURDATE()
       ORDER BY created_at DESC`,
      [user_id]
    );
    return rows;
  }

  // 检查今日是否已打卡
  static async hasClockedInToday(user_id) {
    const [rows] = await db.execute(
      `SELECT COUNT(*) as count FROM attendance_logs 
       WHERE user_id = ? AND type = 'clock_in' AND DATE(created_at) = CURDATE()`,
      [user_id]
    );
    return rows[0].count > 0;
  }

  // 检查今日是否已下班打卡
  static async hasClockedOutToday(user_id) {
    const [rows] = await db.execute(
      `SELECT COUNT(*) as count FROM attendance_logs 
       WHERE user_id = ? AND type = 'clock_out' AND DATE(created_at) = CURDATE()`,
      [user_id]
    );
    return rows[0].count > 0;
  }

  // 获取用户打卡历史
  static async getHistory(user_id, limit = 30) {
    const [rows] = await db.execute(
      `SELECT * FROM attendance_logs 
       WHERE user_id = ?
       ORDER BY created_at DESC
       LIMIT ?`,
      [user_id, limit]
    );
    return rows;
  }

  // 获取所有用户今日打卡状态
  static async getTodayAllStatus() {
    const [rows] = await db.execute(
      `SELECT u.id, u.name, u.username,
              MAX(CASE WHEN al.type = 'clock_in' THEN al.created_at END) as clock_in_time,
              MAX(CASE WHEN al.type = 'clock_out' THEN al.created_at END) as clock_out_time
       FROM users u
       LEFT JOIN attendance_logs al ON u.id = al.user_id AND DATE(al.created_at) = CURDATE()
       GROUP BY u.id, u.name, u.username`
    );
    return rows;
  }
}

module.exports = Attendance;
