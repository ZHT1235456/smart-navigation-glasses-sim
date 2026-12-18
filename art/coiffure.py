"""Groom each guest over their own head, preserving a single skinned draw."""

from math import atan2, sin, cos, pi, sqrt

from mathutils import Vector

from portraits import COAT, TEE, TRIM, smooth
from hair_mesh import Groom, HEAD, TAU, bell, curve, mix, radial, saturate, sheet


def foundation(g):
    """Close the scalp down to the skin, with soft edges at the temples."""
    pick,n = g.pick,g.id
    rows=[]
    # A dense last band hugs the temple and ear. The hidden folded edge
    # is intentionally inside the head, preventing a gap in profile.
    levels=[.001]+[i/15 for i in range(1,13)]+[.851,.895,.926,.952,.972,.989,1.,1.016]
    for u in levels:
        row=[]
        for j in range(97):
            t=j*TAU/96-pi
            taper=(.656 if g.clipped else .682)+.017*cos(9*t+n)
            if abs(t)<1.1:
                taper+=.062*smooth((1.11-abs(t))/.53)
            if g.tied:
                taper=.798+.043*smooth((abs(t)-.94)/.67)+.018*cos(9*t+n)
            if g.loose and abs(t)>1.2:
                taper=.853
            density=smooth((u-taper)/(1.005-taper))
            tuck=4.1*smooth((u-.987)/.029)
            p=g.at(t,u,-tuck)
            color=(.64+.064*sin(17*t-u*7)+.045*cos(11*t+u*2))*(.84+.16*smooth(u/.22))
            row.append(g.vertex(p,t*.251,u*.39,color,root=density))
        rows.append(row)
    sheet(g.m,rows)
    # Overlapping layers that wrap from the crown into the nape. A low cut
    # tapers into the darker roots instead of ending with a blunt skirt.
    for j in range(61):
        start=(j+pick(-.22,.22))*TAU/61-pi
        a=abs(start)
        if g.tied or g.loose or (a<1.68 and n in (0,4,8)) or (a<.946 and n!=2):
            continue
        if n==6 and a<1.06:
            continue
        end=pick(.841,.954) if g.clipped else pick(.913,.992)
        begin=pick(.03,.22)
        if n==6:
            begin=.70
        bend=pick(-.044,.044)+.089*sin(start)+g.part*.34
        path=[]
        for k in range(17):
            s=k/16
            t=start+bend*(1-s)**1.56+.026*sin(4*start+4*s)*sin(pi*s)
            u=mix(begin,end,s)
            r=(1.76 if g.clipped else 2.54)*sin(pi*s)**.64-.47
            path.append(g.at(t,u,r))
        g.ribbon(path,pick(4.4,8.3),pick(.54,1.51),pick(.68,1.06),end=.70)
    # Fine shorter hairs at the perimeter, including the nape and around
    # both ears. Lead them in from within the mass so they cannot float.
    count=150 if not g.loose else 72
    for j in range(count):
        t=TAU*(j+pick(-.4,.4))/count-pi
        if (g.loose and abs(t)>1.18) or (n==6 and abs(t)<1.07):
            continue
        u0=pick(.80,.91)
        end=pick(.91,1.002) if g.clipped else pick(.953,1.022)
        if abs(t)<.9 and g.tied and n!=11:
            end=pick(.959,1.012)
        shift=pick(-.064,.055)-sin(t)*.087+.19*g.part if not g.tied else .069*sin(t)+pick(-.071,.029)
        path=[]
        for k in range(8):
            s=k/7
            a=t+shift*(1-s)
            path.append(g.at(a,mix(u0,end,s),-.23+1.13*sin(pi*s)))
        g.ribbon(path,pick(.12,.45),.13,pick(.73,1.09),fine=True,end=.52,opacity=.52)
    if not g.loose:
        for sign in (-1,1):
            for j in range(10):
                t=sign*pick(1.208,1.316)
                p=g.at(t,.96,1.2)
                bottom=p.y-pick(4,15)
                x=p.x+sign*pick(.6,2.9)
                q=curve([g.at(t,.683,-1.2), g.at(t,.813,1.2),g.at(t,.885,1.7),p,
                         (x,bottom,p.z+pick(-1.1,2.6))],8)
                g.ribbon(q,pick(.26,1.01),.22,pick(.67,.97),normal=(sign,0,.39),
                         end=.61,fine=True,opacity=.74)


