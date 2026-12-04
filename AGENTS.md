# Project notes

Conventions for contributors (human or automated).

- Anonymous visitors read a device only through the `get_public_device(uuid)` database function, never by selecting tables. Why: a scan may reveal one device, not the inventory.
- Staff writes go through the browser client under RLS (`is_staff`); roles live in `user_roles`. Why: no privileged server code is needed.
- The QR payload is `<origin>/d/<device id>` built by `deviceUrl` in `src/lib/devices.ts`. Why: printed labels must keep resolving.
- All UI copy and the hospital name live in `src/lib/strings.ts`. Why: the interface language may change.
- Spreadsheet import logic is pure and tested in `src/lib/device-import.ts`; unmapped columns are kept in `devices.extra`, except the sheet's own QR tracking columns.
- A device is identified by `devices.device_code` (unique) when it has one; serial numbers may repeat or be missing. Why: real inventories have blank and shared serials.
