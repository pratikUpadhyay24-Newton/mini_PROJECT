const Room = require('../models/Room');
const College = require('../models/College');
const Review = require('../models/Review');
const Enquiry = require('../models/Enquiry');
const { AppError } = require('../middleware/error');
const { AMENITIES_LIST, roomSearchSchema } = require('../middleware/validate');

const PAGE_SIZE = 12;

async function home(req, res) {
  const [colleges, latestRooms, stats] = await Promise.all([
    College.find().sort({ name: 1 }).lean(),
    Room.find({ status: 'approved', isAvailable: true })
      .sort({ createdAt: -1 })
      .limit(6)
      .populate('vendor', 'name businessName')
      .lean(),
    Promise.all([
      Room.countDocuments({ status: 'approved', isAvailable: true }),
      College.countDocuments(),
    ]),
  ]);

  res.render('home/index', {
    title: 'Student Rooms Near Your College',
    colleges,
    latestRooms,
    roomCount: stats[0],
    collegeCount: stats[1],
  });
}

async function listRooms(req, res) {
  const colleges = await College.find().sort({ name: 1 }).lean();
  const parsed = roomSearchSchema.safeParse(req.query);

  const filters = parsed.success
    ? parsed.data
    : {
        college: '',
        distance: 5,
        minRent: undefined,
        maxRent: undefined,
        roomType: '',
        gender: '',
        amenities: [],
        sort: 'distance',
        page: 1,
      };

  const matchQuery = {
    status: 'approved',
    isAvailable: true,
  };

  if (filters.roomType) {
    matchQuery.roomType = filters.roomType;
  }
  if (filters.gender) {
    matchQuery.gender = filters.gender;
  }
  if (filters.amenities && filters.amenities.length > 0) {
    matchQuery.amenities = { $all: filters.amenities };
  }
  if (filters.minRent !== undefined || filters.maxRent !== undefined) {
    matchQuery.rent = {};
    if (filters.minRent !== undefined) matchQuery.rent.$gte = filters.minRent;
    if (filters.maxRent !== undefined) matchQuery.rent.$lte = filters.maxRent;
  }

  let selectedCollege = null;
  if (filters.college) {
    selectedCollege = await College.findById(filters.college).lean();
  }

  let rooms = [];
  let total = 0;
  const page = filters.page || 1;
  const skip = (page - 1) * PAGE_SIZE;

  if (selectedCollege) {
    const sortStage = (() => {
      if (filters.sort === 'rent_asc') return { $sort: { rent: 1, distance: 1 } };
      if (filters.sort === 'rent_desc') return { $sort: { rent: -1, distance: 1 } };
      if (filters.sort === 'newest') return { $sort: { createdAt: -1 } };
      return { $sort: { distance: 1 } };
    })();

    const geoNearStage = {
      $geoNear: {
        near: selectedCollege.location,
        distanceField: 'distance',
        maxDistance: filters.distance * 1000,
        spherical: true,
        query: matchQuery,
      },
    };

    const [aggResults, countResults] = await Promise.all([
      Room.aggregate([
        geoNearStage,
        sortStage,
        { $skip: skip },
        { $limit: PAGE_SIZE },
        {
          $lookup: {
            from: 'users',
            localField: 'vendor',
            foreignField: '_id',
            as: 'vendorInfo',
          },
        },
        {
          $addFields: {
            vendor: { $arrayElemAt: ['$vendorInfo', 0] },
          },
        },
        {
          $project: {
            vendorInfo: 0,
            'vendor.passwordHash': 0,
          },
        },
      ]),
      Room.aggregate([geoNearStage, { $count: 'total' }]),
    ]);

    rooms = aggResults;
    total = countResults.length > 0 ? countResults[0].total : 0;
  } else {
    const sortObj = (() => {
      if (filters.sort === 'rent_asc') return { rent: 1, createdAt: -1 };
      if (filters.sort === 'rent_desc') return { rent: -1, createdAt: -1 };
      return { createdAt: -1 };
    })();

    [rooms, total] = await Promise.all([
      Room.find(matchQuery)
        .sort(sortObj)
        .skip(skip)
        .limit(PAGE_SIZE)
        .populate('vendor', 'name businessName')
        .lean(),
      Room.countDocuments(matchQuery),
    ]);
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const wishlistIds = new Set(
    req.user && Array.isArray(req.user.wishlist)
      ? req.user.wishlist.map((id) => id.toString())
      : []
  );

  res.render('rooms/index', {
    title: selectedCollege
      ? `Rooms near ${selectedCollege.name}`
      : 'Browse Student Rooms',
    colleges,
    selectedCollege,
    rooms,
    filters,
    amenitiesList: AMENITIES_LIST,
    wishlistIds,
    pagination: {
      page,
      totalPages,
      total,
      pageSize: PAGE_SIZE,
    },
  });
}

async function showRoom(req, res, next) {
  const room = await Room.findById(req.params.id)
    .populate('vendor', 'name businessName phone email')
    .lean();

  if (!room) {
    return next(new AppError('Room listing not found.', 404));
  }

  const isOwner =
    req.user && room.vendor && room.vendor._id.toString() === req.user._id.toString();
  const isAdmin = req.user && req.user.role === 'admin';

  if (room.status !== 'approved' && !isOwner && !isAdmin) {
    return next(new AppError('This room listing is not publicly available.', 404));
  }

  const reviews = await Review.find({ room: room._id })
    .populate('student', 'name')
    .sort({ createdAt: -1 })
    .lean();

  let isWishlisted = false;
  let canReview = false;
  let hasReviewed = false;
  let studentEnquiry = null;

  if (req.user && req.user.role === 'student') {
    isWishlisted =
      Array.isArray(req.user.wishlist) &&
      req.user.wishlist.some((id) => id.toString() === room._id.toString());

    const [visitedEnquiry, existingReview, latestEnquiry] = await Promise.all([
      Enquiry.findOne({
        room: room._id,
        student: req.user._id,
        status: 'visited',
      }).lean(),
      Review.findOne({
        room: room._id,
        student: req.user._id,
      }).lean(),
      Enquiry.findOne({
        room: room._id,
        student: req.user._id,
      })
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    hasReviewed = Boolean(existingReview);
    canReview = Boolean(visitedEnquiry) && !hasReviewed;
    studentEnquiry = latestEnquiry;
  }

  res.render('rooms/show', {
    title: room.title,
    useMap: true,
    room,
    reviews,
    isWishlisted,
    canReview,
    hasReviewed,
    studentEnquiry,
    isOwner,
    isAdmin,
  });
}

module.exports = {
  home,
  listRooms,
  showRoom,
};
