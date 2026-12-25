import type {
    GameEvent,
    GameState,
    PlayerState,
    RoundEndReason,
} from "./game-state";
import { activePlayers } from "./active-players";
import { isThirtyOne, scoreHand } from "./score-hand";

const KNOCKER_PENALTY = 2;

const endRound = (
    draft: GameState,
    reason: RoundEndReason,
    events: GameEvent[]
) => {
    const players = activePlayers(draft);
    const scores = Object.fromEntries(
        players.map((player) => [player.id, scoreHand(player.hand)])
    );
    const thirtyOnePlayerIds = players
        .filter((player) => isThirtyOne(player.hand))
        .map((player) => player.id);
    const penalties =
        reason === "thirtyOne"
            ? thirtyOnePenalties(players, thirtyOnePlayerIds)
            : knockPenalties(players, scores, draft.knockerId);
    const chipChanges: Record<string, number> = {};

    for (const player of players) {
        const penalty = Math.min(penalties[player.id] ?? 0, player.chips);

        if (penalty > 0) {
            player.chips -= penalty;
            chipChanges[player.id] = -penalty;
        }
    }

    draft.lastRoundResult = {
        chipChanges,
        hands: Object.fromEntries(
            players.map((player) => [player.id, [...player.hand]])
        ),
        knockerId: draft.knockerId,
        reason,
        scores,
        thirtyOnePlayerIds,
    };
    draft.drawn = undefined;
    events.push({ result: draft.lastRoundResult, type: "roundEnded" });

    for (const player of players) {
        if (player.chips === 0) {
            player.eliminated = true;
            events.push({ playerId: player.id, type: "playerEliminated" });
        }
    }

    const survivors = activePlayers(draft);

    if (survivors.length > 1) {
        draft.phase = "roundOver";

        return;
    }

    draft.phase = "gameOver";
    draft.winnerIds = (survivors.length === 1 ? survivors : players).map(
        (player) => player.id
    );
    events.push({ type: "gameEnded", winnerIds: draft.winnerIds });
};

const thirtyOnePenalties = (
    players: readonly PlayerState[],
    thirtyOnePlayerIds: readonly string[]
): Record<string, number> =>
    Object.fromEntries(
        players
            .filter((player) => !thirtyOnePlayerIds.includes(player.id))
            .map((player) => [player.id, 1])
    );

const knockPenalties = (
    players: readonly PlayerState[],
    scores: Record<string, number>,
    knockerId: string | undefined
): Record<string, number> => {
    const lowestScore = Math.min(...Object.values(scores));

    return Object.fromEntries(
        players
            .filter((player) => scores[player.id] === lowestScore)
            .map((player) => [
                player.id,
                player.id === knockerId ? KNOCKER_PENALTY : 1,
            ])
    );
};

export { endRound };
