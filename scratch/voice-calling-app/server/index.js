const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

// Serve static files from the public directory
app.use(express.static(path.join(__dirname, '../public')));

io.on('connection', (socket) => {
    const ROOM_ID = 'lobby';

    socket.on('join-room', () => {
        socket.join(ROOM_ID);
        console.log(`User ${socket.id} joined ${ROOM_ID}`);
        socket.to(ROOM_ID).emit('user-connected', socket.id);
    });

    // Handle WebRTC signaling
    socket.on('offer', (payload) => {
        io.to(payload.target).emit('offer', payload);
    });

    socket.on('answer', (payload) => {
        io.to(payload.target).emit('answer', payload);
    });

    socket.on('ice-candidate', (payload) => {
        io.to(payload.target).emit('ice-candidate', payload);
    });

    socket.on('disconnect', () => {
        console.log('User disconnected:', socket.id);
        socket.to(ROOM_ID).emit('user-disconnected', socket.id);
    });
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});
