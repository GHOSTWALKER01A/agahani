import { humanize } from '@agahani/shared';

const NEEL = '#1F2E5A';
const HALDI = '#E0A21B';

export function otpEmail(params: { name: string; code: string; minutes: number }) {
  const { name, code, minutes } = params;
  const subject = `${code} is your Agahani sign-in code`;
  const text = `Namaste ${name},\n\nYour Agahani sign-in code is ${code}. It expires in ${minutes} minutes.\n\nIf you did not try to sign in, ignore this email — your account stays safe.\n\n— Agahani sourcing desk`;
  const html = `<!doctype html>
<html lang="en"><body style="margin:0;background:#F3F4F7;font-family:Mukta,'Segoe UI',Arial,sans-serif;color:#2A211C">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 12px">
    <tr><td align="center">
      <table role="presentation" width="480" cellpadding="0" cellspacing="0" style="max-width:480px;background:#FFFFFF;border-radius:10px;overflow:hidden;border:1px solid #E4E0DA">
        <tr><td style="background:${NEEL};padding:20px 28px;border-bottom:4px double ${HALDI}">
          <span style="font-size:26px;color:${HALDI};font-family:'Rozha One',Georgia,serif">अगहनी</span>
          <span style="font-size:13px;color:#C9D1E6;margin-left:10px">Agahani sourcing desk</span>
        </td></tr>
        <tr><td style="padding:28px">
          <p style="margin:0 0 12px;font-size:16px">Namaste ${escapeHtml(name)},</p>
          <p style="margin:0 0 20px;font-size:15px;line-height:1.6">Use this code to sign in to the Agahani dashboard. It expires in ${minutes} minutes.</p>
          <p style="margin:0 0 24px;font-size:34px;letter-spacing:10px;font-weight:700;color:${NEEL}">${code}</p>
          <p style="margin:0;font-size:13px;line-height:1.6;color:#7A716A">If you didn’t try to sign in, ignore this email. Nobody can sign in without this code.</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;
  return { subject, text, html };
}

export function otpSms(code: string, minutes: number) {
  return `${code} is your Agahani sign-in code. Valid for ${minutes} min. Do not share it with anyone.`;
}

/** Bilingual status update for farmers. Must match a DLT-approved template before going live in India. */
export function requestStatusSms(params: { firstName: string; ticketNo: string; status: string }) {
  const hi: Record<string, string> = {
    ACKNOWLEDGED: 'दर्ज कर लिया गया है',
    IN_PROGRESS: 'पर काम चल रहा है',
    ON_HOLD: 'अभी रोका गया है',
    RESOLVED: 'का समाधान हो गया है',
    REJECTED: 'स्वीकार नहीं हो सका',
    CLOSED: 'बंद कर दिया गया है',
  };
  return `नमस्ते ${params.firstName}, आपका अनुरोध ${params.ticketNo} ${hi[params.status] ?? 'अपडेट हुआ है'}। Agahani: request ${params.ticketNo} is now ${humanize(params.status).toLowerCase()}.`;
}

/** Bilingual invitation to an internet call. Must match a DLT-approved template before going live in India. */
export function callInviteText(params: {
  firstName: string;
  callerName: string;
  url: string;
  minutes: number;
}) {
  const { firstName, callerName, url, minutes } = params;
  // Hindi text fits 67 characters in each part of a long SMS, and every part is charged: keep it to two.
  return `${firstName} जी, Agahani से ${callerName} का कॉल। ${minutes} मिनट में खोलें / Open to talk: ${url}`;
}

function escapeHtml(s: string) {
  return s.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );
}
