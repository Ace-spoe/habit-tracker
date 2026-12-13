const path = require('node:path')
const dns = require('node:dns')
const dotenv = require('dotenv')
const mongoose = require('mongoose')

dotenv.config({ path: path.join(__dirname, '..', '.env.test') })

if (process.env.USE_CUSTOM_DNS === 'true') {
  dns.setServers(['1.1.1.1', '8.8.8.8'])
}

async function connectTestDB() {
  const uri = process.env.TEST_MONGO_URI
  if (!uri) {
    throw new Error(
      'TEST_MONGO_URI is not set. Add it to server/.env.test (e.g., a dedicated habitflow_test database) or pass it via the environment.'
    )
  }
  const isLocalHost =
    /^mongodb:\/\/(127\.0\.0\.1|localhost)(:|\/)/i.test(uri)
  const options = isLocalHost
    ? { serverSelectionTimeoutMS: 5000, family: 4, directConnection: true }
    : { serverSelectionTimeoutMS: 5000, family: 4 }
  await mongoose.connect(uri, options)
}

async function clearTestDB() {
  const collections = mongoose.connection.collections
  for (const key of Object.keys(collections)) {
    await collections[key].deleteMany({})
  }
}

async function disconnectTestDB() {
  await mongoose.connection.close()
}

module.exports = {
  connectTestDB,
  clearTestDB,
  disconnectTestDB
}
