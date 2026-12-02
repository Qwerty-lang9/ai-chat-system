import axios from "axios";

const api = axios.create({
  baseURL: "http://localhost:3000/api",
  withCredentials: true, // JWT httpOnly cookie bhejne aur receive karne ke liye
});

export default api;