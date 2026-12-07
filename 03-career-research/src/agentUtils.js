/**
 * Helpers shared by the agent endpoint: tool-execution logging, trace logging
 * and extraction of the final AI text (raw tool calls never reach the client).
 */

const preview = (value, max = 160) => {
  const s = typeof value === 'string' ? value : JSON.stringify(value);
  return s && s.length > max ? `${s.slice(0, max)}…` : s;
};

/** LangChain callback handler that logs every actual tool execution. */
export function createToolLogger(log = console.log) {
  return {
    handleToolStart(_tool, input, _runId, _parentRunId, _tags, _metadata, runName) {
      // Class-based tools (e.g. TavilySearch) do not pass runName; fall back to the serialized class id.
      const name = runName ?? _tool?.kwargs?.name ?? _tool?.id?.at(-1) ?? 'tool';
      log(`[tool:start] ${name} input=${preview(input)}`);
    },
    handleToolEnd(output) {
      log(`[tool:end]   output=${preview(output?.content ?? output)}`);
    },
    handleToolError(err) {
      log(`[tool:error] ${err?.message ?? err}`);
    },
  };
}

/** Text of a message whose content may be a string or an array of content blocks. */
export function messageText(message) {
  if (!message) return '';
  const { content } = message;
  if (typeof content === 'string') return content.trim();
  if (Array.isArray(content)) {
    return content
      .filter((b) => typeof b === 'string' || b?.type === 'text')
      .map((b) => (typeof b === 'string' ? b : b.text ?? ''))
      .join('')
      .trim();
  }
  return '';
}

const typeOf = (m) => (typeof m?.getType === 'function' ? m.getType() : m?.type);

/** Returns the final AI answer text, or '' if the run did not end with a text answer. */
export function extractFinalText(messages = []) {
  const last = messages.at(-1);
  if (typeOf(last) !== 'ai' || last.tool_calls?.length) return '';
  return messageText(last);
}

/** Names of tools the model actually requested during the run. */
export function toolCallsIn(messages = []) {
  return messages
    .filter((m) => typeOf(m) === 'ai')
    .flatMap((m) => m.tool_calls ?? [])
    .map((c) => ({ name: c.name, args: c.args }));
}

/** Development trace: user -> tool request -> tool result -> final answer. */
export function logTrace(messages = [], log = console.log) {
  log('[trace] ---------------------------------------------');
  for (const m of messages) {
    const type = typeOf(m);
    if (type === 'ai' && m.tool_calls?.length) {
      for (const c of m.tool_calls) log(`[trace] ai -> tool_call ${c.name}(${preview(c.args)})`);
    } else if (type === 'tool') {
      log(`[trace] tool <- ${m.name ?? ''} ${preview(messageText(m) || m.content, 100)}`);
    } else {
      log(`[trace] ${type}: ${preview(messageText(m), 100)}`);
    }
  }
  log('[trace] ---------------------------------------------');
}
