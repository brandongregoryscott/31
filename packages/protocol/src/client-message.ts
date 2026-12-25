import { MAX_PLAYERS } from "@31/engine";
import { z } from "zod";
import { roomSettingsSchema } from "./room-settings";

type ClientMessage = z.infer<typeof clientMessageSchema>;

type ClientGameAction = z.infer<typeof gameActionSchema>;

const gameActionSchema = z.discriminatedUnion("type", [
    z.object({ type: z.literal("drawFromDeck") }),
    z.object({ type: z.literal("drawFromDiscard") }),
    z.object({ cardId: z.string().max(3), type: z.literal("discard") }),
    z.object({ type: z.literal("knock") }),
]);

const clientMessageSchema = z.discriminatedUnion("type", [
    z.object({ action: gameActionSchema, type: z.literal("action") }),
    z.object({ type: z.literal("startGame") }),
    z.object({
        count: z
            .number()
            .int()
            .min(1)
            .max(MAX_PLAYERS - 1),
        type: z.literal("addBots"),
    }),
    z.object({
        settings: roomSettingsSchema,
        type: z.literal("updateSettings"),
    }),
    z.object({ playerId: z.string().max(64), type: z.literal("kick") }),
    z.object({ type: z.literal("leave") }),
    z.object({ type: z.literal("rematch") }),
]);

export type { ClientGameAction, ClientMessage };
export { clientMessageSchema, gameActionSchema };
