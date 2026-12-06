// GM Decision picture for the season build: the general manager at his desk from the 95 Create Player
// background (CreateBgMap), cut out of his room so he stands on the 94 EA SPORTS background.
// Writes GMCutoutMap.map.jim (cols 12-39, rows 12-27 of the 95 screen). Run by extractSeasonAssets.js.
//
// Line 0 colours are remapped to the 94 line 0 (95 greys -> 94 greys). His black is drawn with a real black,
// not colour 0. Line 2 colours 9 and 15 (teal) stay in his suit shading, so the trade stamp must not use them.
const fs = require('fs');
const path = require('path');

const X0 = 12, Y0 = 12, CW = 28, CH = 16;			// the cut, in cells
const MAP95TO94 = [0, 2, 0xE, 0xC, 4, 8, 7, 7, 6, 4, 3, 2, 0xB, 0xB, 0xC, 0xE];	// as Bitmap95In94

function cutGM(dir) {
	const d = fs.readFileSync(path.join(dir, 'CreateBgMap.map.jim'));
	const po = d.readUInt32BE(0), mo = d.readUInt32BE(4), n = d.readUInt16BE(8);
	const w = d.readUInt16BE(mo), h = d.readUInt16BE(mo + 2);
	const W = w * 8, H = h * 8;
	const line = new Uint8Array(W * H), col = new Uint8Array(W * H);
	for (let ty = 0; ty < h; ty++) for (let tx = 0; tx < w; tx++) {
		const e = d.readUInt16BE(mo + 4 + (ty * w + tx) * 2);
		const t = e & 0x7ff, l = (e >> 13) & 3, hf = e & 0x800, vf = e & 0x1000;
		for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
			const sx = hf ? 7 - x : x, sy = vf ? 7 - y : y;
			const b = t < n ? d[10 + t * 32 + sy * 4 + (sx >> 1)] : 0;
			const i = (ty * 8 + y) * W + tx * 8 + x;
			line[i] = l; col[i] = sx & 1 ? b & 15 : b >> 4;
		}
	}
	// The room: teal (line 0 colours 1-3, line 2 colours 9 and 15), the grey wall on the right, the black gaps
	// between the slats (black runs of 3 px or less with teal above and below) and his shadow on the wall (black
	// in line 0 cells, line 2 colour 4). Teal and black are also in his suit, so only what is joined to the room
	// above him or at the sides goes.
	const P = (x, y) => y * W + x;
	const teal = (i) => (line[i] === 0 && col[i] >= 1 && col[i] <= 3) || (line[i] === 2 && (col[i] === 9 || col[i] === 15));
	const black = (i) => col[i] === 0 || (line[i] === 0 && col[i] === 11) || (line[i] === 2 && (col[i] === 2 || col[i] === 4)) || (line[i] === 3 && col[i] === 10);
	const wall = (x, y) => { const i = P(x, y); return line[i] === 0 && x >= 296 && y < 208 && col[i] >= 4 && col[i] <= 10; };
	const T = new Uint8Array(W * H), gap = new Uint8Array(W * H);
	for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) T[P(x, y)] = teal(P(x, y)) || wall(x, y) ? 1 : 0;
	for (let x = 0; x < W; x++) for (let y = 0; y < H;) {
		if (!black(P(x, y))) { y++; continue; }
		const y0 = y;
		while (y < H && black(P(x, y))) y++;
		if (y - y0 <= 3 && y0 > 0 && y < H && T[P(x, y0 - 1)] && T[P(x, y)]) for (let k = y0; k < y; k++) gap[P(x, k)] = 1;
	}
	const rem = (i) => T[i] || gap[i] || (black(i) && (line[i] === 0 || (line[i] === 2 && col[i] === 4)));
	const out = new Uint8Array(W * H), q = [];
	const seed = (x, y) => { const i = P(x, y); if (rem(i) && !out[i]) { out[i] = 1; q.push(i); } };
	for (let y = 0; y < Y0 * 8; y++) for (let x = 0; x < W; x++) seed(x, y);
	for (let y = 0; y < H; y++) { seed(0, y); seed(W - 1, y); }
	while (q.length) {
		const i = q.pop(), x = i % W, y = (i / W) | 0;
		for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
			const xx = x + dx, yy = y + dy;
			if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
			const j = P(xx, yy);
			if (!out[j] && rem(j)) { out[j] = 1; q.push(j); }
		}
	}
	const tiles = [Buffer.alloc(32)], index = new Map([[tiles[0].toString('hex'), 0]]);
	const map = Buffer.alloc(4 + CW * CH * 2);
	map.writeUInt16BE(CW, 0); map.writeUInt16BE(CH, 2);
	for (let cy = 0; cy < CH; cy++) for (let cx = 0; cx < CW; cx++) {
		const tile = Buffer.alloc(32);
		let l = line[((Y0 + cy) * 8) * W + (X0 + cx) * 8];
		for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
			const i = ((Y0 + cy) * 8 + y) * W + (X0 + cx) * 8 + x;
			let c = 0;
			if (!out[i]) {
				if (black(i)) c = l === 3 ? 0xA : 2;		// his black: line 0/2 colour 2, line 3 colour 10 (all 000)
				else c = l === 0 ? MAP95TO94[col[i]] : col[i];
			}
			tile[y * 4 + (x >> 1)] |= x & 1 ? c : c << 4;
		}
		const k = tile.toString('hex');
		let t = index.get(k);
		if (t === undefined) { t = tiles.length; tiles.push(tile); index.set(k, t); }
		map.writeUInt16BE(t === 0 ? 0 : (l << 13) | t, 4 + (cy * CW + cx) * 2);
	}
	const head = Buffer.alloc(10);
	const palOff = 10 + tiles.length * 32;
	head.writeUInt32BE(palOff, 0); head.writeUInt32BE(palOff + 128, 4); head.writeUInt16BE(tiles.length, 8);
	const jim = Buffer.concat([head, ...tiles, d.subarray(po, po + 128), map]);
	fs.writeFileSync(path.join(dir, 'GMCutoutMap.map.jim'), jim);
	fs.writeFileSync(path.join(dir, 'gmcutoutmap.map.jim'), jim);
	return tiles.length;
}

module.exports = { cutGM };
if (require.main === module) console.log('GM cut-out tiles', cutGM(process.argv[2]));
