"""Layered free hair, gathered knots and ponytails for the shopping crowd."""
from math import cos, pi, sin, sqrt
from mathutils import Vector

from portraits import TRIM, smooth
from hair_mesh import HEAD, RIGHT, TAU, bell, curve, mix, radial, saturate, section_frames, sheet


def drape(g):
    """Interpolate a shell and locks from the same crown-to-tip guides.

    The bob curves underneath at the jaw. Longer cuts split around the
    shoulder, with shorter tips over it and longer ones to the front/back.
    """
    n,pick=g.id,g.pick
    long=n in (5,15)
    wave=n==15
    offset={1:1.039,5:.918,9:1.041,15:.918}[n]
    span=TAU-2*offset
    g.anchors((0,1625,4),(0,1512 if long else 1564,-2))

    def guide(t, layer, jitter, steps, edge=False):
        sx,cz=sin(t),cos(t)
        front=max(0.,cz)
        side=1 if sx>=0 else -1
        h={1:1532.,5:1434.,9:1554.,15:1391.}[n]
        # Shape the line of the cut. On the long styles, shorten the locks
        # over the acromion and keep them long beside the collar.
        finish=h-22*cz+5*sin(3*t+n)+2.8*cos(7*t)
        if long:
            finish+=bell(cz+.055,.368)*(45 if not wave else 85)
            finish-=smooth((-cz-.54)/.32)*(36 if not wave else 57)
        else:
            finish-=11*front
            if n==9:
                finish+=10*side+7*cos(3*t-.2)
            elif n==1:
                finish-=4*bell(cz-.25,.24)
        finish+=jitter
        w=g.temple*({1:91,5:89,9:94,15:92}[n])+layer
        depth=(104 if g.f else 115)+layer
        flow=.106*sin(t*2+n)+.065*sin(t*4)
        if wave:
            flow+=.064*cos(t*4+2.6)
        d=t+flow
        p0=g.on_head(radial(d+g.part*.37,.281),-2.1)
        p1=g.on_head(radial(d+.132*g.part,.702),layer*.71+.37)
        p2=g.on_head(radial(t+.38*flow,1.097),1.63+layer)
        pts=[p0,p1,p2]
        # Wrap around both ears without pulling the whole length into a tube.
        body_start=1657
        for i,f in enumerate((0.,.197,.413,.616,.795,1.)):
            y=mix(body_start,finish,f)
            a=t+.053*flow*(1-f)
            if wave:
                a+=.048*sin(f*8.53+2.91*t+.6*side)*smooth(f/.35)
            inward=(15 if n==1 else 17 if n==9 else 3)*smooth((f-.56)/.44)
            swell=(9 if n==9 else 6 if n==1 else 5.6)*sin(pi*f)
            ripple=(2.26 if not wave else 6.8)*sin(7.5*f+3*t+.7*n)
            radius=w+swell-inward+ripple*f
            x=sin(a)*radius
            if n==1:
                x-=side*.029*(1657-y)*front
            z=12+cos(a)*(depth+swell-inward)+front*9.
            if long:
                lower=smooth((1570-y)/167)
                rear=smooth((.04-cz)/.65)
                chest=smooth((cz-.08)/.41)
                z+=lower*(chest*(49. if wave else 31.)-rear*(39. if wave else 25.))
                x+=lower*(5.+6.*chest)*sx
                z+=ripple*.72*f
                x+=side*(6.2 if wave else 3.6)*sin(10*f+t)*f
            elif edge:
                z-=.65*f
            pts.append((x,y,z))
        return curve(pts,steps)

    def swing(u,p):
        return smooth((1639-p.y)/(239 if long else 160))

    # A curved underlayer holds volume between the narrower ribbons and
    # closes the back even when the head is viewed against bright shop signs.
    rings=[]
    for j in range(46):
        t=offset+span*j/45
        path=guide(t,-2.6,17+pick(-3,4),19)
        row=[]
        for i,p in enumerate(path):
            u=i/19
            w=smooth(u/.143)*(1.-smooth((u-.883)/.117))
            if j in (0,45):
                w*=.087
            row.append(g.vertex(p,t*.283,.36+u*.58,.697+.081*sin(19*t),w,swing(u,p)))
        rings.append(row)
    sheet(g.m, rings)
    for j in range(111):
        fine=j>=49
        t=offset+span*((j+pick(.01,.9))/49 if not fine else pick(-.004,1.004))
        layer=pick(.7,4.8) if not fine else pick(2.,6.)
        path=guide(t,layer,pick(-11,16) if not fine else pick(-19,12),18 if fine else 24)
        normals=[]
        for i,p in enumerate(path):
            u=i/(len(path)-1)
            normals.append(Vector((sin(t),.8*(1-smooth(u/.45)),cos(t))))
        g.ribbon(path,pick(.38,1.62) if fine else pick(6.63,11.4),
                 .36 if fine else pick(.88,2.17),pick(.62,1.15),normal=normals,
                 fine=fine,flex=swing,end=pick(.79,.876),blunt=.36 if fine else .54,opacity=.85 if fine else 1.)
    # Shorter locks fall in front of the ears, partly covering the leading
    # edge of the shell and giving the two sides different silhouettes.
    for side in (-1,1):
        for j in range(14):
            t=side*(offset+pick(-.029,.236))
            path=guide(t, pick(.11,4.2), pick(-8,26)+5*side,17,True)
            for i,p in enumerate(path):
                f=i/(len(path)-1)
                p.x+=side*3.8*sin(pi*f)
                p.z+=(2.71 if n in (1,9) else 4.1)*sin(pi*f)
            fine=j>=5
            g.ribbon(path,pick(.27,1.24) if fine else pick(4.26,7.58),
                     .34 if fine else 1.17,pick(.76,1.1),normal=(sin(t),.16,cos(t)),
                     flex=swing,fine=fine,opacity=.91,end=.772,blunt=.46)


