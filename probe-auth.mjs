const secret = process.env.CLERK_SECRET_KEY;
const fapi = "https://neat-muskrat-2977.clerk.accounts.dev";
const targetUser = process.argv[2] ?? "user_3MRID3TI7eiF2Q6vNXr2wCB9Y9k";

// 1. dev browser
const dbRes = await fetch(`${fapi}/v1/dev_browser`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ origin: "http://localhost:3000" }),
});
const dbCookies = dbRes.headers.getSetCookie?.() ?? [];
console.log("dev_browser status", dbRes.status, "cookies:", dbCookies.map((c) => c.split("=")[0]).join(","));
const dbBody = JSON.parse(await dbRes.text());
console.log("dev_browser id:", dbBody.id);

const jar = new Map();
for (const c of dbCookies) {
  const [pair] = c.split(";");
  const i = pair.indexOf("=");
  jar.set(pair.slice(0, i), pair.slice(i + 1));
}
jar.set("__clerk_db_jwt", dbBody.token);

// 2. sign-in token
const tokenRes = await fetch("https://api.clerk.com/v1/sign_in_tokens", {
  method: "POST",
  headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/json" },
  body: JSON.stringify({ user_id: targetUser, expires_in_seconds: 600 }),
});
const tokenBody = await tokenRes.json();

// 3. sign in with ticket
const form = new URLSearchParams({ strategy: "ticket", ticket: tokenBody.token });
const signInRes = await fetch(`${fapi}/v1/client/sign_ins?_clerk_js_version=5.0.0`, {
  method: "POST",
  headers: {
    "Content-Type": "application/x-www-form-urlencoded",
    cookie: [...jar].map(([k, v]) => `${k}=${v}`).join("; "),
  },
  body: form.toString(),
});
for (const c of signInRes.headers.getSetCookie?.() ?? []) {
  const [pair] = c.split(";");
  const i = pair.indexOf("=");
  jar.set(pair.slice(0, i), pair.slice(i + 1));
}
const body = await signInRes.json();
const client = body?.response;
console.log("sign_in", signInRes.status, body?.response?.status ?? body?.errors?.[0]?.message);
console.log("sessions:", JSON.stringify(client?.sessions ?? []).slice(0, 300));
console.log("last_active_session_id:", client?.last_active_session_id);
console.log("cookie names:", [...jar.keys()].join(","));

const cookieHeader = [...jar].map(([k, v]) => `${k}=${v}`).join("; ");
const res = await fetch("http://localhost:3000/dashboard", {
  headers: { cookie: cookieHeader },
  redirect: "manual",
});
console.log("dashboard:", res.status, "->", res.headers.get("location"));
console.log("auth-status:", res.headers.get("x-clerk-auth-status"), "reason:", res.headers.get("x-clerk-auth-reason"));
if (res.status === 200) {
  const html = await res.text();
  console.log("dashboard markup:", html.includes("kpi-grid"), "403 markup:", html.includes("Access Denied"));
}
