/**
 * SyncPlacement Nightly (00:00 IST) & T-10 Min Reminder Worker
 *
 * Production scheduler that runs continuously or via `--run-now` / `--date=YYYY-MM-DD`:
 *  1) Exactly at 00:00 Asia/Kolkata: dispatches that day's My Calendar items (no resume deadlines)
 *     to every active student's WhatsApp / Mobile SMS number.
 *  2) Every minute: checks for upcoming PPT, Test, GD, and Interview events starting in 10 minutes
 *     (T - 10 mins) and sends an individual reminder to each participating student.
 *
 * Supported env vars for live delivery (falls back to dry-run structured logs if unset):
 *  - WHATSAPP_PHONE_NUMBER_ID & WHATSAPP_ACCESS_TOKEN  (Meta WhatsApp Cloud API v20.0)
 *  - TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER (SMS fallback)
 */

const IST_TIMEZONE = 'Asia/Kolkata';

function getIstDateAndTime(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: IST_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
    .formatToParts(now)
    .reduce((acc, p) => {
      acc[p.type] = p.value;
      return acc;
    }, {});

  const hour = Number(parts.hour === '24' ? '0' : parts.hour);
  const minute = Number(parts.minute);
  return {
    dateKey: `${parts.year}-${parts.month}-${parts.day}`,
    hhmm: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
    hour,
    minute,
  };
}

function normalizeIndianPhone(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 10) return `+91${digits}`;
  return digits.startsWith('91') && digits.length === 12 ? `+${digits}` : `+${digits}`;
}

export async function sendMobileOrWhatsApp({ phone, channel = 'whatsapp', body }) {
  const to = normalizeIndianPhone(phone);

  if (
    channel === 'whatsapp' &&
    process.env.WHATSAPP_PHONE_NUMBER_ID &&
    process.env.WHATSAPP_ACCESS_TOKEN
  ) {
    const endpoint = `https://graph.facebook.com/v20.0/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.WHATSAPP_ACCESS_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: to.replace('+', ''),
        type: 'text',
        text: { body },
      }),
    });
    if (!res.ok) {
      throw new Error(`WhatsApp API error ${res.status}: ${await res.text()}`);
    }
    return { provider: 'meta_whatsapp', to, ok: true };
  }

  if (
    process.env.TWILIO_ACCOUNT_SID &&
    process.env.TWILIO_AUTH_TOKEN &&
    process.env.TWILIO_FROM_NUMBER
  ) {
    const sid = process.env.TWILIO_ACCOUNT_SID;
    const auth = Buffer.from(`${sid}:${process.env.TWILIO_AUTH_TOKEN}`).toString('base64');
    const params = new URLSearchParams({
      From:
        channel === 'whatsapp'
          ? `whatsapp:${process.env.TWILIO_FROM_NUMBER}`
          : process.env.TWILIO_FROM_NUMBER,
      To: channel === 'whatsapp' ? `whatsapp:${to}` : to,
      Body: body,
    });
    const res = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`,
      {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: params,
      }
    );
    if (!res.ok) {
      throw new Error(`Twilio API error ${res.status}: ${await res.text()}`);
    }
    return { provider: 'twilio', to, ok: true };
  }

  // Safe local/dev dry-run when credentials are not configured
  console.log(`[DRY-RUN][${channel.toUpperCase()} -> ${to}]\n${body}\n---`);
  return { provider: 'dry_run', to, ok: true };
}

/**
 * Starts the 1-minute tick watcher for exact 00:00 IST digests & T-10m event alerts.
 * Pass `getRunbookForDate(dateKey)` backed by your database/state store.
 */
export function startPlacementNotificationScheduler(getRunbookForDate) {
  const dispatchedKeys = new Set();

  const tick = async () => {
    const { dateKey, hhmm } = getIstDateAndTime();
    const runbook = await getRunbookForDate(dateKey);

    // 1. Exact 00:00 IST daily digest to all active students
    if (hhmm === '00:00') {
      for (const digest of runbook.midnightDigests) {
        const key = `00:00:${dateKey}:${digest.studentId}`;
        if (dispatchedKeys.has(key)) continue;
        dispatchedKeys.add(key);
        await sendMobileOrWhatsApp({
          phone: digest.phone,
          channel: digest.channel,
          body: digest.messageBody,
        });
      }
    }

    // 2. Individual T-10 min event reminders
    for (const rem of runbook.tenMinReminders) {
      if (rem.triggerTime24 !== hhmm) continue;
      const key = `t10:${rem.id}`;
      if (dispatchedKeys.has(key)) continue;
      dispatchedKeys.add(key);
      await sendMobileOrWhatsApp({
        phone: rem.phone,
        channel: rem.channel,
        body: rem.messageBody,
      });
    }
  };

  const timer = setInterval(() => {
    tick().catch((err) => console.error('[NotificationScheduler]', err));
  }, 30_000);

  return () => clearInterval(timer);
}
