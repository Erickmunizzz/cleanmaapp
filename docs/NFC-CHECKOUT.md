# Verify Cleaner NFC checkout

## Automated, no hardware or live writes

Run `npm ci`, then:

```sh
npm run test -- src/test/cleaner-nfc-checkout.test.ts src/test/cleaner-attendance.test.ts
```

The first suite runs the real Cleaner hook, NFC reader adapter and GPS adapter with a simulated Android tag, a simulated GPS response and a mocked Supabase transport. It checks the exact checkout RPC parameters and refreshed completion, rejection of an unmatched tag, denied GPS, leaving the visit before GPS returns, an out-of-sync checklist, and the top-level page requirement. The second suite drives the actual visit UI with fake records, including the disabled checkout button before checklist completion and return to Today after NFC checkout. Neither suite calls a live service.

## Physical acceptance test

Perform this only in an authorised test workspace using an assigned test visit and test tag.

1. On the Owner dashboard, open **Check-in → NFC tag administration**. Use an active tag linked to the assigned test visit. Its saved code must match the tag's NDEF text (or URL) record. Assign the visit to an active linked Cleaner. Confirm the workspace has active access.
2. On an NFC-capable Android phone, enable NFC and open [the standalone Cleaner page](https://cleanmaapp.com/cleaner.html) directly in Chrome over HTTPS. Keep the phone unlocked and Chrome visible. The embedded Cleaner view can use GPS but cannot read Web NFC in its iframe. [Chrome Web NFC requirements](https://developer.chrome.com/docs/capabilities/nfc#security-and-permissions).
3. Sign in as the test Cleaner. Open the assigned visit, check in, and complete every task. If checklist changes are pending, reconnect and wait for them to sync.
4. Tap **NFC check-out (optional)**. Grant NFC and location access when prompted; hold the phone close to the registered tag. NFC checkout still needs a live GPS fix and an internet connection. If NFC isn't supported, use **CHECK-OUT & Finish** (GPS).
5. Confirm the app returns to Today and shows the visit as completed. In Owner **Check-in** or **Work Hours**, confirm a checkout time was recorded on the same visit. Reopening the completed visit should show no attendance-changing controls.

A green automated test is not evidence that a particular Android device, physical tag, location or live tenant has passed these steps.
