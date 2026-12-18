"""Hair guides and fitted shells, in the character's millimetre space.

+Y is up, +Z is forward. A small set of continuous surfaces defines the
silhouette. Finer strips carry changing fibre direction and coverage. The
fine group is removed before reducing the distant mesh.
"""
from math import atan2, cos, exp, hypot, pi, sin, sqrt
from random import Random

from mathutils import Vector
from mathutils.bvhtree import BVHTree

from portraits import HAIR, SKIN, PROFILES, interp, smooth

TAU = 2*pi
HEAD = 'Head'
UP = Vector((0, 1, 0))
RIGHT = Vector((1, 0, 0))
FRONT = Vector((0, 0, 1))


def saturate(t):
    return max(0., min(t, 1.))


def mix(a, b, t):
    return a+(b-a)*t


def bell(t, width=1.):
    return exp(-(t/width)**2)


def radial(t, polar):
    return Vector((sin(polar)*sin(t), cos(polar), sin(polar)*cos(t)))


def curve(points, count):
    """Interpolating spline with chord-aware tangents at each bend."""
    pts = [Vector(p) for p in points]
    distances = [max(.01, (b-a).length**.5) for a,b in zip(pts, pts[1:])]
    knots = [0.]
    for d in distances:
        knots.append(knots[-1]+d)
    tangents = []
    for i,p in enumerate(pts):
        if i == 0:
            v = (pts[1]-p)/distances[0]
        elif i == len(pts)-1:
            v = (p-pts[i-1])/distances[i-1]
        else:
            l,r = distances[i-1],distances[i]
            v = ((pts[i+1]-p)*(l/r)+(p-pts[i-1])*(r/l))/(r+l)
        tangents.append(v)
    result = []
    i = 0
    for k in range(count+1):
        target = knots[-1]*k/count
        while i+2<len(knots) and target>knots[i+1]:
            i+=1
        u = (target-knots[i])/distances[i]
        result.append(mix(pts[i],pts[i+1],smooth(u))+
                      (tangents[i]*(1-u)-tangents[i+1]*u)*(u*(1-u)*distances[i]))
    return result


def sheet(mesh, rows):
    for low, high in zip(rows,rows[1:]):
        for i in range(1,len(low)):
            mesh.polys.append((low[i-1],low[i],high[i],high[i-1]))


def section_frames(centers, lateral=RIGHT):
    """Parallel transport the width axis through a tail's bend."""
    prev = lateral
    frames = []
    for j,p in enumerate(centers):
        tangent = (centers[min(j+1,len(centers)-1)]-centers[max(0,j-1)]).normalized()
        x = prev - tangent * prev.dot(tangent)
        if x.length < 1e-5:
            x = tangent.orthogonal()
        x.normalize()
        frames.append((x, tangent.cross(x).normalized()))
        prev = x
    return frames


# Heights in mm above the fitted scalp. Each base head gets its own part,
# lift, taper and temple recession. Positive part values move towards +X.
#      crown / sides / back / part at forehead / recession / nape length
CUT = (
    (20,  5,  9,-.54, .00, .00), (18, 11, 13,-.19,-.01,-.03),
    (10,  4,  6, .34, .04,-.09), (11,  6,  7,-.11,-.03,-.06),
    (19, 10, 12, .075, .00, .01), (16, 10, 13, .06, .00,-.04),
    ( 3,  3,  4,-.05, .00,-.05), (13,  6,  8,-.38,-.01,-.02),
    (11,  5,  7, .58, .12,-.06), (25, 15, 16, .52, .01,-.03),
    (16,  8, 12,-.25,-.02,-.03), (11,  7,  7, .16,-.01,-.08),
    (18,  6, 10, .44, .10,-.04), (13,  8,  8,-.46, .08, .00),
    ( 6,  3,  4,-.42, .19,-.12), (17,  9, 10,-.34, .00,-.04),
)


