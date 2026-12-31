import { createServer } from "node:http";
import { networkInterfaces } from "node:os";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { randomInt, randomUUID, timingSafeEqual } from "node:crypto";
import { WebSocket, WebSocketServer } from "ws";

const directory = dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.AFROLINK_LAN_PORT || 8787);
const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const roomCode = process.env.AFROLINK_LAN_CODE || Array.from({ length: 6 }, () => alphabet[randomInt(alphabet.length)]).join("");
if (!/^[A-Z0-9]{4,12}$/i.test(roomCode)) throw new Error("AFROLINK_LAN_CODE must contain 4–12 letters or numbers.");
const users = new Map();
const groups = new Map([["lobby", { id: "lobby", name: "Community room", members: new Set(), history: [] }]]);
const maxUsers = 100;
const maxGroups = 20;
const maxMessagesPerMinute = 40;
const cooldownMs = 450;

function send(socket, payload) {
  if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(payload));
}

function broadcast(group, payload) {
  for (const socket of group.members) send(socket, payload);
}

function broadcastGroups() {
  const payload = { type: "groups", groups: [...groups.values()].map(({ id, name, members }) => ({ id, name, count: members.size })) };
  for (const socket of users.keys()) send(socket, payload);
}

function saveMessage(group, message) {
  group.history.push(message);
  if (group.history.length > 100) group.history.shift();
  broadcast(group, { type: "message", groupId: group.id, message });
}

function validCode(value) {
  const candidate = Buffer.from(String(value ?? "").toUpperCase());
  const expected = Buffer.from(roomCode.toUpperCase());
  return candidate.length === expected.length && timingSafeEqual(candidate, expected);
}

function text(value, maxLength) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function connectionGroups(socket) {
  const client = users.get(socket);
  if (!client) return;
  for (const id of client.groupIds) {
    const group = groups.get(id);
    if (!group) continue;
    group.members.delete(socket);
    if (id !== "lobby" && group.members.size === 0) groups.delete(id);
  }
  users.delete(socket);
  const lobby = groups.get("lobby");
  broadcast(lobby, { type: "presence", users: [...lobby.members].map((member) => users.get(member)?.nickname).filter(Boolean) });
  broadcastGroups();
}

