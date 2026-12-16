import mongoose from 'mongoose';

const classSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Class name is required'],
      unique: true,
      trim: true,
    },
    code: {
      type: String,
      required: [true, 'Class code is required'],
      unique: true,
      uppercase: true,
      trim: true,
    },
    level: {
      type: Number,
      required: [true, 'Class level (numeric order) is required'],
      unique: true,
      min: 1,
    },
    section: {
      type: String,
      trim: true,
      default: 'A',
    },
    capacity: {
      type: Number,
      default: 40,
      min: 1,
    },
    isFinalClass: {
      type: Boolean,
      default: false,
    },
    nextClass: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Class',
      default: null,
    },
    tuitionFee: {
      type: Number,
      default: 150,
      min: 0,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

const ClassModel = mongoose.model('Class', classSchema);
export default ClassModel;
