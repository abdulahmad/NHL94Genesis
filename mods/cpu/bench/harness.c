/* harness.c: a headless libretro front end for CPU opponent benches on the NHL 94 ROM (mods/cpu/bench/README.md).
 * Boots the ROM in Genesis Plus GX, presses through to a game (30-second periods made 300 by poking the clock), and in
 * every game frame makes both pads give up their teams (cont1team / cont2team 0), so the computer plays both sides.
 * Prints each period's score, shots and the probe mod's counters (idle spins, game loops, lag frames).
 * usage: harness CORE ROM FRAMES MASK SEED [PERIOD_SECONDS] [LEVEL]
 *   MASK: the teams that play the CPU Opponent level (1 home, 2 away, 3 both; CpuBench), -1 no pokes at all
 *   POKE=off=val,off=val (hex): words written at PALflag+off with the bench's pokes (e.g. the difficulty mod's step)
 *   SEED: XORed into the game's random seed at the first game frame, so each game plays out differently
 *   LEVEL: CpuLevel to poke (0 Original, 1 Human-like); left out, none (a ROM without the mod)
 * The RAM addresses are the stock ROM's (ram94.asm; PALflag from the listing). */
#include <dlfcn.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>
#include <stdbool.h>
#include <stdarg.h>

struct retro_game_info { const char *path; const void *data; size_t size; const char *meta; };
struct retro_variable { const char *key; const char *value; };
struct retro_log_callback { void (*log)(int level, const char *fmt, ...); };

static void (*r_init)(void), (*r_run)(void), (*r_set_env)(bool (*)(unsigned, void *));
static void (*r_set_video)(void *), (*r_set_audio)(void *), (*r_set_audio_batch)(void *), (*r_set_poll)(void *), (*r_set_state)(void *);
static bool (*r_load)(const struct retro_game_info *);
static void *(*r_mem)(unsigned);
static size_t (*r_memsz)(unsigned);
static void (*r_set_cport)(unsigned, unsigned);

static unsigned pixfmt; static const void *lastfb; static unsigned lastw, lasth; static size_t lastp;
static void logf_(int l, const char *f, ...) { (void)l; (void)f; }
static bool env(unsigned cmd, void *data)
{
    switch (cmd) {
    case 9: case 31: *(const char **)data = "/tmp"; return true;
    case 10: pixfmt = *(const unsigned *)data; return true;
    case 27: ((struct retro_log_callback *)data)->log = logf_; return true;
    case 15: ((struct retro_variable *)data)->value = NULL; return false;
    case 3: *(bool *)data = true; return true;
    default: return false;
    }
}
static void video(const void *d, unsigned w, unsigned h, size_t p) { if (d) { lastfb = d; lastw = w; lasth = h; lastp = p; } }
static void shot(int fr)   /* the last picture as a PPM (SHOT=frame,frame,...) */
{
    char name[64]; snprintf(name, sizeof name, "shot_%d.ppm", fr);
    FILE *f = fopen(name, "wb"); if (!f || !lastfb) return;
    fprintf(f, "P6 %u %u 255\n", lastw, lasth);
    for (unsigned y = 0; y < lasth; y++) for (unsigned x = 0; x < lastw; x++) {
        const uint8_t *row = (const uint8_t *)lastfb + y * lastp; uint8_t rgb[3];
        if (pixfmt == 1) { uint32_t v = ((const uint32_t *)row)[x]; rgb[0] = v >> 16; rgb[1] = v >> 8; rgb[2] = v; }
        else { uint16_t v = ((const uint16_t *)row)[x]; rgb[0] = (v >> 11) << 3; rgb[1] = ((v >> 5) & 63) << 2; rgb[2] = (v & 31) << 3; }
        fwrite(rgb, 1, 3, f);
    }
    fclose(f);
}
static void audio(int16_t l, int16_t r) { (void)l; (void)r; }
static size_t audio_batch(const int16_t *d, size_t f) { (void)d; return f; }
static void poll(void) {}
static unsigned pad;   /* bits: genesis A B C START UP DOWN LEFT RIGHT */
static int16_t state(unsigned port, unsigned dev, unsigned idx, unsigned id)
{
    (void)dev; (void)idx;
    if (port != 0) return 0;
    switch (id) {
    case 1: return !!(pad & 1);   /* Y -> A */
    case 0: return !!(pad & 2);   /* B -> B */
    case 8: return !!(pad & 4);   /* A -> C */
    case 3: return !!(pad & 8);
    case 4: return !!(pad & 16);
    case 5: return !!(pad & 32);
    case 6: return !!(pad & 64);
    case 7: return !!(pad & 128);
    }
    return 0;
}

