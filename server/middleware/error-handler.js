// eslint-disable-next-line no-unused-vars
function errorHandler(error, req, res, next) {
  if (error.name === 'CastError') {
    return res.status(400).json({
      error: {
        code: 'INVALID_ID',
        message: 'Malformed ID'
      }
    })
  }

  if (error.name === 'ValidationError') {
    return res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: error.message
      }
    })
  }

  if (error.name === 'MulterError' || error.statusCode === 400) {
    return res.status(400).json({
      error: {
        code: error.code || 'BAD_REQUEST',
        message: error.message
      }
    })
  }

  const statusCode = error.statusCode || 500
  const payload = {
    code: error.code || 'INTERNAL_ERROR',
    message: error.message || 'Internal server error'
  }
  if (error.details) {
    payload.details = error.details
  }

  return res.status(statusCode).json({ error: payload })
}

module.exports = errorHandler
