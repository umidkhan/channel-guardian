import { randomUUID } from 'node:crypto';
import type { Telegraf } from 'telegraf';
import type { ChatJoinRequest } from 'telegraf/types';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { JoinRequestModel } from '../models/join-request.model.js';
import { escapeHtml, formatDate, fullName, userLink } from '../utils/format.js';
import { NotificationService } from './notification.service.js';

export class JoinRequestService {
  constructor(
    private readonly bot: Telegraf,
    private readonly notifications: NotificationService
  ) {}

  async handleRequest(request: ChatJoinRequest): Promise<void> {
    const token = randomUUID();
    const user = request.from;
    const requestedAt = new Date(request.date * 1000);

    await JoinRequestModel.create({
      channelId: request.chat.id,
      userId: user.id,
      firstName: user.first_name,
      lastName: user.last_name ?? null,
      username: user.username ?? null,
      bio: request.bio ?? null,
      status: 'pending',
      requestedAt,
      decisionToken: token
    });

    const name = escapeHtml(fullName(user) || 'Noma’lum');
    const username = user.username ? `@${escapeHtml(user.username)}` : 'Mavjud emas';
    const profile = userLink(user);

    const text = [
      '📩 <b>Yangi kanalga qo‘shilish so‘rovi!</b>',
      '',
      '👤 <b>Foydalanuvchi:</b>',
      `• Ism: ${name}`,
      `• Username: ${username}`,
      `• User ID: <code>${user.id}</code>`,
      `• Profil: <a href="${profile}">Ochish</a>`,
      request.bio ? `• Bio: ${escapeHtml(request.bio.slice(0, 500))}` : null,
      '',
      `📢 <b>Kanal:</b> ${escapeHtml(env.CHANNEL_TITLE)}`,
      `🕒 So‘rov vaqti: ${escapeHtml(formatDate(requestedAt))}`,
      '',
      'Qaroringizni tanlang:'
    ].filter(Boolean).join('\n');

    await this.notifications.notifyAdmins(text, {
      reply_markup: {
        inline_keyboard: [[
          { text: '✅ Qabul qilish', callback_data: `jr:approve:${token}` },
          { text: '❌ Rad etish', callback_data: `jr:decline:${token}` }
        ]]
      }
    });

    logger.info({ userId: user.id, token }, 'Join request received and admins notified');
  }

  async decide(token: string, adminId: number, decision: 'approve' | 'decline'): Promise<'success' | 'already_handled'> {
    const request = await JoinRequestModel.findOneAndUpdate(
      { decisionToken: token, status: 'pending', channelId: env.CHANNEL_ID },
      { $set: { status: 'processing', decidedBy: adminId } },
      { new: true }
    );

    if (!request) return 'already_handled';

    try {
      if (decision === 'approve') {
        await this.bot.telegram.approveChatJoinRequest(env.CHANNEL_ID, request.userId);
      } else {
        await this.bot.telegram.declineChatJoinRequest(env.CHANNEL_ID, request.userId);
      }

      await JoinRequestModel.updateOne(
        { _id: request._id, status: 'processing' },
        { $set: { status: decision === 'approve' ? 'approved' : 'declined', decidedAt: new Date() } }
      );

      logger.info({ userId: request.userId, adminId, decision }, 'Join request decision completed');
      return 'success';
    } catch (error) {
      await JoinRequestModel.updateOne(
        { _id: request._id, status: 'processing' },
        { $set: { status: 'pending' }, $unset: { decidedBy: 1 } }
      );
      throw error;
    }
  }
}
