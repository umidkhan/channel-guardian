import type { Telegraf } from 'telegraf';
import type { User } from 'telegraf/types';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { BannedUserModel } from '../models/banned-user.model.js';
import { NotificationService } from './notification.service.js';

export type UnbanResult = 'success' | 'already_unbanned' | 'in_progress';

export class BanService {
  constructor(
    private readonly bot: Telegraf,
    private readonly notifications: NotificationService
  ) {}

  async banAfterVoluntaryLeave(user: User): Promise<void> {
    try {
      await this.bot.telegram.banChatMember(env.CHANNEL_ID, user.id);
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'Unknown Telegram API error';
      logger.error({ userId: user.id, err: error }, 'Telegram ban operation failed');
      await this.notifications.notifyBanFailure(user, reason);
      return;
    }

    // Telegram ban succeeded. Persist history separately so DB errors are not misreported as API failures.
    try {
      await BannedUserModel.create({
        channelId: env.CHANNEL_ID,
        userId: user.id,
        firstName: user.first_name,
        lastName: user.last_name ?? null,
        username: user.username ?? null,
        reason: 'voluntary_leave',
        status: 'banned'
      });
    } catch (error) {
      logger.error({ userId: user.id, err: error }, 'Ban succeeded, but saving ban history failed');
    }

    logger.info({ userId: user.id }, 'User banned after voluntary leave');
    await this.notifications.notifyBan(user);
  }

  async unban(userId: number, adminId?: number): Promise<UnbanResult> {
    const latestRecord = await BannedUserModel.findOne({
      channelId: env.CHANNEL_ID,
      userId
    }).sort({ bannedAt: -1 });

    if (latestRecord?.status === 'unbanned') {
      return 'already_unbanned';
    }

    // Claim the operation atomically so two admins cannot process the same history record at once.
    let claimedRecordId: unknown;
    if (latestRecord) {
      const claimedRecord = await BannedUserModel.findOneAndUpdate(
        {
          _id: latestRecord._id,
          $or: [{ status: 'banned' }, { status: { $exists: false } }]
        },
        { $set: { status: 'unbanning' } },
        { new: true }
      );

      if (!claimedRecord) {
        const current = await BannedUserModel.findById(latestRecord._id).lean();
        if (current?.status === 'unbanned') return 'already_unbanned';
        return 'in_progress';
      }

      claimedRecordId = claimedRecord._id;
    }

    try {
      await this.bot.telegram.unbanChatMember(env.CHANNEL_ID, userId, {
        only_if_banned: true
      });

      if (claimedRecordId) {
        await BannedUserModel.updateOne(
          { _id: claimedRecordId, status: 'unbanning' },
          {
            $set: {
              status: 'unbanned',
              unbannedAt: new Date(),
              unbannedBy: adminId ?? null
            }
          }
        );
      }

      logger.info({ userId, adminId }, 'User unbanned');
      return 'success';
    } catch (error) {
      if (claimedRecordId) {
        await BannedUserModel.updateOne(
          { _id: claimedRecordId, status: 'unbanning' },
          { $set: { status: 'banned' } }
        ).catch((dbError) => {
          logger.error({ userId, err: dbError }, 'Could not restore ban history status after unban failure');
        });
      }
      throw error;
    }
  }
}
