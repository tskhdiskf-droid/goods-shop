// 결제가 취소되었거나 실패했을 때
const code = new URLSearchParams(location.search).get("code");
$("#result-text").textContent =
  code === "PAY_PROCESS_CANCELED" || code === "USER_CANCEL"
    ? "결제를 취소했습니다. 돈은 빠져나가지 않았습니다."
    : `결제가 완료되지 않았습니다. 다시 시도해 주세요.${/^\w{1,60}$/.test(code ?? "") ? ` (오류 코드: ${code})` : ""}`;
