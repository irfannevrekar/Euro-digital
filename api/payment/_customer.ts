import { customerLimits, findCustomerErrors, type Customer } from "../../src/utils/checkoutCustomer.js";
import { PaymentError } from "./_stripe.js";

/** The customer's details as typed, trimmed and cut to length. Refuses the first one that is wrong. */
export function readCustomer(value: unknown) {
  const source = (value ?? {}) as Record<string, unknown>;
  const customer = Object.fromEntries(
    Object.entries(customerLimits).map(([name, limit]) => [name, String(source[name] ?? "").trim().slice(0, limit)]),
  ) as Customer;
  const [problem] = Object.entries(findCustomerErrors(customer));

  if (problem) throw new PaymentError(422, problem[1], problem[0]);
  return customer;
}
