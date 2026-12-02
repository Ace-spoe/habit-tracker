// eslint-disable-next-line no-unused-vars
function errorHandler (error, req, res , next){
  if (error.name === 'CastError') {
    return res.status(400).json({ error: 'Malformed ID', message: 'Malformed ID' })
  }
  if (error.name === 'ValidationError') {
    return res.status(400).json({ error: error.message, message: error.message })
  }
  if (error.name === 'MulterError' || error.statusCode === 400) {
    return res.status(400).json({ error: error.message, message: error.message })
  }
  res.status(error.statusCode || 500).json({
    error: error.message,
    message: error.message
  })
}

module.exports = errorHandler