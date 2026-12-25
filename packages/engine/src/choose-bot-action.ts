import type { Card } from "./card";
import type { GameAction } from "./game-state";
import type { GameView } from "./game-view";
import { scoreHand } from "./score-hand";

const BOT_KNOCK_SCORE = 27;

const chooseBotAction = (view: GameView): GameAction | undefined => {
    if (view.phase !== "playing" || view.currentPlayerId !== view.viewerId) {
        return undefined;
    }

    if (view.turnStage === "draw") {
        if (
            view.knockerId === undefined &&
            scoreHand(view.hand) >= BOT_KNOCK_SCORE
        ) {
            return { type: "knock" };
        }

        const top = view.discardTop;
        const wantsDiscard =
            top !== undefined &&
            bestDiscard([...view.hand, top], top.id).score >
                scoreHand(view.hand);

        return { type: wantsDiscard ? "drawFromDiscard" : "drawFromDeck" };
    }

    const locked =
        view.drawn?.source === "discard" ? view.drawn.cardId : undefined;

    return { cardId: bestDiscard(view.hand, locked).cardId, type: "discard" };
};

// Picks the card to throw away so the remaining hand scores highest. A card
// taken from the discard pile can't be thrown straight back.
const bestDiscard = (hand: readonly Card[], lockedId: string | undefined) => {
    let best = { cardId: "", score: -Infinity };

    for (const card of hand) {
        if (card.id === lockedId) {
            continue;
        }

        const score = scoreHand(hand.filter((other) => other.id !== card.id));

        if (score > best.score) {
            best = { cardId: card.id, score };
        }
    }

    return best;
};

export { BOT_KNOCK_SCORE, chooseBotAction };
