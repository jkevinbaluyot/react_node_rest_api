const { validationResult } = require('express-validator');
const fs = require('fs');
const path = require('path');

const io = require('../socket');

const Post = require('../models/post');
const User = require('../models/user');

const { raiseError, throwError } = require('../utils/errorHandler');

exports.getPosts = async (req, res, next) => {
  const currentPage = req.query.page || 1;
  const perPage = 2;

  try {
    const totalItems = await Post.find().countDocuments();
    const posts = await Post.find()
      .populate('creator')
      .sort({ createdAt: -1 })
      .skip((currentPage - 1) * perPage)
      .limit(perPage);

    res.status(200).json({
      message: 'Fetched posts successfully',
      posts: posts,
      totalItems: totalItems,
    });
  } catch (err) {
    raiseError(err, next);
  }
};

exports.createPost = async (req, res, next) => {
  try {
    const errors = validationResult(req);

    if (!errors.isEmpty()) {
      console.log(errors);
      throwError('Validation Failed, entered data is incorrect');
    }

    if (!req.file) {
      throwError('No image provided');
    }

    const imageUrl = req.file.path.replace('\\', '/');
    const title = req.body.title;
    const content = req.body.content;

    const post = new Post({
      title: title,
      content: content,
      imageUrl: imageUrl,
      creator: req.userId,
    });

    await post.save();

    const user = await User.findById(req.userId);
    user.posts.push(post);

    await user.save();

    io.getIO().emit('posts', {
      action: 'create',
      post: { ...post._doc, creator: { _id: req.userId, name: user.name } },
    });

    res.status(201).json({
      message: 'Post created successfully!',
      post: post,
      creator: { _id: user._id, name: user.name },
    });
  } catch (err) {
    raiseError(err, next);
  }
};

exports.getPost = async (req, res, next) => {
  const postId = req.params.postId;

  try {
    const post = await Post.findById(postId);
    if (!post) {
      throwError('Could not find post', { statusCode: 404 });
    }

    res.status(200).json({ message: 'Post fetched', post: post });
  } catch (err) {
    raiseError(err, next);
  }
};

exports.putPost = async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throwError('Validation failed entered data is incorrect.');
  }

  const postId = req.params.postId;
  const title = req.body.title;
  const content = req.body.content;
  let imageUrl = req.body.image;

  try {
    if (req.file) {
      imageUrl = req.file.path.replace('\\', '/');
    }

    if (!imageUrl) {
      throwError('No file picked.');
    }

    const post = await Post.findById(postId);

    if (!post) {
      throwError('Could not find post', { statusCode: 404 });
    }

    if (post.creator._id.toString() !== req.userId) {
      throwError('Not authorized', { statusCode: 403 });
    }

    if (imageUrl !== post.imageUrl) {
      clearImage(post.imageUrl);
    }

    post.title = title;
    post.imageUrl = imageUrl;
    post.content = content;
    const result = await post.save();

    io.getIO().emit('posts', {
      action: 'update',
      post: result,
    });

    res.status(200).json({ message: 'Post Updated', post: result });
  } catch (err) {
    raiseError(err, next);
  }
};

exports.deletePost = async (req, res, next) => {
  const postId = req.params.postId;

  try {
    const post = await Post.findById(postId);
    if (!post) {
      throwError('Could not find post', { statusCode: 404 });
    }

    if (post.creator.toString() !== req.userId) {
      throwError('Not authorized', { statusCode: 403 });
    }
    clearImage(post.imageUrl);

    await Post.findByIdAndDelete(postId);

    const user = await User.findById(req.userId);
    user.posts.pull(postId);
    await user.save();

    io.getIO().emit('posts', {
      action: 'delete',
      post: postId,
    });

    res.status(200).json({ message: 'Deleted successfully' });
  } catch (err) {
    raiseError(err, next);
  }
};

// Functions

const clearImage = (filePath) => {
  filePath = path.join(__dirname, '..', filePath);
  fs.unlink(filePath, (err) => console.log(err));
};
