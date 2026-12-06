# User journeys and dead ends

Tested with Playwright against `http://127.0.0.1:3000` (static site) and a
mocked `/api/*` layer that returns realistic cart/config/works data. The mock
does not create a real order or charge.

## Journey matrix

| # | Journey | Result | Evidence / notes |
|---|---|---|---|
| 1 | Gallery → open card → next card → add to cart → cart → checkout → fill form → pay button | **Pass** | Lightbox opened, title changed from «آبشار رنگی» to «آلبوم», cart received one item, checkout showed item + ۱۰۰٬۰۰۰ shipping + grand total, pay request contained customer fields. |
| 2 | Cart → checkout with empty cart | **Pass / safe stop** | Checkout summary says the cart is empty; pay stays disabled; links back to gallery/builder. |
| 3 | Gallery → product page → direct checkout (`?work=`) | **Pass** | With `/api/work` returning the product, summary showed ۱٬۷۳۶٬۰۰۰ + ۱۰۰٬۰۰۰ shipping and pay enabled. |
| 4 | Builder → draw one bead → add to cart | **Pass after fix** | First tap at 300 ms now places a bead (`#total` = ۱ دونه). Before the fix the canvas was hidden for 2.5 s and the tap was lost. |
| 5 | Builder with zero beads → add to cart | **Safe stop after fix** | CTA is dimmed, `aria-disabled="true"`, `tabindex="-1"`; no navigation to an empty cart. |
| 6 | Upload image → wait for pattern → edit → builder | **Pass** | Sample 400×400 PNG converted; `#out` visible; `#editPattern` changed from `aria-disabled=true` to `false`; advanced settings closed; crop visible only after upload. |
| 7 | Upload drop area / camera button | **Pass** | Both open a native file chooser. |
| 8 | Mobile nav open → Escape / outside click | **Pass** | `#shNav` opens (`display:flex`, `aria-expanded=true`), closes on Escape and on a click outside. |
| 9 | Blog index → open first post | **Pass** | `#postReader` becomes visible; no page errors. |
| 10 | Account/Telegram login | **Blocked** | Requires real Telegram bot credentials / account session; not safe to exercise here. |
| 11 | Real payment redirect | **Blocked** | `js/checkout.js` was verified with a mocked `/api/create-payment`; no real payment or order was created. The Worker payment logic was not touched. |

## Checkout validation evidence

Invalid submit produced:

- phone: «شماره موبایل باید ۱۱ رقم و با ۰۹ شروع بشه.»
- postal: «کدپستی باید ۱۰ رقم باشه.»
- form alert: «شماره موبایل باید شبیه 09123456789 باشه.»

After correcting phone/postal, the request body contained:

```json
{
  "cart": true,
  "customer": {
    "firstName": "سارا",
    "lastName": "احمدی",
    "phone": "09123456789",
    "province": "تهران",
    "city": "تهران",
    "postalCode": "1234567890",
    "address": "خیابان تست پلاک ۱، تهران، تهران، کدپستی 1234567890"
  },
  "provider": "zibal",
  "gift": null
}
```

The pay button is disabled immediately on submit, so double-submit is blocked.
The mock returned a controlled error and the button returned to its normal
state; no charge was attempted.

## Dead ends found and closed

1. **Builder first tap** — hidden canvas swallowed the first tap for 2.5 s.
   Fixed by showing the canvas immediately after `builder.js` runs.
2. **Builder empty CTA** — looked clickable but could only show a small message
   in `#saved`; now disabled and removed from the tab order.
3. **Upload conversion** — no visible feedback while a large photo was being
   converted; now shows a status message before the synchronous work starts.
4. **Checkout trust** — the Enamad seal and phone were only in the footer;
   now repeated next to the pay button with «پرداخت امن · ارسال با پست».

## Remaining dead ends / blocked paths

- **Real payment:** must be verified in a provider sandbox or with a small
  controlled order. The code path is UI-tested only.
- **Telegram/account:** requires real credentials; the account page is linked
  from the footer and does not block the guest checkout.
- **`/api/*` on the local static server:** returns 404 by design; the production
  Worker supplies these endpoints. This is why mocked responses were used.
