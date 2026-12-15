<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- Anonymous visitors read a device only through the `get_public_device(uuid)` database function, never by selecting tables. Why: a scan may reveal one device, not the inventory.
- Staff writes go through the browser client under RLS (`is_staff`); roles live in `user_roles`. Why: no privileged server code is needed.
- QR labels use the public deployment origin with `/d/<device id>` through `deviceUrl`; preview origins fall back to that public origin. Why: scans must not open Lovable's preview sign-in.
- The department catalog persists empty departments; forms and filters union it with device department names, and a department rename trigger updates devices under staff RLS. Why: departments can exist before devices without breaking the inventory's text fields.
- All UI copy and the hospital name live in `src/lib/strings.ts`. Why: the interface language may change.
- Label size presets live in `src/lib/labels.ts`; the narrowest layout stacks the QR above the text. Why: five columns must not crowd the text beside the code.
- Spreadsheet import logic is pure and tested in `src/lib/device-import.ts`; unmapped columns are kept in `devices.extra`, except the sheet's own QR tracking columns.
- A device is identified by `devices.device_code` (unique) when it has one; serial numbers may repeat or be missing. Why: real inventories have blank and shared serials.
