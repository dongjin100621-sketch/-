# 조선 가문기 작업 기록

## 구조
- `joseon/js/mapdata.js` — `tools/joseon_map.py`가 만든 한반도 군현 347·권역 17·8도 지도(arc 공유).
- `joseon/js/data.js` — 능력치·특성·품계·관직·왕·붕당·명문가·플레이어 가문·도별 땅값과 소출.
- `joseon/js/sim.js` — 인물·가문·사유지·과거·관직·붕당·사망·승계·달마다 진행·저장.
- `joseon/js/farm.js` — 하루 진행(dayTick: 30일 달), 도별 날씨·작황, 고을별 경작 방식·작물·이앙·마름·거름·지력·은결(est.fm), 가을걷이(farmHarvest), 보리 그루갈이, 결부제 조세(taxCalc), 개간 4종(날마다 진행), 수리 시설, 환곡, 양전.
- `joseon/js/office.js` — 포폄(6·12월), 임기·과만·체직, 상피제, 녹봉(철마다), 직무 방침(POLICY·CHILSA), 총애, 직무 행동(officeAct), 암행어사·가뭄·고을 소작 쟁의 사건 창(evView 덧씌움).
- `joseon/js/events.js` — 역사 사건(HIST), 직무 사건(DUTY), 집안 사건(RAND), 사건 창 자료(evView)·선택(resolveChoice).
- `joseon/js/map.js`(america 지도 사본 + 문양 표식), `icons.js`(흑백 문양), `ui.js`(탭 8개·지도 보기 6개), `main.js`(시작·진행·입력·근대 넘기기).
- `joseon/modern/` — `hangang/` 사본. START_YEAR 1953, 1953~59 성장률 근사 추가, GDP·1인당 지표는 1960 = 1로 맞춤, kf0의 시작 기준 1960 고정, 저장 키 분리, 넘겨받은 가문 자료(localStorage `joseon-handoff`)로 창업.

## 시험
- `node tools/joseon_sim.js <씨앗> rand` — 1394~1953 무작위 선택으로 끝까지 오류 없이 돈다(씨앗 1·2·3·5·9·11·12 확인).
- Playwright: 1400·390px에서 탭 8개·지도 보기 6개, 210년 진행, 사건 창, 1953 넘기기 → 근대 단계 시작까지 콘솔 오류 0, 가로 넘침 없음.
- 근대 단계: `hangang_sim.js`를 `joseon/modern/js`로 돌려 1953~2026 오류 없음, 1960년 이후 지표가 원본과 같음.

## 하루 단위·관직·농사 확장(2026-12)
- 옛 저장(월 단위)은 불러올 때 farmInit으로 S.d·est.fm·작황을 채우고, 옛 개간({done})은 진행률로 바꾼다.
- 헤드리스 시험은 dayTick으로 201,450일을 돈다(약 1.8초). 시드 1~12 rand 완주, 오류 0.
- 균형: 시험 스크립트(해마다 땅 사기·개간·이앙)로 1950년 재산이 예전의 2~3배. 근대 넘기기 자본은 2,500억 원 상한이라 영향은 제한적. 진전 복구는 전란 뒤·흉년 든 도에서만.

## 농지 시설·목축·농서(2026-12)
- `joseon/js/farmbld.js`: BLD(시설 10종, 3단계)·LIV(가축 4종)·NONGBEOP(농서 8종). est.bld·est.herd·est.bq(공사)·est.tech. farm.js의 grossOf·plotYear·laborCost·condOf·dayTick·farmMonth와 sim.js의 묵는 곡식·재산·장부(liv)에 typeof 검사로 연결.
- 균형: 부업 시설은 들인 돈의 연 10~14%, 곳간은 묵는 곡식을 최대 4분의 1만 줄인다. 시험 스크립트(해마다 시설·가축·농서를 다 사는 극단 플레이) 기준 1900년 곳간이 예전보다 1.5~2배.

## 유전·가문 관계·왕실·교유·기방·본가 이전(2026-12)
- `joseon/js/social.js`: 특성 추가(TRAITS cat: gene·pers·life·fame·health), 유전(c.gn = {ji, che, yong}, genesInit·inheritGenes·syncGenes), 서얼·부마 규정(examEligible·officeChoices·promote·seekOffice 덧씌움), 적자 우선 heirOf, 명문가 인물(S.clans[id].hd·yg, fam = 가문 id, np), 가문 관계(S.fam.rel, ties), 왕실(S.fam.roy, oecheok), 시(poemQ, poemNpc, sihoe, heonsi), 기방(S.soc.gi, 기생 fam 'gi', g.af 정), 본가 이전(moveSeat), 사건(q.k 'soc'), socialMonth. sim.js에는 typeof 고리만 넣었다(newChar·bornChild·growUp·eduMonth·birthMonth·monthTick·newGame·loadStr·fullName).
- `joseon/js/socialui.js`: 교유 탭, 명문가 탭(관계도 SVG로 다시 씀), 인물 탭 바탕 줄, 가문 탭 본가 카드.
- 특성 분류는 사용자가 준 인물 중심 대전략 게임의 특성 색인(ID·범주·단계)을 참고했다. 색인에 수치가 없으므로 효과 수치는 모두 이 게임용으로 새로 정했다.
- 시험: 시드 1~12 rand 완주(헌시·시회·기방·속량·서얼·본가 이전·간택 경로 실행), 저장 약 300KB. Playwright 1400·390px 콘솔 오류 0.

