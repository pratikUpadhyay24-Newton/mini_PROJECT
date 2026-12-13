const path = require('node:path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const connectDB = require('../config/db');
const createApp = require('../app');
const College = require('../models/College');
const Room = require('../models/Room');
const User = require('../models/User');

const ADMIN_PATH = (process.env.ADMIN_PATH || '/10215124/admin').replace(/\/+$/, '');

// Simple cookie jar + HTTP helper using built-in fetch (Node 24)
class TestClient {
  constructor(baseUrl) {
    this.baseUrl = baseUrl;
    this.cookies = new Map();
  }

  _cookieHeader() {
    return Array.from(this.cookies.entries())
      .map(([k, v]) => `${k}=${v}`)
      .join('; ');
  }

  _storeCookies(headers) {
    const setCookies = headers.getSetCookie ? headers.getSetCookie() : [];
    for (const raw of setCookies) {
      const [pair] = raw.split(';');
      const idx = pair.indexOf('=');
      if (idx > 0) {
        this.cookies.set(pair.slice(0, idx).trim(), pair.slice(idx + 1).trim());
      }
    }
  }

  async request(urlPath, options = {}) {
    const headers = { ...(options.headers || {}) };
    const cookieStr = this._cookieHeader();
    if (cookieStr) headers.Cookie = cookieStr;

    const res = await fetch(`${this.baseUrl}${urlPath}`, {
      redirect: 'manual',
      ...options,
      headers,
    });
    this._storeCookies(res.headers);

    if (res.status >= 300 && res.status < 400 && options.followRedirects !== false) {
      const loc = res.headers.get('location');
      if (loc) {
        return this.request(loc.startsWith('http') ? new URL(loc).pathname + new URL(loc).search : loc, {
          method: 'GET',
        });
      }
    }

    const body = await res.text();
    return { status: res.status, headers: res.headers, body };
  }

  async getCsrf(urlPath = '/auth/login') {
    const res = await this.request(urlPath);
    const match = res.body.match(/name="_csrf"\s+value="([^"]+)"/);
    assert.ok(match, `Expected CSRF token on ${urlPath}`);
    return match[1];
  }

  async postForm(urlPath, fields, csrfPage = urlPath) {
    const csrf = await this.getCsrf(csrfPage);
    const params = new URLSearchParams({ _csrf: csrf, ...fields });
    return this.request(urlPath, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params.toString(),
    });
  }
}

// Minimal 1x1 PNG buffer
const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64'
);

