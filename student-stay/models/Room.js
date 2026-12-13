const mongoose = require('mongoose');

const roomSchema = new mongoose.Schema(
  {
    vendor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 140,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2500,
    },
    rent: {
      type: Number,
      required: true,
      min: 500,
      max: 200000,
    },
    deposit: {
      type: Number,
      default: 0,
      min: 0,
      max: 500000,
    },
    roomType: {
      type: String,
      enum: ['single', 'double', 'triple', 'pg', 'flat'],
      required: true,
    },
    gender: {
      type: String,
      enum: ['boys', 'girls', 'any'],
      required: true,
    },
    amenities: {
      type: [String],
      default: [],
    },
    address: {
      type: String,
      required: true,
      trim: true,
      maxlength: 240,
    },
    city: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
        required: true,
      },
      coordinates: {
        type: [Number],
        required: true,
        validate: {
          validator(coords) {
            return (
              Array.isArray(coords) &&
              coords.length === 2 &&
              coords[0] >= -180 &&
              coords[0] <= 180 &&
              coords[1] >= -90 &&
              coords[1] <= 90
            );
          },
          message: 'Coordinates must be [longitude, latitude].',
        },
      },
    },
    photos: [
      {
        url: { type: String, required: true },
        publicId: { type: String, default: '' },
      },
    ],
    isAvailable: {
      type: Boolean,
      default: true,
    },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
      index: true,
    },
    rejectReason: {
      type: String,
      trim: true,
      default: '',
      maxlength: 400,
    },
    avgRating: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },
    reviewCount: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  { timestamps: true }
);

roomSchema.index({ location: '2dsphere' });

module.exports = mongoose.model('Room', roomSchema);
