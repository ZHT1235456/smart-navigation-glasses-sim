import * as T from 'three'

// The cached glTFs and the two portrait atlases belong to the lifetime of the
// app. Palette textures belong to an individual and are freed with the actor.
const atlases: T.Texture[] = []
const loading: Promise<T.Texture>[] = []

export function loadPortraits(id: number) {
  const i = id & 1
  loading[2] ??= new T.TextureLoader().loadAsync('/people/skin/fibres.png').then((map) => {
    map.flipY = false
    map.anisotropy = 6
    map.wrapS = T.MirroredRepeatWrapping
    map.wrapT = T.MirroredRepeatWrapping
    return (atlases[2] = map)
  })
  loading[3] ??= new T.TextureLoader().loadAsync('/people/skin/tops.png').then((map) => {
    map.flipY = false
    map.anisotropy = 4
    return (atlases[3] = map)
  })
  loading[4] ??= new T.TextureLoader().loadAsync('/people/skin/trousers.png').then((map) => {
    map.flipY = false
    map.anisotropy = 4
    return (atlases[4] = map)
  })
  loading[i] ??= new T.TextureLoader().loadAsync('/people/skin/' + (i ? 'f' : 'm') + '.png').then((map) => {
    map.flipY = false
    map.anisotropy = 4
    map.colorSpace = T.SRGBColorSpace
    return (atlases[i] = map)
  })
  return Promise.all([loading[2], loading[3], loading[4], loading[i]])
}

