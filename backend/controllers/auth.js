const { validationResult } = require('express-validator');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

const { throwError, raiseError } = require('../utils/errorHandler');

const User = require('../models/user');

exports.signup = (req, res, next) => {
  const errors = validationResult(req);

  if (!errors.isEmpty()) {
    throwError('Validation Failed', { data: errors.array() });
  }

  const email = req.body.email;
  const password = req.body.password;
  const name = req.body.name;

  bcrypt
    .hash(password, 12)
    .then(hashedPw => {
      const user = new User({ email: email, password: hashedPw, name });
      return user.save();
    })
    .then(result => {
      res.status(201).json({ message: 'User created', userId: result._id });
    })
    .catch(err => {
      raiseError(err, next, {});
    });
};

exports.login = (req, res, next) => {
  const email = req.body.email;
  const password = req.body.password;
  let loadedUser;

  User.findOne({ email: email })
    .then(user => {
      if (!user) {
        throwError('User with that email is not found', { statusCode: 401 });
      }

      loadedUser = user;
      return bcrypt.compare(password, user.password);
    })
    .then(isEqual => {
      if (!isEqual) {
        throwError('Wrong Password', { statusCode: 401 });
      }

      const token = jwt.sign(
        {
          email: loadedUser.email,
          userId: loadedUser._id.toString()
        },
        process.env.SECRET_KEY,
        { expiresIn: '1h' }
      );

      res.status(200).json({ token: token, userId: loadedUser._id.toString() });
    })
    .catch(err => raiseError(err, next, {}));
};

exports.getUserStatus = (req, res, next) => {
  User.findById(req.userId)
    .then(user => {
      if (!user) {
        throwError('User not found', { statusCode: 404 });
      }

      res.status(200).json({ message: 'Status found', status: user.status });
    })
    .catch(err => raiseError(err, next, {}));
};

exports.putUserStatus = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throwError('Validation Failed', { statusCode: 422, data: errors.array() });
  }

  const status = req.body.status;
  User.findById(req.userId)
    .then(user => {
      if (!user) {
        throwError('User not found', { statusCode: 404 });
      }
      user.status = status;

      return user.save();
    })
    .then(result => {
      res
        .status(200)
        .json({ message: 'Status Updated', status: result.status });
    })
    .catch(err => raiseError(err, next, {}));
};
