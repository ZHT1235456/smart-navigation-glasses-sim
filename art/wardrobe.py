"""Tops, shoulder bags and backpacks. Atlas landmarks are in source pixels."""
from math import pi, sin, cos, sqrt, copysign, exp
from portraits import COAT, BAG, TRIM, INK, GOLD, PANT, TEE, LINING, smooth, interp

# Centre, neck seam, bottom hem, approximate half panel width, sleeve ends.
PANELS=[
    (194,68,464,119,52,499), (576,74,476,117,435,499),
    (960,40,501,104,814,449), (1344,56,497,106,1209,193),
    (193,579,1013,107,51,724), (577,580,988,111,435,994),
    (960,549,1001,109,815,994), (1345,573,1008,108,1206,996),
]
def sleeve_uv(m, first, rows, side, factor):
    x0,y0,hem,_,wrist,bottom=PANELS[m.n]
    short=m.n in (3,4)
    minimum=1190 if short else 857
    for i in range(first,len(m.pos)):
        x,z,h=m.pos[i]
        x,z,h=x*1000,-z*1000,h*1000
        off=interp(h,[(r[0],r[1]) for r in rows])
        radius=interp(h,[(r[0],r[2]*factor) for r in rows])
        u=(x*side-m.shoulder-off)/radius
        t=smooth((h-minimum)/(1435-minimum))
        # Follow the long sleeve's axis across the forearm. At the shoulder
        # the woven texture fades into the yoke.
        cx=wrist-17*sin(t*pi)+13*t
        v=bottom-(bottom-y0-32)*(h-minimum)/(1430-minimum)
        v=max(y0+15,min(bottom,v))
        px=cx-u*min(20,15+(.8-t)*6)
        if side>0:px=x0*2-px
        weight=.68*smooth((1442-h)/73)
        m.detail[i]=(px/1536,v/1024,weight)

