# CHANGELOG

## 0.2.0 · 2026-12-12 · 영문 SEO·공유 미리보기 — 영문 제목·설명, JSON-LD, hreflang, og:image, ?lang=en

- 운영 `HUB-08`(저관여웹 SEO 보강) 중 S003 몫. 그동안 이 페이지는 한국어 제목·설명만 있어 영어권 검색 결과·공유 카드에 `뽑기판 — 이름 넣고 바로 뽑기·발표 순서`가 그대로 나왔다.
- **정적 메타**: `<title>` = `PickDraw — random name picker and running order`, `<meta name="description">` = 영어 한 문장. 한국어 문구는 `src/i18n.js`의 `ko.title`/`ko.description`에 그대로 남아 있어 언어를 고르면 되돌아온다. 영어 사전의 제목도 `Pickdraw — pick names and announce an order`에서 `PickDraw — random name picker and running order`로 브랜드 표기를 맞췄다.
- **공유 미리보기**: `og:type`/`site_name`/`title`/`description`/`url`/`image`(+width·height·alt)/`locale`, `twitter:card=summary_large_image`. 이미지는 허브 `https://handyfultools.com/assets/og-random-picker.jpg`(1200×630).
- **구조화 데이터**: `SoftwareApplication` JSON-LD(`applicationCategory: UtilitiesApplication`, `offers` 0 USD, `inLanguage: [en, ko]`, `alternateName: 뽑기판`).
- **hreflang**: `en` → `?lang=en`, `ko`/`x-default` → 기본 URL.
- **동작**: 첫 언어를 주소의 `lang`에서 읽고(`?lang=en`이면 영어), 언어를 바꾸면 `history.replaceState`로 주소의 `lang`도 따라가게 했다. 다른 쿼리 파라미터는 보존한다.
- **테스트**: `tests/browser/draw.spec.js`에 `?lang=en` 진입·토글·제목/설명/hreflang·주소 파라미터 케이스 추가. 이 환경에는 node가 없어 `npm test`, `npm run test:browser`를 돌리지 못했고 구문 검사만 통과했다. 라이브 확인은 배포 뒤 채운다.
- 동작 변경 없음: 명단 처리·추첨·셔플·내보내기 코드는 손대지 않았다.

## 0.1.1 · 2026-12-11 · 애드센스 준비: CSP 광고 호스트 허용 · 푸터 "광고 없음" 표기 정비

- Issue [#5](https://github.com/tnals23000-ops/random-picker/issues/5) / 운영 `HUB-04`. 애드센스 신청 전 허브 사본(`https://handyfultools.com/random-picker/`)에서 광고가 막히지 않게 한다.
- **CSP**: `script-src`·`img-src`·`connect-src`에 애드센스·더블클릭·광고 품질(`ep1/ep2.adtrafficquality.google`) 호스트를 덧붙이고, 없던 **`frame-src`**를 `object-src` 앞에 신설했다. `'unsafe-inline'`은 넣지 않았고 `object-src`·`base-uri`·`form-action 'none'`은 그대로다. 애드센스 코드(`pub-...`)는 아직 없어 광고는 실제로 붙지 않는다.
- **문구**: 푸터의 `Preview · 기능 검증용 미리보기 · No ads / 광고 없음`을 `Preview · 기능 검증용 미리보기`로 줄이고, 영어 사전(`src/i18n.js` `footerPreview`)의 `No ads`도 뺐다. 무료 운영을 위한 Google 광고 게재 가능성은 허브 `/privacy/` §2와 홈 FAQ가 안내한다.
- 동작 변경 없음: 명단 처리·추첨·내보내기 코드는 손대지 않았다.


## 0.1.0 · 2026-12-01 · MVP: 카드 셔플·돌림판 이중 연출, N명 추첨·발표 순서, 내보내기

- S003-E001 / 이슈 [#1](https://github.com/tnals23000-ops/random-picker/issues/1). 브랜치 `pickle/s003-mvp`.
- **첫 화면**: 명단 입력(01) → 연출 탭·인원·뽑기(02) → 결과(03). 설명 없이 바로 쓸 수 있게 입력과 실행을 첫 화면에 두고, 사용법·FAQ는 아래에 배치.
- **시각적 뽑기 2종, 탭 전환**
  - `카드 셔플`: 명단이 카드로 깔리고 Web Animations로 섞인 뒤, 당첨 카드가 3D로 뒤집히며 번호·이름이 뜬다. 40장까지 카드로 표시하고 초과분은 `+N` 카드로 알린다(결과는 명단 전체 사용). 1번 카드는 강조색.
  - `돌림판`: Canvas 2D로 그린 원형 조각(최대 460px, DPR 대응). 감속 정지(easeOutCubic)와 조각 라벨 자동 축약, 중앙 `DRAW` 허브. `prefers-reduced-motion`이면 회전 시간을 줄인다.
- **2가지 모드**
  - `N명 뽑기`: 인원을 정해 중복 없이 뽑는다. 카드 모드는 한 번에 뽑아 순서대로 공개, 돌림판 모드는 1명씩 뽑고 `다음 뽑기 (1/2)`로 이어 간다(뽑힌 사람은 후보에서 제외).
  - `발표 순서 섞기`: 전원에게 1번~끝번 배정. 돌림판은 1번을 뽑고 나머지 순서를 한 번에 채운 뒤 안내 문구로 알린다.
- **명단 처리**: 줄바꿈·쉼표·세미콜론·탭 구분, 앞뒤 공백·빈 줄 제거, 실시간 인원수, 샘플 명단(한/영), 최대 500명. 중복 토글은 기본 꺼짐(동명이인 보존)이며 켜면 뒤엣 중복만 제거하고 개수를 표시한다.
- **무작위**: `crypto.getRandomValues` 32비트 + 거절 샘플링으로 편향을 제거한 `randomInt`, Fisher-Yates 셔플. `Math.random` 미사용. 인원 초과·0명은 실행 전 오류 안내.
- **출력**: 결과 복사(`1. 이름` 형식, 클립보드 API 실패 시 `execCommand` 폴백), CSV 내려받기(UTF-8 BOM, `순서,이름`, 수식 인젝션 `'` 무력화), 큰 글씨 발표 화면(전체 화면 시도, Esc·배경 탭으로 닫기).
- **언어·글꼴**: 기본 한국어 `lang="ko"`, 우측 상단 `English` 토글(제목·placeholder·동적 라벨 포함), 헬베티카 계열 단일 서체, `tabular-nums`, 한국어 `keep-all`.
- **보안·개인정보**: 이름은 `textContent`로만 렌더, CSP `default-src 'self'; connect-src 'none'`, 외부 폰트·분석·서버 없음, localStorage 미사용, `noindex,nofollow` 프리뷰.
- **검증**: 단위 25/25, Chromium 데스크톱 1440×900·모바일 390×844 터치 40/40(pageerror 0건). 상세는 [docs/verification.md](docs/verification.md).
- **배포**: GitHub Pages `main / (root)`, `.nojekyll`. 라이브 URL https://tnals23000-ops.github.io/random-picker/ — 2026-12-01 20:45 KST HTTP 200, 배포본 해시가 `main`(`de850f9`)과 일치, 1440·390 라이브 조작 pageerror 0. 스크린샷 `qa/live/`.
