# 🤖 AI Chat System

A full-stack, production-deployed AI chat workspace built with the **MERN stack**, **Redis**, and **Google Gemini API**. Designed with multi-session persistence, secure HTTP-only cookie authentication, and real-time hourly token rate limiting.

🌐 **Live Demo:** [https://ai-chat-system-phi.vercel.app](https://ai-chat-system-phi.vercel.app)

---

## ✨ Key Features

- **Multi-Model AI Chat:** Seamlessly switch between `Gemini 3.8 Flash` and `Gemini 3.5 Flash-Lite` models mid-conversation.
- **Redis Token Rate Limiting:** Tracks token usage per user in real time and enforces a **10,000 hourly token quota** using Redis Cloud.
- **Persistent Chat History:** Automatically saves and loads multi-session conversations in MongoDB Atlas.
- **Secure Authentication:** End-to-end user registration and login powered by JWT stored in secure `HTTP-only`, cross-site cookies.
- **Production Cloud Architecture:** Decoupled frontend and backend deployed with automated CI/CD via GitHub.

---

## 🛠️ Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React, Vite, Tailwind CSS / Custom CSS (Hosted on **Vercel**) |
| **Backend** | Node.js, Express.js, REST API (Hosted on **Render**) |
| **Database** | MongoDB Atlas (Mongoose ODM) |
| **Caching & Rate Limit** | Redis Cloud |
| **AI Integration** | Google Gemini API |

---

## 🚀 Local Setup

1. **Clone the repository:**
   ```bash
   git clone [https://github.com/siddhant-nirankari/ai-chat-system.git](https://github.com/siddhant-nirankari/ai-chat-system.git)
   cd ai-chat-system
2. **Setup Backend:**
 cd backend
 npm install
 # Create a .env file with PORT, MONGO_URI, JWT_SECRET, REDIS_URL, GEMINI_API_KEY, CLIENT_URL
 npm run dev
3.**Setup Frontend:**
 Bash
 cd frontend
 npm install
 # Create a .env file with VITE_API_URL=http://localhost:5000
 npm run dev 
