import { Telegraf } from 'telegraf';
import type { User } from 'telegraf/types';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { escapeHtml, formatDate, fullName, userLink } from '../utils/format.js';

export class NotificationService {
  constructor(private readonly bot: Telegraf) {}

  async notifyAdmins(text: string, extra?: Parameters<Telegraf['telegram']['sendMessage']>[2]): Promise<void> {
    const results = await Promise.allSettled(
      env.ADMIN_IDS.map((adminId) => this.bot.telegram.sendMessage(adminId, text, {
        parse_mode: 'HTML',
        ...extra
      }))
    );

    results.forEach((result, index) => {
      if (result.status === 'rejected') {
        logger.warn({ adminId: env.ADMIN_IDS[index], err: result.reason }, 'Could not send admin notification');
      }
    });
  }

  async notifyBan(user: User): Promise<void> {
    const name = escapeHtml(fullName(user) || 'Noma’lum');
    const username = user.username ? `@${escapeHtml(user.username)}` : 'Mavjud emas';
    const link = userLink(user);
    const now = formatDate(new Date());

    const message = [
      '🚨 <b>Foydalanuvchi kanaldan chiqib ketdi</b>',
      '',
      '👤 <b>Foydalanuvchi:</b>',
      `• Ism: ${name}`,
      `• Username: ${username}`,
      `• User ID: <code>${user.id}</code>`,
      `• Profil: <a href="${link}">Ochish</a>`,
      '',
      '📢 <b>Kanal:</b>',
      `• ${escapeHtml(env.CHANNEL_TITLE)}`,
      `• ID: <code>${env.CHANNEL_ID}</code>`,
      '',
      '🛡️ <b>Natija:</b> Avtomatik ban muvaffaqiyatli ✅',
      `🕒 Sana: ${escapeHtml(now)}`
    ].join('\n');

    await this.notifyAdmins(message, {
      reply_markup: {
        inline_keyboard: [[
          {
            text: '🔓 Ban’dan chiqarish',
            callback_data: `ban:unban:${user.id}`
          }
        ]]
      }
    });
  }

  async notifyBanFailure(user: User, reason: string): Promise<void> {
    const message = [
      '⚠️ <b>Avtomatik ban bajarilmadi</b>',
      '',
      `Foydalanuvchi: ${escapeHtml(fullName(user) || 'Noma’lum')}`,
      `User ID: <code>${user.id}</code>`,
      `Xatolik: ${escapeHtml(reason.slice(0, 500))}`,
      `Kanal ID: <code>${env.CHANNEL_ID}</code>`
    ].join('\n');

    await this.notifyAdmins(message);
  }
}
