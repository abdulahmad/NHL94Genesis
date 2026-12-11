import struct, numpy as np
def load(path, lo=0, hi=99999):
    b=open(path,'rb').read(); out={}
    if b[:4]!=b'SHPI': return out
    n=struct.unpack('<I',b[8:12])[0]
    for i in range(n):
        tag=b[16+8*i:20+8*i]
        if tag[:1]==b'!': continue
        try: num=int(tag.decode('latin1').strip('\0 '))
        except: continue
        off=struct.unpack('<I',b[20+8*i:24+8*i])[0]
        w,h=struct.unpack('<hh',b[off+4:off+8]); xo,yo=struct.unpack('<hh',b[off+8:off+12])
        px=[]; j=off+16; need=w*h
        while len(px)<need and j<len(b):
            c=b[j]; j+=1
            if c==0: break
            if c>=128: k=256-c; px+=b[j:j+k]; j+=k
            else: px+=[b[j]]*c; j+=1
        if len(px)<need or not (lo<=num<=hi): continue
        out[num]=(np.array(px[:need],np.uint8).reshape(h,w),xo,yo)
    return out
if __name__=='__main__':
    import paths; P=paths.PPV+'/'
    for f in (P+'X94G.PPV',P+'X93G.PPV',paths.GAPS+'/XGAP.PPV'):
        d=load(f); print(f.split('/')[-1],len(d),sorted(d)[:80])
