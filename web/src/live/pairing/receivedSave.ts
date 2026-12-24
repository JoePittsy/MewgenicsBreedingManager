import { type Bytes, Kind, open } from './sealing';

export interface ReceivedSave {
  fileName: string;
  /** When the game wrote the file, in milliseconds. */
  savedAt: number;
  bytes: Bytes;
}

const NAME_START = 10;

async function unzip(zipped: Bytes): Promise<Bytes> {
  const stream = new Blob([zipped]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export async function readReceivedSave(key: Bytes, sealed: Bytes): Promise<ReceivedSave> {
  const packed = await open(key, Kind.save, sealed);
  const details = new DataView(packed.buffer);
  const nameEnd = NAME_START + details.getUint16(8, true);
  return {
    fileName: new TextDecoder().decode(packed.slice(NAME_START, nameEnd)),
    savedAt: Number(details.getBigUint64(0, true)),
    bytes: await unzip(packed.slice(nameEnd)),
  };
}
