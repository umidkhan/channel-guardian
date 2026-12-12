import type { Telegraf } from 'telegraf';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { JoinRequestService } from '../services/join-request.service.js';

export function registerJoinRequestHandler(bot: Telegraf, service: JoinRequestService): void {
  bot.on('chat_join_request', async (ctx) => {
    if (ctx.chatJoinRequest.chat.id !== env.CHANNEL_ID) return;

    try {
      await service.handleRequest(ctx.chatJoinRequest);
    } catch (error) {
      logger.error({ err: error, userId: ctx.chatJoinRequest.from.id }, 'Could not handle join request');
    }
  });
}
