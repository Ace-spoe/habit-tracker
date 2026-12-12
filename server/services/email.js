const { logger } = require('../config/logger')

const BREVO_EMAIL_ENDPOINT = 'https://api.brevo.com/v3/smtp/email'

function parseSender(emailFrom) {
  const raw = (emailFrom || '').trim()
  if (!raw) {
    return { name: 'HabitFlow', email: 'noreply@habitflow.app' }
  }
  const match = raw.match(/^(.*)<([^>]+)>$/)
  if (match) {
    return {
      name: match[1].trim() || 'HabitFlow',
      email: match[2].trim()
    }
  }
  return { name: 'HabitFlow', email: raw }
}

/**
 * Send a transactional email via the Brevo HTTPS REST API.
 * Falls back to structured logging in dev/test when BREVO_API_KEY is unset.
 */
async function sendEmail({ to, subject, htmlContent, textContent }) {
  const apiKey = process.env.BREVO_API_KEY
  if (!apiKey) {
    logger.info(
      { to, subject, devFallback: true },
      'BREVO_API_KEY not set; skipping external email send'
    )
    return { skipped: true }
  }

  const sender = parseSender(process.env.EMAIL_FROM)
  const response = await fetch(BREVO_EMAIL_ENDPOINT, {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'content-type': 'application/json',
      'api-key': apiKey
    },
    body: JSON.stringify({
      sender,
      to: [{ email: to }],
      subject,
      htmlContent,
      textContent
    })
  })

  if (!response.ok) {
    const errorBody = await response.text().catch(() => '')
    const err = new Error(`Brevo email request failed (${response.status}): ${errorBody}`)
    err.statusCode = 502
    err.code = 'EMAIL_DELIVERY_FAILED'
    throw err
  }

  return response.json().catch(() => ({ ok: true }))
}

async function sendPasswordResetEmail({ to, resetUrl }) {
  const subject = 'Reset your HabitFlow password'
  const textContent = [
    'We received a request to reset your HabitFlow password.',
    `Reset your password using this link (valid for 1 hour): ${resetUrl}`,
    'If you did not request this, you can safely ignore this email.'
  ].join('\n\n')

  const htmlContent = [
    '<p>We received a request to reset your HabitFlow password.</p>',
    `<p><a href="${resetUrl}">Reset your password</a> (this link expires in 1 hour).</p>`,
    '<p>If you did not request this, you can safely ignore this email.</p>'
  ].join('')

  return sendEmail({ to, subject, htmlContent, textContent })
}

module.exports = {
  sendEmail,
  sendPasswordResetEmail
}
