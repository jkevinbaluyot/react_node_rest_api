const jwt = require('jsonwebtoken');
const { throwError } = require('../utils/errorHandler');

module.exports = (req, res, next) => {
  const authHeader = req.get('Authorization');
  if (!authHeader) {
    throwError('Not authenticated', { statusCode: 401 });
  }
  const token = authHeader.split(' ')[1];
  let decodedToken;

  try {
    decodedToken = jwt.verify(token, process.env.SECRET_KEY);
  } catch (err) {
    err.statusCode = 401;
    throw err;
  }

  if (!decodedToken) {
    throwError('Not authenticated', { statusCode: 401 });
  }

  req.userId = decodedToken.userId;
  next();
};