async function runTests() {
  const conn = await connectDB();
  const app = createApp();
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    const guest = new TestClient(baseUrl);

    // 1. Home page & attribution
    const home = await guest.request('/');
    assert.equal(home.status, 200);
    assert.match(home.body, /Student Stay/);
    assert.match(home.body, /Pratik Upadhyay/);

    // 2. 404 page
    const notFound = await guest.request('/does-not-exist-xyz');
    assert.equal(notFound.status, 404);
    assert.match(notFound.body, /Page not found/i);

    // 3. CSRF enforcement
    const noCsrf = await guest.request('/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: 'email=x@y.com&password=123',
      followRedirects: false,
    });
    assert.equal(noCsrf.status, 403);
    assert.match(noCsrf.body, /Session Expired|form session expired/i);

    // 4. Duplicate email & wrong password
    const dupReg = await guest.postForm('/auth/register', {
      role: 'student',
      name: 'Duplicate User',
      email: 'aarav.student@studentstay.local',
      phone: '9876543210',
      password: 'Password@123',
    });
    assert.equal(dupReg.status, 400);
    assert.match(dupReg.body, /already exists/i);

    const badLogin = await guest.postForm('/auth/login', {
      email: 'aarav.student@studentstay.local',
      password: 'WrongPassword',
    });
    assert.equal(badLogin.status, 401);
    assert.match(badLogin.body, /Invalid (username\/email|email) or password/i);

    // 5. Geo-search & filters
    const coep = await College.findOne({ name: /COEP/i }).lean();
    assert.ok(coep, 'COEP college must exist');

    const geo2km = await guest.request(`/rooms?college=${coep._id}&distance=2`);
    assert.equal(geo2km.status, 200);
    assert.match(geo2km.body, /km from college/);
    assert.match(geo2km.body, /Quiet Single Study Room near COEP Gate/);
    assert.doesNotMatch(geo2km.body, /Viman Nagar Studio Flat/);

    const girlsFilter = await guest.request('/rooms?gender=girls&maxRent=8000');
    assert.equal(girlsFilter.status, 200);
    assert.match(girlsFilter.body, /Prabhat Road Girls Triple Sharing Hostel/);
    assert.doesNotMatch(girlsFilter.body, /Quiet Single Study Room near COEP Gate/);

    // 6. Student RBAC & actions
    const student = new TestClient(baseUrl);
    const sLogin = await student.postForm('/auth/login', {
      email: 'aarav.student@studentstay.local',
      password: 'Student@123',
    });
    assert.equal(sLogin.status, 200);

    const studentForbiddenVendor = await student.request('/vendor/dashboard');
    assert.equal(studentForbiddenVendor.status, 403);

    const studentForbiddenAdmin = await student.request(ADMIN_PATH);
    assert.equal(studentForbiddenAdmin.status, 403);

    const defaultAdminHidden = await student.request('/admin');
    assert.equal(defaultAdminHidden.status, 404);

    // 7. Vendor upload rejection (non-image) + ownership + create/edit/delete
    const vendor1 = new TestClient(baseUrl);
    await vendor1.postForm('/auth/login', {
      email: 'rajesh.vendor@studentstay.local',
      password: 'Vendor@123',
    });

    // Vendor 1 cannot edit Vendor 2's room
    const vendor2 = await User.findOne({ email: 'sunita.vendor@studentstay.local' }).lean();
    const vendor2Room = await Room.findOne({ vendor: vendor2._id }).lean();
    const forbiddenEdit = await vendor1.request(`/vendor/rooms/${vendor2Room._id}/edit`);
    assert.equal(forbiddenEdit.status, 403);

    // Reject non-image upload
    const uploadsBefore = fs.readdirSync(path.join(__dirname, '..', 'uploads'));
    const badForm = new FormData();
    badForm.append('_csrf', await vendor1.getCsrf('/vendor/rooms/new'));
    badForm.append('title', 'Invalid File Test Room');
    badForm.append('description', 'Testing that non-image uploads are rejected cleanly.');
    badForm.append('rent', '6000');
    badForm.append('deposit', '6000');
    badForm.append('roomType', 'single');
    badForm.append('gender', 'boys');
    badForm.append('address', 'Test Lane');
    badForm.append('city', 'Pune');
    badForm.append('lat', '18.529');
    badForm.append('lng', '73.856');
    badForm.append('photos', new Blob(['hello text'], { type: 'text/plain' }), 'bad.txt');

    const badUploadRes = await vendor1.request('/vendor/rooms', {
      method: 'POST',
      body: badForm,
    });
    assert.equal(badUploadRes.status, 400);
    assert.match(badUploadRes.body, /JPG, PNG, and WebP/i);

    // Create valid room with PNG upload
    const validForm = new FormData();
    validForm.append('_csrf', await vendor1.getCsrf('/vendor/rooms/new'));
    validForm.append('title', 'Automated Test Room Near COEP');
    validForm.append('description', 'A clean test room with desk, Wi-Fi, and verified water supply.');
    validForm.append('rent', '7200');
    validForm.append('deposit', '7200');
    validForm.append('roomType', 'single');
    validForm.append('gender', 'boys');
    validForm.append('amenities', 'Wi-Fi');
    validForm.append('address', 'Test Street, Shivajinagar');
    validForm.append('city', 'Pune');
    validForm.append('lat', '18.5295');
    validForm.append('lng', '73.8560');
    validForm.append('isAvailable', 'true');
    validForm.append('photos', new Blob([TINY_PNG], { type: 'image/png' }), 'room.png');

    const createRes = await vendor1.request('/vendor/rooms', {
      method: 'POST',
      body: validForm,
    });
    assert.equal(createRes.status, 200);
    assert.match(createRes.body, /Automated Test Room Near COEP/);

    const createdRoom = await Room.findOne({ title: 'Automated Test Room Near COEP' });
    assert.ok(createdRoom);
    assert.equal(createdRoom.status, 'pending');
    assert.equal(createdRoom.photos.length, 1);

    // Pending room must not appear in public search
    const publicBeforeApprove = await guest.request('/rooms');
    assert.doesNotMatch(publicBeforeApprove.body, /Automated Test Room Near COEP/);

    // 8. Admin logs in with username & approves the test room -> becomes public
    const admin = new TestClient(baseUrl);
    await admin.postForm('/auth/login', {
      email: process.env.ADMIN_USERNAME || 'PratikKUmar',
      password: process.env.ADMIN_PASSWORD || 'Pratik1021',
    });

    const approveRes = await admin.postForm(
      `${ADMIN_PATH}/rooms/${createdRoom._id}?_method=PATCH`,
      { action: 'approve' },
      ADMIN_PATH
    );
    assert.equal(approveRes.status, 200);

    const publicAfterApprove = await guest.request('/rooms');
    assert.match(publicAfterApprove.body, /Automated Test Room Near COEP/);

    // 9. Student wishlist + enquiry -> Vendor marks visited -> Student posts review
    const wishlistRes = await student.postForm(
      `/rooms/${createdRoom._id}/wishlist`,
      {},
      `/rooms/${createdRoom._id}`
    );
    assert.equal(wishlistRes.status, 200);

    const enqRes = await student.postForm(
      `/rooms/${createdRoom._id}/enquiry`,
      { message: 'Hello, I would like to visit this room tomorrow afternoon.' },
      `/rooms/${createdRoom._id}`
    );
    assert.equal(enqRes.status, 200);

    const vendorEnqPage = await vendor1.request('/vendor/enquiries');
    assert.match(vendorEnqPage.body, /Automated Test Room Near COEP/);

    const enqDoc = await require('../models/Enquiry').findOne({ room: createdRoom._id });
    assert.ok(enqDoc);
    await vendor1.postForm(
      `/vendor/enquiries/${enqDoc._id}?_method=PATCH`,
      { status: 'visited' },
      '/vendor/enquiries'
    );

    const revRes = await student.postForm(
      `/rooms/${createdRoom._id}/reviews`,
      { rating: '5', comment: 'Clean room and helpful landlord during the visit.' },
      `/rooms/${createdRoom._id}`
    );
    assert.equal(revRes.status, 200);
    assert.match(revRes.body, /Clean room and helpful landlord/);

    // 10. Vendor edit sends listing back to pending
    const editForm = new FormData();
    editForm.append('_csrf', await vendor1.getCsrf(`/vendor/rooms/${createdRoom._id}/edit`));
    editForm.append('title', 'Automated Test Room Updated');
    editForm.append('description', 'Updated clean test room with desk, Wi-Fi, and verified water supply.');
    editForm.append('rent', '7400');
    editForm.append('deposit', '7400');
    editForm.append('roomType', 'single');
    editForm.append('gender', 'boys');
    editForm.append('amenities', 'Wi-Fi');
    editForm.append('address', 'Test Street, Shivajinagar');
    editForm.append('city', 'Pune');
    editForm.append('lat', '18.5295');
    editForm.append('lng', '73.8560');
    editForm.append('isAvailable', 'true');

    const editRes = await vendor1.request(`/vendor/rooms/${createdRoom._id}?_method=PUT`, {
      method: 'POST',
      body: editForm,
    });
    assert.equal(editRes.status, 200);
    const editedDoc = await Room.findById(createdRoom._id).lean();
    assert.equal(editedDoc.status, 'pending');

    // 11. Admin rejects room with reason
    const rejectRes = await admin.postForm(
      `${ADMIN_PATH}/rooms/${createdRoom._id}?_method=PATCH`,
      { action: 'reject', rejectReason: 'Incomplete house rules' },
      ADMIN_PATH
    );
    assert.equal(rejectRes.status, 200);
    const rejectedDoc = await Room.findById(createdRoom._id).lean();
    assert.equal(rejectedDoc.status, 'rejected');
    assert.equal(rejectedDoc.rejectReason, 'Incomplete house rules');

    // 12. Vendor deletes test room -> uploaded file removed cleanly
    const delRes = await vendor1.postForm(
      `/vendor/rooms/${createdRoom._id}?_method=DELETE`,
      {},
      '/vendor/dashboard'
    );
    assert.equal(delRes.status, 200);
    const uploadsAfter = fs.readdirSync(path.join(__dirname, '..', 'uploads'));
    assert.deepEqual(uploadsAfter, uploadsBefore);

    console.log('ALL TESTS PASSED (12/12 verification suites)');
  } finally {
    server.close();
    await conn.close();
  }
}

runTests()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('TEST FAILED:', err);
    process.exit(1);
  });
