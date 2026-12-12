import type { Context } from 'telegraf';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { BanService } from '../services/ban.service.js';

type ChatMemberContext = Context & {
  chatMember?: {
    chat: { id: number };
    from: { id: number };
    old_chat_member: { status: string; user: { id: number } };
    new_chat_member: { status: string; user: { id: number } };
  };
};

export function registerChatMemberHandler(
  bot: import('telegraf').Telegraf,
  banService: BanService
): void {
  bot.on('chat_member', async (ctx) => {
    const update = (ctx as ChatMemberContext).chatMember;
    if (!update || update.chat.id !== env.CHANNEL_ID) return;

    const oldStatus = update.old_chat_member.status;
    const newStatus = update.new_chat_member.status;
    const leftStatuses = ['left', 'kicked'];
    const wasMember = ['member', 'administrator', 'creator', 'restricted'].includes(oldStatus);
    const isNowLeft = leftStatuses.includes(newStatus);
    const actorIsUser = update.from.id === update.new_chat_member.user.id;

    if (!wasMember || !isNowLeft || !actorIsUser) return;

    // Channel admins/creator should never be auto-banned by this workflow.
    if (['administrator', 'creator'].includes(oldStatus)) return;

    logger.info({ userId: update.new_chat_member.user.id }, 'Voluntary channel leave detected');
    await banService.banAfterVoluntaryLeave(update.new_chat_member.user as never);
  });
}
