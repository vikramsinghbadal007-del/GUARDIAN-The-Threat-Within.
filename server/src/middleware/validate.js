export function validateBody(schema) {
  return (req, res, next) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      const issues = parsed.error.issues.map((i) => ({
        field: i.path.join('.'),
        message: i.message,
      }));
      return res.status(400).json({
        error: issues[0]?.message || 'Validation failed',
        details: issues,
      });
    }
    req.validated = parsed.data;
    next();
  };
}
