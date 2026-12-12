const crypto = require('node:crypto')
const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')

const HabitUser = require('../models/User')
const { sendPasswordResetEmail } = require('../services/email')

const RESET_TOKEN_TTL_MS = 60 * 60 * 1000
const GENERIC_FORGOT_PASSWORD_MESSAGE =
  'If an account with that email exists, a password reset link has been sent.'

const getClientBaseUrl = () => {
  const raw = (process.env.CLIENT_URL || 'http://localhost:5173')
    .split(',')[0]
    .trim()
  return (raw || 'http://localhost:5173').replace(/\/+$/, '')
}

const getCookieOptions = () => {
    const isProduction = process.env.NODE_ENV === 'production'
    return {
        httpOnly: true,
        secure: isProduction,
        sameSite: 'lax'
    }
}

 const register = async  (req , res , next) => {
    try {
        if(!req.body){
        return res.status(400).json({
            success : false ,
            message : "Enter body"
        })
    }

    const { username, email, password, timezone } = req.body

    if(!(username && email && password)){
        return res.status(400).json({
            success : false ,
            message : "Important credentials missing"
        })
    }

    const checkUserExisits = await HabitUser.findOne({
        $or : [{username} ,{email}]
    })

  if (checkUserExisits) {
    return res.status(400).json({
      error: {
        code: 'USER_EXISTS',
        message: 'User with such data exists'
      }
    })
  }

  const salt = await bcrypt.genSalt(12)
    const hashedPassword = await bcrypt.hash(password,salt)

    const newUser = await HabitUser.create({
        username , email , 
        password : hashedPassword,
        role : 'user',
        timezone : timezone || 'UTC'
    })



    res.status(201).json({
        success : true,
        message : 'Registered Successfully!',
        userId : newUser._id
    })


    }catch(err){
        next(err)
    }
}

const login = async (req , res, next) => {
    try{
         if(!req.body){
        return res.status(400).json({
            success : false ,
            message : "Enter body"
        })
        }

    const { email , password } = req.body

    if(!(email && password)){
        return res.status(400).json({
            success : false ,
            message : "Important credentials missing"
        })
    }

    const user = await HabitUser.findOne({email})

  if (!user) {
    return res.status(401).json({
      error: {
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid Email or password'
      }
    })
  }

  const isMatch = await bcrypt.compare(password, user.password)

  if (!isMatch) {
    return res.status(401).json({
      error: {
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid Email or password'
      }
    })
  }

    const accessToken = jwt.sign(
        {
            userId : user._id,
            email : user.email,
            role : user.role
        },
        process.env.JWT_SECRET,
        {
            expiresIn : '1d'
        }
    )

    res.cookie("token", accessToken, {
      ...getCookieOptions(),
      maxAge: 1000 * 60 * 60 * 24
    });

    res.json({
        success : true, 
        message : "logged in successfully",
        userData : {
            _id : user._id,
            username : user.username,
            email : user.email,
            role : user.role,
            timezone : user.timezone || 'UTC',
            profilePicture : user.profilePicture || { url: '', public_id: '' }
        }
    })


    }catch(err){
        next(err)
    }
}

const logout = (req, res, next) => {
  try {
    res.clearCookie('token', getCookieOptions())
    res.json({
      success: true,
      message: 'Logged out successfully'
    })
  } catch (err) {
    next(err)
  }
}

const getMe = async (req, res, next) => {
  try {
    const user = await HabitUser.findById(req.userInfo.userId).select('-password')
    if (!user) {
      return res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: 'User not found'
        }
      })
    }
    res.json({ success: true, userData: user })
  } catch (err) {
    next(err)
  }
}

const forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body
    const user = await HabitUser.findOne({ email })

    if (user) {
      const rawToken = crypto.randomBytes(32).toString('hex')
      const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex')

      user.resetPasswordTokenHash = tokenHash
      user.resetPasswordExpiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS)
      await user.save()

      const resetUrl = `${getClientBaseUrl()}/reset-password?token=${rawToken}`
      await sendPasswordResetEmail({ to: user.email, resetUrl })
    }

    res.status(200).json({
      success: true,
      message: GENERIC_FORGOT_PASSWORD_MESSAGE
    })
  } catch (err) {
    next(err)
  }
}

const resetPassword = async (req, res, next) => {
  try {
    const { token, password } = req.body
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex')

    const user = await HabitUser.findOne({
      resetPasswordTokenHash: tokenHash,
      resetPasswordExpiresAt: { $gt: new Date() }
    }).select('+resetPasswordTokenHash +resetPasswordExpiresAt')

    if (!user) {
      return res.status(400).json({
        error: {
          code: 'INVALID_OR_EXPIRED_TOKEN',
          message: 'Reset link is invalid or has expired'
        }
      })
    }

    const salt = await bcrypt.genSalt(12)
    user.password = await bcrypt.hash(password, salt)
    user.resetPasswordTokenHash = undefined
    user.resetPasswordExpiresAt = undefined
    await user.save()

    res.status(200).json({
      success: true,
      message: 'Password has been reset successfully'
    })
  } catch (err) {
    next(err)
  }
}



module.exports = {
    register ,
    login ,
    logout ,
    getMe,
    forgotPassword,
    resetPassword,
    getCookieOptions
} 