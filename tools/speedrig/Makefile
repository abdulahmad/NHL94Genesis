# speedprof.so: Genesis Plus GX (built with HOOK_CPU=1, see README.md) + the cycle profiler.
GPGX ?= $(abspath ../../../NHL94Genesis-C-Port)/ref/gpgx
OUT  ?= /tmp/speedrig/speedprof.so
OBJS := $(filter-out %/oracle_shim.o,$(shell find $(GPGX) -name '*.o'))
DEFS := -DUSE_LIBTREMOR -DUSE_LIBCHDR -DHAVE_LROUND -DHAVE_STDINT_H -DZ7_ST -DHAVE_SYS_PARAM_H -DHOOK_CPU \
  -DUSE_16BPP_RENDERING -DFRONTEND_SUPPORTS_RGB565 -DLSB_FIRST -DBYTE_ORDER=LITTLE_ENDIAN -DHAVE_ZLIB \
  -DMAXROMSIZE=33554432 -D__LIBRETRO__ -DUSE_LIBRETRO_VFS -DM68K_OVERCLOCK_SHIFT=20 -DZ80_OVERCLOCK_SHIFT=20 \
  -DHAVE_YM3438_CORE -DHAVE_OPLL_CORE -DINLINE="static inline"
INCS := -I$(GPGX)/core -I$(GPGX)/core/z80 -I$(GPGX)/core/m68k -I$(GPGX)/core/ntsc -I$(GPGX)/core/sound \
  -I$(GPGX)/core/input_hw -I$(GPGX)/core/cd_hw -I$(GPGX)/core/cart_hw -I$(GPGX)/core/cart_hw/svp -I$(GPGX)/core/debug \
  -I$(GPGX)/core/cd_hw/libchdr/include -I$(GPGX)/libretro -I$(GPGX)/libretro/libretro-common/include
$(OUT): prof_shim.c
	@mkdir -p $(dir $(OUT))
	@$(CC) -O2 -fPIC -std=gnu11 $(DEFS) $(INCS) -c prof_shim.c -o $(dir $(OUT))prof_shim.o
	@$(CC) -shared -o $@ $(dir $(OUT))prof_shim.o $(OBJS) -lm
