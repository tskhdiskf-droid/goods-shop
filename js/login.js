// 회원가입 / 로그인
const form = $("#auth-form");
const submitButton = $("#submit-button");
const toggleButton = $("#toggle-button");
let mode = "login";

const ERRORS = {
  invalid_credentials: "이메일 또는 비밀번호가 맞지 않습니다.",
  user_already_exists: "이미 가입된 이메일입니다. 로그인해 주세요.",
  email_exists: "이미 가입된 이메일입니다. 로그인해 주세요.",
  weak_password: "비밀번호는 6자 이상이어야 합니다.",
  email_address_invalid: "사용할 수 없는 이메일 주소입니다.",
  validation_failed: "이메일 주소를 다시 확인해 주세요.",
  over_request_rate_limit: "너무 많이 시도했습니다. 잠시 후 다시 해주세요.",
};

function setMode(next) {
  mode = next;
  const signup = mode === "signup";
  const title = signup ? "회원가입" : "로그인";
  $("#title").textContent = title;
  submitButton.textContent = title;
  document.title = `${title} | 굿즈샵`;
  $("#password").autocomplete = signup ? "new-password" : "current-password";
  $("#password-hint").hidden = !signup;
  $("#toggle-text").textContent = signup ? "이미 회원이신가요?" : "아직 회원이 아니신가요?";
  toggleButton.textContent = signup ? "로그인" : "회원가입";
  showMessage("");
}

// 로그인 후에는 우리 사이트의 정해진 페이지로만 이동한다.
function destination(user) {
  const next = new URLSearchParams(location.search).get("next") ?? "";
  if (/^(index|orders|admin|success)\.html(\?[\w=&%.\-]*)?$/.test(next)) return next;
  return isAdmin(user) ? "admin.html" : "index.html";
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  submitButton.disabled = true;
  submitButton.textContent = "처리 중…";
  showMessage("");

  const credentials = { email: $("#email").value.trim(), password: $("#password").value };
  try {
    const { data, error } =
      mode === "signup"
        ? await sb.auth.signUp(credentials)
        : await sb.auth.signInWithPassword(credentials);
    if (error) {
      showMessage(ERRORS[error.code] ?? "처리하지 못했습니다. 잠시 후 다시 해주세요.", "error");
      return;
    }
    if (!data.session) {
      setMode("login");
      showMessage("가입했습니다. 로그인해 주세요.");
      return;
    }
    location.replace(destination(data.user));
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = mode === "signup" ? "회원가입" : "로그인";
  }
});

toggleButton.addEventListener("click", () => setMode(mode === "login" ? "signup" : "login"));

getUser().then((user) => {
  if (user) location.replace(destination(user));
});
