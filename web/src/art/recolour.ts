/** The game's palette: a row for each set of cat colours, with 16 colours of 3 bytes. */
export type Palette = Uint8Array;

export interface Pixels {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

const COLOURS_PER_ROW = 16;
const BYTES_PER_ROW = COLOURS_PER_ROW * 3;
/** The bare coat is painted green in the artwork, and shows in this colour of the row. */
const COAT_COLOUR = 3;
/** How much stronger than red and blue the green has to be. */
const LEAST_GREEN = 45;
/** Darker greens than this are the soft edge towards a black line. */
const FULL_GREEN = 170;

export function decodePalette(base64: string): Palette {
  return Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
}

/** For each of the 256 greys, the colour it stands for. Greys between two that the shape uses are a blend of both. */
function mapGreys(greys: readonly number[], row: Uint8Array): Uint8Array {
  const map = new Uint8Array(256 * 3);
  const colourOf = (grey: number, channel: number) => row[(grey >> 4) * 3 + channel] as number;
  for (let grey = 0; grey < 256; grey++) {
    const above = greys.find((used) => used >= grey) ?? (greys.at(-1) as number);
    const below = greys.findLast((used) => used <= grey) ?? above;
    const share = above === below ? 0 : (grey - below) / (above - below);
    for (let channel = 0; channel < 3; channel++) {
      map[grey * 3 + channel] = colourOf(below, channel) * (1 - share) + colourOf(above, channel) * share;
    }
  }
  return map;
}

/** Paints over the green of a bare coat. */
function paintCoat(data: Uint8ClampedArray, row: Uint8Array): void {
  for (let i = 0; i < data.length; i += 4) {
    const green = data[i + 1] as number;
    if (green - Math.max(data[i] as number, data[i + 2] as number) < LEAST_GREEN) continue;
    const strength = Math.min(1, green / FULL_GREEN);
    for (let channel = 0; channel < 3; channel++) {
      data[i + channel] = (row[COAT_COLOUR * 3 + channel] as number) * strength;
    }
  }
}

function paintGreys(data: Uint8ClampedArray, map: Uint8Array): void {
  for (let i = 0; i < data.length; i += 4) {
    const grey = data[i] as number;
    if (grey !== data[i + 1] || grey !== data[i + 2]) continue;
    data[i] = map[grey * 3] as number;
    data[i + 1] = map[grey * 3 + 1] as number;
    data[i + 2] = map[grey * 3 + 2] as number;
  }
}

export interface Paint {
  palette: Palette;
  row: number;
  /** The greys that the shape is painted with. */
  greys: readonly number[];
  isCoat: boolean;
}

/** Swaps the artwork's stand-in colours for the cat's own, in place. Any other colour stays as it is. */
export function recolour({ data }: Pixels, { palette, row, greys, isCoat }: Paint): void {
  const colours = palette.subarray(row * BYTES_PER_ROW, (row + 1) * BYTES_PER_ROW);
  if (greys.length > 0) paintGreys(data, mapGreys(greys, colours));
  if (isCoat) paintCoat(data, colours);
}