class Groom:
    def __init__(self, mesh):
        self.m = mesh
        self.id = n = mesh.identity
        self.pick = Random(981+n*9923).uniform
        self.f = mesh.f
        self.temple = PROFILES[n][1]
        self.crown,self.side,self.back,self.part,self.recede,self.nape = CUT[n]
        self.tied = n in (3,7,11,13)
        self.loose = n in (1,5,9,15)
        self.clipped = n in (0,2,6,8,12,14)
        self.has_tip = n in (1,5,7,9,11,15)
        self.center = Vector((0,1640,10))
        self.radii = Vector((76*self.temple,104,93))
        # Project on the face after its individual temple, jaw and ear
        # adjustments. Tracing from inside finds the scalp under the ear.
        data = [(x*1000,y*1000,-z*1000) for x,z,y in mesh.pos]
        surface = [p for p in mesh.polys if mesh.swatch[p[0]]==SKIN]
        self.head = BVHTree.FromPolygons(data,surface)
        self.anchors((0,1609,0), (0,1532,0))

    def anchors(self, anchor, tip):
        m = self.m
        m.pivots['Tress']=(tuple(anchor), HEAD)
        if self.has_tip:
            m.pivots['TressTip']=(tuple(tip),'Tress')

    def motion(self, amount):
        u = saturate(amount)
        if u<=.0001:
            return HEAD
        root = smooth((u-.01)/.73)
        if not self.has_tip:
            return {HEAD:1-root, 'Tress':root}
        tail = smooth((u-.47)/.53)
        return {HEAD:1-root,'Tress':root-tail,'TressTip':tail}

    def vertex(self, p, u, v, tone, density=1., flex=0., root=None):
        i = self.m.point(p,HAIR,self.motion(flex),tone)
        self.m.detail[i]=(u,v,saturate(density) if root is None else 1.01+saturate(root))
        return i

    def edge(self,t):
        a=abs((t+pi)%TAU-pi)
        n=self.id
        # Thin peaks at the centre, slightly receded temples, a short
        # sideburn just in front of the ear and a tapered line at the nape.
        front=1.135-.82*self.recede+.012*sin(6*t+.61*n)+.007*cos(11*t-.32*n)
        temple=front-.025-.268*self.recede+.017*sin(n)
        side=1.765 if not self.f else 1.735
        rim=interp(a,[(0,front+.004),(.25,front-.006),(.49,temple),
                      (.71,front+.019),(.898,1.27-self.recede*.47),
                      (1.043,1.325),(1.151,1.44),(1.206,1.625),
                      (1.263,side),(1.309,side-.03),(1.37,1.49),
                      (1.46,1.405),(1.62,1.43),(1.72,1.55),
                      (1.819,1.83),(1.927,2.11),(2.13,2.289),
                      (2.44,2.369+self.nape),(2.86,2.47+self.nape),(pi,2.48+self.nape)])
        return rim+.009*sin(t*15+n*4.3)+.006*sin(28*t-n*1.7)

    def scalp(self,d):
        axis = Vector((d.x*self.radii.x,d.y*self.radii.y,d.z*self.radii.z)).normalized()
        hit = self.head.ray_cast(self.center,axis,172)[0]
        if hit is None:
            hit = self.head.ray_cast(self.center+axis*205,-axis,188)[0]
        if hit is None:
            raise RuntimeError('Missing scalp intersection '+str(self.id)+' '+str(d))
        return hit

    def meridian(self,z):
        # The part has a gentle curve towards the rear crown.
        return self.part*(.39+.61*max(0,z))+.027*sin(4.3*z+.67*self.id)

    def on_head(self,d,offset=0.,u=None):
        d=d.normalized()
        angle=atan2(d.x,d.z)
        if u is None:
            u=atan2(hypot(d.x,d.z),d.y)/self.edge(angle)
        hit=self.scalp(d)
        # Remove surface noise inside the style, keeping the hairline exact.
        side=abs(d.x)
        crown=max(0,d.y)
        amp=self.side+(self.crown-self.side)*crown**1.24
        amp+=(self.back-self.side)*max(0,-d.z)**2*(1-crown)
        amp*=1+.051*sin(angle*4+.54*self.id)*min(1.,side*4)+.07*d.x
        if self.id in (0,4,5,8,9,15):
            amp*=1-.182*bell(d.x-self.meridian(d.z),.066)*smooth((d.z+.44)/.25)
        if self.id in (0,4,10,12):
            amp+=4.6*max(0,d.z)*smooth(crown/.49)
        # Surface and roots merge before reaching the ear and forehead.
        fringe=smooth((u-(.70 if self.clipped else .76))/(.30 if self.clipped else .24))
        amp*=1-fringe
        if self.id==6:
            amp*=1-.94*smooth((hit.y-1653)/23)
        return hit+d*(amp+.29+offset)

    def at(self,t,u,extra=0.):
        return self.on_head(radial(t,self.edge(t)*u),extra,u)

    def ribbon(self, points, width, depth=1.2, tone=.88, normal=None,
               fine=False, end=.79, opacity=1., flex=None, root=.12, blunt=.29):
        """A curved lock with a continuous tangent and a feathered edge.

        UV width is constant along each lock, even near the taper. This
        keeps individual fibres running towards the tips. The second dye
        coordinate controls multisample coverage at the perimeter.
        """
        pick=self.pick
        seed = pick(.11,8.91)
        start = pick(.04,.87)
        m=self.m
        rows=[]
        final = len(points)-1
        last=None
        distance=0.
        offset=pick(-.091,.091)
        first=len(m.pos)
        for j,p in enumerate(points):
            t=j/final
            if j:
                distance+=(p-points[j-1]).length
            tangent=(points[min(j+1,final)]-points[max(0,j-1)]).normalized()
            ref=(p-self.center) if normal is None else (normal[j] if isinstance(normal,list) else Vector(normal))
            side=tangent.cross(ref).normalized()
            if last is not None:
                if side.dot(last)<0:
                    side=-side
                side=(side*.67+last*.33).normalized()
                side=(side-tangent*tangent.dot(side)).normalized()
            if side.length<.001:
                side=tangent.orthogonal().normalized()
            out=side.cross(tangent).normalized()
            last=side
            taper=smooth((t-end)/(1.-end))
            factor=(.73+.27*sin((.15+.82*t)*pi))*(1.-(1.-blunt)*taper)
            k=max(.066,width*factor)
            rise=depth*factor
            fade=smooth(t/root) if root>0 else 1.
            shade=tone*(.72+.28*smooth((t+.11)/.39))
            edge=smooth((t-end+.03)/(1.-end+.03))
            row=[]
            bend=0. if flex is None else flex(t,p)
            for a in ((-1.,0.,1.) if fine else (-1.,-.61,0.,.61,1.)):
                point=p+side*(a*k)+out*(rise*(1.-a*a))
                coverage=(1.-(.4 if fine else .86)*abs(a)**3)
                coverage*=opacity*fade*(1.-edge*(.72 if fine else .99))
                value=shade*(1.-.19*abs(a)+offset*a)
                row.append(self.vertex(point,seed+.00284*a*width,start+distance*.00168,value,coverage,bend))
            rows.append(row)
        if fine:
            m.fine.update(range(first,len(m.pos)))
        sheet(m,rows)
