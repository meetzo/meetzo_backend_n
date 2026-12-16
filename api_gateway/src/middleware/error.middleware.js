export const notFoundHandler = (req, res) => {
  return res.status(404).json({
    success: false,
    message: "API route not found",
  });
};

export const errorHandler = (err, req, res, next) => {
  console.error("[API Gateway]", err.message);

  if (res.headersSent) {
    return next(err);
  }

  return res.status(500).json({
    success: false,
    message: "Internal gateway error",
  });
};
