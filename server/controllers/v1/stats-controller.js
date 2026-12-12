const getOverview = async (req, res, next) => {
  try {
    const { range } = req.query
    res.status(200).json({
      range,
      overallRate: 0,
      habits: []
    })
  } catch (error) {
    next(error)
  }
}

module.exports = {
  getOverview
}
