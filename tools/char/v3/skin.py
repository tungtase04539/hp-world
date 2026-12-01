"""CPU raster projection of original AI portraits into MakeHuman's existing UV.
Source sheet: front in left half; profile in right. Original neck/body pixels stay intact.
"""
import bpy, numpy as np, os, json

def project(body,base,sheet,c,out,size=2048):
    if not os.path.isfile(sheet): raise FileNotFoundError('Required GPT portrait sheet: '+sheet)
    srcim=bpy.data.images.load(sheet,check_existing=True)
    sw,sh=srcim.size; src=np.array(srcim.pixels[:],dtype=np.float32).reshape(sh,sw,4)
    bw,bh=base.size; old=np.array(base.pixels[:],dtype=np.float32).reshape(bh,bw,4)
    yy=np.minimum((np.arange(size)+.5)*bh/size,bh-1).astype(int)
    xx=np.minimum((np.arange(size)+.5)*bw/size,bw-1).astype(int)
    target=old[yy[:,None],xx[None,:]].copy()
    H=c['height_m']; top=max(v.co.z for v in body.data.vertices); chin=.875*H
    female=c['sex']=='f'
    config=dict(front_center=.25 if female else .255,front_width=.40,profile_center=.75,profile_width=.47,
                source_top=.11,source_chin=.685 if female else .667,head_width=.182,head_depth=.202,
                profile_nose_left=False)
    sidecar=os.path.splitext(sheet)[0]+'.json'
    if os.path.isfile(sidecar): config.update(json.load(open(sidecar,encoding='utf8')))
    # Landmarks are measured on the actual portrait pixels and fitted mesh,
    # rather than assuming that the eyes sit a fixed fraction below the crown.
    # These head topology indices survive the clothing-only pruning in build_mh.
    def z_at(index):
        return float(body.data.vertices[index].co.z)
    eye_objects=[o for o in bpy.data.objects if o.type=='MESH'
                 and o.name.startswith(c['id']) and 'high-poly' in o.name]
    if not eye_objects:
        raise RuntimeError('Skin registration requires the fitted eyeball mesh')
    eye_coords=np.array([v.co[:] for o in eye_objects for v in o.data.vertices])
    eye_z=float((eye_coords[:,2].min()+eye_coords[:,2].max())*.5)
    eye_x=float(np.mean(eye_coords[eye_coords[:,0]>0,0]))
    source_eye=.397 if female else .375
    source_brow=.347 if female else .331
    source_mouth=.570 if female else .554
    # Center of the lip opening, nostril base, nose tip, eyes, eyebrows, crown.
    landmark_z=np.array([z_at(3910),z_at(537),z_at(343),z_at(294),
                         eye_z,z_at(227),top])
    landmark_v=np.array([config['source_chin'],source_mouth,
                         .517 if female else .493,.492 if female else .473,
                         source_eye,source_brow,config['source_top']])
    if not np.all(np.diff(landmark_z)>0):
        raise RuntimeError('Unexpected head topology: facial landmarks are not ordered')
    config['registration']={'mesh_z':landmark_z.tolist(),'source_y':landmark_v.tolist(),
                            'eye_half_spacing':eye_x,'eyeball_pixels_removed':True,
                            'profile_mode':'clean-cheek-patch'}
    def sample(u,v):
        sx=np.clip(u*(sw-1),0,sw-1); sy=np.clip((1-v)*(sh-1),0,sh-1)
        ix=sx.astype(int); iy=sy.astype(int); jx=np.minimum(ix+1,sw-1); jy=np.minimum(iy+1,sh-1)
        fx=(sx-ix)[:,None]; fy=(sy-iy)[:,None]
        return ((src[iy,ix]*(1-fx)+src[iy,jx]*fx)*(1-fy)+(src[jy,ix]*(1-fx)+src[jy,jx]*fx)*fy)
    body.data.calc_loop_triangles(); uv=body.data.uv_layers.active.data
    count=0
    for tri in body.data.loop_triangles:
        vs=[body.data.vertices[i] for i in tri.vertices]
        if max(v.co.z for v in vs)<.858*H: continue
        coords=np.array([v.co[:] for v in vs]); normals=np.array([v.normal[:] for v in vs])
        q=np.array([uv[i].uv[:] for i in tri.loops])*size
        lo=np.maximum(np.floor(q.min(0)).astype(int),0); hi=np.minimum(np.ceil(q.max(0)).astype(int),size-1)
        if np.any(hi<lo): continue
        xs,ys=np.meshgrid(np.arange(lo[0],hi[0]+1),np.arange(lo[1],hi[1]+1)); points=np.column_stack((xs.ravel()+.5,ys.ravel()+.5))
        a,b,d=q; det=(b[1]-d[1])*(a[0]-d[0])+(d[0]-b[0])*(a[1]-d[1])
        if abs(det)<1e-8: continue
        w0=((b[1]-d[1])*(points[:,0]-d[0])+(d[0]-b[0])*(points[:,1]-d[1]))/det
        w1=((d[1]-a[1])*(points[:,0]-d[0])+(a[0]-d[0])*(points[:,1]-d[1]))/det
        weights=np.column_stack((w0,w1,1-w0-w1)); valid=np.all(weights>=-1e-5,axis=1)
        if not valid.any(): continue
        weights=weights[valid]; pos=weights@coords; norm=weights@normals
        X=xs.ravel()[valid]; Y=ys.ravel()[valid]
        v=np.interp(pos[:,2],landmark_z,landmark_v)
        # Front eye centers are measured at x=.174/.336; scale the fitted
        # eyeball spacing accordingly, with a slightly broader mouth/chin fit.
        scale=np.interp(pos[:,2],[landmark_z[0],landmark_z[1],eye_z,top],
                         [2.10,2.25,.080/eye_x,2.05])
        u=config['front_center']+pos[:,0]*scale
        front=sample(u,v)
        # An AI iris must never be painted on an eyelid: the real eyeballs
        # already supply the complete iris. Keep the brows and upper lid skin.
        eye_distance=np.minimum(np.abs(u-(config['front_center']-.080)),
                                np.abs(u-(config['front_center']+.080)))
        eye_mask=np.clip((1-(eye_distance/.043)**2-((v-source_eye)/.025)**2)*3,0,1)
        clean_eye=sample(u,np.full_like(v,source_eye+.041))
        front=front*(1-eye_mask[:,None])+clean_eye*eye_mask[:,None]
        # A profile is not a side UV map. Projecting all of it duplicates an
        # eye, lips and nose beside the ear. Use its feature-free cheek patch
        # for lateral skin variation; facial features come only from front.
        profile_u=.795+.045*np.clip((pos[:,1]+.15)/.20,0,1)
        profile_v=.445+.085*np.clip((top-pos[:,2])/(top-chin),0,1)
        profile=sample(profile_u,profile_v)
        f=np.clip((-norm[:,1]-.15)/.65,0,1)
        side=np.clip((np.abs(norm[:,0])-.25)/.55,0,1)
        # Feature-bearing front pixels must not wrap onto temples or ears.
        feature_fade=np.clip((.090-np.abs(pos[:,0]))/.025,0,1)
        f*=feature_fade
        blend=front*f[:,None]+profile*(1-f[:,None]); orientation=np.maximum(f,side*.75)
        # Soft neck feather; retain source texture on rear scalp and below jaw.
        neck=np.clip((pos[:,2]-.860*H)/(.032*H),0,1); neck=neck*neck*(3-2*neck)
        crown=np.clip((top+.005-pos[:,2])/.02,0,1)
        strength=neck*orientation*crown*.88
        # Bright background pixels never paint white patches around the silhouette.
        rgb=blend[:,:3]; bright=np.min(rgb,axis=1)>.87
        strength[bright]*=.0
        target[Y,X,:3]=target[Y,X,:3]*(1-strength[:,None])+rgb*strength[:,None]
        count+=int((strength>.1).sum())
    im=bpy.data.images.new(c['id']+'_V3Skin',size,size,alpha=True)
    im.pixels[:]=target.ravel(); im.filepath_raw=os.path.join(out,c['id']+'_skin.png'); im.file_format='PNG'; im.save(); im.pack()
    return im,dict(source=sheet,size=size,painted_samples=count,projection=config)
