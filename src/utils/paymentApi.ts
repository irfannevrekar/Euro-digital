export class PaymentRequestError extends Error {
  /** The field the problem is about, if there is one. */
  field?: string;
  /** Left out when the payment service could not be reached at all. */
  status?: number;
}

/**
 * Sends something to api/payment. Every problem comes back as a message the customer can read.
 *
 * A request that gets no answer (a weak or dropped connection) is sent once more before the
 * customer is told. That is safe: a code look-up changes nothing, and an order carries its own
 * number, so it is opened once however often it is sent.
 */
export async function postPayment<T>(path: string, body: unknown): Promise<T> {
  let response: Response | undefined;
  let result: (T & { error?: string; field?: string }) | undefined;

  for (let attempt = 0; attempt < 2 && !result; attempt++) {
    try {
      response = await fetch(`/api/payment/${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(20_000),
      });
      result = await response.json();
    } catch {
      // No answer, or not the service's own: tried again, then reported below.
    }
  }
  if (!response || !result) {
    throw new PaymentRequestError("We couldn't reach the payment service. Nothing was charged. Please check your connection and try again.");
  }

  if (!response.ok) {
    const error = new PaymentRequestError(result.error ?? "Something went wrong. Nothing was charged. Please try again.");
    error.field = result.field;
    error.status = response.status;
    throw error;
  }
  return result;
}

/** Goes with every try to pay from one page, so that an order is only ever opened once. */
export const newOrderId = () => `${Date.now()}-${Math.random().toString(36).slice(2)}`;
