# pickdraw · 뽑기판 (S003)

명단을 붙여넣고 **카드 셔플**이나 **원형 돌림판**으로 중복 없이 N명을 뽑거나 전원 **발표 순서**를 정하는 정적 웹 도구. 이름과 결과는 브라우저 탭 안에서만 처리한다.

- 서비스 기획: [docs/기획.md](docs/기획.md)
- 검증 기록: [docs/verification.md](docs/verification.md)
- 패치노트: [CHANGELOG.md](CHANGELOG.md)
- 운영 체크: [docs/운영체크.md](docs/운영체크.md)
- 프리뷰(GitHub Pages, 광고 없음): https://tnals23000-ops.github.io/random-picker/

## 로컬 실행

```bash
npm install          # @playwright/test (개발용)
npm start            # http://127.0.0.1:4173
```

의존성은 개발·테스트용뿐이며 배포본은 정적 파일 그대로다. 런타임 외부 요청·폰트·분석 도구가 없다.

## 테스트

```bash
npm run check        # node --check (src 4개 파일)
npm test             # 단위 25건
npm run test:browser # Chromium 1440×900 + 390×844 (40건), qa/ 스크린샷 재생성
```

## 구조

| 경로 | 역할 |
|---|---|
| `index.html` | 정적 한국어 마크업, `data-i18n` 훅, CSP·noindex |
| `src/core.js` | 파싱·중복·보안 난수·Fisher-Yates·추첨·CSV·복사 텍스트 (DOM 없음) |
| `src/i18n.js` | 한국어/영어 문구 단일 원본 |
| `src/wheel.js` | Canvas 돌림판 그리기·회전 |
| `src/app.js` | 화면 조작·연출·내보내기·발표 화면 |
| `src/style.css` | 헬베티카 계열, 종이·잉크 톤, 반응형 |
| `tests/` | 단위(`core.test.mjs`) + 브라우저(`browser/`) |
| `qa/` | 로컬·라이브 화면 증거 |
| `scripts/serve.mjs` | 정적 파일 로컬 서버 |
| `scripts/capture.mjs` | 로컬 화면 캡처 |

## 처리 방식

- 무작위는 `crypto.getRandomValues` + 거절 샘플링 + Fisher-Yates. 뽑힌 사람은 후보에서 제외되어 중복 당첨이 없다.
- 명단은 DOM에 `textContent`로만 들어가고, 서버·저장소·분석 어디로도 전송하지 않는다. 새로 고치면 사라진다.
- CSV는 UTF-8 BOM으로 엑셀 한글 깨짐을 막고, `= + - @`로 시작하는 셀을 무력화한다.
