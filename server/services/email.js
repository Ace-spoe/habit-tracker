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

async function sendWeeklyReviewEmail({ to, username, review }) {
  const safeName = username || 'there'
  const subject = `Your HabitFlow weekly review (${review.startDateKey} to ${review.endDateKey})`
  const bestDayLine = review.bestDay
    ? `Best day: ${review.bestDay.label} (${review.bestDay.completed} check-ins)`
    : 'Best day: Still building data'

  const textContent = [
    `Hi ${safeName},`,
    `Here is your calm weekly snapshot (${review.startDateKey} to ${review.endDateKey}):`,
    `- Completion rate: ${review.completionRate}% (${review.completedCount}/${review.scheduledCount})`,
    `- Longest streak: ${review.longestStreak} days`,
    `- ${bestDayLine}`,
    `Win: ${review.win}`,
    `Suggestion: ${review.suggestion}`
  ].join('\n\n')

  const htmlContent = [
    `<p>Hi ${safeName},</p>`,
    `<p>Here is your calm weekly snapshot (${review.startDateKey} to ${review.endDateKey}):</p>`,
    '<ul>',
    `<li><strong>Completion rate:</strong> ${review.completionRate}% (${review.completedCount}/${review.scheduledCount})</li>`,
    `<li><strong>Longest streak:</strong> ${review.longestStreak} days</li>`,
    `<li><strong>${bestDayLine}</strong></li>`,
    '</ul>',
    `<p><strong>Win:</strong> ${review.win}</p>`,
    `<p><strong>Suggestion:</strong> ${review.suggestion}</p>`
  ].join('')

  return sendEmail({ to, subject, htmlContent, textContent })
}

module.exports = {
  sendEmail,
  sendPasswordResetEmail,
  sendWeeklyReviewEmail
}
