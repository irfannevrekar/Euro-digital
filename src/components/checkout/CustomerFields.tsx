import type { InputHTMLAttributes } from "react";
import { customerLimits, type Customer, type CustomerErrors } from "../../utils/checkoutCustomer";

type FieldName = keyof Customer;

type CustomerFieldsProps = {
  customer: Customer;
  errors: CustomerErrors;
  /** Good news under a field: who referred the customer, the coupon that was applied. */
  notes?: CustomerErrors;
  onChange: (name: FieldName, value: string) => void;
  onBlur: (name: FieldName) => void;
};

function CustomerFields({ customer, errors, notes, onChange, onBlur }: CustomerFieldsProps) {
  const field = (name: FieldName, label: string, input: InputHTMLAttributes<HTMLInputElement>) => {
    const error = errors[name];
    const note = error ? undefined : notes?.[name];

    return (
      <div className="min-w-0">
        <label htmlFor={name} className="mb-1.5 block text-sm font-semibold text-slate-900">
          {label}
          {!input.required && <span className="text-sm font-normal text-slate-500 max-[420px]:block"> (optional)</span>}
        </label>
        <input
          type="text"
          {...input}
          id={name}
          name={name}
          value={customer[name]}
          maxLength={customerLimits[name]}
          onChange={(event) => onChange(name, event.target.value)}
          onBlur={() => onBlur(name)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${name}-error` : note ? `${name}-note` : undefined}
          className="w-full scroll-mt-32 rounded-xl border-[1.5px] border-slate-400 bg-white px-3.5 py-3 text-base text-slate-900 transition placeholder:text-slate-500 outline-none! focus:border-cyan-700 focus:ring-[3px] focus:ring-cyan-400/25 aria-invalid:border-red-700"
        />
        {error && <p id={`${name}-error`} className="mt-1.5 text-[0.8125rem] font-medium text-red-700">{error}</p>}
        {note && <p id={`${name}-note`} role="status" className="mt-1.5 text-[0.8125rem] font-medium text-green-700">{note}</p>}
      </div>
    );
  };

  return (
    <div className="mt-3 grid min-w-0 gap-[1.125rem]">
      {field("email", "Email", { type: "email", autoComplete: "email", required: true })}
      {field("fullName", "Full name", { autoComplete: "name", required: true })}
      {field("company", "Company", { autoComplete: "organization" })}
      {field("phone", "Mobile number", { type: "tel", autoComplete: "tel", required: true, placeholder: "+971 50 123 4567" })}
      <div className="grid grid-cols-2 items-start gap-4 border-t border-slate-200 pt-[1.125rem]">
        {field("referralCode", "Referral code", { autoComplete: "off" })}
        {field("couponCode", "Coupon code", { autoComplete: "off" })}
      </div>
    </div>
  );
}

export default CustomerFields;
