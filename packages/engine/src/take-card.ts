import type { Card } from "./card";

const takeCard = (deck: Card[]): Card => {
    const card = deck.shift();

    if (card === undefined) {
        throw new Error("Cannot draw from an empty deck");
    }

    return card;
};

export { takeCard };
