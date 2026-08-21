# Faceful Hermes

> [!CAUTION]
> **Version 0 is disabled. Do not install or enable it.** The avatar UI has not been validated safely across Hermes Desktop's multi-profile and multi-connection topologies. Two incident reports showed profiles disappearing from the Desktop rail. Backend profile files were not deleted, but a plugin must not destabilize the primary navigation merely because the bytes survived.

Faceful Hermes is an experimental Hermes Desktop plugin intended to assign a canonical server-backed avatar to each Hermes profile, including `default`.

## Current status

The public `main` branch is a fail-safe no-op:

- disabled by default;
- registers no route, sidebar item, or command;
- performs no gateway RPC;
- does not read or write profile assets.

The functional prototype is intentionally not exposed while the required SDK contract is unsafe or incomplete.

## Why version 0 was disabled

The prototype tried two Hermes APIs:

1. `host.profileRoutes()` can call `refreshProfiles()` and overwrite Desktop's shared profile roster. In affected topologies this collapses the profile rail even though profile directories remain on disk.
2. `host.request('profiles.list')` avoids that shared-store mutation, but it enumerates only the currently scoped backend in some multi-profile gateway layouts. It cannot reliably represent every Desktop profile route.

Falling back from the second API to the first would restore apparent coverage by restoring the original failure mode. That is not compatibility; it is a trap with branching logic.

Development should resume only after Hermes exposes a side-effect-free route enumeration API, or a native profile-avatar contribution slot, and the complete path is exercised against a real multi-profile Desktop installation.

## If you installed an earlier version

1. Disable **Faceful Hermes** in **Settings → Plugins**.
2. Restart Hermes Desktop.
3. Do not delete or recreate profile directories.
4. Update the checkout with `git pull --ff-only`; the current version is inert.

Canonical avatars written by the prototype live under each profile's `assets/` directory. They are ordinary image files and are not profile definitions.

## Intended future behavior

If the SDK gains a safe contract, Faceful Hermes may return with:

- explicit support for `default` and named profiles;
- PNG, JPEG, and WebP uploads up to 2 MB;
- canonical `profiles.get_asset` / `profiles.set_asset` storage;
- assign, replace, and remove actions;
- real Desktop integration tests rather than permissive RPC mocks.

## License

MIT — see [LICENSE](LICENSE).
