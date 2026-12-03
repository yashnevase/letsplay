# Web screen evidence

Playwright captures each view at 390 × 844 and 1440 × 1000, then saves the full page. The capture checks document width, waits for loading placeholders to clear, and uses reduced motion.

The numbered files follow the UI delivery order from home through organizer application. The additional pairs show checkout sign-in, account sign-in, and venue bookings. Checkout runs against the seeded test-mode provider.

Run each viewport against a fresh server process and an isolated, seeded test database.

```powershell
$env:CAPTURE_SCREENS = 'true'
npm run test:e2e -- --workers=1 screens.spec.ts --grep 'capture mobile'
npm run test:e2e -- --workers=1 screens.spec.ts --grep 'capture desktop'
```

- [Mobile home](01-home-mobile.png) · [Desktop home](01-home-desktop.png)
- [Mobile slot picker](04-slots-mobile.png) · [Desktop slot picker](04-slots-desktop.png)
- [Mobile ticket](06-ticket-mobile.png) · [Desktop ticket](06-ticket-desktop.png)
- [Mobile admin](13-admin-overview-mobile.png) · [Desktop admin](13-admin-overview-desktop.png)
