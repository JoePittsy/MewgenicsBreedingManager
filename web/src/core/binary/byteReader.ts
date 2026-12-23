const UTF8 = new TextDecoder('utf-8');
const UTF16 = new TextDecoder('utf-16le');
const MAX_STRING_BYTES = 10_000;
const TWO_POW_32 = 4_294_967_296;

/** Little-endian cursor over a byte buffer. */
export class ByteReader {
  readonly bytes: Uint8Array;
  readonly view: DataView;
  position = 0;

  constructor(bytes: Uint8Array) {
    this.bytes = bytes;
    this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  }

  get length(): number {
    return this.bytes.length;
  }

  u8(): number {
    const value = this.view.getUint8(this.position);
    this.position += 1;
    return value;
  }

  u16(): number {
    const value = this.view.getUint16(this.position, true);
    this.position += 2;
    return value;
  }

  u32(): number {
    const value = this.view.getUint32(this.position, true);
    this.position += 4;
    return value;
  }

  i32(): number {
    const value = this.view.getInt32(this.position, true);
    this.position += 4;
    return value;
  }

  /** A 64-bit length or count. Exact up to 2^53, far beyond anything in a save. */
  size(): number {
    const low = this.u32();
    return low + this.u32() * TWO_POW_32;
  }

  /** A 64-bit identifier as hex, because ids do not fit in a JavaScript number. */
  id(): string {
    const value = this.view.getBigUint64(this.position, true);
    this.position += 8;
    return `0x${value.toString(16)}`;
  }

  skip(count: number): void {
    this.position += count;
  }

  /** Reads a length-prefixed string. Returns null and does not move if the length is implausible. */
  string(): string | null {
    const start = this.position;
    if (start + 8 > this.length) return null;
    const byteCount = this.size();
    if (byteCount > MAX_STRING_BYTES) {
      this.position = start;
      return null;
    }
    return this.text(byteCount);
  }

  utf16String(): string {
    const byteCount = this.size() * 2;
    const text = UTF16.decode(this.bytes.subarray(this.position, this.position + byteCount));
    this.position += byteCount;
    return text;
  }

  /** Reads UTF-8 text. Short ASCII is decoded by hand, which is much faster than TextDecoder. */
  text(byteCount: number): string {
    const start = this.position;
    const end = Math.min(start + byteCount, this.length);
    this.position = start + byteCount;
    let text = '';
    for (let i = start; i < end; i++) {
      const byte = this.bytes[i] as number;
      if (byte > 127) return UTF8.decode(this.bytes.subarray(start, end));
      text += String.fromCharCode(byte);
    }
    return text;
  }
}
