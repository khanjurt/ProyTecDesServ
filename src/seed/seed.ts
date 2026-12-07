import dotenv from "dotenv";
import mongoose from "mongoose";
import bcrypt from "bcrypt";
import { UserModel } from "../models/User.model";
import { CategoryModel } from "../models/Category.model";
import { VideoModel } from "../models/Video.model";
import { CommentModel } from "../models/Comment.model";
import { ReactionModel } from "../models/Reaction.model";
import { TokenModel } from "../models/Token.model";
import { CommentLikeModel } from "../models/CommentLike.model";
import { NotificationModel } from "../models/Notification.model";
import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { guardarArchivo, eliminarArchivo, usaAlmacenamientoLocal } from "../services/storage.service";

dotenv.config({ quiet: true }); 

// npm run seed

// Contraseñas de los usuarios de prueba. En desarrollo se usan las de siempre; en producción deben venir de
// SEED_ADMIN_PASSWORD y SEED_USER_PASSWORD (propias de producción) y el seed no corre sin ellas.
const EN_PRODUCCION = process.env.NODE_ENV === "production";
if (EN_PRODUCCION && (!process.env.SEED_ADMIN_PASSWORD || !process.env.SEED_USER_PASSWORD)) {
  console.error("En producción define SEED_ADMIN_PASSWORD y SEED_USER_PASSWORD (contraseñas propias de producción).");
  process.exit(1);
}
const PASSWORD_ADMIN = process.env.SEED_ADMIN_PASSWORD || "Admin123!";
const PASSWORD_USUARIOS = process.env.SEED_USER_PASSWORD || "Usuario123!";

const diasAtras = (dias: number): Date => new Date(Date.now() - dias * 24 * 60 * 60 * 1000);

