import { io } from "socket.io-client";
import { API_URL, getToken } from "./api";

const SOCKET_ORIGIN = API_URL.replace(/\/api\/v1\/?$/, "");

let socketInstance = null;

export function connectSocket() {
  const token = getToken();
  if (!token) return null;

  if (socketInstance && socketInstance.connected) {
    return socketInstance;
  }

  if (socketInstance) {
    socketInstance.auth = { token };
    socketInstance.connect();
    return socketInstance;
  }

  socketInstance = io(SOCKET_ORIGIN, {
    auth: { token },
    transports: ["websocket", "polling"],
    autoConnect: true,
  });

  return socketInstance;
}

export function disconnectSocket() {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }
}

export function getSocket() {
  return socketInstance;
}
