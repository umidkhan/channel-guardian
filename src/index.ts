import express from "express";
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

  // Register bot handlers
  registerChatMemberHandler(bot, banService);
  registerJoinRequestHandler(bot, joinRequestService);
  registerCallbackHandler(bot, joinRequestService, banService);
  registerCommandHandlers(bot, banService);

  // Express application
  const app = express();

  app.use(express.json());

  // Health check endpoint
  app.get("/health", (_req, res) => {
    res.status(200).json({
      status: "ok",
      service: "channel-guardian",
      timestamp: new Date().toISOString(),
    });
  });

  // Telegram webhook endpoint
  app.use(
    bot.webhookCallback(env.WEBHOOK_PATH, {
      secretToken: env.WEBHOOK_SECRET,
    }),
  );

  // Start HTTP server
  const server = app.listen(env.PORT, "0.0.0.0");

  await new Promise<void>((resolve, reject) => {
    server.once("listening", resolve);
    server.once("error", reject);
  });

  logger.info({ port: env.PORT }, "Express HTTP server started");

  // Register webhook with Telegram
  const webhookUrl = `https://${env.WEBHOOK_DOMAIN}${env.WEBHOOK_PATH}`;

  await bot.telegram.setWebhook(webhookUrl, {
    secret_token: env.WEBHOOK_SECRET,
    allowed_updates: [
      "message",
      "callback_query",
      "chat_member",
      "chat_join_request",
    ],
  });

  logger.info(
    {
      webhookUrl,
      channelId: env.CHANNEL_ID,
      admins: env.ADMIN_IDS,
    },
    "Channel Guardian started with webhook",
  );

  // Start keep-alive health checks
  startKeepAlive();

  // Graceful shutdown
  const shutdown = async (signal: string): Promise<void> => {
    logger.info({ signal }, "Shutting down...");

    bot.stop(signal);

    await new Promise<void>((resolve, reject) => {
      server.close((error) => {
        if (error) {
          reject(error);
          return;
        }

        resolve();
      });
    });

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