def parted(g):
    """Sweep two continuous banks from an offset part over the temples.

    Each line follows a single lock from its root to its tip. Adjacent
    lines begin farther back along the part and end farther behind the ear.
    """
    n,pick=g.id,g.pick
    for side in (-1,1):
        main=side*g.part<0
        opening={0:.74 if main else .926,4:.345 if side==1 else .432,
                 5:.853,8:.907,9:.821 if main else 1.04,15:.894}[n]
        fall={0:1.183 if main else 1.174,4:1.349 if side==1 else 1.328,
              5:1.361,8:1.036,9:1.341 if main else 1.213,15:1.397}[n]
        def path(v,extra=0.,lift=0.,length=0.,drift=0.):
            phi=1.139-.93*g.recede-v*1.718
            root_x=g.meridian(sin(phi))+.009*side
            radius=sqrt(1.-root_x*root_x)
            d0=Vector((root_x,radius*cos(phi),radius*sin(phi)))
            a=opening+(2.348-opening)*v
            polar=mix(fall,1.856,v**1.82)+length
            if n==4:
                polar+=.006*sin(v*pi*4)-.098*sin(v*pi)
            d1=radial(side*a,polar)
            count=20
            output=[]
            for i in range(count+1):
                u=i/count
                b=sin(pi*u)
                d=d0.lerp(d1,u)
                d.x+=side*b*(v*.18+drift)
                d.y+=b*(.124+.061*main+.29*v+lift)
                d.z+=b*(.14-.28*v)
                if n==0 and main:
                    d.y-=.156*b*bell(v,.248)
                if n==4:
                    d.x+=side*.078*b*bell(v,.34)
                    d.y-=.057*b*bell(v,.38)
                d.normalize()
                u_cap=mix(.637,.984,smooth((u-.37)/.65))
                lift0=smooth(v/.244)
                u_cap+=.269*(1.-lift0)*(1.-smooth(u/.54))
                swell=(3.97 if n==8 else 7.86)*(1.-.53*v)*(.37+.63*lift0)
                h=extra+(.46+.54*main)*swell*sin(pi*u**.76)**.97
                # Leading edge rolls under, leaving individual hairs free.
                h+=(-3.+2.*v)*(1.-smooth(u/.25))
                h+=(4.8 if n==4 else 1.4)*(1.-v)*smooth(u)
                p=g.on_head(d,h,u_cap)
                if g.loose and v<.47:
                    turn=smooth((u-.559)/.441)*(1.-smooth(v/.47))
                    end={5:1617,9:1636 if main else 1647,15:1612}[n]
                    target=Vector((side*(g.temple*76+v*25.),end+v*41.-32*length,65.-v*64.))
                    p=p.lerp(target,turn)
                output.append(p)
            return output

        rows=[]
        for j in range(26):
            v=(j/25)**1.26
            q=path(v,-1.47)
            row=[]
            for k,p in enumerate(q):
                u=k/20
                density=smooth(u/.102)*(1.-smooth((u-.79)/.192))
                density*=smooth(v/.062)*(1.-smooth((v-.87)/.13))
                row.append(g.vertex(p,.82*v,u*.46,.762+.079*cos(42*v),density))
            rows.append(row)
        sheet(g.m,rows)
        for j in range(47):
            fine=j>=21
            v=((j%21+pick(.06,.92))/21)**(1.57 if fine else 1.28)
            depth=pick(-.35,1.6)
            shift=pick(-.042,.047)
            length=pick(-.08,.077)+(pick(.022,.18) if fine and v<.3 else 0.)
            if g.loose or n==0:
                v=.045+.955*v
                length*=.54
                shift*=.56
            elif n==4:
                v=.027+.973*v
                length*=.72
                shift*=.58
            q=path(v,depth,shift,length,pick(-.032,.045))
            if fine:
                q=q[::2]
            g.ribbon(q,pick(.19,.833) if fine else pick(4.92,9.37),
                     .32 if fine else pick(.66,1.62),pick(.78,1.066),fine=fine,
                     root=.138,end=pick(.732,.891),opacity=.69 if fine else .967,blunt=.28)


def brush(g):
    """Short tapered crops and brushed fronts, lifted from the hairline.
    Each row of growth curves is offset from the one below it.
    """
    n,pick=g.id,g.pick
    direction={0:1,2:-1,8:-1,12:-1,14:-1}[n]
    high=n in (0,12)
    count=38 if high else 46
    for j in range(count*2):
        fine=j>=count
        a=(j%count+pick(.04,.99))/count*2.16-1.08
        if n==12 and abs(a)>1.012:
            continue
        length=pick(.29,.44) if n==2 else pick(.64,1.12) if n==12 else pick(.36,.74)
        bend=pick(.19,.42)*direction if n!=12 else pick(.024,.23)*direction
        lift={2:3.6,12:6.2,14:2.36}[n]*pick(.51,1.17)
        start=pick(.926,1.016 if fine else .982)
        if n in (2,14):
            start-=.054
        path=[]
        for k in range(11):
            u=k/10
            t=a+bend*u**.85+.036*sin(a*9)*sin(u*pi)
            h=start-length*u
            b=sin(pi*u**.716)**.8
            path.append(g.at(t,h,-.47+lift*b))
        g.ribbon(path,pick(.22,.832) if fine else pick(2.32,4.86),
                 .27 if fine else pick(.53,1.2),pick(.73,1.12),fine=fine,
                 root=.26 if n==2 else .214,end=.67,opacity=.79 if fine else .98)


