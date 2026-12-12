let cachedWebPush = null
let vapidConfigured = false

async function getWebPush() {
  if (!cachedWebPush) {
    cachedWebPush = await import('web-push')
  }
  if (!vapidConfigured) {
    const publicKey = process.env.VAPID_PUBLIC_KEY
    const privateKey = process.env.VAPID_PRIVATE_KEY
    const subject = process.env.VAPID_SUBJECT
    if (publicKey && privateKey && subject) {
      cachedWebPush.setVapidDetails(subject, publicKey, privateKey)
      vapidConfigured = true
    }
  }
  return cachedWebPush
}

async function sendNotification(subscription, payload) {
  const wp = await getWebPush()
  return wp.sendNotification(subscription, payload)
}

module.exports = {
  sendNotification
}
