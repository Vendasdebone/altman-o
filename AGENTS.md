<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules
- Stock quantities change only by inserting `stock_movements` rows; a DB trigger applies them and blocks negative stock, so every change is audited.
- Staff access is checked with `is_staff()`/`has_role()` against `user_roles`; the first account to sign up becomes admin.
- Product photos live in a private storage bucket and are served through no-store image handlers that revalidate public visibility or authenticated staff membership on every request.
- Orders are created only through the `place_order()` DB function (prices read from the DB, stock taken as `sale` movements) and change status only through `set_order_status()` (cancel inserts `return` movements), so totals can't be forged and stock stays audited.
- Public catalog reads go through server functions in `src/lib/store.functions.ts` using a publishable-key client, so store pages render on the server with signed photo URLs.
- The cart lives in localStorage as variant ids + quantities only; prices and stock are re-read live, so a stale cart never shows old prices.
- Team access changes go only through the admin-only `admin_set_role()` DB function (refuses removing the last admin or yourself), and customer/team lists come from `staff_list_customers()`/`admin_list_team()`, so the browser never reads `auth.users` directly.
- Sales figures count only orders in paid-or-later statuses; the rule lives in `src/lib/reports.ts` and is reused by every report and the dashboard.
- Coupon rules live only in the `resolve_coupon()` DB function, used by both the checkout preview (`check_coupon()`) and `place_order()`, so the discount can't be forged; cancelling an order gives the coupon use back.
- Store-wide settings live in the single `store_settings` row (public read, admin-only update); shipping is computed only by the `shipping_quote()` DB function, used by checkout and `place_order()`, and staff override it per order with `set_order_shipping()`.
- Pix payments are static BR Codes built client-side in `src/lib/pix.ts` from the store's own key and the order total; staff confirm receipt manually by marking the order paid.
- Expired pending orders use the same `set_order_status()` cancellation path; the hourly internal job is opt-in through store settings, so stock and coupon returns remain atomic and audited.
- Every content leaf owns page metadata; private admin routes use `pageHead()` to supply unique noindex titles without duplicating metadata declarations.
- Public settings reads use the explicit `public_store_settings()` field allowlist; direct settings reads are staff-only so future internal fields stay private.
- Catalog image URLs identify image rows, never storage bearer URLs; staff image fetches send a verified bearer header and never place credentials in URLs.
- Role-check functions permit self checks and authorized team lookups only; anonymous execution is revoked to prevent role enumeration without changing assigned roles.
- Orders grant direct updates only for tracking codes; all financial and status changes use audited database functions.
- Spreadsheet exports prefix formula-like text before quoting cells, without changing stored customer data.
- Catalog URL validation and price/availability/promotion filtering share `src/lib/catalog.ts`; effective sale prices and live stock determine matches consistently.
- Product creation/deletion and monetary-field changes are admin-only; a database trigger protects price updates while staff retain operational editing.
- Coupon writes are admin-only and staff retain read access; checkout and cancellation still use the existing audited functions.
- Staff cannot adjust shipping or advance their own orders; customer cancellation of their pending order and system expiry remain permitted.
- Manual Pix confirmation goes through `confirm_order_pix()` with bank reference, matching amount, receipt time and server-derived actor; immutable staff-readable records precede the audited status change and do not claim automatic bank verification.
- Account password changes revalidate identity and the current password through Auth before updating it; validation is shared with focused tests, and credentials never leave component state.
- Checkout sends a stable per-attempt UUID plus accepted total/shipping mode; retry keys persist in sessionStorage, and missing items or unresolved quotes block submission.
- Customer Pix uses only the order's saved receiver/deadline; zero totals never generate codes. Admin resolutions use `record_order_resolution`, and status choices share `statusTransitions`.
