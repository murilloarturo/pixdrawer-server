import { MultipartPart } from "./types.js";

export function parseMultipart(
  body: Buffer,
  boundary: string,
): Map<string, MultipartPart> {
  const parts = new Map<string, MultipartPart>();
  const marker = Buffer.from(`--${boundary}`);
  let cursor = body.indexOf(marker);

  while (cursor !== -1) {
    cursor += marker.length;
    if (body.slice(cursor, cursor + 2).toString() === "--") break;
    if (body.slice(cursor, cursor + 2).toString() === "\r\n") cursor += 2;

    const headerEnd = body.indexOf(Buffer.from("\r\n\r\n"), cursor);
    if (headerEnd === -1) break;

    const headers = body.slice(cursor, headerEnd).toString("utf8");
    const nextMarker = body.indexOf(
      Buffer.from(`\r\n--${boundary}`),
      headerEnd + 4,
    );
    if (nextMarker === -1) break;

    const name = headers.match(/name="([^"]+)"/)?.[1];
    const contentType = headers.match(/content-type:\s*([^\r\n]+)/i)?.[1];
    if (name) {
      parts.set(name, {
        headers,
        contentType,
        data: body.slice(headerEnd + 4, nextMarker),
      });
    }

    cursor = nextMarker + 2;
  }

  return parts;
}
