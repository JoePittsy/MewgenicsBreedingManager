/** A picture that somebody is waiting for. */
interface Order<Picture> {
  key: string;
  draw(): Promise<Picture>;
  picture: Promise<Picture>;
  resolve(picture: Promise<Picture>): void;
  /** Everyone who asked for it. */
  wantedBy: AbortSignal[];
}

/** Drawing is quick, but loading the artwork is not, so it pays to have a few on the go. */
const MOST_AT_ONCE = 6;
/** Enough for a few screens of cats. */
const MOST_KEPT = 400;

/**
 * Hands out pictures in the order they were asked for, and keeps the recent ones. Skips those that nobody wants any
 * more, so that the pictures on screen don't have to wait for all the cats that were scrolled past.
 */
export class PictureQueue<Picture> {
  /** Finished or being drawn, oldest first. */
  readonly #kept = new Map<string, Promise<Picture>>();
  readonly #orders = new Map<string, Order<Picture>>();
  #busy = 0;

  /** The promise never settles if `signal` stops the request first. */
  get(key: string, draw: () => Promise<Picture>, signal: AbortSignal): Promise<Picture> {
    const kept = this.#kept.get(key);
    if (kept) {
      this.#keep(key, kept);
      return kept;
    }
    const order = this.#orders.get(key) ?? this.#order(key, draw);
    order.wantedBy.push(signal);
    this.#drawNext();
    return order.picture;
  }

  #order(key: string, draw: () => Promise<Picture>): Order<Picture> {
    const { promise: picture, resolve } = Promise.withResolvers<Picture>();
    const order = { key, draw, picture, resolve, wantedBy: [] };
    this.#orders.set(key, order);
    return order;
  }

  #drawNext(): void {
    for (const order of this.#orders.values()) {
      if (this.#busy >= MOST_AT_ONCE) return;
      this.#orders.delete(order.key);
      if (order.wantedBy.every(({ aborted }) => aborted)) continue;
      this.#busy += 1;
      const picture = order.draw();
      order.resolve(picture);
      this.#keep(order.key, picture);
      const finish = () => {
        this.#busy -= 1;
        this.#drawNext();
      };
      picture.then(finish, () => {
        this.#kept.delete(order.key); // Try again the next time.
        finish();
      });
    }
  }

  #keep(key: string, picture: Promise<Picture>): void {
    this.#kept.delete(key);
    this.#kept.set(key, picture);
    const [oldest] = this.#kept.keys();
    if (this.#kept.size > MOST_KEPT && oldest !== undefined) this.#kept.delete(oldest);
  }
}
