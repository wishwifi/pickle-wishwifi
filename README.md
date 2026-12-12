# 🥒 피클 아이디어 허브

피클 AI 비서 활용 **레시피·프롬프트 공유**와 **한도 초기화 티켓 가이드**를 담은 정적 사이트입니다.
`https://pickle.wishwifi.com` 에서 운영됩니다.

- 서버·DB·API 토큰 없이 동작합니다. 정적 HTML/CSS/JS + GitHub 공개 API만 사용합니다.
- 아이디어 게시판은 이 저장소의 **Issues** 를 그대로 불러옵니다.
- 사이트 자체는 회원가입·개인정보 수집이 없습니다.

## 구성

| 경로 | 설명 |
|---|---|
| `index.html` | 홈 — 레시피 12선(카테고리 필터·검색·프롬프트 복사), 커뮤니티 아이디어, 티켓 요약 |
| `guide.html` | 한도 초기화 티켓 가이드 (경로·2가지 획득 방법·자동 사용 설정·FAQ) |
| `privacy.html` | 개인정보처리방침 (쿠키·AdSense·Issues 안내) |
| `404.html` | 없는 주소 안내 |
| `assets/data.js` | **레시피 데이터** (제목·카테고리·프롬프트·난이도) |
| `assets/app.js` | 필터·검색·복사·Issues 로딩 |
| `assets/style.css` | 디자인 |
| `config.js` | **운영자 설정** — 저장소 이름, 초대 링크 |
| `ads.txt` `robots.txt` `sitemap.xml` `_headers` | SEO·광고·캐시 설정 |

## 레시피 추가하기

1. `assets/data.js` 의 `window.PICKLE_RECIPES` 배열에 항목을 추가합니다.

```js
{
  id: "my-recipe",            // 고유 id
  cat: "blog",                // blog | life | money | auto
  title: "제목",
  summary: "한두 줄 설명",
  difficulty: "초급",          // 초급 | 중급
  minutes: 5,                 // 걸리는 시간(분)
  best: false,                // true면 '추천' 배지
  tags: ["태그1", "태그2"],
  prompt: `여러 줄 프롬프트. 그대로 복사됩니다.`
}
```

2. 홈의 개수를 바꾸려면 `index.html` 의 `hero-stats` 와 JSON-LD `ItemList` 도 함께 수정합니다.

## 초대 링크 넣기

`config.js` 의 `inviteUrl` 에 본인 피클 초대 링크를 넣으면 `guide.html` 에 버튼이 생깁니다.
비워 두면 "준비 중" 안내와 앱 경로만 표시됩니다.

> 초대 링크는 피클 앱에서 확인합니다: **마이 피클 → 일일 사용량 한도 → 한도 초기화 티켓 → 초기화 티켓 획득하기 → 친구 초대**

## 아이디어 게시판

- 글쓰기: [새 아이디어 올리기](https://github.com/wishwifi/pickle-wishwifi/issues/new?template=pickle-idea.yml)
- 목록: 사이트가 `https://api.github.com/repos/wishwifi/pickle-wishwifi/issues?state=open` 을 호출합니다(비로그인 한도: IP당 시간당 60회, 사이트는 10분 캐시).
- 카테고리 배지를 붙이려면 이슈에 `cat:blog` `cat:life` `cat:money` `cat:auto` 라벨을 추가합니다.

## 배포

Netlify 정적 사이트. 이 폴더의 파일을 그대로 올리면 됩니다.

```bash
# 예: Netlify CLI
netlify deploy --prod --dir .
```

## 라이선스

사이트 코드는 자유롭게 참고하셔도 됩니다. 레시피 문구는 직접 작성한 것입니다.
피클(Pickle)은 해당 서비스 운영사의 상표이며, 이 사이트는 비공식 정보 사이트입니다.
