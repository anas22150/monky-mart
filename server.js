const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
    cors: { origin: "*", methods: ["GET", "POST"] }
});

// تخزين غرف اللعب
const rooms = new Map(); // roomId -> { players: Map(socketId -> {name, x, y, color, score}) }

// خدمة الملفات الثابتة من الجذر (حيث يوجد server.js)
app.use(express.static(__dirname));

// تقديم index+.html كصفحة رئيسية
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index+.html'));
});

io.on('connection', (socket) => {
    let currentRoom = null;
    let playerName = null;

    socket.on('join_room', ({ roomId, name }) => {
        if (!rooms.has(roomId)) {
            rooms.set(roomId, { players: new Map() });
        }
        const room = rooms.get(roomId);
        playerName = name;
        currentRoom = roomId;

        const newPlayer = {
            id: socket.id,
            name: name,
            x: Math.random() * 700 + 50,
            y: Math.random() * 400 + 50,
            color: '#' + Math.floor(Math.random()*16777215).toString(16),
            score: 0
        };
        room.players.set(socket.id, newPlayer);
        socket.join(roomId);

        socket.emit('room_joined', { roomId, players: Array.from(room.players.values()) });
        socket.to(roomId).emit('player_joined', newPlayer);
    });

    socket.on('move', ({ x, y }) => {
        if (currentRoom && rooms.has(currentRoom)) {
            const player = rooms.get(currentRoom).players.get(socket.id);
            if (player) {
                player.x = x;
                player.y = y;
                socket.to(currentRoom).emit('player_moved', { id: socket.id, x, y });
            }
        }
    });

    socket.on('help', ({ targetId, amount }) => {
        if (currentRoom && rooms.has(currentRoom)) {
            const room = rooms.get(currentRoom);
            const helper = room.players.get(socket.id);
            const target = room.players.get(targetId);
            if (helper && target && helper.score >= amount) {
                helper.score -= amount;
                target.score += amount;
                io.to(currentRoom).emit('score_update', { id: socket.id, score: helper.score });
                io.to(currentRoom).emit('score_update', { id: targetId, score: target.score });
                socket.emit('help_sent', { success: true, amount });
                socket.to(currentRoom).emit('help_received', { from: helper.name, to: target.name, amount });
            } else {
                socket.emit('help_sent', { success: false, message: 'نقود غير كافية' });
            }
        }
    });

    socket.on('collect_coin', () => {
        if (currentRoom && rooms.has(currentRoom)) {
            const player = rooms.get(currentRoom).players.get(socket.id);
            if (player) {
                player.score += 10;
                io.to(currentRoom).emit('score_update', { id: socket.id, score: player.score });
            }
        }
    });

    socket.on('chat', (msg) => {
        if (currentRoom && playerName) {
            io.to(currentRoom).emit('chat_message', { name: playerName, msg, time: new Date().toLocaleTimeString() });
        }
    });

    socket.on('disconnect', () => {
        if (currentRoom && rooms.has(currentRoom)) {
            const room = rooms.get(currentRoom);
            room.players.delete(socket.id);
            io.to(currentRoom).emit('player_left', socket.id);
            if (room.players.size === 0) {
                rooms.delete(currentRoom);
            }
        }
    });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`✅ خادم اللعبة التعاونية يعمل على المنفذ ${PORT}`);
});