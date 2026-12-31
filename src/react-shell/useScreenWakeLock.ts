import { useEffect } from "react";

// The host device runs the game, so an auto-locking tablet would freeze the
// table while the AI is covering for the host. The browser drops the lock when
// the page is hidden, hence the re-request on visibilitychange.
export function useScreenWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !("wakeLock" in navigator)) {
      return;
    }

    let disposed = false;
    let sentinel: WakeLockSentinel | null = null;

    const acquire = async () => {
      if (disposed || document.visibilityState !== "visible" || (sentinel && !sentinel.released)) {
        return;
      }
      try {
        const next = await navigator.wakeLock.request("screen");
        if (disposed) {
          await next.release();
          return;
        }
        sentinel = next;
      } catch (error) {
        console.warn("Screen wake lock unavailable:", error);
      }
    };

    const handleVisibilityChange = () => void acquire();
    void acquire();
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      disposed = true;
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      void sentinel?.release();
    };
  }, [active]);
}
