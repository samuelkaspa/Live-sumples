// Versões novas da biblioteca movem a classe para /legacy
const WebcastPushConnection = require('tiktok-live-connector').WebcastPushConnection ||
  require('tiktok-live-connector/legacy').WebcastPushConnection;
const { execFile } = require('child_process');
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const user = (process.argv[2] || '').replace('@', '');
if (!user) { console.log('Uso: node server.js SEU_USUARIO'); process.exit(1); }

const app = express();
const server = http.createServer(app);
const io = new Server(server);
app.use(express.static('public'));

// Voz em segundo plano: fila de no máximo 3, a 4ª é ignorada
const MAX = 3, fila = []; let falando = false;
function falar() {
  if (falando || !fila.length) return;
  falando = true;
  execFile('termux-tts-speak', ['-l', 'pt-BR', '-r', '1.6', fila.shift()], { timeout: 20000 }, err => {
    if (err) console.log('🔇 Erro na voz:', err.message);
    falando = false; falar();
  });
}
function enfileirar(texto) {
  if (fila.length >= MAX) return;
  fila.push(texto.slice(0, 150));
  falar();
}
// O formato dos dados muda entre versões da biblioteca
const nomeDe = d => d.nickname || d.user?.nickname || d.uniqueId ||
  d.user?.uniqueId || d.user?.displayId || 'Alguém';

// A biblioteca pode entregar o mesmo evento mais de uma vez
const vistos = new Set();
function repetido(d) {
  if (!d.msgId) return false;
  const id = d.msgId + ':' + (d.repeatCount || '') + ':' + !!d.repeatEnd;
  if (vistos.has(id)) return true;
  vistos.add(id);
  if (vistos.size > 2000) vistos.delete(vistos.values().next().value);
  return false;
}
const jaMostrados = {}; // sequências de presente que já foram para a tela

function conectar() {
  const live = new WebcastPushConnection(user);
  live.connect()
    .then(s => console.log('✅ Conectado na live! Sala', s.roomId))
    .catch(e => {
      console.log('❌ ' + e.message + ' (tentando de novo em 15s)');
      setTimeout(conectar, 15000);
    });
  live.on('follow', d => {
    const nome = nomeDe(d);
    console.log('➕ Novo seguidor:', nome);
    io.emit('follow', { nome, foto: d.profilePictureUrl });
    enfileirar('Novo seguidor');
  });
  live.on('chat', d => {
    if (repetido(d)) return;
    const nome = nomeDe(d), msg = d.comment || d.content || '';
    if (!msg) return;
    console.log('💬', nome + ':', msg);
    io.emit('chat', { nome, msg });
    enfileirar(msg);
  });
  // Guarda o nome do presente antes que a biblioteca o descarte
  const nomesPresentes = {}, combos = {};
  const processar = live.processProtoMessageFetchResult?.bind(live);
  if (processar) live.processProtoMessageFetchResult = r => {
    for (const m of r.messages) {
      const g = m.method === 'WebcastGiftMessage' && m.decodedData?.data;
      if (g && g.gift?.name) nomesPresentes[g.giftId] = g.gift.name;
    }
    return processar(r);
  };
  // Presentes em sequência: espera parar e mostra uma vez só com o total
  live.on('gift', d => {
    if (repetido(d)) return;
    const chave = nomeDe(d) + ':' + d.giftId + ':' + (d.groupId || '');
    // Aviso de fim de sequência que chegou depois de já ter mostrado
    if (d.repeatEnd && jaMostrados[chave] >= (d.repeatCount || 1)) {
      delete jaMostrados[chave];
      return;
    }
    clearTimeout(combos[chave]?.timer);
    const qtd = Math.max(d.repeatCount || 1, combos[chave]?.qtd || 1);
    const enviar = () => {
      delete combos[chave];
      if (!d.repeatEnd) jaMostrados[chave] = qtd;
      const presente = nomesPresentes[d.giftId] || d.giftName || 'um presente';
      console.log('🎁', nomeDe(d), presente, 'x' + qtd);
      io.emit('gift', { nome: nomeDe(d), presente, qtd });
    };
    combos[chave] = { qtd, timer: setTimeout(enviar, d.repeatEnd ? 0 : 3000) };
  });
  live.on('disconnected', () => setTimeout(conectar, 15000));
}
conectar();

server.listen(3000, () => console.log('Abra http://localhost:3000'));