// The first UV set is a constant palette column + portrait coverage. Detail
// stores landmark coordinates on skin, root-to-tip coordinates on curved locks,
// and bind-space coordinates on fabric. The same shader serves both LODs.
const varyings = /* glsl */ `
  varying vec2 vDetail;
  varying vec2 vSwatch;
  varying vec3 vRest;
  varying vec3 vStrand;
`
// Cheek midtones sampled from each source portrait in GLB identity order.
// Carry that colour into the jaw, neck and ears rather than fading to a
// single peach colour. The shopper's individual tint affects both equally.
const complexion = [
  0xb98e78, 0xc89e8e, 0xc59177, 0xcf9e94, 0xbf8f75, 0xcaa08c, 0xbe927b, 0xcc9d8d, 0xb7896c, 0xc5967d,
  0xc5957a, 0xc9a090, 0xc08e72, 0xc89982, 0xbe8b70, 0xcca08d,
]
const surface = /* glsl */ `
  #include <map_fragment>
  float region = floor(vSwatch.x * 16.0);
  float skin = 1.0 - step(0.5, region);
  float hair = 1.0 - step(0.5, abs(region - 1.0));
  float cloth = step(1.5, region) * (1. - step(4.5, region));
  float eye = 1. - step(.5,abs(region-13.));
  // Derivatives are taken before material branches, even on a silhouette.
  // A fragment on a face need not sample both clothing atlases.
  vec2 du=dFdx(vDetail),dv=dFdy(vDetail);
  if (skin > .5) {
    vec3 face = textureGrad(portraitMap,vDetail,du,dv).rgb;
    vec3 tint = pow(diffuseColor.rgb / vec3(.89,.582,.432), vec3(.42));
    vec3 base = mix(pow(cheekTone,vec3(.876))*1.047,vec3(.759,.468,.371),.32);
    vec3 pigment = pow(max(vec3(.0001),face/cheekTone),vec3(.938));
    float cover = vSwatch.y;
    vec3 tintSide = mix(base,vec3(.709,.425,.315),.274);
    float fromCrown=1744.-vRest.y;
    if(vRest.y>1435. && cover<.9998) {
      if(vViewPosition.z<5.) {
        // Use only the high frequencies of an adjacent patch of the same
        // character's cheek to carry pores around the jaw, ears and neck.
        vec2 grain = (vRest.xy + vRest.zz * vec2(.81,-.24)) * vec2(.027,.016);
        vec2 poreUV = (cheekPatch+(abs(fract(grain)*2.-1.)-.5)*vec2(46.,72.))/vec2(1536.,1024.);
        vec3 pores=texture2D(portraitMap,poreUV).rgb;
        vec3 smoothed=texture2D(portraitMap,poreUV,1.36).rgb;
        vec3 variation=clamp((pores+.02)/(smoothed+.02),vec3(.73),vec3(1.265));
        tintSide*=mix(vec3(1.),variation,.28*(1.-smoothstep(2.65,5.,vViewPosition.z)));
      }
      // Local-coordinate shading at the concha, the outer ear and neck.
      float temple=smoothstep(62.,77.,abs(vRest.x));
      float ear=temple*(1.-smoothstep(25.,42.,vRest.z))*smoothstep(89.,115.,fromCrown)*(1.-smoothstep(146.,167.,fromCrown));
      float inner=length((vec2(fromCrown,vRest.z)-vec2(127.,12.))/vec2(17.,10.));
      tintSide*=vec3(1.)-ear*vec3(.29,.37,.40)*(1.-smoothstep(.28,1.44,inner));
      tintSide*=1.+ear*.094*exp(-16.*(inner-1.38)*(inner-1.38));
      // Warm reflected light along the throat. Keep occlusion beneath
      // the jaw attached to the face while it turns or looks up.
      float front=smoothstep(-13.,41.,vRest.z);
      float under=fromCrown-183.-.48*max(0.,vRest.z)+.065*abs(vRest.x);
      float contour=exp(-.00167*(under-14.)*(under-14.));
      float neck=smoothstep(175.,228.,fromCrown)*(1.-smoothstep(273.,308.,fromCrown));
      float tendon=abs(vRest.x)-42.+(fromCrown-196.)*.29;
      float throat=exp(-.0018*vRest.x*vRest.x);
      float fold=exp(-.023*pow(abs(fromCrown-244.-.0063*vRest.x*vRest.x),2.));
      tintSide*=vec3(1.)-vec3(.195,.246,.267)*front*contour;
      tintSide*=1.+neck*(front*(.093*throat-.044*fold)-.139*exp(-.008*tendon*tendon));
      tintSide*=mix(vec3(1.),vec3(1.049,1.025,.998),neck);
    }
    diffuseColor.rgb=tint*mix(tintSide,base*pigment,cover);
  }

  // Directional microstructure in strand space. Keep it fixed on the
  // geometry and attenuate each frequency as it drops below a pixel.
  float fibreLight=1.;
  float scatter=0.;
  float grain=0.;
  if(hair>.5) {
    float strand=vDetail.x+.00029*sin(17.*vDetail.y+44.*vDetail.x);
    float size=fwidth(strand);
    float closeUp=1.-smoothstep(.00076,.0054,size);
    float pattern=.45*sin(722.*strand+1.46*sin(208.*strand))
                 +.37*cos(1785.*strand+1.5*cos(330.*strand))
                 +.22*cos(2612.*strand+1.36*sin(421.*strand));
    float thread=texture2D(fibreMap,vec2(strand,vDetail.y)).g;
    grain=clamp((thread-.193)*6.5,-.65,1.64);
    scatter=.63*grain+.49*pattern*closeUp;
    fibreLight=clamp(1.02+.93*scatter,.41,2.93);
    // Edge density is independent of colour. Leave the scalp, fabric and
    // background visible between strands, with no transparent draw sorting.
    float root=clamp(vSwatch.y-1.01,0.,1.);
    float density=min(1.,vSwatch.y)*(1.-smoothstep(.415,1.,root));
    float a=density+.58*scatter*min(1.,3.21*density*(1.-density));
    float opacity=smoothstep(.035,.844,a);
    if(opacity<.124) discard;
    diffuseColor.a=opacity;
    diffuseColor.rgb*=1.19*fibreLight;
    // Short roots grow into the scalp. Their density changes over a few
    // millimetres and varies with each fibre instead of ending at a hard rim.
    float fade=clamp(root-scatter*(.16+.2*root),0.,1.);
    vec3 scalp=mix(texture2D(map,vec2(.03125,.5)).rgb,cheekTone,.6);
    diffuseColor.rgb=mix(diffuseColor.rgb,scalp*vec3(.984,.96,.95),sqrt(root)*fade*.743);
  }
  if(abs(region-3.)<.5) {
    vec3 clothSample=textureGrad(textileMap,vDetail,du,dv).rgb;
    float relief=pow(clamp(clothSample.g*1.8,.19,1.86),1.71);
    vec3 sewn=diffuseColor.rgb*relief+vec3(.23,.2,.16)*smoothstep(.72,.88,clothSample.g);
    diffuseColor.rgb=mix(diffuseColor.rgb,sewn,vSwatch.y);
  }else if(abs(region-4.)<.5) {
    float denim=textureGrad(denimMap,vDetail,du,dv).g;
    diffuseColor.rgb*=mix(1.,clamp(pow(max(.02,denim*1.705),1.69),.19,1.86),vSwatch.y);
  }
  vec2 fibre = vDetail*vec2(485.,715.);
  vec2 blur = 1. - smoothstep(vec2(.72),vec2(3.1),fwidth(fibre));
  float stitch = .018*sin(fibre.y)*blur.y + .018*cos(fibre.x+fibre.y*.42)*blur.x;
  diffuseColor.rgb *= 1.+stitch*cloth;
`
const highlight = /* glsl */ `
  vec3 toward=normalize(vViewPosition);
  if(hair>.5) {
    vec3 tangent=vStrand*inversesqrt(max(1.e-16,dot(vStrand,vStrand)));
    vec3 key=normalize((viewMatrix*vec4(-.48,.81,.32,0.)).xyz);
    vec3 h=normalize(toward+key);
    vec3 overhead=normalize(toward+(viewMatrix*vec4(.42,.72,-.55,0.)).xyz);
    float line=dot(tangent,h);
    float soft=dot(tangent,overhead);
    float lambert=clamp(dot(normal,key),0.,1.);
    float bright=exp(-13.7*line*line);
    float wide=exp(-7.8*soft*soft);
    float rim=pow(clamp(1.-dot(normal,toward),0.,1.),3.3);
    float silk=.74+.66*max(-.77,scatter)+.28*grain;
    vec3 shine=vec3(.984,.97,1.)*bright*(.0067+.019*lambert)
              +vec3(1.,.84,.72)*(.0118*wide+.009*rim);
    outgoingLight=mix(outgoingLight,diffuseColor.rgb*vec3(1.17,1.143,1.128),.29);
    outgoingLight+=1.24*shine*silk*vColor.g;
  }
  // A bounced warm fill softens the terminator under cheekbones and brows.
  outgoingLight += skin*diffuseColor.rgb*vec3(.125,.113,.116);
  // Compress harsh direct lighting near the orbital rims and chin. Keep
  // enough form shadow for the head to read clearly against the bright mall.
  if(skin>.5) {
    outgoingLight = .68*outgoingLight + diffuseColor.rgb * vec3(.331,.321,.319);
  }
  if(eye>.5) {
    vec2 q=vDetail;
    // The red vertex channel stores aperture height before the blink.
    // Compensate for the part of the cornea covered by each lid.
    q.y += (.816-vSwatch.y)*16.*vColor.r*eyePose.z;
    vec2 p=q-eyePose.xy + vec2(0.,.31);
    float rad=length(p);
    float blur=min(2.8, max(.185,.62*fwidth(rad)));
    float ratio=clamp(abs(q.x)/16.,0.,1.);
    float softness=1.-smoothstep(.54,1.,ratio);
    float light=(.40+.60*softness)*(.185+.56*smoothstep(.018,.675,vSwatch.y));
    vec3 white=mix(vec3(.347,.166,.119),vec3(.496,.467,.464),softness);
    float wet=smoothstep(.7,.976,vSwatch.y);
    vec3 cornea=mix(white*light,white*vec3(.57,.47,.42),wet);
    float iris=1.-smoothstep(6.21-blur,6.21+blur,rad);
    float dark=1.-smoothstep(2.84-blur,2.84+blur,rad);
    float angle=atan(p.y,p.x+1.e-6);
    float streak=.79+.145*sin(angle*57.+rad*.98)+.134*sin(angle*91.+.42*rad);
    float limbus=1.-smoothstep(4.37,6.22,rad);
    vec3 brown=mix(vec3(.015,.009,.011),vec3(.071,.032,.018),
                   (.64+.36*clamp(.54+.136*p.y,0.,1.))*streak*limbus);
    brown=mix(brown,vec3(.009,.006,.008),dark);
    cornea=mix(cornea,brown*(.35+.65*light),iris);
    // Soft paired catchlights under the overhead skylight.
    vec2 glint=p+vec2(1.64,1.69)+toward.xy*1.22;
    float spread=.55+min(1.8,blur*.6);
    float reflectivity=.78/(1.+blur*blur*1.56);
    float shine=exp(-dot(glint,glint)/(spread*spread));
    glint.x-=1.18;
    shine+=.39*exp(-dot(glint,glint)/(.53*spread*spread));
    cornea+=vec3(.926,.972,1.)*(shine*reflectivity+.024*exp(-.25*pow(abs(p.y+2.),2.))*iris);
    outgoingLight=cornea*(.935-.28*eyePose.z);
  }
  #include <opaque_fragment>
`

