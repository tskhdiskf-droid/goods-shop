// 모든 페이지가 함께 쓰는 기능: Supabase 연결, 상단 메뉴, 로그인 확인, 표시 형식
const sb = supabase.createClient(SHOP_CONFIG.supabaseUrl, SHOP_CONFIG.supabaseKey);

const $ = (selector) => document.querySelector(selector);

// 글자는 항상 textContent 로 넣어서, 데이터에 섞인 HTML 이 실행되지 않게 한다.
function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

const won = (value) => `${Number(value).toLocaleString("ko-KR")}원`;

const dateTime = (value) =>
  new Date(value).toLocaleString("ko-KR", { dateStyle: "medium", timeStyle: "short" });

function showMessage(text, type = "info") {
  const box = $("#message");
  box.textContent = text;
  box.className = `message ${type}`;
  box.hidden = !text;
}

async function getUser() {
  const { data } = await sb.auth.getSession();
  return data.session?.user ?? null;
}

const isAdmin = (user) => user?.app_metadata?.role === "admin";

function goToLogin() {
  const page = location.pathname.split("/").pop() || "index.html";
  location.replace(`login.html?next=${encodeURIComponent(page + location.search)}`);
}

async function renderHeader() {
  const user = await getUser();
  const link = (href, text) => {
    const a = el("a", { href, textContent: text });
    if ((location.pathname.split("/").pop() || "index.html") === href) a.setAttribute("aria-current", "page");
    return a;
  };

  const nav = el("nav", { ariaLabel: "주 메뉴" }, link("index.html", "상품"));
  if (user) {
    nav.append(link("orders.html", "내 결제 내역"));
    if (isAdmin(user)) nav.append(link("admin.html", "관리자"));
    const logout = el("button", { type: "button", className: "link-button", textContent: "로그아웃" });
    logout.addEventListener("click", async () => {
      await sb.auth.signOut({ scope: "local" });
      location.href = "index.html";
    });
    nav.append(logout);
  } else {
    nav.append(link("login.html", "로그인"));
  }

  $("#header").replaceChildren(
    el("div", { className: "header-inner" }, el("a", { href: "index.html", className: "logo", textContent: "굿즈샵" }), nav),
  );
}

renderHeader();
