// 토스 결제 승인. 비밀 키를 쓰기 때문에 브라우저가 아니라 Supabase 서버에서 실행된다.
import { createClient } from "npm:@supabase/supabase-js@2.121.0";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function reply(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });
}

const fail = (status: number, code: string, message: string) => reply(status, { code, message });

const db = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  { auth: { persistSession: false, autoRefreshToken: false } },
);

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return fail(405, "METHOD_NOT_ALLOWED", "잘못된 요청입니다.");

  try {
    // 1. 누가 요청했는지 확인
    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    const { data: auth } = token ? await db.auth.getUser(token) : { data: { user: null } };
    if (!auth.user) return fail(401, "LOGIN_REQUIRED", "로그인이 필요합니다.");

    const body = await req.json().catch(() => null);
    const paymentKey = body?.paymentKey;
    const orderId = body?.orderId;
    const amount = Number(body?.amount);
    if (typeof paymentKey !== "string" || !paymentKey || typeof orderId !== "string" || !UUID.test(orderId)) {
      return fail(400, "INVALID_REQUEST", "결제 정보가 올바르지 않습니다.");
    }

    // 2. 본인이 만든 주문인지 확인
    const { data: order, error: readError } = await db
      .from("orders")
      .select("id, product_name, quantity, amount, status, payment_key")
      .eq("id", orderId)
      .eq("user_id", auth.user.id)
      .maybeSingle();
    if (readError) throw readError;
    if (!order) return fail(404, "ORDER_NOT_FOUND", "주문을 찾을 수 없습니다.");

    const done = { product_name: order.product_name, quantity: order.quantity, amount: order.amount };

    // 새로고침 등으로 다시 불려도 두 번 결제하지 않는다.
    if (order.status === "paid") {
      return order.payment_key === paymentKey
        ? reply(200, done)
        : fail(409, "ALREADY_PAID", "이미 결제가 끝난 주문입니다.");
    }

    // 3. 금액이 바뀌지 않았는지 확인
    if (amount !== order.amount) {
      return fail(400, "AMOUNT_MISMATCH", "결제 금액이 주문 금액과 달라 결제를 중단했습니다.");
    }

    // 4. 테스트 키만 허용 (실수로 실제 결제가 되는 것을 막는다)
    const secretKey = (Deno.env.get("TOSS_SECRET_KEY") ?? "").trim();
    if (!secretKey.startsWith("test_")) {
      return fail(503, "PAYMENT_NOT_READY", "토스 테스트 키가 아직 설정되지 않았습니다.");
    }

    // 5. 토스에 승인 요청
    const response = await fetch("https://api.tosspayments.com/v1/payments/confirm", {
      method: "POST",
      headers: {
        Authorization: `Basic ${btoa(`${secretKey}:`)}`,
        "Content-Type": "application/json",
        "Idempotency-Key": order.id,
      },
      body: JSON.stringify({ paymentKey, orderId: order.id, amount: order.amount }),
      signal: AbortSignal.timeout(30_000),
    });
    const payment = await response.json();
    if (!response.ok) {
      console.error("toss confirm failed", order.id, response.status, payment.code);
      return fail(400, payment.code ?? "TOSS_ERROR", payment.message ?? "결제 승인에 실패했습니다.");
    }
    if (payment.status !== "DONE" || payment.totalAmount !== order.amount) {
      console.error("unexpected payment state", order.id, payment.status, payment.totalAmount);
      return fail(409, "NOT_COMPLETED", "결제가 아직 완료되지 않았습니다.");
    }

    // 6. 결제 완료로 기록
    const { error: writeError } = await db
      .from("orders")
      .update({
        status: "paid",
        payment_key: payment.paymentKey,
        method: payment.easyPay?.provider ?? payment.method ?? null,
        receipt_url: payment.receipt?.url ?? null,
        paid_at: payment.approvedAt ?? new Date().toISOString(),
      })
      .eq("id", order.id)
      .eq("status", "pending");
    if (writeError) throw writeError;

    return reply(200, done);
  } catch (error) {
    console.error("confirm-payment error", error);
    return fail(500, "SERVER_ERROR", "결제 확인 중 문제가 생겼습니다. 이 페이지를 새로고침해 주세요.");
  }
});
