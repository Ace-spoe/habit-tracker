const SECTIONS = ['body', 'params', 'query']

/**
 * Express middleware that validates req.body, req.params, and req.query against Zod schemas.
 * On failure returns HTTP 400 with { error: { code: 'VALIDATION_ERROR', message, details } }.
 */
const validate = (schemas) => (req, res, next) => {
  const details = []

  for (const section of SECTIONS) {
    const schema = schemas[section]
    if (!schema) continue

    const input = req[section] ?? {}
    const result = schema.safeParse(input)

    if (!result.success) {
      for (const issue of result.error.issues) {
        const path = issue.path.length > 0
          ? `${section}.${issue.path.join('.')}`
          : section
        details.push({
          path,
          message: issue.message
        })
      }
      continue
    }

    if (section === 'query') {
      // Express 5 defines req.query as a getter on the prototype; shadow it safely on the instance.
      Object.defineProperty(req, 'query', {
        value: result.data,
        writable: true,
        enumerable: true,
        configurable: true
      })
    } else {
      req[section] = result.data
    }
  }

  if (details.length > 0) {
    return res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid request data',
        details
      }
    })
  }

  next()
}

module.exports = validate
