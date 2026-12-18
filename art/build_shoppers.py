"""Build the editable, fully clothed crowd and two LODs per GLB in Blender.

Run from the repository with art/prepare.ps1. Input v1.4.1 exposes two
CC0 heads and hands via its body meshes. Only those parts are sampled.
Clothes, hair, shoes, features, palettes, skeleton and weights are authored
here. Working coordinates are millimetres (lateral, height, forward).
"""
import math
import random
import sys
from math import pi, exp, sin, cos, sqrt
from pathlib import Path

import bpy
import bmesh
sys.path.insert(0,str(Path(__file__).resolve().parent))
import portraits
import coiffure
import wardrobe
from mathutils import Vector
from mathutils.bvhtree import BVHTree

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'public' / 'people'
OUT.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
with bpy.data.libraries.load(sys.argv[-1]) as (src, dest):
    dest.objects = ['GEO-body_male_realistic', 'GEO-body_female_realistic']
REFERENCE = list(dest.objects)

# Index is encoded as a constant U coordinate. One tiny palette and one
# material per character let us tint cloth without splitting the mesh.
SKIN, HAIR, TEE, COAT, PANT, SHOE, LIGHT, INK, GOLD, BAG, TRIM, LIP, BLUSH, IRIS, PAPER, LINING = range(16)
BASE = ['f8d1b5', '251c1c', 'fcf3e5', 'ab6742', '344057', '6f4938', 'fff7ea', '231c21',
        'd6a15c', '733e2e', 'cf996e', 'bd6858', 'de9274', '452c23', 'd8aa78', 'cab59d']
PALETTES = [
    ('423e38','f4e7d2','48576b','282b32','292421'),
    ('b16539','fdf1db','343547','fff6e9','944328'),
    ('cfad7e','f6eddb','404348','5b3831','3b2e26'),
    ('899674','fbf5df','e0d5b8','eeeadc','8c623d'),
    ('2d4b6d','f8efe2','b99a70','493933','403226'),
    ('b64b45','fbebd4','354c60','f9f3eb','68352b'),
    ('dad1c2','f2ebdf','3d393b','f6e4cf','312c28'),
    ('534858','f8e5d4','c9b595','654935','885232')
]

def smooth(t):
    t = min(1, max(0, t))
    return t*t*(3-2*t)

def between(a, b, t):
    u = smooth(t)
    return {a:1-u, b:u}

def xyz(p):
    return (p[0]*.001, -p[2]*.001, p[1]*.001)

def source_shape(obj, part, female):
    # Preserve the head silhouette and finger topology, reduce unseen detail.
    low = 842 if female else 880
    pts = [(v.co.x*1000, v.co.z*1000, -v.co.y*1000) for v in obj.data.vertices]
    top = max(v[1] for v in pts)
    indices = {}
    sub = []
    for i, (x,h,z) in enumerate(pts):
        keep = (h > top-305) if part=='face' else (x > 277 and 642 < h < low+48)
        if keep:
            indices[i] = len(sub)
            sub.append((x,h,z))
    polys = [tuple(indices[i] for i in f.vertices) for f in obj.data.polygons
             if all(i in indices for i in f.vertices)]
    mesh = bpy.data.meshes.new('Study-'+part)
    mesh.from_pydata(sub,[],polys)
    ob = bpy.data.objects.new('Study', mesh)
    bpy.context.collection.objects.link(ob)
    dec = ob.modifiers.new('Silhouette','DECIMATE')
    dec.ratio = 1.0 if part=='face' else .27
    ev = ob.evaluated_get(bpy.context.evaluated_depsgraph_get())
    surf = ev.to_mesh()
    data = ([tuple(v.co) for v in surf.vertices],[tuple(f.vertices) for f in surf.polygons],top)
    ev.to_mesh_clear()
    bpy.data.objects.remove(ob, do_unlink=True)
    return data

SHAPES = [{part:source_shape(ob,part,i) for part in ('face','hand')} for i,ob in enumerate(REFERENCE)]
for ob in REFERENCE:
    bpy.data.objects.remove(ob, do_unlink=True)