export function skinMaterial(map: T.DataTexture, id: number, eyePose: T.Vector3) {
  const material = new T.MeshPhongMaterial({
    map,
    vertexColors: true,
    // Coverage is for the MSAA sample mask only. Preserve the clear alpha
    // so the canvas compositor never adds a pale outline to dark fibres.
    alphaToCoverage: true,
    blending: T.CustomBlending,
    blendSrc: T.OneFactor,
    blendDst: T.ZeroFactor,
    blendSrcAlpha: T.ZeroFactor,
    blendDstAlpha: T.OneFactor,
    side: T.DoubleSide,
    shininess: 26,
    specular: 0x181615,
  })
  material.onBeforeCompile = (shader) => {
    shader.uniforms.cheekPatch = { value: id & 1 ? new T.Vector2(287, 284) : new T.Vector2(265, 276) }
    shader.uniforms.cheekTone = { value: new T.Color(complexion[id]) }
    shader.uniforms.eyePose = { value: eyePose }
    shader.uniforms.denimMap = { value: atlases[4] }
    shader.uniforms.textileMap = { value: atlases[3] }
    shader.uniforms.fibreMap = { value: atlases[2] }
    shader.uniforms.portraitMap = { value: atlases[id & 1] }
    shader.vertexShader =
      varyings +
      '\nattribute vec3 hairDirection;\n#ifndef USE_UV1\nattribute vec2 uv1;\n#endif\n' +
      shader.vertexShader
        .replace(
          '#include <uv_vertex>',
          '#include <uv_vertex>\n vDetail = uv1; vSwatch = uv; vRest = position*1000.;',
        )
        // Most facial and hair vertices are rigid. Skip unused joints
        // and reuse the same weighted matrix for position and direction.
        .replace(
          '#include <skinbase_vertex>',
          `
          #ifdef USE_SKINNING
            mat4 boneMatX=getBoneMatrix(skinIndex.x);
            mat4 boneMatY=mat4(0.);
            mat4 boneMatZ=mat4(0.);
            mat4 boneMatW=mat4(0.);
            if(skinWeight.y!=0.)boneMatY=getBoneMatrix(skinIndex.y);
            if(skinWeight.z!=0.)boneMatZ=getBoneMatrix(skinIndex.z);
            if(skinWeight.w!=0.)boneMatW=getBoneMatrix(skinIndex.w);
          #endif
        `,
        )
        .replace(
          '#include <skinning_vertex>',
          `
          #ifdef USE_SKINNING
            transformed=(skinMatrix*vec4(transformed,1.)).xyz;
          #endif
        `,
        )
        .replace(
          '#include <skinnormal_vertex>',
          `
        #include <skinnormal_vertex>
        vec3 localStrand = hairDirection;
        #ifdef USE_SKINNING
          localStrand = mat3(skinMatrix)*localStrand;
        #endif
        vStrand = mat3(modelViewMatrix)*localStrand;
      `,
        )
    shader.fragmentShader =
      varyings +
      '\nuniform vec2 cheekPatch; uniform vec3 cheekTone; uniform vec3 eyePose; uniform sampler2D portraitMap; uniform sampler2D fibreMap; uniform sampler2D textileMap; uniform sampler2D denimMap;\n' +
      shader.fragmentShader
        .replace('#include <map_fragment>', surface)
        .replace(
          '#include <specularmap_fragment>',
          `
          #include <specularmap_fragment>
          specularStrength *= .14 + skin*.91 - .126*hair + (1.-step(.5,abs(region-8.)))*6.;
        `,
        )
        .replace('#include <opaque_fragment>', highlight)
  }
  return material
}
