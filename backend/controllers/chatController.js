import Chat from "../models/Chat.js";
import Message from "../models/Message.js";
import { generateAIResponse } from "../services/openRouterService.js";
import {
  recordTokenUsage,
  getSlidingWindowUsage,
} from "../middlewares/tokenRateLimiter.js";

const getUserId = (req) =>
  req.user?._id || req.user?.id || req.userId || req.id;

// Auto-detect whether Message schema uses "chatId" or "chat"
const msgChatField = Message.schema.path("chatId") ? "chatId" : "chat";

export const sendMessage = async (req, res) => {
  try {
    const { prompt, chatId, model } = req.body;
    const userId = getUserId(req);

    if (!userId) {
      return res.status(401).json({ message: "Unauthorized user" });
    }

    let chat;

    if (chatId) {
      chat = await Chat.findOne({ _id: chatId, userId });
      if (!chat) {
        return res.status(404).json({ message: "Chat not found" });
      }
    } else {
      const title =
        prompt.length > 40 ? `${prompt.substring(0, 40)}...` : prompt;

      chat = await Chat.create({
        userId,
        title,
        model: model || "gemini-3.8-flash",
      });
    }

    const userMessage = await Message.create({
      [msgChatField]: chat._id,
      role: "user",
      content: prompt,
    });

    const history = await Message.find({ [msgChatField]: chat._id }).sort({
      createdAt: 1,
    });

    const formattedMessages = history.map((msg) => ({
      role: msg.role,
      content: msg.content,
    }));

    const { reply, tokensUsed } = await generateAIResponse({
      model: chat.model,
      messages: formattedMessages,
    });

    const assistantMessage = await Message.create({
      [msgChatField]: chat._id,
      role: "assistant",
      content: reply,
      tokensUsed,
    });

    if (tokensUsed > 0) {
      await recordTokenUsage(userId, tokensUsed);
    }

    chat.updatedAt = new Date();
    await chat.save();

    res.status(200).json({
      chat,
      userMessage,
      assistantMessage,
    });
  } catch (error) {
    console.error("SendMessage error:", error);
    res.status(500).json({
      message: error.message || "Failed to generate AI response",
    });
  }
};

export const getUserChats = async (req, res) => {
  try {
    const userId = getUserId(req);
    const chats = await Chat.find({ userId }).sort({
      updatedAt: -1,
    });

    res.status(200).json({ chats });
  } catch (error) {
    console.error("GetUserChats error:", error);
    res.status(500).json({ message: "Failed to fetch chats" });
  }
};

export const getChatMessages = async (req, res) => {
  try {
    const { chatId } = req.params;
    const userId = getUserId(req);

    const chat = await Chat.findOne({ _id: chatId, userId });
    if (!chat) {
      return res.status(404).json({ message: "Chat not found" });
    }

    const messages = await Message.find({ [msgChatField]: chat._id }).sort({
      createdAt: 1,
    });

    res.status(200).json({ chat, messages });
  } catch (error) {
    console.error("GetChatMessages error:", error);
    res.status(500).json({ message: "Failed to fetch messages" });
  }
};

export const deleteChat = async (req, res) => {
  try {
    const { chatId } = req.params;
    const userId = getUserId(req);

    const chat = await Chat.findOneAndDelete({
      _id: chatId,
      userId,
    });

    if (!chat) {
      return res.status(404).json({ message: "Chat not found" });
    }

    await Message.deleteMany({ [msgChatField]: chat._id });

    res.status(200).json({ message: "Chat deleted successfully" });
  } catch (error) {
    console.error("DeleteChat error:", error);
    res.status(500).json({ message: "Failed to delete chat" });
  }
};

export const getTokenUsage = async (req, res) => {
  try {
    const userId = getUserId(req);
    const limit = Number(process.env.TOKEN_LIMIT) || 10000;
    const windowSeconds = Number(process.env.TOKEN_WINDOW_SECONDS) || 3600;

    const { usedTokens, entries, now } = await getSlidingWindowUsage(userId);

    // Next token expiry time based on the oldest entry in the sliding window
    const resetInSeconds =
      entries.length > 0
        ? Math.max(1, Math.ceil((entries[0].score + windowSeconds * 1000 - now) / 1000))
        : windowSeconds;

    res.status(200).json({
      used: usedTokens,
      limit,
      remaining: Math.max(0, limit - usedTokens),
      resetInSeconds,
    });
  } catch (error) {
    console.error("Token usage fetch error:", error);
    res.status(500).json({ message: "Failed to fetch token usage" });
  }
};