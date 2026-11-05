import passport from "passport";
import { Strategy as GoogleStrategy, Profile, VerifyCallback } from "passport-google-oauth20";
import { UserModel, IUser } from "../models/User.model.js";

export function configurePassport(): void {
  const { GOOGLE_CLIENT_ID: clientID, GOOGLE_CLIENT_SECRET: clientSecret, GOOGLE_CALLBACK_URL: callbackURL } = process.env;

  if (!clientID || !clientSecret || !callbackURL) {
    console.warn("Google OAuth no está configurado; define sus variables de entorno para habilitarlo.");
    return;
  }

  passport.use(
    new GoogleStrategy(
      {
        clientID,
        clientSecret,
        callbackURL,
        scope: ["profile", "email"],
      },
      async (_accessToken: string, _refreshToken: string, profile: Profile, done: VerifyCallback) => {
        try {
          const googleId = profile.id;
          const emailEntry = profile.emails?.find((e) => (e as any).verified === true || (e as any).verified === "true") || profile.emails?.[0];
          const email = emailEntry?.value?.toLowerCase();
          const isVerified = (emailEntry as any)?.verified === true || (emailEntry as any)?.verified === "true";

          // 1. Buscar si ya existe un usuario con este googleId
          let user = await UserModel.findOne({ googleId });
          if (user) {
            return done(null, user);
          }

          // 2. Si no tiene googleId, buscar por correo (solo si el proveedor lo marca como verificado)
          if (email && isVerified) {
            user = await UserModel.findOne({ email });
            if (user) {
              user.googleId = googleId;
              await user.save();
              return done(null, user);
            }
          }

          // 3. Si no existe, crear con el rol por defecto (user) y sin contraseña
          let baseUsername = (profile.displayName || profile.name?.givenName || email?.split("@")[0] || "google_user")
            .trim()
            .toLowerCase()
            .replace(/[^a-zA-Z0-9_]/g, "_")
            .slice(0, 24);

          if (baseUsername.length < 3) {
            baseUsername = `user_${googleId.slice(0, 6)}`;
          }

          // Garantizar username único
          let candidateUsername = baseUsername;
          let counter = 1;
          while (await UserModel.exists({ username: candidateUsername })) {
            candidateUsername = `${baseUsername.slice(0, 20)}_${counter}`;
            counter++;
          }

          const newUser = await UserModel.create({
            username: candidateUsername,
            email: email || `${googleId}@google.oauth`,
            googleId,
            role: "user",
            description: "Usuario registrado a través de Google OAuth",
            profileImage: profile.photos?.[0]?.value || "",
          });

          return done(null, newUser);
        } catch (error) {
          return done(error as Error, undefined);
        }
      }
    )
  );
}