## 땅의 한계·경제 균형·집사(2026-12)
- `joseon/js/balance.js`(social.js 다음에 읽음): regionFarm(r)(면적 × ARABLE[도] × 곡창 1.6 또는 0.85~1.25 × 1,512마지기/km², 최소 3,000), landCap(5%, 최소 400), 해마다 매물 est.mkt(0.5%, 최소 40), 개간 누계 est.rcl(2.5%), buyPremium(1 + 1.5s²의 평균), buyLand·startReclaim·landPrice(×1.35)·yearEnd(관리비 estateMgmt, 장부 mg) 덧씌움, riceSpoil(sim.js에서 typeof로 부름).
- 집사: S.auto {exam, seek, bribe, marry, edu, msg, reserve}. dayTick 덧씌움에서 달이 바뀌면 stewardMonth, 대기열이 있으면 stewardQueue(과거 사건을 대신 고르고 결과 알림을 연대기로). 일괄: seekAll·marryAll·eduAll·farmAll·buyMax.
- 옛 저장이 한도를 넘으면 땅은 그대로 두고 더 사거나 개간하는 것만 막는다.
- 시험(rand, 시드 1~4): 1850년 재산이 예전의 37~70%(28만~52만 석), 곳간 쌓임은 44만 석 → 7만~12만 석. 시험용 greedy 정책(해마다 모든 고을에서 살 수 있는 만큼 삼)도 고을 한도 5%를 넘지 않음. 다만 greedy는 여러 고을을 채워 10만 마지기 넘게 모으고 관리비가 수입의 대부분을 먹는다(합리적 플레이어라면 3만~5만 마지기 근처에서 멈출 수익 구조).
- 고친 버그: 집안 사건 '혼담'이 대기 중 혼처가 정해지면 빈 인물로 matchList를 불러 멈추던 문제.

## 인물 초상(2026-12)
- `joseon/img/*.webp` 44장(416×608, 약 1.4MB). `tools/joseon_portraits.py`가 로컬 ComfyUI(anima-turbo-v1.2b + ANIFR_CpL LoRA, 8단계, CFG 1)로 만든다. 키를 주면 그 초상만 다시 만든다.
- `joseon/js/portrait.js`: portraitKey(S, c)가 성별·나이(6·16·35·55세)·신분(선비·문관·무관·처녀·부인·기생)으로 고르고, 얼굴 번호는 인물 id % 3. 저장 자료는 그대로다. 인물 탭·사건 창은 portraitImg, 가문·교유 표는 portraitFace.
- 한계: 사모의 양옆 뿔은 모델이 제대로 못 그려 뺐다. 무관 초상은 한 나이대뿐이라 55세부터는 문관 차림을 쓴다. 근대 단계(`modern/`)에는 초상이 없다.

## 가독성·기방 구체화(2026-12)
- `joseon/css/style.css` 끝의 가독성 덩어리: `--ts`(html[data-ts] 1·2·3 → 1·1.15·1.3) 배율로 본문 14.5px·표 13.5px·단추·막대·대화 상자 크기를 키우고 흐린 글자 대비를 높였다. 모바일(≤820px)은 아래 탭 막대 62px. `main.js` 메뉴에 글자 크기(localStorage `joseon-ts`, 기본 2).
- `joseon/js/gibang.js`(socialui.js 다음, sim 도구에도 읽음): GIBANG에 6고을 추가, GI_STYLE(고을 재주), GI_SP(특기), giEnsure(옛 저장 기생에게 ak·sp·fame·pt·pv를 채움), newGisaeng·giRoster(서울·평양·진주 5명)·giVisit·giPoem·giGift(kind s/m/l, 같은 달 반복은 반감)·giTake(명성 반영 속량가, 연적 관계 −)·poemQ(시재 13+ 소실 +1.5)·sihoe·socialMonth·evView(q.k 'gb': rival·info·sucheong·uigi)·socAct(gSel·gGift·gBanq·gYield) 덧씌움. 새 함수 giBanquet·giYield·gibangMonth·gibangCard·giProfile.
- socialui.js의 기방 카드는 gibangCard가 있으면 그것을 쓴다(없으면 예전 표).
- 시험: 시드 1~12 rand·greedy 완주(연회·화답·연적·속량·의기 경로), 강제 시험으로 사건 4종의 선택지 모두 실행. Playwright 1440·390px 오류 0·가로 스크롤 없음·저장 되살리기 확인.
- 한계: 수청 거절은 집안 사람이 교방 고을 수령일 때만 나서 드물다. 명성·확률·값은 게임용 근사다. 옛 시조는 첫 줄만 쓰고 지은이는 전하는 대로 적었다.

## 남은 일·생각
- 근대 단계는 1953년 1월부터 시작(조선 단계는 1953년 8월에 끝남). 1953~59년 전용 사건·정부(이승만 정부 원조 경제 외)는 원본 자료를 그대로 쓴다.
- 명문가 인물은 가문마다 종손·자제 둘만 개별 인물로 둔다(관직은 품계만, 혼인·자녀는 시뮬레이션하지 않음).
- 균형: 수동적으로 두면 곳간이 쌓이므로 3,000석 넘는 곡식은 해마다 4%씩 묵는다. 명망은 20 넘는 몫의 7%가 해마다 준다.
