"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import type { CourseDetail } from "@/lib/api";
import { api, tokenStore } from "@/lib/client-api";

interface Order {
  order_no: string;
  amount_cents: number;
  pay_payload: { mode?: string; redirect_url?: string };
}

function Checkout() {
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();
  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [order, setOrder] = useState<Order | null>(null);
  const [channel, setChannel] = useState("wechat");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!tokenStore.get()) {
      router.replace(`/login?next=${encodeURIComponent(`/checkout/${slug}`)}`);
      return;
    }
    let active = true;
    api<CourseDetail>(`/courses/${encodeURIComponent(slug)}`)
      .then((data) => { if (active) setCourse(data); })
      .catch((e) => { if (active) setError(e.message); });
    return () => { active = false; };
  }, [slug, router]);

  async function createOrder() {
    if (!course) return;
    setBusy(true); setError("");
    try {
      setOrder(await api<Order>("/payments/orders", {
        method: "POST", body: JSON.stringify({ course_id: course.id, channel }),
      }));
    } catch (e) { setError(e instanceof Error ? e.message : "订单创建失败，请重试"); }
    finally { setBusy(false); }
  }

  async function confirmSandbox() {
    if (!order) return;
    setBusy(true); setError("");
    try {
      await api("/payments/mock/pay", { method: "POST", body: JSON.stringify({ order_no: order.order_no }) });
      const status = await api<{ status: string }>(`/payments/orders/${order.order_no}`);
      if (status.status !== "paid") throw new Error("订单尚未支付，请稍后重试");
      router.replace(`/learn/${slug}`);
    } catch (e) { setError(e instanceof Error ? e.message : "支付确认失败"); }
    finally { setBusy(false); }
  }

  return (
    <section className="container" style={{ maxWidth: 640, padding: "56px 24px" }}>
      <Link href={`/courses/${slug}`} className="see-all">← 返回课程</Link>
      <div className="panel" style={{ marginTop: 24 }}>
        <h1>确认课程订单</h1>
        {!course && !error && <p role="status">加载课程中…</p>}
        {course && <>
          <h2 style={{ marginTop: 24 }}>{course.title}</h2>
          <p style={{ color: "var(--text-dim)", margin: "12px 0" }}>{course.subtitle}</p>
          <p className="buy-price">¥{((order?.amount_cents ?? course.price_cents) / 100).toFixed(2)}</p>
          {!order ? <>
            <label className="field" style={{ marginTop: 24 }}>
              <span>支付方式</span>
              <select value={channel} onChange={(e) => setChannel(e.target.value)} disabled={busy}>
                <option value="wechat">微信支付</option><option value="alipay">支付宝</option>
              </select>
            </label>
            <button className="btn btn-primary" onClick={createOrder} disabled={busy}>{busy ? "创建中…" : "创建订单"}</button>
          </> : <>
            <p style={{ margin: "16px 0", overflowWrap: "anywhere" }}>订单号：{order.order_no}</p>
            {order.pay_payload.mode === "mock" ? <>
              <p style={{ color: "var(--text-dim)", marginBottom: 16 }}>当前为开发沙箱，不会实际扣款。确认后将开通该课程的学习权限。</p>
              <button className="btn btn-primary" onClick={confirmSandbox} disabled={busy}>{busy ? "确认中…" : "模拟支付并开始学习"}</button>
            </> : <p>请按支付服务提供的指引完成支付。</p>}
          </>}
        </>}
        {error && <p className="form-error" role="alert">{error}</p>}
      </div>
    </section>
  );
}

export default function CheckoutPage() {
  return <Suspense fallback={<p className="empty-hint">加载中…</p>}><Checkout /></Suspense>;
}
