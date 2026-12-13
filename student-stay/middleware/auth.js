const User = require('../models/User');

async function attachUser(req, res, next) {
  res.locals.currentUser = null;
  if (!req.session || !req.session.userId) {
    return next();
  }

  const user = await User.findById(req.session.userId)
    .select('-passwordHash')
    .populate('college', 'name city location');

  if (!user || user.isBlocked) {
    req.session.userId = null;
    if (user && user.isBlocked) {
      req.flash('error', 'Your account has been blocked by an administrator.');
    }
    return next();
  }

  req.user = user;
  res.locals.currentUser = user;
  return next();
}

function requireAuth(req, res, next) {
  if (!req.user) {
    req.flash('error', 'Please log in to continue.');
    const returnTo = encodeURIComponent(req.originalUrl || '/');
    return res.redirect(`/auth/login?next=${returnTo}`);
  }
  return next();
}

function getAdminBasePath() {
  const raw = (process.env.ADMIN_PATH || '/10215124/admin').trim();
  const normalized = raw.startsWith('/') ? raw : `/${raw}`;
  return normalized.replace(/\/+$/, '') || '/10215124/admin';
}

function requireGuest(req, res, next) {
  if (req.user) {
    if (req.user.role === 'admin') return res.redirect(getAdminBasePath());
    if (req.user.role === 'vendor') return res.redirect('/vendor/dashboard');
    return res.redirect('/');
  }
  return next();
}

module.exports = {
  attachUser,
  requireAuth,
  requireGuest,
};
