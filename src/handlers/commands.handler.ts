import type { Telegraf } from 'telegraf';
import { env } from '../config/env.js';
import { BannedUserModel } from '../models/banned-user.model.js';
import { JoinRequestModel } from '../models/join-request.model.js';
import { BanService } from '../services/ban.service.js';

function isAdmin(userId?: number): boolean {
  return Boolean(userId && env.ADMIN_IDS.includes(userId));
}

export function registerCommandHandlers(bot: Telegraf, banService: BanService): void {
  bot.start(async (ctx) => {
    if (!isAdmin(ctx.from.id)) {
      await ctx.reply('Channel Guardian ishlayapti. Siz adminlar ro‘yxatida emassiz.');
      return;
    }
    await ctx.reply('🛡️ Channel Guardian ishga tayyor. Siz admin sifatida tasdiqlandingiz.');
  });

  bot.command('stats', async (ctx) => {
    if (!isAdmin(ctx.from.id)) return ctx.reply('Ruxsat yo‘q.');
    const [bans, approved, declined, pending] = await Promise.all([
      BannedUserModel.countDocuments({ channelId: env.CHANNEL_ID }),
      JoinRequestModel.countDocuments({ channelId: env.CHANNEL_ID, status: 'approved' }),
      JoinRequestModel.countDocuments({ channelId: env.CHANNEL_ID, status: 'declined' }),
      JoinRequestModel.countDocuments({ channelId: env.CHANNEL_ID, status: 'pending' })
    ]);
    return ctx.reply([
      '📊 <b>Channel Guardian statistikasi</b>',
      `🚫 Banlar: ${bans}`,
      `✅ Qabul qilingan: ${approved}`,
      `❌ Rad etilgan: ${declined}`,
      `⏳ Kutilayotgan: ${pending}`
    ].join('\n'), { parse_mode: 'HTML' });
  });

  bot.command('banlist', async (ctx) => {
    if (!isAdmin(ctx.from.id)) return ctx.reply('Ruxsat yo‘q.');
    const users = await BannedUserModel.find({ channelId: env.CHANNEL_ID })
      .sort({ bannedAt: -1 }).limit(10).lean();

    if (!users.length) return ctx.reply('Ban tarixi hozircha bo‘sh.');

    const lines = users.map((user, index) =>
      `${index + 1}. ${user.firstName ?? 'Noma’lum'} — <code>${user.userId}</code> — ${user.bannedAt.toISOString()}`
    );
    return ctx.reply(`🚫 <b>Oxirgi banlar</b>\n\n${lines.join('\n')}`, { parse_mode: 'HTML' });
  });

  bot.command('unban', async (ctx) => {
    if (!isAdmin(ctx.from.id)) return ctx.reply('Ruxsat yo‘q.');
    const userId = Number(ctx.message.text.split(/\s+/)[1]);
    if (!Number.isSafeInteger(userId) || userId <= 0) {
      return ctx.reply('Foydalanish: /unban USER_ID');
    }

    try {
      const result = await banService.unban(userId, ctx.from.id);
      if (result === 'already_unbanned') {
        return ctx.reply('Bu foydalanuvchi avvalroq ban’dan chiqarilgan.');
      }
      if (result === 'in_progress') {
        return ctx.reply('Bu foydalanuvchi bo‘yicha unban jarayoni allaqachon ketmoqda.');
      }
      await ctx.reply(`✅ <code>${userId}</code> uchun ban bekor qilindi.`, { parse_mode: 'HTML' });
    } catch {
      await ctx.reply('Ban bekor qilinmadi. User ID va bot huquqlarini tekshiring.');
    }
  });
}