def gather(g):
    """Comb from the temples and nape to a shared tie position."""
    pick,n=g.pick,g.id
    top=n in (3,11)
    pony=n in (7,11)
    up={3:.789,7:-.22,11:.634,13:-.318}[n]
    axis=Vector((.02,up,-sqrt(1.-up**2))).normalized()
    anchor=g.on_head(axis,3.2)
    # Around the ear the path goes back, not into the jaw or the ear.
    def comb(t,u,extra):
        p=radial(t,g.edge(t)*.985)
        lift=bell(abs(t)-1.294,.42)
        q=Vector((1.12*sin(t),cos(t)+.37*up+.39*lift,-.38-.29*abs(sin(t))))
        d=(p*(1-u)**2+q*(2*u*(1-u))+axis*u*u).normalized()
        # Carry the travel fraction along each lock. Re-evaluating it
        # against the changing ear contour leaves valleys between locks.
        cap=mix(.967,.593,smooth(u/.31))
        h=g.on_head(d,extra,cap)
        return h.lerp(anchor,smooth((u-.82)/.18))

    rows=[]
    for j in range(73):
        t=TAU*j/72-pi
        row=[]
        for k in range(16):
            u=k/15
            p=comb(t,u,-.33+.82*sin(pi*u))
            w=smooth(u/.137)*(1.-smooth((u-.91)/.09))
            row.append(g.vertex(p,.26*t,u*.51,.73+.043*sin(13*t),w))
        rows.append(row)
    sheet(g.m,rows)
    for j in range(97):
        fine=j>=56
        t=TAU*((j+pick(-.23,.23))/56 if not fine else pick(0,1))-pi
        if n==11 and abs(t)<.82 and fine:
            continue
        q=[]
        bend=pick(-.033,.034)
        for k in range(18):
            u=k/17
            s=sin(pi*u)
            ext=-.19+(.71 if not fine else 1.19)*s+.48*sin(u*11+t*7)*s
            q.append(comb(t+bend*s,u,ext))
        g.ribbon(q,pick(.26,1.09) if fine else pick(5.82,9.23),
                 .28 if fine else pick(.31,.64),pick(.757,.991),
                 fine=fine,root=.21,opacity=.78 if fine else .95,end=.829)
    # Small free curls in front of the ear. Use a different set on each
    # side. Keep the temples of spectacles visible.
    for sign in (-1,1):
        for j in range(12):
            t=pick(.927,1.16)
            x=(73*g.temple+pick(1.9,6.6))*sign
            z=pick(32,51)
            fall=pick(1600,1623) if n==13 else pick(1586,1619)
            bend=sign*pick(-5.5,2.6)
            q=curve([g.at(t*sign,.44,-1),g.at(t*sign,.71,2.7),g.at(t*sign,.906,2.2),
                    (x-5*sign,1651,z+11),(x+sign*3,1623,z+6),(x+bend,fall,z-8)],13)
            g.ribbon(q,pick(.14,.41) if j>1 else pick(.77,1.69),
                     .27 if j>1 else .84,pick(.79,1.18),normal=(sign,0,.73),fine=j>1,
                     opacity=.61 if j>1 else .79,flex=lambda t,p:smooth((1621-p.y)/106)*.42)
    if pony:
        ponytail(g,axis,anchor,top)
    else:
        knot(g,axis,anchor,top)


