// GM Decision picture for the season build: the general manager at his desk from the 95 Create Player
// background (CreateBgMap), cut out of his room so he stands on the 94 EA SPORTS background.
// Writes GMCutoutMap.map.jim (cols 14-39, rows 12-27 of the 95 screen). Run by extractSeasonAssets.js.
//
// The room is palette line 0 (teal slats, black gaps, grey wall) plus line 2 colours 9 and 15 (teal) inside the
// man's own cells. His suit is black, drawn with colour 0 and the room's black, so a mask decides what is him:
// his coloured pixels, closed (dilate, erode by 3 px) and with holes filled. Inside the mask the black is kept
// (as line 0 colour 2, the 94 black) and the room colours go; outside it everything goes.
// Line 0 colours are remapped to the 94 line 0 (95 greys -> 94 greys). Line 2 colours 9 and 15 end up unused,
// so the screen may use them (the trade stamp does).
const fs = require('fs');
const path = require('path');

const X0 = 14, Y0 = 12, CW = 26, CH = 16;			// the cut, in cells
const R = 3;										// closing radius in pixels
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
	const isRoom2 = (i) => line[i] === 2 && (col[i] === 9 || col[i] === 15);
	const isBlack = (i) => col[i] === 0 || (line[i] === 2 && (col[i] === 2 || col[i] === 4));
	let m = new Uint8Array(W * H);
	for (let i = 0; i < W * H; i++) m[i] = line[i] !== 0 && !isRoom2(i) && !isBlack(i) ? 1 : 0;
	const grow = (a, v) => {		// v = 1: dilate, v = 0: erode
		const o = new Uint8Array(W * H);
		for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
			let r = 1 - v;
			for (let dy = -R; dy <= R && r !== v; dy++) for (let dx = -R; dx <= R; dx++) {
				const yy = (y + dy + H) % H, xx = (x + dx + W) % W;
				if (a[yy * W + xx] === v) { r = v; break; }
			}
			o[y * W + x] = r;
		}
		return o;
	};
	m = grow(grow(m, 1), 0);
	const out = new Uint8Array(W * H), q = [];		// fill holes: what the border reaches is outside
	for (let y = 0; y < H; y++) for (let x = 0; x < W; x++)
		if ((x === 0 || y === 0 || x === W - 1 || y === H - 1) && !m[y * W + x]) { out[y * W + x] = 1; q.push(y * W + x); }
	while (q.length) {
		const i = q.pop(), x = i % W, y = (i / W) | 0;
		for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
			const xx = x + dx, yy = y + dy, j = yy * W + xx;
			if (xx >= 0 && yy >= 0 && xx < W && yy < H && !m[j] && !out[j]) { out[j] = 1; q.push(j); }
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
				if (line[i] === 0) c = col[i] >= 1 && col[i] <= 3 ? 0 : MAP95TO94[col[i]] || 2;
				else if (!isRoom2(i)) c = col[i] === 0 ? -1 : col[i];
			}
			if (c === -1) c = l === 0 ? 2 : (l === 2 ? 2 : 0xA);	// his black: line 0/2 colour 2, line 3 colour 10 (both 000)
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
