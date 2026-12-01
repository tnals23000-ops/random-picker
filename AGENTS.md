# S003 뽑기판 · 서비스 작업 지침

공통 규칙은 운영 저장소의 [AGENTS.md](https://github.com/tnals23000-ops/low-involvement-web-ops/blob/main/AGENTS.md)와 [피클 협업 규칙](https://github.com/tnals23000-ops/low-involvement-web-ops/blob/main/%ED%94%BC%ED%81%B4_%ED%98%91%EC%97%85%EA%B7%9C%EC%B9%99.md)을 따른다. 이 문서는 이 저장소에만 적용되는 규칙이다.

## 지켜야 하는 성질

- **브라우저 내 처리**: 명단·결과를 서버로 보내지 않는다. 외부 API·폰트·분석 스크립트·localStorage를 넣지 않는다. CSP(`connect-src 'none'`)를 약화시키지 않는다.
- **중복 없음**: 뽑힌 사람을 후보에서 제거하는 구조를 유지한다. 무작위는 `crypto.getRandomValues` + 거절 샘플링 + Fisher-Yates만 쓴다(`Math.random` 금지).
- **개인정보 없는 계측**: 이용자 이름·명단을 로그로 남기지 않는다. 분석을 넣으려면 별도 결정과 문서화가 먼저다.
- **동명이인 보존**: 중복 제거는 사용자가 켠 경우에만, 뒤엣 중복만. 자동 삭제 금지.
- **첫 화면 직관성**: 명단 입력과 뽑기 버튼이 첫 화면에 있어야 한다. 사용법은 아래에 둔다.
- **한국어 기본**: 정적 HTML은 한국어, `lang="ko"`. 모든 문구는 `src/i18n.js` 한 곳에 두고 `data-i18n`으로 연결한다.
- **글꼴**: `'Helvetica Neue', Helvetica, 'Apple SD Gothic Neo', 'Noto Sans KR', Arial, sans-serif`, `tabular-nums`, 한국어 `keep-all`. 외부 폰트 로드 금지.

## 작업 절차

- 이슈 → 브랜치(`pickle/...` 또는 `codex/...`) → PR → 검토·병합. `main` 직접 수정 금지.
- 새 동작은 실패하는 테스트를 먼저 두고 구현한다.
- 병합 전: `npm run check`, `npm test`, `npm run test:browser` 전부 통과. 브라우저 테스트는 pageerror 0건을 픽스처로 강제한다.
- 화면·문구·동작이 바뀌면 `CHANGELOG.md`에 날짜·버전·이유를 남기고, 검증 결과는 `docs/verification.md`에 갱신한다.
- 저장 업로드는 배포가 아니다. 공개 URL에서 실제 동작을 확인해야 배포 완료로 본다.
- `noindex,nofollow`는 광고 없는 프리뷰 상태 표시다. 검색 노출을 시작하려면 그 결정과 호스트·canonical 정책을 먼저 문서화한다.
