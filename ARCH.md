# 구조 설명

## 전체 그림

```
브라우저 (GitHub Pages 의 HTML/CSS/JS)
  ├─ 로그인, 상품·주문 읽기, 주문 만들기 ──> Supabase
  ├─ 결제창 ─────────────────────────────> 토스페이먼츠
  └─ 결제 승인 요청 ──> Edge Function (confirm-payment) ──> 토스페이먼츠
                              └─ 주문을 "결제 완료"로 기록 ──> Supabase
```

## 폴더

```
index / login / orders / admin / success / fail .html
css/style.css            전체 디자인
js/config.js             공개 설정 값
js/common.js             Supabase 연결, 상단 메뉴, 공통 함수
js/shop.js               상품 목록, 주문서, 토스 결제위젯
js/login.js              회원가입 / 로그인
js/orders.js             내 결제 내역과 관리자 페이지가 함께 사용
js/success.js, fail.js   결제 결과
supabase/migrations/     데이터베이스 표와 규칙
supabase/functions/confirm-payment/   결제 승인 (서버에서 실행)
```

## 데이터베이스

**products (상품)**: 이름, 설명, 가격, 이모지, 배경색, 판매 여부(`is_active`), 순서

**orders (주문)**: 구매자, 상품 이름과 단가(주문 당시 값), 수량, 금액, 상태, 결제 수단, 영수증 주소, 결제 시각
- `pending`: 주문은 만들었지만 결제가 끝나지 않음. 화면에는 보이지 않는다.
- `paid`: 결제 완료

### 누가 무엇을 할 수 있나

- **손님(로그인 전):** 판매 중인 상품 보기
- **회원:** 상품 보기, 주문 만들기, **본인** 주문 보기
- **관리자:** **모든** 주문 보기
- **서버(Edge Function):** 주문을 결제 완료로 바꾸기

이 규칙은 화면이 아니라 데이터베이스(RLS와 표 권한)가 지킨다. 주문 만들기는 `create_order` 함수로만 할 수 있고, 가격은 함수가 상품 표에서 읽는다.

관리자 여부는 Supabase 계정의 `app_metadata.role = "admin"`으로 정한다. 회원이 스스로 바꿀 수 없는 값이다.

## 결제 순서

1. 회원이 상품과 수량을 고르고 `결제하기`를 누른다.
2. `create_order`가 금액을 계산해 `pending` 주문을 저장한다.
3. 토스 결제창에서 결제하면 `success.html`로 돌아온다. 이때는 아직 승인 전이다.
4. `success.js`가 `confirm-payment`를 부른다.
5. `confirm-payment`가 로그인, 본인 주문인지, 금액이 같은지, 테스트 키인지 확인한 뒤 토스에 승인을 요청한다.
6. 승인되면 주문을 `paid`로 바꾼다.

같은 주문 번호를 멱등 키(중복 방지 번호)로 보내기 때문에, 새로고침해도 두 번 결제되지 않는다.

## 알려진 한계

- 한 번에 상품 한 종류만 살 수 있다(장바구니 없음).
- 환불, 배송지 입력, 가상계좌 입금 확인은 없다.
- 결제 내역은 최근 500건까지 보여준다.
- 이메일 인증이 없어 남의 이메일로도 가입할 수 있다.
