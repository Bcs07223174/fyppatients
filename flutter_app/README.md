# Vitalis AI · Flutter patient app

Native Flutter implementation of the patient-facing React/Firebase portal in this repository. The original web application stays unchanged.

## Quick start

Install stable Flutter with an Android SDK, or Chrome for Flutter web.

```bash
cd flutter_app
bash prepare_platforms.sh
flutter pub get
flutter analyze
flutter test
flutter run
```

Build Android with `flutter build apk --debug`, or browser output with `flutter build web`. The setup script generates Android and web platform files using the installed Flutter SDK without overwriting existing platform directories. Open the Flutter app and select **Explore demo**.

## What works in demo mode

- Dashboard and responsive navigation (bottom navigation on phones, rail on wider screens).
- Specialty and name search over fictional doctors, doctor information, fee display.
- Date/time selection, pending appointment request, duplicate-request protection and cancellation.
- Medical record list, detail and validated sample record creation.
- Notifications, patient profile and non-clinical navigation assistant.

Data stays in memory for the session. There is no real reservation, transaction, patient data collection or clinical advice.

## Optional Firebase test-project connection

The app can use an existing Firebase test patient account to sign in and read the existing collection schema. No Firebase configuration or tokens are checked into this Flutter directory. Create a test application in your Firebase project, use its platform-specific public client settings, and enable email/password authentication. Run with:

```bash
flutter run --dart-define=VITALIS_FIREBASE=true \
  --dart-define=FIREBASE_API_KEY=YOUR_TEST_API_KEY \
  --dart-define=FIREBASE_APP_ID=YOUR_TEST_APP_ID \
  --dart-define=FIREBASE_PROJECT_ID=YOUR_TEST_PROJECT_ID \
  --dart-define=FIREBASE_MESSAGING_SENDER_ID=YOUR_TEST_SENDER_ID \
  --dart-define=FIRESTORE_DATABASE_ID=YOUR_TEST_DATABASE_ID
```

Use a matching app registration for the Android package or web target. For the default Firestore database omit the last define. Do not point this prototype at production patient data.

| UI | Existing Firestore structure |
|---|---|
| Profile | users/{uid} |
| Doctors | doctors, specialization, doctor_fee |
| Appointments | appointments where patientId equals authenticated uid |
| Medical records | medicalRecords where patientId equals authenticated uid |
| Notifications | notifications where userId equals authenticated uid |

Live mode is read-only. It does not register patients, modify appointments, upload files, process payments, perform QR check-in or call Gemini. The existing Firestore rules permit client appointment status changes beyond the intended state machine, and direct reads of other patients' appointment slots are not allowed. Before enabling live booking implement authenticated server-side availability locking, clinic-authorized state transitions, payment verification, and rules/emulator tests. The existing payment server also requires authentication, server-derived amounts and enforced webhook verification. Do not copy secrets from the web server into the mobile client.

## Verification

Run `flutter analyze`, `flutter test` and the APK build in an SDK-equipped environment. Tests cover request status, duplicate booking, cancellation, record validation and a 390px mobile booking journey. Tests and build status should be checked in CI before use. Live Firebase configuration and real-device accessibility checks are still pending.

## Scope

This is a patient-side Flutter MVP. No existing backend infrastructure or web files are modified.
