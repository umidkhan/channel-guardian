import axios from "axios";
import { logger } from "../config/logger.js";

const PING_INTERVAL = 5 * 60 * 1000; // 5 minutes

const keepAlive = async (): Promise<void> => {
  const serviceUrl = process.env.RENDER_EXTERNAL_URL;

  if (!serviceUrl) {
    logger.warn("Render URL not found. Keep-alive disabled.");
    return;
  }

  try {
    const response = await axios.get(`${serviceUrl}/health`, {
      timeout: 10_000,
    });

    logger.info(
      { status: response.status },
      "[KEEP-ALIVE] Health check successful",
    );
  } catch (error) {
    logger.error({ err: error }, "[KEEP-ALIVE] Request failed");
  } finally {
    setTimeout(() => {
      void keepAlive();
    }, PING_INTERVAL);
  }
};

export function startKeepAlive(): void {
  logger.info("[KEEP-ALIVE] Service started");

  // Birinchi ping 10 daqiqadan keyin.
  setTimeout(() => {
    void keepAlive();
  }, PING_INTERVAL);
}
