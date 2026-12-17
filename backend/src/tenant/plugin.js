import mongoose from 'mongoose';
import { getTenant } from './context.js';

const QUERY_HOOKS = [
  'countDocuments',
  'deleteMany',
  'deleteOne',
  'distinct',
  'find',
  'findOne',
  'findOneAndDelete',
  'findOneAndReplace',
  'findOneAndUpdate',
  'replaceOne',
  'updateMany',
  'updateOne',
];

// Returns the institute id to limit to, or null when deliberately unscoped.
// With no context at all it throws, so a forgotten scope can never leak data.
const scope = (modelName) => {
  const tenant = getTenant();
  if (tenant?.unscoped) return null;
  if (!tenant?.institute) throw new Error(`No institute context for ${modelName}.`);
  return new mongoose.Types.ObjectId(String(tenant.institute._id));
};

// A record can never be moved to another institute by an update payload.
const stripInstitute = (update) => {
  if (!update || Array.isArray(update)) return;
  delete update.institute;
  for (const op of ['$set', '$unset', '$setOnInsert', '$rename']) delete update[op]?.institute;
};

const stamp = (doc, id) => {
  if (id) doc.institute = id;
};

export default function tenantPlugin(schema) {
  schema.add({ institute: { type: mongoose.Schema.Types.ObjectId, ref: 'Institute', index: true } });

  schema.pre(QUERY_HOOKS, { document: false, query: true }, function limitQuery() {
    const id = scope(this.model.modelName);
    if (!id) return;
    stripInstitute(this.getUpdate?.());
    this.setQuery({ ...this.getQuery(), institute: id });
  });

  schema.pre('aggregate', function limitAggregate() {
    const id = scope(this.model().modelName);
    if (id) this.pipeline().unshift({ $match: { institute: id } });
  });

  schema.pre('validate', function stampDocument() {
    const id = scope(this.constructor.modelName);
    if (!id) return;
    if (this.isNew) stamp(this, id);
    else if (this.isModified('institute')) throw new Error('A record cannot be moved to another institute.');
  });

  schema.pre('insertMany', function stampMany(next, docs) {
    try {
      const id = scope(this.modelName);
      [].concat(docs).forEach((doc) => stamp(doc, id));
      next();
    } catch (err) {
      next(err);
    }
  });

  schema.pre('bulkWrite', function limitBulk(next, ops) {
    try {
      const id = scope(this.modelName);
      if (id) {
        for (const op of ops) {
          if (op.insertOne) stamp(op.insertOne.document, id);
          const target = op.updateOne || op.updateMany || op.replaceOne || op.deleteOne || op.deleteMany;
          if (!target) continue;
          target.filter = { ...target.filter, institute: id };
          stripInstitute(target.update);
          if (target.replacement) stamp(target.replacement, id);
        }
      }
      next();
    } catch (err) {
      next(err);
    }
  });
}