def jacket(m,torso):
    n=m.n
    x0,y0,end,width,_,_=PANELS[n]
    # Each top has its own waist ease, hem, shoulder cut and collar height.
    hem=[927,917,836,961,953,976,925,911][n]
    width_factor=[.96,1.02,.99,.96,.93,.93,1.01,.974][n]*m.fit
    deep=[.962,1.01,1.01,.914,.917,.957,.99,.94][n]
    cuff=n in (0,1,6,7)
    slim=m.f and n not in (1,6)
    rings=[]
    heights=[
        (hem,-3,195 if cuff else 219,142 if cuff else 151),
        (hem+9,-1,199 if cuff else 218,147 if cuff else 149),
        (hem+32,1,201 if cuff else 216,150 if cuff else 148),
        (hem+53,0,206 if cuff else 214,150),
        (hem+65,2,216 if cuff else 211,152),
        (1049,5,200,137),(1062,6,198,134),(1087,8,194,133),
        (1104,9,189,130),(1133,8,183 if slim else 194,122),
        (1169,8,182 if slim else 195,124),(1204,9,192 if slim else 199,129),
        (1247,9,202,137),(1282,7,205,141),(1313,7,209,139),
        (1357,6,211,129),(1394,1,209,111),(1419,1,198,101),
        (1431,3,179,95),(1447,3,147,86),(1466,4,91,74),(1475,6,68,67),
        (1478,6,61,61),(1460,6,54,56),
    ]
    for row,(h0,zc,w,d) in enumerate(heights):
        w*=width_factor
        d*=deep
        ring=[]
        for j in range(48):
            a=2*pi*j/48
            sx=copysign(abs(sin(a))**.91,sin(a))
            sz=copysign(abs(cos(a))**.91,cos(a))
            ox=abs(sx)
            lively=.58 if n in (2,5,7) else 1
            ruching=(.3+.7*ox)*lively*(1-smooth((h0-1237)/110))
            variation=sin(7*a+h0*.016)+.44*sin(11*a-h0*.064)+.44*cos(17*a+h0*.018)
            wrinkle=2.1*variation+4.1*sin(h0*.071+sx*6)*ruching
            if (row<3 and cuff) or h0>1451:wrinkle*=.18
            h=h0+2.3*sin(4*a-h0*.016)*ruching
            x=sx*(w+wrinkle)
            z=zc+sz*(d+wrinkle)
            # Modelled placket, soft lapels, pouch and folded waist ribbing.
            if sz>0:
                if n in (0,6):z+=3.6*exp(-(x/8.4)**2)
                if n==1:z+=6*smooth((h-963)/16)*smooth((1156-h-abs(x)*.56)/14)
                if n==2:
                    z+=5.4*exp(-((abs(x)-31-.56*(h-1305))/16)**2)*smooth((h-1233)/37)
                    z+=4.7*smooth((h-1090)/10)*smooth((1150-h)/10)
            shade=.976+wrinkle*.009
            if row<2:shade*=.88
            if row==0:shade*=.79
            if row>=21:shade*=.82
            # Shoulder straps cast a narrow ambient shadow.
            if m.pack and h>1113 and z>45:
                shade*=1-.21*exp(-((abs(x)-m.shoulder*.707)/18)**2)
            tail=torso(x,h,z)
            if h<934:
                a=.51*smooth((940-h)/103)
                t=smooth((x+42)/84)
                tail={'Hips':1-a,'ThighL':a*t,'ThighR':a*(1-t)}
            idx=m.point((x,h,z),COAT,tail,shade)
            # Necklines slope down in the centre. Keep zips and plackets
            # aligned to the centre seam through every change of section.
            t=max(0,min(1,(1478-h)/(1478-hem)))
            radius=213 if n!=2 else 200
            u=x0+width*x/(width_factor*radius)
            v=y0+t*(end-y0)-smooth((h-1279)/186)*14*ox
            v+=4*wrinkle/7
            mask=smooth((sz+.08)/.42)*smooth((1482-h)/17)
            if row==len(heights)-1:mask=0
            if sz<0 and n in (3,7):
                v=max(y0+56,v)
                mask=smooth((-sz+.1)/.41)
            m.detail[idx]=(u/1536,max(y0-5,min(end+1,v))/1024,mask)
            ring.append(idx)
        rings.append(ring)
    m.bands(rings,False)
    # Recessed collar with a dark inner seam instead of a solid disk.
    h=[1496,1482,1498,1481,1485,1487,1500,1490][n]
    color=TEE if n==2 else COAT
    m.loft([(0,1463,1,72,70),(0,1475,5,72,70),(0,h-3,5,66,65),(0,h,5,63,62),
            (0,h+1,5,58,59),(0,h-9,5,54,57)],color,'Spine',32,tint=.84)
    if n==1:
        m.oval(0,1415,-81,165,104,84,COAT,'Spine',28,.82)
    if n==7 and m.identity==13:
        # A folded scarf has a recessed opening around the throat, a
        # rolled edge and asymmetric knit folds that overlap on one side.
        rings=[]
        for j,(h,w,d,slope,tone) in enumerate([
            (1413,91,94,.2,.68),(1426,108,111,.32,.75),(1442,112,110,.64,.92),
            (1449,104,102,.77,.66),(1455,108,105,.91,.83),(1464,109,107,1,1),
            (1477,101,99,.8,.92),(1480,96,87,.68,.63),(1484,94,88,.71,.97),
            (1493,91,86,.8,1),(1501,82,72,.68,.84),(1503,64,64,.63,.68),
            (1497,52,53,.53,.53),(1478,47,47,.26,.48)]):
            ring=[]
            for k in range(48):
                t=2*pi*k/48
                wave=sin(t*6+.003*h)+.67*sin(11*t-h*.04)
                dy=9.8*sin(t-.12)+3.3*cos(3*t-1.36)+wave*1.56
                x=(w+wave)*sin(t)
                z=9+(d+wave)*cos(t)
                v=m.point((x,h+slope*dy,z),TRIM,'Spine',tone*(1+.035*wave))
                ring.append(v)
            rings.append(ring)
        m.bands(rings,cap=False)

