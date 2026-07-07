# Estate Planning Intake App

A web form and backend service for **Coffman & Seidenberger, PLLC** that collects estate planning intake information, fills it into a Word version of the firm's Estate Planning Data Sheet, and emails the completed document to the office.

This is a sibling app to `client-intake-app`, built the same way but for a different form and running as its own deployment. It's intentionally a separate app/repo (not a shared codebase) so the two forms can evolve independently — see the [companion Probate Intake App](#) for the other one.

## How it works

1. A client fills out the form served at `/` (`public/index.html`).
2. The form data is submitted to the backend (`POST /submit-intake`).
3. The server validates the submission with [Zod](https://github.com/colinhacks/zod).
4. The validated data is merged into `templates/estate_planning_template.docx` using [docxtemplater](https://docxtemplater.com/) / [PizZip](https://github.com/open-xml-templating/pizzip), producing a completed data sheet.
5. The generated `.docx` is emailed as an attachment via [Nodemailer](https://nodemailer.com/) to the firm's intake inbox.
6. The client is redirected to a confirmation page (`/success`).

## Tech stack

- **Node.js** with [Express](https://expressjs.com/) (ES modules)
- **docxtemplater** + **pizzip** for `.docx` templating
- **nodemailer** for sending email
- **zod** for request validation
- Static HTML/CSS/JS front end (no framework)

## Project structure

```
.
├── public/                              # Static front end
│   ├── index.html                       # Intake form
│   ├── coffman-seidenberger-logo.png
│   └── favicon / touch icons
├── templates/
│   └── estate_planning_template.docx    # Word template with [[placeholder]] fields
├── scripts/
│   └── generate-template.js             # Regenerates the .docx template from scratch (see below)
├── server.js                            # Express app, validation, doc generation, email
├── package.json
├── .env.example                         # Copy to .env and fill in
└── .gitignore
```

## Setup

### Prerequisites
- Node.js 18+ (uses native ES modules)
- An SMTP-capable email account for sending intake submissions

### Install
```bash
npm install
```

### Configure environment
Copy `.env.example` to `.env` and fill in your values:

| Variable      | Description                                               | Default              |
|---------------|-------------------------------------------------------------|-----------------------|
| `PORT`        | Port the server listens on                                 | `3002`                |
| `EMAIL_HOST`  | SMTP host                                                   | `smtp.gmail.com`      |
| `EMAIL_PORT`  | SMTP port                                                   | `587`                 |
| `EMAIL_USER`  | SMTP auth username                                          | —                      |
| `EMAIL_PASS`  | SMTP auth password / app password                           | —                      |
| `EMAIL_FROM`  | "From" address on outgoing mail                             | value of `EMAIL_USER` |
| `EMAIL_TO`    | Address that receives completed intake forms                | `intake@cslawok.com`  |

This uses the same email configuration pattern as `client-intake-app`. Since this runs as a separate service, give it its own `PORT` (defaults to `3002` so it doesn't collide with the client intake app's `3001` if run on the same machine).

### Run

```bash
npm start        # production
npm run dev       # auto-restarts on file changes (node --watch)
```

The app will be available at `http://localhost:3002` (or your configured `PORT`).

## Routes

| Method | Path              | Description                                              |
|--------|-------------------|------------------------------------------------------------|
| GET    | `/`               | Serves the intake form                                    |
| POST   | `/submit-intake`  | Validates form data, generates the `.docx`, emails it     |
| GET    | `/success`        | Confirmation page shown after successful submission       |
| GET    | `/health`         | Health check, returns `{ status: "OK" }`                  |

## Form structure

The form mirrors the sections of the original Estate Planning Data Sheet:

- **Client / Client's Spouse** — name, occupation, DOB, address, phone, SSN
- **Marriage** — date/place of marriage, residence history, prior marriages (asked once, not duplicated per spouse)
- **Children** — up to 4, each with name, DOB, address, occupation, and notes; children 2–4 are collapsed by default
- **Previous Wills / POA** — gift disclosures and checkboxes for existing estate documents
- **Real Property** — residence, recreational, and investment property values (client/spouse)
- **Stocks & Bonds / Closely Held Stock** — freeform detail fields
- **Bank Accounts** — checking, savings, CDs (client/spouse)
- **Life Insurance** — company, face amount, loans, type, owner, beneficiaries (client/spouse)
- **Tangible Personal Property** — jewelry, antiques, art, automobiles, boats, collections
- **Employee Benefit Plans** — client/spouse
- **Advisors** — physician, dentist, religious counselor

A "To Be Completed by Attorney" section (caption for file, fee agreement, follow-up date, notes) is included in the generated document but left blank, matching the pattern in `client-intake-app`.

**Note on the SSN fields:** the form collects Social Security numbers because the source data sheet calls for them. If you'd rather not transmit/store SSNs through a web form, consider removing those fields and collecting them in person instead — happy to make that change if you'd like.

## Editing the Word template

The template (`templates/estate_planning_template.docx`) uses `[[field_name]]` placeholders (double square brackets), matching the delimiter configuration in `server.js`. Field names must match the keys produced by `mapIntakeFields()`.

The template was generated programmatically with `scripts/generate-template.js` (using the `docx` npm package) rather than hand-built in Word. If you need to change the template's structure or wording:

- **Small text/label edits:** easiest to open the `.docx` in Word directly and edit it, as long as you don't touch the `[[...]]` placeholder text.
- **Structural changes** (adding fields, changing layout): edit `scripts/generate-template.js` and regenerate:
  ```bash
  npm install docx --save-dev
  node scripts/generate-template.js
  ```
  This overwrites `templates/estate_planning_template.docx`. Re-run the app afterward and submit a test entry to confirm every placeholder still resolves.

## Notes

- `.env` contains credentials and should never be committed to version control.
- Uploaded/generated documents are not persisted to disk — the `.docx` is generated in memory and sent directly as an email attachment.
- SSNs and financial details are transmitted over `POST /submit-intake` and attached to an email; make sure the deployment uses HTTPS and that the receiving mailbox is appropriately secured.