def knot(g,axis,anchor,top):
    # Wind a small elliptical coil around the tie. A shallow centre and two
    # crossing locks at the back break up the outline of the roll.
    pick=g.pick
    lateral=axis.cross(RIGHT).normalized()
    across=lateral.cross(axis).normalized()
    height=4. if top else 0.
    center=anchor+axis*(19. if top else 15.)+Vector((2.,height,0.))
    rx,ry,depth=(44.,37.,35.) if top else (44.,33.,31.)
    def roll(a,t,extra):
        theta=a+.61*t+.09*sin(3*a+1.4*t)
        twist=1.+.062*cos(2*a+1.7*t)+.047*sin(3*theta-.62)
        r=sin(t)*twist
        return (center+across*(cos(theta)*(rx+extra)*r)+
                lateral*(sin(theta)*(ry+extra)*r)+
                axis*((depth+extra)*cos(t)-14*bell(t,.41)))
    rings=[]
    for k in range(15):
        v=k/14
        rings.append([g.vertex(roll(a*TAU/36,.002+v*(pi-.004),-.9),
                    a/36,v*.314,.71) for a in range(37)])
    sheet(g.m,rings)
    for j in range(51):
        fine=j>19
        a=TAU*(j+pick(-.11,.11))/30
        begin=pick(2.83,3.12)
        path=[]
        for k in range(16):
            u=k/15
            h=begin*(1-u)
            p=roll(a,h,(2.67 if fine else 2.29)*sin(pi*u)+1.12*sin(4*a-3*u))
            path.append(p)
        normals=[p-center for p in path]
        g.ribbon(path,pick(.24,.81) if fine else pick(4.7,8.6),
                 .33 if fine else pick(1.18,2.7),pick(.72,1.21),fine=fine,
                 normal=normals,root=.077,end=.917,opacity=.86 if fine else 1.)
    for j in range(14):
        t=pick(-.38,.39)
        path=[]
        for i in range(15):
            u=i/14
            a=pi*(.05+.90*u)
            p=center+across*(cos(a)*rx)+axis*(depth-7.1+pick(-.35,.35))*sin(a)
            p+=lateral*(t*ry+9*sin(a*2.16))
            path.append(p)
        g.ribbon(path,pick(1.19,4.17),1.14,pick(.73,1.02),normal=[p-center for p in path],fine=j>6)


def ponytail(g,axis,anchor,high):
    pick=g.pick
    # The packed shoulder of the high ponytail needs more clearance than
    # the soft jacket on the lower one. Both leave the tie along its axis.
    if high:
        knots=[anchor-axis*12,anchor+axis*8,anchor+axis*20,
               (-2,1732,-123),(-5,1691,-154),(-3,1612,-157),
               (3,1531,-154),(13,1450,-182),(20,1387,-220)]
    else:
        knots=[anchor-axis*11,anchor+axis*8,anchor+axis*20,
               (5,1585,-122),(12,1538,-131),(7,1489,-124),
               (-8,1416,-163),(-11,1365,-165)]
    centers=curve(knots,28)
    frames=section_frames(centers)
    g.anchors(anchor,centers[17])
    width=1. if high else .87
    def shape(t,i,offset=0.):
        v=i/28
        x,y=frames[i]
        size=(15.+6.8*(1.-smooth(v/.119))+16.6*smooth((v-.128)/.345)-12.8*smooth((v-.627)/.373))*width
        r=size+offset+1.17*sin(t*5+v*4)+.7*cos(3*t+v*6)
        a=t-.334*v+.111*sin(v*7.4+t)
        return centers[i]+x*(1.07*r*cos(a))+y*(.86*r*sin(a))
    def lag(t,p):
        return saturate((t-.18)/.84)
    rings=[]
    for i,p in enumerate(centers):
        u=i/28
        ring=[]
        for j in range(23):
            t=TAU*j/22
            ring.append(g.vertex(shape(t,i,-1.84),.13*t,u*.55,.68,
                                 1.-smooth((u-.782)/.162),lag(u,p)))
        rings.append(ring)
    sheet(g.m,rings)
    for j in range(58):
        fine=j>=26
        t=TAU*(j+pick(-.29,.29))/26
        extra=pick(.37,4.61 if fine else 2.71)
        path=[]
        tip=pick(-24,19)
        for i in range(29):
            u=i/28
            p=shape(t,i,extra*smooth((u-.11)/.28))
            p+=Vector((6.8*sin(2*t),tip,7.2*cos(4*t)))*smooth((u-.76)/.24)
            if fine:
                p+=Vector((4*cos(4*t),0.,3.5*sin(4*t)))*sin(5.6*u)
            path.append(p)
        g.ribbon(path,pick(.26,1.25) if fine else pick(4.28,7.91),
                 .41 if fine else pick(.83,1.82),pick(.65,1.11),
                 normal=[p-c for p,c in zip(path,centers)],fine=fine,
                 flex=lag,end=pick(.727,.86),opacity=.78 if fine else 1.,blunt=.39)
    # A fabric tie sits over the compressed section. Double stitched rims
    # hug the bundle and do not spin when the lower hair is moving.
    section=[]
    for index,r,tint in ((2.6,2.6,.25),(2.9,4.2,.39),(3.48,3.9,.32),(4.38,4.17,.44),(4.65,2.82,.27)):
        i=int(index)
        row=[]
        for j in range(25):
            t=TAU*j/24
            thick=r+.38*sin(8*t)
            pos=shape(t,i,thick).lerp(shape(t,i+1,thick),index-i)
            row.append(g.m.point(pos,TRIM,HEAD,tint))
        section.append(row)
    sheet(g.m,section)
