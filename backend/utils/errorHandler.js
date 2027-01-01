function raiseError(err, next, options = { statusCode: 500 }) {
  if (!err.statusCode) {
    err.statusCode = options.statusCode;
  }

  next(err);
}

function throwError(
  msg = 'Failed Error',
  { statusCode = 422, data = null } = {}
) {
  const error = new Error(msg);
  error.statusCode = statusCode;
  if (data) {
    error.data = data;
  }

  throw error;
}

module.exports = { raiseError, throwError };
