"""자본의 대륙(america/js/mapdata.js) 지도 자료를 만든다.
자료: us-atlas 3.0.1(npm, ISC; 미국 인구조사국 Cartographic Boundary 2017 1:10m 카운티 경계)
      counties-albers-10m.json(앨버스 USA 투영, 알래스카·하와이 삽입)과 counties-10m.json(경위도, 면적·해안 판정용),
      인구: 미국 인구조사국 co-est2023-alldata.csv(카운티 2020년 4월 기준 인구 ESTIMATESBASE2020).
    npm pack us-atlas@3.0.1 && tar xzf us-atlas-3.0.1.tgz
    curl -O https://www2.census.gov/programs-surveys/popest/datasets/2020-2023/counties/totals/co-est2023-alldata.csv
    python3 tools/america_map.py package co-est2023-alldata.csv
구조: 주 51곳(노동 시장 = 권역) → 도시권 약 250곳(주 안의 카운티를 가장 가까운 중심 도시에 묶은 근사) → 카운티 3,142곳(공장 터).
"""
import csv, json, math, os, re, sys
import shapely
from shapely.geometry import Polygon, MultiPolygon
from shapely.ops import unary_union

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(root, 'america', 'js', 'mapdata.js')
TOL = 0.22   # 단순화 허용 오차(화면 단위, 본토 1단위 ≈ 4.6 km)
KEEP = 0.25  # 이보다 작은 섬은 뺀다(화면 단위²)

# 주: FIPS → (약자, 한국어 이름)
ST = {'01': ('al', '앨라배마'), '02': ('ak', '알래스카'), '04': ('az', '애리조나'), '05': ('ar', '아칸소'), '06': ('ca', '캘리포니아'),
      '08': ('co', '콜로라도'), '09': ('ct', '코네티컷'), '10': ('de', '델라웨어'), '11': ('dc', '워싱턴 D.C.'), '12': ('fl', '플로리다'),
      '13': ('ga', '조지아'), '15': ('hi', '하와이'), '16': ('id', '아이다호'), '17': ('il', '일리노이'), '18': ('in', '인디애나'),
      '19': ('ia', '아이오와'), '20': ('ks', '캔자스'), '21': ('ky', '켄터키'), '22': ('la', '루이지애나'), '23': ('me', '메인'),
      '24': ('md', '메릴랜드'), '25': ('ma', '매사추세츠'), '26': ('mi', '미시간'), '27': ('mn', '미네소타'), '28': ('ms', '미시시피'),
      '29': ('mo', '미주리'), '30': ('mt', '몬태나'), '31': ('ne', '네브래스카'), '32': ('nv', '네바다'), '33': ('nh', '뉴햄프셔'),
      '34': ('nj', '뉴저지'), '35': ('nm', '뉴멕시코'), '36': ('ny', '뉴욕'), '37': ('nc', '노스캐롤라이나'), '38': ('nd', '노스다코타'),
      '39': ('oh', '오하이오'), '40': ('ok', '오클라호마'), '41': ('or', '오리건'), '42': ('pa', '펜실베이니아'), '44': ('ri', '로드아일랜드'),
      '45': ('sc', '사우스캐롤라이나'), '46': ('sd', '사우스다코타'), '47': ('tn', '테네시'), '48': ('tx', '텍사스'), '49': ('ut', '유타'),
      '50': ('vt', '버몬트'), '51': ('va', '버지니아'), '53': ('wa', '워싱턴'), '54': ('wv', '웨스트버지니아'), '55': ('wi', '위스콘신'),
      '56': ('wy', '와이오밍')}
AB2F = {v[0]: k for k, v in ST.items()}

