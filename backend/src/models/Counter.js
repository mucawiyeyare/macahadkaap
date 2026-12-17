import mongoose from 'mongoose';
import tenantPlugin from '../tenant/plugin.js';

const counterSchema = new mongoose.Schema({
  key: { type: String, required: true },
  seq: { type: Number, default: 0 },
});

counterSchema.plugin(tenantPlugin);
counterSchema.index({ institute: 1, key: 1 }, { unique: true });

const Counter = mongoose.model('Counter', counterSchema);

export const getNextSequence = async (key) => {
  const doc = await Counter.findOneAndUpdate(
    { key },
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  );
  return doc.seq;
};

export default Counter;
