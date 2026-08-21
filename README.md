# Faceful Hermes

Give every Hermes profile a face.

Faceful Hermes is a single-file plugin for [Hermes Desktop](https://hermes-agent.nousresearch.com/docs/user-guide/desktop). It adds a **Faces** page where you can assign, replace, or remove a profile avatar — including the `default` profile.

> [!WARNING]
> **Version 0 — experimental software.** Not every Hermes Desktop version, profile layout, remote backend, or multi-connection topology has been tested. Back up your Hermes home before trying it. The plugin installs disabled by default; enable it only after reading this warning. If profiles disappear from the Desktop rail, disable Faceful Hermes and restart Desktop. Do not delete profile directories or run cleanup commands.

## What it does

- lists profiles reported by the currently active Hermes backend, including `default`;
- uploads PNG, JPEG, or WebP images up to 2 MB;
- stores each avatar in the profile's canonical server-side `assets/` directory through `profiles.set_asset`;
- makes the avatar available to every client and Hermes surface that reads `profiles.get_asset`.

No plugin-specific avatar database is involved. The profile owns its face; the plugin is merely the control surface.

## Install

### One-click install

[Install Faceful Hermes in Hermes Desktop](hermes://plugin/install?repo=nchursin/faceful-hermes)

The link opens Hermes' confirmation dialog; it does not install code silently. If your browser does not open custom links, paste this URI into a browser address bar or use the manual method below:

```text
hermes://plugin/install?repo=nchursin/faceful-hermes
```

### Manual install

1. Open **Settings → Plugins → Open plugins folder**.
2. Open a terminal in that folder.
3. Clone the repository into a directory named exactly `faceful-hermes`:

   ```bash
   git clone https://github.com/nchursin/faceful-hermes.git faceful-hermes
   ```

4. Return to Hermes and choose **Rescan**.
5. Enable **Faceful Hermes** if it is not already enabled.
6. Open **Faces** from the sidebar or command palette.

The exact folder name matters because Hermes requires a disk plugin's directory to match its `id`.

## Change a profile avatar

1. Open **Faces** from the Hermes sidebar. You can also press `⌘K` / `Ctrl+K` and run **Faces: manage profile avatars**.
2. Find the profile you want to edit. The `default` profile is listed too. Version 0 shows profiles from the currently active backend only.
3. Select **Choose image** and pick a PNG, JPEG, or WebP file no larger than 2 MB.
4. Wait for the success notification. The preview updates immediately after Hermes stores the image in that profile's canonical server-side assets.

To change an existing avatar, select **Replace** and choose another image. To return a profile to its generated initial, select **Remove**.

The avatar belongs to the selected profile, not to this plugin's local settings. Other Hermes clients and surfaces that support canonical profile avatars can therefore use the same image.

## Compatibility

Faceful Hermes requires a Hermes Desktop/runtime combination that provides:

- gateway access through `host.request()`;
- the gateway RPC methods `profiles.get_asset` and `profiles.set_asset`.

These APIs are feature requirements rather than a guessed version number. Hermes moves quickly enough without us adding numerology.

On an older backend, Faces fails closed with a compatibility error. It does **not** fall back to `host.profileRoutes()`, because that SDK path can refresh the shared Desktop profile roster and hide profiles from the rail. Update through **Settings → About → Update now** or run **Update Hermes** from the command palette, restart Desktop, and try again.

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
