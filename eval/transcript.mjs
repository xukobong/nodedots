/** Turn what Claude Code printed for one run (`--output-format stream-json`) into numbers. */

const READERS = /(?:^|[|;&(]\s*|\s&&\s*)(?:cat|head|tail|sed|nl|less|more|bat|awk)\s+([^|;&)]*)/g;

/** The app files a shell command prints. Searches such as grep are not opening a file. */
export function filesPrinted(command, known) {
  const found = new Set();
  for (const [, args] of command.matchAll(READERS)) {
    for (const word of args.split(/\s+/)) {
      const path = word.replace(/^["']|["']$/g, "").replace(/^\.\//, "");
      if (path === "" || path.startsWith("-")) continue;
      const pattern = new RegExp(`(?:^|/)${path.replace(/[.+^${}()|[\]\\]/g, "\\$&").replaceAll("**", "\0").replaceAll("*", "[^/]*").replaceAll("\0", ".*")}$`);
      for (const file of known) if (path.includes("*") ? pattern.test(`/${file}`) : path === file || path.endsWith(`/${file}`)) found.add(file);
    }
  }
  return found;
}

export function summarize(lines, root, known) {
  const opened = new Set(), calls = {};
  let init = null, result = null, readCalls = 0, textRead = 0, nodedotsContext = 0, nodedotsCheck = 0, heldBack = 0;
  const outside = [];
  for (const line of lines) {
    let event;
    try {
      event = JSON.parse(line);
    } catch {
      continue;
    }
    if (event.type === "system" && event.subtype === "init") init = event;
    if (event.type === "result") result = event;
    const content = Array.isArray(event.message?.content) ? event.message.content : typeof event.message?.content === "string" ? [{ type: "text", text: event.message.content }] : [];
    for (const block of content) {
      if (event.type === "user" && block.type === "text" && block.text.includes("NodeDots found code that the uncommitted changes break")) heldBack++;
      if (event.type === "user" && block.type === "tool_result") textRead += typeof block.content === "string" ? block.content.length : (block.content ?? []).reduce((sum, part) => sum + (part.text?.length ?? 0), 0);
      if (event.type !== "assistant" || block.type !== "tool_use") continue;
      calls[block.name] = (calls[block.name] ?? 0) + 1;
      const input = block.input ?? {}, before = opened.size;
      if (block.name === "Read" && typeof input.file_path === "string") {
        readCalls++;
        opened.add(input.file_path.replace(`${root}/`, ""));
      }
      if (block.name === "Bash" && typeof input.command === "string") {
        const printed = filesPrinted(input.command, known);
        printed.forEach((file) => opened.add(file));
        if (printed.size > 0 || opened.size > before) readCalls++;
        if (/nodedots\S*\s+context\b/.test(input.command)) nodedotsContext++;
        if (/nodedots\S*\s+check\b/.test(input.command)) nodedotsCheck++;
      }
      if (block.name === "mcp__nodedots__nodedots_context") nodedotsContext++;
      if (block.name === "mcp__nodedots__nodedots_check") nodedotsCheck++;
      for (const [path] of JSON.stringify(input).matchAll(/\/(?:home|root|Users)\/[^\s"'\\]+/g)) if (!path.startsWith(root)) outside.push(path);
    }
  }
  if (result === null) return null;
  const models = Object.values(result.modelUsage ?? {});
  const total = (key) => models.reduce((sum, model) => sum + (model[key] ?? 0), 0);
  return {
    ended: result.subtype,
    model: init?.model ?? null,
    agentVersion: init?.claude_code_version ?? null,
    servers: (init?.mcp_servers ?? []).map((server) => `${server.name}:${server.status}`),
    skills: init?.skills ?? [],
    plugins: (init?.plugins ?? []).map((plugin) => plugin.name),
    filesOpened: opened.size,
    readCalls,
    textRead,
    inputTokens: total("inputTokens") + total("cacheReadInputTokens") + total("cacheCreationInputTokens"),
    outputTokens: total("outputTokens"),
    costUsd: result.total_cost_usd ?? 0,
    turns: result.num_turns ?? 0,
    seconds: (result.duration_ms ?? 0) / 1000,
    calls,
    nodedotsContext,
    nodedotsCheck,
    heldBack,
    outside,
  };
}
