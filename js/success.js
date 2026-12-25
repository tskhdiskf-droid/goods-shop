// 토스에서 돌아온 뒤, 서버에 결제 승인을 요청한다. 승인되어야 결제가 끝난다.
async function confirmPayment() {
  const params = new URLSearchParams(location.search);
  const paymentKey = params.get("paymentKey");
  const orderId = params.get("orderId");
  const amount = Number(params.get("amount"));

  if (!paymentKey || !orderId || !amount) {
    finish("결제 정보가 없습니다", "상품 페이지에서 다시 시작해 주세요.", false);
    return;
  }
  if (!(await getUser())) {
    goToLogin();
    return;
  }

  const { data, error } = await sb.functions.invoke("confirm-payment", {
    body: { paymentKey, orderId, amount },
  });
  if (error) {
    const detail = await error.context?.json?.().catch(() => null);
    finish("결제를 완료하지 못했습니다", detail?.message ?? "인터넷 연결을 확인하고 새로고침해 주세요.", false);
    return;
  }
  finish("결제가 완료되었습니다", `${data.product_name} ${data.quantity}개 · ${won(data.amount)}`, true);
}

function finish(title, text, ok) {
  $("#result-icon").textContent = ok ? "🎉" : "⚠️";
  $("#result-title").textContent = title;
  $("#result-text").textContent = text;
  $("#result-links").hidden = false;
  document.title = `${title} | 굿즈샵`;
}

confirmPayment();