async function seed(): Promise<void> {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("La variable de entorno MONGODB_URI no está definida (copia .env.example a .env)");

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
  await Promise.all(Object.values(mongoose.models).map((model) => model.init())); // índices únicos
  console.log(`Base de datos: ${mongoose.connection.name}`);

  // 1. Limpiar base de datos
  // Los archivos de una carga anterior se borran del almacenamiento antes de borrar los videos
  const conArchivos = await VideoModel.find({ $or: [{ videoFile: { $ne: null } }, { thumbnailFile: { $ne: null } }] }).select("videoFile thumbnailFile");
  for (const v of conArchivos) {
    if (v.videoFile) await eliminarArchivo(v.videoFile.key);
    if (v.thumbnailFile) await eliminarArchivo(v.thumbnailFile.key);
  }

  await NotificationModel.deleteMany({});
  await CommentLikeModel.deleteMany({});
  await TokenModel.deleteMany({});
  await ReactionModel.deleteMany({});
  await CommentModel.deleteMany({});
  await VideoModel.deleteMany({});
  await CategoryModel.deleteMany({});
  await UserModel.deleteMany({});
 
  // 2. Usuarios: 1 admin, 5 usuarios verificados y 1 usuario sin verificar (para pruebas de 403)
  const hashAdmin = await bcrypt.hash(PASSWORD_ADMIN, 10);
  const hashUsuario = await bcrypt.hash(PASSWORD_USUARIOS, 10);

  const usuarios = await UserModel.create([
    { username: "admin", email: "admin@videohub.com", passwordHash: hashAdmin, role: "admin", emailVerified: true, description: "Administrador de la plataforma" },
    { username: "maria_garcia", email: "maria@videohub.com", passwordHash: hashUsuario, emailVerified: true, description: "Me encanta la tecnología y la programación" },
    { username: "carlos_lopez", email: "carlos@videohub.com", passwordHash: hashUsuario, emailVerified: true, description: "Músico y creador de contenido" },
    { username: "ana_torres", email: "ana@videohub.com", passwordHash: hashUsuario, emailVerified: true, description: "Chef aficionada" },
    { username: "luis_hernandez", email: "luis@videohub.com", passwordHash: hashUsuario, emailVerified: true, description: "Gamer y entusiasta del deporte" },
    { username: "sofia_ramirez", email: "sofia@videohub.com", passwordHash: hashUsuario, emailVerified: true, description: "Estudiante de ingeniería" },
    { username: "usuario_sin_verificar", email: "sin_verificar@videohub.com", passwordHash: hashUsuario, emailVerified: false, description: "Usuario de prueba con correo sin verificar" },
  ]);
  const [admin, maria, carlos, ana, luis, sofia, sinVerificar] = usuarios;

  // 3. Categorías
  const categorias = await CategoryModel.create([
    { name: "Tecnología", description: "Programación, gadgets y novedades", createdBy: admin._id },
    { name: "Educación", description: "Tutoriales y clases", createdBy: admin._id },
    { name: "Música", description: "Covers, composiciones y conciertos", createdBy: admin._id },
    { name: "Videojuegos", description: "Gameplays y reseñas", createdBy: admin._id },
    { name: "Cocina", description: "Recetas y técnicas", createdBy: admin._id },
    { name: "Deportes", description: "Entrenamientos y resúmenes", createdBy: admin._id },
  ]);
  const [tecnologia, educacion, musica, videojuegos, cocina, deportes] = categorias;

  // 4. Videos. Cada uno tiene su archivo de video y su miniatura en src/seed/assets/<archivo>.mp4 y .png,
  //    hechos para que coincidan con su título y categoría. Se suben al almacenamiento (Cloudflare R2, o la
  //    carpeta uploads/ con STORAGE_DRIVER=local) con un nombre generado, igual que cuando se suben desde el API.
  const subirEjemplo = async (archivo: string, carpeta: string, mimeType: string, dueno: (typeof usuarios)[number]) => {
    const contenido = await fs.readFile(path.join(__dirname, "assets", archivo));
    const key = `${carpeta}/${randomUUID()}${path.extname(archivo)}`;
    await guardarArchivo(key, contenido, mimeType);
    return { key, originalName: archivo, mimeType, size: contenido.length, owner: dueno._id, uploadedAt: new Date() };
  };

  const definicionVideos = [
    { archivo: "node-express", title: "Introducción a Node.js y Express", description: "Primeros pasos para crear una API REST.", autor: maria, categoria: tecnologia, views: 1520, dias: 30 },
    { archivo: "mongodb-desde-cero", title: "MongoDB desde cero", description: "Colecciones, documentos y consultas básicas.", autor: maria, categoria: tecnologia, views: 980, dias: 24 },
    { archivo: "estudiar-universidad", title: "Cómo estudiar mejor en la universidad", description: "Técnicas de estudio y organización del tiempo.", autor: sofia, categoria: educacion, views: 640, dias: 20 },
    { archivo: "algebra-lineal", title: "Álgebra lineal en 10 minutos", description: "Vectores y matrices explicados con ejemplos.", autor: sofia, categoria: educacion, views: 410, dias: 15 },
    { archivo: "cover-acustico", title: "Cover acústico de mi canción favorita", description: "Guitarra y voz grabado en casa.", autor: carlos, categoria: musica, views: 2210, dias: 12 },
    { archivo: "componer-melodia", title: "Cómo componer una melodía", description: "Consejos para empezar a componer.", autor: carlos, categoria: musica, views: 760, dias: 9 },
    { archivo: "resena-plataformas", title: "Reseña de un clásico de plataformas", description: "Opiniones después de 20 años.", autor: luis, categoria: videojuegos, views: 1330, dias: 8 },
    { archivo: "torneo-estudiantil", title: "Mejores momentos del torneo estudiantil", description: "Resumen de la final.", autor: luis, categoria: videojuegos, views: 870, dias: 6 },
    { archivo: "tacos-pastor", title: "Tacos al pastor caseros", description: "Receta paso a paso sin trompo.", autor: ana, categoria: cocina, views: 3050, dias: 5 },
    { archivo: "pan-masa-madre", title: "Pan de masa madre para principiantes", description: "Cómo crear y mantener tu masa madre.", autor: ana, categoria: cocina, views: 1180, dias: 3 },
    { archivo: "rutina-20-minutos", title: "Rutina de entrenamiento de 20 minutos", description: "Ejercicio en casa sin equipo.", autor: luis, categoria: deportes, views: 920, dias: 2 },
    { archivo: "futbol-universitario", title: "Resumen de la jornada de fútbol universitario", description: "Goles y mejores jugadas.", autor: carlos, categoria: deportes, views: 540, dias: 1 },
    { archivo: "typescript-principiantes", title: "TypeScript para principiantes", description: "Tipos, interfaces y por qué ayudan a evitar errores.", autor: maria, categoria: tecnologia, views: 690, dias: 27 },
    { archivo: "presentacion-oral", title: "Cómo dar una buena presentación oral", description: "Estructura, apoyo visual y manejo de los nervios.", autor: sofia, categoria: educacion, views: 350, dias: 18 },
    { archivo: "escalas-guitarra", title: "Escalas básicas en guitarra", description: "La escala mayor y la pentatónica paso a paso.", autor: carlos, categoria: musica, views: 1040, dias: 11 },
    { archivo: "pc-gamer", title: "Guía para armar tu primera PC gamer", description: "Qué componentes elegir según tu presupuesto.", autor: luis, categoria: videojuegos, views: 1890, dias: 7 },
    { archivo: "salsa-verde", title: "Salsa verde tatemada", description: "Tomatillos, chiles y ajo asados en comal.", autor: ana, categoria: cocina, views: 1460, dias: 4 },
    { archivo: "estiramientos", title: "Estiramientos después de correr", description: "Rutina de 10 minutos para evitar lesiones.", autor: sofia, categoria: deportes, views: 300, dias: 2 },
  ];

  // Primero se suben los archivos de cada video y después se crean todos los videos juntos
  const datosVideos = [];
  for (const v of definicionVideos) {
    datosVideos.push({
      title: v.title,
      description: v.description,
      author: { userId: v.autor._id, username: v.autor.username },
      category: { categoryId: v.categoria._id, name: v.categoria.name },
      visibility: "public" as const, // "as const" para que TypeScript lo tome como "public" y no como cualquier texto
      videoFile: await subirEjemplo(`${v.archivo}.mp4`, "videos", "video/mp4", v.autor),
      thumbnailFile: await subirEjemplo(`${v.archivo}.png`, "thumbnails", "image/png", v.autor),
      views: v.views,
      likesCount: 0,
      publishedAt: diasAtras(v.dias),
    });
  }
  const videos = await VideoModel.create(datosVideos);

  // 4.1 Dos videos de María para las pruebas de la Entrega 4: uno público con voz en español (para probar la
  //     transcripción con Groq) y uno privado (solo lo ven María y los administradores).
  await VideoModel.create([
    {
      title: "Video de ejemplo con archivo subido",
      description: "El video y su miniatura están guardados en el almacenamiento en la nube en CloudFlare.",
      author: { userId: maria._id, username: maria.username },
      category: { categoryId: tecnologia._id, name: tecnologia.name },
      visibility: "public",
      videoFile: await subirEjemplo("video-ejemplo.mp4", "videos", "video/mp4", maria),
      thumbnailFile: await subirEjemplo("miniatura-ejemplo.png", "thumbnails", "image/png", maria),
      views: 12,
      publishedAt: diasAtras(1),
    },
    {
      title: "Mi video privado",
      description: "Solo lo ven María y los administradores.",
      author: { userId: maria._id, username: maria.username },
      category: { categoryId: tecnologia._id, name: tecnologia.name },
      visibility: "private",
      videoFile: await subirEjemplo("typescript-principiantes.mp4", "videos", "video/mp4", maria),
      thumbnailFile: await subirEjemplo("miniatura-privada.png", "thumbnails", "image/png", maria),
      views: 0,
      publishedAt: diasAtras(0),
    },
  ]);

  //5. Comentarios
  const comentarios: Array<[number, typeof maria, string]> = [
    [0, carlos, "Muy claro, justo lo que necesitaba para mi proyecto."],
    [0, sofia, "¿Podrías hacer una segunda parte con autenticación?"],
    [0, luis, "Excelente explicación, gracias."],
    [1, sofia, "Ahora sí entendí la diferencia entre colección y documento."],
    [2, maria, "Estas técnicas me sirvieron mucho en el parcial."],
    [3, carlos, "Buen resumen, muy directo."],
    [4, ana, "¡Qué bonita voz! Me encantó."],
    [4, luis, "Necesito la tablatura de esta canción."],
    [4, maria, "Lo escuché tres veces seguidas."],
    [5, sofia, "Gracias por los consejos, voy a intentarlo."],
    [6, carlos, "Totalmente de acuerdo con tu opinión."],
    [7, ana, "Qué final tan reñido."],
    [8, maria, "Los hice el fin de semana y quedaron buenísimos."],
    [8, carlos, "Se me antojó, gracias por la receta."],
    [8, sofia, "¿Se puede usar otra carne?"],
    [9, luis, "Mi masa madre ya burbujea, gracias."],
    [10, maria, "Ideal para los días con poco tiempo."],
    [11, luis, "Qué golazo el segundo."],
    [12, sofia, "Por fin entendí para qué sirven las interfaces."],
    [12, luis, "¿Recomiendas aprender JavaScript primero?"],
    [13, ana, "Me sirvió para mi exposición de mañana."],
    [14, sofia, "La pentatónica es justo lo que buscaba."],
    [15, carlos, "Muy útil la tabla de presupuestos."],
    [15, maria, "¿Qué tarjeta gráfica recomiendas para empezar?"],
    [16, carlos, "La hice y quedó perfecta para los tacos."],
    [17, luis, "Los voy a agregar a mi rutina."],
  ];
  const comentariosCreados = await CommentModel.create(
    comentarios.map(([indiceVideo, autor, content], i) => ({
      video: videos[indiceVideo]._id,
      author: { userId: autor._id, username: autor.username },
      content,
      createdAt: diasAtras(Math.max(0, 11 - Math.floor(i / 2))),
    }))
  );

  // 6. Reacciones: likes 
  const likes: Array<[number, typeof maria]> = [
    [0, carlos], [0, sofia], [0, luis], [0, ana],
    [1, sofia], [1, carlos],
    [2, maria], [2, luis],
    [3, carlos],
    [4, ana], [4, luis], [4, maria], [4, sofia],
    [5, sofia], [5, maria],
    [6, carlos], [6, ana],
    [7, ana],
    [8, maria], [8, carlos], [8, sofia], [8, luis],
    [9, luis], [9, maria],
    [10, maria], [10, sofia],
    [11, luis],
    [12, sofia], [12, luis], [12, carlos],
    [13, ana], [13, maria],
    [14, sofia], [14, luis],
    [15, carlos], [15, maria], [15, ana],
    [16, carlos], [16, maria], [16, sofia],
    [17, luis], [17, ana],
  ];
  await ReactionModel.create(
    likes.map(([indiceVideo, usuario]) => ({
      video: videos[indiceVideo]._id,
      user: usuario._id,
      type: "like" as const,
    }))
  );

  for (let i = 0; i < videos.length; i++) {
    const total = likes.filter(([indice]) => indice === i).length;
    await VideoModel.updateOne({ _id: videos[i]._id }, { $set: { likesCount: total } }, { timestamps: false });
  }

  // 7. Respuestas: [índice del comentario respondido, autor, texto]. Una hora después del comentario original
  const respuestas: Array<[number, typeof maria, string]> = [
    [1, maria, "¡Sí! Ya estoy preparando la segunda parte."],
    [1, carlos, "Yo también la espero."],
    [7, carlos, "Te la paso por mensaje."],
    [14, ana, "Sí, con pollo también queda muy bien."],
    [19, maria, "Sí, con lo básico de JavaScript es suficiente."],
    [23, luis, "Para empezar, una de gama media alcanza de sobra."],
  ];
  const respuestasCreadas = await CommentModel.create(
    respuestas.map(([indice, autor, content]) => ({
      video: comentariosCreados[indice].video,
      parent: comentariosCreados[indice]._id,
      author: { userId: autor._id, username: autor.username },
      content,
      createdAt: new Date(comentariosCreados[indice].createdAt.getTime() + 60 * 60 * 1000),
    }))
  );

  // 8. "Me gusta" en comentarios: [índice del comentario, usuario] (nadie a su propio comentario)
  const likesComentarios: Array<[number, typeof maria]> = [
    [0, maria], [0, sofia], [1, maria], [2, ana], [4, carlos], [6, luis], [12, ana], [12, sofia], [13, maria],
  ];
  await CommentLikeModel.create(
    likesComentarios.map(([indice, usuario]) => ({ comment: comentariosCreados[indice]._id, user: usuario._id }))
  );
  for (let i = 0; i < comentariosCreados.length; i++) {
    const total = likesComentarios.filter(([indice]) => indice === i).length;
    if (total > 0) await CommentModel.updateOne({ _id: comentariosCreados[i]._id }, { $set: { likesCount: total } }, { timestamps: false });
  }

  // 9. Notificaciones: las mismas que habría creado el API con estos datos (nunca a uno mismo).
  //    Las de hace más de 3 días ya están leídas, para que haya leídas y sin leer.
  type Usuario = (typeof usuarios)[number];
  const hace3Dias = diasAtras(3);
  const notificaciones: Array<Record<string, any>> = [];
  const notificar = (
    recipient: unknown,
    type: string,
    actor: Usuario | null,
    extra: { video?: unknown; comment?: unknown; excerpt?: string; createdAt?: Date } = {}
  ) => {
    if (actor && String(actor._id) === String(recipient)) return;
    const createdAt = extra.createdAt ?? new Date();
    notificaciones.push({
      recipient,
      type,
      actor: actor ? { userId: actor._id, username: actor.username } : null,
      video: extra.video ?? null,
      comment: extra.comment ?? null,
      excerpt: (extra.excerpt ?? "").slice(0, 120),
      read: createdAt < hace3Dias,
      createdAt,
    });
  };
  const porId = new Map(usuarios.map((u) => [String(u._id), u]));
  const autorDe = (c: { author: { userId: unknown } }) => porId.get(String(c.author.userId)) ?? null;
  const videoPorId = new Map(videos.map((v) => [String(v._id), v]));

  for (const u of usuarios) notificar(u._id, "welcome", null, { createdAt: diasAtras(14) });
  for (const c of comentariosCreados) {
    const video = videoPorId.get(String(c.video))!;
    notificar(video.author.userId, "video_comment", autorDe(c), { video: c.video, comment: c._id, excerpt: c.content, createdAt: c.createdAt });
  }
  for (const r of respuestasCreadas) {
    const original = comentariosCreados.find((c) => String(c._id) === String(r.parent))!;
    const video = videoPorId.get(String(r.video))!;
    const extra = { video: r.video, comment: r._id, excerpt: r.content, createdAt: r.createdAt };
    notificar(original.author.userId, "comment_reply", autorDe(r), extra);
    if (String(original.author.userId) !== String(video.author.userId)) {
      notificar(video.author.userId, "video_comment", autorDe(r), extra);
    }
  }
  for (const [indice, usuario] of likes) {
    notificar(videos[indice].author.userId, "video_like", usuario, { video: videos[indice]._id, createdAt: diasAtras(indice % 5) });
  }
  for (const [indice, usuario] of likesComentarios) {
    const c = comentariosCreados[indice];
    notificar(c.author.userId, "comment_like", usuario, { video: c.video, comment: c._id, excerpt: c.content, createdAt: diasAtras(indice % 4) });
  }
  await NotificationModel.create(notificaciones);

  console.log("\nDatos de prueba cargados:");
  console.log(`  Usuarios:     ${await UserModel.countDocuments()}`);
  console.log(`  Categorías:   ${await CategoryModel.countDocuments()}`);
  console.log(`  Videos:       ${await VideoModel.countDocuments()} (todos con su archivo y miniatura en ${usaAlmacenamientoLocal() ? "uploads/ (local)" : "la nube"}, 1 privado)`);
  console.log(`  Comentarios:  ${await CommentModel.countDocuments()}`);
  console.log(`  Reacciones:   ${await ReactionModel.countDocuments()}`);
  console.log(`  Respuestas:   ${await CommentModel.countDocuments({ parent: { $ne: null } })}`);
  console.log(`  Me gusta en comentarios: ${await CommentLikeModel.countDocuments()}`);
  console.log(`  Notificaciones: ${await NotificationModel.countDocuments()}`);
  console.log("\nCuentas de prueba:");
  // En produccion no se imprimen las contraseñas (son las de SEED_ADMIN_PASSWORD y SEED_USER_PASSWORD)
  const verAdmin = EN_PRODUCCION ? "(SEED_ADMIN_PASSWORD)" : PASSWORD_ADMIN;
  const verUsuario = EN_PRODUCCION ? "(SEED_USER_PASSWORD)" : PASSWORD_USUARIOS;
  console.log(`  admin@videohub.com  /  ${verAdmin}   (rol admin)`);
  console.log(`  maria@videohub.com  /  ${verUsuario}  (rol user; también carlos, ana, luis y sofia @videohub.com)`);
}

seed()
  .then(async () => {
    await mongoose.disconnect();
  })
  .catch(async (error: unknown) => {
    console.error("\nNo fue posible cargar los datos de prueba.");
    console.error(`  Motivo: ${error instanceof Error ? error.message : String(error)}`);
    console.error("  Verifica MONGODB_URI en tu .env y que la base de datos esté levantada (ver README).");
    await mongoose.disconnect().catch(() => undefined);
    process.exit(1);
  });
