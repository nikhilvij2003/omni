import { io } from "socket.io-client";

const SOCKET_URL = process.env.REACT_APP_IS_PROD === 'true' 
  ? "https://chatbot-5hyt.onrender.com" 
  : "http://localhost:5000";

const socket = io(SOCKET_URL, {
//   transports: ["websocket"], // optional: use websocket only
});

export default socket;