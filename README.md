# Faceful Hermes

Give every Hermes profile a face.

Faceful Hermes is a single-file plugin for [Hermes Desktop](https://hermes-agent.nousresearch.com/docs/user-guide/desktop). It adds a **Faces** page where you can assign, replace, or remove a profile avatar — including the `default` profile.

## What it does

- lists every profile route exposed by the current Hermes Desktop connection registry;
- keeps profiles with the same name on different connections distinct;
- uploads PNG, JPEG, or WebP images up to 2 MB;
- stores each avatar in the profile's canonical server-side `assets/` directory through `profiles.set_asset`;
- makes the avatar available to every client and Hermes surface that reads `profiles.get_asset`.

No plugin-specific avatar database is involved. The profile owns its face; the plugin is merely the control surface.

## Install

[Install Faceful Hermes in Hermes Desktop](hermes://plugin/install?repo=nchursin/faceful-hermes)

The link opens Hermes' confirmation dialog; it does not install code silently.

Or install it manually in Hermes Desktop:

1. Open **Settings → Plugins**.
2. Choose **Install from Git**.
3. Enter `nchursin/faceful-hermes`.
4. Enable **Faceful Hermes** if it is not already enabled.
5. Open **Faces** from the sidebar or command palette.

Hermes can also load the repository's root `plugin.js` directly as a disk plugin. See the official [Desktop Plugin SDK documentation](https://hermes-agent.nousresearch.com/docs/developer-guide/desktop-plugin-sdk) for manual installation details.

## Compatibility

Faceful Hermes requires a Hermes Desktop/runtime combination that provides:

- `host.profileRoutes()`;
- registry-routed `host.requestProfile()`;
- the gateway RPC methods `profiles.get_asset` and `profiles.set_asset`.

These APIs are feature requirements rather than a guessed version number. Hermes moves quickly enough without us adding numerology.

## Current Hermes limitation

Hermes already consumes canonical profile avatars in some places, including inter-agent delivery notices. The public Desktop Plugin SDK does **not currently expose a contribution area for the core profile rail/avatar slot**. Faceful Hermes therefore manages the canonical images but does not monkey-patch the profile rail DOM.

Adding avatar rendering to that rail cleanly requires a generic upstream Hermes hook or native core support. DOM mutation would be brittle, unsupported, and likely to break on an unrelated Desktop refactor.

## Development

Requirements: Node.js 22 or newer.

```bash
npm test
```

The test harness evaluates the real uncompiled plugin as an ESM module with mocked Hermes SDK imports. It covers profile-route identity, RPC targeting, image validation/conversion, and plugin registration.

## Security

Desktop plugins execute with the authority of the Hermes renderer. Install only code you trust. Faceful Hermes sends image data only to the selected profile's Hermes gateway through the official profile asset RPC.

## License

[MIT](LICENSE)
