"use client";

import { useEffect } from "react";

// Keeps Liquid Glass rim-refraction in sync as glass panels mount/unmount
// (dropdowns, modals, data cards) by re-scanning [data-refract] elements.
export default function GlassRefraction() {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;

    const run = () => {
      (
        window as unknown as {
          LiquidGlassRefraction?: { refresh: () => void };
        }
      ).LiquidGlassRefraction?.refresh();
    };

    const observer = new MutationObserver(() => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(run, 150);
    });

    observer.observe(document.body, { childList: true, subtree: true });
    run();

    return () => {
      observer.disconnect();
      if (timer) clearTimeout(timer);
    };
  }, []);

  return null;
}
