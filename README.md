# CARE Rwanda Activity Board

A shared board showing what staff are working on, grouped by project, for a single day or a whole week. Anyone can view the board. Staff sign in to log activities, and admins manage projects and users.

| App | Stack | Port |
| --- | --- | --- |
| `frontend/` | Next.js 16 (App Router), Tailwind CSS 4 | 3000 |
| `backend/` | NestJS 12, MikroORM 7, SQLite, Swagger | 4000 |

## Getting started

Requires Node.js 24 (`nvm use` picks it up from `.nvmrc`).

```bash
cd backend && npm install && cp .env.example .env && npm run db:seed
npm run dev              # API on http://localhost:4000, docs on /docs

cd ../frontend && npm install && cp .env.example .env.local
npm run dev              # App on http://localhost:3000
```

`npm run db:seed` **drops and recreates** the database, then fills it with sample projects, staff and activities for the previous, current and next week.

| Account | Email | Password |
| --- | --- | --- |
| Admin | `admin@care.org.rw` | `Admin@12345` |
| Staff | `aline@care.org.rw`, `jean@care.org.rw`, `diane@care.org.rw`, … | `Staff@12345` |

Line managers for travel approval: Jean Claude (`jean@`) manages Aline, Eric, Patrick and Emmanuel; Grace (`grace@`) manages Diane and Clarisse; both report to the admin. Aline has a travel request waiting for Jean Claude.

Fund code managers for travel expenses (the fund code is the project code): Grace manages `WEE` and Emmanuel (`emmanuel@`) manages `CRA`. Emmanuel and Diane (`diane@`) are expense controllers. Eric's advance on his approved Nyaruguru trip has been checked by Diane and is waiting for Emmanuel's approval; Patrick (`patrick@`) has a reimbursement claim for his finished Rubavu trip (arrival and departure signed) waiting for a controller to check it (then Grace approves). Meal rates are seeded as placeholders (breakfast RWF 5,000, lunch and dinner RWF 10,000); set the real ones under **Expense settings**.

## Roles

- **Visitors (no sign-in):** view the board by day or week, navigate between dates, open activity details and photos.
- **Staff:** log activities (date, time, location, details, up to 6 photos) for the projects they're assigned to, and manage their own entries.
- **Travel:** any signed-in user can request travel authorization (the CARE Appendix 14 form: destination, purpose, dates, accounting codes). It goes to their line manager, who approves or rejects it with a note, or sends it back with a comment so the traveller can edit and resubmit it; once approved, the traveller records each arrival and departure: place, date and time, and the name, phone and drawn signature (mouse or finger) of the appointed authority there, with the GPS position where they signed. Signed arrivals and departures appear on the printable form.
- **Expenses:** on an approved trip the traveller can ask for meal money: the trip's accounting codes, then one column per day from departure to return with Breakfast, Lunch and Dinner tick boxes and a running total. An advance can be requested any time until the arrival is signed on the travel request, even once the trip has started; once the arrival and departure are signed it becomes a reimbursement claim, paid back after approval. In between (arrival signed, departure not yet), neither is offered. A trip can have only one pending or approved request, of either kind. Any expense controller first checks it against the policy, then it goes to the manager of the fund code chosen on the request (who may differ from the line manager). The fund code is typed freely on the travel form; on the expense request the traveller picks it from a list of project codes that have a manager (the trip's code is preselected when it matches one). Admins assign each project code's manager under **Expense settings**, who approves or rejects it with a note. A controller or the fund code manager can instead send it back with a comment; the traveller edits the meals or fund code and resubmits, and it is checked again. Each request keeps the meal rates in force when it was sent. Once a request has been checked and approved, **Download for finance** gives one PDF with the signed travel authorization followed by the expense form. Controllers and admins find every checked and approved request, with its finance pack, under **Ready for finance**.
- **Search:** every tab of the Travel and Expenses lists has a search box, so anyone can find their own trips and expense requests (and approvers, controllers and admins the ones in their tabs) by destination, purpose, fund code, traveller or approver name, or request number (`#12`).
- **Admins:** everything staff can do, plus create/edit/archive projects, create users, assign roles, line managers and project access, set meal rates and fund code managers, make users expense controllers, reset passwords (one-time password, changed at next sign-in) and activate or deactivate accounts.

## Email

New users get an email with a link to choose their password, and anyone can use **Forgot password** on the sign-in page: if the email belongs to a user, a reset link (valid for 2 hours, single use; welcome links last 72 hours) is emailed from `dashboard@care.org.rw` with the subject "Reset your CARE Dashboard password"; otherwise the page says no user exists with that email. Other emails use `MAIL_FROM`. Configure SMTP in `backend/.env` (`SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`) and set `APP_URL` to the address users open. With `SMTP_HOST` empty, emails are only written to the API log, with the link, so you can test locally. Admins still see a one-time password when creating or resetting a user, as a fallback.

## Scripts

| | backend | frontend |
| --- | --- | --- |
| Dev server | `npm run dev` | `npm run dev` |
| Build | `npm run build` | `npm run build` |
| Lint | `npm run lint` | `npm run lint` |
| Reset and seed DB | `npm run db:seed` | – |
