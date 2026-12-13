# Student Stay: Development Plan

A website where students find rooms near their college and vendors (room owners) list rooms with photos and details. This document is the complete build specification for an AI coding agent or developer.

## 1. Instructions for the coding agent

- Build phase by phase (section 10). After each phase, run the app, test it, fix errors, then continue.
- Use only the stack in section 2. No React, Angular, TypeScript or other front-end framework.
- Write real working code: no placeholder pages or fake buttons.
- Use MVC structure, async/await and a central error handler. Keep secrets in .env.

## 2. Tech stack

| Layer | Choice |
|---|---|
| Front end | HTML (EJS templates), CSS, vanilla JavaScript |
| Server | Node.js (current LTS), Express 5 |
| Database | MongoDB with Mongoose (local or Atlas) |
| Login | express-session, connect-mongo, bcrypt |
| Uploads | multer; files in /public/uploads for development, Cloudinary for deployment |
| Maps | Leaflet with OpenStreetMap tiles (no API key; show attribution) |
| Security | helmet, express-rate-limit, csrf-sync, zod validation |
| Other | dotenv, method-override, connect-flash, ejs-mate, nodemon |

## 3. User roles and features

### Student

- Register, log in, log out, edit profile, choose college.
- Search rooms by college and distance (1, 2, 5, 10 km); filter by rent, room type, gender preference and amenities; sort by distance or rent.
- View room details, photo gallery and map; save to wishlist; send an enquiry; review a room after the vendor marks the enquiry as visited (one review per room).

### Vendor

- Register with name, email, phone and business name; log in.
- Add, edit and delete own rooms; upload 1-8 photos; set location by clicking on a map; mark available or full.
- Dashboard with own listings and their approval status; inbox of enquiries with statuses new, contacted, visited, closed.

### Admin (added so fake listings can be stopped)

- Created by a seed script only, never by public registration.
- Approve or reject listings with a reason, block users, add and edit colleges.

## 4. Pages and routes

| Method and route | Purpose | Access |
|---|---|---|
| GET / | Home: college search box, latest rooms | Public |
| GET, POST /auth/register, /auth/login; POST /auth/logout | Accounts; register chooses student or vendor | Public / logged in |
| GET /rooms | Search results with filters and pagination | Public |
| GET /rooms/:id | Room details, gallery, map, reviews | Public (approved rooms) |
| POST /rooms/:id/wishlist, /enquiry, /reviews | Save, enquire, review | Student |
| GET, POST /student/profile; GET /student/wishlist, /student/enquiries | Student area | Student |
| GET /vendor/dashboard, /vendor/rooms/new, /vendor/rooms/:id/edit | Vendor screens | Vendor (owner) |
| POST /vendor/rooms; PUT, DELETE /vendor/rooms/:id | Create, update, delete | Vendor (owner) |
| GET /vendor/enquiries; PATCH /vendor/enquiries/:id | Enquiry inbox and status | Vendor (owner) |
| GET /admin; PATCH /admin/rooms/:id, /admin/users/:id; POST, PUT /admin/colleges | Moderation | Admin |

## 5. Database models

```
User      { name, email (unique, lowercase), phone, passwordHash,
            role: student|vendor|admin, college -> College,
            businessName, wishlist: [Room], isBlocked, timestamps }
College   { name, address, city,
            location: { type:"Point", coordinates:[lng, lat] } }
Room      { vendor -> User, title, description, rent, deposit,
            roomType: single|double|triple|pg|flat,
            gender: boys|girls|any, amenities: [String],
            address, city, location: { type:"Point", coordinates:[lng,lat] },
            photos: [{ url, publicId }], isAvailable,
            status: pending|approved|rejected, rejectReason,
            avgRating, reviewCount, timestamps }
Enquiry   { room, student, vendor, message, preferredVisitDate,
            status: new|contacted|visited|closed, timestamps }
Review    { room, student, rating 1-5, comment, timestamps }
Indexes:  Room.location 2dsphere; College.location 2dsphere;
          Review {room, student} unique
```

## 6. Nearby search logic

