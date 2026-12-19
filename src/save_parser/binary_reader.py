"""Stateful little-endian reader over a decompressed cat blob."""

from __future__ import annotations

import logging
import struct
from typing import Optional

logger = logging.getLogger("mewgenics.parser")


class BinaryReader:
    def __init__(self, data, pos=0):
        self.data = data
        self.pos  = pos

    def u32(self):
        v = struct.unpack_from('<I', self.data, self.pos)[0]
        self.pos += 4
        return v

    def i32(self):
        v = struct.unpack_from('<i', self.data, self.pos)[0]
        self.pos += 4
        return v

    def u8(self):
        v = struct.unpack_from('<B', self.data, self.pos)[0]
        self.pos += 1
        return v

    def u64(self):
        lo, hi = struct.unpack_from('<II', self.data, self.pos)
        self.pos += 8
        return lo + hi * 4_294_967_296

    def f64(self):
        v = struct.unpack_from('<d', self.data, self.pos)[0]
        self.pos += 8
        return v

    def str(self):
        start = self.pos
        try:
            length = self.u64()
            if length < 0 or length > 10_000:
                self.pos = start
                return None
            s = self.data[self.pos:self.pos + int(length)].decode('utf-8', errors='ignore')
            self.pos += int(length)
            return s
        except Exception:
            logger.debug("BinaryReader.str() failed at pos %d", start, exc_info=True)
            self.pos = start
            return None

    def utf16str(self):
        char_count = self.u64()
        byte_len   = int(char_count * 2)
        s = self.data[self.pos:self.pos + byte_len].decode('utf-16le', errors='ignore')
        self.pos += byte_len
        return s

    def skip(self, n):
        self.pos += n

    def seek(self, n):
        self.pos = n

    def remaining(self):
        return len(self.data) - self.pos

    def find(self, needle: bytes | str, start: Optional[int] = None, end: Optional[int] = None) -> int:
        if isinstance(needle, str):
            needle = needle.encode("ascii", errors="ignore")
        start = self.pos if start is None else start
        end = len(self.data) if end is None else end
        return self.data.find(needle, start, end)
