const { z } = require('zod');

const AMENITIES_LIST = [
  'Wi-Fi',
  'Food / Mess',
  'AC',
  'Cooler',
  'Attached Bath',
  'Laundry',
  'Study Table',
  'Cupboard',
  'CCTV',
  '24x7 Water',
  'Power Backup',
  'Parking',
];

const registerSchema = z
  .object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(100),
    email: z.string().trim().email('Enter a valid email address.').max(160).toLowerCase(),
    phone: z
      .string()
      .trim()
      .regex(/^[0-9+\-\s]{7,20}$/, 'Enter a valid phone number.'),
    password: z
      .string()
      .min(6, 'Password must be at least 6 characters.')
      .max(128),
    role: z.enum(['student', 'vendor'], {
      errorMap: () => ({ message: 'Account type must be student or vendor.' }),
    }),
    businessName: z.string().trim().max(120).optional().default(''),
    collegeId: z.string().trim().optional().default(''),
  })
  .superRefine((data, ctx) => {
    if (data.role === 'vendor' && data.businessName.length < 2) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['businessName'],
        message: 'Business or hostel name is required for vendors.',
      });
    }
  });

const loginSchema = z.object({
  email: z.string().trim().min(1, 'Email or username is required.').max(160).toLowerCase(),
  password: z.string().min(1, 'Password is required.'),
});

const studentProfileSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(100),
  phone: z
    .string()
    .trim()
    .regex(/^[0-9+\-\s]{7,20}$/, 'Enter a valid phone number.'),
  collegeId: z.string().trim().optional().default(''),
});

const roomSchema = z.object({
  title: z.string().trim().min(5, 'Title must be at least 5 characters.').max(140),
  description: z
    .string()
    .trim()
    .min(20, 'Description should be at least 20 characters.')
    .max(2500),
  rent: z.coerce
    .number({ invalid_type_error: 'Monthly rent must be a number.' })
    .int()
    .min(500, 'Rent must be at least ₹500.')
    .max(200000, 'Rent seems too high.'),
  deposit: z.coerce
    .number({ invalid_type_error: 'Deposit must be a number.' })
    .int()
    .min(0, 'Deposit cannot be negative.')
    .max(500000)
    .default(0),
  roomType: z.enum(['single', 'double', 'triple', 'pg', 'flat'], {
    errorMap: () => ({ message: 'Select a valid room type.' }),
  }),
  gender: z.enum(['boys', 'girls', 'any'], {
    errorMap: () => ({ message: 'Select a valid gender preference.' }),
  }),
  amenities: z
    .union([z.string(), z.array(z.string())])
    .optional()
    .transform((val) => {
      if (!val) return [];
      const arr = Array.isArray(val) ? val : [val];
      return arr.filter((item) => AMENITIES_LIST.includes(item));
    }),
  address: z.string().trim().min(5, 'Address is required.').max(240),
  city: z.string().trim().min(2, 'City is required.').max(80),
  lat: z.coerce
    .number({ invalid_type_error: 'Pick a location on the map.' })
    .min(-90)
    .max(90),
  lng: z.coerce
    .number({ invalid_type_error: 'Pick a location on the map.' })
    .min(-180)
    .max(180),
  isAvailable: z
    .union([z.literal('true'), z.literal('false'), z.literal('on'), z.boolean()])
    .optional()
    .transform((val) => val === true || val === 'true' || val === 'on'),
});

const roomSearchSchema = z.object({
  college: z.string().trim().regex(/^[a-f\d]{24}$/i).optional().or(z.literal('')),
  distance: z.coerce.number().refine((v) => [1, 2, 5, 10].includes(v)).optional().default(5),
  minRent: z.coerce.number().int().min(0).max(200000).optional(),
  maxRent: z.coerce.number().int().min(0).max(200000).optional(),
  roomType: z.enum(['single', 'double', 'triple', 'pg', 'flat', '']).optional().default(''),
  gender: z.enum(['boys', 'girls', 'any', '']).optional().default(''),
  amenities: z
    .union([z.string(), z.array(z.string())])
    .optional()
    .transform((val) => {
      if (!val) return [];
      const arr = Array.isArray(val) ? val : [val];
      return arr.filter((item) => AMENITIES_LIST.includes(item));
    }),
  sort: z.enum(['distance', 'rent_asc', 'rent_desc', 'newest']).optional().default('distance'),
  page: z.coerce.number().int().min(1).max(200).optional().default(1),
});

const enquirySchema = z.object({
  message: z
    .string()
    .trim()
    .min(10, 'Write a brief message (at least 10 characters).')
    .max(1000),
  preferredVisitDate: z
    .string()
    .trim()
    .optional()
    .default('')
    .refine(
      (val) => !val || !Number.isNaN(Date.parse(val)),
      'Preferred visit date is invalid.'
    ),
});

const enquiryStatusSchema = z.object({
  status: z.enum(['new', 'contacted', 'visited', 'closed']),
});

const reviewSchema = z.object({
  rating: z.coerce.number().int().min(1, 'Rating must be 1 to 5.').max(5),
  comment: z
    .string()
    .trim()
    .min(8, 'Share at least a short sentence (8+ characters).')
    .max(1000),
});

const collegeSchema = z.object({
  name: z.string().trim().min(3, 'College name is required.').max(160),
  address: z.string().trim().min(5, 'Address is required.').max(240),
  city: z.string().trim().min(2, 'City is required.').max(80),
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
});

const roomModerationSchema = z
  .object({
    action: z.enum(['approve', 'reject']),
    rejectReason: z.string().trim().max(400).optional().default(''),
  })
  .superRefine((data, ctx) => {
    if (data.action === 'reject' && data.rejectReason.length < 5) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['rejectReason'],
        message: 'Please provide a clear reason (at least 5 characters) when rejecting.',
      });
    }
  });

function formatZodErrors(zodError) {
  return zodError.issues.map((issue) => issue.message);
}

module.exports = {
  AMENITIES_LIST,
  registerSchema,
  loginSchema,
  studentProfileSchema,
  roomSchema,
  roomSearchSchema,
  enquirySchema,
  enquiryStatusSchema,
  reviewSchema,
  collegeSchema,
  roomModerationSchema,
  formatZodErrors,
};
