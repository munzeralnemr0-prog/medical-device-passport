# Project notes

Conventions for contributors (human or automated).

- Anonymous visitors read a device only through the `get_public_device(uuid)` database function, never by selecting tables. Why: a scan may reveal one device, not the inventory.
- Staff writes go through the browser client under RLS (`is_staff`); roles live in `user_roles`. Why: no privileged server code is needed.
- QR labels use the public deployment origin with `/d/<device id>` through `deviceUrl`; preview origins fall back to that public origin. Why: scans must not open Lovable's preview sign-in.
- The department catalog persists empty departments; forms and filters union it with device department names, and a department rename trigger updates devices under staff RLS. Why: departments can exist before devices without breaking the inventory's text fields.
- All UI copy and the hospital name live in `src/lib/strings.ts`. Why: the interface language may change.
- Label size presets live in `src/lib/labels.ts`; the narrowest layout stacks the QR above the text. Why: five columns must not crowd the text beside the code.
- Spreadsheet import logic is pure and tested in `src/lib/device-import.ts`; unmapped columns are kept in `devices.extra`, except the sheet's own QR tracking columns.
- A device is identified by `devices.device_code` (unique) when it has one; serial numbers may repeat or be missing. Why: real inventories have blank and shared serials.
