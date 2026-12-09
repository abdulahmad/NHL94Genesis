# The face-off close-up's tiles, decompressed, for the pcsprites mod. The retail ROM is the only input.
# The close-up keeps one picture in the ROM and remaps it per team as it is drawn, so the bytes here are the
# stock indices (179 tiles, 32 bytes each). Writes pcsfo.bin.
import struct, sys
def decompress(comp):
    out = bytearray(); ring = bytearray(256); a = 2; d1 = 0
    def flush(n):
        out.extend(ring[:n])
    def emit(b):
        nonlocal d1
        ring[d1] = b & 0xFF
        d1 = (d1 + 1) & 0xFF
        if d1 == 0: flush(256)
    def copy(cnt, dist, step):
        src = (d1 - dist) & 0xFF
        for _ in range(cnt + 1):
            emit(ring[src]); src = (src + step) & 0xFF
    while True:
        op = comp[a]; a += 1; hi = op >> 4
        if hi <= 1:
            for _ in range((op & 0x1F) + 1):
                emit(comp[a]); a += 1
        elif hi == 2:
            for _ in range((op & 0xF) + 1): emit(0)
        elif hi == 3:
            b = comp[a]; a += 1
            for _ in range((op & 0xF) + 3): emit(b)
        elif 4 <= hi <= 7:
            copy((op & 7) + 1, ((op >> 3) & 7) + 1, 1)
        elif hi == 8:
            d2 = comp[a]; a += 1
            copy((op & 0xF) + 2, d2, 1)
        elif hi == 9:
            nxt = comp[a]; a += 1
            copy(((op & 0xF) << 1 | (nxt >> 7)) + 2, (nxt & 0x7F) + 1, 1)
        elif hi == 0xA:
            nxt = comp[a]; a += 1
            copy((((op & 0xF) << 2) | (nxt >> 6)) + 2, (nxt & 0x3F) + 1, 1)
        elif hi == 0xB:
            nxt = comp[a]; a += 1
            copy(((((op << 8) | nxt) >> 5) & 0x7F) + 2, (nxt & 0x1F) + 1, 1)
        elif hi in (0xC, 0xD):
            copy((op & 3) + 1, ((op >> 2) & 7) + 1, -1)
        elif hi == 0xE:
            d0 = (op & 0xF) + 2
            d2 = comp[a]; a += 1
            if d2 == 0:
                if d1: flush(d1)
                break
            copy(d0, d2, -1)
        else:
            nxt = comp[a]; a += 1
            copy(((op & 0xF) << 1 | (nxt >> 7)) + 2, (nxt & 0x7F) + 1, -1)
    return out
def main():
    rom, dest = sys.argv[1], sys.argv[2]
    blob = open(rom, 'rb').read()
    # FaceOff.anim (graphics94.asm). The tile count word is 8 bytes in; bit 15 says the tiles are packed.
    at = blob.find(b'\xff\xff\xff\xff')  # not unique; the anim's header is pal $FFFFFFFF, data $EDC, count $80B3
    base = None
    for i in range(0, len(blob) - 12):
        pal, data, tc = struct.unpack_from('>LLH', blob, i)
        if pal == 0xFFFFFFFF and data == 0xEDC and tc == 0x80B3:
            base = i
            break
    if base is None:
        raise SystemExit('fotiles: FaceOff.anim header not in the ROM')
    tiles = decompress(blob[base + 8:])
    if len(tiles) != 179 * 32:
        raise SystemExit(f'fotiles: {len(tiles)} bytes, wanted {179 * 32}')
    open(dest, 'wb').write(tiles)
    print(f'fotiles: {dest} {len(tiles)} bytes')
if __name__ == '__main__':
    main()
