import { sumBy } from "lodash-es";
import type { Card } from "./card";
import { cardValue, SUITS } from "./card";

const THIRTY_ONE = 31;

const THREE_OF_A_KIND_SCORE = 30.5;

const scoreHand = (cards: readonly Card[]): number => {
    const bestSuitTotal = Math.max(
        ...SUITS.map((suit) =>
            sumBy(
                cards.filter((card) => card.suit === suit),
                cardValue
            )
        )
    );

    if (isThreeOfAKind(cards)) {
        return Math.max(bestSuitTotal, THREE_OF_A_KIND_SCORE);
    }

    return bestSuitTotal;
};

const isThirtyOne = (cards: readonly Card[]): boolean =>
    scoreHand(cards) === THIRTY_ONE;

const isThreeOfAKind = (cards: readonly Card[]): boolean => {
    const [first] = cards;

    return (
        cards.length === 3 &&
        first !== undefined &&
        cards.every((card) => card.rank === first.rank)
    );
};

export { isThirtyOne, scoreHand, THIRTY_ONE, THREE_OF_A_KIND_SCORE };
