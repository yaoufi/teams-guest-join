# Teams Guest Join — Pexip Webapp3 Plugin

A Pexip Webapp3 plugin that lets a conference host dial out to a Microsoft Teams meeting via SIP, using Pexip's CVI (Cloud Video Interop) gateway.

The host clicks a toolbar button, enters a Teams **Meeting ID** and **Passcode**, and the plugin constructs the appropriate SIP URI and dials out automatically.

## How It Works

1. The host enters the Meeting ID and Passcode from a Teams invite.
2. The passcode is Base32-encoded and embedded in a SIP URI:
   ```
   {meetingId}.{base32passcode}..{customerId}@{pexipDomain}
   ```
3. The plugin calls `dialOut()` to connect a guest participant into the Teams meeting.

## Requirements

- Pexip Infinity with Webapp3 and plugin support
- A configured CVI gateway (e.g. `pex.ms`)
- The user must have the **host/chair** role in the conference

## Configuration

The plugin resolves settings in this order (last wins):

1. **Defaults** — `pex.ms`, empty customer ID, `auto` protocol
2. **localStorage** — user-configured via the in-meeting Settings menu
3. **Branding manifest** — admin-controlled values in `manifest.json`

| Setting | Description | Default |
|---------|-------------|---------|
| Pexip Domain | CVI gateway domain | `pex.ms` |
| Customer ID | Tenant identifier for the gateway | *(empty)* |
| Protocol | `auto`, `sip`, or `mssip` | `auto` |

To set admin defaults, edit `teamsGuestJoin` in the branding `manifest.json`:

```json
{
  "teamsGuestJoin": {
    "pexipDomain": "pex.ms",
    "customerId": "your-customer-id",
    "protocol": "auto"
  }
}
```

## Development

```bash
npm install
npm start        # Dev server on http://localhost:5175
```

Load the plugin in Webapp3 by pointing to `https://localhost:5175/index.html` in your Webapp3 plugin settings.

## Build & Deploy

### 1. Build the plugin

```bash
npm run build    # Output in dist/
```

### 2. Create the branding package

Copy the built files into the branding package structure:

```
branding-package/
  webapp3/branding/
    manifest.json
    plugins/teams-guest-join/
      index.html
      assets/main-XXXX.js
```

Then zip it:

```powershell
.\build-branding.ps1
```

### 3. Upload to Pexip

Upload `branding.zip` to your Pexip Management Node under **Web App** > **Branding**.

## Project Structure

```
src/
  main.ts          Plugin entry point — UI, config, dial-out logic
  base32.ts        RFC 4648 Base32 encoder for passcode embedding
  constants.ts     Default configuration values
branding-package/  Ready-to-zip branding structure for deployment
build-branding.ps1 PowerShell script to create branding.zip
```

## License

MIT
