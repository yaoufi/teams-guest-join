import { registerPlugin } from '@pexip/plugin-api';
import { base32Encode } from './base32';
import {
  DEFAULT_PEXIP_DOMAIN,
  DEFAULT_CUSTOMER_ID,
  DEFAULT_PROTOCOL,
} from './constants';

const SETTINGS_KEY_DOMAIN = 'tgj-pexip-domain';
const SETTINGS_KEY_CUSTOMER_ID = 'tgj-customer-id';
const SETTINGS_KEY_PROTOCOL = 'tgj-protocol';

const plugin = await registerPlugin({ id: 'teams-guest-join', version: 0 });

async function resolveConfig() {
  let pexipDomain = DEFAULT_PEXIP_DOMAIN;
  let customerId = DEFAULT_CUSTOMER_ID;
  let protocol = DEFAULT_PROTOCOL;

  const storedDomain = localStorage.getItem(SETTINGS_KEY_DOMAIN);
  const storedCustomerId = localStorage.getItem(SETTINGS_KEY_CUSTOMER_ID);
  const storedProtocol = localStorage.getItem(SETTINGS_KEY_PROTOCOL);
  if (storedDomain) pexipDomain = storedDomain;
  if (storedCustomerId) customerId = storedCustomerId;
  if (storedProtocol) protocol = storedProtocol;

  try {
    const manifestUrl = new URL('../../manifest.json', window.location.href)
      .href;
    const manifest = (await fetch(manifestUrl, { cache: 'no-store' }).then(
      (r) => r.json(),
    )) as Record<string, unknown>;
    const cfg = manifest.teamsGuestJoin as
      | Record<string, string>
      | undefined;
    if (cfg?.pexipDomain) pexipDomain = cfg.pexipDomain;
    if (cfg?.customerId) customerId = cfg.customerId;
    if (cfg?.protocol) protocol = cfg.protocol;
  } catch {
    /* manifest not reachable in dev */
  }

  return { pexipDomain, customerId, protocol };
}

let config = await resolveConfig();

function buildSipUri(meetingId: string, passcode: string): string {
  const encoded = base32Encode('e|' + passcode).replace(/=+$/, '');
  const domain = config.pexipDomain.replace(/^@/, '');
  const cid = config.customerId;
  return `${meetingId}.${encoded}..${cid}@${domain}`;
}

// ── Toolbar button ──────────────────────────────────────────────────────────
const toolbarBtn = await plugin.ui.addButton({
  position: 'toolbar',
  icon: 'IconPhone',
  tooltip: 'Join Teams Meeting',
  roles: ['chair'],
});

toolbarBtn.onClick.add(async () => {
  try {
    const input = await plugin.ui.showForm({
      title: 'Join Microsoft Teams Meeting',
      description: 'Enter the meeting details from the Teams invite',
      form: {
        elements: {
          meetingId: {
            name: 'Meeting ID',
            type: 'text' as const,
            placeholder: 'e.g. 233000401512795',
          },
          passcode: {
            name: 'Passcode',
            type: 'text' as const,
            placeholder: 'e.g. wMv4Nr12',
          },
        },
        submitBtnTitle: 'Dial',
      },
    });

    const meetingId = String(input.meetingId).replace(/\s+/g, '');
    const passcode = String(input.passcode).trim();

    if (!meetingId || !passcode) {
      await plugin.ui.showToast({
        message: 'Meeting ID and Passcode are required',
      });
      return;
    }

    if (!/^[0-9]{9,17}$/.test(meetingId)) {
      await plugin.ui.showToast({
        message: 'Invalid Meeting ID — enter numbers only (9–17 digits)',
      });
      return;
    }

    if (!/^[a-zA-Z0-9]{6}$|^[a-zA-Z0-9]{8}$/.test(passcode)) {
      await plugin.ui.showToast({
        message: 'Invalid Passcode — must be 6 or 8 alphanumeric characters',
      });
      return;
    }

    const sipUri = buildSipUri(meetingId, passcode);

    await plugin.ui.showToast({ message: `Dialing Teams meeting...` });

    const participant = await plugin.conference.dialOut({
      role: 'GUEST',
      destination: sipUri,
      protocol: config.protocol as 'sip' | 'h323' | 'rtmp' | 'mssip' | 'auto',
      call_type: 'video',
    });

    await plugin.ui.showToast({ message: 'Teams meeting connected!' });

    participant.onDisconnect.add(() => {
      plugin.ui.showToast({
        message: 'Teams meeting participant disconnected',
      });
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    await plugin.ui.showToast({
      message: `Failed: ${msg}`,
      isDanger: true,
    });
  }
});

// ── Settings button ─────────────────────────────────────────────────────────
const settingsBtn = await plugin.ui.addButton({
  position: 'settingsMenu',
  label: 'Teams Guest Join',
  inMeetingOnly: true,
});

settingsBtn.onClick.add(async () => {
  try {
    const input = await plugin.ui.showForm({
      title: 'Teams Guest Join — Settings',
      description: 'Configure the Pexip CVI gateway',
      form: {
        elements: {
          pexipDomain: {
            name: 'Pexip Domain',
            type: 'text' as const,
            placeholder: 'pex.ms',
            value: config.pexipDomain,
          },
          customerId: {
            name: 'Customer ID',
            type: 'text' as const,
            placeholder: 'Leave empty if not required',
            value: config.customerId,
            isOptional: true,
          },
          protocol: {
            name: 'Protocol',
            type: 'select' as const,
            options: [
              { id: 'auto', label: 'Auto' },
              { id: 'sip', label: 'SIP' },
              { id: 'mssip', label: 'MS SIP' },
            ],
          },
        },
        submitBtnTitle: 'Save',
      },
    });

    localStorage.setItem(SETTINGS_KEY_DOMAIN, String(input.pexipDomain));
    localStorage.setItem(SETTINGS_KEY_CUSTOMER_ID, String(input.customerId));
    localStorage.setItem(SETTINGS_KEY_PROTOCOL, String(input.protocol));

    config = await resolveConfig();

    await plugin.ui.showToast({ message: 'Settings saved!' });
  } catch {
    /* form dismissed */
  }
});
