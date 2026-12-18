"""Rebuild the eyelids and the lips on a continuous 3D head.

All working coordinates are in millimetres, x points right in the frontal
view, y down the face from the crown, z forwards. Contours in the original
portrait images are only used for UV registration. Eyelids, cheek motion
and gaze remain independent of camera angle.
"""
from math import sin, cos, pi, atan2, exp, sqrt
from collections import defaultdict

SKIN, IRIS = 0, 13


def smooth(t):
    t = min(1., max(0., t))
    return t*t*(3.-2.*t)


def mix(a, b, t):
    return a+(b-a)*t


def blend(a, b, t):
    return tuple(mix(x, y, t) for x, y in zip(a, b))


# Eye fit for each actor. Inner and outer canthus offsets in portrait
# pixels, height over/under the centre of the iris, tear duct/outer corner
# y, then lip corner rise. Half width of the jaw and spacing of the eyes
# are separate measurements. Entries follow the GLB identity order.
#             med lat  up   lo    in  out  lip   IPD   jaw  cheek
FITS = (
              (31,34, 9.5, 9.1, 10,   1,  1, 63.6, .95,  .99),
              (29,33,11.5,10.4, 10,  .5,  1, 61.5, .99,  .99),
              (29,34, 7.6, 7.2,  9,   3,  2, 63.8,1.07, 1.045),
              (28,35,10., 8.7, 10,   3,  6, 62.8,1.08, 1.055),
              (29,32, 8., 8.5,  9,   1,  2, 63.0,1.02, 1.012),
              (28,33,10., 9.0, 10,   2,  5, 61.9,1.02, 1.015),
              (30,35, 9., 9.2,  9,   1,  1, 62.3,.98, .982),
              (26,32, 7., 6.8,  8,   3,  4, 63.3,1.09, 1.049),
              (28,33, 8.9,9.2, 10,   2,  5, 63.7,1.01, 1.02),
              (27,32, 9., 8.2,  9,   3,  7, 62.3,1.09, 1.075),
              (29,34, 9.5,8.8,  9,   1,  0, 64.0,1.01, 1.005),
              (29,33,10.5,10.,  9,   2,  1, 62.1,.99,  .995),
              (27,31, 8., 7.8,  9,   3,  0, 64.5,1.05, 1.032),
              (27,30, 8., 7.5,  9,   4,  1, 61.6,1.04, 1.055),
              (28,32, 6.8,6.9,  9,   2,  1, 64.2,1.08, 1.051),
              (29,33, 9.7,9.7, 10,   2,  3, 62.3,1.01, 1.016),
)


def shell(data, faces, top, eye, lip):
    """Retain the connected outer shell. Removing just a depth interval
    can leave an inside-out oral cavity projecting through the new lips.
    Keep the rim index ordering to stitch the replacement skin exactly.
    """
    base = [(x, top-h, z-26) for x, h, z in data]
    def trim(x, y, z):
        return ((z > 88 and ((abs(x)-32)/22)**2+((y-eye)/13)**2 < 1) or
                (z > 82 and (x/33)**2+((y-lip)/15)**2 < 1))
    omit = {i for i,p in enumerate(base) if trim(*p)}
    rest = [p for p in faces if omit.isdisjoint(p)]
    connected = defaultdict(set)
    for p in rest:
        for a, b in zip(p, p[1:]+p[:1]):
            connected[a].add(b)
            connected[b].add(a)
    todo = [min(connected, key=lambda i:base[i][1])]
    keep = set()
    while todo:
        i = todo.pop()
        if i in keep: continue
        keep.add(i)
        todo.extend(connected[i]-keep)
    rest = [p for p in rest if p[0] in keep]
    open_edges = set()
    for p in rest:
        for a, b in zip(p, p[1:]+p[:1]):
            if (b,a) in open_edges: open_edges.remove((b,a))
            else: open_edges.add((a,b))
    boundary = {a:b for a,b in open_edges if base[a][1]<250}
    rings = {}
    while boundary:
        first = next(iter(boundary))
        i = first
        loop = []
        while i in boundary:
            loop.append(i)
            i = boundary.pop(i)
        assert first == i and len(loop)>20, (first,i,len(loop))
        x = sum(base[k][0] for k in loop)/len(loop)
        key = -1 if x < -12 else 1 if x > 12 else 0
        rings[key] = loop
        # Gentle tangential fairing of the stepped boundaries.
        for _ in range(3):
            f = [blend(base[i],blend(base[loop[j-1]],base[loop[(j+1)%len(loop)]],.5),.51)
                 for j,i in enumerate(loop)]
            for j,i in enumerate(loop):
                base[i] = f[j]
    assert len(rings)==3
    return base, keep, rest, rings


