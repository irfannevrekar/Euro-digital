import { CircleCheck, Clock } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { formatCents } from "../../utils/industryQuote";

type Result = { paid: boolean; total: number; reference: string | null };

const linkClass = "inline-flex min-h-11 items-center rounded-xl border-[1.5px] border-slate-200 bg-white px-5 py-3 font-semibold text-slate-900 hover:border-slate-400";

/** Shown when Stripe sends the customer back; the payment is confirmed with Stripe first. */
function PaymentResult({ sessionId, industryTitle }: { sessionId: string; industryTitle: string }) {
  const [result, setResult] = useState<Result | "checking" | "unknown">("checking");

  useEffect(() => {
    let current = true;
    fetch(`/api/payment/status?session_id=${encodeURIComponent(sessionId)}`)
      .then((response) => (response.ok ? (response.json() as Promise<Result>) : Promise.reject(new Error("Not confirmed"))))
      .then(
        (answer) => current && setResult(answer),
        () => current && setResult("unknown"),
      );
    return () => {
      current = false;
    };
  }, [sessionId]);

  const paid = typeof result === "object" && result.paid;
  const heading = paid ? "Payment received" : result === "checking" ? "Checking your payment…" : "We couldn't confirm your payment yet";

  return (
    <div role="status" className="mx-auto max-w-[46rem] rounded-3xl border border-slate-200 bg-white p-6 text-center shadow-[0_1px_3px_rgba(0,0,0,0.06)] md:p-8">
      <span className={`mb-4 inline-flex h-16 w-16 items-center justify-center rounded-full ${paid ? "bg-green-100 text-green-700" : "bg-slate-100 text-slate-600"}`}>
        {paid ? <CircleCheck className="h-8 w-8" aria-hidden="true" /> : <Clock className="h-8 w-8" aria-hidden="true" />}
      </span>
      <h2 className="mb-2 text-3xl font-bold text-slate-900">{heading}</h2>
      <p className="leading-relaxed text-slate-700">{industryTitle} AI solutions</p>

      {paid && (
        <>
          <p className="my-4 leading-relaxed text-slate-700">
            <span className="inline-block rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 font-bold text-slate-900">
              {result.reference && `Order ${result.reference} · `}
              {formatCents(result.total)}
            </span>
          </p>
          <p className="leading-relaxed text-slate-700">
            Thank you. Our team will contact you within one business day to start the discovery call.
          </p>
        </>
      )}
      {!paid && result !== "checking" && (
        <p className="mt-2 leading-relaxed text-slate-700">
          Please don&apos;t pay again. Contact our team and we&apos;ll check it for you.
        </p>
      )}

      {result !== "checking" && (
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link to="/services/industry-specific" className={linkClass}>Back to all industries</Link>
          <Link to="/contact" className={linkClass}>Contact our team</Link>
        </div>
      )}
    </div>
  );
}

export default PaymentResult;
