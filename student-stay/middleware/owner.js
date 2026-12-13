const Room = require('../models/Room');
const { AppError } = require('./error');

async function requireRoomOwner(req, res, next) {
  const room = await Room.findById(req.params.id);
  if (!room) {
    return next(new AppError('Room listing not found.', 404));
  }

  if (room.vendor.toString() !== req.user._id.toString()) {
    return next(new AppError('You can only manage your own room listings.', 403));
  }

  req.room = room;
  return next();
}

module.exports = { requireRoomOwner };
