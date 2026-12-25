import type { RoomView } from "@31/protocol";
import { createGame, projectView } from "@31/engine";

const PLAYERS = [
    { id: "alice", name: "Alice" },
    { id: "bob", name: "Bob" },
];

const buildRoom = (viewerId = "alice", seq = 1): RoomView => {
    const { state } = createGame({ startingChips: 3 }, PLAYERS, 1);

    return {
        code: "abcdefgh",
        game: projectView(state, viewerId),
        hostId: "alice",
        passwordRequired: true,
        rematchIds: [],
        seats: PLAYERS.map((player) => ({
            ...player,
            bot: false,
            connected: true,
        })),
        seq,
        serverTime: Date.now(),
        settings: { startingChips: 3, turnTimerSeconds: 60 },
        status: "playing",
        viewerId,
    };
};

export { buildRoom };
