// ======================================================================
// SETTINGS - the things you are most likely to change.
// ======================================================================
const SUPABASE_URL = "https://qedqzmhorbanspbeikvo.supabase.co";
const SUPABASE_KEY = "sb_publishable_1DbnJIJzSeWLQ8Nh1eKC9Q_Pb-NHJW5";

// Admin sign-in. Only the USERNAME and EMAIL are here. The password lives in Supabase
// (Authentication -> Users), where it is checked, so it is never in this code.
// If you change the email, change it in schema-simple.sql too.
const ADMIN_ACCOUNTS = [
  { username: "admin", email: "admin@1.com" }
];

const SHOP_PREFIX = "ZAB";
const REPAIR_TYPES = ["Screen", "Back", "Charging", "FRP Lock", "Other"];
// When "Other" is picked the shop types what the repair is. Longest allowed text:
// Phone brands in the optional drop-down on the create page (edit freely).
const PHONE_BRANDS = ["Apple", "Samsung", "Google", "Huawei", "Honor", "Xiaomi", "Oppo", "OnePlus", "Motorola", "Nokia", "Sony", "Realme", "Other"];
const OTHER_TYPE_MAX = 30;
const TYPE_CODES = { "Screen": "LC", "Back": "LC", "Charging": "CH", "FRP Lock": "FR", "Other": "OT" };


// Repair progress. "Quoted" = a price quote the customer has not approved yet.
const STATUSES = ["Quoted", "Received", "In Progress", "Waiting for Parts", "Awaiting Customer", "Ready", "Collected"];
const PRIORITIES = ["Normal", "Urgent"];

// Printed on receipts, invoices and quotes. Change these to your shop's details.
const SHOP = {
  name: "Your Shop Name",
  address: "Street, Town, Postcode",
  phone: "",
  email: "",
  warranty: "90 days warranty on the repair carried out. Does not cover new physical or liquid damage.",
  quoteNote: "This quote is valid for 14 days. Prices may change if further faults are found."
};