bpy.data.orphans_purge(do_recursive=True)

class Tailor:
    def __init__(self, n):
        self.identity = n
        self.n = [0,1,2,3,4,5,6,7,4,5,0,3,2,7,4,5][n]
        self.detail = {}
        self.fine = set()
        self.f = n%2
        self.prefix = 'P%d_' % n
        self.random = random.Random(1703+n)
        self.pos, self.polys, self.swatch, self.weights, self.tone = [],[],[],[],[]
        self.shoulder = 173 if self.f else 186
        self.fit = [.947,.871,1.007,.957,.929,.86,.944,.935,.981,.923,.964,.854,1.014,.979,1.038,.866][n]
        self.shoulder *= self.fit
        self.tote = n in (1,2,5,7,10,13,15)
        self.pack = n in (0,3,6,8,11)
        self.pivots = {'Hips':((0,942,0),None), 'Spine':((0,1050,0),'Hips'),
                       'Head':((0,1495,28),'Spine')}
        for sign,side in [(-1,'R'),(1,'L')]:
            self.pivots.update({
                'Thigh'+side:((sign*94,942,0),'Hips'),
                'Shin'+side:((sign*94,522,0),'Thigh'+side),
                'Foot'+side:((sign*94,102,0),'Shin'+side),
                'Arm'+side:((sign*self.shoulder,1406,0),'Spine'),
                'Elbow'+side:((sign*(self.shoulder+52),1115,0),'Arm'+side),
                'Palm'+side:((sign*(self.shoulder+77),862,0),'Elbow'+side),
                'Load'+side:((sign*(self.shoulder+85),796,27),'Palm'+side)
            })

    def point(self, p, hue, weight, tint=1):
        self.pos.append(xyz(p))
        self.swatch.append(hue)
        self.weights.append({weight:1} if isinstance(weight,str) else weight)
        self.tone.append((tint,tint,tint,1) if isinstance(tint,(float,int)) else (*tint,1))
        return len(self.pos)-1

    def bands(self, rings, cap=True):
        k = len(rings[0])
        if cap:
            self.polys.append(tuple(reversed(rings[0])))
            self.polys.append(tuple(rings[-1]))
        for a,b in zip(rings,rings[1:]):
            self.polys.extend((a[j-1],a[j],b[j],b[j-1]) for j in range(k))

    def loft(self, rows, hue, weight, k=16, square=1, rumple=0, tint=1):
        rings=[]
        for i,(x,h,z,w,d) in enumerate(rows):
            ring=[]
            for j in range(k):
                t = 2*pi*j/k
                sx = math.copysign(abs(sin(t))**square,sin(t))
                sz = math.copysign(abs(cos(t))**square,cos(t))
                wrinkle = rumple*(.52*sin(t*6+h*.007)+.48*cos(t*4-h*.023))
                p = x+sx*(w+wrinkle),h+rumple*sin(t*4+h*.045),z+sz*(d+wrinkle)
                lighting = (.84 if not i else .97 if i==1 else 1) * (1+wrinkle*.022)*tint
                ring.append(self.point(p,hue,weight(*p) if callable(weight) else weight,lighting))
            rings.append(ring)
        self.bands(rings)

    def oval(self, x,h,z,w,y,d, hue,weight,k=12,tint=1):
        self.loft([(x,h+sin(a)*y,z,max(.05,w*cos(a)),max(.05,d*cos(a)))
                   for a in (-1.56,-1.07,-.55,0,.55,1.07,1.56)],hue,weight,k,tint=tint)

    def box(self, x,h,z,w,y,d, hue,weight,tint=1):
        b = min(w,y,d)*.155
        self.loft([(x,h-y/2,z,w/2-b,d/2-b),(x,h-y/2+b,z,w/2,d/2),
                   (x,h+y/2-b,z,w/2,d/2),(x,h+y/2,z,w/2-b,d/2-b)],
                  hue,weight,12,square=.31,tint=tint)

    def cord(self, path, rad, hue, weight, k=6, tint=1):
        # Parallel transport a small section along piped seams, straps and hair.
        rings=[]
        v = [Vector(p) for p in path]
        up = Vector((0,0,1))
        for i,p in enumerate(v):
            tangent = (v[min(len(v)-1,i+1)]-v[max(0,i-1)]).normalized()
            if abs(tangent.dot(up))>.99: up = Vector((1,0,0))
            u = up.cross(tangent).normalized()
            up = tangent.cross(u).normalized()
            r = rad[i] if isinstance(rad,list) else rad
            ring=[]
            for j in range(k):
                a = j*2*pi/k
                q = p + r*(cos(a)*u+sin(a)*up)
                ring.append(self.point(q,hue,weight(*q) if callable(weight) else weight,tint))
            rings.append(ring)
        self.bands(rings)

    def face(self):
        portraits.face(self,SHAPES[self.f]['face'])

    def hair(self):
        coiffure.style(self)

    def sleeve(self, s, side):
        n = self.n
        sh = self.shoulder
        arm = 'Arm'+side
        fore = 'Elbow'+side
        palm = 'Palm'+side
        def blend(x,h,z):
            if h > 1355:
                return between(arm,'Spine',(h-1355)/118*.62)
            if h > 1194:return arm
            return between(fore,arm,(h-1055)/127)
        factor = self.fit*(.93 if self.f else 1)
        short = n in (3,4)
        def section(rows,c,t=1,rough=0):
            start=len(self.pos)
            self.loft([(s*(sh+off),h,0,w*factor,d*factor) for h,off,w,d in rows],
                      c,blend,18,rumple=rough,tint=t)
            if c==COAT and rough:
                wardrobe.sleeve_uv(self,start,rows,s,factor)
        if short:
            # Taper the arm into the palm. The two pieces share a joint falloff
            # at the wrist so the seam remains hidden during arm swings.
            def wrist_blend(x,h,z):
                return between(palm,fore,(h-823)/60) if h<900 else blend(x,h,z)
            rows=[(829,81,14,22),(852,80,21,28),(868,79,24,31),(898,76,27,34),
                  (966,71,35,40),(1050,62,40,48),(1112,52,40,47),(1167,42,44,50),(1255,25,49,52)]
            self.loft([(s*(sh+off),h,0,w*factor,d*factor) for h,off,w,d in rows],
                      SKIN,wrist_blend,22,tint=.98)
            section([(1187,36,68,76),(1195,36,68,77),(1260,29,72,76),(1356,12,74,84),
                     (1395,0,74,83),(1424,-9,59,65),(1448,-19,21,36)],COAT,rough=2.7)
            section([(1184,37,69,78),(1200,37,69,78)],COAT,.79)
        else:
            section([(853,77,44,46),(885,75,52,51),(909,73,61,58),(949,70,60,59),(967,72,54,52),
                     (1012,67,64,69),(1073,60,61,60),(1091,53,68,72),(1118,51,61,65),
                     (1159,45,63,66),(1199,36,68,70),(1217,34,62,70),(1278,27,70,73),
                     (1360,15,71,82),(1393,0,73,85),(1423,-14,60,67),(1437,-28,35,42),
                     (1446,-40,22,18)],COAT,rough=3.2)
            section([(852,77,45,46),(856,77,48,49),(892,75,51,52),(897,74,46,47)],COAT,.75)
            section([(838,78,38,41),(855,77,39,42),(869,75,38,41)],TEE)

            self.loft([(s*(sh+79),821,0,18,23),(s*(sh+78),854,0,25,29),
                       (s*(sh+76),884,0,27,31)],SKIN,
                      lambda x,h,z:between(palm,fore,(h-823)/60),16,tint=.95)
        # Rotate the relaxed hands from the reference pose into the sleeve.
        vtx,faces,_ = SHAPES[self.f]['hand']
        base = len(self.pos)
        factor_arm = factor
        wrist = 842 if self.f else 880
        for x,h,z in vtx:
            u = h-wrist
            factor = .46 if self.f else .31
            dx = x-(348 if self.f else 375)+factor*u
            dz = z-(45 if self.f else 67)+u*.235
            if u>5:
                dx*=1-.67*smooth(u/40)
                dz*=1-.61*smooth(u/40)
            h=862+u*1.04
            if u < -38:
                # Bend the four fingers around the bag strap. The inner and
                # outer surface of each finger follow concentric arcs.
                curl = smooth((-u-38)/122)
                if s>0 and self.tote:
                    length=max(0,-u-(71 if self.f else 78))
                    a=min(3.68,length*.042)
                    center=10 if self.f else 17
                    rad=21+(dx-center)*.61
                    grip=smooth(length/20)
                    tx=center-21+cos(a)*rad
                    ty=(788 if self.f else 781)-sin(a)*rad
                    dx += (tx-dx)*grip
                    h += (ty-h)*grip
                    dz *= 1-.22*curl
                else:
                    dx-=curl*(35 if self.f else 40)
                    dz*=1-.47*curl
                    h+=curl*21
                    if u<-109:
                        angle=smooth((-u-110)/62)*1.15
                        h+=13*angle
                        dx-=9*angle
            if short and u>-30:
                match=smooth((u+30)/31)
                size=max(1,sqrt((dx/23)**2+(dz/33)**2))
                shrink=(1-match)+match*min(1,factor_arm/size)*(1-.77*smooth((u-4)/37))
                dx=dx*shrink-match*3
                dz*=shrink
            self.point((s*(sh+82+dx),h,dz),SKIN,between(palm,fore,(h-823)/60),.98)
        self.polys.extend(tuple(i+base for i in (f if s>0 else reversed(f))) for f in faces)
        if self.tote and s>0:
            handle = 'Load'+side
            x = sh+92
            for i in (-1,1):
                self.cord([(x+i*39,637,-64),(x+i*38,732,-44),(sh+78,783,-32),
                           (sh+79,785,57),(x+i*38,740,113),(x+i*39,641,135)],5,BAG,handle)
            self.box(x,497,35,126,302,314,PAPER,handle)
            self.box(x,647,35,119,9,303,LINING,handle,.63)
            for k in (-1,1):
                self.box(x+k*63,515,35,4,48,48,BAG,handle)
                self.box(x+k*66,515,35,3,29,29,PAPER,handle)
                self.box(x+k*63,463,35,4,6,86,BAG,handle)
            self.box(x,359,35,127,16,315,BAG,handle)

    def pants(self, s, side):
        thigh,knee,foot = 'Thigh'+side,'Shin'+side,'Foot'+side
        def leg(x,h,z):
            if h>733:return between(thigh,'Hips',(h-733)/169)
            if h<208:return between(foot,knee,(h-91)/117)
            return between(knee,thigh,(h-450)/146)
        wardrobe.trousers(self,s,leg)
        # Toe box tapers outwards into a flared rubber sole.
        ox = s*94
        self.loft([(ox,5,59,54,139),(ox,12,59,57,142),(ox,32,59,58,142),(ox,39,59,54,139)],
                  LIGHT,foot,18,square=.68,tint=.82)
        self.loft([(ox,36,59,55,137),(ox,51,57,54,135),(ox,72,53,52,129),(ox,80,42,51,115),
                   (ox,98,9,50,85),(ox,124,-9,49,68),(ox,140,-11,47,63)],SHOE,foot,16,square=.72)
        self.loft([(ox,109,-8,36,46),(ox,148,-5,34,41),(ox,180,-3,32,36)],TEE,foot,12)
        for j in range(4):
            self.cord([(ox-31,80+j*7,127-15*j),(ox,87+j*7,133-15*j),
                       (ox+31,80+j*7,127-15*j)],3,LIGHT,foot,5)
        self.cord([(ox+s*50,53,98),(ox+s*56,52,28),(ox+s*47,83,-22)],5,TRIM,foot)

    def coat(self):
        def torso(x,h,z):return between('Hips','Spine',(h-931)/198)
        wardrobe.jacket(self,torso)
        wardrobe.accessories(self,torso)

    def shade(self, mesh):
        # Object-space diffuse occlusion is baked into vertex colour. No textures
        # or per-light shadow passes are required for garment folds at runtime.
        tree=BVHTree.FromPolygons([v.co for v in mesh.vertices], self.polys)
        rays=[]
        for j in range(24):
            z=1-2*(j+.5)/24
            r=math.sqrt(1-z*z)
            rays.append(Vector((r*cos(j*2.39996),r*sin(j*2.39996),z)))
        factors=[]
        for i,v in enumerate(mesh.vertices):
            normal=v.normal
            bias=v.co+normal*.0007
            occ=0
            for ray in rays:
                cosTheta=normal.dot(ray)
                if cosTheta < .025: continue
                _,_,_,d=tree.ray_cast(bias,ray,.155)
                if d is not None:occ+=cosTheta*(1-d/.155)
            scale=1-min(.60,occ*.099)
            factors.append(scale)
        # Smooth only low-frequency occlusion. Preserve sharp seams, pupils
        # and the hand-painted colour accents around cheeks and lips.
        neighbors=[set() for _ in factors]
        for edge in mesh.edges:
            a,b=edge.vertices
            neighbors[a].add(b)
            neighbors[b].add(a)
        for _ in range(3):
            factors=[.47*v+.53*sum(factors[j] for j in neighbors[i])/len(neighbors[i])
                     if neighbors[i] else v for i,v in enumerate(factors)]
        for i,scale in enumerate(factors):
            r,g,b,a=self.tone[i]
            if self.swatch[i]==IRIS: continue
            if self.swatch[i]==HAIR:scale=.76+.24*scale
            if self.swatch[i]==PANT:scale=.53+.47*scale
            if self.swatch[i]==SKIN and i in self.detail:
                height=v.co.z*1000
                # Preserve the painted shadows near the eyes but keep the
                # actual occlusion under the fringe, chin and shirt collar.
                middle=smooth((height-1521)/56)*(1-smooth((height-1645)/47))
                k=.21+.18*middle+(.19+.23*middle)*self.detail[i][2]
                scale=k+(1-k)*scale
            self.tone[i] = r*scale,g*scale,b*scale,a

    def build(self):
        self.face()
        self.hair()
        for sign,side in [(-1,'R'),(1,'L')]:
            self.sleeve(sign,side)
            self.pants(sign,side)
        self.coat()
        mesh = bpy.data.meshes.new(self.prefix+'Skin')
        mesh.from_pydata(self.pos, [], self.polys)
        mesh.update()
        obj = bpy.data.objects.new(self.prefix+'Near', mesh)
        bpy.context.collection.objects.link(obj)
        for p in mesh.polygons:
            p.use_smooth=True
        mesh.uv_layers.new(name='Dyes')
        mesh.uv_layers.new(name='Detail')
        uv=mesh.uv_layers['Dyes']
        detail=mesh.uv_layers['Detail']
        for loop in mesh.loops:
            i=loop.vertex_index
            x,y,w=self.detail.get(i,(self.pos[i][0]*5,self.pos[i][2]*5,0))
            uv.data[loop.index].uv=((self.swatch[i]+.5)/16, 1-w)
            detail.data[loop.index].uv=(x,1-y)
        mesh.uv_layers.active_index=0
        uv.active_render=True
        self.shade(mesh)
        tint = mesh.color_attributes.new(name='Shading',type='BYTE_COLOR',domain='POINT')
        for i, t in enumerate(self.tone):
            tint.data[i].color = t

        # A Blender-native palette for editing. The application uses its own
        # texture in the same UV slots so each visitor can have a separate look.
        mat = bpy.data.materials.new(name=self.prefix+'Fabric')
        mat.use_nodes = True
        tree=mat.node_tree
        dye=tree.nodes.new('ShaderNodeTexImage')
        dye.interpolation='Closest'
        img=bpy.data.images.new(self.prefix+'Dyes',width=16,height=1,alpha=False)
        palette=BASE[:]
        palette[COAT],palette[TEE],palette[PANT],palette[SHOE],palette[BAG]=PALETTES[self.n]
        img.pixels = [v for c in palette for v in [*(i/255 for i in bytes.fromhex(c)),1.0]]
        img.pack()
        dye.image=img
        # The viewport and exported game meshes share both UV sets. A given
        # vertex can be on the face, hair, coat or trousers, never all four.
        def node(kind,x,y,label=''):
            a=tree.nodes.new('ShaderNode'+kind)
            a.location=(x,y)
            a.label=label
            return a
        def use(value,socket):
            if isinstance(value,(int,float)):
                socket.default_value=value
            else:
                tree.links.new(value,socket)
        def mathop(op,x,y,*args):
            a=node('Math',x,y)
            a.operation=op
            for i,v in enumerate(args):use(v,a.inputs[i])
            return a.outputs[0]
        coords=node('UVMap',-2000,0)
        coords.uv_map='Detail'
        mask=node('UVMap',-2000,270)
        mask.uv_map='Dyes'
        split=node('SeparateXYZ',-1750,370)
        use(mask.outputs[0],dye.inputs[0])
        use(mask.outputs[0],split.inputs[0])
        dye.location=(-1410,700)
        blend=mathop('SUBTRACT',-1530,310,1,split.outputs['Y'])
        result=dye.outputs[0]
        for i,(region,filename,gain) in enumerate((
                (SKIN,'f.png' if self.f else 'm.png',1),
                (HAIR,'fibres.png',5.7),(COAT,'tops.png',1.8),(PANT,'trousers.png',1.705))):
            y=35-i*470
            x=-1010+i*230
            tex=node('TexImage',-1510,y,filename)
            tex.image=bpy.data.images.load(str(OUT/'skin'/filename),check_existing=True)
            if region!=SKIN: tex.image.colorspace_settings.name='Non-Color'
            if region==HAIR: tex.extension='MIRROR'
            if not tex.image.packed_file: tex.image.pack()
            use(coords.outputs[0],tex.inputs[0])
            factor=mathop('COMPARE',-1250,y,split.outputs['X'],(region+.5)/16,.025)
            if region!=HAIR:
                factor=mathop('MULTIPLY',-1050,y,factor,blend)
            mix=node('MixRGB',x+180,700-i*117,filename)
            mix.blend_type='MIX' if region==SKIN else 'MULTIPLY'
            use(factor,mix.inputs[0])
            use(result,mix.inputs[1])
            sample=tex.outputs[0]
            if region!=SKIN:
                sample=mathop('MULTIPLY',-1240,y-215,sample,gain)
            use(sample,mix.inputs[2])
            result=mix.outputs[0]
        shade=node('VertexColor',-265,-185,'Contact shadows')
        shade.layer_name='Shading'
        mul=node('MixRGB',55,350,'Baked ambient occlusion')
        mul.blend_type='MULTIPLY'
        use(1,mul.inputs[0])
        use(result,mul.inputs[1])
        use(shade.outputs[0],mul.inputs[2])
        bsdf=tree.nodes.get('Principled BSDF')
        bsdf.location=(305,350)
        tree.nodes.get('Material Output').location=(630,350)
        use(mul.outputs[0],bsdf.inputs['Base Color'])
        tree.nodes.active=dye
        mesh.materials.append(mat)

        arm = bpy.data.armatures.new(self.prefix+'Armature')
        rig = bpy.data.objects.new(self.prefix+'Rig',arm)
        bpy.context.collection.objects.link(rig)
        bpy.context.view_layer.objects.active=rig
        bpy.ops.object.mode_set(mode='EDIT')
        for key,(pt,parent) in self.pivots.items():
            b=arm.edit_bones.new(self.prefix+key)
            b.head=xyz(pt)
            b.tail=b.head+Vector((0,0,.071))
            if parent:
                b.parent=arm.edit_bones[self.prefix+parent]
            b.roll=0
        bpy.ops.object.mode_set(mode='OBJECT')
        groups={key:obj.vertex_groups.new(name=self.prefix+key) for key in self.pivots}
        for idx,ws in enumerate(self.weights):
            for bone,w in ws.items():
                if w>.0001: groups[bone].add([idx],w,'REPLACE')
        far = obj.copy()
        far.name=self.prefix+'Far'
        far.data=obj.data.copy()
        bpy.context.collection.objects.link(far)
        bpy.context.view_layer.objects.active=far
        if self.fine:
            bm=bmesh.new()
            bm.from_mesh(far.data)
            bm.verts.ensure_lookup_table()
            bmesh.ops.delete(bm,geom=[bm.verts[i] for i in self.fine],context='VERTS')
            bm.to_mesh(far.data)
            bm.free()
        # Simplification can extrapolate UVs outside the original range.
        # Preserve the distinction between scalp coverage and loose fibres
        # per face until we have restored the two legal ranges.
        flag=far.data.attributes.new('HairRegion','INT','FACE')
        dyes=far.data.uv_layers['Dyes'].data
        for poly in far.data.polygons:
            uv=dyes[poly.loop_start].uv
            if int(uv.x*16)==HAIR:
                flag.data[poly.index].value=2 if uv.y<0 else 1
        mod=far.modifiers.new('Distance','DECIMATE')
        mod.ratio=.129
        bpy.ops.object.modifier_apply(modifier=mod.name)
        flag=far.data.attributes['HairRegion']
        dyes=far.data.uv_layers['Dyes'].data
        for poly in far.data.polygons:
            kind=flag.data[poly.index].value
            if kind:
                lo,hi=(-1.01,-.01) if kind==2 else (0.,1.)
                for idx in poly.loop_indices:
                    dyes[idx].uv.y=max(lo,min(hi,dyes[idx].uv.y))
        far.data.attributes.remove(flag)
        far.data.validate()
        far.data.update()
        # Keep one armature for both meshes, and no redundant animation tracks.
        bpy.ops.object.select_all(action='DESELECT')
        rig.select_set(True)
        for m in (far,obj):
            m.parent=rig
            mod=m.modifiers.new('Skinning','ARMATURE')
            mod.object=rig
            m.select_set(True)
        file=OUT/('shopper%d.glb'%self.identity)
        bpy.context.view_layer.objects.active=rig
        bpy.ops.export_scene.gltf(filepath=str(file),export_format='GLB',use_selection=True,
                                  export_animations=False,export_materials='NONE',export_vertex_color='ACTIVE',
                                  export_active_vertex_color_when_no_material=True,export_skins=True,export_morph=False)
        print('Built',file.name,len(obj.data.vertices),len(far.data.vertices),file.stat().st_size,flush=True)
        rig.location.x = (self.identity%8-3.5)*.76
        rig.location.y = self.identity//8*1.28
        rig.location.z = self.identity//8*1.65
        far.hide_render=True
        far.hide_set(True)
        rig.show_in_front=False
        arm.display_type='STICK'
        rig.hide_set(True)

import os
test_set=os.environ.get('SHOPPER_IDS','')
for n in (map(int,test_set.split(',')) if test_set else range(len(portraits.PROFILES))):
    Tailor(n).build()
bpy.ops.object.select_all(action='DESELECT')
bpy.data.orphans_purge(do_recursive=True)
bpy.context.preferences.filepaths.save_version=0
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            area.spaces.active.shading.type='MATERIAL'
            area.spaces.active.overlay.show_overlays=False
            view=area.spaces.active.region_3d
            view.view_distance=7
            view.view_location=Vector((0,.62,1.675))
            view.view_rotation=(.7654,.6435,0,0)
if not test_set:
    bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'art'/'Shoppers.blend'),compress=True)
