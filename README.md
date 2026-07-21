# 돌봄이지 AI

초등 돌봄교실·늘봄학교 담당 교사가 반복 행정문서를 빠르게 작성하고 검토하는 공개형 무로그인 웹 서비스입니다.

## 주요 기능

- 로그인 없이 학교 기본정보를 입력하고 바로 시작
- 24개 핵심 업무 서식 검색 및 문서 자동 작성
- 학교명, 학년도, 담당자, 운영시간 자동 반영
- AI 공문 초안 작성과 개인정보 마스킹
- DOCX, Markdown, 인쇄/PDF 내보내기
- IndexedDB 로컬 저장과 JSON 백업·복원
- 내 문서 템플릿 생성·편집·적용 및 JSON/TXT/Markdown/HTML 가져오기
- 템플릿 변수 자동 치환과 Word·한글용 문서 내려받기
- 간식비 자동 계산, 안전·귀가 업무 모음

## 로컬 실행

```bash
pnpm install
pnpm dev
```

프로덕션 빌드:

```bash
pnpm build
```

## Netlify 배포

저장소를 Netlify에 연결하면 `netlify.toml` 설정에 따라 자동 빌드됩니다.

필수 환경변수:

```text
OPENAI_API_KEY=...
OPENAI_MODEL=gpt-4.1-mini
OPENAI_BASE_URL=https://api.openai.com/v1
ALLOWED_ORIGINS=https://your-site.netlify.app
```

나머지 설정은 `.env.example`을 참고하세요. API 키는 프런트엔드에 넣지 않고 Netlify 환경변수로만 관리합니다.

## 데이터와 개인정보

업무 데이터와 개인 문서 템플릿은 서버가 아닌 현재 브라우저의 IndexedDB에 저장됩니다. 서비스는 로그인 쿠키를 사용하지 않으며, 설정 화면에서 작성 문서·템플릿·전체 로컬 데이터를 구분해 삭제할 수 있습니다. 브라우저 캐시나 사이트 데이터를 지우기 전에는 전체 JSON 백업을 내려받아야 합니다.

Word 출력은 `.docx`로 제공됩니다. 한글용 출력은 한/글에서 직접 열고 편집할 수 있는 UTF-8 HTML 파일로 제공되며, 한/글에서 연 뒤 `.hwp` 또는 `.hwpx`로 다시 저장할 수 있습니다.

이 서비스는 행정업무 보조 도구입니다. 모든 출력물은 담당자가 학교 지침과 최신 법령에 따라 최종 확인해야 하며, NEIS·K-에듀파인 등 공식 시스템을 대체하지 않습니다.
