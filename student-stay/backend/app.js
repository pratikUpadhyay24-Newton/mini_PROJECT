const path = require('path');
const express = require('express');
const engine = require('ejs-mate');
const session = require('express-session');
const MongoStore = require('connect-mongo');
const flash = require('connect-flash');
const methodOverride = require('method-override');
const helmet = require('helmet');

const { csrfSynchronisedProtection, generateToken } = require('./config/csrf');
const { attachUser } = require('./middleware/auth');
const { notFoundHandler, errorHandler } = require('./middleware/error');

const homeRoutes = require('./routes/home');
const authRoutes = require('./routes/auth');
const roomRoutes = require('./routes/rooms');
const studentRoutes = require('./routes/student');
const vendorRoutes = require('./routes/vendor');
const adminRoutes = require('./routes/admin');

function formatINR(amount) {
  const num = Number(amount) || 0;
  return `₹${num.toLocaleString('en-IN')}`;
}

function formatDistance(metres) {
  if (metres === undefined || metres === null) return '';
  const km = Number(metres) / 1000;
  if (km < 0.1) return `${Math.round(Number(metres))} m from college`;
  return `${km.toFixed(1)} km from college`;
}

const ROOM_TYPE_LABELS = {
  single: 'Single Room',
  double: 'Double Sharing',
  triple: 'Triple Sharing',
  pg: 'PG / Hostel',
  flat: 'Student Flat',
};

const GENDER_LABELS = {
  boys: 'Boys',
  girls: 'Girls',
  any: 'Boys & Girls',
};

function getAdminBasePath() {
  const raw = (process.env.ADMIN_PATH || '/10215124/admin').trim();
  const normalized = raw.startsWith('/') ? raw : `/${raw}`;
  return normalized.replace(/\/+$/, '') || '/10215124/admin';
}

function createApp() {
  const app = express();
  const isProd = process.env.NODE_ENV === 'production';
  const adminBasePath = getAdminBasePath();

  if (isProd) {
    app.set('trust proxy', 1);
  }

  const FRONTEND_DIR = path.join(__dirname, '..', 'frontend');
  const ADMIN_DIR = path.join(__dirname, '..', 'admin');
  const UPLOADS_DIR = path.join(__dirname, 'uploads');

  app.engine('ejs', engine);
  app.set('view engine', 'ejs');
  app.set('views', [
    path.join(FRONTEND_DIR, 'views'),
    path.join(ADMIN_DIR, 'views'),
  ]);

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", 'https://unpkg.com'],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://unpkg.com', 'https://fonts.googleapis.com'],
          imgSrc: [
            "'self'",
            'data:',
            'blob:',
            'https://*.tile.openstreetmap.org',
            'https://unpkg.com',
            'https://res.cloudinary.com',
          ],
          connectSrc: ["'self'", 'https://*.tile.openstreetmap.org'],
          fontSrc: ["'self'", 'data:', 'https://fonts.gstatic.com'],
          objectSrc: ["'none'"],
          frameAncestors: ["'self'"],
        },
      },
    })
  );

  app.use(express.static(path.join(FRONTEND_DIR, 'public')));
  app.use('/admin-assets', express.static(path.join(ADMIN_DIR, 'public')));
  app.use('/uploads', express.static(UPLOADS_DIR));
  app.use(express.urlencoded({ extended: true }));
  app.use(methodOverride('_method'));

  const mongoUrl = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/studentstay';
  const sessionSecret = process.env.SESSION_SECRET || 'dev-session-secret-change-in-env';

  app.use(
    session({
      name: 'studentstay.sid',
      secret: sessionSecret,
      resave: false,
      saveUninitialized: false,
      store: MongoStore.create({
        mongoUrl,
        touchAfter: 24 * 3600,
      }),
      cookie: {
        httpOnly: true,
        sameSite: 'lax',
        secure: isProd,
        maxAge: 7 * 24 * 60 * 60 * 1000,
      },
    })
  );

  app.use(flash());

  app.use((req, res, next) => {
    res.locals.currentUser = null;
    res.locals.csrfToken = '';
    res.locals.flashSuccess = [];
    res.locals.flashError = [];
    res.locals.currentPath = req.path || '';
    res.locals.adminBasePath = adminBasePath;
    res.locals.errors = [];
    res.locals.formatINR = formatINR;
    res.locals.formatDistance = formatDistance;
    res.locals.roomTypeLabel = (t) => ROOM_TYPE_LABELS[t] || t;
    res.locals.genderLabel = (g) => GENDER_LABELS[g] || g;
    next();
  });

  // Multipart forms run multer first inside routes/vendor.js and then invoke CSRF protection
  app.use((req, res, next) => {
    if (req.is('multipart/form-data')) {
      return next();
    }
    return csrfSynchronisedProtection(req, res, next);
  });

  app.use(attachUser);

  app.use((req, res, next) => {
    res.locals.csrfToken = generateToken(req);
    res.locals.flashSuccess = req.flash('success');
    res.locals.flashError = req.flash('error');
    next();
  });

  app.use('/', homeRoutes);
  app.use('/auth', authRoutes);
  app.use('/rooms', roomRoutes);
  app.use('/student', studentRoutes);
  app.use('/vendor', vendorRoutes);
  app.use(adminBasePath, adminRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = createApp;
