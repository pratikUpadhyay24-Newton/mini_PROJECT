# Student Stay

A full-stack web application where college students search for rooms and PGs near their campus, and room owners (vendors) manage listings with photos and map pins.

**Developer:** Pratik Upadhyay

## Project Structure

```
student-stay/
├── admin/               # Admin moderation views & assets
│   ├── public/
│   ├── views/           # dashboard.ejs, edit-college.ejs
│   ├── .gitignore
│   ├── package.json
│   └── README.md
├── backend/             # Express 5 server, MongoDB models, uploads & tests
│   ├── config/          # MongoDB connection, CSRF, Multer/Cloudinary uploads
│   ├── controllers/     # Route handlers (auth, room, student, vendor, admin)
│   ├── middleware/      # Auth, role, ownership, Zod validation, error handling
│   ├── models/          # Mongoose schemas (User, College, Room, Enquiry, Review)
│   ├── routes/          # Express routers
│   ├── seed/            # Database seed script
│   ├── tests/           # Integration test suite
│   ├── uploads/         # Local room photo uploads
│   ├── .env.example
│   ├── .gitignore
│   ├── app.js
│   ├── package.json
│   └── server.js
└── frontend/            # Student & Vendor views and public assets
    ├── public/          # CSS, vanilla JS, sample room images
    ├── views/           # EJS layouts, partials, and page templates
    ├── .gitignore
    ├── package.json
    └── README.md
```

## Quick Start

1. Move into `backend/` and install dependencies:
   ```bash
   cd backend
   npm install
   ```
2. Copy `.env.example` to `.env` and fill in your values.
3. Seed sample colleges, users, and 10 rooms:
   ```bash
   npm run seed
   ```
4. Start the server:
   ```bash
   npm run dev
   ```
5. Open `http://localhost:3000`.

## Seeded Accounts

- **Admin (`/10215124/admin`):** `PratikKUmar` / `Pratik1021` (configured via `.env`)
- **Vendor 1:** `rajesh.vendor@studentstay.local` / `Vendor@123`
- **Vendor 2:** `sunita.vendor@studentstay.local` / `Vendor@123`
- **Student:** `aarav.student@studentstay.local` / `Student@123`
