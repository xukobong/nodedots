"use client";

import { useState } from "react";

/** A one-line shell command with a copy button. */
export function InstallCommand({ command }: { command: string }) {
  const [status, setStatus] = useState<"idle" | "copied" | "error">("idle");
  async function copy() {
    try {
      await navigator.clipboard.writeText(command);
      setStatus("copied");
    } catch {
      setStatus("error");
    }
    window.setTimeout(() => setStatus("idle"), 2000);
  }
  return (
    <div className="install-command">
      <code>
        <span className="install-prompt" aria-hidden="true">$</span> {command}
      </code>
      <button type="button" onClick={copy} aria-label={`Copy command: ${command}`}>
        {status === "copied" ? "Copied" : "Copy"}
      </button>
      <span className="sr-only" role="status">
        {status === "copied" ? "Command copied." : status === "error" ? "Clipboard unavailable. Select the command to copy it." : ""}
      </span>
    </div>
  );
}
