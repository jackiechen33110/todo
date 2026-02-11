-- 任务中心数据库初始化脚本
-- Database: verwaltung

-- 用户表 (假设已存在,这里仅作参考)
CREATE TABLE IF NOT EXISTS `users` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `username` VARCHAR(100) NOT NULL UNIQUE,
  `password` VARCHAR(255) NOT NULL,
  `name` VARCHAR(100) NOT NULL,
  `email` VARCHAR(100),
  `role` ENUM('employee', 'admin') DEFAULT 'employee',
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 任务主表
CREATE TABLE IF NOT EXISTS `tasks` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `title` VARCHAR(255) NOT NULL,
  `description` TEXT,
  `assignee_id` INT NOT NULL,
  `creator_id` INT NOT NULL,
  `status` VARCHAR(50) NOT NULL DEFAULT 'pending',
  `priority` VARCHAR(10) NOT NULL DEFAULT 'P1',
  `category` VARCHAR(100),
  `due_at` DATETIME NOT NULL,
  `estimated_hours` FLOAT DEFAULT 0,
  `actual_hours` FLOAT DEFAULT 0,
  `delay_count` INT DEFAULT 0,
  `started_at` DATETIME,
  `completed_at` DATETIME,
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `source_type` VARCHAR(100),
  `source_id` INT,
  INDEX `idx_assignee` (`assignee_id`),
  INDEX `idx_creator` (`creator_id`),
  INDEX `idx_status` (`status`),
  INDEX `idx_priority` (`priority`),
  INDEX `idx_due_at` (`due_at`),
  FOREIGN KEY (`assignee_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`creator_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 任务日志表
CREATE TABLE IF NOT EXISTS `task_logs` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `task_id` INT NOT NULL,
  `operator_id` INT NOT NULL,
  `action` VARCHAR(100) NOT NULL,
  `old_value` TEXT,
  `new_value` TEXT,
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_task_id` (`task_id`),
  FOREIGN KEY (`task_id`) REFERENCES `tasks`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`operator_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 任务延期日志表
CREATE TABLE IF NOT EXISTS `task_delay_logs` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `task_id` INT NOT NULL,
  `operator_id` INT NOT NULL,
  `old_due_at` DATETIME NOT NULL,
  `new_due_at` DATETIME NOT NULL,
  `reason` TEXT NOT NULL,
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_task_id` (`task_id`),
  FOREIGN KEY (`task_id`) REFERENCES `tasks`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`operator_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 通知表
CREATE TABLE IF NOT EXISTS `notifications` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT NOT NULL,
  `task_id` INT,
  `type` VARCHAR(100) NOT NULL,
  `content` TEXT NOT NULL,
  `is_read` BOOLEAN DEFAULT FALSE,
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_user_id` (`user_id`),
  INDEX `idx_is_read` (`is_read`),
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`task_id`) REFERENCES `tasks`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 打卡记录表
CREATE TABLE IF NOT EXISTS `attendance_logs` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT NOT NULL,
  `type` ENUM('clock_in', 'clock_out') NOT NULL,
  `location_lat` DECIMAL(10, 8),
  `location_lng` DECIMAL(11, 8),
  `tasks_confirmed` BOOLEAN DEFAULT FALSE,
  `notes` TEXT,
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_user_id` (`user_id`),
  INDEX `idx_created_at` (`created_at`),
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 插入测试用户 (密码: admin123, employee123)
INSERT INTO `users` (`username`, `password`, `name`, `email`, `role`) VALUES
('admin', '$2a$10$XQVZvZ8xGqKGvVqGqKGvVeZ8xGqKGvVqGqKGvVqGqKGvVqGqKGvVe', '管理员', 'admin@company.com', 'admin'),
('employee1', '$2a$10$XQVZvZ8xGqKGvVqGqKGvVeZ8xGqKGvVqGqKGvVqGqKGvVqGqKGvVe', '员工一', 'emp1@company.com', 'employee'),
('employee2', '$2a$10$XQVZvZ8xGqKGvVqGqKGvVeZ8xGqKGvVqGqKGvVqGqKGvVqGqKGvVe', '员工二', 'emp2@company.com', 'employee')
ON DUPLICATE KEY UPDATE `username`=`username`;
