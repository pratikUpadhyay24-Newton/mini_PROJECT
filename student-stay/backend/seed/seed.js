const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const bcrypt = require('bcrypt');
const connectDB = require('../config/db');
const User = require('../models/User');
const College = require('../models/College');
const Room = require('../models/Room');
const Enquiry = require('../models/Enquiry');
const Review = require('../models/Review');

async function seed() {
  await connectDB();
  console.log('Connected to MongoDB for seeding...');

  await Promise.all([
    Review.deleteMany({}),
    Enquiry.deleteMany({}),
    Room.deleteMany({}),
    College.deleteMany({}),
    User.deleteMany({}),
  ]);

  const adminUsername = (process.env.ADMIN_USERNAME || 'PratikKUmar').trim();
  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@studentstay.local').toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || 'Pratik1021';

  const [adminHash, vendorHash, studentHash] = await Promise.all([
    bcrypt.hash(adminPassword, 12),
    bcrypt.hash('Vendor@123', 12),
    bcrypt.hash('Student@123', 12),
  ]);

  const colleges = await College.insertMany([
    {
      name: 'COEP Technological University',
      address: 'Wellesley Rd, Shivajinagar',
      city: 'Pune',
      location: { type: 'Point', coordinates: [73.8565, 18.5293] },
    },
    {
      name: 'Fergusson College',
      address: 'Fergusson College Rd, Shivajinagar',
      city: 'Pune',
      location: { type: 'Point', coordinates: [73.8389, 18.5226] },
    },
    {
      name: 'Savitribai Phule Pune University',
      address: 'Ganeshkhind Rd',
      city: 'Pune',
      location: { type: 'Point', coordinates: [73.8253, 18.5529] },
    },
    {
      name: 'MIT World Peace University',
      address: 'Paud Rd, Kothrud',
      city: 'Pune',
      location: { type: 'Point', coordinates: [73.8143, 18.5180] },
    },
  ]);

  const [admin, vendor1, vendor2, student] = await User.insertMany([
    {
      name: 'Platform Admin',
      username: adminUsername.toLowerCase(),
      email: adminEmail,
      phone: '9800000001',
      passwordHash: adminHash,
      role: 'admin',
    },
    {
      name: 'Rajesh Kulkarni',
      email: 'rajesh.vendor@studentstay.local',
      phone: '9822011223',
      passwordHash: vendorHash,
      role: 'vendor',
      businessName: 'Kulkarni Student Homes',
    },
    {
      name: 'Sunita Deshmukh',
      email: 'sunita.vendor@studentstay.local',
      phone: '9822044556',
      passwordHash: vendorHash,
      role: 'vendor',
      businessName: 'Sahyadri Girls & Boys PG',
    },
    {
      name: 'Aarav Joshi',
      email: 'aarav.student@studentstay.local',
      phone: '9890012345',
      passwordHash: studentHash,
      role: 'student',
      college: colleges[0]._id,
    },
  ]);

  const sampleRoomsData = [
    {
      vendor: vendor1._id,
      title: 'Quiet Single Study Room near COEP Gate',
      description:
        'Independent furnished room on the second floor with a study table, wooden bed, cupboard, and 24-hour water supply. 6-minute walk from COEP main gate. No brokerage; electricity charged by sub-meter.',
      rent: 7500,
      deposit: 10000,
      roomType: 'single',
      gender: 'boys',
      amenities: ['Wi-Fi', 'Study Table', 'Cupboard', '24x7 Water', 'Power Backup'],
      address: 'Lane 2, Shivajinagar',
      city: 'Pune',
      location: { type: 'Point', coordinates: [73.8520, 18.5270] },
      photos: [{ url: '/images/samples/room-1.svg' }, { url: '/images/samples/room-3.svg' }],
      isAvailable: true,
      status: 'approved',
      avgRating: 4.5,
      reviewCount: 1,
    },
    {
      vendor: vendor2._id,
      title: 'Twin Sharing PG off FC Road with Mess',
      description:
        'Clean double-sharing room for girls near Fergusson College Road. Includes morning tea, breakfast, and evening tiffin. Wardens live on the ground floor with CCTV at entrance.',
      rent: 8200,
      deposit: 8000,
      roomType: 'pg',
      gender: 'girls',
      amenities: ['Wi-Fi', 'Food / Mess', 'Attached Bath', 'CCTV', '24x7 Water', 'Laundry'],
      address: 'Bhandarkar Road, Deccan',
      city: 'Pune',
      location: { type: 'Point', coordinates: [73.8440, 18.5240] },
      photos: [{ url: '/images/samples/room-2.svg' }, { url: '/images/samples/room-5.svg' }],
      isAvailable: true,
      status: 'approved',
      avgRating: 5.0,
      reviewCount: 1,
    },
    {
      vendor: vendor1._id,
      title: 'Model Colony Double Sharing Student Room',
      description:
        'Spacious ventilated double room with separate study desks and balconies. Peaceful residential lane close to buses and mess joints.',
      rent: 6200,
      deposit: 8000,
      roomType: 'double',
      gender: 'boys',
      amenities: ['Wi-Fi', 'Study Table', 'Cupboard', 'Parking', '24x7 Water'],
      address: 'Model Colony, Shivajinagar',
      city: 'Pune',
      location: { type: 'Point', coordinates: [73.8490, 18.5345] },
      photos: [{ url: '/images/samples/room-2.svg' }],
      isAvailable: true,
      status: 'approved',
    },
    {
      vendor: vendor2._id,
      title: 'Prabhat Road Girls Triple Sharing Hostel',
      description:
        'Budget-friendly triple sharing room 500 metres from Fergusson College. Includes daily housekeeping, drinking water purifier, and study hall access.',
      rent: 5400,
      deposit: 5000,
      roomType: 'triple',
      gender: 'girls',
      amenities: ['Wi-Fi', 'Food / Mess', 'CCTV', '24x7 Water', 'Power Backup'],
      address: 'Lane 7, Prabhat Road',
      city: 'Pune',
      location: { type: 'Point', coordinates: [73.8415, 18.5185] },
      photos: [{ url: '/images/samples/room-5.svg' }],
      isAvailable: true,
      status: 'approved',
    },
    {
      vendor: vendor1._id,
      title: '1RK Semi-Furnished Flat near University Circle',
      description:
        'Private 1RK student flat with kitchen platform, attached bathroom, and two-wheeler parking. Suitable for 1 or 2 senior students or postgrads at SPPU.',
      rent: 11500,
      deposit: 20000,
      roomType: 'flat',
      gender: 'any',
      amenities: ['Attached Bath', '24x7 Water', 'Parking', 'Cupboard'],
      address: 'Ganeshkhind Road, near University Gate',
      city: 'Pune',
      location: { type: 'Point', coordinates: [73.8285, 18.5505] },
      photos: [{ url: '/images/samples/room-4.svg' }, { url: '/images/samples/room-3.svg' }],
      isAvailable: true,
      status: 'approved',
    },
    {
      vendor: vendor2._id,
      title: 'Kothrud AC Single Room near MIT Gate',
      description:
        'Air-conditioned single occupancy room just 300 metres from MIT-WPU Paud Road campus. Quiet study environment with high-speed broadband.',
      rent: 10500,
      deposit: 12000,
      roomType: 'single',
      gender: 'boys',
      amenities: ['Wi-Fi', 'AC', 'Attached Bath', 'Study Table', 'CCTV', 'Power Backup'],
      address: 'Rambaug Colony, Kothrud',
      city: 'Pune',
      location: { type: 'Point', coordinates: [73.8165, 18.5165] },
      photos: [{ url: '/images/samples/room-3.svg' }],
      isAvailable: true,
      status: 'approved',
    },
    {
      vendor: vendor2._id,
      title: 'Ideal Colony Girls PG with Laundry',
      description:
        'Well-maintained girls PG near Ideal Colony metro station. Two meals on weekdays, three meals on weekends, and washing machine access included.',
      rent: 7800,
      deposit: 7800,
      roomType: 'pg',
      gender: 'girls',
      amenities: ['Wi-Fi', 'Food / Mess', 'Laundry', 'CCTV', '24x7 Water'],
      address: 'Ideal Colony, Paud Road, Kothrud',
      city: 'Pune',
      location: { type: 'Point', coordinates: [73.8105, 18.5210] },
      photos: [{ url: '/images/samples/room-5.svg' }, { url: '/images/samples/room-2.svg' }],
      isAvailable: true,
      status: 'approved',
    },
    {
      vendor: vendor1._id,
      title: 'Aundh Furnished Double Room with Cooler',
      description:
        'Bright second-floor room in Aundh with desert cooler, study chairs, and wardrobe. Direct bus route to Pune University.',
      rent: 6800,
      deposit: 10000,
      roomType: 'double',
      gender: 'any',
      amenities: ['Wi-Fi', 'Cooler', 'Study Table', 'Cupboard', 'Parking'],
      address: 'ITI Road, Aundh',
      city: 'Pune',
      location: { type: 'Point', coordinates: [73.8090, 18.5620] },
      photos: [{ url: '/images/samples/room-1.svg' }],
      isAvailable: true,
      status: 'approved',
    },
    {
      vendor: vendor1._id,
      title: 'Viman Nagar Studio Flat for Students',
      description:
        'Independent studio apartment with induction counter, fridge shelf, and attached washroom. Ideal for students preferring private accommodation.',
      rent: 13000,
      deposit: 22000,
      roomType: 'flat',
      gender: 'any',
      amenities: ['Wi-Fi', 'AC', 'Attached Bath', 'Laundry', 'Power Backup', 'Parking'],
      address: 'Datta Mandir Chowk, Viman Nagar',
      city: 'Pune',
      location: { type: 'Point', coordinates: [73.9143, 18.5679] },
      photos: [{ url: '/images/samples/room-4.svg' }],
      isAvailable: true,
      status: 'approved',
    },
    {
      vendor: vendor2._id,
      title: 'Hadapsar Affordable Triple Sharing PG',
      description:
        'Clean triple-sharing accommodation with homemade tiffin service, lockers for each student, and 24-hour security guard.',
      rent: 4800,
      deposit: 4800,
      roomType: 'triple',
      gender: 'boys',
      amenities: ['Food / Mess', 'Cupboard', 'CCTV', '24x7 Water'],
      address: 'Magarpatta Road, Hadapsar',
      city: 'Pune',
      location: { type: 'Point', coordinates: [73.9259, 18.5089] },
      photos: [{ url: '/images/samples/room-5.svg' }],
      isAvailable: true,
      status: 'approved',
    },
  ];

  const rooms = await Room.insertMany(sampleRoomsData);

  // Add a sample visited enquiry and verified reviews so ratings and workflows are immediately visible
  await Enquiry.create({
    room: rooms[0]._id,
    student: student._id,
    vendor: vendor1._id,
    message: 'Hi, I am a first-year student at COEP and would like to inspect the room this Saturday.',
    preferredVisitDate: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
    status: 'visited',
  });

  await Review.insertMany([
    {
      room: rooms[0]._id,
      student: student._id,
      rating: 4,
      comment: 'Very close to COEP gate and quiet for studying. Water pressure is good throughout the day.',
    },
  ]);

  // Recalculate rooms[0] rating from seeded review
  rooms[0].avgRating = 4;
  rooms[0].reviewCount = 1;
  await rooms[0].save();

  // Also reset rooms[1] reviewCount to 0 since it has no Review doc yet
  rooms[1].avgRating = 0;
  rooms[1].reviewCount = 0;
  await rooms[1].save();

  console.log('Seed complete:');
  console.log(`  Admin:   ${adminUsername} (${admin.email}) / ${adminPassword}`);
  console.log(`  Vendors: ${vendor1.email}, ${vendor2.email} / Vendor@123`);
  console.log(`  Student: ${student.email} / Student@123`);
  console.log(`  Colleges: ${colleges.length}, Rooms: ${rooms.length}`);
  process.exit(0);
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
