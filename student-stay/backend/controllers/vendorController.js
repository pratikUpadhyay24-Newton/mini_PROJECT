const Room = require('../models/Room');
const Enquiry = require('../models/Enquiry');
const Review = require('../models/Review');
const User = require('../models/User');
const { AppError } = require('../middleware/error');
const {
  AMENITIES_LIST,
  roomSchema,
  enquiryStatusSchema,
  formatZodErrors,
} = require('../middleware/validate');
const {
  persistUploadedPhotos,
  cleanupRequestFiles,
  deleteStoredPhotos,
} = require('../config/upload');

async function dashboard(req, res) {
  const [rooms, newEnquiryCount, totalEnquiryCount] = await Promise.all([
    Room.find({ vendor: req.user._id }).sort({ updatedAt: -1 }).lean(),
    Enquiry.countDocuments({ vendor: req.user._id, status: 'new' }),
    Enquiry.countDocuments({ vendor: req.user._id }),
  ]);

  const counts = {
    total: rooms.length,
    approved: rooms.filter((r) => r.status === 'approved').length,
    pending: rooms.filter((r) => r.status === 'pending').length,
    rejected: rooms.filter((r) => r.status === 'rejected').length,
    newEnquiries: newEnquiryCount,
    totalEnquiries: totalEnquiryCount,
  };

  res.render('vendor/dashboard', {
    title: 'Vendor Dashboard',
    rooms,
    counts,
  });
}

function showNewRoom(req, res) {
  res.render('vendor/room-form', {
    title: 'Add New Room',
    useMap: true,
    mode: 'create',
    room: null,
    amenitiesList: AMENITIES_LIST,
    formData: {
      isAvailable: true,
      lat: 18.5204,
      lng: 73.8567,
      amenities: [],
    },
  });
}

async function createRoom(req, res) {
  const parsed = roomSchema.safeParse(req.body);
  const files = req.files || [];

  const renderWithError = (errors) => {
    cleanupRequestFiles(files);
    return res.status(400).render('vendor/room-form', {
      title: 'Add New Room',
      useMap: true,
      mode: 'create',
      room: null,
      amenitiesList: AMENITIES_LIST,
      formData: {
        ...req.body,
        amenities: Array.isArray(req.body.amenities)
          ? req.body.amenities
          : req.body.amenities
            ? [req.body.amenities]
            : [],
      },
      errors,
    });
  };

  if (!parsed.success) {
    return renderWithError(formatZodErrors(parsed.error));
  }

  if (files.length < 1 || files.length > 8) {
    return renderWithError(['Please upload between 1 and 8 photos of the room.']);
  }

  const photos = await persistUploadedPhotos(files);
  const data = parsed.data;

  await Room.create({
    vendor: req.user._id,
    title: data.title,
    description: data.description,
    rent: data.rent,
    deposit: data.deposit,
    roomType: data.roomType,
    gender: data.gender,
    amenities: data.amenities,
    address: data.address,
    city: data.city,
    location: {
      type: 'Point',
      coordinates: [data.lng, data.lat],
    },
    photos,
    isAvailable: data.isAvailable,
    status: 'pending',
    rejectReason: '',
  });

  req.flash('success', 'Room submitted. It will be visible to students once approved by an admin.');
  return res.redirect('/vendor/dashboard');
}

function showEditRoom(req, res) {
  const room = req.room;
  res.render('vendor/room-form', {
    title: 'Edit Room Listing',
    useMap: true,
    mode: 'edit',
    room,
    amenitiesList: AMENITIES_LIST,
    formData: {
      title: room.title,
      description: room.description,
      rent: room.rent,
      deposit: room.deposit,
      roomType: room.roomType,
      gender: room.gender,
      amenities: room.amenities || [],
      address: room.address,
      city: room.city,
      lat: room.location.coordinates[1],
      lng: room.location.coordinates[0],
      isAvailable: room.isAvailable,
    },
  });
}

