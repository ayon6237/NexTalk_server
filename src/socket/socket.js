import { Server } from "socket.io";

const onlineUsers = new Map(); // { userId: socketId }

export const initSocket = (httpServer) => {
  const io = new Server(httpServer, {
    cors: {
      origin: process.env.CLIENT_URL || "http://localhost:3000",
      credentials: true,
    },
  });

  io.on("connection", (socket) => {
    console.log("User connected:", socket.id);

    // 1. ইউজার অনলাইনে আসলে
    socket.on("userOnline", (userId) => {
      if (userId) {
        onlineUsers.set(userId, socket.id);
        io.emit("getOnlineUsers", Array.from(onlineUsers.keys()));
      }
    });

    // 2. রিয়েল-টাইম মেসেজ পাঠানো
    socket.on("sendMessage", ({ receiverId, message }) => {
      const receiverSocketId = onlineUsers.get(receiverId);
      if (receiverSocketId) {
        io.to(receiverSocketId).emit("receiveMessage", message);
      }
    });

    // 3. টাইপিং ইন্ডিকেটর
    socket.on("typing", ({ receiverId, senderId }) => {
      const receiverSocketId = onlineUsers.get(receiverId);
      if (receiverSocketId) {
        io.to(receiverSocketId).emit("userTyping", { senderId });
      }
    });

    socket.on("stopTyping", ({ receiverId, senderId }) => {
      const receiverSocketId = onlineUsers.get(receiverId);
      if (receiverSocketId) {
        io.to(receiverSocketId).emit("userStopTyping", { senderId });
      }
    });

    // 4. ইউজার ডিসকানেক্ট হলে
    socket.on("disconnect", () => {
      for (const [userId, socketId] of onlineUsers.entries()) {
        if (socketId === socket.id) {
          onlineUsers.delete(userId);
          break;
        }
      }
      io.emit("getOnlineUsers", Array.from(onlineUsers.keys()));
      console.log("User disconnected:", socket.id);
    });
  });

  return io;
};

export const getReceiverSocketId = (receiverId) => onlineUsers.get(receiverId);