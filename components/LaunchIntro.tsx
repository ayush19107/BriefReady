"use client";

import { useEffect, useState } from "react";

export function LaunchIntro() {
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const hideTimer = window.setTimeout(() => setDismissed(true), 3400);
    return () => window.clearTimeout(hideTimer);
  }, []);

  if (dismissed) return null;

  return (
    <div
      className="intro-curtain"
      aria-hidden="true"
      onClick={() => setDismissed(true)}
    >
      <div>
        <span style={{ ["--i" as string]: 0 }}>&ldquo;Need</span>
        <span style={{ ["--i" as string]: 1 }}>a</span>
        <span style={{ ["--i" as string]: 2 }}>
          <em>modern</em>
        </span>
        <span style={{ ["--i" as string]: 3 }}>website</span>
        <span style={{ ["--i" as string]: 4 }}>
          <em>quickly.</em>&rdquo;
        </span>
      </div>
      <b>BriefReady</b>
    </div>
  );
}
