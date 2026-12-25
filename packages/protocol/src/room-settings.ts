import { MAX_STARTING_CHIPS, MIN_STARTING_CHIPS } from "@31/engine";
import { z } from "zod";

type RoomSettings = z.infer<typeof roomSettingsSchema>;

const MIN_TURN_TIMER_SECONDS = 15;

const MAX_TURN_TIMER_SECONDS = 300;

const DEFAULT_ROOM_SETTINGS: RoomSettings = {
    startingChips: 3,
    turnTimerSeconds: 60,
};

const roomSettingsSchema = z.object({
    startingChips: z
        .number()
        .int()
        .min(MIN_STARTING_CHIPS)
        .max(MAX_STARTING_CHIPS),
    turnTimerSeconds: z
        .number()
        .int()
        .min(MIN_TURN_TIMER_SECONDS)
        .max(MAX_TURN_TIMER_SECONDS)
        .nullable(),
});

export type { RoomSettings };
export {
    DEFAULT_ROOM_SETTINGS,
    MAX_TURN_TIMER_SECONDS,
    MIN_TURN_TIMER_SECONDS,
    roomSettingsSchema,
};
