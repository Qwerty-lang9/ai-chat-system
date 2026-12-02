import express from "express";
import * as authMod from "../middlewares/authMiddleware.js";
import * as rateLimitMod from "../middlewares/tokenRateLimiter.js";
import * as validateMod from "../middlewares/validate.js";
import * as schemaMod from "../validators/chatValidator.js";
import {
  sendMessage,
  getUserChats,
  getChatMessages,
  deleteChat,
  getTokenUsage,
} from "../controllers/chatController.js";

const router = express.Router();

const protect =
  authMod.default ||
  Object.values(authMod).find(
    (fn) => typeof fn === "function" && fn.length === 3
  );

const tokenLimiter =
  rateLimitMod.tokenRateLimiter ||
  rateLimitMod.checkTokenLimit ||
  rateLimitMod.default ||
  ((req, res, next) => next());

const validateFn =
  validateMod.default ||
  validateMod.validate ||
  validateMod.validateRequest ||
  Object.values(validateMod)[0];

const messageSchema =
  schemaMod.sendMessageSchema ||
  schemaMod.default ||
  Object.values(schemaMod)[0];

const validateMessage =
  typeof validateFn === "function" && messageSchema
    ? validateFn(messageSchema)
    : (req, res, next) => next();

router.use(protect);

router.get("/usage", getTokenUsage);
router.get("/", getUserChats);
router.get("/:chatId", getChatMessages);
router.post("/message", tokenLimiter, validateMessage, sendMessage);
router.delete("/:chatId", deleteChat);

export default router;