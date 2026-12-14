import { Telegraf } from "telegraf";
import { env } from "./config/env.js";
import { connectDatabase, disconnectDatabase } from "./config/database.js";
import { logger } from "./config/logger.js";
import { registerChatMemberHandler } from "./handlers/chat-member.handler.js";
import { registerJoinRequestHandler } from "./handlers/join-request.handler.js";
import { registerCallbackHandler } from "./handlers/callback.handler.js";
import { registerCommandHandlers } from "./handlers/commands.handler.js";
import { BanService } from "./services/ban.service.js";
import { JoinRequestService } from "./services/join-request.service.js";
import { NotificationService } from "./services/notification.service.js";
import { startKeepAlive } from "./utils/keep-alive.js";

async function bootstrap(): Promise<void> {
  await connectDatabase();

  const bot = new Telegraf(env.BOT_TOKEN);
  const notifications = new NotificationService(bot);
  const banService = new BanService(bot, notifications);
  const joinRequestService = new JoinRequestService(bot, notifications);

  bot.catch((error, ctx) => {
    logger.error(
      { err: error, updateType: ctx.updateType },
      "Unhandled bot error",
    );
  });

  registerChatMemberHandler(bot, banService);
  registerJoinRequestHandler(bot, joinRequestService);
  registerCallbackHandler(bot, joinRequestService, banService);
  registerCommandHandlers(bot, banService);

  // Telegraf creates the webhook HTTP server and registers the webhook with Telegram.
  // Render terminates HTTPS at its edge and forwards requests to this port.
  await bot.launch({
    allowedUpdates: [
      "message",
      "callback_query",
      "chat_member",
      "chat_join_request",
    ],
    webhook: {
      domain: env.WEBHOOK_DOMAIN,
      port: env.PORT,
      host: "0.0.0.0",
      path: env.WEBHOOK_PATH,
      secretToken: env.WEBHOOK_SECRET,
    },
  });

  startKeepAlive();

  logger.info(
    {
      channelId: env.CHANNEL_ID,
      admins: env.ADMIN_IDS,
      webhookDomain: env.WEBHOOK_DOMAIN,
      webhookPath: env.WEBHOOK_PATH,
      port: env.PORT,
    },
    "Channel Guardian started with webhook",
  );

  const shutdown = async (signal: string): Promise<void> => {
    logger.info({ signal }, "Shutting down...");
    bot.stop(signal);
    await disconnectDatabase();
    process.exit(0);
  };

  process.once("SIGINT", () => void shutdown("SIGINT"));
  process.once("SIGTERM", () => void shutdown("SIGTERM"));
}

bootstrap().catch((error) => {
  logger.fatal({ err: error }, "Application failed to start");
  process.exit(1);
});
