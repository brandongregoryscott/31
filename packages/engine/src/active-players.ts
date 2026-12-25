import type { GameState, PlayerState } from "./game-state";

const activePlayers = (state: GameState): PlayerState[] =>
    state.players.filter((player) => !player.eliminated);

const nextActiveIndex = (state: GameState, fromIndex: number): number => {
    const { length } = state.players;

    for (let offset = 1; offset <= length; offset++) {
        const index = (fromIndex + offset) % length;

        if (state.players[index]?.eliminated === false) {
            return index;
        }
    }

    return fromIndex;
};

const activePlayersFrom = (
    state: GameState,
    startIndex: number
): PlayerState[] =>
    state.players
        .map((_player, offset) =>
            playerAt(state, (startIndex + offset) % state.players.length)
        )
        .filter((player) => !player.eliminated);

const currentPlayer = (state: GameState): PlayerState =>
    playerAt(state, state.currentPlayerIndex);

const playerAt = (state: GameState, index: number): PlayerState => {
    const player = state.players[index];

    if (player === undefined) {
        throw new RangeError(`No player at index ${index}`);
    }

    return player;
};

export {
    activePlayers,
    activePlayersFrom,
    currentPlayer,
    nextActiveIndex,
    playerAt,
};