# 도시권 중심: 주 약자 → [(카운티 이름, 한국어 이름, 영문 id)]. 카운티는 그 도시가 속한 곳(버지니아 등 독립시는 'city').
SEEDS = {
    'al': [('Jefferson', '버밍햄', 'birmingham'), ('Mobile', '모빌', 'mobile'), ('Montgomery', '몽고메리', 'montgomery'), ('Madison', '헌츠빌', 'huntsville')],
    'ak': [('Anchorage', '앵커리지', 'anchorage'), ('Fairbanks North Star', '페어뱅크스', 'fairbanks'), ('Juneau', '주노', 'juneau'), ('North Slope', '노스슬로프', 'northslope')],
    'az': [('Maricopa', '피닉스', 'phoenix'), ('Pima', '투손', 'tucson'), ('Coconino', '플래그스태프', 'flagstaff'), ('Cochise', '비스비', 'bisbee')],
    'ar': [('Pulaski', '리틀록', 'littlerock'), ('Benton', '벤턴빌', 'bentonville'), ('Jefferson', '파인블러프', 'pinebluff'), ('Sebastian', '포트스미스', 'fortsmith')],
    'ca': [('Los Angeles', '로스앤젤레스', 'losangeles'), ('San Francisco', '샌프란시스코', 'sanfrancisco'), ('Santa Clara', '새너제이(실리콘밸리)', 'sanjose'),
           ('San Diego', '샌디에이고', 'sandiego'), ('Sacramento', '새크라멘토', 'sacramento'), ('Fresno', '프레즈노', 'fresno'), ('Kern', '베이커즈필드', 'bakersfield'),
           ('Alameda', '오클랜드', 'oakland'), ('Orange', '애너하임', 'anaheim'), ('Humboldt', '유레카', 'eureka'), ('Riverside', '리버사이드', 'riverside'),
           ('Shasta', '레딩', 'redding'), ('San Bernardino', '샌버너디노', 'sanbernardino'), ('Monterey', '살리나스', 'salinas')],
    'co': [('Denver', '덴버', 'denver'), ('El Paso', '콜로라도스프링스', 'cosprings'), ('Lake', '리드빌', 'leadville'), ('Mesa', '그랜드정크션', 'grandjunction'), ('Pueblo', '푸에블로', 'pueblo')],
    'ct': [('Hartford', '하트퍼드', 'hartford'), ('New Haven', '뉴헤이븐', 'newhaven'), ('Fairfield', '브리지포트', 'bridgeport')],
    'de': [('New Castle', '윌밍턴', 'wilmington'), ('Kent', '도버', 'dover')],
    'dc': [('District of Columbia', '워싱턴 D.C.', 'washington')],
    'fl': [('Miami-Dade', '마이애미', 'miami'), ('Hillsborough', '탬파', 'tampa'), ('Duval', '잭슨빌', 'jacksonville'), ('Orange', '올랜도', 'orlando'),
           ('Leon', '탤러해시', 'tallahassee'), ('Escambia', '펜서콜라', 'pensacola'), ('Brevard', '케이프커내버럴', 'capecanaveral'), ('Lee', '포트마이어스', 'fortmyers')],
    'ga': [('Fulton', '애틀랜타', 'atlanta'), ('Chatham', '서배너', 'savannah'), ('Bibb', '메이컨', 'macon'), ('Richmond', '오거스타', 'augusta'),
           ('Muscogee', '콜럼버스', 'columbus'), ('Dougherty', '올버니', 'albany')],
    'hi': [('Honolulu', '호놀룰루', 'honolulu'), ('Hawaii', '힐로', 'hilo')],
    'id': [('Ada', '보이시', 'boise'), ('Shoshone', '월리스', 'wallace'), ('Bannock', '포카텔로', 'pocatello')],
    'il': [('Cook', '시카고', 'chicago'), ('Sangamon', '스프링필드', 'springfield'), ('Peoria', '피오리아', 'peoria'), ('Madison', '앨턴(세인트루이스 동부)', 'alton'),
           ('Winnebago', '록퍼드', 'rockford'), ('Williamson', '매리언', 'marion'), ('Champaign', '섐페인', 'champaign'), ('Rock Island', '몰린', 'moline')],
    'in': [('Marion', '인디애나폴리스', 'indianapolis'), ('Lake', '게리', 'gary'), ('Allen', '포트웨인', 'fortwayne'), ('Vanderburgh', '에번즈빌', 'evansville'), ('St. Joseph', '사우스벤드', 'southbend')],
    'ia': [('Polk', '디모인', 'desmoines'), ('Linn', '시더래피즈', 'cedarrapids'), ('Scott', '대븐포트', 'davenport'), ('Woodbury', '수시티', 'siouxcity'), ('Black Hawk', '워털루', 'waterloo')],
    'ks': [('Sedgwick', '위치토', 'wichita'), ('Wyandotte', '캔자스시티(KS)', 'kck'), ('Shawnee', '토피카', 'topeka'), ('Ford', '다지시티', 'dodgecity')],
    'ky': [('Jefferson', '루이빌', 'louisville'), ('Fayette', '렉싱턴', 'lexington'), ('Pike', '파이크빌', 'pikeville'), ('Kenton', '코빙턴', 'covington'), ('McCracken', '퍼듀카', 'paducah')],
    'la': [('Orleans', '뉴올리언스', 'neworleans'), ('East Baton Rouge', '배턴루지', 'batonrouge'), ('Caddo', '슈리브포트', 'shreveport'), ('Calcasieu', '레이크찰스', 'lakecharles')],
    'me': [('Cumberland', '포틀랜드', 'portland'), ('Penobscot', '뱅고어', 'bangor'), ('Aroostook', '프레스크아일', 'presqueisle'), ('Sagadahoc', '배스', 'bath')],
    'md': [('Baltimore city', '볼티모어', 'baltimore'), ('Montgomery', '베세즈다', 'bethesda'), ('Allegany', '컴벌랜드', 'cumberland'), ('Wicomico', '솔즈베리', 'salisbury')],
    'ma': [('Suffolk', '보스턴', 'boston'), ('Middlesex', '로웰', 'lowell'), ('Worcester', '우스터', 'worcester'), ('Hampden', '스프링필드(MA)', 'springfield'), ('Bristol', '뉴베드퍼드', 'newbedford')],
    'mi': [('Wayne', '디트로이트', 'detroit'), ('Kent', '그랜드래피즈', 'grandrapids'), ('Genesee', '플린트', 'flint'), ('Marquette', '마켓', 'marquette'),
           ('Houghton', '호턴', 'houghton'), ('Ingham', '랜싱', 'lansing'), ('Saginaw', '새기노', 'saginaw')],
    'mn': [('Hennepin', '미니애폴리스', 'minneapolis'), ('Ramsey', '세인트폴', 'stpaul'), ('St. Louis', '덜루스', 'duluth'), ('Olmsted', '로체스터(MN)', 'rochester'), ('Stearns', '세인트클라우드', 'stcloud')],
    'ms': [('Hinds', '잭슨', 'jackson'), ('Harrison', '걸프포트', 'gulfport'), ('Warren', '빅스버그', 'vicksburg'), ('Washington', '그린빌', 'greenville'), ('Lee', '투펄로', 'tupelo')],
    'mo': [('St. Louis city', '세인트루이스', 'stlouis'), ('Jackson', '캔자스시티', 'kansascity'), ('Greene', '스프링필드(MO)', 'springfield'), ('Buchanan', '세인트조지프', 'stjoseph'), ('Jasper', '조플린', 'joplin')],
    'mt': [('Silver Bow', '뷰트', 'butte'), ('Yellowstone', '빌링스', 'billings'), ('Missoula', '미줄라', 'missoula'), ('Cascade', '그레이트폴스', 'greatfalls')],
    'ne': [('Douglas', '오마하', 'omaha'), ('Lancaster', '링컨', 'lincoln'), ('Hall', '그랜드아일랜드', 'grandisland'), ('Scotts Bluff', '스코츠블러프', 'scottsbluff')],
    'nv': [('Clark', '라스베이거스', 'lasvegas'), ('Washoe', '리노', 'reno'), ('Storey', '버지니아시티', 'virginiacity'), ('Elko', '엘코', 'elko')],
    'nh': [('Hillsborough', '맨체스터', 'manchester'), ('Rockingham', '포츠머스', 'portsmouth'), ('Coos', '벌린', 'berlin')],
    'nj': [('Essex', '뉴어크', 'newark'), ('Hudson', '저지시티', 'jerseycity'), ('Passaic', '패터슨', 'paterson'), ('Camden', '캠던', 'camden'), ('Mercer', '트렌턴', 'trenton'), ('Middlesex', '뉴브런즈윅', 'newbrunswick')],
    'nm': [('Bernalillo', '앨버커키', 'albuquerque'), ('Santa Fe', '산타페', 'santafe'), ('Doña Ana', '라스크루시스', 'lascruces'), ('Los Alamos', '로스앨러모스', 'losalamos'), ('Lea', '호브스', 'hobbs')],
    'ny': [('New York', '맨해튼', 'manhattan'), ('Kings', '브루클린', 'brooklyn'), ('Erie', '버펄로', 'buffalo'), ('Monroe', '로체스터', 'rochester'), ('Onondaga', '시러큐스', 'syracuse'),
           ('Albany', '올버니', 'albany'), ('Schenectady', '스키넥터디', 'schenectady'), ('Broome', '빙엄턴', 'binghamton'), ('Oneida', '유티카', 'utica'),
           ('Suffolk', '롱아일랜드', 'longisland'), ('Clinton', '플래츠버그', 'plattsburgh'), ('Chautauqua', '제임스타운', 'jamestown'), ('Westchester', '웨스트체스터', 'westchester')],
    'nc': [('Mecklenburg', '샬럿', 'charlotte'), ('Wake', '롤리', 'raleigh'), ('Guilford', '그린즈버러', 'greensboro'), ('Forsyth', '윈스턴세일럼', 'winstonsalem'),
           ('Durham', '더럼', 'durham'), ('Buncombe', '애슈빌', 'asheville'), ('New Hanover', '윌밍턴(NC)', 'wilmington')],
    'nd': [('Cass', '파고', 'fargo'), ('Burleigh', '비즈마크', 'bismarck'), ('Williams', '윌리스턴', 'williston')],
    'oh': [('Cuyahoga', '클리블랜드', 'cleveland'), ('Hamilton', '신시내티', 'cincinnati'), ('Franklin', '콜럼버스(OH)', 'columbus'), ('Summit', '애크런', 'akron'),
           ('Lucas', '털리도', 'toledo'), ('Mahoning', '영스타운', 'youngstown'), ('Montgomery', '데이턴', 'dayton'), ('Stark', '캔턴', 'canton')],
    'ok': [('Oklahoma', '오클라호마시티', 'okc'), ('Tulsa', '털사', 'tulsa'), ('Comanche', '로턴', 'lawton'), ('Garfield', '이니드', 'enid')],
    'or': [('Multnomah', '포틀랜드(OR)', 'portland'), ('Lane', '유진', 'eugene'), ('Jackson', '메드퍼드', 'medford'), ('Deschutes', '벤드', 'bend')],
    'pa': [('Philadelphia', '필라델피아', 'philadelphia'), ('Allegheny', '피츠버그', 'pittsburgh'), ('Lackawanna', '스크랜턴', 'scranton'), ('Lehigh', '앨런타운', 'allentown'),
           ('Northampton', '베슬리헴', 'bethlehem'), ('Erie', '이리', 'erie'), ('Dauphin', '해리스버그', 'harrisburg'), ('Cambria', '존스타운', 'johnstown'),
           ('Crawford', '타이터스빌', 'titusville'), ('Blair', '앨투나', 'altoona'), ('Schuylkill', '포츠빌', 'pottsville'), ('Lancaster', '랭커스터', 'lancaster')],
    'ri': [('Providence', '프로비던스', 'providence'), ('Newport', '뉴포트', 'newport')],
    'sc': [('Charleston', '찰스턴', 'charleston'), ('Richland', '컬럼비아', 'columbia'), ('Greenville', '그린빌(SC)', 'greenville'), ('Florence', '플로렌스', 'florence')],
    'sd': [('Minnehaha', '수폴스', 'siouxfalls'), ('Pennington', '래피드시티', 'rapidcity'), ('Lawrence', '데드우드', 'deadwood'), ('Hughes', '피어', 'pierre')],
    'tn': [('Shelby', '멤피스', 'memphis'), ('Davidson', '내슈빌', 'nashville'), ('Knox', '녹스빌', 'knoxville'), ('Hamilton', '채터누가', 'chattanooga'), ('Anderson', '오크리지', 'oakridge')],
    'tx': [('Harris', '휴스턴', 'houston'), ('Dallas', '댈러스', 'dallas'), ('Bexar', '샌안토니오', 'sanantonio'), ('Travis', '오스틴', 'austin'), ('Tarrant', '포트워스', 'fortworth'),
           ('El Paso', '엘패소', 'elpaso'), ('Jefferson', '보몬트', 'beaumont'), ('Galveston', '갤버스턴', 'galveston'), ('Nueces', '코퍼스크리스티', 'corpuschristi'),
           ('Midland', '미들랜드', 'midland'), ('Lubbock', '러벅', 'lubbock'), ('Cameron', '브라운즈빌', 'brownsville'), ('Gregg', '롱뷰', 'longview'),
           ('McLennan', '웨이코', 'waco'), ('Potter', '애머릴로', 'amarillo'), ('Webb', '러레이도', 'laredo')],
    'ut': [('Salt Lake', '솔트레이크시티', 'saltlake'), ('Utah', '프로보', 'provo'), ('Weber', '오그던', 'ogden'), ('Washington', '세인트조지', 'stgeorge')],
    'vt': [('Chittenden', '벌링턴', 'burlington'), ('Rutland', '러틀랜드', 'rutland')],
    'va': [('Richmond city', '리치먼드', 'richmond'), ('Norfolk city', '노퍽', 'norfolk'), ('Fairfax', '페어팩스', 'fairfax'), ('Roanoke city', '로어노크', 'roanoke'),
           ('Newport News city', '뉴포트뉴스', 'newportnews'), ('Wise', '와이즈', 'wise'), ('Albemarle', '샬러츠빌', 'charlottesville')],
    'wa': [('King', '시애틀', 'seattle'), ('Spokane', '스포캔', 'spokane'), ('Pierce', '타코마', 'tacoma'), ('Benton', '리치랜드', 'richland'), ('Yakima', '야키마', 'yakima'),
           ('Snohomish', '에버렛', 'everett'), ('Whatcom', '벨링햄', 'bellingham')],
    'wv': [('Kanawha', '찰스턴(WV)', 'charleston'), ('McDowell', '웰치', 'welch'), ('Ohio', '휠링', 'wheeling'), ('Cabell', '헌팅턴', 'huntington'), ('Monongalia', '모건타운', 'morgantown')],
    'wi': [('Milwaukee', '밀워키', 'milwaukee'), ('Dane', '매디슨', 'madison'), ('Brown', '그린베이', 'greenbay'), ('Douglas', '슈피리어', 'superior'), ('Marathon', '워소', 'wausau'), ('La Crosse', '라크로스', 'lacrosse')],
    'wy': [('Laramie', '샤이엔', 'cheyenne'), ('Natrona', '캐스퍼', 'casper'), ('Sweetwater', '록스프링스', 'rocksprings'), ('Campbell', '질레트', 'gillette')],
}
# 2022년 코네티컷 계획 지역 개편 전 카운티 인구(2020년 인구조사), 2019년 둘로 나뉜 알래스카 발데즈코르도바
FIXED = {'09001': 957419, '09003': 899498, '09005': 185186, '09007': 164245, '09009': 864835, '09011': 268555, '09013': 149788, '09015': 116418, '02261': 9719}


