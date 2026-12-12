# EA NHL 94 tile bytecode (DecompressBytecode) encoder/decoder
def decode(src, pos=0):
    out=bytearray(); buf=bytearray(256); d1=0; i=pos
    def put(b):
        nonlocal d1; buf[d1]=b; out.append(b); d1=(d1+1)&255
    while True:
        op=src[i]; i+=1; hi=op>>4
        if hi<=1:
            for _ in range((op&0x1f)+1): put(src[i]); i+=1
        elif hi==2:
            for _ in range((op&15)+1): put(0)
        elif hi==3:
            b=src[i]; i+=1
            for _ in range((op&15)+3): put(b)
        else:
            rev=False
            if 4<=hi<=7: n=(op&7)+2; d=((op>>3)&7)+1
            elif hi==8: n=(op&15)+3; d=src[i]; i+=1
            elif hi==9: n=((((op<<1)|(src[i]>>7))&0x1f))+3; d=(src[i]&0x7f)+1; i+=1
            elif hi==0xA: v=(op<<8)|src[i]; n=((v>>6)&0x3f)+3; d=(src[i]&0x3f)+1; i+=1
            elif hi==0xB: v=(op<<8)|src[i]; n=((v>>5)&0x7f)+3; d=(src[i]&0x1f)+1; i+=1
            elif hi in (0xC,0xD): n=(op&3)+2; d=((op>>2)&7)+1; rev=True
            elif hi==0xE:
                n=(op&15)+3; d=src[i]; i+=1; rev=True
                if d==0: return bytes(out), i
            else: n=((((op<<1)|(src[i]>>7))&0x1f))+3; d=(src[i]&0x7f)+1; i+=1; rev=True
            s=(d1-d)&255
            for _ in range(n):
                put(buf[s]); s=(s+(-1 if rev else 1))&255

def encode(data):
    n=len(data); out=bytearray(); lit=bytearray()
    def flush():
        nonlocal lit
        while lit:
            c=lit[:32]; out.append(len(c)-1); out.extend(c); lit=lit[32:]
    # options at position p: list of (bytes_cost, length, emit)
    import itertools
    INF=10**9
    # DP backwards for optimal parse (cost in bytes), literal runs approximated as 1 byte + 1/32 overhead
    cost=[0.0]*(n+1); choice=[None]*(n+1)
    # precompute match lengths via dict of last positions per 3-gram for speed
    for p in range(n-1,-1,-1):
        best=cost[p+1]+1+1/32; ch=('L',1)
        # zeros
        z=0
        while p+z<n and data[p+z]==0 and z<16: z+=1
        for L in range(1,z+1):
            c=1+cost[p+L]
            if c<best: best,ch=c,('Z',L)
        # fill
        r=1
        while p+r<n and data[p+r]==data[p] and r<18: r+=1
        for L in range(3,r+1):
            c=2+cost[p+L]
            if c<best: best,ch=c,('F',L)
        # back copies
        for d in range(1,min(255,p)+1):
            L=0; maxL=min(130,n-p)
            while L<maxL and data[p+L]==data[p-d+L]: L+=1   # forward copy (overlap allowed)
            if L<2: continue
            for LL in range(2,L+1):
                if LL<=9 and d<=8: c=1
                elif d<=32 and LL<=130 and (LL>18 or d>255): c=2
                else: c=2
                if LL>18 and not ((d<=128 and LL<=34) or (d<=64 and LL<=66) or (d<=32 and LL<=130)): continue
                if LL<3 and not (d<=8): continue
                cc=c+cost[p+LL]
                if cc<best: best,ch=cc,('C',LL,d)
        cost[p]=best; choice[p]=ch
    p=0
    while p<n:
        ch=choice[p]
        if ch[0]=='L':
            lit.append(data[p]); p+=1; continue
        flush()
        if ch[0]=='Z': out.append(0x20|(ch[1]-1)); p+=ch[1]
        elif ch[0]=='F': out+=bytes([0x30|(ch[1]-3),data[p]]); p+=ch[1]
        else:
            L,d=ch[1],ch[2]
            if L<=9 and d<=8: out.append(0x40|((d-1)<<3)|(L-2))
            elif L<=18 and d<=255: out+=bytes([0x80|(L-3),d])
            elif L<=34 and d<=128: v=L-3; out+=bytes([0x90|(v>>1),((v&1)<<7)|(d-1)])
            elif L<=66 and d<=64: v=((L-3)<<6)|(d-1); out+=bytes([0xA0|((v>>8)&0xf),v&0xff])
            else: v=((L-3)<<5)|(d-1); out+=bytes([0xB0|((v>>8)&0xf),v&0xff])
            p+=L
    flush(); out+=b'\xe0\x00'
    return bytes(out)
