import "dotenv/config";
import jwt from "jsonwebtoken";
import { io, type Socket } from "socket.io-client";
import type { SocketAckResponse } from "../config/socket.js";

const BASE_URL = (process.env.SOCKET_URL || process.env.APP_URL || `http://localhost:${process.env.PORT || 3000}`).replace(
  /\/+$/,
  ""
);

const SERVER_EVENTS = [
  "comment:created",
  "reaction:received",
  "video:likesUpdated",
  "user:roleChanged",
  "video:published",
  "video:deleted",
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
    const { data } = await apiJson<{ data?: Array<{ _id: string; title: string }> }>(query);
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

    // 3. Conexión con token expirado (si JWT_SECRET está en el entorno local)
    if (process.env.JWT_SECRET) {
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

    // 4. Iniciar sesión con tres usuarios del seed (admin, maría y carlos)
    const [admin, maria, carlos] = await Promise.all([
      login("admin@videohub.com", "Admin123!"),
      login("maria@videohub.com", "Usuario123!"),
      login("carlos@videohub.com", "Usuario123!"),
    ]);

    // Conectar a María por auth.token, a Carlos por cookie de sesión y al admin por auth.token
    const mariaSocket = await connectSocket({ token: maria.token });
    sockets.push(mariaSocket);
    const carlosSocket = await connectSocket(
      carlos.cookieHeader ? { cookie: carlos.cookieHeader } : { token: carlos.token }
    );
    sockets.push(carlosSocket);
    const adminSocket = await connectSocket({ token: admin.token });
    sockets.push(adminSocket);

    console.log(`[OK] Conexiones autenticadas: maria (auth.token), carlos (cookie), admin (auth.token)`);

    // Buscar un video de María y una categoría
    const { data: mariaVideosRes } = await apiJson<{ data: Array<{ _id: string; title: string }> }>(
      `/api/videos?author=${maria.user._id}&limit=5`
    );
    const mariaVideo = mariaVideosRes.data[0];
    if (!mariaVideo) throw new Error("No se encontraron videos de María. Ejecuta primero: npm run seed");

    // 5. Validación de formato de id y permisos en rooms
    const invalidAck = await emitWithAck(mariaSocket, "video:join", { videoId: "id-invalido" });
    if (invalidAck.ok || invalidAck.code !== "INVALID_ID") {
      throw new Error(`Se esperaba INVALID_ID, recibido: ${JSON.stringify(invalidAck)}`);
    }
    console.log(`[OK] Validación de videoId inválido -> ${JSON.stringify(invalidAck)}`);

    const forbiddenAck = await emitWithAck(carlosSocket, "video:manage:join", { videoId: mariaVideo._id });
    if (forbiddenAck.ok || forbiddenAck.code !== "FORBIDDEN") {
      throw new Error(`Carlos no debió entrar a video:manage de María: ${JSON.stringify(forbiddenAck)}`);
    }
    console.log(`[OK] Room privada ajena bloqueada (Carlos -> video de María) -> ${JSON.stringify(forbiddenAck)}`);

    const mariaManageAck = await emitWithAck(mariaSocket, "video:manage:join", { videoId: mariaVideo._id });
    if (!mariaManageAck.ok) throw new Error(`María no pudo entrar a su room: ${JSON.stringify(mariaManageAck)}`);
    const carlosViewAck = await emitWithAck(carlosSocket, "video:join", { videoId: mariaVideo._id });
    if (!carlosViewAck.ok) throw new Error(`Carlos no pudo entrar a video:join: ${JSON.stringify(carlosViewAck)}`);
    console.log(`[OK] Rooms autorizadas: María -> ${mariaManageAck.room}, Carlos -> ${carlosViewAck.room}`);

    // 6. Evento comment:created (POST /api/comments por Carlos en video de María)
    const mariaCommentPromise = waitForEvent<Record<string, any>>(mariaSocket, "comment:created");
    const carlosCommentPromise = waitForEvent<Record<string, any>>(carlosSocket, "comment:created");
    const adminNoCommentPromise = assertNoEvent(adminSocket, "comment:created");

    const createdCommentRes = await apiJson<{ _id: string }>("/api/comments", {
      method: "POST",
      token: carlos.token,
      body: { video: mariaVideo._id, content: "Prueba en tiempo real con Socket.IO" },
    });
    if (createdCommentRes.status !== 201) {
      throw new Error(`Falló POST /api/comments: ${createdCommentRes.status}`);
    }

    const [mariaCommentEvent] = await Promise.all([
      mariaCommentPromise,
      carlosCommentPromise,
      adminNoCommentPromise,
    ]);
    console.log(`[OK] comment:created recibido por María y room del video (no llegó a admin): commentId=${mariaCommentEvent.commentId}`);

    // Limpiar comentario de prueba
    await apiJson(`/api/comments/${createdCommentRes.data._id}`, {
      method: "DELETE",
      token: carlos.token,
    });

    // 7. Eventos reaction:received y video:likesUpdated (POST y DELETE /api/reactions)
    // Buscar un video de Sofía o crear uno temporal si Carlos ya dio like a los de María
    const { data: categories } = await apiJson<Array<{ _id: string; name: string }>>("/api/categories");
    const tempVideoPubPromise = waitForEvent<Record<string, any>>(carlosSocket, "video:published");
    const tempVideoRes = await apiJson<{ _id: string; title: string }>("/api/videos", {
      method: "POST",
      token: maria.token,
      body: {
        title: "Demo Socket.IO Temporal",
        description: "Video temporal creado y eliminado por socket:demo --check",
        videoUrl: "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
        categoryId: categories[0]._id,
      },
    });
    if (tempVideoRes.status !== 201) {
      throw new Error(`Falló POST /api/videos: ${tempVideoRes.status}`);
    }
    const tempVideo = tempVideoRes.data;
    const pubEvent = await tempVideoPubPromise;
    console.log(`[OK] video:published recibido en tiempo real: videoId=${pubEvent.videoId}`);

    await emitWithAck(carlosSocket, "video:join", { videoId: tempVideo._id });

    const mariaLikePersonalPromise = waitForEvent<Record<string, any>>(mariaSocket, "reaction:received");
    const carlosLikesCountPromise = waitForEvent<Record<string, any>>(carlosSocket, "video:likesUpdated");
    const carlosNoPersonalLikePromise = assertNoEvent(carlosSocket, "reaction:received");

    const createdReactionRes = await apiJson<{ _id: string }>("/api/reactions", {
      method: "POST",
      token: carlos.token,
      body: { video: tempVideo._id, type: "like" },
    });
    if (createdReactionRes.status !== 201) {
      throw new Error(`Falló POST /api/reactions: ${createdReactionRes.status}`);
    }

    const [mariaLikeEvent, carlosLikeCountEvent] = await Promise.all([
      mariaLikePersonalPromise,
      carlosLikesCountPromise,
      carlosNoPersonalLikePromise,
    ]);
    console.log(
      `[OK] reaction:received llegó solo a María (from=${mariaLikeEvent.fromUsername}) y video:likesUpdated llegó a la room (likesCount=${carlosLikeCountEvent.likesCount})`
    );

    const removedCountPromise = waitForEvent<Record<string, any>>(carlosSocket, "video:likesUpdated");
    await apiJson(`/api/reactions/${createdReactionRes.data._id}`, {
      method: "DELETE",
      token: carlos.token,
    });
    const removedEvent = await removedCountPromise;
    console.log(`[OK] video:likesUpdated tras DELETE /api/reactions -> action=${removedEvent.action}, likesCount=${removedEvent.likesCount}`);

    // 8. Evento video:deleted al borrar el video temporal
    const deletedVideoPromise = waitForEvent<Record<string, any>>(adminSocket, "video:deleted");
    await apiJson(`/api/videos/${tempVideo._id}`, {
      method: "DELETE",
      token: maria.token,
    });
    const deletedEvent = await deletedVideoPromise;
    console.log(`[OK] video:deleted recibido por room/admin: videoId=${deletedEvent.videoId}`);

    // 9. Evento user:roleChanged -> solo usuario afectado (María) y role:admin (NO Carlos)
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
      `[OK] user:roleChanged llegó solo a María y role:admin (NO a Carlos): ${mariaRoleEvent.previousRole} -> ${mariaRoleEvent.newRole}`
    );

    // Restaurar el rol original de María
    await apiJson(`/api/users/${maria.user._id}/role`, {
      method: "PATCH",
      token: admin.token,
      body: { role: "user" },
    });

    console.log("\nTodas las verificaciones de Socket.IO pasaron correctamente.");
  } finally {
    for (const s of sockets) s.disconnect();
  }
}

const isCheckMode = process.argv.includes("--check");
const runner = isCheckMode ? runVerificationMode : runInteractiveMode;

runner().catch((err) => {
  console.error("\nError en socket:demo:", err instanceof Error ? err.message : err);
  process.exit(1);
});
