# 굿즈샵

작은 굿즈 판매 사이트. 화면은 GitHub Pages, 회원·상품·주문은 Supabase, 결제는 토스페이먼츠 **테스트 모드**.
세부 구조는 [ARCH.md](ARCH.md)를 본다.

## 대화 방식
사용자는 입문자다. 설명과 질문은 쉬운 한국어로 하고, 전문 용어는 풀어서 쓴다.

## 페이지
- `index.html`: 상품 목록 + 결제
- `login.html`: 회원가입 / 로그인
- `orders.html`: 내 결제 내역
- `admin.html`: 모든 사람의 결제 내역 (관리자만)
- `success.html`, `fail.html`: 토스 결제 후 돌아오는 화면

## 규칙
- 빌드 도구 없이 순수 HTML/CSS/JS 로 작성한다.
- 이 저장소는 누구나 볼 수 있다. 비밀번호, Supabase 비밀 키(`sb_secret_`), 토스 비밀 키(`test_gsk_`)를 파일에 적지 않는다.
- `js/config.js`에는 공개해도 되는 키만 넣는다(`sb_publishable_`, `test_gck_`).
- 토스 비밀 키는 Supabase Edge Function 의 비밀 값 `TOSS_SECRET_KEY`에만 넣는다. `test_`로 시작하지 않으면 결제가 거부된다.
- 가격과 결제 완료 여부는 서버가 정한다. 브라우저가 보낸 금액을 믿지 않는다.
- 데이터를 화면에 넣을 때는 `textContent`를 쓴다(`innerHTML` 금지).
- 이메일 인증은 꺼져 있다(사용자 요청).

## 자주 쓰는 명령
프로젝트 ref: `gvbempazaccjalngxklx`

```sh
# 내 컴퓨터에서 보기 → http://localhost:8000
python -m http.server 8000

# 데이터베이스 변경 적용 (supabase/migrations 에 새 파일을 추가한 뒤)
supabase db push --remote=gvbempazaccjalngxklx

# 결제 확인 기능 올리기
supabase functions deploy confirm-payment --use-api --remote=gvbempazaccjalngxklx
```

- 이미 적용된 마이그레이션 파일은 고치지 말고 새 파일을 추가한다.
- `supabase config push`는 쓰지 않는다. `config.toml`에 일부 설정만 있어서 나머지 서버 설정이 바뀔 수 있다.
