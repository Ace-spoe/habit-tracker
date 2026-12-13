const cacheControl = (headerValue) => (req, res, next) => {
  res.set('Cache-Control', headerValue)
  next()
}

const noStorePrivate = cacheControl('private, no-store')
const noCache = cacheControl('no-cache')

module.exports = {
  cacheControl,
  noStorePrivate,
  noCache
}
