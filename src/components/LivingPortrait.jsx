import React, { useEffect, useRef, useState } from "react";
import { createPortraitEngine } from "../portrait/engine";

export default function LivingPortrait({ motion }) {
  const surface = useRef(null),
    canvas = useRef(null),
    fallback = useRef(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setReady(false);
    if (!motion) return undefined;
    return createPortraitEngine({
      surface: surface.current,
      canvas: canvas.current,
      fallback: fallback.current,
      baseUrl: `${process.env.PUBLIC_URL}/portrait`,
      onReady: () => setReady(true),
      onFailure: () => setReady(false),
    });
  }, [motion]);
  return (
    <div className="living-portrait">
      <button
        ref={surface}
        type="button"
        className="portrait-surface"
        disabled={!motion}
        aria-label="Play with Sachin's portrait. Move to look around, drag gently to stretch, Enter to change color, Space for an expression, Escape to reset."
        aria-describedby="portrait-help"
      >
        <img
          ref={fallback}
          src={`${process.env.PUBLIC_URL}/portrait/rest.webp`}
          alt="Sachin Bhosale"
          width="640"
          height="700"
          fetchpriority="high"
        />
        <canvas ref={canvas} aria-hidden="true" />
        <svg className="portrait-fly" aria-hidden="true" viewBox="0 0 32 32">
          <path
            d="M15 15C12 7 3 8 2 13c3 6 10 5 13 2M17 15c3-8 12-7 13-2-3 6-10 5-13 2"
            fill="#d7e2eaaa"
          />
          <ellipse cx="16" cy="20" rx="4" ry="7" fill="#181818" />
          <circle cx="16" cy="12" r="4" fill="#242424" />
        </svg>
        <svg className="portrait-hand" aria-hidden="true" viewBox="0 0 32 32">
          <path
            d="M10 17V8a2 2 0 0 1 4 0v6V5a2 2 0 0 1 4 0v9V7a2 2 0 0 1 4 0v8v-5a2 2 0 0 1 4 0v11c0 5-4 8-9 8-4 0-6-2-8-5l-3-5c-1-2 2-4 4-2z"
            fill="#d7e2ea"
            stroke="#0c0c0c"
            strokeWidth="1.3"
          />
        </svg>
      </button>
      <span id="portrait-help" className="portrait-help">
        {!motion
          ? "A little less motion. The same me."
          : ready
            ? "Go on, say hello. Move, tap or drag."
            : "A face to put to the work."}
      </span>
    </div>
  );
}
