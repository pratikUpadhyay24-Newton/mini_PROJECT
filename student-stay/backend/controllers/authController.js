const bcrypt = require('bcrypt');
const User = require('../models/User');
const College = require('../models/College');
const { registerSchema, loginSchema, formatZodErrors } = require('../middleware/validate');

function getSafeNextUrl(nextParam, fallback) {
  if (typeof nextParam === 'string' && nextParam.startsWith('/') && !nextParam.startsWith('//')) {
    return nextParam;
  }
  return fallback;
}

function getAdminBasePath() {
  const raw = (process.env.ADMIN_PATH || '/10215124/admin').trim();
  const normalized = raw.startsWith('/') ? raw : `/${raw}`;
  return normalized.replace(/\/+$/, '') || '/10215124/admin';
}

function getRoleHome(role) {
  if (role === 'admin') return getAdminBasePath();
  if (role === 'vendor') return '/vendor/dashboard';
  return '/rooms';
}

function regenerateAndLogin(req, userId, redirectUrl, flashMessage, res, next) {
  const previousFlash = req.session.flash;
  req.session.regenerate((err) => {
    if (err) return next(err);
    req.session.userId = userId.toString();
    if (previousFlash) {
      req.session.flash = previousFlash;
    }
    req.flash('success', flashMessage);
    req.session.save((saveErr) => {
      if (saveErr) return next(saveErr);
      return res.redirect(redirectUrl);
    });
  });
}

async function showRegister(req, res) {
  const colleges = await College.find().sort({ name: 1 }).lean();
  res.render('auth/register', {
    title: 'Create Account',
    colleges,
    formData: {},
  });
}

async function register(req, res, next) {
  const colleges = await College.find().sort({ name: 1 }).lean();
  const parsed = registerSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).render('auth/register', {
      title: 'Create Account',
      colleges,
      formData: req.body,
      errors: formatZodErrors(parsed.error),
    });
  }

  const { name, email, phone, password, role, businessName, collegeId } = parsed.data;
  const existing = await User.findOne({ email });
  if (existing) {
    return res.status(400).render('auth/register', {
      title: 'Create Account',
      colleges,
      formData: req.body,
      errors: ['An account with this email already exists. Try logging in instead.'],
    });
  }

  let validCollegeId = null;
  if (role === 'student' && collegeId && /^[a-f\d]{24}$/i.test(collegeId)) {
    const collegeExists = await College.exists({ _id: collegeId });
    if (collegeExists) validCollegeId = collegeId;
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const user = await User.create({
    name,
    email,
    phone,
    passwordHash,
    role,
    businessName: role === 'vendor' ? businessName : '',
    college: validCollegeId,
  });

  const target = getRoleHome(user.role);
  return regenerateAndLogin(
    req,
    user._id,
    target,
    `Welcome to Student Stay, ${user.name}.`,
    res,
    next
  );
}

function showLogin(req, res) {
  const nextUrl = typeof req.query.next === 'string' ? req.query.next : '';
  res.render('auth/login', {
    title: 'Log In',
    formData: {},
    nextUrl,
  });
}

async function login(req, res, next) {
  const nextUrl = typeof req.body.next === 'string' ? req.body.next : '';
  const parsed = loginSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).render('auth/login', {
      title: 'Log In',
      formData: { email: req.body.email || '' },
      nextUrl,
      errors: formatZodErrors(parsed.error),
    });
  }

  const { email, password } = parsed.data;
  const user = await User.findOne({
    $or: [{ email }, { username: email }],
  });

  if (!user) {
    return res.status(401).render('auth/login', {
      title: 'Log In',
      formData: { email },
      nextUrl,
      errors: ['Invalid username/email or password.'],
    });
  }

  if (user.isBlocked) {
    return res.status(403).render('auth/login', {
      title: 'Log In',
      formData: { email },
      nextUrl,
      errors: ['Your account has been blocked by an administrator.'],
    });
  }

  const passwordMatch = await bcrypt.compare(password, user.passwordHash);
  if (!passwordMatch) {
    return res.status(401).render('auth/login', {
      title: 'Log In',
      formData: { email },
      nextUrl,
      errors: ['Invalid username/email or password.'],
    });
  }

  const redirectUrl = getSafeNextUrl(nextUrl, getRoleHome(user.role));
  return regenerateAndLogin(
    req,
    user._id,
    redirectUrl,
    `Signed in as ${user.name}.`,
    res,
    next
  );
}

function logout(req, res, next) {
  req.session.destroy((err) => {
    if (err) return next(err);
    res.clearCookie('studentstay.sid');
    return res.redirect('/');
  });
}

module.exports = {
  showRegister,
  register,
  showLogin,
  login,
  logout,
};
