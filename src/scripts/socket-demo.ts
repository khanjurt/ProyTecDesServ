import "dotenv/config";
import jwt from "jsonwebtoken";
import { io, type Socket } from "socket.io-client";
import type { SocketAckResponse } from "../config/socket.js";

const BASE_URL = (process.env.SOCKET_URL || process.env.APP_URL || `http://localhost:${process.env.PORT || 3000}`).replace(
  /\/+$/,
  ""
);

const SERVER_EVENTS = [
  "notification:created",
  "comment:created",
  "reaction:received",
  "video:likesUpdated",
  "user:roleChanged",
  "video:published",
  "video:deleted",
  "video:transcribed",
] as const;

interface LoginResult {
  token: string;
  cookieHeader: string | null;
  user: { _id: string; username: string; email: string; role: "user" | "admin" };
}

async function apiJson<T>(
  path: string,
  options: { method?: string; token?: string; body?: unknown } = {}
): Promise<{ status: number; data: T; setCookie: string | null }> {
  const headers: Record<string, string> = {};
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  if (options.body !== undefined) headers["Content-Type"] = "application/json";

  const res = await fetch(`${BASE_URL}${path}`, {
    method: options.method || "GET",
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const text = await res.text();
  const data = (text ? JSON.parse(text) : {}) as T;
  const setCookie = res.headers.get("set-cookie");
  return { status: res.status, data, setCookie };
}

async function login(email: string, password: string): Promise<LoginResult> {
  const { status, data, setCookie } = await apiJson<{ token: string; user: LoginResult["user"]; error?: { message: string } }>(
    "/api/auth/login",
    { method: "POST", body: { email, password } }
  );

  if (status !== 200 || !data.token) {
    throw new Error(`No se pudo iniciar sesión con ${email} (${status}): ${data.error?.message || "Error desconocido"}`);
  }

  const cookieHeader = setCookie ? setCookie.split(";")[0] : null;
  return { token: data.token, cookieHeader, user: data.user };
}

function connectSocket(options: { token?: string; cookie?: string }): Promise<Socket> {
  return new Promise((resolve, reject) => {
    const socket = io(BASE_URL, {
      auth: options.token ? { token: options.token } : undefined,
      extraHeaders: options.cookie ? { cookie: options.cookie } : undefined,
      reconnection: false,
      timeout: 5000,
    });

    const onConnect = () => {
      socket.off("connect_error", onError);
      resolve(socket);
    };
    const onError = (err: Error & { data?: { code?: string } }) => {
      socket.off("connect", onConnect);
      socket.disconnect();
      reject(err);
    };

    socket.once("connect", onConnect);
    socket.once("connect_error", onError);
  });
}

function emitWithAck(socket: Socket, event: string, payload: unknown): Promise<SocketAckResponse> {
  return new Promise((resolve, reject) => {
    socket.timeout(5000).emit(event, payload, (err: Error | null, res: SocketAckResponse) => {
      if (err) return reject(err);
      resolve(res);
    });
  });
}

function waitForEvent<T = unknown>(socket: Socket, event: string, timeoutMs = 4000): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(event, handler);
      reject(new Error(`Timeout esperando el evento '${event}'`));
    }, timeoutMs);

    const handler = (payload: T) => {
      clearTimeout(timer);
      resolve(payload);
    };
    socket.once(event, handler);
  });
}

function assertNoEvent(socket: Socket, event: string, waitMs = 600): Promise<void> {
  return new Promise((resolve, reject) => {
    const handler = (payload: unknown) => {
      clearTimeout(timer);
      reject(new Error(`Evento inesperado '${event}' recibido: ${JSON.stringify(payload)}`));
    };
    const timer = setTimeout(() => {
      socket.off(event, handler);
      resolve();
    }, waitMs);

    socket.once(event, handler);
  });
}

