import { env as bindings } from "cloudflare:workers"
import { getEnv } from "@/env.server"
import { site } from "@/config/site"

type Email = {
  to: string
  subject: string
  heading: string
  body: string
  action: { label: string; url: string }
}

export function escapeHtml(value: string) {
  return value.replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ]!
  )
}

function emailBinding() {
  return (bindings as { EMAIL?: SendEmail }).EMAIL
}

export function isEmailConfigured() {
  return Boolean(emailBinding() && getEnv().EMAIL_FROM)
}

export async function sendEmail(email: Email) {
  const from = getEnv().EMAIL_FROM
  const binding = emailBinding()
  if (!binding || !from) {
    // The link grants access to an account, so it only ever reaches dev logs.
    if (import.meta.env.DEV) {
      console.info(
        `\n[email] ${email.subject}\n  to: ${email.to}\n  ${email.action.url}\n`
      )
    } else {
      console.warn(`Email not configured, dropped: ${email.subject}`)
    }
    return
  }
  await binding.send({
    from,
    to: email.to,
    subject: email.subject,
    text: `${email.heading}\n\n${email.body}\n\n${email.action.label}: ${email.action.url}`,
    html: render(email),
  })
}

function render({ heading, body, action }: Email) {
  return `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:40px 16px;font-family:system-ui,sans-serif;color:#171717;background:#ffffff">
    <div style="max-width:440px;margin:0 auto">
      <p style="font-size:14px;color:#737373">${escapeHtml(site.name)}</p>
      <h1 style="font-size:20px;font-weight:600">${escapeHtml(heading)}</h1>
      <p style="font-size:14px;line-height:1.6">${escapeHtml(body)}</p>
      <p style="margin:24px 0">
        <a href="${escapeHtml(action.url)}" style="display:inline-block;padding:10px 16px;border-radius:6px;background:#171717;color:#fafafa;font-size:14px;text-decoration:none">${escapeHtml(action.label)}</a>
      </p>
    </div>
  </body>
</html>`
}
