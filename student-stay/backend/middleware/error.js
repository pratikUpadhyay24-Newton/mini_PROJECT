const { cleanupRequestFiles } = require('../config/upload');

class AppError extends Error {
  constructor(message, status = 500) {
    super(message);
    this.status = status;
  }
}

function notFoundHandler(req, res, next) {
  res.status(404).render('errors/404', {
    title: 'Page Not Found',
    url: req.originalUrl,
  });
}

function errorHandler(err, req, res, next) {
  if (req.files && Array.isArray(req.files) && req.files.length > 0) {
    cleanupRequestFiles(req.files);
  }

  let status = err.status || err.statusCode || 500;
  let message = err.message || 'Something went wrong on our side.';

  // Handle Mongoose invalid ObjectId
  if (err.name === 'CastError') {
    status = 404;
    message = 'The requested record could not be found.';
  }

  // Handle Mongoose duplicate key
  if (err.code === 11000) {
    status = 400;
    message = 'A record with that value already exists.';
  }

  // Handle Multer upload errors
  if (err.name === 'MulterError') {
    status = 400;
    if (err.code === 'LIMIT_FILE_SIZE') {
      message = 'Each photo must be 2 MB or smaller.';
    } else if (err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE') {
      message = 'You can upload up to 8 photos per room.';
    } else {
      message = 'File upload failed. Please upload JPG, PNG, or WebP images only.';
    }
  }

  // Handle CSRF token errors
  if (err.code === 'EBADCSRFTOKEN' || err.message === 'invalid csrf token') {
    status = 403;
    message = 'Your form session expired. Please go back, refresh the page, and try again.';
  }

  if (status >= 500) {
    console.error(err);
  }

  if (req.accepts('json') && !req.accepts('html')) {
    return res.status(status).json({ error: message });
  }

  if (status === 404) {
    return res.status(404).render('errors/404', {
      title: 'Page Not Found',
      url: req.originalUrl,
    });
  }

  return res.status(status).render('errors/500', {
    title: status === 403 ? 'Session Expired' : 'Error',
    status,
    message:
      process.env.NODE_ENV === 'production' && status >= 500
        ? 'An unexpected error occurred. Please try again shortly.'
        : message,
  });
}

module.exports = {
  AppError,
  notFoundHandler,
  errorHandler,
};
