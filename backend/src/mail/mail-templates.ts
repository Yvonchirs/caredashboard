import type { MailMessage } from './mail.service.js';
import type { ExpenseKind } from '../entities/index.js';

const escape = (value: string) => value.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

function layout(heading: string, intro: string, link: string, action: string, footer: string) {
  const html = `<div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;color:#090015">
  <div style="background:#241E4E;padding:18px 24px;color:#fff;font-weight:bold;letter-spacing:.04em">CARE Rwanda · Activity Board</div>
  <div style="padding:24px;background:#FFF8EE">
    <h1 style="font-size:22px;margin:0 0 12px">${escape(heading)}</h1>
    <p style="line-height:1.5;margin:0 0 20px">${escape(intro)}</p>
    <p style="margin:0 0 20px"><a href="${escape(link)}" style="background:#EB7100;color:#090015;padding:12px 24px;border-radius:999px;text-decoration:none;font-weight:bold;display:inline-block">${escape(action)}</a></p>
    <p style="font-size:13px;color:#3d3650;line-height:1.5;margin:0 0 8px">Or paste this link into your browser:<br>${escape(link)}</p>
    <p style="font-size:13px;color:#3d3650;line-height:1.5;margin:0">${escape(footer)}</p>
  </div></div>`;
  return { html, text: `${heading}\n\n${intro}\n\n${action}: ${link}\n\n${footer}\n` };
}

export function welcomeEmail(name: string, to: string, link: string, hours: number): MailMessage {
  const { html, text } = layout(
    `Welcome, ${name.split(' ')[0]}`,
    'An account has been created for you on the CARE Rwanda Activity Board, where you log field activities and say where you are working. Choose your password to get started.',
    link,
    'Set your password',
    `This link works for ${hours} hours. If you weren't expecting this email, you can ignore it.`,
  );
  return { to, subject: 'Your CARE Rwanda Activity Board account', text, html };
}

/** Password reset emails always come from the dashboard mailbox. */
const RESET_FROM = 'CARE Dashboard <dashboard@care.org.rw>';

export function resetEmail(name: string, to: string, link: string, hours: number): MailMessage {
  const { html, text } = layout(
    'Reset your password',
    `Hi ${name.split(' ')[0]}, we received a request to reset your CARE Dashboard password. Choose a new one with the button below.`,
    link,
    'Choose a new password',
    `This link works for ${hours} ${hours === 1 ? 'hour' : 'hours'} and can be used once. If you didn't ask for it, you can ignore this email and your password stays the same.`,
  );
  return { from: RESET_FROM, to, subject: 'Reset your CARE Dashboard password', text, html };
}

export function travelRequestEmail(
  to: string,
  managerName: string,
  travellerName: string,
  summary: string,
  link: string,
  resubmitted = false,
): MailMessage {
  const { html, text } = layout(
    'Travel request to approve',
    `Hi ${managerName.split(' ')[0]}, ${travellerName} has ${resubmitted ? 'edited and resubmitted their request for' : 'asked for'} travel authorization: ${summary}. Please review it and approve or reject it.`,
    link,
    'Review the request',
    'You get this email because you are their line manager on the Activity Board.',
  );
  return { to, subject: `Travel request from ${travellerName}`, text, html };
}

export function travelDecisionEmail(to: string, travellerName: string, approved: boolean, approverName: string, summary: string, link: string): MailMessage {
  const verb = approved ? 'approved' : 'rejected';
  const { html, text } = layout(
    `Travel request ${verb}`,
    `Hi ${travellerName.split(' ')[0]}, ${approverName} has ${verb} your travel request: ${summary}.`,
    link,
    'View the request',
    approved ? 'You can print the signed-off form from the request page.' : 'The request page shows the reason, if one was given.',
  );
  return { to, subject: `Your travel request was ${verb}`, text, html };
}