async function runInteractiveMode(): Promise<void> {
  const email = process.env.EMAIL || "maria@videohub.com";
  const password = process.env.PASSWORD || "Usuario123!";
  let token = process.env.TOKEN;
  let userLabel = "sesión con TOKEN";
  let userId: string | null = null;
  let userRole: string | null = null;

  if (!token) {
    console.log(`Iniciando sesión como ${email} en ${BASE_URL}...`);
    const session = await login(email, password);
    token = session.token;
    userId = session.user._id;
    userRole = session.user.role;
    userLabel = `${session.user.username} (${session.user.role}, id: ${userId})`;
  }

  const socket = await connectSocket({ token });
  console.log(`\nConectado a Socket.IO como ${userLabel}`);
  console.log(`  socket.id: ${socket.id}`);
  if (userId) {
    console.log(`  rooms automáticas: user:${userId}${userRole === "admin" ? ", role:admin" : ""}`);
  }

  let videoId = process.env.VIDEO_ID;
  if (!videoId) {
    const query = userId ? `/api/videos?author=${userId}&limit=1` : "/api/videos?limit=1";
    const { data } = await apiJson<{ data?: Array<{ _id: string; title: string }> }>(query, { token });
    const first = data.data?.[0];
    if (first) {
      videoId = first._id;
      console.log(`  video seleccionado automáticamente: "${first.title}" (${videoId})`);
    }
  }

  if (videoId) {
    const joinRes = await emitWithAck(socket, "video:join", { videoId });
    console.log(`  video:join ->`, joinRes);

    if (process.env.MANAGE !== "false") {
      const manageRes = await emitWithAck(socket, "video:manage:join", { videoId });
      console.log(`  video:manage:join ->`, manageRes);
    }
  }

  for (const eventName of SERVER_EVENTS) {
    socket.on(eventName, (payload) => {
      const time = new Date().toLocaleTimeString("es-MX");
      console.log(`\n[${time}] Evento recibido -> ${eventName}`);
      console.log(JSON.stringify(payload, null, 2));
    });
  }

  socket.on("disconnect", (reason) => {
    console.log(`\nDesconectado de Socket.IO (${reason})`);
  });

  console.log("\nEscuchando eventos en tiempo real... (Ctrl+C para salir)");
  console.log("Prueba disparando POST /api/comments, POST /api/reactions o PATCH /api/users/:id/role desde Postman o /docs.\n");

  const shutdown = () => {
    socket.disconnect();
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

async function runVerificationMode(): Promise<void> {
  console.log(`Ejecutando verificación automatizada de Socket.IO contra ${BASE_URL}\n`);
  const sockets: Socket[] = [];

  try {
    // 1. Conexión sin token -> rechazada con UNAUTHORIZED
    try {
      await connectSocket({});
      throw new Error("La conexión sin token debió ser rechazada");
    } catch (err: any) {
      if (err?.data?.code !== "UNAUTHORIZED") {
        throw new Error(`Se esperaba code=UNAUTHORIZED sin token, recibido: ${err?.data?.code}`);
      }
      console.log(`[OK] Sin token rechazada -> code=${err.data.code} ("${err.message}")`);
    }

    // 2. Conexión con token inválido -> rechazada con UNAUTHORIZED
    try {
      await connectSocket({ token: "token.invalido.videohub" });
      throw new Error("La conexión con token inválido debió ser rechazada");
    } catch (err: any) {
      if (err?.data?.code !== "UNAUTHORIZED") {
        throw new Error(`Se esperaba code=UNAUTHORIZED con token inválido, recibido: ${err?.data?.code}`);
      }
      console.log(`[OK] Token inválido rechazado -> code=${err.data.code} ("${err.message}")`);
    }

    // 3. Conexión con token expirado (solo contra el servidor local: el token se firma con el
    //    JWT_SECRET del .env, que no es el de producción)
    if (process.env.JWT_SECRET && BASE_URL.includes("localhost")) {
      const expiredToken = jwt.sign(
        { sub: "000000000000000000000001", role: "user" },
        process.env.JWT_SECRET,
        { expiresIn: -10 }
      );
      try {
        await connectSocket({ token: expiredToken });
        throw new Error("La conexión con token expirado debió ser rechazada");
      } catch (err: any) {
        if (err?.data?.code !== "TOKEN_EXPIRED") {
          throw new Error(`Se esperaba code=TOKEN_EXPIRED, recibido: ${err?.data?.code}`);
        }
        console.log(`[OK] Token expirado rechazado -> code=${err.data.code} ("${err.message}")`);
      }
    }

    // 4. Iniciar sesión con tres usuarios del seed (admin, maría y carlos).
    //    En producción las contraseñas se pasan con ADMIN_PASSWORD y PASSWORD.
    const adminPassword = process.env.ADMIN_PASSWORD || "Admin123!";
    const userPassword = process.env.PASSWORD || "Usuario123!";
    const [admin, maria, carlos] = await Promise.all([
      login("admin@videohub.com", adminPassword),
      login("maria@videohub.com", userPassword),
      login("carlos@videohub.com", userPassword),
    ]);

    const mariaSocket = await connectSocket({ token: maria.token });
    sockets.push(mariaSocket);
    const carlosSocket = await connectSocket(
      carlos.cookieHeader ? { cookie: carlos.cookieHeader } : { token: carlos.token }
    );
    sockets.push(carlosSocket);
    const adminSocket = await connectSocket({ token: admin.token });
    sockets.push(adminSocket);

    console.log(`[OK] Conexiones autenticadas: maria (auth.token), carlos (cookie), admin (auth.token)`);

    // Buscar videos público y privado de María
    const { data: mariaVideosRes } = await apiJson<{
      data: Array<{ _id: string; title: string; visibility?: string }>;
    }>(`/api/videos?author=${maria.user._id}&limit=20`, { token: maria.token });
    const mariaPublicVideo = mariaVideosRes.data.find((v) => v.visibility !== "private");
    const mariaPrivateVideo = mariaVideosRes.data.find((v) => v.visibility === "private");
    if (!mariaPublicVideo) throw new Error("No se encontraron videos públicos de María. Ejecuta primero: npm run seed");

    // 5. Validación de formato de id y permisos en rooms (incluyendo video privado ajeno)
    const invalidAck = await emitWithAck(mariaSocket, "video:join", { videoId: "id-invalido" });
    if (invalidAck.ok || invalidAck.code !== "INVALID_ID") {
      throw new Error(`Se esperaba INVALID_ID, recibido: ${JSON.stringify(invalidAck)}`);
    }
    console.log(`[OK] Validación de videoId inválido -> ${JSON.stringify(invalidAck)}`);

    const forbiddenAck = await emitWithAck(carlosSocket, "video:manage:join", { videoId: mariaPublicVideo._id });
    if (forbiddenAck.ok || forbiddenAck.code !== "FORBIDDEN") {
      throw new Error(`Carlos no debió entrar a video:manage de María: ${JSON.stringify(forbiddenAck)}`);
    }
    console.log(`[OK] Room privada de gestión ajena bloqueada (Carlos -> video de María) -> ${JSON.stringify(forbiddenAck)}`);

    if (mariaPrivateVideo) {
      const privJoinAck = await emitWithAck(carlosSocket, "video:join", { videoId: mariaPrivateVideo._id });
      if (privJoinAck.ok || privJoinAck.code !== "NOT_FOUND") {
        throw new Error(`Carlos no debió entrar a video:join de un video privado ajeno: ${JSON.stringify(privJoinAck)}`);
      }
      console.log(`[OK] Video privado ajeno bloqueado en video:join -> ${JSON.stringify(privJoinAck)}`);
    }

    const mariaManageAck = await emitWithAck(mariaSocket, "video:manage:join", { videoId: mariaPublicVideo._id });
    if (!mariaManageAck.ok) throw new Error(`María no pudo entrar a su room: ${JSON.stringify(mariaManageAck)}`);
    const carlosViewAck = await emitWithAck(carlosSocket, "video:join", { videoId: mariaPublicVideo._id });
    if (!carlosViewAck.ok) throw new Error(`Carlos no pudo entrar a video:join: ${JSON.stringify(carlosViewAck)}`);
    console.log(`[OK] Rooms autorizadas: María -> ${mariaManageAck.room}, Carlos -> ${carlosViewAck.room}`);

    // 6. Eventos comment:created y notification:created (POST /api/comments por Carlos en video de María)
    const mariaCommentPromise = waitForEvent<Record<string, any>>(mariaSocket, "comment:created");
    const mariaNotifPromise = waitForEvent<Record<string, any>>(mariaSocket, "notification:created");
    const carlosCommentPromise = waitForEvent<Record<string, any>>(carlosSocket, "comment:created");
    const adminNoCommentPromise = assertNoEvent(adminSocket, "comment:created");
    const adminNoNotifPromise = assertNoEvent(adminSocket, "notification:created");

    const createdCommentRes = await apiJson<{ _id: string }>("/api/comments", {
      method: "POST",
      token: carlos.token,
      body: { video: mariaPublicVideo._id, content: "Prueba en tiempo real con Socket.IO" },
    });
    if (createdCommentRes.status !== 201) {
      throw new Error(`Falló POST /api/comments: ${createdCommentRes.status}`);
    }

    const [mariaCommentEvent, mariaNotifEvent] = await Promise.all([
      mariaCommentPromise,
      mariaNotifPromise,
      carlosCommentPromise,
      adminNoCommentPromise,
      adminNoNotifPromise,
    ]);
    console.log(
      `[OK] comment:created y notification:created recibidos por María (no llegaron a admin): commentId=${mariaCommentEvent.commentId}, notifType=${mariaNotifEvent.notificationType}`
    );

    // Limpiar el comentario temporal
    await apiJson(`/api/comments/${createdCommentRes.data._id}`, { method: "DELETE", token: carlos.token });

    // 7. Eventos reaction:received y video:likesUpdated (POST y DELETE /api/reactions)
    const { data: carlosReactions } = await apiJson<Array<{ _id: string; video: string }>>(
      `/api/reactions?video=${mariaPublicVideo._id}`,
      { token: carlos.token }
    );
    for (const existing of carlosReactions) {
      await apiJson(`/api/reactions/${existing._id}`, { method: "DELETE", token: carlos.token });
    }

    const mariaReactionPromise = waitForEvent<Record<string, any>>(mariaSocket, "reaction:received");
    const carlosLikesPromise = waitForEvent<Record<string, any>>(carlosSocket, "video:likesUpdated");
    const adminNoReactionPromise = assertNoEvent(adminSocket, "reaction:received");

    const createdReactionRes = await apiJson<{ _id: string }>("/api/reactions", {
      method: "POST",
      token: carlos.token,
      body: { video: mariaPublicVideo._id, type: "like" },
    });
    if (createdReactionRes.status !== 201) {
      throw new Error(`Falló POST /api/reactions: ${createdReactionRes.status}`);
    }

    const [mariaReactionEvent, carlosLikesEvent] = await Promise.all([
      mariaReactionPromise,
      carlosLikesPromise,
      adminNoReactionPromise,
    ]);
    console.log(
      `[OK] reaction:received (solo María) y video:likesUpdated (room): from=${mariaReactionEvent.fromUsername}, likesCount=${carlosLikesEvent.likesCount}`
    );

    const removedLikesPromise = waitForEvent<Record<string, any>>(carlosSocket, "video:likesUpdated");
    await apiJson(`/api/reactions/${createdReactionRes.data._id}`, { method: "DELETE", token: carlos.token });
    const removedLikesEvent = await removedLikesPromise;
    console.log(`[OK] video:likesUpdated (removed): likesCount=${removedLikesEvent.likesCount}`);

    // 8. Evento user:roleChanged (PATCH /api/users/:id/role -> solo usuario afectado y role:admin)
    const mariaRolePromise = waitForEvent<Record<string, any>>(mariaSocket, "user:roleChanged");
    const adminRolePromise = waitForEvent<Record<string, any>>(adminSocket, "user:roleChanged");
    const carlosNoRolePromise = assertNoEvent(carlosSocket, "user:roleChanged");

    const promoteRes = await apiJson(`/api/users/${maria.user._id}/role`, {
      method: "PATCH",
      token: admin.token,
      body: { role: "admin" },
    });
    if (promoteRes.status !== 200) throw new Error(`Falló PATCH /api/users/:id/role: ${promoteRes.status}`);

    const [mariaRoleEvent] = await Promise.all([mariaRolePromise, adminRolePromise, carlosNoRolePromise]);
    console.log(
      `[OK] user:roleChanged recibido por María y admin (no llegó a Carlos): ${mariaRoleEvent.previousRole} -> ${mariaRoleEvent.newRole}`
    );

    // Restaurar rol original de María
    await apiJson(`/api/users/${maria.user._id}/role`, {
      method: "PATCH",
      token: admin.token,
      body: { role: "user" },
    });

    // 9. Evento video:published privado (NO debe llegar a Carlos!) y video:published público + video:deleted
    const { data: categories } = await apiJson<Array<{ _id: string }>>("/api/categories");
    if (categories.length > 0) {
      const mariaPrivPubPromise = waitForEvent<Record<string, any>>(mariaSocket, "video:published");
      const adminPrivPubPromise = waitForEvent<Record<string, any>>(adminSocket, "video:published");
      const carlosNoPrivPubPromise = assertNoEvent(carlosSocket, "video:published");

      const privVidRes = await apiJson<{ _id: string }>("/api/videos", {
        method: "POST",
        token: maria.token,
        body: {
          title: "Video privado de prueba realtime",
          description: "No debe difundirse a otros usuarios",
          categoryId: categories[0]._id,
          visibility: "private",
        },
      });
      if (privVidRes.status !== 201) throw new Error(`Falló POST /api/videos privado: ${privVidRes.status}`);

      await Promise.all([mariaPrivPubPromise, adminPrivPubPromise, carlosNoPrivPubPromise]);
      console.log(`[OK] video:published (private) llegó solo a María y admin (bloqueado para Carlos)`);

      // Borrar video privado temporal
      const mariaDelPromise = waitForEvent<Record<string, any>>(mariaSocket, "video:deleted");
      const carlosNoDelPromise = assertNoEvent(carlosSocket, "video:deleted");
      await apiJson(`/api/videos/${privVidRes.data._id}`, { method: "DELETE", token: maria.token });
      await Promise.all([mariaDelPromise, carlosNoDelPromise]);
      console.log(`[OK] video:deleted llegó a María/admin y no a Carlos`);
    }

    console.log("\nTodas las verificaciones de Socket.IO pasaron correctamente.");
  } finally {
    for (const s of sockets) {
      s.disconnect();
    }
  }
}

const isCheckMode = process.argv.includes("--check");
(isCheckMode ? runVerificationMode() : runInteractiveMode()).catch((err) => {
  console.error("\n[ERROR]", err?.message || err);
  process.exit(1);
});