def accessories(m,torso):
    if m.pack:
        # Slim rounded pack with an arched top and inset pocket.
        size=.88 if m.f else 1
        def pack(rows,shade=1):
            m.loft([(0,h,z,w*size,d) for h,z,w,d in rows],BAG,'Spine',24,square=.71,tint=shade)
        pack([(1048,-176,103,46),(1052,-177,133,67),(1065,-177,146,73),
              (1127,-177,152,79),(1274,-167,149,83),(1365,-151,134,78),
              (1403,-141,114,70),(1430,-133,84,54),(1441,-133,61,34),(1445,-131,32,16)])
        pack([(1078,-241,99,23),(1091,-241,124,36),(1142,-244,128,41),
              (1201,-243,122,39),(1220,-239,98,30)],.84)
        m.cord([(-114*size,1194,-260),(-85*size,1206,-272),(0,1214,-281),
                (86*size,1206,-271),(114*size,1194,-260)],2.9,INK,'Spine')
        m.box(65*size,1196,-281,8,34,5,GOLD,'Spine')
        m.box(0,1331,-242,42,25,6,TRIM,'Spine')
        m.cord([(-47,1424,-137),(-35,1467,-139),(34,1467,-138),(47,1423,-136)],8,BAG,'Spine')
        for s in (-1,1):
            path=[(s*x*size,h,z) for x,h,z in [
                (98,1360,-158),(112,1434,-70),(119,1456,-32),(121,1462,12),
                (125,1452,49),(132,1435,75),(137,1386,97),(141,1331,117),
                (146,1286,124),(161,1221,99),(182,1155,55),(189,1127,0),
                (177,1115,-86),(126,1095,-157)]]
            m.cord(path,[12,14,16,16,17,17,17,17,16,14,11,11,10,10],BAG,'Spine',9)
            m.box(s*146*size,1271,132,32,28,9,INK,'Spine')
            m.box(s*146*size,1273,138,24,10,3,BAG,'Spine')
    elif m.identity in (1,4,5,7,12,15):
        # Keep both the strap and bag clear of the swinging forearm.
        path=[(137,1419,-69),(121,1454,-18),(112,1463,18),(106,1454,55),(92,1414,98),
              (75,1357,133),(47,1300,155),(8,1246,159),(-42,1182,141),
              (-91,1111,127),(-136,1055,109)]
        m.cord(path,9,BAG,torso,8)
        m.box(-97,1034,156,179,132,59,BAG,torso)
        m.box(-97,1063,187,173,62,12,BAG,torso,.91)
        m.box(-97,1032,195,28,13,5,GOLD,torso)


def trousers(m,s,leg):
    cut=[0,1,1,2,0,0,3,1,2,1,2,3,1,1,0,2][m.identity]
    loose=cut in (1,2)
    ankle=[61,75,70,55][cut]
    middle=384*cut+192
    # The two tubes open along the inside leg at the fork and meet exactly
    # on the front and rear seams, sharing the same pelvis weights there.
    profile=[
        (110,92,0,ankle-4,62),(119,92,0,ankle,66),(145,93,-1,ankle+2,68),
        (172,94,-2,ankle-1,63),(195,96,-5,ankle+6,72),(240,95,-1,ankle+4,72),
        (332,96,-4,ankle+9,78),(408,96,-4,ankle+8,78),(462,97,4,ankle+5,76),
        (481,94,7,ankle+4,74),(509,94,6,ankle+3,79),(528,95,4,ankle+6,83),
        (549,94,3,ankle+10,84),(580,95,0,ankle+5,78),(656,94,-1,86,94),
        (728,94,-2,92,106),(777,91,-2,94,109),(802,89,-1,96,111),
        (829,88,-1,96,113),(857,87,-3,95,114),(892,85,-4,93,115),
        (929,84,-3,91,112),(977,83,-2,88,109),(1010,79,0,83,104),
    ]
    rings=[]
    for j,(h,ox,oz,rx,rz) in enumerate(profile):
        ring=[]
        for i in range(25):
            v=i/24
            a=(v*2-.5)*pi
            blend=smooth((h-782)/96)
            low=sin(a)
            sx=sin(pi*v)**.88
            sz=copysign(abs(cos(pi*v))**.86,cos(pi*v))
            wave=sin(a*6+h*.021)+cos(a*4+h*.056)
            ripple=wave*(2.6 if not loose else 1.6)*(1-blend)
            k=m.fit*.68+.32
            x=s*max(0,(ox+low*(rx*k+ripple))*(1-blend)+sx*(ox+rx*k)*blend)
            if (i==0 or i==24) and h>=777:x=0
            y=h+(wave*1.87+sin(a*3+h*.03)*2.4)*(1-blend)
            if (i==0 or i==24) and h>=777:y=h
            z=oz+cos(a)*(rz+ripple)*(1-blend)+sz*rz*blend
            tone=(.94+.016*ripple)*(.79 if j==0 else 1)
            outer=abs(x)<21 and h<920
            tint=tone*(.89 if outer else 1)
            weight=leg(x,y,z)
            if h>=777 and abs(x)<26:weight='Hips'
            idx=m.point((x,y,z),PANT,weight,tint)
            # Atlas columns describe four different cuts; fit each crease to
            # its own leg and follow it up into a continuous waistband.
            u=middle+s*((101+low*(65 if loose else 58))*(1-blend)+sx*157*blend)
            yp=60+(972-y)*1.086
            m.detail[idx]=(u/1536,max(16,min(1008,yp))/1024,.935 if z>-20 else .52)
            ring.append(idx)
        rings.append(ring)
    for a,b in zip(rings,rings[1:]):
        for i in range(24):
            face=(a[i],a[i+1],b[i+1],b[i])
            m.polys.append(face if s>0 else tuple(reversed(face)))
    m.polys.append(tuple(reversed(rings[0])) if s>0 else tuple(rings[0]))

