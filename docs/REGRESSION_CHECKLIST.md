# Vehilo functional regression checks

Use a disposable garage and separate test data. Run the checks in Chromium at 390 × 844 and 1440 × 900. Do not mix synthetic records with production data.

1. Visit /dashboard without a session. Expect the public home page. Start Google sign-in and verify the provider and callback URL. Test the actual account sign-in separately with an authorized account.
2. In an empty garage, use Rychle přidat → Přidat vozidlo. Create a petrol vehicle with 100 km and CZK. Verify navigation to its detail page.
3. On /fuel-energy, use Rychle přidat → Přidat tankování / nabíjení. Dismiss and reopen twice. Each dismissal must remove the add parameter. Check the same flow for expenses, service, reminders and documents.
4. Try zero litres. The form must stay open without creating a record. Save 21 litres at 30 Kč/l. Verify one new row for 630 Kč, a closed dialog and a confirmation. Repeat from the page button to check consecutive saves, then remove the extra record.
5. Add a parking expense of 250 Kč, an oil service of 500 Kč, a dated reminder and a document without expiration. The document must leave the unrelated reminder intact.
6. Verify 1 380 Kč operating costs in Statistics. Check the dashboard, statistics, vehicles, all five record lists and settings for horizontal overflow.
7. Edit each record, verify the changed field after reopening, then confirm deletion. Check the list and notification after every operation.
8. With a production build, load the public page, wait for the service worker to control it and go offline. Navigate to /dashboard and expect the public offline page. Restore connectivity.
9. Separately test a private file upload and download, push delivery on a physical device, and account isolation with two test users against a staging backend. A simulated backend cannot verify these integrations.

## First mobile launch

- With fresh browser storage, sign in on iPhone Safari. Verify the Share and Add to Home Screen steps. Skip, reload and reopen the guide from Settings. Expect no permission request in Safari.
- Open the home screen app on iOS 16.4 or newer. Expect the reminder offer without installation steps. Choose Later and relaunch. Check that the offer stays dismissed.
- On Android Chrome, verify both the manual instructions and the native install action when available. Cancel the native prompt and continue without installing. Repeat in a fresh browser with installation accepted.
- Check that only an explicit enable action requests permission. Dismiss, deny and grant in separate runs. For a granted subscription, send a test notification and verify delivery. Confirm blocked, unsupported and subscribed devices receive no repeated offer.

## Feedback

- In Czech and Slovak, open Feedback from the mobile menu and desktop sidebar. Check all three categories, required message and optional photo preview, replacement and removal.
- Simulate a lost response and retry without editing. Verify the draft survives and only one report exists. Reject non-images, invalid categories and oversized attachments.
- Verify that a non-admin cannot open the inbox or fetch a known attachment. As admin, filter by type and status, open the private image, change the status and verify it after reload.
