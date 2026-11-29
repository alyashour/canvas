"use client";

import React, { useState } from "react";
import { Check, Copy, Link2 } from "lucide-react";

interface ShareActionsProps {
  getMarkdown: () => string;
}

export function ShareActions({ getMarkdown }: ShareActionsProps) {
  const [copiedMarkdown, setCopiedMarkdown] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  async function handleCopyMarkdown() {
    await navigator.clipboard.writeText(getMarkdown());
    setCopiedMarkdown(true);
    setTimeout(() => setCopiedMarkdown(false), 2000);
  }

  async function handleShareLink() {
    await navigator.clipboard.writeText(window.location.href);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  }

  return (
    <div className="flex shrink-0 items-center gap-3 pt-2.5">
      <button
        type="button"
        title={copiedMarkdown ? "Copied" : "Copy markdown"}
        aria-label="Copy markdown"
        onClick={() => void handleCopyMarkdown()}
        className="text-[var(--slate)] transition-colors hover:text-[var(--ink)]"
      >
        {copiedMarkdown ? (
          <Check className="h-4 w-4 text-[var(--emerald)]" />
        ) : (
          <Copy className="h-4 w-4" />
        )}
      </button>
      <button
        type="button"
        title={copiedLink ? "Link copied" : "Share link"}
        aria-label="Share link"
        onClick={() => void handleShareLink()}
        className="text-[var(--slate)] transition-colors hover:text-[var(--emerald)]"
      >
        {copiedLink ? (
          <Check className="h-4 w-4 text-[var(--emerald)]" />
        ) : (
          <Link2 className="h-4 w-4" />
        )}
      </button>
    </div>
  );
}
