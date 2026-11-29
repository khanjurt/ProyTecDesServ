import type { Request, Response } from "express";
import { VideoModel } from "../models/Video.model";
import { CategoryModel } from "../models/Category.model";
import { CommentModel } from "../models/Comment.model";
import { ReactionModel } from "../models/Reaction.model";
import { UserModel } from "../models/User.model";
import { AppError } from "../middleware/error.middleware";
import { videoFilter } from "./video.controller";
import { filtroVisibles } from "../services/video.service";
import { puedeVerVideo } from "../middleware/ownership.middleware";
import { loginUrl } from "../utils/redirect";


// GET / 
export const home = async (req: Request, res: Response) => {
  const videos = await VideoModel.find(filtroVisibles(req.user)).sort({ publishedAt: -1 }).limit(6).lean();
  const categorias = await CategoryModel.find().sort({ name: 1 }).lean();
  res.render("home", { title: "VideoHub", videos, categorias });
};

// GET /videos?search=&category=&sort=&page=
export const VIDEOS_POR_PAGINA = 12;
const ORDEN_LISTADO: Record<string, Record<string, 1 | -1>> = {
  recent: { publishedAt: -1, _id: -1 },
  oldest: { publishedAt: 1, _id: 1 },
  views: { views: -1, _id: -1 }, // _id desempata los videos con las mismas vistas
  views_asc: { views: 1, _id: 1 },
};

/** URL del listado con los filtros actuales; omite los valores por defecto para que los enlaces queden cortos. */
export function urlListado(filtros: { search?: string; category?: string; sort?: string }, pagina = 1): string {
  const params = new URLSearchParams();
  if (filtros.search) params.set("search", filtros.search);
  if (filtros.category) params.set("category", String(filtros.category));
  if (filtros.sort && filtros.sort !== "recent") params.set("sort", filtros.sort);
  if (pagina > 1) params.set("page", String(pagina));
  const query = params.toString();
  return query ? `/videos?${query}` : "/videos";
}

export const listVideos = async (req: Request, res: Response) => {
  const { search = "", category, sort, page } = res.locals.query;
  const filter = { ...videoFilter(res.locals.query), ...filtroVisibles(req.user) };

  const [total, categorias] = await Promise.all([
    VideoModel.countDocuments(filter),
    CategoryModel.find().sort({ name: 1 }).lean(),
  ]);
  const paginas = Math.max(1, Math.ceil(total / VIDEOS_POR_PAGINA));

  const videos = await VideoModel.find(filter)
    .sort(ORDEN_LISTADO[sort])
    .skip((page - 1) * VIDEOS_POR_PAGINA)
    .limit(VIDEOS_POR_PAGINA)
    .lean();

  res.render("videos/list", {
    title: page > 1 ? `Videos · página ${page}` : "Videos",
    videos,
    categorias,
    search,
    category,
    sort,
    total,
    desde: videos.length === 0 ? 0 : (page - 1) * VIDEOS_POR_PAGINA + 1,
    hasta: (page - 1) * VIDEOS_POR_PAGINA + videos.length,
    hayFiltros: Boolean(search || category),
    pagina: page,
    paginas,
    anterior: page > 1 ? urlListado({ search, category, sort }, page - 1) : null,
    siguiente: page < paginas ? urlListado({ search, category, sort }, page + 1) : null,
  });
};

// GET /videos/:id
// Los comentarios no se renderizan aquí: el JS de la página los pide a GET /api/comments (con orden, respuestas
// y likedByMe), para que haya una sola forma de pintarlos al cargar, al reordenar y después de cada cambio.
export const videoDetail = async (req: Request, res: Response) => {
  const video = await VideoModel.findById(req.params.id).lean();
  if (!video) throw new AppError(404, "Video no encontrado");

  const user = req.user;
  // Video privado: sin sesión se pide iniciar sesión; con la sesión de otro usuario, 404 (igual que el API)
  if (!puedeVerVideo(video, user)) {
    if (!user) {
      res.redirect(loginUrl(req.originalUrl));
      return;
    }
    throw new AppError(404, "Video no encontrado");
  }
  const puedeEditar = Boolean(user && (user.role === "admin" || String(video.author.userId) === String(user._id)));

  const [totalComentarios, miReaccion, categorias] = await Promise.all([
    CommentModel.countDocuments({ video: video._id }),
    // Id de mi "me gusta": el botón lo necesita para quitarlo con DELETE /api/reactions/:id
    user ? ReactionModel.findOne({ video: video._id, user: user._id }).select("_id").lean() : null,
    // Solo el autor o el admin ven el formulario de edición, que necesita las categorías
    puedeEditar ? CategoryModel.find().sort({ name: 1 }).select("name").lean() : [],
  ]);

  res.render("videos/detail", {
    title: video.title,
    video,
    totalComentarios,
    miReaccionId: miReaccion ? String(miReaccion._id) : "",
    puedeEditar,
    categorias,
  });
};

// GET /users/:id
// Perfil público: los mismos datos que GET /api/users/:id (sin correo) y los videos del usuario.
// Si es el perfil propio, se redirige a /profile, que es donde están las acciones de la cuenta.
export const publicProfile = async (req: Request, res: Response) => {
  if (req.user && String(req.user._id) === String(req.params.id)) {
    res.redirect("/profile");
    return;
  }

  const perfil = await UserModel.findById(req.params.id).select("username description profileImage role createdAt").lean();
  if (!perfil) throw new AppError(404, "Usuario no encontrado");

  const videos = await VideoModel.find({ "author.userId": perfil._id, ...filtroVisibles(req.user) }).sort({ publishedAt: -1 }).lean();
  const totales = videos.reduce(
    (suma: { vistas: number; meGusta: number }, v: { views?: number; likesCount?: number }) => ({ vistas: suma.vistas + (v.views ?? 0), meGusta: suma.meGusta + (v.likesCount ?? 0) }),
    { vistas: 0, meGusta: 0 }
  );

  res.render("user/public", { title: perfil.username, perfil, videos, totales });
};
