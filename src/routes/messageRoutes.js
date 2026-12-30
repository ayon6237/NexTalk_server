import express from "express";
import {
  getOrCreateConversation,
  getConversations,
  sendMessage,
  getMessages,
} from "../controllers/messageController.js";
import { verifyToken } from "../middleware/auth.js";

const router = express.Router();

router.post("/conversation", verifyToken, getOrCreateConversation);
router.get("/conversations", verifyToken, getConversations);
router.post("/send", verifyToken, sendMessage);
router.get("/:conversationId", verifyToken, getMessages);

export default router;