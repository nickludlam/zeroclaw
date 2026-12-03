interface ToolCardLike {
  toolCall?: { output?: string; id?: string; name?: string; args?: unknown };
}

/** Whether an incoming `tool_call` frame opens a card that already exists.
 *
 * A retried frame repeats the gateway `tool_call_id`, so that id is the
 * identity: the same id twice is one call, and two calls with identical
 * arguments but different ids are two calls. Frames without an id
 * (legacy/non-gateway paths) fall back to name + arguments, the only identity
 * they carry. A resolved card does not suppress a later call: only an
 * in-flight call can be re-sent. */
export function isDuplicateToolCard<T extends ToolCardLike>(
  messages: readonly T[],
  incoming: { id?: string; name: string; args: unknown },
): boolean {
  const argsKey = JSON.stringify(incoming.args ?? {});
  return messages.some((message) => {
    const card = message.toolCall;
    if (!card || card.output !== undefined) return false;
    if (incoming.id) return card.id === incoming.id;
    return card.name === incoming.name
      && JSON.stringify(card.args ?? {}) === argsKey;
  });
}

/** Resolve which pending tool card a `tool_result` frame belongs to.
 *
 * Parallel tool batches can complete out of call order, so a result must be
 * correlated to its card by the gateway `tool_call_id` rather than by position.
 * When the frame carries no id (legacy/non-gateway paths) or no id-keyed
 * pending card exists, fall back to the first unresolved card so id-less
 * streams still resolve. Returns -1 when nothing is pending. */
export function resolveToolResultIndex<T extends ToolCardLike>(
  messages: readonly T[],
  resultId: string | undefined,
): number {
  const firstUnresolved = () =>
    messages.findIndex((m) => m.toolCall && m.toolCall.output === undefined);
  if (!resultId) return firstUnresolved();
  const byId = messages.findIndex(
    (m) => m.toolCall && m.toolCall.output === undefined && m.toolCall.id === resultId,
  );
  return byId === -1 ? firstUnresolved() : byId;
}
