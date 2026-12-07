# 수학 문제 은행 with Claude

매일 한 문제씩 Claude가 출제하는 수학 문제 은행 앱 (iOS · Android · Windows · Mac).
모든 플랫폼이 같은 `www/` 화면과 같은 Supabase 계정·기록을 쓴다.
Capacitor로 웹 화면(`www/`)을 네이티브 앱으로 감싸고, 로그인·기록 저장·문제 생성은 Supabase가 맡는다.

```
www/                      앱 화면 (index.html, KaTeX, supabase-js, config.js, privacy.html)
supabase/schema.sql       DB 테이블 + RLS
supabase/functions/       generate-problem (Claude API로 출제·실력 진단 문항), delete-account (계정 삭제)
android/  ios/            Capacitor 네이티브 프로젝트 (폰·태블릿)
desktop/                  Electron 데스크톱 앱 (Windows·Mac)
.github/workflows/        GitHub에서 설치 파일 자동 빌드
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

### Windows · Mac

```bash
cd desktop
npm install
npm start          # 바로 실행해 보기
npm run dist:mac   # Mac에서 → desktop/dist/*.dmg
npm run dist:win   # Windows에서 → desktop/dist/*.exe
```

Mac·Windows가 둘 다 없어도 된다: GitHub에 올린 뒤 Actions 탭 → build-apps → Run workflow를 누르면
Windows 설치 파일(.exe), Mac 설치 파일(.dmg), Android 테스트용 APK가 만들어진다.
서명 전 파일이라 처음 열 때 Mac은 우클릭 → 열기, Windows는 '추가 정보 → 실행'을 눌러야 한다.
정식 배포는 Mac App Store / Microsoft Store 등록 또는 코드 서명 인증서가 필요하다.

## 3. 스토어 제출 체크리스트

- 개발자 계정: Google Play Console (1회 $25), Apple Developer Program (연 $99, iOS·Mac 공통), Microsoft Store (개인 무료)
- 개인정보 처리방침 URL: `www/privacy.html`을 GitHub Pages 등에 올리고 문의 이메일 채우기
- 앱 안 계정 삭제: 설정 → 계정 → 계정 삭제 (구현됨)
- 앱 아이콘 1024×1024, 스크린샷, 앱 설명
- AI 생성 콘텐츠 고지 (앱 안에 표시됨)
- Apple 심사용 테스트 계정 (이메일/비밀번호) 하나 만들어서 제출 시 적기


## 현재 운영 상태 (2026-12-07)

| 항목 | 값 |
|---|---|
| 웹앱 | https://liau975975.github.io/math-bank-app/ (push하면 자동 배포) |
| claude.ai 버전 | https://claude.ai/artifact/1Ngen9pkfRe13BTjgccw3x (사용자 본인 Claude로 출제, 공개) |
| Supabase | 프로젝트 `math-bank-app` (서울), ref `fnyyvncamypaoyhtndbu` |
| 설치 앱 | Actions → build-apps 아티팩트 (Windows·Mac·Android). 설치 앱은 웹앱 주소를 불러와서 재설치 없이 업데이트 |
| 무료/구독 | 무료: 하루 1문제 + 실력 진단. 구독(pro): 추가 문제·유사 문제. `entitlements` 테이블에서 관리 |
| 인증 메일 | Supabase 사용자 지정 SMTP. 메일 양식에 `{{ .Token }}`(6자리 코드) 사용 |

### 사용자를 구독(pro)으로 바꾸기 (결제 붙기 전 임시)
SQL Editor에서:
```sql
insert into public.entitlements (user_id, plan, note)
select id, 'pro', '학원생' from auth.users where email = '이메일주소'
on conflict (user_id) do update set plan = 'pro', updated_at = now();
```
