    Binary Signal App v3 - Push-enabled

    Files included:

    - index.js (server)
    - package.json
    - public/index.html
    - public/sw.js

Instructions:

1) Generate VAPID keys (one-time):
   npm i -g web-push
   web-push generate-vapid-keys --json
   -> Copy the publicKey and privateKey

   OR run a small node script to generate and print keys.

2) Set environment variables in your host (Railway, Render, etc.):
   VAPID_PUBLIC = <publicKey>
   VAPID_PRIVATE = <privateKey>
   VAPID_EMAIL = mailto:you@example.com

3) Deploy the project (upload zip to Railway or push to repo and connect). Install dependencies automatically.

4) Open the dashboard URL, click "Enable Push Notifications" and allow notifications on your phone's browser.

5) In TradingView, set alert webhook to: https://your-app.up.railway.app/webhook
   Use alert payload like:
   {"action":"CALL","symbol":"EURUSD","price":"1.09123","time":"2025-09-28T07:12:00Z","expiry_seconds":60,"comment":"EMA+RSI"}

Security note: This demo stores subscriptions and signals in memory. For production, persist subscriptions and add authentication.
