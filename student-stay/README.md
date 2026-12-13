# Student Stay

A full-stack web application where college students search for rooms and PGs near their campus, and room owners (vendors) manage listings with photos and map pins.

**Developer:** Pratik Upadhyay

## Tech Stack

- **Front End:** HTML (EJS templates with `ejs-mate`), CSS, vanilla JavaScript
- **Server:** Node.js, Express 5 (MVC architecture)
- **Database:** MongoDB with Mongoose (`2dsphere` geospatial indexes)
- **Auth & Security:** `express-session`, `connect-mongo`, `bcrypt`, `helmet`, `express-rate-limit`, `csrf-sync`, `zod`
- **Uploads & Maps:** `multer` (local `/public/uploads` in development, Cloudinary in deployment), Leaflet + OpenStreetMap

## Quick Start

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and fill in your values:
   ```bash
   PORT=3000
   MONGO_URI=mongodb://127.0.0.1:27017/studentstay
   SESSION_SECRET=long-random-secret
   ADMIN_EMAIL=admin@studentstay.local
   ADMIN_PASSWORD=Admin@12345
   CLOUDINARY_URL=
   ```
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
