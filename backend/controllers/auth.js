const { validationResult } = require('express-validator');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

const { throwError, raiseError } = require('../utils/errorHandler');

const User = require('../models/user');

exports.signup = async (req, res, next) => {
  const errors = validationResult(req);

  if (!errors.isEmpty()) {
    throwError('Validation Failed', { data: errors.array() });
  }

  const email = req.body.email;
  const password = req.body.password;
  const name = req.body.name;

  try {
    const hashedPw = await bcrypt.hash(password, 12);
    const user = new User({ email: email, password: hashedPw, name });

    await user.save();

    res.status(201).json({ message: 'User created', userId: user._id });
  } catch (err) {
    raiseError(err, next);
  }
};

exports.login = async (req, res, next) => {
  const email = req.body.email;
  const password = req.body.password;

  try {
    const user = await User.findOne({ email: email });
    if (!user) {
      throwError('User with that email is not found', { statusCode: 401 });
    }
    const isEqual = await bcrypt.compare(password, user.password);
    if (!isEqual) {
      throwError('Wrong Password', { statusCode: 401 });
    }

    const token = jwt.sign(
      {
        email: user.email,
        userId: user._id.toString()
      },
      process.env.SECRET_KEY,
      { expiresIn: '1h' }
    );

    res.status(200).json({ token: token, userId: user._id.toString() });
  } catch (err) {
    raiseError(err, next);
  }
};

exports.getUserStatus = async (req, res, next) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) {
      throwError('User not found', { statusCode: 404 });
    }

    res.status(200).json({ message: 'Status found', status: user.status });
  } catch (err) {
    raiseError(err, next, {});
  }
};

exports.putUserStatus = async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throwError('Validation Failed', { statusCode: 422, data: errors.array() });
  }
  const status = req.body.status;

  try {
    const user = await User.findById(req.userId);
    if (!user) {
      throwError('User not found', { statusCode: 404 });
    }
    user.status = status;

    await user.save();

    res.status(200).json({ message: 'Status Updated', status: user.status });
  } catch (err) {
    raiseError(err, next, {});
  }
};
