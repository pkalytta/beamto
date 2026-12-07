import { MAX_BODY_BYTES } from '../../src/net/scoreRules';

/** Zu großer Body: wird gar nicht erst ganz gelesen. */
export const TOO_LARGE = Symbol('zu groß');

/**
 * Liest einen Body-Stream höchstens bis `limit` Bytes. Größere Bodys brechen ab (`TOO_LARGE`), damit niemand den
 * Server mit Riesen-Meldebögen beschäftigt.
 */
export async function readLimited(
  stream: ReadableStream<Uint8Array> | null,
  limit = MAX_BODY_BYTES,
): Promise<string | null | typeof TOO_LARGE> {
  if (!stream) return null;
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel();
      return TOO_LARGE;
    }
    chunks.push(value);
  }
  const all = new Uint8Array(size);
  let offset = 0;
  for (const c of chunks) {
    all.set(c, offset);
    offset += c.byteLength;
  }
  return new TextDecoder().decode(all);
}
