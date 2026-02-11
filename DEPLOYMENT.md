# 部署说明文档

## 系统概述

任务中心系统是一个基于Node.js + MySQL + EJS的高压执行力管理系统,支持任务管理、打卡强绑定、自动提醒、数据分析等功能。

## 环境要求

### 生产环境
- **操作系统**: Windows Server 2016+ (推荐) 或 Linux
- **Node.js**: v14.x 或更高版本
- **MySQL**: v5.7 或更高版本
- **内存**: 最低 2GB RAM
- **磁盘**: 最低 10GB 可用空间

### 开发/测试环境
- 可使用SQLite替代MySQL进行快速测试
- Node.js v14.x+

## 部署步骤

### 1. 准备服务器环境

#### Windows Server
```powershell
# 安装Node.js
# 下载并安装: https://nodejs.org/

# 安装MySQL
# 下载并安装: https://dev.mysql.com/downloads/mysql/

# 验证安装
node --version
npm --version
mysql --version
```

#### Linux
```bash
# 安装Node.js
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# 安装MySQL
sudo apt-get update
sudo apt-get install -y mysql-server

# 验证安装
node --version
npm --version
mysql --version
```

### 2. 数据库配置

```bash
# 登录MySQL
mysql -u root -p

# 创建数据库
CREATE DATABASE verwaltung CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

# 创建专用用户(可选但推荐)
CREATE USER 'taskuser'@'localhost' IDENTIFIED BY 'your_secure_password';
GRANT ALL PRIVILEGES ON verwaltung.* TO 'taskuser'@'localhost';
FLUSH PRIVILEGES;

# 退出MySQL
EXIT;

# 导入数据表
mysql -u root -p verwaltung < database.sql
```

### 3. 部署应用代码

#### 方式一: 直接复制
```bash
# 将整个项目文件夹复制到服务器
# 例如: C:\inetpub\task-center (Windows)
#      /var/www/task-center (Linux)
```

#### 方式二: 使用Git
```bash
# 克隆代码仓库
git clone <repository_url> /path/to/task-center
cd /path/to/task-center
```

### 4. 安装依赖

```bash
cd /path/to/task-center
npm install --production
```

### 5. 配置环境变量

编辑`.env`文件:

```env
# 数据库配置
DB_HOST=localhost
DB_USER=taskuser
DB_PASSWORD=your_secure_password
DB_NAME=verwaltung
DB_PORT=3306

# 服务器配置
PORT=3000
NODE_ENV=production

# 密钥配置(务必修改为随机字符串)
SESSION_SECRET=your_random_session_secret_min_32_chars
JWT_SECRET=your_random_jwt_secret_min_32_chars

# 定时任务配置
CRON_ENABLED=true
```

**安全提示**: 生产环境必须修改SESSION_SECRET和JWT_SECRET为强随机字符串!

### 6. 启动应用

#### 开发模式(测试用)
```bash
npm start
```

#### 生产模式(推荐使用PM2)

安装PM2:
```bash
npm install -g pm2
```

启动应用:
```bash
pm2 start app.js --name task-center
pm2 save
pm2 startup
```

PM2常用命令:
```bash
pm2 list              # 查看所有应用
pm2 logs task-center  # 查看日志
pm2 restart task-center  # 重启应用
pm2 stop task-center     # 停止应用
pm2 delete task-center   # 删除应用
```

### 7. 配置反向代理(可选但推荐)

#### 使用Nginx

创建配置文件 `/etc/nginx/sites-available/task-center`:

```nginx
server {
    listen 80;
    server_name your-domain.com;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }
}
```

启用配置:
```bash
sudo ln -s /etc/nginx/sites-available/task-center /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

#### 使用IIS (Windows)

1. 安装IIS和URL Rewrite模块
2. 安装iisnode模块
3. 创建网站并配置web.config

### 8. 配置HTTPS(生产环境必须)

#### 使用Let's Encrypt (免费)
```bash
sudo apt-get install certbot python3-certbot-nginx
sudo certbot --nginx -d your-domain.com
```

## 验证部署

### 1. 检查服务状态
```bash
# PM2方式
pm2 status

# 直接检查端口
netstat -tuln | grep 3000
```

### 2. 测试登录
```bash
curl -X POST http://localhost:3000/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin123"}'
```

### 3. 访问Web界面
打开浏览器访问: `http://your-server-ip:3000`

默认账号:
- 管理员: `admin` / `admin123`
- 员工: `employee1` / `employee123`

## 维护与监控

### 日志管理

#### PM2日志
```bash
pm2 logs task-center --lines 100
pm2 flush  # 清空日志
```

#### 应用日志
日志位置: `~/.pm2/logs/`

### 数据库备份

```bash
# 每日自动备份脚本
#!/bin/bash
DATE=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="/backup/mysql"
mkdir -p $BACKUP_DIR

mysqldump -u taskuser -p'your_password' verwaltung > $BACKUP_DIR/verwaltung_$DATE.sql

# 保留最近7天的备份
find $BACKUP_DIR -name "verwaltung_*.sql" -mtime +7 -delete
```

添加到crontab:
```bash
crontab -e
# 每天凌晨2点执行备份
0 2 * * * /path/to/backup-script.sh
```

### 性能监控

使用PM2 Plus (免费):
```bash
pm2 link <secret_key> <public_key>
```

### 更新部署

```bash
# 1. 备份数据库
mysqldump -u taskuser -p verwaltung > backup_before_update.sql

# 2. 停止应用
pm2 stop task-center

# 3. 更新代码
cd /path/to/task-center
git pull  # 或复制新代码

# 4. 安装新依赖
npm install --production

# 5. 运行数据库迁移(如有)
mysql -u taskuser -p verwaltung < migrations/update_xxx.sql

# 6. 重启应用
pm2 restart task-center
```

## 故障排查

### 应用无法启动

1. 检查Node.js版本
```bash
node --version  # 应该 >= 14.x
```

2. 检查数据库连接
```bash
mysql -u taskuser -p -h localhost verwaltung
```

3. 检查端口占用
```bash
netstat -tuln | grep 3000
```

4. 查看详细错误日志
```bash
pm2 logs task-center --err
```

### 定时任务不执行

1. 检查CRON_ENABLED配置
```bash
cat .env | grep CRON_ENABLED
```

2. 检查服务器时区
```bash
timedatectl  # Linux
tzutil /g    # Windows
```

3. 查看应用日志中的定时任务执行记录

### 数据库性能问题

1. 检查慢查询
```sql
SHOW VARIABLES LIKE 'slow_query_log';
SET GLOBAL slow_query_log = 'ON';
```

2. 优化索引
```sql
ANALYZE TABLE tasks;
ANALYZE TABLE notifications;
```

## 安全建议

1. **修改默认密码**: 首次部署后立即修改所有测试账号密码
2. **启用HTTPS**: 生产环境必须使用HTTPS
3. **防火墙配置**: 只开放必要端口(80, 443)
4. **定期更新**: 及时更新Node.js和依赖包
5. **数据库安全**: 
   - 使用强密码
   - 限制远程访问
   - 定期备份
6. **环境变量保护**: 确保.env文件权限为600

## 技术支持

如遇到问题,请联系系统管理员或查看:
- 项目README.md
- 应用日志
- 数据库日志

---

**版本**: 1.0.0  
**最后更新**: 2026年2月11日
