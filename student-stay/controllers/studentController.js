const User = require('../models/User');
const College = require('../models/College');
const Room = require('../models/Room');
const Enquiry = require('../models/Enquiry');
const Review = require('../models/Review');
const { AppError } = require('../middleware/error');
const {
  studentProfileSchema,
  enquirySchema,
  reviewSchema,
  formatZodErrors,
} = require('../middleware/validate');

async function showProfile(req, res) {
  const colleges = await College.find().sort({ name: 1 }).lean();
  res.render('student/profile', {
    title: 'My Profile',
    colleges,
    formData: {
      name: req.user.name,
      phone: req.user.phone || '',
      collegeId: req.user.college ? req.user.college._id.toString() : '',
    },
  });
}

async function updateProfile(req, res) {
  const colleges = await College.find().sort({ name: 1 }).lean();
  const parsed = studentProfileSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).render('student/profile', {
      title: 'My Profile',
      colleges,
      formData: req.body,
      errors: formatZodErrors(parsed.error),
    });
  }

  const { name, phone, collegeId } = parsed.data;
  let validCollege = null;
  if (collegeId && /^[a-f\d]{24}$/i.test(collegeId)) {
    const exists = await College.exists({ _id: collegeId });
    if (exists) validCollege = collegeId;
  }

  await User.findByIdAndUpdate(req.user._id, {
    name,
    phone,
    college: validCollege,
  });

  req.flash('success', 'Profile updated.');
  return res.redirect('/student/profile');
}

async function listWishlist(req, res) {
  const user = await User.findById(req.user._id)
    .populate({
      path: 'wishlist',
      match: { status: 'approved' },
      populate: { path: 'vendor', select: 'name businessName' },
    })
    .lean();

  const rooms = (user && user.wishlist ? user.wishlist : []).filter(Boolean);

  res.render('student/wishlist', {
    title: 'Saved Rooms',
    rooms,
  });
}

async function toggleWishlist(req, res, next) {
  const room = await Room.findById(req.params.id).lean();
  if (!room || room.status !== 'approved') {
    return next(new AppError('Room listing not found.', 404));
  }

  const alreadySaved =
    Array.isArray(req.user.wishlist) &&
    req.user.wishlist.some((id) => id.toString() === room._id.toString());

  if (alreadySaved) {
    await User.findByIdAndUpdate(req.user._id, { $pull: { wishlist: room._id } });
    req.flash('success', 'Removed from saved rooms.');
  } else {
    await User.findByIdAndUpdate(req.user._id, { $addToSet: { wishlist: room._id } });
    req.flash('success', 'Saved to your wishlist.');
  }

  const referer = req.get('Referer');
  if (referer && referer.includes('/student/wishlist')) {
    return res.redirect('/student/wishlist');
  }
  return res.redirect(`/rooms/${room._id}`);
}

async function listEnquiries(req, res) {
  const enquiries = await Enquiry.find({ student: req.user._id })
    .populate('room', 'title city rent roomType photos status isAvailable')
    .populate('vendor', 'name businessName phone email')
    .sort({ createdAt: -1 })
    .lean();

  res.render('student/enquiries', {
    title: 'My Enquiries',
    enquiries,
  });
}

async function createEnquiry(req, res, next) {
  const room = await Room.findById(req.params.id).lean();
  if (!room || room.status !== 'approved') {
    return next(new AppError('Room listing not found.', 404));
  }

  if (!room.isAvailable) {
    req.flash('error', 'This room is currently marked as full.');
    return res.redirect(`/rooms/${room._id}`);
  }

  const parsed = enquirySchema.safeParse(req.body);
  if (!parsed.success) {
    req.flash('error', formatZodErrors(parsed.error).join(' '));
    return res.redirect(`/rooms/${room._id}`);
  }

  const activeEnquiry = await Enquiry.findOne({
    room: room._id,
    student: req.user._id,
    status: { $in: ['new', 'contacted'] },
  }).lean();

  if (activeEnquiry) {
    req.flash(
      'error',
      'You already have an active enquiry for this room. Check your enquiries page for updates.'
    );
    return res.redirect(`/rooms/${room._id}`);
  }

  await Enquiry.create({
    room: room._id,
    student: req.user._id,
    vendor: room.vendor,
    message: parsed.data.message,
    preferredVisitDate: parsed.data.preferredVisitDate
      ? new Date(parsed.data.preferredVisitDate)
      : null,
  });

  req.flash('success', 'Enquiry sent to the owner. They can reach you on your registered phone/email.');
  return res.redirect(`/rooms/${room._id}`);
}

async function createReview(req, res, next) {
  const room = await Room.findById(req.params.id);
  if (!room || room.status !== 'approved') {
    return next(new AppError('Room listing not found.', 404));
  }

  const visitedEnquiry = await Enquiry.findOne({
    room: room._id,
    student: req.user._id,
    status: 'visited',
  }).lean();

  if (!visitedEnquiry) {
    req.flash(
      'error',
      'You can leave a review after the room owner marks your visit enquiry as visited.'
    );
    return res.redirect(`/rooms/${room._id}`);
  }

  const existingReview = await Review.findOne({
    room: room._id,
    student: req.user._id,
  }).lean();

  if (existingReview) {
    req.flash('error', 'You have already reviewed this room.');
    return res.redirect(`/rooms/${room._id}`);
  }

  const parsed = reviewSchema.safeParse(req.body);
  if (!parsed.success) {
    req.flash('error', formatZodErrors(parsed.error).join(' '));
    return res.redirect(`/rooms/${room._id}`);
  }

  await Review.create({
    room: room._id,
    student: req.user._id,
    rating: parsed.data.rating,
    comment: parsed.data.comment,
  });

  const stats = await Review.aggregate([
    { $match: { room: room._id } },
    {
      $group: {
        _id: '$room',
        avgRating: { $avg: '$rating' },
        reviewCount: { $sum: 1 },
      },
    },
  ]);

  if (stats.length > 0) {
    room.avgRating = Math.round(stats[0].avgRating * 10) / 10;
    room.reviewCount = stats[0].reviewCount;
    await room.save();
  }

  req.flash('success', 'Thank you. Your review has been posted.');
  return res.redirect(`/rooms/${room._id}`);
}

module.exports = {
  showProfile,
  updateProfile,
  listWishlist,
  toggleWishlist,
  listEnquiries,
  createEnquiry,
  createReview,
};
