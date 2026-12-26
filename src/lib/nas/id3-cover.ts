/** Extract embedded cover art (ID3v2.2 PIC / v2.3 & v2.4 APIC) from the start of an MP3 buffer. */
export type Id3Cover = {
  mime: string;
  bytes: Uint8Array;
};

function syncsafe(b0: number, b1: number, b2: number, b3: number): number {
  return ((b0 & 0x7f) << 21) | ((b1 & 0x7f) << 14) | ((b2 & 0x7f) << 7) | (b3 & 0x7f);
}

function uint32(b0: number, b1: number, b2: number, b3: number): number {
  return ((b0 << 24) | (b1 << 16) | (b2 << 8) | b3) >>> 0;
}

function readAscii(bytes: Uint8Array, start: number, end: number): string {
  let out = "";
  for (let i = start; i < end; i += 1) {
    out += String.fromCharCode(bytes[i]!);
  }
  return out;
}

function findTerminator(bytes: Uint8Array, start: number, end: number, encoding: number): number {
  const twoByte = encoding === 1 || encoding === 2;
  if (!twoByte) {
    for (let i = start; i < end; i += 1) {
      if (bytes[i] === 0) return i + 1;
    }
    return end;
  }
  for (let i = start; i + 1 < end; i += 2) {
    if (bytes[i] === 0 && bytes[i + 1] === 0) return i + 2;
  }
  return end;
}

/** Total byte length of the ID3v2 header + tag body, or null if not an ID3v2 stream. */
export function id3TagTotalBytes(bytes: Uint8Array): number | null {
  if (bytes.length < 10) return null;
  if (bytes[0] !== 0x49 || bytes[1] !== 0x44 || bytes[2] !== 0x33) return null;
  const major = bytes[3]!;
  if (major < 2 || major > 4) return null;
  return 10 + syncsafe(bytes[6]!, bytes[7]!, bytes[8]!, bytes[9]!);
}

export function extractId3Cover(bytes: Uint8Array): Id3Cover | null {
  if (bytes.length < 10) return null;
  if (bytes[0] !== 0x49 || bytes[1] !== 0x44 || bytes[2] !== 0x33) return null; // "ID3"

  const major = bytes[3]!;
  if (major < 2 || major > 4) return null;
  const flags = bytes[5]!;
  const tagSize = syncsafe(bytes[6]!, bytes[7]!, bytes[8]!, bytes[9]!);
  const tagEnd = Math.min(bytes.length, 10 + tagSize);

  let offset = 10;
  // Extended header (bit 6) in v2.3 / v2.4
  if (major >= 3 && (flags & 0x40) !== 0 && offset + 4 <= tagEnd) {
    const extSize =
      major === 4
        ? syncsafe(bytes[offset]!, bytes[offset + 1]!, bytes[offset + 2]!, bytes[offset + 3]!)
        : uint32(bytes[offset]!, bytes[offset + 1]!, bytes[offset + 2]!, bytes[offset + 3]!);
    offset += major === 4 ? extSize : 4 + extSize;
  }

  const headerSize = major === 2 ? 6 : 10;
  while (offset + headerSize <= tagEnd) {
    if (bytes[offset] === 0) break;

    const frameId = readAscii(bytes, offset, offset + (major === 2 ? 3 : 4));
    const frameSize =
      major === 2
        ? ((bytes[offset + 3]! << 16) | (bytes[offset + 4]! << 8) | bytes[offset + 5]!) >>> 0
        : major === 4
          ? syncsafe(bytes[offset + 4]!, bytes[offset + 5]!, bytes[offset + 6]!, bytes[offset + 7]!)
          : uint32(bytes[offset + 4]!, bytes[offset + 5]!, bytes[offset + 6]!, bytes[offset + 7]!);

    offset += headerSize;
    if (frameSize <= 0 || offset + frameSize > tagEnd) break;

    if ((major >= 3 && frameId === "APIC") || (major === 2 && frameId === "PIC")) {
      const end = offset + frameSize;
      const encoding = bytes[offset]!;
      let pos = offset + 1;
      let mime = "image/jpeg";

      if (major === 2) {
        if (pos + 3 > end) return null;
        const fmt = readAscii(bytes, pos, pos + 3).toUpperCase();
        mime = fmt === "PNG" ? "image/png" : "image/jpeg";
        pos += 3;
      } else {
        let mimeEnd = pos;
        while (mimeEnd < end && bytes[mimeEnd] !== 0) mimeEnd += 1;
        const rawMime = readAscii(bytes, pos, mimeEnd).trim().toLowerCase();
        if (rawMime === "image/png" || rawMime === "png") mime = "image/png";
        else if (rawMime === "image/webp" || rawMime === "webp") mime = "image/webp";
        else if (rawMime.startsWith("image/")) mime = rawMime;
        pos = Math.min(end, mimeEnd + 1);
      }

      if (pos >= end) return null;
      pos += 1; // picture type byte
      pos = findTerminator(bytes, pos, end, encoding); // description
      if (pos >= end) return null;

      return {
        mime,
        bytes: bytes.subarray(pos, end),
      };
    }

    offset += frameSize;
  }

  return null;
}