Each college and room stores a map point. When a student picks a college, use its coordinates in an aggregation. $geoNear must be the first stage, and coordinates are always [longitude, latitude].

```
Room.aggregate([
  { $geoNear: {
      near: college.location,
      distanceField: "distance",          // metres
      maxDistance: km * 1000,
      spherical: true,
      query: { status: "approved", isAvailable: true, ...filters }
  }},
  { $skip: (page - 1) * 12 }, { $limit: 12 }
])
```

Show distance as "1.2 km from college" (straight-line distance, not road distance).

## 7. Folder structure

```
student-stay/
  app.js  server.js  package.json  .env.example  README.md
  config/       db.js  upload.js
  models/       User.js College.js Room.js Enquiry.js Review.js
  controllers/  auth, room, student, vendor, admin
  routes/       one file per controller
  middleware/   auth.js  role.js  owner.js  validate.js  error.js
  views/        layouts/ partials/ home/ auth/ rooms/
                student/ vendor/ admin/ errors/
  public/       css/  js/  images/  uploads/
  seed/         seed.js
```

## 8. Security and validation rules

- Hash passwords with bcrypt (12 rounds). Regenerate the session on login. Cookies: httpOnly, sameSite=lax, secure in production.
- Check role AND ownership on the server for every protected action. Accept only student or vendor at registration.
- CSRF token on every state-changing form. For multipart forms, run multer before the CSRF check.
- Photos: JPG, PNG or WebP only, 2 MB each, at most 8, random filenames. Delete files when a room or photo is removed, or when validation fails.
- Validate all input with zod, including query filters, so objects cannot be injected into MongoDB queries.
- Rate-limit login, registration and enquiries. Configure helmet CSP to allow the map tiles and Leaflet files.
- Escape output with `<%= %>`. An edit by a vendor sends the listing back to pending.

## 9. Design

- Mobile-first and responsive with CSS Grid and Flexbox. One stylesheet with color variables.
- Colors: primary #1f4e79, accent #f59e0b, background #f8fafc. Font: system sans-serif.
- Room card: photo, title, rent per month, distance, type, gender tag, rating.
- Home: large college search, "How it works", latest rooms. Include empty states, flash messages, 404 and 500 pages.
- JavaScript: photo gallery, image preview before upload, map pin picker, mobile menu, delete confirmation.

## 10. Build phases

| Phase | Work | Done when |
|---|---|---|
| 1. Setup | Project, packages, MongoDB, layout, error handling | Home page runs without errors |
| 2. Accounts | Register, login, logout, sessions, roles | Each role reaches only its own pages |
| 3. Colleges | College model, admin seed, college management | Colleges appear in the search box |
| 4. Vendor rooms | CRUD, photo upload, map picker | Vendor adds a room with photos; it shows as pending |
| 5. Approval | Admin approve and reject | Only approved rooms are public |
| 6. Search | Geo search, filters, sort, pagination, detail page | A 2 km search excludes farther rooms |
| 7. Student actions | Wishlist, enquiry, reviews, inbox | Enquiry reaches the correct vendor |
| 8. Finish | Security, responsive polish, tests, README | Section 11 checklist passes |

## 11. Testing checklist

- Duplicate email and wrong password show clear messages.
- A student cannot open vendor or admin URLs; a vendor cannot edit another vendor's room.
- Large or non-image files are rejected.
- Distance, rent and gender filters return correct results.
- Pages work at 360 px width and on desktop.

## 12. Setup and deployment

```
.env
  PORT=3000
  MONGO_URI=mongodb://127.0.0.1:27017/studentstay
  SESSION_SECRET=long-random-string
  ADMIN_EMAIL=          ADMIN_PASSWORD=
  CLOUDINARY_URL=       (deployment only)

Commands: npm install  |  npm run seed  |  npm run dev
```

Seed script: one admin, 3-5 colleges, 2 vendors, 10 sample rooms with placeholder images. College coordinates must be checked against a real map. Deploy on a Node host such as Render, with MongoDB Atlas and Cloudinary.

## 13. Later versions (do not build now)

Online booking and payment, chat, email or OTP verification, roommate finder, Hindi language option.
