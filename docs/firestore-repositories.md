# Firestore repositories

## Subscription flow

`src/application/subscriptionRepository.ts` is the application boundary for the subscription collection. It owns the Firestore collection reference, realtime listener, encryption/decryption, data mapping, and create/update/delete operations.

`App.tsx` remains responsible for form validation, loading indicators, user feedback, confirmation, and mapping repository errors to the existing application error handler. It no longer constructs Firestore references for subscriptions.

The repository uses the existing `secureAddDoc` and `secureUpdateDoc` helpers. Deletes remove only the encrypted document. Reads continue to accept legacy plaintext records through `decryptDoc` and preserve the existing defaults, Netflix note fallback, and chronological ordering by `fechaCreacion`.

The integration test uses only local Firebase Auth and Firestore emulators. It verifies encrypted persistence, realtime updates, and deletion. Other collections and financial transactions remain outside this first repository migration.
