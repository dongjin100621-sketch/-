# 한강의 기적 — 확장 작업 기록(인수인계용)

요청(2026-12-02): 모든 콘텐츠 구체화, 실제 인물·기업, 정계 변화·정책·세계 사건 비중 확대, 이모티콘 없는 전문 UI,
기술 대폭 추가와 빅토리아식 생산 방식·자원 소비/생산·유통, 무역 강화, 세계 지도 탭(실제 투자 협정 체결 뒤에만 투자),
국가 사업 기여·보상, 지역 특성 세분화(강한 효과), 남한 파란색 지도 + 경계 명암.

규칙: 투자 협정 날짜는 tools/hangang_treaties.tsv(UNCTAD) 서명일 기준. 미국은 BIT가 없어 한미 FTA 서명(2007-06-30)부터.

## 단계
- [x] 1. 지도 파란색·경계 명암, 이모티콘 제거, 전문 UI 개편
- [x] 2. 실제 재벌·인물(창업주·승계·계열 분리·부도), 역대 정부와 정책, 세계 사건
- [x] 3. 자원 상품(원면·원목·LNG·비철 금속), 보조 생산 방식(동력·물류·자동화), 기술 트리 확장
- [x] 4. 무역: 수출 시장 권역, FTA·관세·쿼터, 해외 영업망, 무역 탭
- [x] 5. 세계 지도 탭, 투자 협정 게이트, 해외 자원 개발
- [x] 6. 국가 사업 기여·보상, 지역 특성
- [ ] 7. 시험·README·빌드·PR 갱신

### 2단계 메모
- data.js AI_GROUPS = 실제 재벌 16곳(옛 id 유지: baekdu=삼성, cheonghae=현대, nuri=LG, hwarang=SK, taebaek=한진, ieum=네이버, hangyeol=셀트리온).
- history.js: CORP_SCRIPT(분리·부도·인수), HIST_BUILDS(실제 대형 공장), HIST_ASSETS(공정위 자산 근사)로 규모 보정(hm), hDrift(과대 그룹 매각), hRestructure(대본 밖 부도 대신 워크아웃), GOVS(역대 정부·정책), EVENTS4(세계·정치 사건).
- 민영화: 플레이어가 낙찰받지 못하면 대본(유공→SK 1980, 포스코 2000, KT 2002)대로.

### 3단계 메모
- data2.js: 자원 상품 4종(원면·원목·LNG·비철 금속), PM의 raw 일부를 자원으로, SPM(동력·물류·자동화) 3그룹×5방식, 기술 44개 추가(총 74, 분야 9).
- sim.js: spmSel/spmOpts(계열사별), 처리량·투입(b.spq)·인원·수출 가격 반영, AI는 해마다 최선으로. fx 키 tp_<업종>, px_<상품>.
- mgmt.js 자동화 정책은 SPM 자동화로 대체(mgWork=1).

### 4단계 메모
- trade.js: MKTS 7개 시장 비중, FTAS(발효일), BARRIERS, tradeMul(수출 수요), importOpen(수입), 영업망(P.net), IMP_RATIO로 모델 밖 수입 추정, 무역 탭.

### 5단계 메모
- tools/hangang_world.py → js/worlddata.js(Natural Earth 110m, 태평양 중심 밀러). js/worldmap.js(WorldView), 세계 탭(tabWorld, wsel).
- data2.js: OVERSEAS 44개국(from = max(1968, 투자 협정 서명일)), 해외 자원 개발 업종 7종(ovOnly·resdev), resPrice 포화.

### 6단계 메모
- regions.js: REGION_TRAITS 26종(규제·클러스터·연구·균형 발전·위기·인구 감소·곡창) → traitTp/traitCapex/traitWage/traitRnd.
- national.js: NATPROJ 20개(levels·fund·export·spm), npMonth, 정부 탭 npCard, np_start/np_end 사건.
