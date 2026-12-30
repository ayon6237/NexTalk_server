import Post from "../models/post.js";
import Comment from "../models/Comment.js";

// 1. Create a New Post
export const createPost = async (req, res) => {
  try {
    const { content, image } = req.body;

    if (!content?.trim() && !image) {
      return res.status(400).json({ message: "Post must have either text or an image" });
    }

    const newPost = await Post.create({
      authorId: req.user._id,
      content: content || "",
      image: image || "",
    });

    const populatedPost = await newPost.populate("authorId", "name email avatar");

    res.status(201).json({
      success: true,
      post: populatedPost,
    });
  } catch (error) {
    res.status(500).json({ message: "Failed to create post", error: error.message });
  }
};

// 2. Get Newsfeed Posts (with pagination)
export const getNewsfeed = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const posts = await Post.find()
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate("authorId", "name email avatar")
      .populate({
        path: "sharedFromPostId",
        populate: { path: "authorId", select: "name email avatar" },
      });

    const totalPosts = await Post.countDocuments();

    res.status(200).json({
      success: true,
      posts,
      currentPage: page,
      totalPages: Math.ceil(totalPosts / limit),
      hasMore: skip + posts.length < totalPosts,
    });
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch newsfeed", error: error.message });
  }
};

// 3. Get Single Post by ID (for Modal / Dedicated Page)
export const getPostById = async (req, res) => {
  try {
    const post = await Post.findById(req.params.id)
      .populate("authorId", "name email avatar")
      .populate({
        path: "sharedFromPostId",
        populate: { path: "authorId", select: "name email avatar" },
      });

    if (!post) {
      return res.status(404).json({ message: "Post not found" });
    }

    res.status(200).json({ success: true, post });
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch post", error: error.message });
  }
};

// 4. Like / Unlike Toggle
export const toggleLike = async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ message: "Post not found" });
    }

    const userId = req.user._id;
    const isLiked = post.likes.includes(userId);

    if (isLiked) {
      post.likes.pull(userId);
    } else {
      post.likes.push(userId);
    }

    await post.save();

    res.status(200).json({
      success: true,
      liked: !isLiked,
      likesCount: post.likes.length,
      likes: post.likes,
    });
  } catch (error) {
    res.status(500).json({ message: "Failed to toggle like", error: error.message });
  }
};

// 5. Share a Post
export const sharePost = async (req, res) => {
  try {
    const { content } = req.body;
    const originalPost = await Post.findById(req.params.id);

    if (!originalPost) {
      return res.status(404).json({ message: "Original post not found" });
    }

    // যদি কেউ শেয়ার করা পোস্ট আবার শেয়ার করে, তবে মূল পোস্টটিকেই রেফারেন্স করবে
    const targetPostId = originalPost.sharedFromPostId || originalPost._id;

    const sharedPost = await Post.create({
      authorId: req.user._id,
      content: content || "",
      sharedFromPostId: targetPostId,
    });

    // মূল পোস্টের shares অ্যারেতে ইউজারের ID যোগ করা
    if (!originalPost.shares.includes(req.user._id)) {
      originalPost.shares.push(req.user._id);
      await originalPost.save();
    }

    const populatedSharedPost = await Post.findById(sharedPost._id)
      .populate("authorId", "name email avatar")
      .populate({
        path: "sharedFromPostId",
        populate: { path: "authorId", select: "name email avatar" },
      });

    res.status(201).json({
      success: true,
      post: populatedSharedPost,
    });
  } catch (error) {
    res.status(500).json({ message: "Failed to share post", error: error.message });
  }
};

// 6. Add a Comment
export const addComment = async (req, res) => {
  try {
    const { text } = req.body;
    const postId = req.params.id;

    if (!text?.trim()) {
      return res.status(400).json({ message: "Comment text cannot be empty" });
    }

    const post = await Post.findById(postId);
    if (!post) {
      return res.status(404).json({ message: "Post not found" });
    }

    const newComment = await Comment.create({
      postId,
      authorId: req.user._id,
      text: text.trim(),
    });

    post.commentsCount += 1;
    await post.save();

    const populatedComment = await newComment.populate("authorId", "name email avatar");

    res.status(201).json({
      success: true,
      comment: populatedComment,
      commentsCount: post.commentsCount,
    });
  } catch (error) {
    res.status(500).json({ message: "Failed to add comment", error: error.message });
  }
};

// 7. Get Comments for a Post
export const getComments = async (req, res) => {
  try {
    const comments = await Comment.find({ postId: req.params.id })
      .sort({ createdAt: -1 })
      .populate("authorId", "name email avatar");

    res.status(200).json({
      success: true,
      comments,
    });
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch comments", error: error.message });
  }
};

// 8. Delete a Post
export const deletePost = async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ message: "Post not found" });
    }

    if (post.authorId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Forbidden: You can only delete your own posts" });
    }

    await Comment.deleteMany({ postId: post._id });
    await post.deleteOne();

    res.status(200).json({ success: true, message: "Post deleted successfully" });
  } catch (error) {
    res.status(500).json({ message: "Failed to delete post", error: error.message });
  }
};