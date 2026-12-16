'use strict';
/** In-memory WASI runner for studio-leagues romleague.wasm (custom argv, folder mount). */
const E = { SUCCESS: 0, BADF: 8, EXIST: 20, INVAL: 28, ISDIR: 31, NOENT: 44, NOTDIR: 54, NOTEMPTY: 55 };
class Exit { constructor(code) { this.code = code; } }

function run(wasmBytes, opts) {
  const files = new Map();
  const dirs = new Set(['/w']);
  if (opts.files) for (const [k, v] of Object.entries(opts.files)) {
    const p = k.startsWith('/') ? k : `/w/${k}`;
    files.set(p, Buffer.isBuffer(v) ? v : Buffer.from(v));
    for (let i = p.lastIndexOf('/'); i > 0; i = p.lastIndexOf('/', i - 1)) dirs.add(p.slice(0, i));
  }
  files.set('/w/rom.bin', Buffer.from(opts.rom));
  const args = opts.argv || ['romleague', '--export', '/w/rom.bin', opts.what || 'cartridge', '/w/out'];
  let out = '';
  const fds = new Map();
  fds.set(3, { path: '/w', dir: true, pos: 0, pre: true });
  let nextFd = 4; let mem;
  const u8 = () => new Uint8Array(mem.buffer);
  const dv = () => new DataView(mem.buffer);
  const str = (p, n) => new TextDecoder().decode(u8().slice(p, p + n));
  const norm = (base, rel) => {
    const parts = (rel.startsWith('/') ? rel : `${base}/${rel}`).split('/');
    const o = [];
    for (const s of parts) { if (!s || s === '.') continue; if (s === '..') o.pop(); else o.push(s); }
    return `/${o.join('/')}`;
  };
  const parent = (p) => p.slice(0, p.lastIndexOf('/')) || '/';
  const write = (f, data) => {
    let b = files.get(f.path);
    const at = f.append ? b.length : f.pos;
    const end = at + data.length;
    if (end > b.length) {
      const real = Buffer.alloc(Math.max(end, b.length * 2 || 64));
      real.set(b);
      files.set(f.path, real);
      b = real;
    }
    data.copy(b, at, 0, data.length);
    f.pos = end;
  };
  const iovs = (ptr, n) => {
    const d = dv(); const l = [];
    for (let i = 0; i < n; i++) l.push([d.getUint32(ptr + 8 * i, true), d.getUint32(ptr + 8 * i + 4, true)]);
    return l;
  };
  const stat = (p, buf) => {
    const d = dv();
    for (let i = 0; i < 64; i++) d.setUint8(buf + i, 0);
    d.setUint8(buf + 16, dirs.has(p) ? 3 : 4);
    d.setBigUint64(buf + 24, 1n, true);
    d.setBigUint64(buf + 32, BigInt(dirs.has(p) ? 0 : files.get(p).length), true);
  };
  const wasi = {
    args_sizes_get(c, s) {
      const d = dv();
      d.setUint32(c, args.length, true);
      d.setUint32(s, args.reduce((n, a) => n + Buffer.byteLength(a) + 1, 0), true);
      return 0;
    },
    args_get(argv, buf) {
      const d = dv(); const m = u8();
      for (const a of args) {
        d.setUint32(argv, buf, true); argv += 4;
        const b = Buffer.from(a + '\0');
        m.set(b, buf);
        buf += b.length;
      }
      return 0;
    },
    environ_sizes_get(c, s) { const d = dv(); d.setUint32(c, 0, true); d.setUint32(s, 0, true); return 0; },
    environ_get() { return 0; },
    clock_time_get(id, prec, t) { dv().setBigUint64(t, BigInt(Date.now()) * 1000000n, true); return 0; },
    random_get(p, n) { const m = u8(); for (let i = 0; i < n; i++) m[p + i] = (Math.random() * 256) | 0; return 0; },
    proc_exit(code) { throw new Exit(code); },
    fd_prestat_get(fd, buf) {
      const f = fds.get(fd); if (!f || !f.pre) return E.BADF;
      const d = dv(); d.setUint8(buf, 0); d.setUint32(buf + 4, f.path.length, true); return 0;
    },
    fd_prestat_dir_name(fd, p, n) {
      const f = fds.get(fd); if (!f || !f.pre) return E.BADF;
      u8().set(Buffer.from(f.path).subarray(0, n), p); return 0;
    },
    fd_fdstat_get(fd, buf) {
      const d = dv(); for (let i = 0; i < 24; i++) d.setUint8(buf + i, 0);
      const f = fds.get(fd);
      d.setUint8(buf, fd <= 2 ? 2 : f && f.dir ? 3 : 4);
      d.setBigUint64(buf + 8, 0xffffffffn, true);
      d.setBigUint64(buf + 16, 0xffffffffn, true);
      return fd <= 2 || f ? 0 : E.BADF;
    },
    fd_fdstat_set_flags() { return 0; },
    fd_filestat_get(fd, buf) { const f = fds.get(fd); if (!f) return E.BADF; stat(f.path, buf); return 0; },
    fd_write(fd, iov, n, nw) {
      let total = 0;
      for (const [p, l] of iovs(iov, n)) {
        const data = Buffer.from(u8().slice(p, p + l)); total += l;
        if (fd === 1 || fd === 2) out += data.toString('utf8');
        else { const f = fds.get(fd); if (!f || f.dir) return E.BADF; write(f, data); }
      }
      dv().setUint32(nw, total, true); return 0;
    },
    fd_read(fd, iov, n, nr) {
      const f = fds.get(fd); if (!f || f.dir) return E.BADF;
      const b = files.get(f.path); let total = 0;
      for (const [p, l] of iovs(iov, n)) {
        const k = Math.max(0, Math.min(l, b.length - f.pos));
        u8().set(b.subarray(f.pos, f.pos + k), p);
        f.pos += k; total += k;
        if (k < l) break;
      }
      dv().setUint32(nr, total, true); return 0;
    },
    fd_seek(fd, off, whence, np) {
      const f = fds.get(fd); if (!f || f.dir) return E.BADF;
      const len = files.get(f.path).length; const o = Number(off);
      f.pos = whence === 0 ? o : whence === 1 ? f.pos + o : len + o;
      dv().setBigUint64(np, BigInt(f.pos), true); return 0;
    },
    fd_tell(fd, np) { const f = fds.get(fd); if (!f) return E.BADF; dv().setBigUint64(np, BigInt(f.pos), true); return 0; },
    fd_close(fd) { if (!fds.has(fd)) return E.BADF; fds.delete(fd); return 0; },
    fd_sync() { return 0; },
    fd_readdir(fd, buf, len, cookie, used) {
      const f = fds.get(fd); if (!f || !f.dir) return E.BADF;
      const kids = new Set();
      for (const p of [...files.keys(), ...dirs]) if (parent(p) === f.path && p !== f.path) kids.add(p);
      const list = [...kids].sort();
      let at = 0; const d = dv(); const m = u8();
      for (let i = Number(cookie); i < list.length; i++) {
        const name = Buffer.from(list[i].slice(list[i].lastIndexOf('/') + 1));
        const ent = Buffer.alloc(24 + name.length);
        const ev = new DataView(ent.buffer);
        ev.setBigUint64(0, BigInt(i + 1), true);
        ev.setBigUint64(8, BigInt(i + 1), true);
        ev.setUint32(16, name.length, true);
        ev.setUint8(20, dirs.has(list[i]) ? 3 : 4);
        name.copy(ent, 24);
        const k = Math.min(ent.length, len - at);
        m.set(ent.subarray(0, k), buf + at); at += k;
        if (at >= len) break;
      }
      d.setUint32(used, at, true); return 0;
    },
    path_open(fd, dirflags, p, n, oflags, rb, ri, fdflags, newfd) {
      const base = fds.get(fd); if (!base) return E.BADF;
      const path = norm(base.path, str(p, n));
      const creat = oflags & 1; const directory = oflags & 2; const excl = oflags & 4; const trunc = oflags & 8;
      if (dirs.has(path)) { const k = nextFd++; fds.set(k, { path, dir: true, pos: 0 }); dv().setUint32(newfd, k, true); return 0; }
      if (directory) return E.NOTDIR;
      if (!files.has(path)) {
        if (!creat) return E.NOENT;
        if (!dirs.has(parent(path))) return E.NOENT;
        files.set(path, Buffer.alloc(0));
      } else if (excl && creat) return E.EXIST;
      if (trunc) files.set(path, Buffer.alloc(0));
      const k = nextFd++; fds.set(k, { path, dir: false, pos: 0, append: !!(fdflags & 1) }); dv().setUint32(newfd, k, true); return 0;
    },
    path_create_directory(fd, p, n) {
      const base = fds.get(fd); if (!base) return E.BADF;
      const path = norm(base.path, str(p, n));
      if (dirs.has(path) || files.has(path)) return E.EXIST;
      if (!dirs.has(parent(path))) return E.NOENT;
      dirs.add(path); return 0;
    },
    path_filestat_get(fd, flags, p, n, buf) {
      const base = fds.get(fd); if (!base) return E.BADF;
      const path = norm(base.path, str(p, n));
      if (!dirs.has(path) && !files.has(path)) return E.NOENT;
      stat(path, buf); return 0;
    },
    path_unlink_file(fd, p, n) {
      const base = fds.get(fd); if (!base) return E.BADF;
      const path = norm(base.path, str(p, n));
      if (dirs.has(path)) return E.ISDIR;
      return files.delete(path) ? 0 : E.NOENT;
    },
    path_remove_directory(fd, p, n) {
      const base = fds.get(fd); if (!base) return E.BADF;
      const path = norm(base.path, str(p, n));
      if (!dirs.has(path)) return E.NOENT;
      if ([...files.keys(), ...dirs].some((q) => parent(q) === path && q !== path)) return E.NOTEMPTY;
      dirs.delete(path); return 0;
    },
    path_rename() { return E.INVAL; },
    poll_oneoff() { return E.INVAL; },
    sched_yield() { return 0; },
  };
  const proxy = new Proxy(wasi, { get: (t, k) => t[k] || (() => E.INVAL) });
  const inst = new WebAssembly.Instance(new WebAssembly.Module(wasmBytes), { wasi_snapshot_preview1: proxy });
  mem = inst.exports.memory;
  let code = 0;
  try { inst.exports._start(); } catch (e) { if (e instanceof Exit) code = e.code; else throw e; }
  const outFiles = {};
  const prefix = opts.outPrefix || '/w/out/';
  for (const [p, b] of files) if (p.startsWith(prefix)) outFiles[p.slice(prefix.length)] = b;
  return { code, out, files: outFiles, vfs: files };
}

module.exports = { run };