import mongoose from 'mongoose';

const instituteSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Institute name is required'], trim: true, unique: true },
    // Shown on the right-hand side of printed sheets.
    arabicName: { type: String, trim: true, default: '' },
    // Short prefix used in student IDs and certificate numbers.
    code: {
      type: String,
      required: [true, 'Institute code is required'],
      uppercase: true,
      trim: true,
      unique: true,
      match: [/^[A-Z0-9]{2,8}$/, 'Code must be 2 to 8 letters or numbers'],
    },
    // Small image stored inline as a data URL.
    logo: { type: String, default: '' },
    address: { type: String, trim: true, default: '' },
    phone: { type: String, trim: true, default: '' },
    email: { type: String, trim: true, lowercase: true, default: '' },
    motto: { type: String, trim: true, default: 'Excellence in Academic & Professional Education' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export default mongoose.model('Institute', instituteSchema);
