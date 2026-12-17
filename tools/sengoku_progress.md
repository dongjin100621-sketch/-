# 전국 가문기 작업 기록

## 상태
- `joseon/` 사본을 고쳐 만든 별도 앱. 기간 1467~1615, 끝나면 가문 연대기(gameOver).
- 지도: `tools/sengoku_map.py` → `sengoku/js/mapdata.js`(지역 511, 오기칠도 zone ki/tk/ts/hk/si/sy/nk/sk).
- 지형: `tools/joseon_terrain.py <캐시> sengoku` → `sengoku/img/terrain/`(hi 조각 42장), `js/terraindata.js`.
- 세력: `data.js`의 FACTIONS(56)·`lordOfRegion(r, y)`.
- 입체 건물: `js/map3d_jp.js`(M3JP) — 그림 아틀라스 + InstancedMesh, `setYear`로 천수각/야카타 교체. CASTLES 표의 연도는 근사.
- 입체 지도 셰이더(`map3d.js`): 세력 색은 거리 30~260에서 사라짐, 가까울 때(<110) 고해상 조각에 언샤프, D_MIN 12.
- 2D 지도: 확대(u)에 따라 `--tint` 0.08~0.5.
- 초상: `js/portrait.js` 절차적 SVG(이미지 파일 없음).
- 군사: `js/war.js`(S.mil, WAR_BATTLES 28 + TERR에서 뽑은 공략 → WAR_CAMPS 115, campCheck/campView/fight, 약탈, 사전, 성·가신), 화면 `js/warui.js` 군사 탭.
- 다스림: `js/rule.js`(S.rule, 성하정·라쿠이치·관소·법·길·검지·기진·광산 MINES 8, RULE_EV 7), 화면 `js/warui.js` 다스림 탭. 장부 '군사'·'다스림' 칸.

## 시험
- `node tools/sengoku_sim.js <seed> rand` — 3·5·7·11·19 끝까지 오류 없음.
- Playwright 2D: 모든 탭·지도 보기, 1440/390px 콘솔 오류 0.
- 입체: 교토 1467, 오사카 1600, 기요스 1500(데스크톱, swiftshader) 확인.

## 남은 일 / 확인 못 한 것
- 군사·다스림 수치(동원율·값·확률)는 근사, 균형은 시뮬 4개 시드로만 확인.
- 실제 휴대 기기에서 입체 지도 성능 미확인.
- 조선 앱(`joseon/`)에는 이번 건물·색 사라짐 개선을 옮기지 않았다.
