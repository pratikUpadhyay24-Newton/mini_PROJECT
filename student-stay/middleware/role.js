const { AppError } = require('./error');

function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      req.flash('error', 'Please log in to access this page.');
      return res.redirect('/auth/login');
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(new AppError('You do not have permission to access this resource.', 403));
    }

    return next();
  };
}

module.exports = { requireRole };
