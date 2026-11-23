---
name: easyapartment-web-accessibility
description: Audit or fix EasyApartment keyboard access, focus, form semantics, error feedback, responsive overflow and Thai date/currency presentation; not visual restyling.
---

# EasyApartment interface accessibility

Adapted from Vercel web-design-guidelines; [source pin and routing](../../../docs/agent-skills.md).

- Derive affected components/routes from the request; inspect shared Modal, PageState, Sidebar and forms where relevant.
- Check semantic links/buttons, icon names, label associations, required hints, associated errors, keyboard reachability and visible focus.
- Verify modal focus entry/containment/return, Escape and scroll behavior through interaction, not ARIA attributes alone.
- Check loading/empty/error/retry, pending submits and write feedback. Retain user input on recoverable errors.
- Check mobile overflow, zoom, long Thai names, invoice IDs, table actions and touch targets without hiding necessary information.
- Keep amounts/dates/messages consistent with intended Thai locale; confirm current timezone/calendar semantics before changing them.
- Check contrast, non-color status indicators and reduced motion. Automated checks alone cannot certify accessibility.
- Report actionable file/line, interaction and severity; fix within scope and verify keyboard plus relevant desktop/mobile checks with synthetic data. Use UI polish separately for visual refinement rather than duplicating a reviewer.
