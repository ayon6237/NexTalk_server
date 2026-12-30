import Conversation from "../models/Conversation.js";
import Message from "../models/Message.js";
import { getReceiverSocketId } from "../socket/socket.js";

// 1. Get or Create a 1-on-1 Conversation
export const getOrCreateConversation = async (req, res) => {
  try {
    const senderId = req.user._id;
    const { receiverId } = req.body;

    if (!receiverId) {
      return res.status(400).json({ message: "Receiver ID is required" });
    }

    // আগে থেকেই কনভার্সেশন আছে কিনা চেক করা
    let conversation = await Conversation.findOne({
      participants: { $all: [senderId, receiverId] },
    }).populate("participants", "name email avatar");

    if (!conversation) {
      conversation = await Conversation.create({
        participants: [senderId, receiverId],
      });
      conversation = await conversation.populate("participants", "name email avatar");
    }

    res.status(200).json({ success: true, conversation });
  } catch (error) {
    res.status(500).json({ message: "Failed to get or create conversation", error: error.message });
  }
};

// 2. Get All Conversations for Logged-in User
export const getConversations = async (req, res) => {
  try {
    const conversations = await Conversation.find({
      participants: req.user._id,
    })
      .sort({ updatedAt: -1 })
      .populate("participants", "name email avatar")
      .populate("lastMessage.senderId", "name");

    res.status(200).json({ success: true, conversations });
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch conversations", error: error.message });
  }
};

// 3. Send a Message (DB + Real-time Socket.io)
export const sendMessage = async (req, res) => {
  try {
    const { conversationId, receiverId, text } = req.body;
    const senderId = req.user._id;

    if (!text?.trim() || !conversationId) {
      return res.status(400).json({ message: "Conversation ID and message text are required" });
    }

    const newMessage = await Message.create({
      conversationId,
      senderId,
      text: text.trim(),
    });

    // Conversation-এর lastMessage আপডেট করা
    await Conversation.findByIdAndUpdate(conversationId, {
      lastMessage: {
        text: text.trim(),
        senderId,
      },
      updatedAt: new Date(),
    });

    const populatedMessage = await newMessage.populate("senderId", "name avatar");

    // Socket.io দিয়ে রিসিভারকে রিয়েল-টাইম মেসেজ পাঠানো
    if (receiverId) {
      const receiverSocketId = getReceiverSocketId(receiverId);
      const io = req.app.get("io");
      if (receiverSocketId && io) {
        io.to(receiverSocketId).emit("receiveMessage", populatedMessage);
      }
    }

    res.status(201).json({
      success: true,
      message: populatedMessage,
    });
  } catch (error) {
    res.status(500).json({ message: "Failed to send message", error: error.message });
  }
};

// 4. Get Messages of a Conversation
export const getMessages = async (req, res) => {
  try {
    const { conversationId } = req.params;

    const messages = await Message.find({ conversationId })
      .sort({ createdAt: 1 })
      .populate("senderId", "name avatar");

    res.status(200).json({ success: true, messages });
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch messages", error: error.message });
  }
};