import { io } from 'socket.io-client';
let socket = null;
const BASE_URL=import.meta.env.VITE_API_URL;

export function getSocket(token, userId) {
  if (!socket) {
    socket = io(BASE_URL, {
      auth: { token },
      withCredentials: true,
      reconnection: true,
      transports: ['websocket'],
    });

    socket.on('connect', () => {
      console.log('Socket connected:', socket.id);
      socket.emit('joinUserRoom', userId);
      console.log(`User ${userId} joined room user_${userId}`);
    });

    socket.on('disconnect', (reason) => {
      console.log('Socket disconnected:', reason);
    });
  }
  return socket;
}