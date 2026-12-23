/** Builds blocks of made-up save data, the way the game writes them. */
export class BlockWriter {
  readonly #bytes: number[] = [];

  #number(value: number, bytes: number): this {
    for (let i = 0; i < bytes; i++) this.#bytes.push(Math.floor(value / 256 ** i) % 256);
    return this;
  }

  u8(value: number): this {
    return this.#number(value, 1);
  }

  u32(value: number): this {
    return this.#number(value >>> 0, 4);
  }

  u64(value: number): this {
    return this.#number(value, 8);
  }

  zeros(count: number): this {
    this.#bytes.push(...Array<number>(count).fill(0));
    return this;
  }

  text(text: string): this {
    this.#bytes.push(...new TextEncoder().encode(text));
    return this;
  }

  string(text: string): this {
    return this.u64(text.length).text(text);
  }

  utf16(text: string): this {
    this.u64(text.length);
    for (let i = 0; i < text.length; i++) this.#number(text.charCodeAt(i), 2);
    return this;
  }

  keys(keys: readonly number[]): this {
    this.u64(keys.length);
    for (const key of keys) this.u64(key);
    return this;
  }

  /** An item, or an empty slot for null. */
  item(id: string | null, variant = ''): this {
    this.u32(5).u8(id === null ? 0 : 1);
    return id === null ? this : this.string(id).string(variant).u32(-1).zeros(14);
  }

  build(): Uint8Array {
    return Uint8Array.from(this.#bytes);
  }
}