async function updateRoom(req, res) {
  const room = req.room;
  const files = req.files || [];
  const parsed = roomSchema.safeParse(req.body);

  const removeIdsRaw = req.body.removePhotos;
  const removeUrls = new Set(
    Array.isArray(removeIdsRaw)
      ? removeIdsRaw
      : removeIdsRaw
        ? [removeIdsRaw]
        : []
  );

  const keptPhotos = room.photos.filter((p) => !removeUrls.has(p.url));
  const removedPhotos = room.photos.filter((p) => removeUrls.has(p.url));
  const totalPhotosAfter = keptPhotos.length + files.length;

  const renderWithError = (errors) => {
    cleanupRequestFiles(files);
    return res.status(400).render('vendor/room-form', {
      title: 'Edit Room Listing',
      useMap: true,
      mode: 'edit',
      room,
      amenitiesList: AMENITIES_LIST,
      formData: {
        ...req.body,
        amenities: Array.isArray(req.body.amenities)
          ? req.body.amenities
          : req.body.amenities
            ? [req.body.amenities]
            : [],
      },
      errors,
    });
  };

  if (!parsed.success) {
    return renderWithError(formatZodErrors(parsed.error));
  }

  if (totalPhotosAfter < 1) {
    return renderWithError(['A room listing must keep at least 1 photo.']);
  }

  if (totalPhotosAfter > 8) {
    return renderWithError(['A room listing can have at most 8 photos in total.']);
  }

  const newPhotos = await persistUploadedPhotos(files);
  if (removedPhotos.length > 0) {
    await deleteStoredPhotos(removedPhotos);
  }

  const data = parsed.data;
  room.title = data.title;
  room.description = data.description;
  room.rent = data.rent;
  room.deposit = data.deposit;
  room.roomType = data.roomType;
  room.gender = data.gender;
  room.amenities = data.amenities;
  room.address = data.address;
  room.city = data.city;
  room.location = {
    type: 'Point',
    coordinates: [data.lng, data.lat],
  };
  room.photos = [...keptPhotos, ...newPhotos];
  room.isAvailable = data.isAvailable;
  // Edited listings return to pending moderation
  room.status = 'pending';
  room.rejectReason = '';

  await room.save();

  req.flash('success', 'Room updated and sent for admin review.');
  return res.redirect('/vendor/dashboard');
}

async function toggleAvailability(req, res) {
  const room = req.room;
  room.isAvailable = !room.isAvailable;
  await room.save();

  req.flash(
    'success',
    `Marked "${room.title}" as ${room.isAvailable ? 'available' : 'full'}.`
  );
  return res.redirect('/vendor/dashboard');
}

async function deleteRoom(req, res) {
  const room = req.room;
  await deleteStoredPhotos(room.photos);

  await Promise.all([
    Room.deleteOne({ _id: room._id }),
    Enquiry.deleteMany({ room: room._id }),
    Review.deleteMany({ room: room._id }),
    User.updateMany({ wishlist: room._id }, { $pull: { wishlist: room._id } }),
  ]);

  req.flash('success', 'Room listing and its photos have been deleted.');
  return res.redirect('/vendor/dashboard');
}

async function listEnquiries(req, res) {
  const statusFilter = ['new', 'contacted', 'visited', 'closed'].includes(req.query.status)
    ? req.query.status
    : 'all';

  const query = { vendor: req.user._id };
  if (statusFilter !== 'all') {
    query.status = statusFilter;
  }

  const enquiries = await Enquiry.find(query)
    .populate('room', 'title city rent')
    .populate('student', 'name email phone')
    .sort({ createdAt: -1 })
    .lean();

  res.render('vendor/enquiries', {
    title: 'Enquiry Inbox',
    enquiries,
    statusFilter,
  });
}

async function updateEnquiryStatus(req, res, next) {
  const enquiry = await Enquiry.findById(req.params.id);
  if (!enquiry) {
    return next(new AppError('Enquiry not found.', 404));
  }

  if (enquiry.vendor.toString() !== req.user._id.toString()) {
    return next(new AppError('You cannot update enquiries for another vendor.', 403));
  }

  const parsed = enquiryStatusSchema.safeParse(req.body);
  if (!parsed.success) {
    req.flash('error', 'Invalid enquiry status.');
    return res.redirect('/vendor/enquiries');
  }

  enquiry.status = parsed.data.status;
  await enquiry.save();

  req.flash('success', `Enquiry status updated to "${enquiry.status}".`);
  return res.redirect('/vendor/enquiries');
}

module.exports = {
  dashboard,
  showNewRoom,
  createRoom,
  showEditRoom,
  updateRoom,
  toggleAvailability,
  deleteRoom,
  listEnquiries,
  updateEnquiryStatus,
};
