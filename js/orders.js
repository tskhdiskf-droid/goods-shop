// 결제 내역. orders.html 은 내 것만, admin.html 은 모든 사람 것을 보여준다.
// 화면에서 거르는 것과 별개로, 데이터베이스 규칙(RLS)이 남의 주문을 막는다.
const adminPage = document.body.dataset.page === "admin";
const LIMIT = 500;

async function loadOrders() {
  const user = await getUser();
  if (!user) {
    goToLogin();
    return;
  }
  if (adminPage && !isAdmin(user)) {
    showMessage("관리자만 볼 수 있는 페이지입니다.", "error");
    return;
  }

  let query = sb
    .from("orders")
    .select("id, user_email, product_name, quantity, amount, method, receipt_url, paid_at", { count: "exact" })
    .eq("status", "paid")
    .order("paid_at", { ascending: false })
    .limit(LIMIT);
  if (!adminPage) query = query.eq("user_id", user.id);

  const { data: orders, count, error } = await query;
  if (error) {
    showMessage("결제 내역을 불러오지 못했습니다. 잠시 후 새로고침해 주세요.", "error");
    return;
  }
  if (orders.length === 0) {
    showMessage("아직 결제 내역이 없습니다.");
    return;
  }

  const sum = orders.reduce((acc, order) => acc + order.amount, 0);
  $("#summary").textContent =
    count > orders.length
      ? `전체 ${count}건 중 최근 ${orders.length}건 · 표시된 금액 합계 ${won(sum)}`
      : `총 ${count}건 · 합계 ${won(sum)}`;
  $("#rows").replaceChildren(...orders.map(row));
  $("#table-box").hidden = false;
}

function row(order) {
  const cells = [
    dateTime(order.paid_at),
    ...(adminPage ? [order.user_email] : []),
    order.product_name,
    `${order.quantity}개`,
    won(order.amount),
    order.method ?? "-",
  ].map((text) => el("td", { textContent: text }));

  const receipt = el("td");
  if (order.receipt_url?.startsWith("https://")) {
    receipt.append(
      el("a", { href: order.receipt_url, target: "_blank", rel: "noopener noreferrer", textContent: "보기" }),
    );
  } else {
    receipt.textContent = "-";
  }
  return el("tr", {}, ...cells, receipt);
}

loadOrders();
