import type { Telegraf } from "telegraf";
import { env } from "../config/env.js";
import { logger } from "../config/logger.js";
import { BanService } from "../services/ban.service.js";
import { JoinRequestService } from "../services/join-request.service.js";

export function registerCallbackHandler(
  bot: Telegraf,
  joinRequestService: JoinRequestService,
  banService: BanService,
): void {
  // Approve / decline channel join requests.
  bot.action(/^jr:(approve|decline):([0-9a-f-]{36})$/, async (ctx) => {
    const adminId = ctx.from?.id;
    if (!adminId || !env.ADMIN_IDS.includes(adminId)) {
      await ctx.answerCbQuery("Sizga bu amal uchun ruxsat berilmagan.", {
        show_alert: true,
      });
      return;
    }

    const decision = ctx.match[1] as "approve" | "decline";
    const token = ctx.match[2];

    if (!token) {
      await ctx.answerCbQuery("Noto‘g‘ri so‘rov identifikatori.", {
        show_alert: true,
      });
      return;
    }

    try {
      const result = await joinRequestService.decide(token, adminId, decision);
      if (result === "already_handled") {
        await ctx.answerCbQuery("Bu so‘rov allaqachon ko‘rib chiqilgan.", {
          show_alert: true,
        });
        await ctx
          .editMessageReplyMarkup({ inline_keyboard: [] })
          .catch(() => undefined);
        return;
      }

      const label =
        decision === "approve" ? "qabul qilindi ✅" : "rad etildi ❌";
      await ctx.answerCbQuery(`So‘rov ${label}`);
      await ctx.editMessageReplyMarkup({ inline_keyboard: [] });
      await ctx.reply(`So‘rov ${label}\nAdmin ID: ${adminId}`);
    } catch (error) {
      logger.error(
        { err: error, adminId, token },
        "Join request decision failed",
      );
      await ctx.answerCbQuery("Amal bajarilmadi. Qayta urinib ko‘ring.", {
        show_alert: true,
      });
    }
  });

  // Unban a user directly from the automatic-ban notification.
  bot.action(/^ban:unban:(\d+)$/, async (ctx) => {
    const adminId = ctx.from?.id;
    if (!adminId || !env.ADMIN_IDS.includes(adminId)) {
      await ctx.answerCbQuery("Sizga bu amal uchun ruxsat berilmagan.", {
        show_alert: true,
      });
      return;
    }

    const userId = Number(ctx.match[1]);
    if (!Number.isSafeInteger(userId) || userId <= 0) {
      await ctx.answerCbQuery("Noto‘g‘ri foydalanuvchi ID.", {
        show_alert: true,
      });
      return;
    }

    try {
      const result = await banService.unban(userId, adminId);

      if (result === "already_unbanned") {
        await ctx.answerCbQuery(
          "Bu foydalanuvchi avvalroq ban’dan chiqarilgan.",
          { show_alert: true },
        );
        await ctx
          .editMessageReplyMarkup({ inline_keyboard: [] })
          .catch(() => undefined);
        return;
      }

      if (result === "in_progress") {
        await ctx.answerCbQuery(
          "Bu amal boshqa admin tomonidan bajarilmoqda.",
          { show_alert: true },
        );
        return;
      }

      await ctx.answerCbQuery("Foydalanuvchi ban’dan chiqarildi ✅");
      await ctx.editMessageReplyMarkup({ inline_keyboard: [] });
      await ctx.reply(
        `🔓 <b>Foydalanuvchi ban’dan chiqarildi</b>\nUser ID: <code>${userId}</code>\nAdmin ID: <code>${adminId}</code>`,
        { parse_mode: "HTML" },
      );
    } catch (error) {
      logger.error({ err: error, adminId, userId }, "Unban action failed");
      await ctx.answerCbQuery(
        "Ban’dan chiqarish amalga oshmadi. Bot huquqlarini tekshiring.",
        {
          show_alert: true,
        },
      );
    }
  });
}