def face(m, reference, profiles, landmarks, interp):
    n,f = m.identity,m.f
    portrait,temple,chin,nose,projection = profiles[n]
    xl,xr,yp,nx,ny,mx,my,cy,mw,nw = landmarks[f][portrait]
    inner,outer,high,low,tear,wing,corners,ipd,jaw,cheek = FITS[n]
    eye = 106.8 if f else 111.6
    lip = 174.1 if f else 181.9
    nostril = 145.9 if f else 152.9
    base_chin = 220 if f else 228
    half = ipd/2
    centre = (xl+xr)*.5
    px = (xr-xl)/ipd
    # Keep the centre of the face close to its anatomical scale.
    # A smooth transition per feature avoids local horizontal stretching.
    vertical = [(0,yp-2.02*eye),(eye-24,yp-46),(eye,yp),(nostril,ny),(lip,my),
                (base_chin,cy),(base_chin+24,cy+40)]
    def photo(x,y,z):
        a = abs(x)
        nose_w = exp(-((y-nostril+3)/21)**2)*(1-smooth((a-16)/22))
        lip_w = exp(-((y-lip)/24)**2)*(1-smooth((a-19)/26))
        u = centre+(nx-centre)*nose_w+(mx-centre)*lip_w
        k = px+(nw/19.2-px)*.58*nose_w+(mw/26.4-px)*.38*lip_w
        # Let the tail of each brow follow the temple round the side.
        brow=exp(-((y-eye+18)/12)**2)*smooth((a-41)/15)
        delta = a*k*(1+.021*brow)
        v = interp(y,vertical)
        # Both the forehead and jaw narrow away from the midpoint of a
        # portrait. Restrict the footprint before filtering the atlas so
        # that the hairline or studio background never stains the temples.
        high=smooth((eye+3-y)/54)
        low=smooth((y-lip+11)/50)
        limit=111-12*high-39*low
        if delta>limit:
            delta=limit+19*(1-exp(-(delta-limit)/19))
        u += delta if x>=0 else -delta
        w = smooth((z-39)/46)*smooth((73.5-a)/24.5)
        w *= 1-smooth((y-base_chin+9+max(0,a-17)*.57)/15)
        w *= 1-.82*smooth((y-149)/40)*smooth((a-31)/24)
        w *= smooth((v-yp+144-20*smooth((a-22)/29))/35)
        w *= 1-.68*high*smooth((a-41)/19)
        return (u,v,w)
    def geometry(x,y,z):
        a=abs(x)
        def bell(cx,cy,dx,dy):
            return exp(-((a-cx)/dx)**2-((y-cy)/dy)**2)
        width = temple+(cheek-temple)*smooth((y-78)/56)
        width += (jaw-cheek)*smooth((y-139)/64)
        # Fit the actual pupil separation separately from the cheekbones.
        width = mix(width,half/32,bell(32,eye,23,24)*smooth((z-43)/36))
        x*=width
        # Keep a little fullness at the mandibular angle, especially when
        # seen in profile or from just above a seated visitor.
        x*=1+.022*bell(41,lip+20,22,29)
        if z>43:
            depth=smooth((z-43)/37)
            # Soften the ridge and chin, and fill the buccal area just in
            # front of the masseter. Avoid an abrupt notch beneath the eye.
            z+=depth*(-nose*(.87*bell(0,eye+17,14,31)+.56*bell(3,eye+31,14,15))
                 + 2.22*bell(44,eye+24,25,29)-2.5*bell(25,eye-17,36,13)
                 + 1.05*bell(36,eye,29,13)+projection*.56*bell(0,base_chin-15,18,13)
                 - 2.8*bell(3,lip,29,25) + 3.2*bell(47,lip-6,21,27))
            x*=1+.028*bell(52,lip-1,26,27)
        if y>164:
            back=smooth((y-164)/61)*(1-smooth((z-38)/45))
            x*=1-(.148 if f else .102)*back
            z+=4*back
            w=smooth((y-198)/58)*(1-smooth((z-46)/39))
            # Gently taper below the jaw and flare where the neck meets
            # the clavicles. The collar covers the remaining cut edge.
            radius=47.5 if not f else 40.4
            flare=smooth((y-233)/40)
            rx=radius*(1+.21*flare-.21*smooth((y-275)/25))
            rz=(51 if not f else 46)+4*flare-14*smooth((y-275)/25)
            length=sqrt((x/rx)**2+((z-1)/rz)**2)
            if length>1:
                k=1-w*(1-1/length)
                x*=k
                z=1+(z-1)*k
            if z>0:
                cord=abs(x)-42+(y-196)*.29
                z+=smooth((z-1)/29)*smooth((y-184)/36)*(1-smooth((y-247)/27))*(
                    2.13*exp(-(cord/8)**2) + (1.7 if f else 3.7)*bell(0,238,9,12))
        y+=chin*.62*smooth((y-179)/40)*(1-smooth((y-228)/39))
        if z<25 and a>65 and y<171:
            x*=1-.029*smooth((a-65)/25)
        return x,y,z

    m.pivots['Lid']=((0,1744-eye,102),'Head')
    m.pivots['LowerLid']=((0,1744-eye,102),'Head')
    m.pivots['Smile']=((0,1744-lip,109),'Head')
    m.pivots['Brow']=((0,1744-eye+20,105),'Head')
    def weights(x,y,z):
        a=abs(x)
        neck=smooth((y-177)/99)*(1-smooth((z-45)/39))
        lift=(.91*exp(-((a-24)/11.6)**2-((y-lip+1)/10)**2)
              +.43*exp(-((a-42)/21)**2-((y-eye-26)/23)**2))*smooth((z-56)/37)
        # Spread the brow lift into the forehead, fading to zero at the
        # upper eyelid and temples. Pivot roll adds a little asymmetry.
        brow=(smooth((eye-y-9)/11)*(1-smooth((eye-y-21)/21))*
              smooth((z-57)/33)*smooth((a-1)/16)*(1-smooth((a-42)/20)))
        return {'Head':1-lift-neck-brow,'Smile':lift,'Spine':neck,'Brow':brow}
    def skin(x,y,z,uv=None,bone=None,tint=1):
        u,v,w=photo(x,y,z) if uv is None else uv
        a,b,c=geometry(x,y,z)
        idx=m.point((a,1744-b,c),SKIN,weights(x,y,z) if bone is None else bone,tint)
        m.detail[idx]=(u/1536,v/1024,w)
        return idx

    base,keep,faces,rims = shell(*reference,eye,lip)
    ids={}
    for i in sorted(keep):
        x,y,z=base[i]
        shade=1-.097*smooth((y-176)/56)*(1-smooth((z-40)/54))
        if y>161 and z<61:
            shade*=1-.105*smooth((y-163)/79)*smooth((z-19)/29)
        ear=smooth((abs(x)-64)/13)*(1-smooth((z-27)/21))
        # A little form at the helix, earlobe and cheek-to-ear transition.
        crease=exp(-((y-128.)/18.5)**2-((z-11)/9.5)**2)*ear
        # Recess behind the mandibular edge, over the soft tissue below
        # the chin. The edge follows the jaw instead of painting a line.
        jawline=base_chin-42+.49*max(0,min(83,z))-.057*max(0,abs(x)-31)
        shade*=1-.22*exp(-((y-jawline-6.)/14)**2)*smooth((z+11)/52)*(1-smooth((z-71)/22))
        shade*=1-.106*exp(-((y-165.)/22)**2-((z-.1)/21)**2)*smooth((abs(x)-40)/28)
        shade*=1-.094*exp(-((y-eye+19)/22.)**2)*smooth((abs(x)-48)/17)*(1-smooth((z-52)/42))
        shade*=1.-.26*crease
        shade*=1.-.067*smooth((y-208.)/18.)*smooth((266.-y)/34.)*smooth((z-10.)/30.)
        tint=(shade*(1-.028*ear),shade*(1-.144*ear),shade*(1-.164*ear))
        ids[i]=skin(x,y,z,tint=tint)
    m.polys.extend(tuple(ids[i] for i in p) for p in faces)

    def grid(rows):
        for row,after in zip(rows,rows[1:]):
            for i in range(len(row)-1):
                plate(row[i],after[i],after[i+1],row[i+1])
    def plate(*seq):
        points=[m.pos[i] for i in seq]
        area=sum(p[0]*q[2]-q[0]*p[2] for p,q in zip(points,points[1:]+points[:1]))
        m.polys.append(seq if area>=0 else tuple(reversed(seq)))
    # Zip two rings with differing vertex density. Reuse the actual indices
    # at the cut, so no new seam can open as the head turns.
    def join(label,inner,cx,cy,ratio):
        def ordered(r):
            pts=[]
            for i in r:
                x,_,h=m.pos[i]
                angle=atan2((1744-h*1000-cy)*ratio,x*1000-cx)
                pts.append((angle,i))
            pts.sort()
            return [pts[-1][0]-2*pi]+[w[0] for w in pts], [pts[-1][1]]+[w[1] for w in pts]
        aa,a=ordered(list(dict.fromkeys(inner)))
        bb,b=ordered([ids[i] for i in rims[label]])
        i=j=0
        while i<len(a)-1 or j<len(b)-1:
            if j==len(b)-1 or (i<len(a)-1 and aa[i+1]<bb[j+1]):
                plate(a[i],a[i+1],b[j])
                i+=1
            else:
                plate(a[i],b[j+1],b[j])
                j+=1

    # Build a pair of articulated upper and lower lids over the corneas.
    # The eye apertures share their canthi, including on a full blink.
    def socket(sign):
        count=24
        values=[-cos(pi*i/count) for i in range(count+1)]
        def orb(u,y):
            return 109.85-.236*u-.024*u*u-.032*y*y
        def eye_profile(p):
            arch = max(0,1-p*p)
            lift=.42*sin(4.21*n+1.7)*sign
            duct = (.65*tear+lift if p<0 else wing-.74+lift)*p*p
            # Control fold height separately from pigment in the photo.
            top = duct - high*arch**.72
            bottom = duct + low*arch**.766*(1+.115*p)
            return top,bottom
        def point(p):
            # Slightly more distance from the iris to the outer corner.
            return p*(14.08 if p<0 else 15.56)
        def fit(p):
            up,lo=eye_profile(p)
            # Leave a little of the iris covered at rest, especially on
            # high upper folds. Avoid a rounded, startled expression.
            aperture=.766 if n==1 else .802 if n==11 else .825 if high>=9.5 else .842
            return ((aperture*up+.32*(1-p*p))/px,(.836*lo+.14*(1-p*p))/px)
        glass=[]
        for j in range(9):
            row=[]
            s=j/8.
            for i,p in enumerate(values):
                if j and i in (0,count):
                    row.append(glass[0][i])
                    continue
                u=point(p)
                top,bottom=fit(p)
                y=mix(top,bottom,s)
                ap=bottom-top
                x=sign*(32+u)
                a,b,c=geometry(x,eye+y,orb(u,y)+.36)
                wu=.816*(1-s)*ap/12.
                wl=.184*s*ap/4.
                bone={'Lid':wu,'LowerLid':wl,'Head':1-wu-wl}
                k=m.point((a,1744-b,c),IRIS,bone,(ap/16.,1.,1.))
                # Local corneal coordinates in mm, positive y down.
                m.detail[k]=(a-sign*half,b-eye,s)
                row.append(k)
            glass.append(row)
        for row,after in zip(glass,glass[1:]):
            for i in range(count):
                plate(*dict.fromkeys((row[i],after[i],after[i+1],row[i+1])))

        end={}
        outer_ring=[]
        for upper in (True,False):
            rows=[]
            for j,t in enumerate((0,.042,.112,.24,.4,.585,.785,1.)):
                row=[]
                for i,p in enumerate(values):
                    if i in (0,count) and not upper:
                        row.append(end[j,i])
                        continue
                    inside=p<0
                    height=max(0,1-p*p)**.5
                    medial=point(p)
                    up,lo=fit(p)
                    ap=lo-up
                    rim=up if upper else lo
                    # The eye corner stays fixed. The upper lid travels
                    # farther and faster, the lower lid rises to meet it.
                    seal=up+.816*ap
                    if upper:
                        movement=(seal-up)/12.
                        bname='Lid'
                    else:
                        movement=(lo-seal)/4.
                        bname='LowerLid'
                    movement*=1-smooth((t-.025)/.935)
                    w={'Head':1-movement,bname:movement}
                    x=mix(medial,20.5*p,t)
                    y=mix(rim,(-11.3 if upper else 10.6)*height+1.3*p*p,t)
                    z=orb(x,y)+.36
                    # Outer rim above the eyeball, lid fold and tear trough.
                    ridge=(.88 if upper else .64)*sin(min(1,t*3.27)*pi)
                    fold=1.04*exp(-((t-.55)/.157)**2) if upper else .26*exp(-((t-.52)/.17)**2)
                    edge=(107.8-.204*x-.013*x*x+(.76 if upper else .14)
                          +(-.33 if upper else .08)*x*.44
                          +4.7*smooth((-x-13)/7)-2.62*smooth((x-11)/9))
                    if upper:edge+=1.63*height
                    depth=mix(z,edge,smooth((t-.04)/.96))+(ridge-fold)*height
                    a=sign*(32+x)
                    su=(xl if sign<0 else xr)+sign*p*(inner if inside else outer)
                    top,bottom=eye_profile(p)
                    sv=yp+(top-1.4 if upper else bottom+1.48)
                    bound=photo(sign*(32+20.5*p),eye+(-11.3 if upper else 10.6)*height+1.3*p*p,edge)
                    uv=(mix(su,bound[0],t),mix(sv,bound[1],t),1.)
                    tone=1.
                    if upper:
                        tone-=(.6+.4*height)*(.978 if j==0 else .924 if j==1 else .49 if j==2 else .16 if j==4 else 0.)
                    else:
                        tone-=(.4+.6*height)*(.51 if j==0 else .23 if j==1 else .06 if j==2 else 0.)
                    k=skin(a,eye+y,depth,uv,w,tone)
                    row.append(k)
                    if upper and i in (0,count):end[j,i]=k
                rows.append(row)
            grid(rows)
            outer_ring+=rows[-1]
            if upper:
                # Fine curved lashes grow from the moving upper margin.
                # No cutout layer, and no extra draw call on the character.
                import random
                rng=random.Random(n*335+sign*7)
                total=52 if f else 39
                for k in range(total):
                    v=(k+rng.random())/total
                    p=-.76+1.692*v
                    u=point(p)
                    up,lo=fit(p)
                    w=.816*(lo-up)/12.
                    bone={'Head':1-w,'Lid':w}
                    x,y,z=geometry(sign*(32+u),eye+up-.32,orb(u,up)+.46)
                    length=(4.79 if f else 3.17)*rng.uniform(.72,1.05)*(.49+.51*sin(v*2.87))
                    sweep=.238+.4*p+rng.uniform(-.11,.12)
                    curl=rng.uniform(.2,.37)+(.093 if f else 0)
                    width=rng.uniform(.059,.117)
                    lines=[]
                    for t in (0,.47,1):
                        kx=x+sign*t*length*sweep
                        ky=1744-y+length*(curl*t*t-.069*t)
                        kz=z+length*t*(1-.26*sweep)
                        pair=[m.point((kx+a*width*(1-.94*t),ky,kz),7,bone,.895) for a in (-1,1)]
                        m.fine.update(pair)
                        lines.append(pair)
                    for r,q in zip(lines,lines[1:]):
                        m.polys.append((r[0],q[0],q[1],r[1]))
        join(sign,outer_ring,sign*half,eye,1.82)
    socket(-1)
    socket(1)

    # Upper and lower lip volumes share one closed midline, so compressed
    # LODs cannot expose dark triangles from a second mouth mesh.
    rows=[]
    count=32
    across=[-cos(i*pi/count) for i in range(count+1)]
    bands=(-1,-.825,-.67,-.53,-.415,-.30,-.18,-.10,-.042,0,.048,.114,.22,.37,.54,.71,.86,1)
    for band in bands:
        row=[]
        for i,u in enumerate(across):
            if rows and i in (0,count):
                row.append(rows[0][i])
                continue
            x=30.6*u
            a=abs(x)
            arc=sqrt(max(0.,1-u*u))
            edge=1-smooth((a-13)/14)
            d=band*12.8*arc
            y=lip+d-(corners/px)*min(1,(a/25.)**1.9)*(1-band*band)
            rise=2.66*exp(-((d+4.2-.53*exp(-(x/3)**2))/3.94)**2)
            rise+=2.62*exp(-((d-4.6)/4.32)**2)
            rise-=.89*exp(-(d/.96)**2)
            # The lips meet without an open slot. Suppress sculpted creases
            # at the outer corners where the portrait already has a shadow.
            base_z=123.62- .0137*x*x + (1.98 if f else 0) - .174*d
            z=base_z + rise*edge + (.46 if d<0 else .23)*arc
            row.append(skin(x,y,z))
        rows.append(row)
    for row,after in zip(rows,rows[1:]):
        for i in range(count):
            plate(*dict.fromkeys((row[i],after[i],after[i+1],row[i+1])))
    join(0,rows[0]+rows[-1],0,lip,2.2)
