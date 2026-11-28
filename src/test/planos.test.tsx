import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { Plans } from "@/routes/planos";

const { paymentApi, getUser, rpc } = vi.hoisted(() => ({
  paymentApi: vi.fn(),
  getUser: vi.fn(),
  rpc: vi.fn(),
}));
vi.mock("@/lib/payment-api", () => ({ paymentApi }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: { getUser }, rpc } }));

const assign = vi.fn();
const replace = vi.fn();

beforeEach(() => {
  vi.resetAllMocks();
  getUser.mockResolvedValue({ data: { user: { user_metadata: {} } } });
  rpc.mockResolvedValue({ data: { role: "owner", status: "trialing", active: true } });
  vi.stubGlobal("location", { search: "", assign, replace });
});
afterEach(() => vi.unstubAllGlobals());

test("lists all three cards, switches Annual pricing and opens Stripe for the card and period clicked", async () => {
  paymentApi.mockResolvedValueOnce({ paid: false, manage: false }).mockResolvedValue({ url: "https://checkout.stripe.com/c/pay/example" });
  render(<Plans />);
  const cards = screen.getAllByRole("article");
  expect(cards.map(card => within(card).getByRole("heading").textContent)).toEqual(["Starter", "Growth", "Scale"]);
  expect(within(cards[1]!).getByText("Most popular")).toBeTruthy();
  for (const price of ["£89.99", "£179.99", "£299.99"]) expect(screen.getByText(price)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: /Annual/ }));
  for (const price of ["£928.70", "£1,857.50", "£3,095.90"]) expect(screen.getByText(price)).toBeTruthy();
  const choose = screen.getByRole<HTMLButtonElement>("button", { name: "Choose Growth plan" });
  await waitFor(() => expect(choose.disabled).toBe(false));
  fireEvent.click(choose);
  await waitFor(() => expect(assign).toHaveBeenCalledWith("https://checkout.stripe.com/c/pay/example"));
  expect(paymentApi).toHaveBeenLastCalledWith({ action: "checkout", plan: "growth", interval: "year" });
});

test("a new selection opens its own checkout with no previous-checkout option", async () => {
  paymentApi.mockResolvedValueOnce({ paid: false, manage: false }).mockResolvedValueOnce({ url: "https://checkout.stripe.com/c/pay/new" });
  render(<Plans />);
  const choose = screen.getByRole<HTMLButtonElement>("button", { name: "Choose Starter plan" });
  await waitFor(() => expect(choose.disabled).toBe(false));
  fireEvent.click(choose);
  await waitFor(() => expect(assign).toHaveBeenCalledWith("https://checkout.stripe.com/c/pay/new"));
  expect(screen.queryByText(/previous checkout/i)).toBeNull();
  expect(paymentApi).toHaveBeenLastCalledWith({ action: "checkout", plan: "starter", interval: "month" });
});

test("reports in-progress payment without offering another link", async () => {
  paymentApi.mockResolvedValueOnce({ paid: false, manage: false }).mockRejectedValueOnce(new Error("CHECKOUT_PROCESSING"));
  render(<Plans />);
  const choose = screen.getByRole<HTMLButtonElement>("button", { name: "Choose Scale plan" });
  await waitFor(() => expect(choose.disabled).toBe(false));
  fireEvent.click(choose);
  expect((await screen.findByRole("alert")).textContent).toMatch(/payment is being confirmed/);
  expect(screen.queryByText(/previous checkout/i)).toBeNull();
  expect(assign).not.toHaveBeenCalled();
});

test("preserves the login redirect and selected-plan query for signed-out visitors", async () => {
  vi.stubGlobal("location", { search: "?plan=growth&interval=year", assign, replace });
  getUser.mockResolvedValue({ data: { user: null } });
  render(<Plans />);
  await waitFor(() => expect(replace).toHaveBeenCalledWith("/admin/login?next=" + encodeURIComponent("/planos?plan=growth&interval=year")));
  expect(paymentApi).not.toHaveBeenCalled();
});


test("a legacy active entitlement does not end payment confirmation or show the Stripe Portal", async () => {
  vi.stubGlobal("location", { search: "?checkout=returned", assign, replace });
  rpc.mockResolvedValue({ data: { role: "owner", status: "active", active: true } });
  paymentApi.mockResolvedValue({ paid: false, manage: false });
  render(<Plans />);
  expect((await screen.findByRole("status")).textContent).toMatch(/Waiting for payment confirmation/);
  await waitFor(() => expect(paymentApi).toHaveBeenCalledWith({ action: "saas-billing-status" }));
  expect(screen.getByRole("button", { name: "Choose Scale plan" })).toBeTruthy();
  expect(screen.queryByText(/paid CleanMa subscription is active/)).toBeNull();
});

test("only a verified Stripe paid period confirms payment and allows the management label", async () => {
  vi.stubGlobal("location", { search: "?checkout=returned", assign, replace });
  paymentApi.mockResolvedValue({ paid: true, manage: true });
  render(<Plans />);
  expect(await screen.findByText(/paid CleanMa subscription is active/)).toBeTruthy();
  expect(screen.getByRole("button", { name: "Manage Stripe billing from Scale plan" })).toBeTruthy();
});
