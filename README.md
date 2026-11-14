# PaaniLink – Water Tanker Booking & Dispatch (Frontend, Mid Evaluation)

HTML5 + Bootstrap 5.3 + vanilla JS. All data is loaded with **Fetch** from a mock API (`data/*.json`); writes are persisted in `localStorage` so the full workflow works without a backend. In phase 2 only `API` in `js/app.js` is replaced with real endpoints.

## Run
`fetch()` does not work from `file://`, so serve the folder:
```
python -m http.server 8000      # then open http://localhost:8000
```
(or VS Code “Live Server”). Bootstrap and icons load from the jsDelivr CDN, so internet is needed. **Reset demo data** link is in every page footer.

## Demo accounts (password `Pass@123` for all)
| Role | Email | Scope |
|---|---|---|
| Customer (approved household) | ayesha@demo.pk | zone 1, at the 2-open-booking limit |
| Customer (commercial only) | bilal@demo.pk | zone 1 |
| Customer (hospital, approved) | hospital@demo.pk | zone 2 |
| Customer (subsidy pending) | hamza@demo.pk | zone 2 |
| Zone Officer | officer1@demo.pk / officer2@demo.pk | zone 1 / zone 2 |
| Hydrant Operator | operator1@demo.pk … operator3@demo.pk | hydrant 1 … 3 |
| Driver | driver1@demo.pk … driver5@demo.pk | own trips only |
| Administrator | admin@demo.pk | whole city |

## Pages
`index` (landing, live stats and tariff) · `login` · `register` · `customer` · `officer` · `operator` · `driver` (mobile-first) · `admin`

```
css/style.css   theme, responsive tables, stepper, driver cards, dark mode
js/app.js       Config, mock API, auth, business rules, modal/toast/validate/table helpers
js/<page>.js    one file per page: fetch → state → render → events
data/*.json     mock API: users zones hydrants tankers bookings applications rates
```

## Booking life-cycle
```mermaid
stateDiagram-v2
  [*] --> Approved: commercial (no approval)
  [*] --> PendingApproval: subsidised
  PendingApproval --> Approved: officer approves
  PendingApproval --> Rejected: officer rejects (reason)
  PendingApproval --> Cancelled: customer
  Approved --> Cancelled: customer
  Approved --> Assigned: operator (tanker + driver)
  Assigned --> Approved: tanker marked unavailable
  Assigned --> Filled: operator
  Filled --> Dispatched: operator (tanker left)
  Dispatched --> Arrived: driver
  Arrived --> Delivered: driver
  Dispatched --> Failed: driver (reason)
  Arrived --> Failed: driver (reason)
  Delivered --> Confirmed: customer
  Delivered --> Disputed: customer
  Failed --> Disputed: customer
  Disputed --> Resolved: officer
```

## Use case diagram
```mermaid
flowchart LR
  C([Customer]) --- U1(Register / login)
  C --- U2(Book tanker)
  C --- U3(Cancel booking)
  C --- U4(Track trip, view tanker)
  C --- U5(Confirm or dispute delivery)
  C --- U6(View history and pay bills)
  C --- U7(Apply for subsidy)
  O([Zone Officer]) --- V1(Verify subsidy applications)
  O --- V2(Approve / reject subsidised bookings)
  O --- V3(Resolve disputes)
  O --- V4(View zone bookings read-only)
  P([Hydrant Operator]) --- W1(View approved bookings)
  P --- W2(Assign tanker and driver)
  P --- W3(Record filled / left)
  P --- W4(Mark tanker or hydrant unavailable)
  D([Driver]) --- X1(View own trips)
  D --- X2(Arrived / Delivered / Failed + reason)
  A([Administrator]) --- Y1(Manage zones, hydrants, tankers, users)
  A --- Y2(Manage rates and quotas)
  A --- Y3(City-wide reports, CSV export)
```

## Permission matrix (view vs change)
| Action | Customer | Officer | Operator | Driver | Admin |
|---|---|---|---|---|---|
| View booking | own | own zone (read-only trip) | own hydrant | assigned only | all |
| Create / cancel booking | ✔ own | – | – | – | – |
| Approve / reject subsidised | – | ✔ zone | – | – | – |
| Assign tanker + driver | – | **✘ (view only)** | ✔ hydrant | – | – |
| Filled / left | – | – | ✔ | – | – |
| Arrived / Delivered / Failed | – | – | – | ✔ own | – |
| Confirm / dispute | ✔ own | – | – | – | – |
| Resolve dispute | – | ✔ | – | – | – |
| Master data & rates | – | – | – | – | ✔ |

A customer sees the assigned tanker plate and driver name/phone but never the driver’s other trips; drivers load only `driverId == me`.

