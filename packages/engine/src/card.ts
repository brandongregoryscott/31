type Card = {
    id: string;
    rank: Rank;
    suit: Suit;
};

type Suit = "clubs" | "diamonds" | "hearts" | "spades";

type Rank =
    | "10"
    | "2"
    | "3"
    | "4"
    | "5"
    | "6"
    | "7"
    | "8"
    | "9"
    | "A"
    | "J"
    | "K"
    | "Q";

const SUITS: readonly Suit[] = ["clubs", "diamonds", "hearts", "spades"];

const RANKS: readonly Rank[] = [
    "2",
    "3",
    "4",
    "5",
    "6",
    "7",
    "8",
    "9",
    "10",
    "J",
    "Q",
    "K",
    "A",
];

const SUIT_CODES: Record<Suit, string> = {
    clubs: "C",
    diamonds: "D",
    hearts: "H",
    spades: "S",
};

const createDeck = (): Card[] =>
    SUITS.flatMap((suit) => RANKS.map((rank) => createCard(rank, suit)));

const cardValue = (card: Card): number => {
    if (card.rank === "A") {
        return 11;
    }

    if (card.rank === "J" || card.rank === "Q" || card.rank === "K") {
        return 10;
    }

    return Number(card.rank);
};

const parseCardId = (id: string): Card | undefined => {
    const rankCode = id.slice(0, -1);
    const suitCode = id.slice(-1);
    const rank = RANKS.find((candidate) => candidate === rankCode);
    const suit = SUITS.find((candidate) => SUIT_CODES[candidate] === suitCode);

    if (rank === undefined || suit === undefined) {
        return undefined;
    }

    return createCard(rank, suit);
};

const createCard = (rank: Rank, suit: Suit): Card => ({
    id: `${rank}${SUIT_CODES[suit]}`,
    rank,
    suit,
});

export type { Card, Rank, Suit };
export { cardValue, createDeck, parseCardId, RANKS, SUITS };
