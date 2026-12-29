import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { CircleCheck, Clock } from "lucide-react";

type Result = { paid: boolean; total: number; currency: string | null; reference: string | null };

const noUpdates = () => () => undefined;

const amount = ({ total, currency }: Result) =>
  `${(currency ?? "usd").toUpperCase()} ${(total / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Shown when Stripe sends a customer back after paying for a service plan (the page address
    ends in ?paid=…). The payment is confirmed with Stripe first; the address alone proves nothing. */
function PaymentReturn() {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const dialogRef = useRef<HTMLDialogElement>(null);
  // The ready-made page has no "?…" part, so it is read only once the page is live.
  const isLive = useSyncExternalStore(noUpdates, () => true, () => false);
  const typed = isLive ? new URLSearchParams(search).get("paid") : null;
  const sessionId = typed && /^cs_\w{10,200}$/.test(typed) ? typed : undefined;
  /** Stripe's answer, kept with the payment it is about. */
  const [answer, setAnswer] = useState<{ id: string; result: Result | "unknown" }>();
  const result = answer && answer.id === sessionId ? answer.result : "checking";

  useEffect(() => {
    if (!sessionId) return;
    let current = true;
    dialogRef.current?.showModal();
    fetch(`/api/payment/status?session_id=${encodeURIComponent(sessionId)}`)
      .then((response) => (response.ok ? (response.json() as Promise<Result>) : Promise.reject(new Error("Not confirmed"))))
      .then(
        (found) => current && setAnswer({ id: sessionId, result: found }),
        () => current && setAnswer({ id: sessionId, result: "unknown" }),
      );
    return () => {
      current = false;
    };
  }, [sessionId]);

  if (!sessionId) return null;

  const paid = typeof result === "object" && result.paid;
  const heading = paid ? "Payment received" : result === "checking" ? "Checking your payment…" : "We couldn't confirm your payment yet";
  // Closing drops the "?paid=…" part, so the note does not come back on reload.
  const close = () => navigate(pathname, { replace: true });

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="payment-return-title"
      onClose={close}
      className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-[1.25rem] bg-white p-6 text-center text-slate-900 shadow-[0_24px_64px_rgba(11,21,56,0.28),0_2px_8px_rgba(11,21,56,0.12)] backdrop:bg-[#0b1538]/55 sm:p-8"
    >
      <div role="status">
        <span className={`mb-4 inline-flex h-16 w-16 items-center justify-center rounded-full ${paid ? "bg-green-100 text-green-700" : "bg-slate-100 text-slate-600"}`}>
          {paid ? <CircleCheck className="h-8 w-8" aria-hidden="true" /> : <Clock className="h-8 w-8" aria-hidden="true" />}
        </span>
        <h2 id="payment-return-title" className="mb-2 text-2xl font-bold text-[var(--primary-navy-dark)]">{heading}</h2>

        {paid && (
          <>
            <p className="my-4 leading-relaxed text-slate-700">
              <span className="inline-block rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 font-bold text-slate-900">
                {result.reference && `Order ${result.reference} · `}
                {amount(result)}
              </span>
            </p>
            <p className="leading-relaxed text-slate-700">Thank you. Our team will contact you within one business day to get you started.</p>
          </>
        )}
        {!paid && result !== "checking" && (
          <p className="mt-2 leading-relaxed text-slate-700">
            Please don&apos;t pay again. Contact our team and we&apos;ll check it for you.
          </p>
        )}
      </div>

      {result !== "checking" && (
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button type="button" onClick={() => dialogRef.current?.close()} className="inline-flex min-h-11 cursor-pointer items-center rounded-xl bg-[var(--primary-cyan)] px-5 py-3 font-bold text-slate-950">
            Close
          </button>
          <Link to="/contact" className="inline-flex min-h-11 items-center rounded-xl border-[1.5px] border-slate-200 bg-white px-5 py-3 font-semibold text-slate-900 hover:border-slate-400">
            Contact our team
          </Link>
        </div>
      )}
    </dialog>
  );
}

export default PaymentReturn;
