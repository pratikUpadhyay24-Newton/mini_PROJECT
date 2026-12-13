const { csrfSync } = require('csrf-sync');

const {
  csrfSynchronisedProtection,
  generateToken,
  invalidCsrfTokenError,
} = csrfSync({
  getTokenFromRequest: (req) =>
    (req.body && req.body._csrf) ||
    req.headers['x-csrf-token'] ||
    (req.query && req.query._csrf),
});

module.exports = {
  csrfSynchronisedProtection,
  generateToken,
  invalidCsrfTokenError,
};
