import express from "express";
import {
  createPost,
  getNewsfeed,
  getPostById,
  toggleLike,
  sharePost,
  addComment,
  getComments,
  deletePost,
} from "../controllers/postController.js";
import { verifyToken } from "../middleware/auth.js";

const router = express.Router();

// Newsfeed & Single Post
router.get("/", verifyToken, getNewsfeed);
router.post("/", verifyToken, createPost);
router.get("/:id", verifyToken, getPostById);
router.delete("/:id", verifyToken, deletePost);

// Interactions (Like, Share, Comments)
router.put("/:id/like", verifyToken, toggleLike);
router.post("/:id/share", verifyToken, sharePost);
router.post("/:id/comments", verifyToken, addComment);
router.get("/:id/comments", verifyToken, getComments);

export default router;