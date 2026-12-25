"""실제 서킷 데이터로 public/tracks/<id>.json 을 만든다.
  중심선·도로 폭: TUMFTM/racetrack-database (LGPL-3.0, OpenStreetMap 기반)
  위경도 정렬과 모나코 중심선: bacinger/f1-circuits (MIT)
  고도: Terrain Tiles (Mapzen/AWS, terrarium)
사용법: python3 tools/build_tracks.py <캐시 폴더> [서킷 id ...]
좌표는 미터, x=동쪽, y=북쪽, h=위쪽. d(횡방향)는 진행 방향 기준 왼쪽이 +."""
import json, math, os, sys, urllib.request, io
import numpy as np
from PIL import Image
cache = sys.argv[1]; os.makedirs(cache, exist_ok=True)
out = os.path.join(os.path.dirname(__file__), '..', 'public', 'tracks')
RAW = 'https://raw.githubusercontent.com/'
def get(url, name):
    p = os.path.join(cache, name)
    if not os.path.exists(p):
        with urllib.request.urlopen(url, timeout=60) as r: open(p, 'wb').write(r.read())
    return open(p, 'rb').read()
geo = {f['properties']['id']: f for f in json.loads(get(RAW+'bacinger/f1-circuits/master/f1-circuits.geojson', 'circuits.json'))['features']}

# sectors/drs 는 랩 비율(0~1). 실제 위치를 직선 구간에 맞춘 근사값.
# pitSide: 진행 방향 기준 왼쪽 +1, 오른쪽 -1
T = {
 'monza':       dict(src='Monza', osmStart=True, geo='it-1922', name='몬자', en='Monza', country='이탈리아', zoom=14, sigma=60, aero=.80, runoff=16, pitSide=-1,
                     sectors=[.310,.660], drs=[dict(detect=.825,start=.935,end=.095),dict(detect=.425,start=.475,end=.600)], pit=[-420,330], theme='park'),
 'silverstone': dict(src='Silverstone', osmStart=True, geo='gb-1948', name='실버스톤', en='Silverstone', country='영국', zoom=14, sigma=70, aero=1.0, runoff=20, pitSide=-1,
                     sectors=[.290,.690], drs=[dict(detect=.215,start=.255,end=.345),dict(detect=.690,start=.748,end=.828)], pit=[-300,230], theme='airfield'),
 'spa':         dict(src='Spa', geo='be-1925', name='스파프랑코르샹', en='Spa-Francorchamps', country='벨기에', zoom=14, sigma=34, aero=.88, runoff=14, pitSide=-1,
                     sectors=[.330,.720], drs=[dict(detect=.165,start=.235,end=.330),dict(detect=.900,start=.970,end=.038)], pit=[-230,200], theme='forest'),
 'monaco':      dict(src=None, shift=.735, geo='mc-1929', name='모나코', en='Monaco', country='모나코', zoom=14, sigma=75, aero=1.12, runoff=1.6, pitSide=-1,
                     sectors=[.330,.690], drs=[dict(detect=.900,start=.950,end=.050)], pit=[-185,190], theme='city'),
}
def resample(P, n):
    """닫힌 곡선을 주기 3차 스플라인(조각별 Catmull-Rom, 구심)으로 등간격 재표본."""
    Q = np.vstack([P, P[:1]]); fine = []
    for i in range(len(P)):
        p0,p1,p2,p3 = P[i-1],P[i],P[(i+1)%len(P)],P[(i+2)%len(P)]
        k=lambda a,b: max(1e-3, np.linalg.norm((b-a)[:2])**.5)
        t0=0; t1=t0+k(p0,p1); t2=t1+k(p1,p2); t3=t2+k(p2,p3)
        for t in np.linspace(t1,t2,24,endpoint=False):
            A1=(t1-t)/(t1-t0)*p0+(t-t0)/(t1-t0)*p1; A2=(t2-t)/(t2-t1)*p1+(t-t1)/(t2-t1)*p2; A3=(t3-t)/(t3-t2)*p2+(t-t2)/(t3-t2)*p3
            B1=(t2-t)/(t2-t0)*A1+(t-t0)/(t2-t0)*A2; B2=(t3-t)/(t3-t1)*A2+(t-t1)/(t3-t1)*A3
            fine.append((t2-t)/(t2-t1)*B1+(t-t1)/(t2-t1)*B2)
    F=np.array(fine+fine[:1]); s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(F[:,:2],axis=0),axis=1))]
    u=np.linspace(0,s[-1],n,endpoint=False)
    return np.stack([np.interp(u,s,F[:,k]) for k in range(F.shape[1])],1), s[-1]