const server = createServer(async (request, response) => {
  if (request.method !== "GET") {
    response.writeHead(405, { Allow: "GET" });
    response.end("Method not allowed");
    return;
  }
  if (request.url === "/health") {
    response.writeHead(200, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
    response.end(JSON.stringify({ status: "ok" }));
    return;
  }
  if (request.url === "/favicon.ico") {
    try {
      const icon = await readFile(join(directory, "public", "afrolink-icon-192.png"));
      response.writeHead(200, { "content-type": "image/png", "cache-control": "public, max-age=86400", "x-content-type-options": "nosniff" });
      response.end(icon);
    } catch (error) {
      console.error("Could not serve the Afrolink LAN chat icon.", error);
      response.writeHead(500);
      response.end("Afrolink LAN chat icon could not load.");
    }
    return;
  }
  if (request.url === "/" || request.url?.startsWith("/?")) {
    try {
      const html = await readFile(join(directory, "public", "index.html"));
      response.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" });
      response.end(html);
    } catch (error) {
      console.error("Could not serve the Afrolink LAN chat page.", error);
      response.writeHead(500);
      response.end("Afrolink LAN chat could not load.");
    }
    return;
  }
  response.writeHead(404, { "content-type": "text/plain; charset=utf-8", "x-content-type-options": "nosniff" });
  response.end("Not found");
});

const sockets = new WebSocketServer({ noServer: true, maxPayload: 8192, perMessageDeflate: false });

server.on("upgrade", (request, socket, head) => {
  if (request.url !== "/chat") {
    socket.write("HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n");
    socket.destroy();
    return;
  }
  const origin = request.headers.origin;
  if (origin) {
    try {
      if (new URL(origin).host !== request.headers.host) {
        socket.write("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");
        socket.destroy();
        return;
      }
    } catch {
      socket.write("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");
      socket.destroy();
      return;
    }
  }
  sockets.handleUpgrade(request, socket, head, (websocket) => sockets.emit("connection", websocket, request));
});

sockets.on("connection", (socket) => {
  if (sockets.clients.size > maxUsers) {
    send(socket, { type: "error", message: "This local room is full." });
    socket.close(1013, "Room is full");
    return;
  }
  const state = { id: randomUUID(), nickname: "", groupIds: new Set(), sentAt: [], lastSentAt: 0 };
  let joined = false;
  const joinTimeout = setTimeout(() => {
    if (!joined) socket.close(1008, "Join required");
  }, 10000);

  socket.on("message", (data) => {
    let payload;
    try {
      payload = JSON.parse(data.toString());
    } catch {
      send(socket, { type: "error", message: "That message could not be read." });
      return;
    }
    if (!payload || typeof payload.type !== "string") {
      send(socket, { type: "error", message: "That message is missing a type." });
      return;
    }

    if (!joined) {
      const nickname = text(payload.nickname, 24);
      if (payload.type !== "join" || !validCode(payload.code) || nickname.length < 2) {
        send(socket, { type: "error", message: "Enter the host’s room code and a name with at least two characters." });
        return;
      }
      const taken = [...users.values()].some((user) => user.nickname.toLowerCase() === nickname.toLowerCase());
      if (taken) {
        send(socket, { type: "error", message: "That display name is already being used in this room." });
        return;
      }
      joined = true;
      clearTimeout(joinTimeout);
      state.nickname = nickname;
      state.groupIds.add("lobby");
      users.set(socket, state);
      const lobby = groups.get("lobby");
      lobby.members.add(socket);
      send(socket, {
        type: "joined",
        userId: state.id,
        groups: [...groups.values()].map(({ id, name, members }) => ({ id, name, count: members.size })),
        history: lobby.history,
      });
      saveMessage(lobby, { id: randomUUID(), userId: "system", nickname: "Afrolink", text: `${nickname} joined the local room.`, createdAt: new Date().toISOString(), system: true });
      broadcast(lobby, { type: "presence", users: [...lobby.members].map((member) => users.get(member)?.nickname).filter(Boolean) });
      broadcastGroups();
      return;
    }

    if (payload.type === "create_group") {
      const name = text(payload.name, 30);
      if (name.length < 2 || !/^[\p{L}\p{N} _-]+$/u.test(name)) {
        send(socket, { type: "error", message: "Group names must be 2–30 letters, numbers, spaces, dashes or underscores." });
        return;
      }
      if (groups.size >= maxGroups) {
        send(socket, { type: "error", message: "This local room has reached its group limit." });
        return;
      }
      if ([...groups.values()].some((group) => group.name.toLowerCase() === name.toLowerCase())) {
        send(socket, { type: "error", message: "A group with that name already exists." });
        return;
      }
      const id = randomUUID();
      const group = { id, name, members: new Set([socket]), history: [] };
      groups.set(id, group);
      state.groupIds.add(id);
      send(socket, { type: "group_joined", group: { id, name, count: 1 }, history: [] });
      broadcastGroups();
      return;
    }

    if (payload.type === "join_group") {
      const group = groups.get(String(payload.groupId ?? ""));
      if (!group) { send(socket, { type: "error", message: "That group no longer exists." }); return; }
      group.members.add(socket);
      state.groupIds.add(group.id);
      send(socket, { type: "group_joined", group: { id: group.id, name: group.name, count: group.members.size }, history: group.history });
      broadcastGroups();
      return;
    }

    if (payload.type === "leave_group") {
      const groupId = String(payload.groupId ?? "");
      if (groupId === "lobby") { send(socket, { type: "error", message: "The community room is the local room lobby and cannot be left." }); return; }
      const group = groups.get(groupId);
      if (!group || !state.groupIds.has(groupId)) return;
      group.members.delete(socket);
      state.groupIds.delete(groupId);
      if (group.members.size === 0) groups.delete(groupId);
      broadcastGroups();
      return;
    }

    if (payload.type === "message") {
      const groupId = String(payload.groupId ?? "");
      const group = groups.get(groupId);
      const messageText = text(payload.text, 2000);
      if (!group || !state.groupIds.has(groupId)) { send(socket, { type: "error", message: "Join that group before sending a message." }); return; }
      if (!messageText) return;
      const now = Date.now();
      state.sentAt = state.sentAt.filter((time) => now - time < 60000);
      if (now - state.lastSentAt < cooldownMs || state.sentAt.length >= maxMessagesPerMinute) {
        send(socket, { type: "error", message: "Slow down a little before sending another message." });
        return;
      }
      state.lastSentAt = now;
      state.sentAt.push(now);
      saveMessage(group, { id: randomUUID(), userId: state.id, nickname: state.nickname, text: messageText, createdAt: new Date().toISOString() });
      return;
    }

    send(socket, { type: "error", message: "That chat action is not supported." });
  });

  socket.on("close", () => {
    clearTimeout(joinTimeout);
    if (joined) connectionGroups(socket);
  });
  socket.on("error", (error) => console.error("A local Afrolink chat connection failed.", error));
});

server.on("error", (error) => {
  console.error("Afrolink LAN chat could not start.", error);
  process.exitCode = 1;
});

server.listen(port, "0.0.0.0", () => {
  console.log("Afrolink LAN chat is running (messages are temporary and not end-to-end encrypted).");
  console.log(`Room code: ${roomCode}`);
  console.log(`On this computer: http://localhost:${port}`);
  for (const interfaces of Object.values(networkInterfaces())) {
    for (const address of interfaces ?? []) {
      if (address.family === "IPv4" && !address.internal) console.log(`On the same Wi-Fi/hotspot: http://${address.address}:${port}`);
    }
  }
  console.log("Share one local address and the room code only with people on your trusted Wi-Fi.");
});

function shutdown() {
  for (const socket of sockets.clients) socket.close(1001, "Host stopped the local room");
  server.close((error) => {
    if (error) { console.error("Afrolink LAN chat did not shut down cleanly.", error); process.exitCode = 1; }
    else process.exit(0);
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
