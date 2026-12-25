import type { ServerErrorCode } from "@31/protocol";

const SERVER_ERROR_MESSAGES: Record<ServerErrorCode, string> = {
    cannotKickSelf: "You can't kick yourself.",
    cannotRediscard: "You can't discard the card you just picked up.",
    cardNotInHand: "That card isn't in your hand.",
    emptyDiscardPile: "The discard pile is empty.",
    gameOver: "The game is over.",
    invalidToken: "Your seat is no longer valid.",
    notEnoughPlayers: "You need at least 2 players to start.",
    notHost: "Only the host can do that.",
    notYourTurn: "It's not your turn.",
    playerNotFound: "That player already left.",
    rateLimited: "Slow down!",
    roundAlreadyKnocked: "Someone already knocked this round.",
    roundInProgress: "The round is still going.",
    roundNotInProgress: "Wait for the next round to start.",
    tableFull: "The table is full.",
    unknownPlayer: "You're not seated at this table.",
    wrongStatus: "You can't do that right now.",
    wrongTurnStage: "You can't do that right now.",
};

export { SERVER_ERROR_MESSAGES };
