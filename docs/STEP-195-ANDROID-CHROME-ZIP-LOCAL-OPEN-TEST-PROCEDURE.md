# WS-MICRO-195 — Android Chrome ZIP extraction/local-open test procedure

**Status:** IN PROGRESS — requires physical Android device acceptance  
**Reason:** Desktop Chrome for Testing cannot prove Android Files/Downloads extraction and local-file handling.

## Test setup
- Use the current Website Studio Preview build only; do not use Production.
- Use a small two-page test website with Home (slug `index`) and About (slug `about-us`).
- Add one visible heading to each page and one image if available. No API keys, Owner Key, paid resource or real customer data.

## Android test steps
1. Open the current Step 140 Preview URL in Android Chrome: `https://ws-micro-140-account-session.ai-creation-universe.pages.dev`.
2. Open Website Studio and create/select the small two-page test website.
3. Choose **Export Website ZIP** and wait for the download-complete message.
4. Open Android **Files** (or **Files by Google**) → **Downloads**.
5. Tap the downloaded `*-website.zip` file and choose **Extract** (or **Extract all**). Do not open `index.html` from inside the ZIP preview.
6. Open the newly extracted folder and tap **index.html**. If Android asks which app to use, choose **Chrome**.
7. Confirm the Home page loads, then tap **About us** and confirm `about-us.html` opens. Tap **Home** and confirm `index.html` opens again.
8. Confirm the page styling and embedded image (if added) display. Record any Android error such as `ERR_FILE_NOT_FOUND`.

## Evidence to report
- Chrome opens extracted `index.html`: PASS/FAIL.
- Home → About → Home relative navigation: PASS/FAIL.
- Styling/image display: PASS/FAIL.
- Exact error text or screenshot if any step fails.

Do not mark WS-MICRO-195 DONE until this physical-device result is reported and reviewed. If the ZIP cannot be extracted or local navigation fails, keep the task open and proceed to WS-MICRO-196 only after capturing the exact failure.
