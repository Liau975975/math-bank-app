# 수학 문제 은행 with Claude

매일 한 문제씩 Claude가 출제하는 수학 문제 은행 앱 (iOS · Android).
Capacitor로 웹 화면(`www/`)을 네이티브 앱으로 감싸고, 로그인·기록 저장·문제 생성은 Supabase가 맡는다.

```
www/                      앱 화면 (index.html, KaTeX, supabase-js, config.js, privacy.html)
supabase/schema.sql       DB 테이블 + RLS
supabase/functions/       generate-problem (Claude API로 출제·실력 진단 문항), delete-account (계정 삭제)
android/  ios/            Capacitor 네이티브 프로젝트
```

## 1. Supabase 설정 — https://supabase.com/dashboard

1. 새 프로젝트를 만든다 (hit100과 따로).
2. SQL Editor → `supabase/schema.sql` 전체 붙여넣고 Run.
3. Edge Functions → Deploy a new function → 이름 `generate-problem`, 코드에 `supabase/functions/generate-problem/index.ts` 붙여넣기 → Deploy. 같은 방법으로 `delete-account`.
4. Edge Functions → Secrets:
   - `ANTHROPIC_API_KEY` = https://console.anthropic.com 에서 발급한 키 (필수)
   - `ANTHROPIC_MODEL` = 기본 `claude-sonnet-5-5` (선택)
   - `DAILY_LIMIT` = 사용자 1명당 24시간 생성 한도, 기본 30 (선택)
5. Project Settings → API에서 Project URL과 anon public key를 복사해서 `www/config.js`에 넣는다.

## 2. 빌드

Node 24 이상이 필요하다.

```bash
npm install
npm run android   # Android Studio가 열림 → Run 또는 Build > Generate Signed Bundle
npm run ios       # Xcode가 열림 (Mac 필요) → Signing에 팀 선택 → Product > Archive
```

`www/`를 고친 뒤에는 항상 `npx cap sync`.

## 3. 스토어 제출 체크리스트

- 개발자 계정: Google Play Console (1회 $25), Apple Developer Program (연 $99)
- 개인정보 처리방침 URL: `www/privacy.html`을 GitHub Pages 등에 올리고 문의 이메일 채우기
- 앱 안 계정 삭제: 설정 → 계정 → 계정 삭제 (구현됨)
- 앱 아이콘 1024×1024, 스크린샷, 앱 설명
- AI 생성 콘텐츠 고지 (앱 안에 표시됨)
- Apple 심사용 테스트 계정 (이메일/비밀번호) 하나 만들어서 제출 시 적기
