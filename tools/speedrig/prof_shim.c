/* Cycle profiler for Genesis Plus GX (HOOK_CPU build): every 68k instruction's cycles are added to
 * the address it started at. prof_tab[pc/2] (pc < 4 MB) counts master cycles (68k cycles x 7);
 * code running inside the vertical blank interrupt goes to prof_tab[0x200000 + pc/2]; prof_counts gives
 * how many times each instruction ran. */
#include <stdint.h>
#include <string.h>
#include "shared.h"
#include "debug/cpuhook.h"
#define N 0x200000
static uint32_t tab[2 * N], cnt[N];
static uint32_t last_pc = 0xFFFFFFFF, irq_pc, in_irq_sp;
static int last_cyc, on, in_irq;
/* watch: up to 8 addresses; each time one starts, log (which, frame number set by the caller, a2, a3, cycle) */
#define WLOG 0x100000
static uint32_t watch_pc[8], wlog[WLOG][5], wframe; static int nwatch, nlog;
static void hook(hook_type_t type, int width, unsigned int address, unsigned int value) {
  (void)width; (void)value;
  if (type != HOOK_M68K_E) return;
  int c = m68k.cycles;
  int d = c - last_cyc;                 /* m68k.cycles restarts each frame: skip that step */
  if (on && last_pc < 0x400000 && d > 0 && d < 7 * 400) tab[(in_irq ? N : 0) + (last_pc >> 1)] += (uint32_t)d;
  last_cyc = c; last_pc = address;
  if (on && address < 0x400000) cnt[address >> 1]++;
  for (int w = 0; w < nwatch; w++) if (address == watch_pc[w] && nlog < WLOG) {
    uint32_t *e = wlog[nlog++]; e[0] = w; e[1] = wframe;
    e[2] = m68k_get_reg(M68K_REG_A2); e[3] = m68k_get_reg(M68K_REG_A3); e[4] = m68k.cycles; }
  uint32_t sp = m68k_get_reg(M68K_REG_A7);
  if (!in_irq && address == irq_pc) { in_irq = 1; in_irq_sp = sp + 6; }
  else if (in_irq && sp >= in_irq_sp) in_irq = 0;
}
void prof_install(uint32_t vblank_pc) { irq_pc = vblank_pc; set_cpu_hook(hook); }
void prof_enable(int e) { on = e; }
void prof_get(uint32_t *out) { memcpy(out, tab, sizeof tab); }
void prof_counts(uint32_t *out) { memcpy(out, cnt, sizeof cnt); }
void prof_clear(void) { memset(tab, 0, sizeof tab); memset(cnt, 0, sizeof cnt); }
void prof_watch(int n, const uint32_t *pcs) { nwatch = n; memcpy(watch_pc, pcs, n * 4); nlog = 0; }
void prof_frame(uint32_t f) { wframe = f; }
int prof_watch_get(uint32_t *out, int max) { int n = nlog < max ? nlog : max; memcpy(out, wlog, n * 20); nlog = 0; return n; }