def smooth(a, sig):
    n=len(a); k=np.fft.fftfreq(n)*2*np.pi
    return np.real(np.fft.ifft(np.fft.fft(a)*np.exp(-.5*(k*sig)**2)))
def tile(z,x,y):
    im=Image.open(io.BytesIO(get(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png', f't{z}_{x}_{y}.png'))).convert('RGB')
    a=np.asarray(im).astype(float); return a[...,0]*256+a[...,1]+a[...,2]/256-32768
def height(lon,lat,z):
    n=2**z; X=(lon+180)/360*n*256-.5; Y=(1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n*256-.5
    r=0
    for dx in (0,1):
        for dy in (0,1):
            px,py=int(X)+dx,int(Y)+dy; w=(1-abs(X-px))*(1-abs(Y-py)); r+=w*tile(z,px//256,py//256)[py%256,px%256]
    return r
def frame(P):
    t=np.roll(P,-1,0)-np.roll(P,1,0); ds=np.linalg.norm(t,axis=1); t/=ds[:,None]; return t, np.stack([-t[:,1],t[:,0]],1)
def curvature(P):
    t,_=frame(P); a=np.unwrap(np.arctan2(t[:,1],t[:,0])); d=(np.roll(a,-1)-np.roll(a,1)); d=(d+np.pi)%(2*np.pi)-np.pi
    return d/(np.linalg.norm(np.roll(P,-1,0)-P,axis=1)+np.linalg.norm(P-np.roll(P,1,0),axis=1))
def raceline(P,N,wl,wr,margin=.85):
    """최소 곡률 라인: min |D2(P+N d)|^2, 경계 안 (ADMM). 두 번 선형화한다."""
    n=len(P); I=np.eye(n); D2=np.roll(I,1,1)-2*I+np.roll(I,-1,1)
    lo,hi=-(wr-margin),wl-margin
    d=np.zeros(n); z=d; ds=np.linalg.norm(np.roll(P,-1,0)-P,axis=1).mean()
    for outer in range(6):
        # 라인 위의 실제 점 간격으로 가중해야 안쪽으로 붙을수록 곡률이 커지는 것이 반영된다
        Q=P+N*z[:,None]; st=np.linalg.norm(np.roll(Q,-1,0)-np.roll(Q,1,0),axis=1)/2/ds; W=(1/np.maximum(st,.3)**1.5)[:,None]
        Ax=W*D2*N[:,0][None]; Ay=W*D2*N[:,1][None]
        H=Ax.T@Ax+Ay.T@Ay+1e-7*I; g=Ax.T@(W[:,0]*(D2@P[:,0]))+Ay.T@(W[:,0]*(D2@P[:,1]))
        rho=2e-3; K=np.linalg.inv(H+rho*I); u=np.zeros(n)
        for _ in range(1200):
            d=K@(rho*(z-u)-g); z=np.clip(d+u,lo,hi); u+=d-z
    return np.clip(smooth(z,1.5),lo,hi)

for id,c in T.items():
    if len(sys.argv)>2 and id not in sys.argv[2:]: continue
    f=geo[c['geo']]; ll=np.array(f['geometry']['coordinates'][:-1]); lon0,lat0=ll.mean(0); m=111320.
    G=np.stack([(ll[:,0]-lon0)*m*math.cos(math.radians(lat0)),(ll[:,1]-lat0)*110947*(1 if lat0<48 else 1.0025)],1)
    if c['src']:
        A=np.loadtxt(io.BytesIO(get(RAW+f"TUMFTM/racetrack-database/master/tracks/{c['src']}.csv",c['src']+'.csv')),delimiter=',',comments='#')
        g,_=resample(G,3000); X=A[:,:2]+g.mean(0)-resample(A[:,:2],3000)[0].mean(0)
        for _ in range(60):   # ICP: 회전+이동
            q=g[np.argmin(((X[:,None]-g[None])**2).sum(2),1)]; mx,mq=X.mean(0),q.mean(0)
            U,_,V=np.linalg.svd((X-mx).T@(q-mq)); R=(U@V).T; X=(X-mx)@R.T+mq
        rms=math.sqrt(((X-q)**2).sum(1).mean())
        A=np.c_[X,A[:,2:]]
        i0=int(np.argmin(((A[:,:2]-G[0])**2).sum(1))); start=i0 if c.get('osmStart') else 0; A=np.roll(A,-start,0); print(id,'정렬 rms %.1fm, OSM 출발점과 차이 %d칸'%(rms,min(i0,len(A)-i0)))
    else:
        g,_=resample(G,800); g=np.roll(g,-int(800*c['shift']),0); w=np.full(800,5.2); A=np.c_[g,w,w]
    n0=round(resample(A,3000)[1]/4); S,L=resample(A,n0)
    # 등간격으로 다듬기
    if not c['src']: S[:,0]=smooth(S[:,0],1.7); S[:,1]=smooth(S[:,1],1.7)
    S,L=resample(S,n0); P=S[:,:2]; wr=smooth(S[:,2],5); wl=smooth(S[:,3],5); q=np.maximum(1.2,11.6/(wl+wr)) if c['src']!='Silverstone' else 1.; wl=wl*q; wr=wr*q   # 추월과 키보드 조작을 위해 넓힌다
    hh=np.array([height(lon0+p[0]/(m*math.cos(math.radians(lat0))),lat0+p[1]/110947,c['zoom']) for p in P]); hh=smooth(hh,c['sigma']/(L/n0)); 
    t,N=frame(P); line=raceline(P,N,wl,wr); k=curvature(P); kl=curvature(P+N*line[:,None])
    # 안쪽 벽이 다른 구간/곡률 중심을 침범하지 않도록 좌우 여유 폭을 제한
    ds=L/n0; idx=np.arange(n0); lim=np.full((2,n0),float(c['runoff']))
    for i in range(n0):
        gap=np.abs(idx-i); gap=np.minimum(gap,n0-gap)*ds; v=P-P[i]; dist=np.linalg.norm(v,axis=1); lat=v@N[i]; lon=np.abs(v@t[i])
        far=(gap>60)&(lon<40)
        for j,sg,w in ((0,1,wl),(1,-1,wr)):
            q=far&(lat*sg>0)
            if q.any(): lim[j,i]=min(lim[j,i],max(.6,(np.min(dist[q])-w[i]-6.5)/2-.8))
            if k[i]*sg>1e-3: lim[j,i]=min(lim[j,i],max(.6,.8/abs(k[i])-w[i]))
    lim=np.array([smooth(np.min([np.roll(l,q) for q in range(-4,5)],0),3) for l in lim]).clip(.6)
    r=lambda a,q=2:[round(float(x),q) for x in a]
    json.dump(dict(id=id,name=c['name'],en=c['en'],country=c['country'],length=round(L,1),aero=c['aero'],theme=c['theme'],pitSide=c['pitSide'],pit=c['pit'],sectors=c['sectors'],drs=c['drs'],
        origin=[round(lon0,6),round(lat0,6)],x=r(P[:,0]),y=r(P[:,1]),h=r(hh-hh.min()),wl=r(wl),wr=r(wr),rl=r(lim[0]),rr=r(lim[1]),line=r(line)),open(os.path.join(out,id+'.json'),'w'),ensure_ascii=False,separators=(',',':'))
    print(id,'L=%.0f n=%d 폭 %.1f~%.1f 고도차 %.0fm 최대경사 %.1f%% 최소반경 중심 %.0f 라인 %.0f'%(L,n0,(wl+wr).min(),(wl+wr).max(),np.ptp(hh),np.abs(np.gradient(hh)/ds).max()*100,1/abs(k).max(),1/abs(kl).max()))
    # 직선 구간 목록(비율) - drs/sectors 를 정할 때 참고
    st=np.abs(smooth(kl,3))<.0018; runs=[];i=0
    while i<n0:
        if st[i]:
            j=i
            while j<n0 and st[j]: j+=1
            if (j-i)*ds>250: runs.append((round(i/n0,3),round(j/n0,3),round((j-i)*ds)))
            i=j
        i+=1
    print('  직선:',runs)