def fringe(g):
    """Undulating, staggered lengths for open bangs and the textured crop."""
    n,pick=g.id,g.pick
    for j in range(99):
        fine=j>=34
        a=(j+pick(-.42,.42)-16.5)*.043 if not fine else pick(-.75,.75)
        # A slight gap in the wispy fringe, with a separate fringe length on
        # either side. Endpoints follow the surface of the actual forehead.
        if n==11 and abs(a-.116)<.059 and not fine:
            continue
        offset={1:7.7*sin(4*a-.32),10:-8+8*sin(a*3),11:-2+9*sin(3.5*a-.31)}[n]
        y={1:1664,10:1673,11:1668}[n]+3.2*sin(9*a+n)+pick(-2.4,2.4)
        if n==10:
            y-=2.8*sin(a*14)+pick(-4,5)
        if n==11:
            y+=7*bell(a-.116,.123)-10*abs(a)
        if n==1:
            y-=15.7*abs(a)
        y-=pick(0,6.7) if fine else 0
        x=sin(a)*87+offset+pick(-2.5,2.5)
        start=pick(.18,.43)
        end_azimuth=atan2(x/76,.91)
        hit=g.head.ray_cast(Vector((x,y,174)),Vector((0,0,-1)),133)[0]
        z=hit.z if hit is not None else 111-.007*x*x
        a0=a-.172*sin(a*3)+g.part*.37
        p=g.at(a,.91)
        q=curve([g.at(a0,start,-.86),g.at(.7*a+.3*a0,.64,1.2),
                 g.at(.9*a+.082*a0,.82,pick(3,7)),
                 (mix(p.x,x,.55),mix(p.y,y,.29),max(z+9,p.z+pick(6,10))),
                 (x+pick(-1,2),y,z+pick(2,7))],12 if fine else 15)
        g.ribbon(q,pick(.26,.945) if fine else pick(3.92,6.51),
                 .31 if fine else 1.47,pick(.71,1.18),fine=fine,
                 normal=(sin(end_azimuth),.31,cos(end_azimuth)),end=pick(.641,.808),
                 opacity=(.703 if fine else .94),blunt=.39)


def baseball_cap(m):
    bone=HEAD
    # A curved stitched baseball cap.
    panels=[(96,1665,120),(96,1683,120)]
    for i in range(1,15):
        a=i*pi/29
        panels.append((96*cos(a)**.87,1683+91*sin(a),120*cos(a)**.88))
    m.loft([(0,h,13,w,d) for w,h,d in panels],COAT,bone,48)
    m.loft([(0,1661,13,97,121),(0,1669,13,97,121)],COAT,bone,36,tint=.81)
    m.oval(0,1774,13,7,4,7,COAT,bone,10)
    for i in range(6):
        a=i*pi/3
        m.cord([((x+.4)*sin(a),h+.4,13+(z+.4)*cos(a)) for x,h,z in panels],.96,COAT,bone,5,.75)
        m.oval(77*sin(a+.45),1743,13+94*cos(a+.45),1.6,1.52,1.6,TRIM,bone,6,.61)
    for z in (0,-4):
        rows=[]
        for i in range(6):
            v=i/5
            rows.append([m.point((87*u,1675-16*u*u-12*v+z,65+v*(135-89*u*u)),
                        COAT,bone,.95 if z==0 else .47) for u in [k/12 for k in range(-12,13)]])
        sheet(m,list(reversed(rows)) if z==0 else rows)
    m.cord([((i-12)*7.25,1661-16*((i-12)/12)**2,200-89*((i-12)/12)**2) for i in range(25)],
           2.61,COAT,bone,6,.77)
    for i in [-1,1]:
        m.cord([(i*12,1697,131),(0,1707,131)],1.52,TEE,bone,5)
        m.cord([(i*12,1697,131),(0,1689,132)],1.52,TEE,bone,5)



def style(mesh):
    g=Groom(mesh)
    n=mesh.identity
    foundation(g)
    if n in (0,4,5,8,9,15):
        parted(g)
    if n in (12,14,2):
        brush(g)
    if n in (1,10,11):
        fringe(g)
    if g.loose:
        from hair_lengths import drape
        drape(g)
    if g.tied:
        from hair_lengths import gather
        gather(g)
    if n==6:
        baseball_cap(mesh)
