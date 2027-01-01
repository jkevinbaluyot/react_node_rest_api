const { validationResult } = require('express-validator');
const fs = require('fs');
const path = require('path');

const Post = require('../models/post');
const User = require('../models/user');

exports.getPosts = (req, res, next) => {
  const currentPage = req.query.page || 1;
  const perPage = 2;
  let totalItems;

  Post.find()
    .countDocuments()
    .then(count => {
      totalItems = count;

      return Post.find()
        .skip((currentPage - 1) * perPage)
        .limit(perPage);
    })
    .then(posts => {
      res.status(200).json({
        message: 'Fetched posts successfully',
        posts: posts,
        totalItems: totalItems
      });
    })
    .catch(err => raiseError(err, next));
};

exports.createPost = (req, res, next) => {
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
  let creator;

  const post = new Post({
    title: title,
    content: content,
    imageUrl: imageUrl,
    creator: req.userId
  });

  post
    .save()
    .then(result => {
      console.log(result);
      return User.findById(req.userId);
    })
    .then(user => {
      creator = user;
      user.posts.push(post);

      return user.save();
    })
    .then(result => {
      res.status(201).json({
        message: 'Post created successfully!',
        post: post,
        creator: { _id: creator._id, name: creator.name }
      });
    })
    .catch(err => {
      raiseError(err, next);
    });
  // Create post in db
};

exports.getPost = (req, res, next) => {
  const postId = req.params.postId;

  Post.findById(postId)
    .then(post => {
      if (!post) {
        throwError('Could not find post', 404);
      }

      res.status(200).json({ message: 'Post fetched', post: post });
    })
    .catch(err => {
      raiseError(err, next);
    });
};

exports.putPost = (req, res, next) => {
  const postId = req.params.postId;
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throwError('Validation failed entered data is incorrect.');
  }

  const title = req.body.title;
  const content = req.body.content;
  let imageUrl = req.body.image;

  if (req.file) {
    imageUrl = req.file.path.replace('\\', '/');
  }

  if (!imageUrl) {
    throwError('No file picked.');
  }

  Post.findById(postId)
    .then(post => {
      if (!post) {
        throwError('Could not find post', 404);
      }

      if (post.creator.toString() !== req.userId) {
        throwError('Not authorized', { statusCode: 403 });
      }

      if (imageUrl !== post.imageUrl) {
        clearImage(post.imageUrl);
      }
      post.title = title;
      post.imageUrl = imageUrl;
      post.content = content;
      return post.save();
    })
    .then(result => {
      res.status(200).json({ message: 'Post Updated', post: result });
    })
    .catch(err => {
      raiseError(err, next);
    });
};

exports.deletePost = (req, res, next) => {
  const postId = req.params.postId;

  Post.findById(postId)
    .then(post => {
      if (!post) {
        throwError('Could not find post', 404);
      }

      if (post.creator.toString() !== req.userId) {
        throwError('Not authorized', { statusCode: 403 });
      }
      clearImage(post.imageUrl);
      return Post.findByIdAndDelete(postId);
    })
    .then(result => {
      return User.findById(req.userId);
    })
    .then(user => {
      user.posts.pull(postId);
      return user.save();
    })
    .then(result => {
      res.status(200).json({ message: 'Deleted successfully' });
    })
    .catch(err => raiseError(err, next));
};

// Functions

function raiseError(err, next, statusCode = 500) {
  if (!err.statusCode) {
    err.statusCode = statusCode;
  }

  next(err);
}

function throwError(msg = 'Failed Error', statusCode = 422) {
  const error = new Error(msg);
  error.statusCode = statusCode;
  throw error;
}

const clearImage = filePath => {
  filePath = path.join(__dirname, '..', filePath);
  fs.unlink(filePath, err => console.log(err));
};
