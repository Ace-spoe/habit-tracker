const jwt = require('jsonwebtoken')

const authmiddleware = (req, res, next) => {
  try {
    const token = req.cookies.token

    if (!token) {
      return res.status(401).json({
        error: {
          code: 'UNAUTHORIZED',
          message: 'Unauthorized user'
        }
      })
    }

    let decodedTokenInfo

    try {
      decodedTokenInfo = jwt.verify(token, process.env.JWT_SECRET)
    } catch {
      return res.status(401).json({
        error: {
          code: 'UNAUTHORIZED',
          message: 'Unauthorized user'
        }
      })
    }

    req.userInfo = decodedTokenInfo
    next()
  } catch (err) {
    next(err)
  }
}

module.exports = authmiddleware
