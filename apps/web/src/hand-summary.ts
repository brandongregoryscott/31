import type { Card, Suit } from "@31/engine";
import { cardValue, scoreHand, SUITS } from "@31/engine";
import { sumBy } from "lodash-es";

type HandSummary = {
    countingIds: string[];
    suit?: Suit;
    total: number;
};

const HAND_SIZE = 3;

// What the hand is worth and which cards make up the total. After drawing, this
// is the hand that's left once the selected card goes, so there's nothing to
// show until one is picked.
const summarizeHand = (
    hand: readonly Card[],
    selectedCardId: string | undefined
): HandSummary | undefined => {
    const kept =
        hand.length > HAND_SIZE
            ? hand.filter((card) => card.id !== selectedCardId)
            : hand;

    if (kept.length !== HAND_SIZE) {
        return undefined;
    }

    const total = scoreHand(kept);
    const suit = SUITS.find(
        (candidate) => suitTotal(kept, candidate) === total
    );

    return {
        // No single suit adds up to three of a kind, so every card counts
        countingIds: kept
            .filter((card) => suit === undefined || card.suit === suit)
            .map((card) => card.id),
        suit,
        total,
    };
};

const suitTotal = (cards: readonly Card[], suit: Suit) =>
    sumBy(
        cards.filter((card) => card.suit === suit),
        cardValue
    );

export type { HandSummary };
export { summarizeHand };
