// 认证中间件
const isAuthenticated = (req, res, next) => {
  if (req.session && req.session.userId) {
    return next();
  }
  res.redirect('/login');
};

// 管理员权限中间件
const isAdmin = (req, res, next) => {
  if (req.session && req.session.userId && req.session.userRole === 'admin') {
    return next();
  }
  res.status(403).json({ error: req.t('error.permissionDenied') });
};

// API认证中间件
const apiAuth = (req, res, next) => {
  if (req.session && req.session.userId) {
    return next();
  }
  res.status(401).json({ error: req.t('error.unauthorized') });
};

module.exports = {
  isAuthenticated,
  isAdmin,
  apiAuth
};
