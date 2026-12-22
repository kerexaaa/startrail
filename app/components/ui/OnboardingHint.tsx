"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useIsTouchDevice } from "@/app/hooks/useIsTouchDevice";

const HINT_KEY = "startrail_hint_v1";

export default function OnboardingHint() {
  const isTouch = useIsTouchDevice();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (localStorage.getItem(HINT_KEY)) return;
    const show = setTimeout(() => setVisible(true), 1200);
    const hide = setTimeout(() => {
      setVisible(false);
      localStorage.setItem(HINT_KEY, "1");
    }, 9000);
    return () => {
      clearTimeout(show);
      clearTimeout(hide);
    };
  }, []);

  const dismiss = () => {
    setVisible(false);
    localStorage.setItem(HINT_KEY, "1");
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.button
          type="button"
          onClick={dismiss}
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.3 }}
          className="fixed top-16 lg:top-6 left-1/2 -translate-x-1/2 z-40 glassmorphism rounded-full px-4 py-2 text-xs sm:text-sm text-white/80 hover:text-white cursor-pointer whitespace-nowrap"
        >
          {isTouch
            ? "Tap a planet to focus it. Pinch to zoom."
            : "Click a planet to focus it. Scroll to zoom. Drag to look around."}
        </motion.button>
      )}
    </AnimatePresence>
  );
}
