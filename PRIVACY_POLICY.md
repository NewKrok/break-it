# Privacy Policy — Break It

**Last updated:** April 11, 2026

## Overview

Break It is a Chrome browser extension that lets you shatter webpage elements with physics-based Voronoi fracture. This privacy policy explains what data the extension accesses and how it is handled.

## Data Collection

**Break It does not collect, store, or transmit any personal data.**

The extension does not:
- Track your browsing history
- Collect analytics or usage data
- Send data to any external server
- Use cookies or local storage for tracking
- Require user accounts or authentication

## Permissions Used

| Permission | Why it's needed |
|---|---|
| `activeTab` | To access the current tab's content only when you click "Activate" |
| `scripting` | To inject the content script that powers the fracture animation |

These permissions only activate on user action (clicking the extension popup). The extension has no background access to your browsing.

## Screenshots

The extension captures a screenshot of the currently visible tab using the Chrome `captureVisibleTab` API. This screenshot is:
- Used **only** to texture the physics fragments on that page
- Stored **only** in memory for the duration of the session
- **Never** saved to disk, uploaded, or transmitted anywhere
- **Discarded** when you deactivate the extension or navigate away

## Third-Party Services

Break It does not communicate with any third-party services or APIs.

## Changes to This Policy

If this policy changes, the updated version will be posted here with a new date.

## Contact

If you have questions about this policy, you can open an issue at:
https://github.com/NewKrok/break-it/issues