def decode(t, transform=True):
    sx, sy = t['transform']['scale']
    tx, ty = t['transform']['translate']
    out = []
    for a in t['arcs']:
        x = y = 0
        pts = []
        for dx, dy in a:
            x += dx; y += dy
            pts.append((x * sx + tx, y * sy + ty))
        out.append(pts)
    return out


def rings_of(g):
    return g['arcs'] if g['type'] == 'MultiPolygon' else [g['arcs']]


def geo_info(src):
    """경위도 자료에서 카운티 면적(km²)과 해안 여부를 구한다."""
    t = json.load(open(src))
    arcs = decode(t)
    geoms = t['objects']['counties']['geometries']
    use = {}
    for g in geoms:
        for poly in rings_of(g):
            for r in poly:
                for i in r:
                    k = i if i >= 0 else ~i
                    use[k] = use.get(k, 0) + 1

    def land_border(lon, lat):  # 캐나다·멕시코와의 육지 국경(대략)
        if 48.95 < lat < 49.05 and -123.3 < lon < -95.1:
            return True  # 북위 49도선
        if -141.1 < lon < -140.9 and lat > 60:
            return True  # 알래스카 서경 141도선
        if lat > 44.95 and -74.8 < lon < -71.0 and lat < 45.1:
            return True  # 뉴욕·버몬트·뉴햄프셔 북위 45도선
        if -71.1 < lon < -67.75 and 45.0 < lat < 47.5:
            return True  # 메인 내륙 국경
        if lat < 32.75 and -117.13 < lon < -106.5:
            return True  # 멕시코 국경(사막 구간)
        return False

    info = {}
    for g in geoms:
        polys, sea = [], 0
        for poly in rings_of(g):
            rr = []
            for r in poly:
                pts = []
                for i in r:
                    a = arcs[i] if i >= 0 else arcs[~i][::-1]
                    pts.extend(a if not pts else a[1:])
                    k = i if i >= 0 else ~i
                    if use[k] == 1:
                        sea += sum(1 for (lo, la) in arcs[k] if not land_border(lo, la))
                rr.append(pts)
            if len(rr[0]) >= 4:
                polys.append(Polygon(rr[0], [x for x in rr[1:] if len(x) >= 4]).buffer(0))
        G = unary_union(polys)
        if G.is_empty:
            continue
        lat = G.centroid.y
        km2 = G.area * (111.32 ** 2) * math.cos(math.radians(lat))
        info[g['id']] = (km2, sea)
    return info


