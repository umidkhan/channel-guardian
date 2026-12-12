import { Schema, model, type InferSchemaType } from 'mongoose';

const joinRequestSchema = new Schema({
  channelId: { type: Number, required: true, index: true },
  userId: { type: Number, required: true, index: true },
  firstName: { type: String, default: null },
  lastName: { type: String, default: null },
  username: { type: String, default: null },
  bio: { type: String, default: null },
  status: {
    type: String,
    enum: ['pending', 'processing', 'approved', 'declined', 'expired'],
    default: 'pending',
    required: true
  },
  decidedBy: { type: Number, default: null },
  requestedAt: { type: Date, required: true },
  decidedAt: { type: Date, default: null },
  decisionToken: { type: String, required: true, unique: true }
}, { timestamps: true });

joinRequestSchema.index({ channelId: 1, userId: 1, requestedAt: -1 });

export type JoinRequest = InferSchemaType<typeof joinRequestSchema>;
export const JoinRequestModel = model('JoinRequest', joinRequestSchema);
