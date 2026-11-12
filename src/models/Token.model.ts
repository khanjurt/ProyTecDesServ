import { Schema, model, Document, Types } from "mongoose";

export type TokenPurpose = "verify-email" | "reset-password";

export interface IToken extends Document {
  tokenHash: string;
  userId: Types.ObjectId;
  purpose: TokenPurpose;
  expiresAt: Date;
  usedAt?: Date | null;
  createdAt: Date;
}

const TokenSchema = new Schema<IToken>(
  {
    //elimine index: true ya que unique crea el indice para buscar por hash
    tokenHash: {
      type: String,
      required: true,
      unique: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    purpose: {
      type: String,
      enum: ["verify-email", "reset-password"],
      required: true,
      index: true,
    },
    // elimine index:true por que el indice de expiresAt es el TTL de abajo
    // dejar ambos genera dos indices expiresAt_1 los dos con opciones distintas y MongoDb rechaza el segundo
    expiresAt: {
      type: Date,
      required: true,
    },
    usedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

// TTL index para que MongoDB limpie automáticamente registros viejos después de expirar
TokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const TokenModel = model<IToken>("Token", TokenSchema);
