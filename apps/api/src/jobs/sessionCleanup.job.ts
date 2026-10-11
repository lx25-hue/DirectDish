import { prisma } from '../config/prisma';
import { env } from '../config/env';

let intervalId: NodeJS.Timeout | null = null;

/**
 * Auto-closes any OPEN table sessions that have received no new orders
 * for more than the specified duration (default: env.SESSION_AUTO_CLOSE_HOURS, standard: 4h).
 */
export async function runAutoCloseSessions(
  autoCloseHours: number = env.SESSION_AUTO_CLOSE_HOURS
): Promise<{ closedCount: number }> {
  try {
    const cutoffTime = new Date(Date.now() - autoCloseHours * 60 * 60 * 1000);

    const result = await prisma.tableSession.updateMany({
      where: {
        status: 'OPEN',
        lastOrderAt: {
          lte: cutoffTime,
        },
      },
      data: {
        status: 'CLOSED',
        closedAt: new Date(),
        closedBy: 'AUTO',
      },
    });

    if (result.count > 0) {
      console.log(
        `[SessionCleanup] Auto-closed ${result.count} stale table session(s) inactive for >${autoCloseHours} hours.`
      );
    }

    return { closedCount: result.count };
  } catch (err) {
    console.error('[SessionCleanup] Error during auto-closing stale sessions:', err);
    return { closedCount: 0 };
  }
}

/**
 * Starts the background auto-close scheduler running every 10 minutes.
 */
export function startSessionCleanupCron(): void {
  if (intervalId) return;

  const TEN_MINUTES_MS = 10 * 60 * 1000;
  console.log(
    `[SessionCleanup] Background job initialized: checking for stale sessions every 10 minutes (threshold: ${env.SESSION_AUTO_CLOSE_HOURS}h).`
  );

  // Run on startup
  runAutoCloseSessions().catch((err) =>
    console.error('[SessionCleanup] Initial check failed:', err)
  );

  // Recurring 10-minute interval
  intervalId = setInterval(() => {
    runAutoCloseSessions().catch((err) =>
      console.error('[SessionCleanup] Scheduled check failed:', err)
    );
  }, TEN_MINUTES_MS);

  // Ensure process can exit cleanly during tests or shutdown
  if (intervalId.unref) {
    intervalId.unref();
  }
}

/**
 * Stops the background scheduler cleanly.
 */
export function stopSessionCleanupCron(): void {
  if (intervalId) {
    clearInterval(intervalId);
    intervalId = null;
    console.log('[SessionCleanup] Background job stopped.');
  }
}
