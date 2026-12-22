export type Customer = {
  email: string;
  fullName: string;
  company: string;
  phone: string;
  referralCode: string;
  couponCode: string;
};

export type CustomerErrors = Partial<Record<keyof Customer, string>>;

export const customerLimits: Record<keyof Customer, number> = {
  email: 254,
  fullName: 100,
  company: 120,
  phone: 25,
  referralCode: 40,
  couponCode: 40,
};

const isCode = (value: string) => value === "" || /^[\w-]+$/.test(value);

/** Checked in the browser for quick feedback, and again on the server. */
export function findCustomerErrors(customer: Customer): CustomerErrors {
  const digits = customer.phone.replace(/\D/g, "").length;
  const errors: CustomerErrors = {};

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(customer.email)) errors.email = "Enter a valid email address.";
  if (customer.fullName.length < 2) errors.fullName = "Enter your full name.";
  if (digits < 7 || digits > 15 || !/^[\d\s()+.-]+$/.test(customer.phone)) {
    errors.phone = "Enter a mobile number with country code.";
  }
  if (!isCode(customer.referralCode)) errors.referralCode = "Use only letters, numbers and dashes.";
  if (!isCode(customer.couponCode)) errors.couponCode = "Use only letters, numbers and dashes.";

  return errors;
}
