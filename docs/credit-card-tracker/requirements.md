# Credit Card Tracker — Requirements (draft for review)

Second app in Personal Assistant. It answers one question per card and per year: **are the benefits and rewards worth more than the annual fee?**

Wireframe: [wireframe.html](wireframe.html). Open it in a browser. Use the buttons at the top to switch screens and to preview the phone layout.

---

## 1. Navigation & pages

| Route | Page |
|---|---|
| `/cards` | **Cards list** with a year picker. Shows totals for the year and one row per card. |
| `/cards/[cardId]?year=2026` | **Card detail** for one year. Has a summary strip and four sections: Fees, Benefits, Cash/Points Back, Offers. |

- The sidebar gets a new entry, **Credit Cards** (lucide `CreditCard` icon), below Packing Lists.
- The app follows the existing conventions: dark theme tokens, mobile layout (stacked rows below `md`/`lg`), `reveal-on-hover` row actions, and the request/API pattern in CLAUDE.md.

## 2. Cards

- Each user can add any number of cards. A card has:
  - **Name** (required)
  - **Issuer**
  - **Last 4 digits** (optional, display only). Full card numbers, CVVs and expiry dates are never stored.
  - **Rewards currency name** (e.g. "Rewards points"), used when the card earns points
  - **Point value** in cents per point (e.g. `1.5`). This converts points to their cash equivalent. *(See open question Q2.)*
  - **Notes**
- Only the owner can edit card details or delete a card. Deleting a card removes all its years and asks for confirmation first, using the existing `ConfirmDialog`.
- **Cards list:**
  - Default sort: owned cards first by name, then cards shared with you.
  - Each row shows the selected year's net fee, total value, **net value** (green if positive, red if negative), plus a benefits-used meter ("$710 of $800 benefits used · $50 left") for cards with benefits.
  - If a card has no data for the selected year, its row shows "No 2026 data" and a link to start that year.
  - The **totals strip** sums only *your own* cards. Shared cards are shown but not counted. *(See Q4.)*

## 3. Years

- All data below the card level belongs to a **card-year**, which is a calendar year (Jan–Dec). *(See Q1.)*
- The card detail page shows the existing years as tabs (e.g. `2025 | 2026`) plus a **"+ Start 2027"** button for the year after the latest one. A user can also start any missing year from a picker.
- **Starting a new year** copies from the most recent earlier year:

  | Copied | Reset / not copied |
  |---|---|
  | Fee and discount rows (description, type, amount) | — |
  | Benefits (name, frequency, amount per period) | All usage set to $0 |
  | Cash/Points Back categories (name, rate, cash or points) | Spend set to $0 |
  | Point value | — |
  | — | **Offers are not copied** |

- A confirmation dialog lists what will be copied before the year is created.
- If the card has no earlier year, the new year starts empty.
- A user can delete a year (owner only, with confirmation).

## 4. Sections (per card, per year)

### 4.1 Fees
- **Rows:** description, type (**Fee** or **Discount**) and amount. Examples: "Annual fee $695", "Retention offer −$200", "Authorized user fee $195".
- **Net annual fee** = sum of Fees − sum of Discounts.

### 4.2 Benefits
- **Rows:** name, frequency and amount per period. Frequency is one of:
  - **Monthly** (12 periods)
  - **Quarterly** (4)
  - **Semi-annual** (2: Jan–Jun and Jul–Dec)
  - **Annual** (1)
- **Usage is tracked per period.** Each period is a cell (Jan…Dec, Q1…Q4, H1/H2, Year). Clicking a cell records the dollar amount used, from $0 up to the period amount. A "Mark fully used" shortcut is available.
- **Cell states:**
  - Fully used: green
  - Partly used: yellow
  - Past and unused: red, counted as missed
  - Current period: blue outline
  - Future: gray
- **Per benefit, for the year:**
  - **Available** = amount × number of periods
  - **Used** = sum of the amounts recorded
  - **Missed** = unused amounts from periods that have already ended (that money expired)
  - **Left this year** = Available − Used − Missed. This is the money from the current and future periods that can still be claimed.
  - For a past year, Left is $0. For a future year, nothing is missed yet.
- The section totals show Available, Used, Left and Missed.
- **Only Used counts toward the card's value.** The full face value of a benefit is not counted.

