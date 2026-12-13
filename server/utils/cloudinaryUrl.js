const AVATAR_TRANSFORMATION = 'f_auto,q_auto,w_256,h_256,c_fill,g_face'

function optimizeAvatarUrl(url) {
  if (!url || typeof url !== 'string') {
    return url
  }

  if (!url.includes('res.cloudinary.com') || !url.includes('/upload/')) {
    return url
  }

  if (url.includes(AVATAR_TRANSFORMATION)) {
    return url
  }

  return url.replace('/upload/', `/upload/${AVATAR_TRANSFORMATION}/`)
}

function getAvatarUploadOptions() {
  return {
    folder: 'habit-tracker/profiles',
    transformation: AVATAR_TRANSFORMATION
  }
}

module.exports = {
  AVATAR_TRANSFORMATION,
  optimizeAvatarUrl,
  getAvatarUploadOptions
}
