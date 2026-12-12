const express = require('express')
const {
  uploadProfilePicture,
  deleteProfilePicture,
  changePassword,
  updateProfile
} = require('../../controllers/user-controller')
const authmiddleware = require('../../middleware/auth-middleware')
const validate = require('../../middleware/validate')
const { changePasswordSchema, updateProfileSchema } = require('../../schemas/user.schema')
const { emptyQueryV1Schema } = require('../../schemas/v1.schema')
const upload = require('../../config/multer')

const userRouter = express.Router()

userRouter.use(authmiddleware)

userRouter.patch('/profile', validate(updateProfileSchema), updateProfile)
userRouter.post('/change-password', validate(changePasswordSchema), changePassword)
userRouter.patch('/profile-picture', validate(emptyQueryV1Schema), upload.single('profilePicture'), uploadProfilePicture)
userRouter.delete('/profile-picture', validate(emptyQueryV1Schema), deleteProfilePicture)

module.exports = userRouter
