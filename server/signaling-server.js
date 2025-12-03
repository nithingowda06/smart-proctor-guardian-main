// Simple WebSocket signaling server for WebRTC
// Usage: node server/signaling-server.js

const WebSocket = require('ws');

const PORT = process.env.SIGNALING_PORT ? Number(process.env.SIGNALING_PORT) : 8081;
const wss = new WebSocket.Server({ port: PORT });

// connections map: key -> ws
// key format: `${role}_${sessionId}` where role in ['student','proctor']
const connections = new Map();

function safeSend(ws, data) {
  try { ws.send(JSON.stringify(data)); } catch {}
}

wss.on('connection', (ws) => {
  let key = null;

  ws.on('message', (message) => {
    let data;
    try { data = JSON.parse(message); } catch { return; }

    switch (data.type) {
      case 'join': {
        key = `${data.role}_${data.sessionId}`;
        connections.set(key, ws);
        console.log(`[signaling] ${data.role} joined: ${key}`);
        safeSend(ws, { type: 'joined', key });
        break;
      }
      case 'offer':
      case 'answer':
      case 'ice-candidate': {
        const targetKey = data.target;
        console.log(`[signaling] Relaying ${data.type} to ${targetKey}`);
        const targetWs = targetKey ? connections.get(targetKey) : null;
        if (targetWs && targetWs.readyState === WebSocket.OPEN) {
          console.log(`[signaling] ✓ Sent ${data.type} to ${targetKey}`);
          safeSend(targetWs, data);
        } else {
          console.log(`[signaling] ✗ Target ${targetKey} not found or not open`);
        }
        break;
      }
      default:
        console.log(`[signaling] Unknown message type: ${data.type}`);
        break;
    }
  });

  ws.on('close', () => {
    if (key && connections.get(key) === ws) {
      connections.delete(key);
    }
  });
});

console.log(`[signaling] WebSocket signaling server listening on ws://localhost:${PORT}`);
