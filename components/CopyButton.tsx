"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { useToast } from "./ToastProvider";

interface CopyButtonProps {
  text: string;
  label: string;
  copiedLabel?: string;
  variant?: "primary" | "secondary" | "on-blue";
  className?: string;
}

export function CopyButton({
  text,
  label,
  copiedLabel = "Copied.",
  variant = "secondary",
  className = "",
}: CopyButtonProps) {
  const { showToast } = useToast();
  const [status, setStatus] = useState<"idle" | "copied" | "error">("idle");

  async function handleCopy() {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        const helper = document.createElement("textarea");
        helper.value = text;
        helper.setAttribute("readonly", "");
        helper.style.position = "fixed";
        helper.style.opacity = "0";
        document.body.appendChild(helper);
        helper.select();
        document.execCommand("copy");
        document.body.removeChild(helper);
      }
      setStatus("copied");
      showToast(copiedLabel, "success");
      window.setTimeout(() => setStatus("idle"), 2000);
    } catch {
      setStatus("error");
      showToast("Copy blocked. Select the text manually.", "error");
      window.setTimeout(() => setStatus("idle"), 2500);
    }
  }

  const variantClass =
    variant === "primary"
      ? "brut-btn"
      : variant === "on-blue"
        ? "brut-btn-on-blue"
        : "brut-btn-plain";

  return (
    <button
      type="button"
      onClick={handleCopy}
      className={`${variantClass} ${className}`}
      aria-live="polite"
    >
      {status === "copied" ? (
        <>
          <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{copiedLabel}</span>
        </>
      ) : (
        <>
          <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{status === "error" ? "Copy failed" : label}</span>
        </>
      )}
    </button>
  );
}