static uint8_t *ram;
static unsigned rd8(uint32_t a) { return ram[(a & 0xFFFF) ^ 1]; }
static unsigned rd16(uint32_t a) { return (rd8(a) << 8) | rd8(a + 1); }
static uint32_t rd32(uint32_t a) { return ((uint32_t)rd16(a) << 16) | rd16(a + 2); }
static void wr8(uint32_t a, unsigned v) { ram[(a & 0xFFFF) ^ 1] = (uint8_t)v; }
static void wr16(uint32_t a, unsigned v) { wr8(a, v >> 8); wr8(a + 1, v); }

#define PALFLAG 0xFFDEF2
#define CONT1 0xFFC328
#define CONT2 0xFFC32A
#define C1P 0xFFC320
#define C2P 0xFFC322
#define CLOCK 0xFFC468
#define GSP 0xFFC466
#define TM1 0xFFC6CE
#define TM2 0xFFCA32
#define SEED 0xFFD066
#define GMODE 0xFFC2EA

int main(int argc, char **argv)
{
    if (argc < 4) { fprintf(stderr, "usage: h core rom frames [bench_mask] [seedframes] [period_secs]\n"); return 1; }
    int frames = atoi(argv[3]);
    int bench = argc > 4 ? atoi(argv[4]) : 0;   /* -1: no bench pokes (humans idle); else CpuBench mask */
    int off = argc > 5 ? atoi(argv[5]) : 0;
    int secs = argc > 6 ? atoi(argv[6]) : 300;
    int level = argc > 7 ? atoi(argv[7]) : -1;
    int start = getenv("START") ? atoi(getenv("START")) : 30;   /* the period clock at a period's start: 30 (the old setup), 600 (10 minutes) */
    void *h = dlopen(argv[1], RTLD_NOW);
    if (!h) { fprintf(stderr, "%s\n", dlerror()); return 1; }
#define L(v, n) *(void **)&v = dlsym(h, n)
    L(r_init, "retro_init"); L(r_run, "retro_run"); L(r_set_env, "retro_set_environment");
    L(r_set_video, "retro_set_video_refresh"); L(r_set_audio, "retro_set_audio_sample"); L(r_set_audio_batch, "retro_set_audio_sample_batch");
    L(r_set_poll, "retro_set_input_poll"); L(r_set_state, "retro_set_input_state"); L(r_load, "retro_load_game");
    L(r_mem, "retro_get_memory_data"); L(r_memsz, "retro_get_memory_size"); L(r_set_cport, "retro_set_controller_port_device");
    r_set_env(env); r_init();
    r_set_video(video); r_set_audio(audio); r_set_audio_batch(audio_batch); r_set_poll(poll); r_set_state(state);
    FILE *f = fopen(argv[2], "rb"); fseek(f, 0, SEEK_END); long n = ftell(f); fseek(f, 0, SEEK_SET);
    void *buf = malloc(n); if (fread(buf, 1, n, f) != (size_t)n) { fprintf(stderr, "short read\n"); return 1; } fclose(f);
    struct retro_game_info gi = { argv[2], buf, (size_t)n, NULL };
    if (!r_load(&gi)) { fprintf(stderr, "load failed\n"); return 1; }
    r_set_cport(0, 1); r_set_cport(1, 1);
    ram = r_mem(2);
    if (!ram || r_memsz(2) != 0x10000) { fprintf(stderr, "no ram\n"); return 1; }
    /* script (frames from power on) */
    static struct { int f; unsigned p; } sc2[64];
    struct { int f; unsigned p; } sc[8] = { {1200, 8}, {1206, 0}, {1320, 8}, {1326, 0}, {1800, 8 | 1 | 4}, {1812, 0}, {2400, 8}, {2406, 0} };
    int nsc = 8;
    if (getenv("INPUT")) { nsc = 0; for (char *p = getenv("INPUT"); *p && nsc < 64; ) { sc2[nsc].f = (int)strtol(p, &p, 10); if (*p == ':') p++; sc2[nsc].p = (unsigned)strtol(p, &p, 10); nsc++; if (*p == ',') p++; } }
    else memcpy(sc2, sc, sizeof sc);
    int seeded = 0, si = 0, last_clock = -1, playing = 0;
    uint32_t pi0 = 0, pl0 = 0, pg0 = 0;
    long zero_idle = 0, play_frames = 0; uint32_t last_idle = 0, last_loops = 0;
    for (int fr = 0; fr < frames; fr++) {
        while (si < nsc && sc2[si].f == fr) pad = sc2[si++].p;
        r_run();
        if (getenv("SHOT")) { char b[16]; snprintf(b, sizeof b, ",%d,", fr); char l[512]; snprintf(l, sizeof l, ",%s,", getenv("SHOT")); if (strstr(l, b)) shot(fr); }
        uint32_t idle = rd32(PALFLAG + 0x740), loops = rd32(PALFLAG + 0x744), lag = rd32(PALFLAG + 0x748);
        int inloop = loops != last_loops; last_loops = loops;
        if (!inloop) { last_idle = idle; continue; }
        if (bench >= 0) {
            wr16(CONT1, 0); wr16(CONT2, 0); wr16(C1P, 0xFFFF); wr16(C2P, 0xFFFF);
            wr16(PALFLAG + 0x720, 0xB700 | bench); if (level >= 0) { wr16(PALFLAG + 0x702, level); wr16(PALFLAG + 0x704, 0xC9A1); }
            if (getenv("POKE")) for (char *p = getenv("POKE"); *p; ) { unsigned o = (unsigned)strtoul(p, &p, 16); if (*p == '=') p++; unsigned v = (unsigned)strtoul(p, &p, 16); wr16(PALFLAG + o, v); if (*p == ',') p++; else break; }
        }
        if (!seeded) { seeded = 1; uint32_t sd = rd32(SEED) ^ (uint32_t)off * 0x9E3779B1u; wr16(SEED, sd >> 16); wr16(SEED + 2, sd); }
        int clock = (int16_t)rd16(CLOCK);
        if (clock == start && last_clock != start && last_clock != start + 1 && !playing) {
            wr16(CLOCK, secs); clock = secs; playing = 1;
            pi0 = idle; pl0 = loops; pg0 = lag;
        }
        if (playing) {
            play_frames++;
            if (idle == last_idle) zero_idle++;
        }
        last_idle = idle;
        if (playing && clock == 0 && last_clock > 0) {
            printf("period %d: score %d-%d shots %d-%d idle %u loops %u lag %u frames %ld zeroidle %ld\n", (int16_t)rd16(GSP) + 1,
                   (int16_t)rd16(TM1 + 0xC), (int16_t)rd16(TM2 + 0xC), (int16_t)rd16(TM1), (int16_t)rd16(TM2),
                   idle - pi0, loops - pl0, lag - pg0, play_frames, zero_idle);
            fflush(stdout);
            playing = 0; play_frames = 0; zero_idle = 0;
        }
        last_clock = clock;
    }
    if (getenv("CNT")) { printf("loops %u:", rd32(PALFLAG + 0x744)); for (int i = 0; i < 10; i++) printf(" %u", rd32(PALFLAG + 0x760 + 4 * i)); printf("\n"); }
    printf("end frame %d clock %d gsp %d score %d-%d gmode %04X\n", frames, (int16_t)rd16(CLOCK), (int16_t)rd16(GSP), (int16_t)rd16(TM1 + 0xC), (int16_t)rd16(TM2 + 0xC), rd16(GMODE));
    return 0;
}
