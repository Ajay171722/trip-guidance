const notFound = (req, res) => {
  res.status(404).json({ message: 'API route not found.' });
};

const errorHandler = (error, req, res, next) => {
  if (res.headersSent) {
    return next(error);
  }

  let status = error.status || error.statusCode || 500;
  let message = status >= 500 ? 'An unexpected server error occurred.' : error.message;

  if (error.name === 'ValidationError' || error.name === 'CastError' || error instanceof SyntaxError) {
    status = 400;
    message = 'The submitted data is invalid.';
  } else if (error.code === 11000) {
    status = 409;
    message = 'An account with this email already exists.';
  }

  if (status >= 500) {
    console.error(error);
  }

  res.status(status).json({ message });
};

module.exports = { errorHandler, notFound };