export function travelReturnedEmail(to: string, travellerName: string, approverName: string, comment: string, summary: string, link: string): MailMessage {
  const { html, text } = layout(
    'Travel request sent back',
    `Hi ${travellerName.split(' ')[0]}, ${approverName} has sent your travel request back for changes: ${summary}. Their comment: “${comment}”`,
    link,
    'Edit the request',
    'Edit the request and resubmit it, or cancel it.',
  );
  return { to, subject: 'Your travel request was sent back for changes', text, html };
}

const EXPENSE_NOUN: Record<ExpenseKind, string> = { advance: 'travel advance', reimbursement: 'travel expense claim' };

const capitalise = (text: string) => `${text[0].toUpperCase()}${text.slice(1)}`;

/** To each expense controller when a request is submitted or resubmitted. */
export function expenseCheckEmail(
  to: string,
  kind: ExpenseKind,
  controllerName: string,
  requesterName: string,
  resubmitted: boolean,
  summary: string,
  link: string,
): MailMessage {
  const noun = EXPENSE_NOUN[kind];
  const { html, text } = layout(
    `${capitalise(noun)} to check`,
    `Hi ${controllerName.split(' ')[0]}, ${requesterName} has ${resubmitted ? 'edited and resubmitted' : 'submitted'} a ${noun}: ${summary}. Please check it against the policy.`,
    link,
    'Check the request',
    'Once checked it goes to the fund code manager. Any controller can check it; you can also send it back with a comment.',
  );
  return { to, subject: `${capitalise(noun)} from ${requesterName} to check`, text, html };
}

/** To the fund code manager once a controller has checked the request. */
export function expenseRequestEmail(
  to: string,
  kind: ExpenseKind,
  managerName: string,
  requesterName: string,
  controllerName: string,
  summary: string,
  link: string,
): MailMessage {
  const noun = EXPENSE_NOUN[kind];
  const { html, text } = layout(
    `${capitalise(noun)} to approve`,
    kind === 'advance'
      ? `Hi ${managerName.split(' ')[0]}, ${requesterName} has asked for a travel advance charged to a fund code you manage: ${summary}. ${controllerName} has checked it against the policy.`
      : `Hi ${managerName.split(' ')[0]}, ${requesterName} has claimed travel expenses, to be reimbursed from a fund code you manage: ${summary}. ${controllerName} has checked it against the policy.`,
    link,
    'Review the request',
    'You can approve it, reject it or send it back for changes from the request page.',
  );
  return { to, subject: `${requesterName} submitted a ${noun}`, text, html };
}

/** To the requester when a controller or the fund code manager sends the request back. */
export function expenseReturnedEmail(
  to: string,
  kind: ExpenseKind,
  requesterName: string,
  byName: string,
  comment: string,
  summary: string,
  link: string,
): MailMessage {
  const noun = EXPENSE_NOUN[kind];
  const { html, text } = layout(
    `${capitalise(noun)} sent back`,
    `Hi ${requesterName.split(' ')[0]}, ${byName} has sent your ${noun} back for changes: ${summary}. Their comment: “${comment}”`,
    link,
    'Edit the request',
    'Edit the meals and resubmit it, or cancel it.',
  );
  return { to, subject: `Your ${noun} was sent back for changes`, text, html };
}

export function expenseDecisionEmail(
  to: string,
  kind: ExpenseKind,
  requesterName: string,
  approved: boolean,
  approverName: string,
  summary: string,
  link: string,
): MailMessage {
  const noun = EXPENSE_NOUN[kind];
  const verb = approved ? 'approved' : 'rejected';
  const { html, text } = layout(
    `${capitalise(noun)} ${verb}`,
    `Hi ${requesterName.split(' ')[0]}, ${approverName} has ${verb} your ${noun}: ${summary}.`,
    link,
    'View the request',
    approved
      ? kind === 'advance'
        ? 'Contact finance to collect the advance.'
        : 'Finance will reimburse you.'
      : 'The request page shows the reason, if one was given.',
  );
  return { to, subject: `Your ${noun} was ${verb}`, text, html };
}