### 4.3 Cash/Points Back
- **Rows:** spend category (e.g. "Airfare"), rate, reward type (**Points** or **Cash**) and the year's **spend** in dollars.
  - A Points rate means "×" (5 means 5 points per $1).
  - A Cash rate means "%" (5 means 5% back).
- **Earned:**
  - Points rows earn spend × rate, in points.
  - Cash rows earn spend × rate ÷ 100, in dollars.
- **Cash value:**
  - Points rows are worth points × point value ÷ 100.
  - Cash rows are worth the cash earned.
- The section header shows the card's point value (editable). The section totals show total spend, total points, and total cash value.
- Spend is entered as one running total per category per year, which the user updates as often as they like. *(See Q3.)*

### 4.4 Offers
- **Rows:**
  - description (e.g. "Spend $500 at a home store, get $50 back")
  - reward type (**Cash** or **Points**)
  - reward amount
  - status (**Active**, **Earned** or **Expired**)
  - expiry date (optional)
- Only **Earned** offers count toward value. Points offers are converted using the point value.
- Offers are never copied into a new year.

## 5. Value summary (per card-year)

A summary strip sits at the top of the card detail page. The cards list rows use the same numbers.

| Metric | Formula |
|---|---|
| Net annual fee | Fees − Discounts |
| Benefits used | Σ Used across all benefits |
| Cash/points back | Σ cash value across all categories |
| Offers earned | Σ cash value of Earned offers |
| **Total value** | Benefits used + Cash/points back + Offers earned |
| **Net value** | Total value − Net annual fee |

The strip also shows **"Benefits left: $X"** as a reminder of unclaimed money.

## 6. Sharing (per card)

- The owner shares a card with registered users by email, using the same dialog style as packing lists. **Public links are not supported** because this is financial data.
- Each share has a permission. *(See Q5.)*
  - **Can view:** read-only access to every year of the card.
  - **Can edit:** can record benefit usage, update spend, and add or edit rows and offers. Cannot delete the card, delete years, change sharing or edit card details.
- Shared cards appear in the recipient's cards list with the purple `Users` icon and "Shared by <owner>", the same as shared packing lists.
- Removing a share takes effect immediately.

## 7. Data model (proposed)

```
CreditCard      id, userId, name, issuer?, last4?, rewardCurrency (CASH | POINTS | MILES), notes?, timestamps
CreditCardShare id, cardId, userId, permission (VIEW | EDIT), createdAt      @@unique([cardId, userId])
CardYear        id, cardId, year (Int), pointValueCents?                     @@unique([cardId, year])
CardFee         id, cardYearId, description, type (FEE | DISCOUNT), amount (Decimal), sortOrder
CardBenefit     id, cardYearId, name, frequency (MONTHLY | QUARTERLY | SEMIANNUAL | ANNUAL), amountPerPeriod (Decimal), sortOrder
BenefitUsage    id, benefitId, period (Int: 1–12 / 1–4 / 1–2 / 1), amountUsed (Decimal)   @@unique([benefitId, period])
CardEarnRate    id, cardYearId, category, rate (Decimal), rewardType (CASH | POINTS), spend (Decimal), sortOrder
CardOffer       id, cardYearId, description, rewardType (CASH | POINTS), amount (Decimal), status (ACTIVE | EARNED | EXPIRED), expiresAt?, sortOrder
```

- Money is stored as `Decimal(10,2)` and points as `Decimal`, to avoid float rounding.
- All children cascade-delete with their card or year.
- The ownership check becomes: owner **or** a share row. The share row must have `EDIT` permission for write routes.
- One new hand-written migration folder.

## 8. Out of scope for v1

- Importing statements or transactions, or connecting bank accounts
- Reminders or notifications for benefits that are expiring
- Valuing benefits below face value (e.g. counting a $15 credit as $10)
- Tracking spend month by month (a running yearly total only)
- Card-member-year (anniversary) periods

## 9. Decisions (confirmed)

1. Years are calendar years (Jan–Dec).
2. Point value is stored per card-year and copied into each new year.
3. Spend is one running total per category per year. **Spend and Earned are both editable**: editing one recalculates the other from the rate.
4. Totals count only your own cards. Shared cards are listed in a separate "Shared with me" section below your cards.
5. Each share is either "Can view" or "Can edit".
