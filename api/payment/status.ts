import { endpoint, PaymentError, stripe } from "./_stripe.js";

type Session = {
  payment_status: "paid" | "unpaid" | "no_payment_required";
  amount_total: number;
  currency: string | null;
  client_reference_id: string | null;
};

/** Asks Stripe whether a payment really went through; the page address alone proves nothing. */
export default endpoint("GET", async (request) => {
  const id = request.query?.session_id;

  if (typeof id !== "string" || !/^cs_\w{10,200}$/.test(id)) {
    throw new PaymentError(400, "This payment link isn't valid.");
  }

  const session = await stripe<Session>("GET", `checkout/sessions/${id}`);
  return {
    paid: session.payment_status !== "unpaid",
    total: session.amount_total,
    currency: session.currency,
    reference: session.client_reference_id,
  };
});
