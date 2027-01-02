# Step 215 — URL, MIME, upload and import boundary validation

## Scope and evidence

This review covers the Website Studio client-side image/font intake, link and media URL normalization, ZIP archive import, and selected-folder import. It is a source-and-regression-test review on the feature branch; it is not a live production upload penetration test or a server-side security certification.

## Verified controls

- Raster image upload validation checks the declared MIME against an allowed list, requires a positive safe-integer file size, enforces the caller-provided byte ceiling, reads the file signature, and requires the detected PNG/JPEG/WEBP/GIF signature to match the declared MIME. Regression coverage includes spoofed PNG/GIF and SVG-as-PNG payloads, empty/missing files, and over-limit icon uploads (tests/website-images.test.js).
- Custom font upload validation checks WOFF2/WOFF/TTF/OTF signatures and enforces the configured 120 KiB file ceiling (tests/website-images.test.js).
- Image and link URL helpers reject unsafe protocols, malformed values, embedded credentials, control characters and unsupported relative paths (tests/website-images.test.js, tests/website-links.test.js).
- ZIP path normalization rejects traversal, absolute/drive paths, backslashes, control characters, encoded separators and encoded dot segments. ZIP validation rejects symbolic links, duplicate case-insensitive paths, unsupported extensions, invalid size metadata, excess entries, per-file and aggregate uncompressed-size violations (src/studio/zip-import.js, tests/zip-import.test.js).
- ZIP import checks streamed decompressed byte counts against declared and configured limits, checks CRC integrity, and has regression coverage for over-limit streams and corrupted CRCs (tests/zip-import.test.js).
- Folder import checks per-file, aggregate-size and entry-count limits before reading file bytes (tests/zip-import.test.js).
- Media library normalization applies bounded data-URL and asset limits (tests/website-studio-media-library.test.js).

## Limitations and residual risks

- The image signature check is a format/header check, not a complete image decoder or malware scan. It does not establish that every file with a matching header is benign.
- ZIP and folder import protections execute in the browser. They do not establish equivalent server-side validation for any future upload API.
- External HTTPS media may still be fetched by a browser when a user intentionally uses an allowed URL; URL allow-listing is not a guarantee that the remote host is trustworthy or available.
- This review does not claim a live Production endpoint test, a full dependency/supply-chain audit, or a Production penetration test.
- Any future server-side upload endpoint must independently enforce authentication/authorization, MIME/content validation, compressed and decompressed size limits, path normalization, rate limits, and safe storage. Client checks must not be treated as a trust boundary.

## Acceptance

The reviewed source and existing targeted regression tests cover the listed client-side controls. No additional source-code change was made for this review because the inspected paths already had corresponding regression coverage. Step 215 is accepted for this explicitly limited client-side scope only; the residual risks above remain open for the later server/API security and operational steps.