def load_pop(src):
    pop = {}
    for r in csv.DictReader(open(src, encoding='latin-1')):
        if r['SUMLEV'] == '050':
            pop[r['STATE'] + r['COUNTY']] = int(r['ESTIMATESBASE2020'])
    pop.update(FIXED)
    return pop


def label_of(g):
    parts = list(g.geoms) if isinstance(g, MultiPolygon) else [g]
    big = max(parts, key=lambda p: p.area)
    return big.centroid if big.contains(big.centroid) else big.representative_point()


def norm(s):
    return re.sub(r'[^a-z]', '', s.lower().replace('ñ', 'n'))


def main(pkg, popsrc):
    t = json.load(open(os.path.join(pkg, 'counties-albers-10m.json')))
    geo = geo_info(os.path.join(pkg, 'counties-10m.json'))
    pop = load_pop(popsrc)
    raw = decode(t)
    arcs = []
    for pts in raw:
        if len(pts) > 2:
            pts = list(shapely.LineString(pts).simplify(TOL, preserve_topology=False).coords)
        arcs.append(pts)

    def ring(ix):
        out = []
        for i in ix:
            a = arcs[i] if i >= 0 else arcs[~i][::-1]
            out.extend(a if not out else a[1:])
        return out

    feats = []
    for g in t['objects']['counties']['geometries']:
        fid = g['id']
        if fid[:2] not in ST:
            continue
        cand = []
        for poly in rings_of(g):
            rings = [ring(r) for r in poly]
            if len(rings[0]) < 4:
                continue
            cand.append((Polygon(rings[0]).area, poly, Polygon(rings[0], [r for r in rings[1:] if len(r) >= 4]).buffer(0)))
        if not cand:
            print('skip (too small after simplification):', fid, g['properties']['name'])
            continue
        big = max(cand, key=lambda c: c[0])
        keep = [c for c in cand if c[0] >= KEEP or c is big]
        G = unary_union([c[2] for c in keep]).buffer(0)
        feats.append({'id': fid, 'name': g['properties']['name'], 'st': fid[:2], 'rings': [c[1] for c in keep], 'g': G})
    # 도시권 중심 찾기
    by_st = {}
    for f in feats:
        by_st.setdefault(f['st'], []).append(f)
    seeds = {}
    for ab, lst in SEEDS.items():
        sf = AB2F[ab]
        for cname, ko, slug in lst:
            city = cname.endswith(' city')
            nm = norm(cname[:-5] if city else cname)
            hit = [f for f in by_st[sf] if norm(f['name']) == nm and (int(f['id'][2:]) >= 500) == city]
            if len(hit) != 1:
                sys.exit(f'seed {ab} {cname}: {[h["id"] for h in hit]}')
            seeds.setdefault(sf, []).append((hit[0], ko, f'{ab}-{slug}'))
    # 카운티 → 가장 가까운 중심(같은 주 안, 인구 가중)
    unit_of = {}
    for sf, lst in by_st.items():
        ss = seeds.get(sf)
        if not ss:
            sys.exit('no seeds for ' + sf)
        for f in lst:
            c = f['g'].centroid
            best = min(ss, key=lambda s: c.distance(s[0]['g'].centroid) / (1 + 0.15 * math.log10(max(1e4, pop.get(s[0]['id'], 1e4)) / 1e4)))
            unit_of[f['id']] = best[2]
    uname = {s[2]: s[1] for sf in seeds for s in seeds[sf]}
    ustate = {s[2]: sf for sf in seeds for s in seeds[sf]}
    # arc 번호 다시 매기기
    used = sorted({(i if i >= 0 else ~i) for f in feats for poly in f['rings'] for r in poly for i in r})
    remap = {k: n for n, k in enumerate(used)}
    enc = []
    for k in used:
        q = [(round(x * 10), round(y * 10)) for x, y in arcs[k]]
        flat = [q[0][0], q[0][1]]
        for a, b in zip(q, q[1:]):
            flat += [b[0] - a[0], b[1] - a[1]]
        enc.append(flat)
    uids = sorted(uname, key=lambda u: (ST[ustate[u]][0], u))
    uidx = {u: i for i, u in enumerate(uids)}
    uown, zown, ugeo, dongs = {}, {}, {}, []
    for f in feats:
        u = unit_of[f['id']]
        z = ST[f['st']][0]
        ugeo.setdefault(u, []).append(f['g'])
        rr = [[[(remap[i] if i >= 0 else ~remap[~i]) for i in r] for r in poly] for poly in f['rings']]
        for poly in f['rings']:
            for r in poly:
                for i in r:
                    k = remap[i if i >= 0 else ~i]
                    uown.setdefault(k, set()).add(u)
                    zown.setdefault(k, set()).add(z)
        km2, sea = geo.get(f['id'], (f['g'].area * 21, 0))
        p = pop.get(f['id'])
        if p is None:
            sys.exit('no pop ' + f['id'] + ' ' + f['name'])
        dens = p / max(1, km2)
        kind = '동' if dens > 250 else '읍' if dens > 30 else '면'
        lp = label_of(f['g'])
        dongs.append([f['id'], f['name'], uidx[u], rr, round(lp.x, 1), round(lp.y, 1), round(km2), 1 if sea >= 3 else 0, kind, round(p / 1000, 1)])
    units, zg = {}, {}
    for u in uids:
        g = unary_union(ugeo[u]).buffer(0)
        z = ST[ustate[u]][0]
        zg.setdefault(z, []).append(g)
        lp = label_of(g)
        ds = [d for d in dongs if d[2] == uidx[u]]
        units[u] = {'n': uname[u], 'z': z, 'lx': round(lp.x, 1), 'ly': round(lp.y, 1), 'a': sum(d[6] for d in ds),
                    'b': [round(v, 1) for v in g.bounds], 'c': 1 if any(d[7] for d in ds) else 0, 'p': round(sum(d[9] for d in ds) / 10, 1)}
    zones = {}
    for sf, (ab, ko) in ST.items():
        g = unary_union(zg[ab]).buffer(0)
        lp = label_of(g)
        zones[ab] = {'n': ko, 'lx': round(lp.x, 1), 'ly': round(lp.y, 1), 'b': [round(v, 1) for v in g.bounds]}
    ub = [k for k, v in uown.items() if len(v) > 1]
    zb = [k for k, v in zown.items() if len(v) > 1]
    allb = unary_union([f['g'] for f in feats]).bounds
    js = ('/* tools/america_map.py 가 만든 지도 자료. 미국 인구조사국 카운티 경계(us-atlas 3.0.1, 앨버스 USA 투영) 3,142곳 → 도시권(근사) → 주 51곳.\n'
          '   units.p: 도시권 2020년 인구(만 명, 인구조사국 카운티 인구의 합). 도시권은 주 안의 카운티를 가장 가까운 중심 도시에 묶은 게임용 구분이다.\n'
          '   dongs: [FIPS, 카운티 이름, 도시권 번호(uids), 경계 arc, 이름표 x, y, 면적 km², 해안·호안, 인구 밀도 등급(동 도시·읍 교외·면 농촌), 2020년 인구(천 명)] */\n'
          "'use strict';\nconst MAP = " + json.dumps({
              'w': math.ceil(allb[2] + 8), 'h': math.ceil(allb[3] + 8), 'arcs': enc, 'ub': ub, 'zb': zb, 'uids': uids,
              'zones': zones, 'units': units, 'dongs': dongs}, ensure_ascii=False, separators=(',', ':')) + ';\n')
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    open(OUT, 'w', encoding='utf8').write(js)
    print(len(dongs), 'counties', len(units), 'units', len(zones), 'states', len(enc), 'arcs', len(js), 'bytes', 'pop', round(sum(d[9] for d in dongs)), 'k', 'bounds', allb)


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'package', sys.argv[2] if len(sys.argv) > 2 else 'co-est2023-alldata.csv')
