const multer = require('multer')

const storage = multer.memoryStorage()

const checkfileType = function (req, file, cb) {
  if (file.mimetype.startsWith('image/')) {
    cb(null, true)
  } else {
    const err = new Error('File type is not image')
    err.statusCode = 400
    cb(err, false)
  }
}

module.exports = multer({
  storage,
  fileFilter: checkfileType,
  limits: { fileSize: 5 * 1024 * 1024 } // 5MB
})
