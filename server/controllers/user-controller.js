const cloudinary = require('../config/cloudinary')
const HabitUser = require('../models/User')
const bcrypt = require('bcryptjs')
const { optimizeAvatarUrl, getAvatarUploadOptions } = require('../utils/cloudinaryUrl')

const uploadBufferToCloudinary = (buffer) => {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      getAvatarUploadOptions(),
      (error, result) => {
        if (error) return reject(error)
        resolve(result)
      }
    )
    stream.end(buffer)
  })
}

const changePassword = async (req, res, next) => {
  try {
    const { oldPassword, newPassword } = req.body

    const user = await HabitUser.findById(req.userInfo.userId)
    if (!user) {
      return res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: 'User not found'
        }
      })
    }

    const isMatch = await bcrypt.compare(oldPassword, user.password)

    if (!isMatch) {
      return res.status(400).json({
        error: {
          code: 'INVALID_PASSWORD',
          message: 'Old password is not correct'
        }
      })
    }

    const salt = await bcrypt.genSalt(12)
    const newHashedPassword = await bcrypt.hash(newPassword, salt)

    user.password = newHashedPassword
    await user.save()

    res.json({
      success: true,
      message: 'Password Changed succesfully'
    })
  } catch (err) {
    next(err)
  }
}

const deleteProfilePicture = async (req, res, next) => {
  try {
    const user = await HabitUser.findOne({ _id: req.userInfo.userId })

    if (!user) {
      return res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: 'User not found'
        }
      })
    }
    const profilePicture = user.profilePicture?.public_id
    if (!profilePicture) {
      return res.status(400).json({
        error: {
          code: 'BAD_REQUEST',
          message: "User doesn't have profile pricture"
        }
      })
    }

    await cloudinary.uploader.destroy(profilePicture)

    user.profilePicture = {
      public_id: '',
      url: ''
    }

    await user.save()

    res.json({
      success: true,
      message: 'Profile picture deleted sucessfully'
    })
  } catch (err) {
    next(err)
  }
}

const uploadProfilePicture = async (req, res, next) => {
  try {
    if (!req.file || !req.file.buffer) {
      return res.status(400).json({
        error: {
          code: 'BAD_REQUEST',
          message: 'Choose a valid image from your file'
        }
      })
    }
    const user = await HabitUser.findById(req.userInfo.userId)

    if (!user) {
      return res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: 'User not found'
        }
      })
    }

    const oldProfilePicture = user.profilePicture?.public_id
    const newProfilePicture = await uploadBufferToCloudinary(req.file.buffer)
    const optimizedUrl = optimizeAvatarUrl(newProfilePicture.secure_url)

    user.profilePicture = {
      public_id: newProfilePicture.public_id,
      url: optimizedUrl
    }

    await user.save()

    if (oldProfilePicture) {
      await cloudinary.uploader.destroy(oldProfilePicture)
    }

    res.json({
      success: true,
      message: 'Profile picture updated sucessfully',
      imageData: {
        ...newProfilePicture,
        secure_url: optimizedUrl,
        url: optimizedUrl
      }
    })
  } catch (err) {
    next(err)
  }
}


const updateProfile = async (req, res, next) => {
  try {
    const { timezone, reminderSettings, weeklyDigestEnabled } = req.body
    const setFields = {}

    if (timezone !== undefined) {
      setFields.timezone = timezone
    }
    if (weeklyDigestEnabled !== undefined) {
      setFields.weeklyDigestEnabled = weeklyDigestEnabled
    }
    if (reminderSettings !== undefined) {
      if (reminderSettings.pausedAll !== undefined) {
        setFields['reminderSettings.pausedAll'] = reminderSettings.pausedAll
      }
      if (reminderSettings.gentlePushEnabled !== undefined) {
        setFields['reminderSettings.gentlePushEnabled'] = reminderSettings.gentlePushEnabled
      }
      if (reminderSettings.quietHours !== undefined) {
        const { enabled, start, end } = reminderSettings.quietHours
        if (enabled !== undefined) setFields['reminderSettings.quietHours.enabled'] = enabled
        if (start !== undefined) setFields['reminderSettings.quietHours.start'] = start
        if (end !== undefined) setFields['reminderSettings.quietHours.end'] = end
      }
    }

    const user = await HabitUser.findByIdAndUpdate(
      req.userInfo.userId,
      { $set: setFields },
      { new: true, runValidators: true }
    ).select('-password')

    if (!user) {
      return res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: 'User not found'
        }
      })
    }

    res.json({
      success: true,
      message: 'Profile updated successfully',
      userData: user
    })
  } catch (err) {
    next(err)
  }
}

module.exports = {
    uploadProfilePicture ,
    deleteProfilePicture ,
    changePassword,
    updateProfile
}

