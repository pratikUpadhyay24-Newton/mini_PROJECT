const Room = require('../models/Room');
const User = require('../models/User');
const College = require('../models/College');
const { AppError } = require('../middleware/error');
const {
  collegeSchema,
  roomModerationSchema,
  formatZodErrors,
} = require('../middleware/validate');

function adminUrl(suffix = '') {
  const raw = (process.env.ADMIN_PATH || '/10215124/admin').trim();
  const normalized = raw.startsWith('/') ? raw : `/${raw}`;
  const base = normalized.replace(/\/+$/, '') || '/10215124/admin';
  return `${base}${suffix}`;
}

async function dashboard(req, res) {
  const roomStatus = ['pending', 'approved', 'rejected', 'all'].includes(req.query.status)
    ? req.query.status
    : 'pending';

  const roomQuery = roomStatus === 'all' ? {} : { status: roomStatus };

  const [rooms, users, colleges, counts] = await Promise.all([
    Room.find(roomQuery)
      .populate('vendor', 'name businessName email phone')
      .sort({ createdAt: -1 })
      .lean(),
    User.find({ role: { $ne: 'admin' } })
      .select('-passwordHash')
      .sort({ createdAt: -1 })
      .lean(),
    College.find().sort({ name: 1 }).lean(),
    Promise.all([
      Room.countDocuments({ status: 'pending' }),
      Room.countDocuments({ status: 'approved' }),
      Room.countDocuments({ status: 'rejected' }),
      User.countDocuments({ role: { $ne: 'admin' } }),
      College.countDocuments(),
    ]),
  ]);

  res.render('admin/dashboard', {
    title: 'Admin Moderation',
    useMap: true,
    roomStatus,
    rooms,
    users,
    colleges,
    counts: {
      pending: counts[0],
      approved: counts[1],
      rejected: counts[2],
      users: counts[3],
      colleges: counts[4],
    },
  });
}

async function moderateRoom(req, res, next) {
  const room = await Room.findById(req.params.id);
  if (!room) {
    return next(new AppError('Room listing not found.', 404));
  }

  const parsed = roomModerationSchema.safeParse(req.body);
  if (!parsed.success) {
    req.flash('error', formatZodErrors(parsed.error).join(' '));
    return res.redirect(adminUrl());
  }

  if (parsed.data.action === 'approve') {
    room.status = 'approved';
    room.rejectReason = '';
    await room.save();
    req.flash('success', `Approved "${room.title}".`);
  } else {
    room.status = 'rejected';
    room.rejectReason = parsed.data.rejectReason;
    await room.save();
    req.flash('success', `Rejected "${room.title}".`);
  }

  return res.redirect(adminUrl());
}

async function toggleBlockUser(req, res, next) {
  const user = await User.findById(req.params.id);
  if (!user) {
    return next(new AppError('User not found.', 404));
  }

  if (user.role === 'admin') {
    return next(new AppError('Administrator accounts cannot be blocked.', 403));
  }

  user.isBlocked = !user.isBlocked;
  await user.save();

  req.flash(
    'success',
    `${user.name} has been ${user.isBlocked ? 'blocked' : 'unblocked'}.`
  );
  return res.redirect(adminUrl('#users'));
}

async function createCollege(req, res) {
  const parsed = collegeSchema.safeParse(req.body);
  if (!parsed.success) {
    req.flash('error', formatZodErrors(parsed.error).join(' '));
    return res.redirect(adminUrl('#colleges'));
  }

  const { name, address, city, lat, lng } = parsed.data;
  await College.create({
    name,
    address,
    city,
    location: {
      type: 'Point',
      coordinates: [lng, lat],
    },
  });

  req.flash('success', `Added college "${name}".`);
  return res.redirect(adminUrl('#colleges'));
}

async function showEditCollege(req, res, next) {
  const college = await College.findById(req.params.id).lean();
  if (!college) {
    return next(new AppError('College not found.', 404));
  }

  res.render('admin/edit-college', {
    title: `Edit ${college.name}`,
    useMap: true,
    college,
    formData: {
      name: college.name,
      address: college.address,
      city: college.city,
      lat: college.location.coordinates[1],
      lng: college.location.coordinates[0],
    },
  });
}

async function updateCollege(req, res, next) {
  const college = await College.findById(req.params.id);
  if (!college) {
    return next(new AppError('College not found.', 404));
  }

  const parsed = collegeSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).render('admin/edit-college', {
      title: `Edit ${college.name}`,
      useMap: true,
      college,
      formData: req.body,
      errors: formatZodErrors(parsed.error),
    });
  }

  const { name, address, city, lat, lng } = parsed.data;
  college.name = name;
  college.address = address;
  college.city = city;
  college.location = {
    type: 'Point',
    coordinates: [lng, lat],
  };

  await college.save();

  req.flash('success', `Updated "${name}".`);
  return res.redirect(adminUrl('#colleges'));
}

module.exports = {
  dashboard,
  moderateRoom,
  toggleBlockUser,
  createCollege,
  showEditCollege,
  updateCollege,
};
