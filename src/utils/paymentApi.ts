export class PaymentRequestError extends Error {
  /** The field the problem is about, if there is one. */
  field?: string;
}

/** Sends something to api/payment. Every problem comes back as a message the customer can read. */
export async function postPayment<T>(path: string, body: unknown): Promise<T> {
  let response: Response;
  let result: T & { error?: string; field?: string };

  try {
    response = await fetch(`/api/payment/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(30_000),
    });
    result = await response.json();
  } catch {
    throw new PaymentRequestError("We couldn't reach the payment service. Nothing was charged. Please try again.");
  }

  if (!response.ok) {
    const error = new PaymentRequestError(result.error ?? "Something went wrong. Nothing was charged. Please try again.");
    error.field = result.field;
    throw error;
  }
  return result;
}

/** Goes with every try to pay from one page, so that an order is only ever opened once. */
export const newOrderId = () => `${Date.now()}-${Math.random().toString(36).slice(2)}`;
