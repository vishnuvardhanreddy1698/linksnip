/**
 * Runs a Zod schema over req.body. On failure returns 422 with one message per
 * field, which is what the frontend renders inline.
 */
export function validate(schema) {
  return function validator(req, res, next) {
    const result = schema.safeParse(req.body ?? {})
    if (!result.success) {
      const errors = {}
      for (const issue of result.error.issues) {
        const field = issue.path[0] ?? 'form'
        if (!errors[field]) errors[field] = issue.message
      }
      return res.status(422).json({ error: 'Validation failed', errors })
    }
    req.validated = result.data
    return next()
  }
}
