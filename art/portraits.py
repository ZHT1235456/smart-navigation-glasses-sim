"""Facial landmarks and wrapped skin UVs on the editable CC0 head topology.
Working space is millimetres. Coordinates in LANDMARKS refer to the unmodified
1536 x 1024 originals. Faces occupy the second UV channel, not a billboard.
"""
from math import pi, sin, cos, copysign

SKIN, HAIR, TEE, COAT, PANT, SHOE, LIGHT, INK, GOLD, BAG, TRIM, LIP, BLUSH, IRIS, PAPER, LINING = range(16)

# left and right pupil x, pupil y, nose x and underside y, lip x and seam y,
# approximate chin y, mouth half width and nose half width in source pixels.
LANDMARKS = [[
    (143,266,206,208,305,208,353,443,49,37),
    (521,645,205,585,295,585,345,446,59,44),
    (905,1031,199,973,299,975,353,447,57,42),
    (1296,1416,205,1360,303,1359,353,444,50,40),
    (140,268,719,208,806,208,860,958,62,45),
    (526,649,721,589,818,590,866,962,55,41),
    (905,1034,714,973,808,976,863,965,56,42),
    (1292,1422,712,1361,810,1362,865,963,53,43)
],[
    (134,256,215,197,309,196,356,456,56,42),
    (516,641,209,579,313,579,363,458,50,37),
    (902,1031,206,968,308,967,359,450,56,41),
    (1287,1409,215,1349,314,1350,361,443,48,37),
    (130,263,721,197,823,197,872,972,57,41),
    (520,643,720,581,815,581,874,970,52,43),
    (901,1028,721,966,817,967,871,961,55,40),
    (1286,1413,725,1350,830,1350,878,974,50,37)
]]
# Portrait index, temple scale, chin length, nose trim and chin projection.
PROFILES = [
    (0, .99, .3, 5.2, 1.5),
    (3, .97, -2.2, 6.9, -1.4),
    (1, 1.057, -2, 6.8, -.8),
    (0, 1.047, -5.4, 8.1, -1.4),
    (5, .985, 1.4, 6.2, .3),
    (1, .99, 2.1, 4.6, .68),
    (3, .953, .1, 6.9, -1.7),
    (4, 1.013, 1.9, 8.6, -.2),
    (2, .998, 2.6, 3.9, 1.94),
    (2, 1.017, -2.3, 5.5, -.9),
    (7, 1.014, 3.7, 3.72, 1.6),
    (7, .976, -2.7, 7.8, 1.38),
    (6, 1.064, 4.7, 4.08, 1.8),
    (5, 1.03, -.7, 6.81, -2.4),
    (4, 1.06, -2.7, 6.51, -.3),
    (6, .969, 2.6, 4.76, 1.24),
]

def smooth(u):
    u=max(0,min(1,u))
    return u*u*(3-2*u)

def interp(t, knots):
    for (a,b),(c,d) in zip(knots,knots[1:]):
        if t<=c:
            return b+(d-b)*max(0,(t-a)/(c-a))
    return knots[-1][1]

def face(m, reference):
    n,f=m.identity,m.f
    from features import face as rebuild
    rebuild(m,reference,PROFILES,LANDMARKS,interp)
    temple=PROFILES[n][1]
    eye=106.8 if f else 111.6
    for sign in (-1,1):
        if n in (1,5,7,9,11,15):
            x=sign*79.6*temple
            if n in (5,11):
                ring=[(x+7.5*cos(t*pi/11),1593+10*sin(t*pi/11),3) for t in range(23)]
                m.cord(ring,1.28,GOLD,'Head',5)
            else:
                m.oval(x,1594,5,3.3,3.5,3.5,LIGHT if n==9 else GOLD,'Head',8)
        if n in (2,5,8,13):
            y=1744-eye-1.4
            hue=INK if n in (2,13) else GOLD
            rad=1.6 if n in (2,13) else 1.06
            power=.64 if n==2 else .89 if n==8 else 1
            rim=[]
            for j in range(33):
                angle=j*2*pi/32
                u=copysign(abs(cos(angle))**power,cos(angle))
                v=copysign(abs(sin(angle))**power,sin(angle))
                rim.append((sign*(34+25*u),y+(16 if n in (2,8) else 20)*v,125.3-5.9*u))
            m.cord(rim,rad,hue,'Head',6)
            m.cord([(sign*59,y+3,119.4),(sign*68,y+4,115.4),(sign*76*temple,y+4,93),
                    (sign*82*temple,y+4,22),(sign*83*temple,y+3,6),(sign*80*temple,y-6,-7)],
                   rad*1.15,hue,'Head',6)
            if sign==1:
                m.cord([(-9,y+4,131.2),(0,y+7,132),(9,y+4,131.2)],rad,hue,'Head')

