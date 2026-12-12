import { Schema, model, type InferSchemaType } from 'mongoose';

const bannedUserSchema = new Schema({
  channelId: { type: Number, required: true, index: true },
  userId: { type: Number, required: true, index: true },
  firstName: { type: String, default: null },
  lastName: { type: String, default: null },
  username: { type: String, default: null },
  reason: { type: String, required: true },
  status: {
    type: String,
    enum: ['banned', 'unbanning', 'unbanned'],
    default: 'banned',
    index: true
  },
  bannedAt: { type: Date, default: Date.now, required: true },
  unbannedAt: { type: Date, default: null },
  unbannedBy: { type: Number, default: null }
}, { timestamps: true });

bannedUserSchema.index({ channelId: 1, userId: 1, bannedAt: -1 });

export type BannedUser = InferSchemaType<typeof bannedUserSchema>;
export const BannedUserModel = model('BannedUser', bannedUserSchema);
