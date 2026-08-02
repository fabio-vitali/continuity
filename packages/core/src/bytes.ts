/**
 * UTF-8 byte length, counted from the code points themselves.
 *
 * The domain has no `Buffer` and no `TextEncoder` — it imports no `node:*`
 * builtin and depends on no host global — and a byte count that varied with the
 * host would make a persisted record depend on where a command happened to run.
 */
export function utf8ByteLength(text: string): number {
  let bytes = 0;
  for (const character of text) {
    const code = character.codePointAt(0) ?? 0;
    if (code < 0x80) bytes += 1;
    else if (code < 0x800) bytes += 2;
    else if (code < 0x10000) bytes += 3;
    else bytes += 4;
  }
  return bytes;
}
