import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { WebSocket } from "ws";

const serverPath = fileURLToPath(new URL("../lan-server/server.mjs", import.meta.url));

function openClient(url) {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(url);
    socket.once("open", () => resolve(socket));
    socket.once("error", reject);
  });
}

function waitForEvent(socket, predicate, timeout = 5000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off("message", onMessage);
      reject(new Error("Timed out waiting for local chat event"));
    }, timeout);
    function onMessage(raw) {
      let event;
      try {
        event = JSON.parse(raw.toString());
      } catch {
        return;
      }
      if (!predicate(event)) return;
      clearTimeout(timer);
      socket.off("message", onMessage);
      resolve(event);
    }
    socket.on("message", onMessage);
  });
}

test("local chat supports room joins and group messages without internet", async (t) => {
  const port = 20000 + Math.floor(Math.random() * 20000);
  const child = spawn(process.execPath, [serverPath], {
    env: { ...process.env, AFROLINK_LAN_PORT: String(port), AFROLINK_LAN_CODE: "TEST42" },
    stdio: "ignore",
  });
  const sockets = [];
  t.after(async () => {
    for (const socket of sockets) socket.terminate();
    if (child.exitCode === null) {
      child.kill("SIGTERM");
      await new Promise((resolve) => child.once("exit", resolve));
    }
  });

  const healthUrl = `http://127.0.0.1:${port}/health`;
  let ready = false;
  for (let attempt = 0; attempt < 40; attempt += 1) {
    try {
      const response = await fetch(healthUrl);
      if (response.ok && (await response.json()).status === "ok") { ready = true; break; }
    } catch {
      await delay(100);
    }
  }
  assert.equal(ready, true, "local chat server should start");

  const wsUrl = `ws://127.0.0.1:${port}/chat`;
  const host = await openClient(wsUrl);
  const guest = await openClient(wsUrl);
  sockets.push(host, guest);

  const hostJoined = waitForEvent(host, (event) => event.type === "joined");
  const guestJoined = waitForEvent(guest, (event) => event.type === "joined");
  host.send(JSON.stringify({ type: "join", nickname: "Host", code: "TEST42" }));
  guest.send(JSON.stringify({ type: "join", nickname: "Guest", code: "TEST42" }));
  await Promise.all([hostJoined, guestJoined]);

  const created = waitForEvent(host, (event) => event.type === "group_joined");
  host.send(JSON.stringify({ type: "create_group", name: "Test group" }));
  const { group } = await created;
  const guestJoinedGroup = waitForEvent(guest, (event) => event.type === "group_joined" && event.group.id === group.id);
  guest.send(JSON.stringify({ type: "join_group", groupId: group.id }));
  await guestJoinedGroup;

  const hostReceives = waitForEvent(host, (event) => event.type === "message" && event.groupId === group.id);
  const guestReceives = waitForEvent(guest, (event) => event.type === "message" && event.groupId === group.id);
  host.send(JSON.stringify({ type: "message", groupId: group.id, text: "LAN chat works" }));
  const [hostMessage, guestMessage] = await Promise.all([hostReceives, guestReceives]);
  assert.equal(hostMessage.message.text, "LAN chat works");
  assert.equal(guestMessage.message.text, "LAN chat works");
});
