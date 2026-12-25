import type {
    GameSettings,
    GameState,
    PlayerConfig,
    Transition,
} from "./game-state";
import { startRound } from "./start-round";

const MIN_PLAYERS = 2;

const MAX_PLAYERS = 8;

const MIN_STARTING_CHIPS = 1;

const MAX_STARTING_CHIPS = 10;

const createGame = (
    settings: GameSettings,
    players: readonly PlayerConfig[],
    seed: number
): Transition => {
    if (players.length < MIN_PLAYERS || players.length > MAX_PLAYERS) {
        throw new RangeError(
            `A game needs between ${MIN_PLAYERS} and ${MAX_PLAYERS} players`
        );
    }

    if (
        !Number.isInteger(settings.startingChips) ||
        settings.startingChips < MIN_STARTING_CHIPS ||
        settings.startingChips > MAX_STARTING_CHIPS
    ) {
        throw new RangeError(
            `Starting chips must be between ${MIN_STARTING_CHIPS} and ${MAX_STARTING_CHIPS}`
        );
    }

    if (new Set(players.map((player) => player.id)).size !== players.length) {
        throw new Error("Player ids must be unique");
    }

    const state: GameState = {
        currentPlayerIndex: 0,
        dealerIndex: players.length - 1,
        deck: [],
        discard: [],
        phase: "playing",
        players: players.map((player) => ({
            chips: settings.startingChips,
            eliminated: false,
            hand: [],
            id: player.id,
            name: player.name,
        })),
        rngState: seed | 0,
        round: 0,
        settings: { ...settings },
        turnStage: "draw",
        winnerIds: [],
    };

    return { events: startRound(state), state };
};

export {
    createGame,
    MAX_PLAYERS,
    MAX_STARTING_CHIPS,
    MIN_PLAYERS,
    MIN_STARTING_CHIPS,
};
