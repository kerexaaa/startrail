"use client";

import { useEffect } from "react";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="absolute inset-0 flex items-center justify-center bg-black z-50 text-white">
      <div className="relative z-10 flex flex-col items-center p-8 bg-white/10 backdrop-blur-md rounded-2xl border border-white/20 shadow-2xl max-w-md w-[90%] text-center">
        <h2 className="text-2xl font-bold mb-3">This view hit an error</h2>
        <p className="text-white/70 mb-2 text-sm">
          It is a rendering error, not something you did. Try again, or reload
          the page if it keeps happening.
        </p>
        <p className="text-white/40 mb-6 text-xs break-words">
          {error.message || "Unexpected error."}
        </p>
        <div className="flex gap-3">
          <button
            onClick={() => reset()}
            className="px-6 py-3 bg-white/10 hover:bg-white/20 active:bg-white/20 rounded-full transition-colors font-medium border border-white/10"
          >
            Try again
          </button>
          <button
            onClick={() => window.location.reload()}
            className="px-6 py-3 bg-white/5 hover:bg-white/10 rounded-full transition-colors text-white/70 border border-white/10"
          >
            Reload page
          </button>
        </div>
      </div>
    </div>
  );
}
