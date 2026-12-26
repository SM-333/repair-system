# RepairTrack

Phone repair shop tracker. Plain HTML, CSS and JavaScript on Supabase. No build step.
Pick a role on the home screen. Shop and Technician need no login (the device remembers the choice).
Admin signs in with a username and password that Supabase checks.

## Run it

1. Supabase -> Authentication -> Users -> Add user: email `admin@1.com`, a password of your choice,
   tick **Auto Confirm User**. (The admin signs in with username `admin` + that password.)
2. Supabase -> SQL Editor -> paste `schema-simple.sql` -> Run (safe to run again). **Run it again after
   every update of this folder**: this version adds the columns `priority`, `due_date` and `approved_at`
   and allows the new statuses.
3. Open `index.html` (double-click), or run `npm start` and open the address it prints.
4. Deploy: upload the whole folder to Netlify (drag and drop).
5. Put your shop name, address, phone and warranty wording in `SHOP` in `js/config.js` (printed on receipts).

## What it does

- **Shop:** create repair or quote, finish, payments, **Find Repair (scan)**, **Customers** (search by name or phone, full history).
- **Technician:** queue (urgent and overdue first), **scan or type a Repair ID** to see the job summary and
  change its status (Start, Waiting for Parts, Awaiting Customer, Finish). No prices or customer details.
- **Admin:** dashboard, **Reports** (revenue by month, busiest types, average repair time, repeat customers), manage / delete.
- **Statuses:** Quoted, Received, In Progress, Waiting for Parts, Awaiting Customer, Ready, Collected.
- **Receipts:** Quote (with signature line), Invoice (unpaid), Receipt (paid) with the warranty line.

## Scanning with an iPhone / iPad / Mac

The camera scanner reads the Code 128 barcode on the repair labels. Browsers only allow the camera on
**https** (your Netlify address) or `localhost`, never from a file on disk or plain http. First time,
Safari asks for camera permission (if you said No: Settings -> Safari -> Camera, or the **aA** menu ->
Website Settings). Hold the label 10-20 cm from the camera in good light. A USB / Bluetooth
barcode gun still works too: click the ID box and scan.

## Offline

On the Netlify (https) address the app is cached by `sw.js`, so it opens with no internet and shows the
last data it loaded. Changes made offline (a new repair, a status change, finishing) wait on that
device, an orange banner counts them, and they are sent automatically when the internet is back.
Not available offline: payments marks, customer search of new data, admin login, delete, reports of
new data. Offline-created repairs get their ID on the spot; if another device used the same ID in the
meantime the banner turns red and shows which one to redo.

## Where to change things

| I want to change... | Edit |
| --- | --- |
| Supabase URL / key, admin username / email, repair types, ID prefix, max length of the "Other" text | `js/config.js` |
| Colours, spacing, fonts | `css/style.css` |
| Shop name, address, warranty and quote wording; statuses | `js/config.js` |
| Create Repair / quote page | `js/views/create.js` |
| Find Repair and technician Scan page (summary + status buttons) | `js/views/lookup.js` |
| Camera scanner | `js/scanner.js` (library in `vendor/zxing.min.js`) |
| Customer search and history | `js/views/customers.js` |
| Reports | `js/views/reports.js` |
| Receipt / invoice / quote printout | `js/receipt.js` |
| Offline cache, waiting changes, sync banner | `js/offline.js`, `sw.js` |
| Saving a repair, status changes | `js/repairs.js` |
| Finish Repair page | `js/views/finish.js` |
| Payments page | `js/views/payments.js` |
| Technician queue and its Finish Repair button | `js/views/queue.js` |
| Admin Manage Repairs (permanent Delete) | `js/views/manage.js` |
| Admin sign-in (login page, token, refresh) | `js/views/login.js`, `js/auth.js` |
| Admin dashboard and charts | `js/views/admin.js` |
| Customer status page (`#/status/ZAB-LC106`) | `js/views/status.js` |
| Role picker and shop menu | `js/views/home.js` |
| Who can open which page, top bar | `js/router.js` |
| Label layout, popups | `js/ui.js` |
| Database calls | `js/api.js` |
| Small helpers (money, dates, repair IDs) | `js/helpers.js` |

Scripts are plain files loaded in order by `index.html` (no modules), so the site also
works when opened straight from disk. A new page = a new file in `js/views/`, a
`<script>` line in `index.html` (above `router.js`), and one entry in `ROUTES` in `js/router.js`.

## Notes

- **Admin is protected by a real login.** The password is checked by Supabase and is never in this
  code. Only the signed-in admin can delete repairs: the database refuses anyone else.
  The admin session lasts until the tab is closed.
- Shop and Technician are just pages, so anyone who can open the site can pick them. Keep the
  Netlify IP allowlist on. They can read and edit repairs but cannot delete.
- Use the publishable key only. Never put a secret / service_role key in this folder.
- `vendor/JsBarcode.code128.min.js` draws the label barcodes locally (MIT licence).
  `vendor/zxing.min.js` (ZXing, Apache 2.0) reads them with the camera.
- Offline data is stored in the browser on that device (Cache + localStorage). Use Shop / Technician
  only on shop devices.
