/**
 * The Stripe payment links behind the service plans (AI Startup, Avatars, ED-CRM and the rest).
 *
 * A payment link cannot carry who referred the customer or a checked coupon. So the popup's
 * payment is opened here instead, as a payment page with the link's own prices and settings:
 * the customer pays exactly what the link would have charged, for the same Stripe products.
 */
import { stripe } from "./_stripe.js";

export type PaymentLink = {
  id: string;
  url: string;
  automatic_tax?: { enabled?: boolean } | null;
  billing_address_collection?: "auto" | "required" | null;
  phone_number_collection?: { enabled?: boolean } | null;
  tax_id_collection?: { enabled?: boolean } | null;
  customer_creation?: "always" | "if_required" | null;
  invoice_creation?: { enabled?: boolean } | null;
  payment_method_types?: string[] | null;
  subscription_data?: { trial_period_days?: number | null } | null;
  after_completion?: { type?: string; redirect?: { url?: string } | null } | null;
};

export type LinkItem = {
  description: string | null;
  quantity: number | null;
  price: { id: string; currency: string; unit_amount: number | null; recurring: object | null } | null;
};

type List<T> = { data: T[]; has_more: boolean };

const KEEP_MS = 10 * 60_000;
let links: { at: number; byUrl: Map<string, PaymentLink> } | undefined;
const items = new Map<string, { at: number; list: LinkItem[] }>();

/** The account's active payment links, by their address. Asked from Stripe every ten minutes at most. */
async function activeLinks() {
  if (links && Date.now() - links.at < KEEP_MS) return links.byUrl;

  const byUrl = new Map<string, PaymentLink>();
  let after: string | undefined;
  for (let page = 0; page < 10; page++) {
    const { data, has_more } = await stripe<List<PaymentLink>>("GET", "payment_links", { active: true, limit: 100, starting_after: after });
    for (const link of data) byUrl.set(link.url, link);
    if (!has_more || !data.length) break;
    after = data[data.length - 1].id;
  }
  links = { at: Date.now(), byUrl };
  return byUrl;
}

/** A payment link and what it sells. Throws when Stripe does not have it, or it sells nothing usable. */
export async function findLink(url: string): Promise<{ link: PaymentLink; items: LinkItem[] }> {
  const link = (await activeLinks()).get(url);
  if (!link) throw new Error(`No active payment link ${url} in this Stripe account`);

  let kept = items.get(link.id);
  if (!kept || Date.now() - kept.at >= KEEP_MS) {
    const { data } = await stripe<List<LinkItem>>("GET", `payment_links/${link.id}/line_items`, { limit: 100 });
    kept = { at: Date.now(), list: data };
    items.set(link.id, kept);
  }
  if (!kept.list.length || kept.list.some((item) => !item.price?.id)) throw new Error(`Payment link ${url} has no usable prices`);
  return { link, items: kept.list };
}
