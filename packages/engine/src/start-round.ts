import type { Card } from "./card";
import type { GameEvent, GameState } from "./game-state";
import {
    activePlayers,
    activePlayersFrom,
    nextActiveIndex,
    playerAt,
} from "./active-players";
import { createDeck } from "./card";
import { endRound } from "./end-round";
import { isThirtyOne } from "./score-hand";
import { shuffle } from "./shuffle";
import { takeCard } from "./take-card";

const HAND_SIZE = 3;

const startRound = (draft: GameState): GameEvent[] => {
    const shuffled = shuffle(createDeck(), draft.rngState);
    const deck = shuffled.items;
    const firstPlayerIndex = nextActiveIndex(draft, draft.dealerIndex);
    const hands: Record<string, Card[]> = {};

    for (const player of draft.players) {
        player.hand = [];
    }

    for (const player of activePlayersFrom(draft, firstPlayerIndex)) {
        player.hand = Array.from({ length: HAND_SIZE }, () => takeCard(deck));
        hands[player.id] = [...player.hand];
    }

    const discardTop = takeCard(deck);

    draft.round += 1;
    draft.rngState = shuffled.rngState;
    draft.deck = deck;
    draft.discard = [discardTop];
    draft.currentPlayerIndex = firstPlayerIndex;
    draft.turnStage = "draw";
    draft.phase = "playing";
    draft.drawn = undefined;
    draft.knockerId = undefined;
    draft.lastRoundResult = undefined;

    const events: GameEvent[] = [
        {
            dealerId: playerAt(draft, draft.dealerIndex).id,
            discardTop,
            firstPlayerId: playerAt(draft, firstPlayerIndex).id,
            hands,
            round: draft.round,
            type: "roundStarted",
        },
    ];

    if (activePlayers(draft).some((player) => isThirtyOne(player.hand))) {
        endRound(draft, "thirtyOne", events);
    }

    return events;
};

export { startRound };