## Rules enforced on the frontend (to be re-enforced by the server in phase 2)
* Tanker sizes 1,000 / 3,000 / 6,000 gal; price from `rates` (commercial vs subsidised).
* Hydrant daily quota: sum of non-cancelled/rejected bookings for the day must not exceed quota (live “quota left” preview).
* Slot (2 h) must lie within hydrant operating hours; booking must be ≥ 2 h ahead and ≤ 14 days ahead; hydrant must be Active; customer cannot hold two bookings in the same slot.
* Subsidised: only for approved subsidy; monthly limit per category (household 2, mosque 4, hospital 6); needs officer approval; hospital bookings flagged **Priority**.
* Tanker and driver can never be assigned to two open bookings in the same date + slot; tanker must match booked size and be Available.
* Marking a tanker unavailable returns its not-yet-filled assignments to the queue.
* Status transitions are guarded (`from` list in `moveBooking`) so stale screens cannot skip steps.
* Every transition is appended to `history` (who, when, note) → full trace from booking to confirmation.

### Group variation (placeholder – replace with your group’s)
The brief says “including the group variation” but does not define it. We implemented **“maximum 2 open bookings per customer + hospital priority flag”** (`CFG.MAX_OPEN`, `Rules.openCount`, `priority`). If your instructor gave a different variation, change `CFG` / the rule in `customer.js` (`f.onsubmit`).

## Assumptions
1. One slot = 2 hours; slots start on even hours; a tanker/driver is free again after its slot.
2. A hydrant serves the zones in `zoneIds`; a customer chooses among active hydrants of their own zone.
3. Commercial bookings are auto-approved; quota is reserved at booking time and released on cancel/reject.
4. Failed trips still count against quota (water was drawn); dispute can follow Delivered or Failed.
5. Customers self-register (CNIC, phone); staff accounts are created by the admin. CNIC `#####-#######-#`, phone `03XX-XXXXXXX`.
6. Subsidy “proof upload” is captured as proof type + reference number (no file storage in the mock).
7. Payment is a mock “Pay now” after delivery; upheld disputes mark the bill Refunded.
8. Each hydrant has its own drivers; an operator manages exactly one hydrant, an officer exactly one zone.
9. Passwords are plain in the mock JSON only; phase 2 will hash them (bcrypt) and use token auth.
10. Search / filter / sort / pagination run in memory now (`makeTable`); phase 2 moves them into SQL.

## API contract (mock now → REST in phase 2)
Mock: `GET data/<resource>.json`. Planned endpoints (JSON, `Authorization: Bearer <token>`):

| Method & path | Role | Body / query | Success | Errors |
|---|---|---|---|---|
| POST `/api/auth/register` | public | name, cnic, phone, email, password, zoneId, address | 201 user | 400 validation, 409 duplicate CNIC/email |
| POST `/api/auth/login` | public | email, password | 200 token + user | 401 |
| GET `/api/bookings` | all (scoped by role) | `q,status,page,size,sort` | 200 `{items,total}` | 403 |
| POST `/api/bookings` | customer | type,size,hydrantId,date,slot,notes | 201 booking | 400 slot/lead-time, 409 quota exceeded / slot taken / open-limit, 422 subsidy limit |
| POST `/api/bookings/{id}/cancel` | customer | – | 200 | 409 wrong status |
| POST `/api/bookings/{id}/approve` · `/reject` | officer | reason (reject) | 200 | 403 other zone, 409 |
| POST `/api/bookings/{id}/assign` | operator | tankerId, driverId | 200 | 409 tanker/driver double-booked or size mismatch |
| POST `/api/bookings/{id}/fill` · `/depart` | operator | – | 200 | 409 |
| POST `/api/bookings/{id}/arrive` · `/deliver` · `/fail` | driver | reason (fail) | 200 | 403 not your trip, 409 |
| POST `/api/bookings/{id}/confirm` · `/dispute` | customer | reason (dispute) | 200 | 409 |
| POST `/api/bookings/{id}/resolve` | officer | outcome, note | 200 | 409 |
| GET/POST `/api/subsidy-applications` · POST `/{id}/approve|reject` | customer / officer | category, proofType, proofNo | 201 / 200 | 409 pending exists |
| PATCH `/api/tankers/{id}` · `/api/hydrants/{id}` | operator (own) / admin | status | 200 | 403 |
| CRUD `/api/zones` `/hydrants` `/tankers` `/users`, PUT `/api/rates/{size}` | admin | see `ENT` in `admin.js` | 2xx | 400, 409 in use |
| GET `/api/reports/summary` | admin | – | 200 aggregates | 403 |

Example booking (response shape = `data/bookings.json` item):
```json
{"id":"BK-1003","customerId":2,"zoneId":1,"hydrantId":1,"type":"commercial","size":6000,"date":"2026-11-15","slot":"12:00","amount":7000,"payment":"Unpaid","status":"Approved","tankerId":null,"driverId":null,"history":[{"status":"Approved","at":"2026-11-10 10:00","by":"System","note":""}]}
```

## Responsive & accessibility
Bootstrap grid/flexbox; tables turn into stacked cards below 768 px; tabs scroll horizontally; driver screen uses 56 px buttons; labelled inputs, `aria-invalid`, `aria-sort`, `aria-live`, skip link, visible focus, light/dark theme toggle. Tested layouts: 360 px and laptop width.
