// 상품 목록과 결제
let products = [];
let selected = null;
let widgets = null;

const quantityInput = $("#quantity");
const payButton = $("#pay-button");

const quantity = () => Math.min(99, Math.max(1, Math.trunc(Number(quantityInput.value)) || 1));
const total = () => selected.price * quantity();

async function loadProducts() {
  const { data, error } = await sb
    .from("products")
    .select("id, name, description, price, emoji, color")
    .order("sort_order");
  if (error) {
    showMessage("상품을 불러오지 못했습니다. 잠시 후 새로고침해 주세요.", "error");
    return;
  }
  products = data;
  $("#product-list").replaceChildren(...products.map(productCard));

  // 로그인하고 돌아왔을 때 고르던 상품을 다시 연다.
  const wanted = products.find((p) => String(p.id) === new URLSearchParams(location.search).get("product"));
  if (wanted) openCheckout(wanted);
}

function productCard(product) {
  const picture = el("div", { className: "picture", textContent: product.emoji });
  picture.style.backgroundColor = product.color;
  picture.setAttribute("aria-hidden", "true");

  const button = el("button", { type: "button", className: "button", textContent: "구매하기" });
  button.setAttribute("aria-label", `${product.name} 구매하기`);
  button.addEventListener("click", () => openCheckout(product));

  return el(
    "li",
    { className: "card" },
    picture,
    el("h2", { textContent: product.name }),
    el("p", { className: "muted", textContent: product.description }),
    el("div", { className: "card-bottom" }, el("strong", { textContent: won(product.price) }), button),
  );
}

async function openCheckout(product) {
  const user = await getUser();
  if (!user) {
    location.href = `login.html?next=${encodeURIComponent(`index.html?product=${product.id}`)}`;
    return;
  }

  selected = product;
  quantityInput.value = 1;
  $("#checkout-name").textContent = `${product.emoji} ${product.name}`;
  $("#checkout-price").textContent = won(product.price);
  $("#shop").hidden = true;
  $("#checkout").hidden = false;
  showMessage("");
  window.scrollTo(0, 0);
  updateTotal();

  if (!SHOP_CONFIG.tossClientKey) {
    showMessage("결제 기능을 준비하고 있습니다. (토스 테스트 키가 아직 없습니다)", "info");
    return;
  }

  try {
    if (!widgets) {
      const created = TossPayments(SHOP_CONFIG.tossClientKey).widgets({ customerKey: user.id });
      await created.setAmount({ currency: "KRW", value: total() });
      await Promise.all([
        created.renderPaymentMethods({ selector: "#payment-method", variantKey: "DEFAULT" }),
        created.renderAgreement({ selector: "#agreement", variantKey: "AGREEMENT" }),
      ]);
      widgets = created;
    }
    await updateTotal();
    payButton.disabled = false;
  } catch (error) {
    console.error(error);
    showMessage("결제 화면을 불러오지 못했습니다. 새로고침해 주세요.", "error");
  }
}

function closeCheckout() {
  $("#checkout").hidden = true;
  $("#shop").hidden = false;
  payButton.disabled = true;
  showMessage("");
  history.replaceState(null, "", "index.html");
}

async function updateTotal() {
  $("#checkout-total").textContent = won(total());
  if (widgets) await widgets.setAmount({ currency: "KRW", value: total() });
}

async function pay() {
  payButton.disabled = true;
  showMessage("");
  try {
    quantityInput.value = quantity();
    await updateTotal();

    // 주문을 먼저 저장한다. 금액은 서버가 상품 표를 보고 계산한다.
    const { data: order, error } = await sb
      .rpc("create_order", { p_product_id: selected.id, p_quantity: quantity() })
      .single();
    if (error) {
      showMessage(error.message, "error");
      return;
    }
    if (order.amount !== total()) {
      showMessage("상품 가격이 바뀌었습니다. 새로고침한 뒤 다시 확인해 주세요.", "error");
      return;
    }

    const user = await getUser();
    await widgets.requestPayment({
      orderId: order.id,
      orderName: `${order.product_name} ${order.quantity}개`,
      successUrl: new URL("success.html", location.href).href,
      failUrl: new URL("fail.html", location.href).href,
      customerEmail: user.email,
    });
  } catch (error) {
    showMessage(error?.message || "결제를 시작하지 못했습니다. 다시 시도해 주세요.", "error");
  } finally {
    payButton.disabled = false;
  }
}

quantityInput.addEventListener("input", updateTotal);
quantityInput.addEventListener("change", () => {
  quantityInput.value = quantity();
  updateTotal();
});
$("#back-button").addEventListener("click", closeCheckout);
payButton.addEventListener("click", pay);

loadProducts();
