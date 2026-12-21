const { WebcastPushConnection } = require('tiktok-live-connector');
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const user = (process.argv[2] || '').replace('@', '');
if (!user) { console.log('Uso: node server.js SEU_USUARIO'); process.exit(1); }

const app = express();
const server = http.createServer(app);
const io = new Server(server);
app.use(express.static('public'));

function conectar() {
  const live = new WebcastPushConnection(user);
  live.connect()
    .then(s => console.log('✅ Conectado na live! Sala', s.roomId))
    .catch(e => {
      console.log('❌ ' + e.message + ' (tentando de novo em 15s)');
      setTimeout(conectar, 15000);
    });
  live.on('follow', d => {
    console.log('➕ Novo seguidor:', d.nickname);
    io.emit('follow', { nome: d.nickname, foto: d.profilePictureUrl });
  });
  live.on('chat', d => {
    console.log('💬', d.nickname + ':', d.comment);
    io.emit('chat', { nome: d.nickname, msg: d.comment });
  });
  live.on('disconnected', () => setTimeout(conectar, 15000));
}
conectar();

server.listen(3000, () => console.log('Abra http://localhost:3000'));
