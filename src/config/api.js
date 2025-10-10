const BASE_URL = process.env.REACT_APP_IS_PROD === 'true' 
  ? "https://chatbot-5hyt.onrender.com" 
  : "http://localhost:5000";

export default BASE_URL;
