import "dotenv/config";
import express from "express";
import connectDB from "./config/database.js";
import { connectRedis } from "./config/redis.js";
import cookieParser from "cookie-parser";
import cors from "cors";
import authRoutes from "./routes/authRoutes.js";
import chatRoutes from "./routes/chatRoutes.js";

const app = express();

app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173",
    credentials: true,
  })
);
app.use(express.json());
app.use(cookieParser());

app.get("/", (req, res) => {
  res.send("Server is running smoothly!");
});

app.use("/api/auth", authRoutes);
app.use("/api/chats", chatRoutes);

const startServer = async () => {
  try {
    await connectDB();
    await connectRedis();

    app.listen(process.env.PORT, () => {
      console.log(`Server has started listening at port ${process.env.PORT}`);
    });
  } catch (err) {
    console.log(err);
  }
};

startServer();